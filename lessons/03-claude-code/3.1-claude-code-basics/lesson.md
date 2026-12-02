# 3.1 Claude Code basics: setup, a first session, the built-in tools, a daily working routine

**Outcome:** you can set up Claude Code in a new project and complete a small change from request to checked result, naming each built-in tool it used.

**Maturity:** the core workflow in this lesson is **Established**: install, start a session, let the built-in tools work, verify with a test. The exact defaults are **Emerging**, because the product changes fast. The default permission mode, the default tool set (Glob and Grep are absent on macOS and Linux) and the task tools have all changed across recent versions. The version the researcher saw at the top of the changelog on 2026-11-25 was 2.1.332. Yours may be newer. Re-check on your machine with `claude --version` and `/help`. ([changelog](https://code.claude.com/docs/en/changelog), [tools reference](https://code.claude.com/docs/en/tools-reference))

**Maturity of the 2026-11 addition:** plan mode and effort levels are documented, current features. Treat them as **Established** in concept and **Emerging** in details, because model names, defaults and version thresholds have shifted across recent versions. The name "explore-plan-code-commit" is a name used in the course references listed in the gap analysis (GAP_ANALYSIS.md, gap M6); we did not open those references, and no official docs page we opened uses this label. The sequence itself is composed from documented pieces. ([permission modes](https://code.claude.com/docs/en/permission-modes), [model configuration](https://code.claude.com/docs/en/model-config))

**Cost note:** this topic calls a model, so it costs money. You need a paid Claude subscription or pre-paid Console credits. We did not check any price. Keep the exercises small. ([quickstart](https://code.claude.com/docs/en/quickstart))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Claude Code is the first of the three products named in that line. This lesson is where you start using it. You cannot design agents on a tool you have not driven yourself.

**In real systems**

Claude Code is an agentic assistant that runs in your terminal. You give it a task in plain language. It reads your project, changes files, runs commands and checks the result. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

The rest of module 3 builds on this lesson. Topic 3.2 opens Claude Code up and explains its insides. Topic 3.3 covers the CLAUDE.md file in depth. Topic 3.4 covers permissions. Topic 3.5 runs Claude Code from a script. Here you learn only enough of each to finish one small change safely.

---

## 2. Prerequisites

You need two earlier topics.

- **1.1 Python working environment.** You must be able to create a project folder, create and activate a virtual environment, and write and run one passing pytest test. This lesson uses that project.
- **1.9 Prompt basics.** You must be able to turn a vague instruction into a clear one. That skill is what makes a Claude Code request work. Topic 1.9 itself builds on 1.6 (environment variables) and 1.8 (tokens and context windows), so this lesson uses those ideas too.

You also need:

- A terminal.
- One of these accounts: a Claude subscription (Pro, Max, Ultra, Team or Enterprise), a Claude Console account (API access with pre-paid credits), or a supported cloud provider (Bedrock, Google Cloud's Agent Platform, Microsoft Foundry). ([quickstart](https://code.claude.com/docs/en/quickstart))

This lesson mentions Git in two places. Git is a version-control tool, and topic 13.1 teaches it. You do not need it to follow this lesson. Where it appears, it is marked as optional.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What Claude Code is

**Claude Code** is an agentic assistant that runs in your terminal. **Agentic** means it does not only answer. It takes actions, looks at what happened, and decides the next action itself. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

You do not paste your files into it. "Claude Code reads your project files as needed. You don't have to manually add context." ([quickstart](https://code.claude.com/docs/en/quickstart))

### 3.2 Model, tools and harness

Two components power Claude Code: **models that reason** and **tools that act**. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

- The **model** is the language model. It reads text and decides what to do next.
- A **tool** is one named action the model can ask for, such as "read this file" or "run this shell command". The model cannot touch your disk on its own. Tools are how it acts.
- The **agentic harness** is the layer around the model. It provides the tools and manages the context. Claude Code is that harness. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### 3.3 The agentic loop

When you give Claude Code a task, it works through three phases. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

1. **Gather context** — find and read what it needs.
2. **Take action** — edit files, run commands.
3. **Verify results** — check that the action worked.

These phases blend together and repeat until the task is done. This repetition is the **agentic loop**. You can interrupt at any point. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### 3.4 The built-in tools

A **built-in tool** is a tool that ships with Claude Code. The built-in tools fall into five categories. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

| Category | What it does |
|---|---|
| File operations | Read, edit, create and rename files. |
| Search | Find files by name pattern; search file contents with a regex (a text pattern). |
| Execution | Run shell commands, servers, tests, Git. |
| Web | Search the web; fetch documentation. |
| Code intelligence | Type errors, jump to definition. Needs a code intelligence plugin. |

Each tool has an exact name. These are the core ones. ([tools reference](https://code.claude.com/docs/en/tools-reference))

| Tool name | What it does | Asks permission? |
|---|---|---|
| `Read` | Reads file contents. | No |
| `Edit` | Makes a targeted edit to a file. | Yes |
| `Write` | Creates a file or overwrites one. | Yes |
| `Bash` | Runs a shell command. | Yes |
| `Glob` | Finds files by name pattern. | No |
| `Grep` | Searches file contents. | No |
| `WebFetch` | Fetches a URL. | Yes |
| `WebSearch` | Searches the web. | Yes |
| `LSP` | Code intelligence through language servers. | No |
| `Agent` | Starts a subagent (a helper with its own context window; topic 4.3). | No |
| `AskUserQuestion` | Asks you a multiple-choice question to clarify the task. | No |
| `Skill` | Runs a skill (topic 4.1). | Some |

The "Asks permission?" column describes Manual mode, for paths inside the working directory. Section 3.6 explains modes. ([tools reference](https://code.claude.com/docs/en/tools-reference))

The names matter. They are the exact strings used later in permission rules, subagent tool lists and hook matchers. (A **hook** is a script the harness runs at set points in a session; topic 4.4 covers hooks. A matcher picks which tool names a hook applies to.) ([tools reference](https://code.claude.com/docs/en/tools-reference)) This is why the outcome of this lesson asks you to name each tool.

Other tools exist that you may see named in a session:

- **Task-list tools.** `TaskCreate`, `TaskGet`, `TaskList` and `TaskUpdate` manage a list of tasks. An older tool, `TodoWrite`, is disabled by default in favour of them. They are available by default only on Opus 4.7, Sonnet 4.6, Haiku 4.5 and earlier models. On any other model they are left out unless you opt in with `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, `--allowedTools TaskCreate` or `--tools`. In background and cloud sessions they are provided on every model. ([tools reference](https://code.claude.com/docs/en/tools-reference))
- **Plan-mode tools.** `EnterPlanMode` switches to plan mode to design an approach before coding. `ExitPlanMode` presents a plan for approval and exits plan mode. ([tools reference](https://code.claude.com/docs/en/tools-reference))

### 3.5 A surprise on macOS and Linux: search shows up as `Bash`

On macOS, Linux and WSL, `Glob` and `Grep` are **not** in the default tool set. Claude searches with the shell commands `find` and `grep`, run through the `Bash` tool. So those searches appear as `Bash` calls. On Windows, `Glob` and `Grep` are in the default set. ([tools reference](https://code.claude.com/docs/en/tools-reference))

The lab machine is a Mac. So when Claude searches your project, expect to see `Bash`, not `Grep` or `Glob`. That is correct behaviour, not a fault. When you name the tools a session used, "Bash, running `grep`" is the right answer for the search step.

`Glob` and `Grep` come back on macOS, Linux and WSL in three cases: you name them in `--tools` or `--allowedTools` at startup, `Bash` is removed, or a subagent lists them without `Bash`. ([tools reference](https://code.claude.com/docs/en/tools-reference))

### 3.6 Permissions and permission modes

A **permission prompt** is Claude Code stopping to ask you before it runs a tool. A **permission mode** sets how often it asks. You cycle through the modes with `Shift+Tab`. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

| Mode | Behaviour |
|---|---|
| Auto | A classifier (a separate automatic check) reviews most actions and blocks risky ones. |
| Manual | Asks before file edits and shell commands. |
| Accept edits | Edits files and runs common filesystem commands such as `mkdir` and `mv` without asking. Asks for other commands. |
| Plan | Explores and proposes a plan without editing source files. |

Source: [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works). According to that page, Auto is the built-in starting mode for interactive terminal and VS Code sessions from v2.1.283; before that it was available only on Pro, Max, Ultra and Team plans. This default is one of the fast-changing details, so check what your own session shows.

**Content team's teaching choice, not a docs recommendation:** for this lesson, use Manual or Accept edits. You then see each tool call before it runs, which is how you learn the tools.

### 3.7 Checkpoints, interrupting and steering

A **checkpoint** is a snapshot of a file's contents that Claude Code takes before it edits that file. Press `Esc` twice to rewind, or ask Claude to undo. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

Checkpoints have limits. They are separate from Git. They cover only file changes. They cannot undo remote actions, such as changes to a database, an API call or a deployment. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

You can also step in while Claude works. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

- `Esc` once stops Claude immediately. The running tool call is cancelled.
- Typing a correction and pressing `Enter` queues it. Claude reads it after the current tool calls finish, in the same turn.

### 3.8 Sessions and context

A **session** is one conversation with Claude Code. Sessions are saved on your machine as plaintext JSONL files under `~/.claude/projects/`. (JSONL is a text file with one JSON object per line.) Each new session starts with a fresh context window. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

The **context window** (topic 1.8) holds the conversation, file contents, command outputs, CLAUDE.md, auto memory, loaded skills and system instructions. When it fills, Claude Code compacts it automatically. **Compaction** means replacing older content with a shorter version. Early instructions can be lost this way. The docs' answer: "Put persistent rules in CLAUDE.md". ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### 3.9 CLAUDE.md

**CLAUDE.md** is a file in your project that holds instructions for Claude Code. The command `/init` generates a starter one. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

Keep it short. Put in only what Claude cannot find by reading the repository: the test, typecheck and lint commands, how to run one test file, misleading places, and decisions that are not written in the repo. The memory guide recommends staying under 200 lines. ([best practices](https://code.claude.com/docs/en/best-practices))

Topic 3.3 covers CLAUDE.md fully. Here you write a few lines only.

### 3.10 The check

This is the most important idea in the lesson. The docs put it this way: "Give Claude something it can run that comes back pass or fail." If Claude has no check, "looks done" is all it has. ([best practices](https://code.claude.com/docs/en/best-practices))

A **check** can be a test file, a build exit code, a linter, a diff script or a browser screenshot. ([best practices](https://code.claude.com/docs/en/best-practices)) In this lesson the check is the pytest run you learned in 1.1.

Then ask for evidence: "the command it ran and its output". The docs warn: "'All tests pass' on its own tells you very little." ([best practices](https://code.claude.com/docs/en/best-practices))

### 3.11 Plan mode in detail (added 2026-11)

You met Plan mode in the table in 3.6. Here is how it works.

"Plan mode tells Claude to research and propose changes without making them. Claude can read files and run shell commands to explore, and it writes a plan, but it does not edit your source." Edits stay blocked until you approve the plan (except in interactive terminal sessions where bypass permissions are available). ([permission modes](https://code.claude.com/docs/en/permission-modes))

**Ways to enter plan mode** ([permission modes](https://code.claude.com/docs/en/permission-modes), [common workflows](https://code.claude.com/docs/en/common-workflows))

- Press `Shift+Tab` during a session.
- Prefix a single prompt with `/plan`.
- Start with `claude --permission-mode plan`.
- Make it the project default with `"permissions": {"defaultMode": "plan"}` in `.claude/settings.json`.

The status bar shows `⏸ plan mode on` while it is active.

**Approving the plan.** When the plan is ready, Claude presents it with options ([permission modes](https://code.claude.com/docs/en/permission-modes)):

- "Yes, and use auto mode" (it reads "Yes, auto-accept edits" if auto mode is unavailable).
- "Yes, manually approve edits" (you review each edit).
- "No, keep planning" (you stay in plan mode and tell Claude what to change).

Approving exits plan mode and Claude starts editing. Press `Ctrl+G` at the plan prompt to open the plan in your default text editor and change it before Claude proceeds. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**Leaving plan mode.** With no approval prompt open, press `Shift+Tab` again. At the approval prompt, press `Esc` first, "since pressing `Shift+Tab` there approves the plan." ([permission modes](https://code.claude.com/docs/en/permission-modes))

The tools behind this are `EnterPlanMode` and `ExitPlanMode` from section 3.4. ([tools reference](https://code.claude.com/docs/en/tools-reference))

### 3.12 Effort level (added 2026-11)

**Effort** is a setting for how much the model thinks. "Effort levels control adaptive reasoning, which lets the model decide whether and how much to think on each step based on task complexity." The levels, in order, are `low`, `medium`, `high`, `xhigh` and `max`. ([model configuration](https://code.claude.com/docs/en/model-config))

| Level | Meant for |
|---|---|
| `low` | Quick exchanges where you review each result: brainstorm, first sketch, rename. |
| `medium` | The default on Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5. |
| `high` | Cases where verification matters or edge cases are likely, such as a bug in an existing codebase. |
| `xhigh` | Deeper reasoning at higher token spend. The default on Opus 4.7. |
| `max` | Hard problems worked without you, such as security vulnerabilities. It "may show diminishing returns and is prone to overthinking, so test before adopting it broadly". |

Source: [model configuration](https://code.claude.com/docs/en/model-config).

The best-practices page says effort "is the main control for how long Claude thinks, and it replaces most of what people used to do with prompt wording." It calls `medium` "plenty for everyday feature work with a clear scope". Raise it for edge-case-heavy work such as a bug in code you did not write or a flaky test. Lower it for fast back-and-forth. Save `max` for hard unattended problems. ([best practices](https://code.claude.com/docs/en/best-practices))

Higher effort costs more time and tokens. `/usage` shows where usage went. ([best practices](https://code.claude.com/docs/en/best-practices))

**Not every model supports every level.** Opus 5.5, Sonnet 5.5, Haiku 5.5, Opus 5, Sonnet 5, Opus 4.8, Opus 4.7 and Fable models take all five. Opus 4.6 and Sonnet 4.6 take `low`, `medium`, `high` and `max`. "Models not listed here do not support effort." An unsupported level falls back to the highest supported level at or below it, so `xhigh` runs as `high` on Opus 4.6. ([model configuration](https://code.claude.com/docs/en/model-config))

**How to set it** ([model configuration](https://code.claude.com/docs/en/model-config))

- `/effort` with no argument opens a slider. `/effort <level>` sets a level. `/effort auto` clears your saved level for the active model.
- The `/model` picker, with the arrow keys.
- The launch flag `claude --effort high`.
- The environment variable `CLAUDE_CODE_EFFORT_LEVEL`. The values `auto` or `unset` send no level.
- The settings key `effortLevel`, which accepts `low`, `medium`, `high` and `xhigh`.
- `effort` in skill or subagent frontmatter.

**Which setting wins.** The first of these that applies is used ([model configuration](https://code.claude.com/docs/en/model-config)):

1. `CLAUDE_CODE_EFFORT_LEVEL`
2. A level picked in the session (`/effort`, `/model`)
3. The `--effort` flag
4. Settings (`modelSettings` per-model level, or `effortLevel`)
5. The model default

**Scope.** Pressing Enter in the `/effort` slider, or typing a level after `/effort`, saves it as your default. Pressing `s` in the slider applies it to this session only (v2.1.257 or later). `max` is not accepted by the `effortLevel` settings key or in `modelSettings` ("`max` isn't accepted as a level in either key"). It is session-only unless you set it with `CLAUDE_CODE_EFFORT_LEVEL`. ([model configuration](https://code.claude.com/docs/en/model-config))

**`ultrathink`.** Put the word anywhere in a prompt for deeper reasoning on that turn, without changing your session effort. In the terminal prompt it also raises that turn to `xhigh` (v2.1.311 or later). Disable it with `CLAUDE_CODE_DISABLE_ULTRATHINK=1`. Phrases such as "think hard" are not recognized as keywords. ([model configuration](https://code.claude.com/docs/en/model-config))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    Y[You type a request] --> H[Claude Code: the agentic harness]
    H --> M[Model reasons: what next?]
    M -- "asks for a tool" --> P{Permission needed<br/>in this mode?}
    P -- "yes" --> Q[You approve or refuse]
    P -- "no" --> T
    Q -- "approved" --> T[Tool runs:<br/>Read / Bash / Edit / Write ...]
    Q -- "refused" --> M
    T -- "result goes back into context" --> M
    M -- "no more tools needed" --> A[Claude reports the result]
    A --> R[You check the evidence]
```

The three phases map onto the tools like this:

```text
Gather context  ->  Read, and search (Grep/Glob, or Bash running grep/find on macOS and Linux)
Take action     ->  Edit, Write, Bash
Verify results  ->  Bash (run the tests), Read (read the output or the file again)
```

The phases come from [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works). The mapping of tools to phases is the content team's reading of the tool descriptions in the [tools reference](https://code.claude.com/docs/en/tools-reference).

### Step by step

1. **You start a session.** You run `claude` inside the project folder. ([quickstart](https://code.claude.com/docs/en/quickstart))
2. **You type a request.** The context window at this point holds your request plus what loads with the session, such as CLAUDE.md and system instructions. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
3. **The model gathers context.** It searches for the relevant files and reads them. Reading with `Read` needs no permission. On a Mac the search is a `Bash` call running `find` or `grep`. ([tools reference](https://code.claude.com/docs/en/tools-reference))
4. **The model takes action.** It changes a file with `Edit`, or creates one with `Write`. In Manual mode both ask you first. ([tools reference](https://code.claude.com/docs/en/tools-reference))
5. **Claude Code snapshots the file first.** Before the edit lands, a checkpoint saves the old contents. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
6. **The model verifies.** It runs a command with `Bash`, for example the tests, and reads the output. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
7. **The loop repeats.** If the check failed, the model goes back to steps 3 and 4. The phases repeat until the task is done. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
8. **Claude reports.** You read the report and ask for the evidence if it is missing. ([best practices](https://code.claude.com/docs/en/best-practices))

The docs give this chain for the request "fix the failing tests": run the test suite, read the error output, search for the relevant source files, read those files, edit the files, run the tests again to verify. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) Notice that it begins and ends with the same check.

### How three tools behave inside

**`Edit`** does exact string replacement. It takes an `old_string` and a `new_string`. There is no regex and no fuzzy matching. It makes three checks. ([tools reference](https://code.claude.com/docs/en/tools-reference))

- **Read before edit.** Older models always require the file to be read first. Newer models can edit an unread file when reading it would not need a permission prompt.
- **Match.** `old_string` must appear exactly as written. One whitespace difference is a miss.
- **Uniqueness.** `old_string` must appear exactly once. Otherwise Claude must use a longer string, or set `replace_all: true`.

**`Bash`** runs each command in a separate process. Three consequences follow. ([tools reference](https://code.claude.com/docs/en/tools-reference))

- Environment variables do not persist between commands. An `export` in one command is not available in the next.
- The default timeout is two minutes (`BASH_DEFAULT_TIMEOUT_MS`). The ceiling is ten minutes (`BASH_MAX_TIMEOUT_MS`).
- Output is limited. A valid result is shown inline up to roughly 30,000 characters. A failure is cut to roughly 10,000 characters, as an excerpt of the start and the end.

Long processes can run in the background with `run_in_background: true`. You list and stop them with `/tasks`. ([tools reference](https://code.claude.com/docs/en/tools-reference))

**`Grep`** and **`Glob`**, when they are present:

- `Grep` is built on ripgrep and uses ripgrep's regex syntax, not POSIX. Its output modes are `files_with_matches` (file paths only, the default), `content` (matching lines with file and line number) and `count`. It respects `.gitignore`. ([tools reference](https://code.claude.com/docs/en/tools-reference))
- `Glob` supports `**`, for example `**/*.js`. Results are sorted by modification time and capped at 100 files. It does not respect `.gitignore` by default. ([tools reference](https://code.claude.com/docs/en/tools-reference))

### The explore-plan-code-commit routine (added 2026-11)

The current best-practices page does not name an "explore, plan, code, commit" workflow. The label comes from the course references in the gap analysis (M6), not from the official docs. This four-step routine is composed from pieces the docs do describe. ([common workflows](https://code.claude.com/docs/en/common-workflows), [best practices](https://code.claude.com/docs/en/best-practices))

```mermaid
flowchart LR
    E["1 Explore<br/>read-only questions"] --> P["2 Plan<br/>plan mode, no source edits"]
    P -- "No, keep planning" --> P
    P -- "you approve" --> C["3 Code<br/>small change + pass/fail check"]
    C -- "check fails" --> C
    C --> M["4 Commit<br/>read the diff, commit, /clear"]
```

Effort is a dial you can turn at any step. It is not a step of its own.

1. **Explore.** Start broad, then narrow. The docs' prompts include `give me an overview of this codebase`, `explain the main architecture patterns used here`, `find the files that handle user authentication` and `trace the login process from front-end to database`. Optionally, ask for a subagent: `use a subagent to investigate how our auth system handles token refresh`. The subagent reads files in its own context window and reports a summary. Use it to keep noisy output, such as a wide search, out of your way. It costs extra tokens, because every subagent sends its own requests and they count against the same usage as your main conversation. The best-practices page no longer recommends subagents mainly to protect your context window: its "What you can stop doing" table says "Running out of context is rarely the problem anymore. Subagents are still great for parallel work, keeping noisy output out of your way, and independent review, but each of those costs extra tokens." Broad searches also go to the built-in Explore agent on their own. ([common workflows](https://code.claude.com/docs/en/common-workflows), [best practices](https://code.claude.com/docs/en/best-practices))
2. **Plan.** Enter plan mode (section 3.11). Claude reads and proposes, and does not edit source. Read the plan. Edit it with `Ctrl+G` if you wish. Choose "No, keep planning" until it is right. If you are still unsure what you want, the docs suggest a brainstorm prompt that makes Claude interview you and write `SPEC.md`, then a fresh session to build from it (see Part 6 below). ([permission modes](https://code.claude.com/docs/en/permission-modes), [best practices](https://code.claude.com/docs/en/best-practices))
3. **Code.** Approve the plan. Ask for a small change with a pass/fail check, and ask for the command and its output as evidence. For refactors the docs say to ask for the change "while maintaining the same behavior", then `run tests for the refactored code`, in small, testable increments. ([common workflows](https://code.claude.com/docs/en/common-workflows), [best practices](https://code.claude.com/docs/en/best-practices))
4. **Commit.** Review before you commit. `/code-review` reviews the diff in a fresh subagent. `/verify` builds and runs the app. The docs show asking Claude directly for pull requests: `summarize the changes I've made to the authentication module`, then `create a pr`, then refine the description. "Review Claude's generated PR before submitting and ask Claude to highlight potential risks or considerations." The pages we read show no dedicated commit recipe. Reading `git diff`, committing yourself, and then running `/clear` is the content team's advice. `/clear` "costs nothing" and stops the next task paying for the previous task's history. ([common workflows](https://code.claude.com/docs/en/common-workflows), [best practices](https://code.claude.com/docs/en/best-practices))

**Where effort fits.** Use the table in section 3.12. Explore and rename-sized work suit `low` to `medium`. A planned change on code with edge cases suits `high`. Mapping levels to steps is the content team's reading of the docs, not a docs rule.

---

## 5. Small working example

The example uses the small Python project from topic 1.1: a folder with `.venv`, `app.py` and `test_app.py`. Using that project is the content team's choice.

### Part 1 — install, verify, start (learning prototype)

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude --version
cd /path/to/your/project
source .venv/bin/activate
claude
```

Not run by the content team — you will run and verify it in the lab.

Based on the [quickstart](https://code.claude.com/docs/en/quickstart). What we changed: we put the install command, the version check and the start commands in one block, and we added the `source .venv/bin/activate` line from topic 1.1.

**What each line does**

- `curl -fsSL https://claude.ai/install.sh | bash` is the native install for macOS, Linux and WSL. It is the recommended route, and native installs update themselves in the background. ([quickstart](https://code.claude.com/docs/en/quickstart))
- `claude --version` is the check. Run it in a **new** terminal. It prints a version number followed by `(Claude Code)`. If `claude` is not found, the install directory is not on your PATH. (**PATH** is the list of folders your shell searches for commands.) ([quickstart](https://code.claude.com/docs/en/quickstart)) The command `/doctor`, run inside a session, checks installation and configuration issues. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- `cd /path/to/your/project` moves into the project. Claude Code works on the folder you start it in. ([quickstart](https://code.claude.com/docs/en/quickstart))
- `source .venv/bin/activate` activates your virtual environment **before** you launch. The docs say to do this, because each `Bash` command runs in a separate process, so an activate command inside one Bash call does not carry to the next call. ([tools reference](https://code.claude.com/docs/en/tools-reference)) The docs also describe `CLAUDE_ENV_FILE` and SessionStart hooks for making environment variables persist. We do not cover them here.
- `claude` starts an interactive session. The first run asks you to log in through the browser. ([quickstart](https://code.claude.com/docs/en/quickstart))

**Other install routes** ([quickstart](https://code.claude.com/docs/en/quickstart))

- Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`. Git for Windows is recommended so that Claude Code can use the `Bash` tool; without it, Claude Code uses PowerShell.
- Homebrew: `brew install --cask claude-code`. This is the stable channel, about a week behind. It does not update itself; run `brew upgrade claude-code`.
- WinGet: `winget install Anthropic.ClaudeCode`.

**A billing warning.** If the environment variable `ANTHROPIC_API_KEY` is set and you approve the key when asked, the login prompt is skipped. ([quickstart](https://code.claude.com/docs/en/quickstart)) Content team's advice: a key left in your shell from topic 1.6 can therefore move your usage to API billing instead of your subscription. Read what the login screen reports. You can switch accounts later with `/login`. ([quickstart](https://code.claude.com/docs/en/quickstart))

The startup screen also shows the current model. You switch it with `/model`, or with `claude --model <name>` at launch. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### Part 2 — the first session (learning prototype)

Type these at the Claude Code prompt, one at a time.

```text
what does this project do?
add a hello world function to the main file
```

Not run by the content team — you will run and verify it in the lab.

Source: [quickstart](https://code.claude.com/docs/en/quickstart). Unchanged.

**What each line does**

- `what does this project do?` is a read-only question. Claude gathers context and answers. Nothing is changed. It is a safe first request, and it shows you the gather-context phase by itself.
- `add a hello world function to the main file` is a small change. If Claude asks before changing a file, select Yes. ([quickstart](https://code.claude.com/docs/en/quickstart))

While it works, watch the tool-call lines and the permission prompts on screen. Write down each tool name you see. This is how you meet the outcome of this lesson. (Reading the tool names from the transcript is the content team's method.)

### Part 3 — the same change, with a check (learning prototype)

The second prompt in Part 2 has a weakness. It names no check, so "looks done" is all Claude has. ([best practices](https://code.claude.com/docs/en/best-practices)) Here is a better version.

```text
add a function greet(name) to app.py that returns "Hello, <name>!". add a test for it in test_app.py. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
```

Not run by the content team — you will run and verify it in the lab.

This prompt is written by the content team. It follows two patterns from [best practices](https://code.claude.com/docs/en/best-practices): the docs' specific-prompt example ("users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it") and the docs' check line ("run the auth tests after, and keep going until they pass"). The function name, the file names and the pytest command are ours; the file names and the command come from topic 1.1.

**What each part does**

- `add a function greet(name) to app.py that returns ...` names the file, the function and the exact behaviour. Specific prompts save correction rounds. ([best practices](https://code.claude.com/docs/en/best-practices))
- `add a test for it in test_app.py` creates the check.
- `run python -m pytest after, and keep going until the tests pass` tells Claude to run the check and to loop on it. ([best practices](https://code.claude.com/docs/en/best-practices))
- `show me the command you ran and its output` asks for evidence. ([best practices](https://code.claude.com/docs/en/best-practices))

For this request on a Mac, a reasonable expectation is `Read` (the two files), `Edit` or `Write` (the changes) and `Bash` (pytest, and any search). This is an expectation, not a promise. The model chooses its own tools, so record what your session actually shows.

### Part 4 — a short CLAUDE.md (learning prototype)

```markdown
# Commands
- Install: python3 -m pip install -r requirements.txt
- Run all tests: python -m pytest
- Run one test file: python -m pytest test_app.py
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the CLAUDE.md example in [best practices](https://code.claude.com/docs/en/best-practices). What we changed: the docs' example uses `pnpm` commands for a JavaScript project and has more sections (Conventions, Gotchas). We kept only the "Commands" section and swapped in the Python commands from topic 1.1. The swap is a lesson choice, not from the docs.

**What each part does**

- The file holds commands only. Claude cannot reliably guess how your project runs its tests, so this is worth writing down. ([best practices](https://code.claude.com/docs/en/best-practices))
- The test command is the key line. The docs say: "If your repo already has one of these, the single most useful line in your CLAUDE.md is the command that runs it." ([best practices](https://code.claude.com/docs/en/best-practices))
- To confirm the file loaded, run `/context all` in a session. ([best practices](https://code.claude.com/docs/en/best-practices))

### Part 5 — plan mode and effort from the shell (added 2026-11) (learning prototype)

```bash
claude --permission-mode plan
claude --effort high
```

Not run by the content team — you will run and verify it in the lab.

Sources: [common workflows](https://code.claude.com/docs/en/common-workflows) (plan flag), [model configuration](https://code.claude.com/docs/en/model-config) (effort flag). What we changed: two separate one-line snippets in one block. They are two alternatives, not a sequence. Run one, then exit, then try the other.

- `claude --permission-mode plan` starts a session already in plan mode. Ask for the `greet(name)` change from Part 3. Claude should propose a plan and not edit. Read it, then choose an approval option.
- `claude --effort high` starts a session at `high` effort, if your model supports it. Check with `/model` and the startup screen, since unsupported levels fall back. ([model configuration](https://code.claude.com/docs/en/model-config))

In-session effort commands:

```text
/effort
/effort high
/effort auto
```

Not run by the content team — you will run and verify it in the lab.

The model-config page describes these three forms in prose. The block is written by the content team. `/effort` opens a slider, `/effort high` sets and saves `high`, `/effort auto` clears your saved level for this model. ([model configuration](https://code.claude.com/docs/en/model-config))

To make plan mode a project default, put this in `.claude/settings.json` (learning prototype, unchanged from the docs):

```json
{
  "permissions": {
    "defaultMode": "plan"
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [permission modes](https://code.claude.com/docs/en/permission-modes).

### Part 6 — brainstorm to a spec (added 2026-11) (learning prototype)

```text
I want to add rate limiting to the public API but haven't thought it through yet. Interview me until you could write the spec, then write it to SPEC.md.
```

Not run by the content team — you will run and verify it in the lab.

Source: [best practices](https://code.claude.com/docs/en/best-practices). Unchanged. Use it when the approach is unclear. Then start a fresh session to build from `SPEC.md`. For your small Python project, swap in your own idea. That swap is a lesson choice.

### Part 7 — compare two efforts (added 2026-11)

Run the same small task twice, once after `/effort low` and once after `/effort high`. Compare the time taken and the `/usage` output. This is the content team's exercise idea. It is one sample, not a benchmark. If `CLAUDE_CODE_EFFORT_LEVEL` is set in your shell, it overrides `/effort`, so check `env` first. ([model configuration](https://code.claude.com/docs/en/model-config))

---

## 6. Real-world use

### A daily working routine

This sequence is the content team's suggestion. Each piece comes from the docs; the order is ours.

1. **Start from a known state.** If you use Git, begin with a clean working tree or a new branch, so that `git diff` later shows only Claude's changes. (Optional; Git is topic 13.1. This is team advice.)
2. **Activate your environment, then start `claude`** in the project folder. ([tools reference](https://code.claude.com/docs/en/tools-reference), [quickstart](https://code.claude.com/docs/en/quickstart))
3. **Explore or plan first.** Ask a question, or switch to Plan mode with `Shift+Tab`. Plan mode explores and proposes a plan without editing source files. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
4. **Ask for one small change, with a check in the prompt.** ([best practices](https://code.claude.com/docs/en/best-practices))
5. **Read the evidence:** the command Claude ran and its output. ([best practices](https://code.claude.com/docs/en/best-practices))
6. **Read the change yourself.** With Git, that is `git diff`. This review does not depend on checkpoints. (Team advice.)
7. **Commit the change yourself**, if you use Git. (Team advice.)
8. **Run `/clear` between unrelated tasks.** `/clear` starts a new conversation. You can return to the old one with `/resume`. ([quickstart](https://code.claude.com/docs/en/quickstart))

### The routine and effort in daily use (added 2026-11)

The eight-step routine above fits the four-step shape. Steps 3 to 5 are Explore, Plan and Code. Steps 6 and 7 are Commit. Step 8 is the reset before the next task. (This mapping is the content team's.)

- **Use plan mode when the change touches several files or the approach is unclear.** Skip it for tiny changes such as a rename or a one-line fix. This is a rule of thumb, not a docs statement.
- **Choose effort by the work.** Keep `medium` for everyday, clearly scoped features. Use `/effort high` for a bug in code you did not write. Use `/effort low` for fast back-and-forth. Keep `max` for hard unattended problems. ([best practices](https://code.claude.com/docs/en/best-practices))
- **Set a team default carefully.** Plan mode can be a project default in `.claude/settings.json`. The `effortLevel` key can hold a default level but does not accept `max` (nor does `modelSettings`). ([permission modes](https://code.claude.com/docs/en/permission-modes), [model configuration](https://code.claude.com/docs/en/model-config))
- **After two failed corrections, `/clear` and write a better prompt.** ([best practices](https://code.claude.com/docs/en/best-practices))
- **Committing and PRs.** The docs say Claude opens PRs with `gh` installed and signed in. You need git installed and a repo with a clean tree. ([best practices](https://code.claude.com/docs/en/best-practices), [common workflows](https://code.claude.com/docs/en/common-workflows))
- **Rewinding.** `/rewind` or `Esc` twice rolls code and/or conversation back. Checkpoints "work alongside git rather than replacing it" and do not restore files that only a `Bash` command touched. ([best practices](https://code.claude.com/docs/en/best-practices))

### Commands you will use most

| Command | What it does |
|---|---|
| `claude` | Starts an interactive session. |
| `claude "task"` | Starts an interactive session with a first prompt. |
| `claude -p "query"` | Runs one query, prints the answer and exits. |
| `claude -c` | Continues the most recent conversation in the current directory. |
| `claude -r` | Resumes a previous conversation. |
| `/clear` | Starts a new conversation. |
| `/help` | Shows help. |
| `/exit`, or Ctrl+D twice | Leaves the session. |

Source: [quickstart](https://code.claude.com/docs/en/quickstart).

```bash
claude -p "explain this function"
claude -c
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Source: [quickstart](https://code.claude.com/docs/en/quickstart). Unchanged.

The first line asks one question and exits. The second reopens your latest conversation in this folder. `claude --continue` and `claude --resume` reopen a session under the same ID. `--fork-session`, or `/branch` inside a session, copies the history into a new session ID instead. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### Giving Claude more to work with

- Type `@` plus a path to include a file in your prompt. ([best practices](https://code.claude.com/docs/en/best-practices))
- Paste screenshots. ([best practices](https://code.claude.com/docs/en/best-practices))
- Pipe output in from the shell: `cat error.log | claude -p "what's going on here"`. ([best practices](https://code.claude.com/docs/en/best-practices))

### Managing context in a long session

- `/context` shows what is using space in the context window. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- `/compact focus on the API changes` compacts now and steers what is kept. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### Making the check stricter

In a team, a line in the prompt is the loosest form of check. The docs list these, from loose to strict. ([best practices](https://code.claude.com/docs/en/best-practices))

1. A line in the prompt, such as "run the auth tests after, and keep going until they pass".
2. `/goal` — a separate model checks a condition after every turn.
3. A `Stop` hook — your script runs when Claude tries to end its turn. If the script exits with code 2, Claude is sent back to work. The harness enforces this. (Hooks are topic 4.4.)
4. `/code-review` — reviews the diff in a fresh subagent.

There is also `/verify`, which has Claude build and run the app and look at the result. ([best practices](https://code.claude.com/docs/en/best-practices))

### Reducing permission prompts safely

Commands you approve again and again, such as `npm test` or `git status`, can be allowed in `.claude/settings.json`. A permission rule has the form `ToolName(specifier)`, for example `Bash(npm run *)` or `Edit(/src/**)`. ([tools reference](https://code.claude.com/docs/en/tools-reference), [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) Notice that the rule starts with a tool name from section 3.4. Topic 3.4 teaches rules in full.

### Team and personal instructions

CLAUDE.md is shared with the project. Personal preferences go in `CLAUDE.local.md`, which you add to `.gitignore`. ([best practices](https://code.claude.com/docs/en/best-practices))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Without a check, "looks done" is all Claude has.** A claim such as "All tests pass" tells you very little on its own. ([best practices](https://code.claude.com/docs/en/best-practices))
- **Instructions in prompts and CLAUDE.md are not guaranteed.** Prompts, CLAUDE.md and skills are non-deterministic: Claude decides whether to follow them. Hooks, deny rules and managed settings are deterministic: the harness enforces them. If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, that line belongs in a hook. ([best practices](https://code.claude.com/docs/en/best-practices))
- **Checkpoints are not a full undo.** They cover file changes only and cannot undo remote actions such as database changes, API calls or deployments. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- **Long sessions lose early instructions.** Compaction is automatic. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- **`Bash` keeps no shell state between commands, and it times out.** Two minutes by default, ten at most. ([tools reference](https://code.claude.com/docs/en/tools-reference))
- **It costs money.** Every request calls a model. ([quickstart](https://code.claude.com/docs/en/quickstart))
- **Defaults move.** The default mode and default tool set have changed across recent versions. ([tools reference](https://code.claude.com/docs/en/tools-reference), [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

**Limits of plan mode and effort (added 2026-11)**

- **Plan mode is not fully read-only for commands.** Claude can run shell commands to explore. Commands outside the built-in read-only set may prompt, or be reviewed by the auto-mode classifier when auto mode is available and `useAutoModeDuringPlan` is on (the default). ([permission modes](https://code.claude.com/docs/en/permission-modes))
- **Pressing `Shift+Tab` at the approval prompt approves the plan.** Press `Esc` first if you only want to leave. ([permission modes](https://code.claude.com/docs/en/permission-modes))
- **Higher effort costs more time and tokens.** ([best practices](https://code.claude.com/docs/en/best-practices))
- **`max` may overthink.** The docs say to test before adopting it broadly. ([model configuration](https://code.claude.com/docs/en/model-config))
- **Effort is not supported on every model**, and an unsupported level silently falls back. ([model configuration](https://code.claude.com/docs/en/model-config))
- **The routine name is not official.** It is a name used in the course references listed in the gap analysis (M6), and it is not used on the official docs pages we opened. Do not search the docs for "explore, plan, code, commit". The pieces are documented, but the sequence is composed from them.
- **Skip plan mode for tiny changes** (a rename, a one-line fix). It adds a step with no gain. This is the content team's rule of thumb.

**Alternatives and trade-offs**

| Choice | What you gain | What you give up |
|---|---|---|
| Manual mode | You see and approve each edit and command. | Many prompts; slower. |
| Accept edits mode | File edits and common filesystem commands run without asking. | You review edits after they land, not before. |
| Auto mode | A classifier reviews most actions and blocks risky ones, so few prompts. | You rely on the classifier rather than your own approval. |
| Plan mode | A plan to read before any source file changes. | An extra step before the work starts. |
| `claude -p "query"` | One answer, then exit. Fits a quick question or a pipe. | No back-and-forth. |

Mode behaviour: [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works). `claude -p`: [quickstart](https://code.claude.com/docs/en/quickstart). The "what you give up" column is the content team's judgement.

**When not to use it**

These three points are the content team's judgement, built on the limits above.

- When you cannot give it a check. With no test, build or other pass-or-fail signal, you can only trust the report. Write the check first.
- When the action cannot be undone locally. Checkpoints do not cover databases, APIs or deployments. Do not let a first session touch those.
- While you are learning a skill for the first time. Claude Code will do the task for you, which is the opposite of practice. In this curriculum you implement first.

---

## 8. Common mistakes

**1. Accepting "done" without evidence**

- *How to spot it:* the final message says the tests pass, but the transcript shows no test command and no output.
- *How to fix it:* put the check in the prompt, and ask for "the command it ran and its output". ([best practices](https://code.claude.com/docs/en/best-practices))

**2. A vague request**

- *How to spot it:* several correction rounds; Claude changes the wrong file or solves a different problem.
- *How to fix it:* name the symptom, the place to look and the check, as in the docs' example about the login bug. ([best practices](https://code.claude.com/docs/en/best-practices))

**3. Starting `claude` without activating the virtual environment**

- *How to spot it:* a `Bash` call to pytest fails because pytest or a package is not found, although it works in your own terminal.
- *How to fix it:* exit, activate the environment, then launch again. Each `Bash` command runs in a separate process, so an activate command inside one Bash call does not carry to the next call; the docs say to activate before launching. ([tools reference](https://code.claude.com/docs/en/tools-reference))

**4. Expecting `Grep` and `Glob` on a Mac**

- *How to spot it:* you look for `Grep` in the transcript and see only `Bash` running `grep` or `find`. Or a rule or hook written for `Grep` never fires.
- *How to fix it:* nothing is broken. On macOS, Linux and WSL these searches are `Bash` calls by default. ([tools reference](https://code.claude.com/docs/en/tools-reference))

**5. Treating checkpoints as a complete safety net**

- *How to spot it:* you rewind, the files return, but a remote change is still there.
- *How to fix it:* checkpoints cover file changes only. Keep remote systems out of reach in early sessions, and review each command before approving it. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

**6. One endless session for unrelated tasks**

- *How to spot it:* Claude forgets an instruction you gave early on.
- *How to fix it:* run `/clear` between unrelated tasks. Check usage with `/context`. Put lasting rules in CLAUDE.md. ([quickstart](https://code.claude.com/docs/en/quickstart), [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

**7. A long CLAUDE.md**

- *How to spot it:* the file is over 200 lines, or it repeats what the code already shows.
- *How to fix it:* keep only what Claude cannot find by reading the repo. Start with the test command. ([best practices](https://code.claude.com/docs/en/best-practices))

**8. Adding capital letters to a CLAUDE.md rule that keeps being missed**

- *How to spot it:* the same line has been strengthened several times and is still ignored sometimes.
- *How to fix it:* that rule needs enforcement by the harness, not more emphasis. It belongs in a hook (topic 4.4). ([best practices](https://code.claude.com/docs/en/best-practices))

**9. Surprise billing from a leftover API key**

- *How to spot it:* the first run does not ask you to log in through the browser, or it asks you to approve a key.
- *How to fix it:* check whether `ANTHROPIC_API_KEY` is set in your shell. Use `/login` to choose the account you intend. ([quickstart](https://code.claude.com/docs/en/quickstart)) The billing consequence is content team advice.

**10. `claude: command not found` after installing**

- *How to spot it:* the install finished, but `claude --version` fails.
- *How to fix it:* open a new terminal and try again. If it still fails, the install directory is not on your PATH. ([quickstart](https://code.claude.com/docs/en/quickstart)) We did not open the docs' "Fix your PATH" section, so this lesson cannot give the exact steps.

**11. Waiting for Claude to finish going the wrong way**

- *How to spot it:* you can see it is on the wrong path, and you sit and watch.
- *How to fix it:* press `Esc` to stop it now. Or type the correction and press `Enter`; Claude reads it after the current tool calls finish. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

### Added 2026-11: plan mode, effort and the routine

**12. Approving a plan by accident**

- *How to spot it:* you pressed `Shift+Tab` at the plan prompt meaning to leave, and Claude started editing.
- *How to fix it:* press `Esc` first at the approval prompt. Rewind with `Esc` twice if edits landed. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**13. Approving a plan you did not read**

- *How to spot it:* the first edit surprises you.
- *How to fix it:* choose "No, keep planning" and say what to change, or edit the plan with `Ctrl+G`. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**14. `/effort` seems to do nothing**

- *How to spot it:* you set a level, but the behaviour does not change.
- *How to fix it:* check three things. `CLAUDE_CODE_EFFORT_LEVEL` in your shell overrides a level picked with `/effort` or `/model`, by precedence. Your model may not support the level and may have fallen back. Or an organisation default effort level is in play, which the model-config page mentions; ask who manages your settings. Note that pressing `s` in the slider does take effect now. It applies the level to this session only, so the level will not persist into a new session. ([model configuration](https://code.claude.com/docs/en/model-config))

**15. Setting `max` as a permanent default**

- *How to spot it:* you put `max` in `effortLevel` and it is rejected, or you use it for everyday work and spend heavily.
- *How to fix it:* `effortLevel` does not accept `max`, and neither does `modelSettings`. Use `medium` for everyday work and save `max` for hard unattended problems. ([model configuration](https://code.claude.com/docs/en/model-config), [best practices](https://code.claude.com/docs/en/best-practices))

**16. Using "think hard" to get more reasoning**

- *How to spot it:* the prompt says "think hard" and nothing changes.
- *How to fix it:* those phrases are not recognized as keywords. Use `ultrathink` for one turn, or `/effort`. ([model configuration](https://code.claude.com/docs/en/model-config))

**17. Skipping the review before committing**

- *How to spot it:* you commit straight after "done", with no diff read and no evidence seen.
- *How to fix it:* read the diff, ask for the command and its output, and consider `/code-review`. For a PR, ask Claude to highlight risks and review the PR before submitting. ([best practices](https://code.claude.com/docs/en/best-practices), [common workflows](https://code.claude.com/docs/en/common-workflows))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You type "add a function and a test, then run the tests". Describe what happens next in terms of the three phases. For each phase, name the built-in tool or tools you expect, and say which of them ask for permission in Manual mode. Then explain why, on a Mac, the search step shows `Bash` and not `Grep`.
2. Claude reports "All tests pass". Why is that sentence not enough? What two things should you have put in your request, and what do you look for in the transcript before you accept the result?
3. You made a change you regret. What can a checkpoint undo, and what can it not undo? Then explain the difference between an instruction in CLAUDE.md and a rule enforced by the harness, and say when a CLAUDE.md line should become a hook.

**Added 2026-11**

4. Describe the four-step routine (explore, plan, code, commit) for a change that touches three files. For each step, say what you do, which mode you are in, and what evidence you want before moving on. Then say which change you would skip plan mode for, and why.
5. Explain what effort level does and what it costs. Name a task for `low`, one for `high` and one for `max`. Then say three reasons `/effort high` might not take effect (or not persist), and which setting wins if several are set.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Quickstart — https://code.claude.com/docs/en/quickstart
- How Claude Code works — https://code.claude.com/docs/en/how-claude-code-works
- Tools reference — https://code.claude.com/docs/en/tools-reference
- Best practices — https://code.claude.com/docs/en/best-practices (read in full, re-read on 2026-11-26)
- Changelog — https://code.claude.com/docs/en/changelog (we read only the first 100,000 characters)
- (added 2026-11) Common workflows — https://code.claude.com/docs/en/common-workflows
- (added 2026-11) Permission modes, plan mode section — https://code.claude.com/docs/en/permission-modes (first 100,000 of 121,905 characters read)
- (added 2026-11) Model configuration, effort section — https://code.claude.com/docs/en/model-config (first 100,000 of 134,659 characters read)
- Optional, not opened by us: Claude Code 101 (Claude Academy) — https://academy.claude.com/courses/claude-code-101

**Not verified — check in the lab before relying on it**

- No command or prompt in this lesson has been run.
- What the tool-call lines and permission prompts look like on screen. The lesson tells you to read tool names from them but cannot show an example.
- Prices for subscriptions and API usage.
- The steps to fix PATH after installing, and the rest of the install troubleshooting page.
- The default model. The docs say Opus 5.5 at medium effort on most plans (best practices, 2026-11-26); check yours on the startup screen.
- (added 2026-11) No official page we opened names an "explore, plan, code, commit" workflow, and none shows a dedicated commit recipe. The four-step routine is the content team's composition.
- (added 2026-11) Unread parts of the permission-modes and model-config pages, including `ultracode` details. Changelog entries for effort and plan mode were not checked. The course references in GAP_ANALYSIS.md were not checked.
- (added 2026-11) Nothing in Parts 5 to 7 has been run. The look of the plan approval prompt and the `/effort` slider is unverified.
- Git commands. `git diff` and committing are named as team advice only; topic 13.1 teaches them.
