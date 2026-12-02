Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.1 Guided lab — a first Claude Code session, from install to a checked change

**What you build:** a two-file Python project with Claude Code set up in it. You make one small change through Claude Code, with a test as the check, and you write down every built-in tool the session used. Then you break the routine on purpose in three ways, so that you recognise each failure later.

**Time:** about 60 to 90 minutes for steps 0 to 14. Steps 15 to 19 (added 2026-11) add about 40 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 2 to 14 and steps 16 to 18 (added 2026-11) call a model, and that costs money. You need a paid Claude subscription or pre-paid Claude Console credits. The whole lab is roughly a dozen short requests on a two-file project for steps 2 to 14, plus about ten more for steps 16 to 18. Higher effort levels use more tokens, so step 18 costs a little more than the others; it uses only short read-only questions. The content team did not verify any price, so we cannot give you a figure. Check your plan or the usage page of your account before you start. Steps 0 and 1 are free. There is no local or mock route for the steps that call a model, because the purpose of the lab is to watch a real session.

**What this lab cannot show you.** The content team did not run Claude Code. This lab cannot show you a picture of the screen: what a tool-call line looks like, what a permission prompt looks like, or where the permission mode is displayed. Each step tells you what to look for. Treat the first session as "try it and write down what you saw".

**Git.** Git is optional here (topic 13.1 teaches it). If you already use Git, start from a clean working tree so that `git diff` shows only Claude's changes. If you do not, skip every Git remark.

---

## Step 0 — Setup (free)

**What to install before you start:** Python 3.10 or later (from topic 1.1). Claude Code itself is installed in step 1.

**Accounts:** one of a Claude subscription (Pro, Max, Ultra, Team or Enterprise), a Claude Console account with pre-paid credits, or a supported cloud provider.

**Environment variables to set:** none.

**Environment variable to check:** `ANTHROPIC_API_KEY`. You may have set it in topic 1.6. You do not need it for this lab. If it is set and you approve the key when Claude Code asks, the browser login is skipped, and your usage may go to API billing instead of your subscription.

**Do this**

1. Check whether the key is set in this terminal, without printing it.

   ```bash
   python3 -c "import os; print('key is SET' if os.environ.get('ANTHROPIC_API_KEY') else 'key is not set')"
   ```

   Write down the answer. You will need it in step 2.

2. Make a new project folder **outside this learning workspace**, and move into it.

   ```bash
   mkdir -p ~/cc-lab/first-project
   cd ~/cc-lab/first-project
   ```

   Why outside: this workspace has its own `CLAUDE.md`, written for teaching sessions. The brief does not say whether Claude Code reads instruction files from folders above the project. A folder outside the workspace avoids the question.

3. Create and activate a virtual environment, and install pytest (topic 1.1).

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python3 -m pip install -U pytest
   ```

4. Create `requirements.txt` from your `python3 -m pip freeze` output, the way you did in topic 1.1.

5. Create `app.py` with this content.

   ```python
   def add(a, b):
       return a + b
   ```

6. Create `test_app.py` with this content.

   ```python
   from app import add


   def test_add():
       assert add(2, 3) == 5
   ```

7. Run the test yourself.

   ```bash
   python -m pytest
   ```

**You should see:** `key is SET` or `key is not set`, an install that ends without an error, and a pytest run that reports `1 passed`.

**Why:** the outcome of this topic says "a new project", so you start from an empty folder and can account for every file. The passing test is your known starting state. If the test fails before Claude Code touches anything, you would not be able to tell later whose fault a failure is.

---

## Step 1 — Install Claude Code and verify it (free)

**Do this**

1. Run the native installer for macOS, Linux and WSL.

   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```

   Other routes, if you prefer one: Homebrew `brew install --cask claude-code` (does not update itself), Windows PowerShell `irm https://claude.ai/install.ps1 | iex`, WinGet `winget install Anthropic.ClaudeCode`.

2. Open a **new** terminal window. Then run:

   ```bash
   claude --version
   ```

3. Write the version number in your notes.

**You should see:** a version number followed by `(Claude Code)`. The latest version seen on the changelog on 2026-11-25 was 2.1.332. Yours may be newer.

**Why:** the version check must run in a new terminal, because the terminal you installed from may not know the new install location yet. Defaults in this product change between versions, so the version number tells you which defaults you are looking at.

**If you see `claude: command not found`:** the install directory is not on your PATH. Try one more new terminal first. If it still fails, the quickstart page has a "Fix your PATH" section. The brief did not open it, so this lab cannot give the steps.

---

## Step 2 — Start a session and read the startup screen (first paid step)

**Do this.** In the new terminal:

```bash
cd ~/cc-lab/first-project
source .venv/bin/activate
which python
claude
```

On the first run, log in when asked.

**You should see**

- `which python` prints a path ending in `.venv/bin/python`. Check this **before** you type `claude`.
- If the key was not set in step 0: a prompt to log in through the browser.
- If the key was set in step 0: you may be asked to approve the key. Decide on purpose. Approving it skips the browser login. If you meant to use your subscription, do not approve it, and use `/login` inside the session to choose the account.
- A startup screen that shows the current model.

Write down: which account or login method the screen reports, and the model name.

**Why:** Claude Code works on the folder you start it in, so you `cd` first. You activate the environment before launching because each `Bash` command that Claude runs is a separate process, and an activation inside one command would not carry to the next. Reading what the login screen reports is how you avoid surprise billing.

---

## Step 3 — Look at the help, and pick a permission mode

**Do this**

1. At the Claude Code prompt, type:

   ```text
   /help
   ```

2. Then run the setup checkup:

   ```text
   /doctor
   ```

3. Press `Shift+Tab` several times and watch the screen. Each press moves to the next permission mode. Stop on **Manual**. If you cannot find Manual, stop on **Accept edits**.

**You should see:** a help listing, a checkup report with no installation problem, and the mode name changing as you press `Shift+Tab`. The modes are Auto, Manual, Accept edits and Plan. The brief does not record where on the screen the mode name appears, so find it and note it.

**Why:** Auto is the built-in starting mode in recent versions. In Auto, a classifier reviews most actions and you see few prompts. For learning you want the opposite. In Manual, Claude Code asks before each file edit and each shell command, so every tool call passes in front of you before it runs. This is the content team's teaching choice, not a docs recommendation.

---

## Step 4 — Start your tool log

**Do this.** In a second terminal (not the Claude Code one), create `~/cc-lab/tool-log.md` with this table. It is outside the project folder on purpose, so that it is not part of the project Claude reads.

```markdown
# Tool log — lab 3.1

Claude Code version:
Permission mode used:

| Lab step | What I asked (short) | Tool name on screen | What it did (file or command) | Did it ask permission? |
|---|---|---|---|---|
```

Add one row every time you see a tool being called. Use the exact tool name shown: `Read`, `Edit`, `Write`, `Bash` and so on.

**You should see:** an empty table ready to fill.

**Why:** the outcome of this topic is to name each built-in tool a session used. The names are the exact strings you will use later in permission rules, subagent tool lists and hook matchers. Reading them off the transcript is the method.

---

## Step 5 — A read-only question

**Do this.** At the Claude Code prompt, type:

```text
what does this project do?
```

Approve any permission prompt after you have read what it wants to run. Log every tool call.

**You should see:** an answer that describes a small Python project with an `add` function and one test. Before the answer, expect one or more tool calls. A reasonable expectation is `Read` on `app.py` and `test_app.py`, and perhaps a `Bash` call that lists or finds files. No file changes. This is an expectation, not a promise. The model chooses its own tools.

**Why:** you did not paste any file. Claude Code read the project as needed. This step shows the gather-context phase by itself. `Read` needs no permission in Manual mode, so reads go through without a prompt. A `Bash` call does ask.

**Check your log:** did a `Read` call ask for permission? Did a `Bash` call?

---

## Step 6 — A search, and what it looks like on a Mac

**Do this.** Type:

```text
find every place the name add appears in this project and list the file and line for each. do not change anything.
```

Log the tool name.

**You should see:** a list with `app.py` and `test_app.py`. On macOS, Linux or WSL, the tool that did the search is most likely `Bash`, running `grep` (or `find`). You will probably not see a tool named `Grep` or `Glob`. On Windows you should see `Grep`.

**Why:** on macOS, Linux and WSL, `Glob` and `Grep` are not in the default tool set. Claude searches with the shell commands `find` and `grep` through the `Bash` tool. So the correct entry in your log is "Bash, running grep". Nothing is broken. This matters later: a permission rule or a hook written for `Grep` would never see these searches.

---

## Step 7 — A vague change with no check (break it on purpose, part 1)

**Do this.** Type the quickstart's second prompt exactly:

```text
add a hello world function to the main file
```

When Claude Code asks before changing a file, read what it wants to change, then select Yes. Log the tool calls.

Then, in your second terminal:

```bash
cd ~/cc-lab/first-project
cat app.py
```

**You should see:** a new function in `app.py`. Look at four things and write each down:

1. Which file did Claude treat as "the main file"? You never said.
2. What is the function called, and does it print or return? You never said.
3. Was the tool `Edit` or `Write`? Did it ask permission?
4. Did Claude run any test or command to check the change? Look for a `Bash` call after the edit.

**Why:** the request worked, but it named no file, no behaviour and no check. Claude had to guess the first two. For the third, "looks done" is all it had. `Edit` and `Write` both ask for permission in Manual mode, which is why you saw a prompt here and not in step 5.

---

## Step 8 — Rewind with a checkpoint

**Do this.** In the Claude Code terminal, press `Esc` twice and follow what the screen offers to rewind the change from step 7. If you cannot find your way through it, type this instead:

```text
undo the change you just made to app.py
```

Then, in your second terminal:

```bash
cat app.py
python -m pytest
```

**You should see:** `app.py` back to the two-line `add` function, and `1 passed`. The brief does not record what the rewind screen looks like, so note what you saw.

**Why:** before Claude Code edits a file, it takes a checkpoint, which is a snapshot of the file's contents. That is what you just went back to. Remember the limits: checkpoints cover file changes only. They are separate from Git. They cannot undo a remote action such as a database change, an API call or a deployment. Nothing in this lab touches a remote system, which is why a rewind is enough here.

---

## Step 9 — The same kind of change, with a check and a request for evidence

**Do this.** Type this as one prompt:

```text
add a function greet(name) to app.py that returns "Hello, <name>!". add a test for it in test_app.py. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
```

Read each permission prompt before you approve it. Log every tool call, in order.

**You should see**

- Tool calls in roughly this order: `Read` on the two files, `Edit` (or `Write`) on `app.py`, `Edit` (or `Write`) on `test_app.py`, then `Bash` running `python -m pytest`.
- A final message that includes the command and its output, with a line showing the tests passed. Two tests is the likely count: `test_add` and one new test. Claude may add more than one.
- No guessing about the file or the behaviour.

If the final message says the tests pass but shows no command and no output, ask: `show me the command you ran and its output`.

**Why:** this prompt names the file, the function and the exact behaviour, so there is nothing to guess. It creates a check (the test), tells Claude to run it and to loop on it, and asks for evidence. Compare your log for this step with step 7. The difference is the `Bash` call at the end. That call is the verify phase.

---

## Step 10 — Check the evidence yourself

**Do this.** In your second terminal:

```bash
cd ~/cc-lab/first-project
source .venv/bin/activate
python -m pytest
python -c "from app import greet; print(greet('Asha'))"
cat app.py
cat test_app.py
```

If you use Git, `git diff` is the better way to read the change.

**You should see:** the same pass count that Claude reported, then `Hello, Asha!`, then the two files. Read the new test. Does it assert the exact string, or something weaker?

**Why:** "All tests pass" on its own tells you very little. You asked for the command and its output, and now you have run the same command yourself and read the change. This review does not depend on checkpoints or on trusting the report.

**Now map your step 9 log onto the three phases.** Write one line each in `tool-log.md`:

```text
Gather context: (which tool calls?)
Take action:    (which tool calls?)
Verify results: (which tool calls?)
```

---

## Step 11 — Write a short CLAUDE.md and confirm it loads

**Do this**

1. In your second terminal, create `CLAUDE.md` in the project folder by hand, with this content.

   ```markdown
   # Commands
   - Install: python3 -m pip install -r requirements.txt
   - Run all tests: python -m pytest
   - Run one test file: python -m pytest test_app.py
   ```

2. In the Claude Code terminal, leave the session and start a new one.

   ```text
   /exit
   ```

   ```bash
   claude
   ```

3. Set the permission mode to Manual again with `Shift+Tab`. Check it; do not assume it carried over.

4. Type:

   ```text
   /context all
   ```

5. Then type a request that does **not** name the test command:

   ```text
   run the tests and show me the command you ran and its output
   ```

**You should see:** `CLAUDE.md` listed in the `/context all` output. Then a `Bash` call that runs `python -m pytest`, and the output.

**Why:** CLAUDE.md holds what Claude cannot reliably find by reading the repository. The test command is the single most useful line in it. The file loads with the session, which is why you started a new one before checking. Keep the file short: commands only, for now. An instruction in CLAUDE.md is not guaranteed, because Claude decides whether to follow it, so you still read the transcript to see which command ran.

`/init` can generate a starter CLAUDE.md for you. You wrote this one by hand so that you know every line in it.

---

## Step 12 — Interrupt and steer (break it on purpose, part 2)

**Do this**

1. Type a request that is deliberately going the wrong way:

   ```text
   read every file in this project one at a time and write a long report about each
   ```

2. As soon as you see the first tool call, press `Esc` **once**.

3. Then type the request you actually wanted:

   ```text
   in two sentences, what does greet do?
   ```

**You should see:** Claude stops at once after `Esc`. The second request gets a short answer.

**Why:** you can interrupt the loop at any point. `Esc` once stops Claude immediately and cancels the running tool call. The other way to steer is to type a correction and press `Enter` while Claude is working: it is queued, and Claude reads it after the current tool calls finish, in the same turn. Watching Claude go the wrong way costs time and money. Stopping it costs nothing.

---

## Step 13 — Session commands: clear, one-off, continue

**Do this**

1. Look at what is using the context window, then start a fresh conversation:

   ```text
   /context
   /clear
   /context
   ```

2. Leave the session:

   ```text
   /exit
   ```

3. From the shell, ask one question and exit. (This is the quickstart's `claude -p "explain this function"`, with the function named, because there is no "this" outside a session.)

   ```bash
   claude -p "explain the greet function in app.py"
   ```

4. Reopen your most recent conversation in this folder:

   ```bash
   claude -c
   ```

   Look at what is on screen, then `/exit` again.

**You should see:** the second `/context` shows less conversation than the first. `claude -p` prints one answer and returns you to the shell, with no session left open. `claude -c` opens a session that already has an earlier conversation in it.

**Why:** `/clear` starts a new conversation, so an unrelated task does not carry the old one's content. You can return to the old conversation with `/resume`. `claude -p` fits a quick question or a pipe. `claude -c` continues where you left off, under the same session ID. Sessions are saved on your machine as plaintext JSONL files under `~/.claude/projects/`.

---

## Step 14 — Start without the virtual environment (break it on purpose, part 3)

**Do this**

1. Open a **new** terminal. Do **not** activate the environment. First check what this terminal has:

   ```bash
   cd ~/cc-lab/first-project
   which python
   python3 -m pytest --version
   ```

   If the second command prints a pytest version, pytest is also installed outside your environment, and this step will not show the failure. Read the "Why" below and skip to the Finish section.

2. Start Claude Code, set Manual mode, and type:

   ```text
   run python -m pytest and show me the command you ran and its output
   ```

3. Log the tool calls. Then `/exit`.

**You should see:** a `Bash` call that fails. The output says that `python` was not found, or that there is no module named `pytest`. Claude may then try other ways to run the tests, for example by finding `.venv` itself. If it does, count the extra `Bash` calls it needed.

**Why:** this is common mistake 3. Claude's `Bash` commands start from the environment that `claude` was launched in. That terminal had no active virtual environment, so `python -m pytest` did not find your packages. Telling Claude to activate the environment does not fix it reliably, because each `Bash` command runs in a separate process. The fix is always the same: exit, activate, launch again.

---

## Step 15 — Start from a clean tree (added 2026-11) (free, optional)

Steps 15 to 19 practise the explore-plan-code-commit routine from `lesson.md` section 4 and the effort setting from section 3.12. The routine's order is the content team's composition, not an official docs procedure.

**Do this.** Skip this step if you do not use Git (topic 13.1 teaches it). In your second terminal:

```bash
cd ~/cc-lab/first-project
git init
printf ".venv/\n__pycache__/\n.pytest_cache/\n" > .gitignore
git add -A
git commit -m "Baseline before the routine steps"
git status --short
```

If Git asks who you are, set a name and email as Git's message says. Do not put any key in a file.

**You should see:** a commit made, and `git status --short` printing nothing.

**Why:** the review step later is `git diff`. A clean tree means the diff shows only what Claude changes in steps 17 and 18. This is team advice, and it does not depend on checkpoints.

If you skip Git, make a copy instead: `cp -r ~/cc-lab/first-project ~/cc-lab/first-project.before`. You will compare with `diff -r` in step 19.

---

## Step 16 — Explore: read-only questions (added 2026-11)

**Do this.** In the terminal with the environment active, start `claude` in the project folder, set Manual mode with `Shift+Tab`, and type these one at a time. Log every tool call.

```text
give me an overview of this codebase
```

```text
use a subagent to investigate how test_app.py is organised and report a short summary
```

**You should see:** answers about a small project, and no `Edit` or `Write` calls. For the first prompt, `Read` and perhaps `Bash`. For the second, the model may start a subagent, which would show as the `Agent` tool. It may also answer without one. The model chooses, so write down what you saw.

**Why:** explore is the broad-then-narrow, read-only step. Nothing changes, so there is nothing to undo. A subagent reads files in its own context window and returns a summary, so noisy output stays out of your way. It costs extra tokens, though. The best-practices page lists "use subagents to protect your context window" under "What you can stop doing", because running out of context is rarely the problem now. Its remaining uses for subagents are parallel work, keeping noisy output out of your way, and independent review. On this two-file project there is little noise to hide, so you are practising the habit, not seeing a gain. The second prompt is optional if you want to save the tokens.

---

## Step 17 — Plan mode: propose first, edit only after approval (added 2026-11)

**Do this**

1. Press `Shift+Tab` until the status bar shows `⏸ plan mode on`. Write down where on the screen it appears. (Another way in is to start a single prompt with `/plan`.)

2. Type this as one prompt:

   ```text
   add a function farewell(name) to app.py that returns "Goodbye, <name>!". add a test for it in test_app.py that asserts the exact string. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
   ```

3. While the plan is on screen, in your second terminal run:

   ```bash
   cd ~/cc-lab/first-project
   grep -c farewell app.py
   ```

4. Read the plan. At the approval prompt choose **"No, keep planning"** and type a correction:

   ```text
   list the exact assertion you will add and confirm no file other than app.py and test_app.py will change
   ```

5. Read the revised plan. Optional: press `Ctrl+G` to open the plan in your editor and look at it. Then approve with **"Yes, manually approve edits"**.

6. Approve each `Edit` and the `Bash` call only after reading them. Log every tool call.

**You should see**

- Before approval: `Read` and maybe `Bash` calls, and a plan. No `Edit` or `Write` on source files. Your `grep -c` in step 3 prints `0`, because `farewell` is not in `app.py` yet.
- The plan is presented through `ExitPlanMode`, which asks for your permission. `EnterPlanMode` may also appear in the log, if the model switched modes itself. Whether either name shows on screen is not recorded in the lesson, so write down what you saw.
- After "No, keep planning", you are still in plan mode and the plan is revised.
- After approval, the `Edit` calls and a `Bash` call running `python -m pytest`, then a final message with the command and its output.

**Why:** plan mode lets Claude research and propose without editing your source until you approve. That moves your review before the edit instead of after it. The three approval options are different decisions: "Yes, manually approve edits" keeps you in the loop for each edit, and "No, keep planning" lets you steer cheaply. Note that plan mode is not fully read-only for commands: Claude can run shell commands to explore, and some may prompt you.

**Do not try this unless you want to see the mistake.** At the approval prompt, `Shift+Tab` approves the plan. To leave without approving, press `Esc` first. This is common mistake 12.

**Rule of thumb, not a docs rule:** this change touches two files, so a plan is reasonable. For a one-line fix or a rename, skip plan mode, because it adds a step with no gain.

---

## Step 18 — Effort level: see it, set it, clear it (added 2026-11)

**Do this**

1. In your second terminal, check whether the effort environment variable is set. This prints only yes or no.

   ```bash
   python3 -c "import os; print('CLAUDE_CODE_EFFORT_LEVEL is SET' if os.environ.get('CLAUDE_CODE_EFFORT_LEVEL') else 'CLAUDE_CODE_EFFORT_LEVEL is not set')"
   ```

   If it is set, it overrides `/effort` by precedence, so the rest of this step would show nothing. Unset it in the terminal you launch `claude` from, and launch again.

2. In the Claude Code session, press `Shift+Tab` back to Manual mode. Check it.

3. Look at the model and the current level:

   ```text
   /model
   ```

   Press `Esc` to leave the picker without changing the model. Then:

   ```text
   /effort
   ```

   Look at the slider, and press `Esc` to leave it.

4. Set a low level and ask a short read-only question. Then check usage.

   ```text
   /effort low
   in two sentences, what does farewell do?
   /usage
   ```

5. Do the same at a high level.

   ```text
   /effort high
   in two sentences, what does farewell do?
   /usage
   ```

6. Clear your saved level.

   ```text
   /effort auto
   ```

**You should see:** the model name, a slider or a list of levels, an acknowledgement after each `/effort` command, and a `/usage` report each time. The look of the slider and the `/usage` report is not recorded in the lesson, so write down what you saw. If your model does not support a level, it falls back to the highest supported level at or below it, so check what the screen reports.

**Write down:** the time each answer took, and anything `/usage` showed. This is one small sample on a trivial question, not a benchmark. Do not conclude that high effort is "better" from it. The point is that you can set, read and clear the level.

**Why:** effort is how much the model thinks. Higher effort costs more time and tokens. The docs call `medium` plenty for everyday feature work with a clear scope. They suggest `high` for edge-case-heavy work such as a bug in code you did not write, and `low` for fast back-and-forth. `max` is for hard unattended problems, and it may overthink. Typing `/effort low` saves it as your default, which is why step 6 clears it. Pressing `s` in the slider applies a level to this session only (v2.1.257 or later).

**Which setting wins, first to last:** `CLAUDE_CODE_EFFORT_LEVEL`, then a level chosen in the session, then the `--effort` flag, then settings, then the model default. Write this order in your notes from memory, then check it against `lesson.md` section 3.12.

---

## Step 19 — Commit: read the diff, commit yourself, clear (added 2026-11)

**Do this**

1. In your second terminal, if you use Git:

   ```bash
   cd ~/cc-lab/first-project
   git status --short
   git diff
   python -m pytest
   ```

   Without Git: `diff -r ~/cc-lab/first-project.before ~/cc-lab/first-project -x .venv -x __pycache__ -x .pytest_cache`

2. If the diff holds only what you approved in step 17, commit it yourself (Git):

   ```bash
   git add -A
   git commit -m "Add farewell with an exact-string test"
   git log --oneline
   ```

3. Optional, small extra cost: in the Claude Code session, run `/code-review`. It reviews the diff in a fresh subagent. Read what it reports. It does not replace your own reading.

4. In the session, start a fresh conversation for the next task:

   ```text
   /context
   /clear
   /context
   ```

**You should see:** a diff showing the new `farewell` function and its test, and nothing else. A test run with all tests passed. Two commits in `git log --oneline`. `/context` showing less conversation after `/clear`.

**Why:** the docs show Claude opening pull requests, and say to review its generated PR and ask it to highlight risks. They show no dedicated commit recipe. Reading the diff and committing it yourself is the content team's advice. A commit that you made after reading the diff means you accepted the change on purpose. `/clear` stops the next task paying for this task's history. Checkpoints are not a substitute for this review: they are separate from Git and cover file changes only.

---

## Finish

1. Keep `~/cc-lab/first-project` and `tool-log.md`. Topic 3.2 explains what happens inside a session like this one.
2. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. Also answer questions 4 and 5 (added 2026-11).

**Checklist — you have seen each of these with your own eyes**

- [ ] `claude --version` printing a version followed by `(Claude Code)`.
- [ ] The login screen, and which account it reported.
- [ ] The permission mode changing with `Shift+Tab`.
- [ ] A `Read` call that did not ask for permission, and an `Edit` or `Write` call that did.
- [ ] A search that showed up as `Bash` (macOS, Linux, WSL) or as `Grep` (Windows).
- [ ] A change made with no check, and the same kind of change made with a check and evidence.
- [ ] A file restored from a checkpoint.
- [ ] `CLAUDE.md` listed by `/context all`.
- [ ] Claude stopped with one press of `Esc`.
- [ ] A `Bash` call failing because the environment was not activated before launch (or a note of why your machine did not show it).
- [ ] A tool log with the exact tool name for every call, and the three phases mapped for step 9.

**Added 2026-11**

- [ ] The status bar showing `⏸ plan mode on`, and a plan presented before any `Edit` or `Write` on source files (`grep -c farewell app.py` printed `0` while the plan was open).
- [ ] One "No, keep planning" round, and a revised plan.
- [ ] `/effort` set to a low and a high level, `/usage` read each time, and `/effort auto` run to clear it.
- [ ] A note that `CLAUDE_CODE_EFFORT_LEVEL` was or was not set in your shell, and the precedence order written from memory.
- [ ] A diff read before the commit, and a commit made by you (or a note that you skipped Git).
