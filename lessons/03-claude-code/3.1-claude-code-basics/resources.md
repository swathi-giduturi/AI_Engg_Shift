# Resources: 3.1 Claude Code basics (setup, first session, built-in tools, daily routine)

Researched 2026-11-25. Pages opened this run: quickstart, tools-reference, how-claude-code-works, best-practices (first ~270 lines on 2026-11-25; full page re-read on 2026-11-26, and facts A12, A13, A21, A22 come from its later sections), changelog (first 100,000 characters only).

## 1. Key facts

1. Claude Code is an agentic assistant that runs in your terminal. When given a task it works through three phases: gather context, take action, verify results. These blend together and repeat until the task is done; you can interrupt at any point. https://code.claude.com/docs/en/how-claude-code-works
2. The agentic loop is powered by two components: models that reason and tools that act. Claude Code is the layer around the model that provides the tools and manages the context; this layer is called the "agentic harness". https://code.claude.com/docs/en/how-claude-code-works
3. Built-in tools fall into five categories: File operations (read, edit, create, rename), Search (find files by pattern, regex content search), Execution (shell commands, servers, tests, git), Web (search the web, fetch docs), Code intelligence (type errors, jump to definition; needs a code intelligence plugin). https://code.claude.com/docs/en/how-claude-code-works
4. Tool names are the exact strings used in permission rules, subagent tool lists and hook matchers. Core names: `Read` (reads file contents, no permission needed), `Edit` (targeted edits, permission Yes), `Write` (creates or overwrites files, Yes), `Bash` (runs shell commands, Yes), `Glob` (find files by pattern, No), `Grep` (search file contents, No), `WebFetch` (fetch a URL, Yes), `WebSearch` (web search, Yes), `LSP` (code intelligence via language servers, No), `Agent` (spawns a subagent in its own context window, No), `AskUserQuestion` (multiple-choice questions to clarify, No), `Skill` (runs a skill, some). The "Permission required" column describes Manual mode for paths inside the working directory. https://code.claude.com/docs/en/tools-reference
5. Task-list tools: `TaskCreate`, `TaskGet`, `TaskList`, `TaskUpdate` manage tasks. `TodoWrite` is "Disabled by default in favor of" these; `CLAUDE_CODE_ENABLE_TASKS=0` re-enables it. Under "Task tool availability" the page says the task-tracking tools (`TaskCreate`, `TaskGet`, `TaskUpdate`, `TaskList`, `TodoWrite`) "are available by default only on Opus 4.7, Sonnet 4.6, Haiku 4.5, and earlier models"; on every other model they are left out unless you opt in with `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, `--allowedTools TaskCreate`, or `--tools`. In background and cloud sessions they are provided on every model. The default set described applies in v2.1.268 and later. https://code.claude.com/docs/en/tools-reference
6. Plan-mode tools: `EnterPlanMode` ("Switches to plan mode to design an approach before coding", no permission) and `ExitPlanMode` ("Presents a plan for approval and exits plan mode", permission Yes). https://code.claude.com/docs/en/tools-reference
7. IMPORTANT for the lesson: on macOS, Linux and WSL, `Glob` and `Grep` are NOT in the default tool set. Claude searches with `find` and `grep` through the `Bash` tool instead (embedded `bfs` and `ugrep`), so those searches reach hooks and permission rules as `Bash` calls. On Windows Glob/Grep are default. They return on macOS/Linux/WSL if you name them in `--tools` or `--allowedTools` at startup, if `Bash` is removed, or via a subagent that lists them without `Bash`. A learner on a Mac may therefore see Bash, not Grep or Glob, in the transcript. https://code.claude.com/docs/en/tools-reference
8. `Edit` does exact string replacement with `old_string` and `new_string`, no regex or fuzzy matching. Three checks: read-before-edit (older models always require a prior read; newer models can edit an unread file when reading would not need a permission prompt), match (`old_string` must appear exactly as written, one whitespace difference misses), uniqueness (`old_string` must appear exactly once, otherwise a longer string or `replace_all: true`). https://code.claude.com/docs/en/tools-reference
9. `Grep` is built on ripgrep (ripgrep regex syntax, not POSIX). Output modes: `files_with_matches` (file paths only, default), `content` (matching lines with file and line number), `count` (match count per file). Grep respects `.gitignore`. https://code.claude.com/docs/en/tools-reference
10. `Glob` supports `**`, for example `**/*.js`; results are sorted by modification time and capped at 100 files; it does not respect `.gitignore` by default. https://code.claude.com/docs/en/tools-reference
11. `Bash` runs each command in a separate process. Environment variables do not persist between commands (an `export` is not available in the next). Default timeout is two minutes (`BASH_DEFAULT_TIMEOUT_MS`), ceiling ten minutes (`BASH_MAX_TIMEOUT_MS`). The page says "Activate your virtualenv or conda environment before launching Claude Code. To make environment variables persist across Bash commands, set `CLAUDE_ENV_FILE` to a shell script before launching Claude Code, or use a SessionStart hook to populate it dynamically." (Section "What persists between commands".) Wording for the lesson: an activate command inside one Bash call does not carry to the next call; the docs say to activate before launching; `CLAUDE_ENV_FILE` and SessionStart hooks exist and can be covered later. Also from that section: Claude's `cd` carries over only from a foreground command that exits 0 and ends inside the project or an added working directory. Long processes can run with `run_in_background: true`; list and stop with `/tasks`. https://code.claude.com/docs/en/tools-reference
12. Example of tool chaining the docs give for "fix the failing tests": run the test suite, read the error output, search for the relevant source files, read those files, edit the files, run the tests again to verify. https://code.claude.com/docs/en/how-claude-code-works
13. Permission modes (cycle with `Shift+Tab`): Auto (a classifier reviews most actions and blocks risky ones; per the page, the built-in starting mode for interactive terminal and VS Code sessions from v2.1.283, earlier only on Pro, Max, Ultra and Team plans), Manual (asks before file edits and shell commands), Accept edits (edits files and runs common filesystem commands like `mkdir` and `mv` without asking, asks for other commands), Plan (explores and proposes a plan without editing source files). https://code.claude.com/docs/en/how-claude-code-works
14. Checkpoints: before Claude edits a file it snapshots the contents. Press `Esc` twice to rewind, or ask Claude to undo. Checkpoints are separate from git, cover only file changes, and cannot undo remote actions (databases, APIs, deployments). https://code.claude.com/docs/en/how-claude-code-works
15. Interrupt and steer: `Esc` stops Claude immediately (running tool call cancelled). Typing a correction and pressing `Enter` queues it; Claude reads it after current tool calls finish in the same turn. https://code.claude.com/docs/en/how-claude-code-works
16. Sessions are saved locally as plaintext JSONL under `~/.claude/projects/`. Each new session starts with a fresh context window. `claude --continue` / `claude --resume` reopen a session under the same ID; `--fork-session` or `/branch` copies history into a new session ID. https://code.claude.com/docs/en/how-claude-code-works
17. Context: the window holds conversation, file contents, command outputs, CLAUDE.md, auto memory, loaded skills and system instructions. Compaction is automatic; early instructions can be lost, so "Put persistent rules in CLAUDE.md". `/context` shows what uses space; `/compact focus on the API changes` steers what is kept. https://code.claude.com/docs/en/how-claude-code-works
18. `/init` generates a starter CLAUDE.md. `/doctor` runs a setup checkup for installation and configuration issues. https://code.claude.com/docs/en/how-claude-code-works
19. Shell commands: `claude` (interactive), `claude "task"` (interactive with initial prompt), `claude -p "query"` (one-off query then exit), `claude -c` (continue most recent conversation in current directory), `claude -r` (resume a previous conversation). Session commands: `/clear` (new conversation; resume the old one with `/resume`), `/help`, `/exit` or Ctrl+D twice. https://code.claude.com/docs/en/quickstart
20. Quickstart first-session flow: `cd /path/to/your/project`, run `claude`, log in on first use, ask a question such as "what does this project do?", then a small change such as "add a hello world function to the main file"; if Claude asks before changing, select Yes. "Claude Code reads your project files as needed. You don't have to manually add context." https://code.claude.com/docs/en/quickstart
21. Best-practices core point: "Give Claude something it can run that comes back pass or fail." If Claude has no check, "looks done" is all it has. The check can be a test file, a build exit code, a linter, a diff script or a browser screenshot. "If your repo already has one of these, the single most useful line in your CLAUDE.md is the command that runs it." https://code.claude.com/docs/en/best-practices
22. Ways to enforce a check, from loose to strict: a line in the prompt ("run the auth tests after, and keep going until they pass"); `/goal` (a separate model checks a condition after every turn); a `Stop` hook (runs your script when Claude tries to end its turn, sends Claude back to work if the script exits with code 2; enforced by the harness); `/code-review` (reviews the diff in a fresh subagent). https://code.claude.com/docs/en/best-practices
23. Ask Claude for evidence: "the command it ran and its output". "'All tests pass' on its own tells you very little." `/verify` has Claude build and run the app and look at the result. https://code.claude.com/docs/en/best-practices
24. Specific prompts save correction rounds. Docs example: instead of "fix the login bug", write "users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it". Use `@` plus a path to include a file; paste screenshots; pipe output with `cat error.log | claude -p "what's going on here"`. https://code.claude.com/docs/en/best-practices
25. Keep CLAUDE.md short: only what Claude cannot find by reading the repo (test, typecheck and lint commands, how to run one test file, misleading places, decisions not in the repo). The memory guide recommends staying under 200 lines. Personal preferences go in `CLAUDE.local.md`, added to `.gitignore`. Run `/context all` to confirm the file loaded. https://code.claude.com/docs/en/best-practices
26. Instruction types: prompts, CLAUDE.md and skills are non-deterministic (Claude decides). Hooks, deny rules and managed settings are deterministic (the harness enforces). If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, the line belongs in a hook. https://code.claude.com/docs/en/best-practices
27. Permission rule format is `ToolName(specifier)`, for example `Bash(npm run *)`, `Read(~/secrets/**)`, `Edit(/src/**)`, `WebFetch(domain:example.com)`, `WebSearch` (no specifier). They go in `permissions.allow` / `permissions.deny` in settings, in `/permissions`, or in `--allowedTools` / `--disallowedTools`. Commands like `npm test` or `git status` can be allowed in `.claude/settings.json`. https://code.claude.com/docs/en/tools-reference and https://code.claude.com/docs/en/how-claude-code-works
28. Bash output limits: valid results inline up to roughly 30,000 characters; failures up to roughly 10,000 characters (head-and-tail excerpt). https://code.claude.com/docs/en/tools-reference

### 1b. Key facts: explore-plan-code-commit routine and effort level (added 2026-11)

Pages opened 2026-11-26: common-workflows, permission-modes (first 100,000 of 121,905 characters), model-config (first 100,000 of 134,659 characters), best-practices (full, re-read). Note: the current best-practices page does NOT name an "explore, plan, code, commit" workflow; the routine below is assembled from the pieces the docs do describe (see section 7).

A1. Plan mode: "Plan mode tells Claude to research and propose changes without making them. Claude can read files and run shell commands to explore, and it writes a plan, but it does not edit your source." Edits stay blocked until you approve the plan (except interactive terminal sessions with bypass permissions available). https://code.claude.com/docs/en/permission-modes
A2. Ways to enter plan mode: press `Shift+Tab` during a session; prefix a single prompt with `/plan`; start with `claude --permission-mode plan`; make it a project default with `"permissions": {"defaultMode": "plan"}` in `.claude/settings.json`. The status bar shows `⏸ plan mode on`. https://code.claude.com/docs/en/permission-modes and https://code.claude.com/docs/en/common-workflows
A3. Leaving plan mode: with no approval prompt open, `Shift+Tab` again. At the approval prompt press `Esc` first, "since pressing `Shift+Tab` there approves the plan." https://code.claude.com/docs/en/permission-modes
A4. When the plan is ready, Claude presents it with options: "Yes, and use auto mode" (reads "Yes, auto-accept edits" if auto mode is unavailable), "Yes, manually approve edits" (review each edit), "No, keep planning" (stay in plan mode and tell Claude what to change). Approving exits plan mode and Claude starts editing. https://code.claude.com/docs/en/permission-modes
A5. `Ctrl+G` at the plan prompt opens the plan in your default text editor so you can edit it before Claude proceeds. With `showClearContextOnPlanAccept` enabled, an extra first option approves the plan and clears the planning context. https://code.claude.com/docs/en/permission-modes
A6. Tools behind plan mode: `EnterPlanMode` and `ExitPlanMode` (already in fact 6 above). During planning, shell commands outside the built-in read-only set may prompt, or be reviewed by the auto-mode classifier when auto mode is available and `useAutoModeDuringPlan` is on (default). https://code.claude.com/docs/en/permission-modes
A7. Explore step: start broad, then narrow. Docs prompts: `give me an overview of this codebase`, `explain the main architecture patterns used here`, `find the files that handle user authentication`, `trace the login process from front-end to database`. https://code.claude.com/docs/en/common-workflows
A8. Optional subagent during Explore: `use a subagent to investigate how our auth system handles token refresh`. The subagent reads files in its own context window and reports a summary (common-workflows). Broad searches also go to the built-in Explore agent on their own. Best-practices lists when subagents pay off: parallel work, "Keeping long output, like a full test run or a wide search, out of your main conversation", an independent reviewer, and fewer tools; and says "What they cost you is mostly tokens, since every subagent sends its own requests and they count against the same usage as your main conversation." Best-practices' "What you can stop doing" table marks this advice as outdated. Old advice: "Use subagents to protect your context window". Why it's gone: "Running out of context is rarely the problem anymore. Subagents are still great for parallel work, keeping noisy output out of your way, and independent review, but each of those costs extra tokens." So teach the subagent as a way to keep noisy output out of the way, at extra token cost, not as a main way to protect the context window. https://code.claude.com/docs/en/common-workflows and https://code.claude.com/docs/en/best-practices (re-opened 2026-11-26)
A9. Brainstorm a spec first: `I want to add rate limiting to the public API but haven't thought it through yet. Interview me until you could write the spec, then write it to SPEC.md.` Then start a fresh session to build from SPEC.md. https://code.claude.com/docs/en/best-practices
A10. Code step with a check: give Claude something that "comes back pass or fail" and ask for evidence (the command and its output). Docs refactor pattern: ask for changes "while maintaining the same behavior", then `run tests for the refactored code`; do refactoring "in small, testable increments". https://code.claude.com/docs/en/common-workflows and https://code.claude.com/docs/en/best-practices
A11. Commit step: the docs show asking Claude directly for pull requests: `summarize the changes I've made to the authentication module`, then `create a pr`, then refine the description. "Review Claude's generated PR before submitting and ask Claude to highlight potential risks or considerations." The pages read show no dedicated commit recipe and no "explore, plan, code, commit" label. https://code.claude.com/docs/en/common-workflows
A12. Review before commit: `/code-review` reviews the diff in a fresh subagent; `/verify` builds and runs the app. `/rewind` or `Esc` twice rolls code and/or conversation back; checkpoints "work alongside git rather than replacing it" and do not restore files only a Bash command touched. https://code.claude.com/docs/en/best-practices
A13. Between tasks: `/clear` "costs nothing" and stops the next task paying for the previous task's history; `/clear oauth-migration` names the session you leave. After two failed corrections, `/clear` and write a better prompt. https://code.claude.com/docs/en/best-practices
A14. Effort definition: "Effort levels control adaptive reasoning, which lets the model decide whether and how much to think on each step based on task complexity." Levels in order: `low`, `medium`, `high`, `xhigh`, `max`. https://code.claude.com/docs/en/model-config
A15. Meaning of each level (from the "Choose an effort level" table): `low` = quick exchanges where you review each result (brainstorm, first sketch, rename); `medium` = default on Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5; `high` = verification matters or edge cases likely (bug in existing codebase); `xhigh` = deeper reasoning at higher token spend (default on Opus 4.7); `max` = hard problems worked without you (security vulnerabilities), "may show diminishing returns and is prone to overthinking, so test before adopting it broadly". https://code.claude.com/docs/en/model-config
A16. Model support: Opus 5.5, Sonnet 5.5, Haiku 5.5, Opus 5, Sonnet 5, Opus 4.8, Opus 4.7 and Fable models take all five levels; Opus 4.6 and Sonnet 4.6 take `low`, `medium`, `high`, `max`. "Models not listed here do not support effort." An unsupported level falls back to the highest supported level at or below it (`xhigh` runs as `high` on Opus 4.6). https://code.claude.com/docs/en/model-config
A17. How to set effort: `/effort` (no argument opens a slider), `/effort <level>`, `/effort auto` (clears your saved level for the active model), `/model` picker arrow keys, launch flag `claude --effort high`, env var `export CLAUDE_CODE_EFFORT_LEVEL=high` (`auto` or `unset` sends no level), settings key `effortLevel` (accepts `low`, `medium`, `high`, `xhigh`), and `effort` in skill or subagent frontmatter. https://code.claude.com/docs/en/model-config
A18. Precedence, first that applies: (1) `CLAUDE_CODE_EFFORT_LEVEL`, (2) level picked in session (`/effort`, `/model`), (3) `--effort` flag, (4) settings (`modelSettings` per-model level or `effortLevel`), (5) model default. https://code.claude.com/docs/en/model-config
A19. Scope: Enter in the `/effort` slider, or a level typed after `/effort`, saves it as your default; `s` in the slider applies it to this session only (v2.1.257 or later). `max` is not accepted by the `effortLevel` settings key or in `modelSettings` (page: "`max` isn't accepted as a level in either key"), and is session-only unless set via `CLAUDE_CODE_EFFORT_LEVEL`. Note: `s` applies the level to the current session (it takes effect now); it is just not saved for later sessions. https://code.claude.com/docs/en/model-config
A20. `ultrathink`: include it anywhere in a prompt for deeper reasoning on that turn without changing your session effort. It also raises that turn to `xhigh` in the terminal prompt (v2.1.311+). Disable with `CLAUDE_CODE_DISABLE_ULTRATHINK=1`. Phrases like "think hard" are not recognized as keywords. https://code.claude.com/docs/en/model-config
A21. Best-practices guidance: effort "is the main control for how long Claude thinks, and it replaces most of what people used to do with prompt wording." `medium` "is plenty for everyday feature work with a clear scope"; raise with `/effort high` or `/effort xhigh` for edge-case-heavy work (bug in code you didn't write, flaky test); lower with `/effort low` for fast back-and-forth; save `max` for hard unattended problems. https://code.claude.com/docs/en/best-practices
A22. Best-practices says a new session "runs Claude Opus 5.5 at medium effort on most plans and providers" and that interactive terminal and VS Code sessions start in auto mode. Higher effort costs more time and tokens (the page says the extra goes into checking more edge cases and verifying more work). `/usage` shows where usage went. https://code.claude.com/docs/en/best-practices

## 2. Setup facts

- Needs: a terminal, a code project, and one of: a Claude subscription (Pro, Max, Ultra, Team or Enterprise), a Claude Console account (API access with pre-paid credits), or a supported cloud provider (Bedrock, Google Cloud's Agent Platform, Microsoft Foundry). https://code.claude.com/docs/en/quickstart
- Install on macOS, Linux, WSL (native, recommended): `curl -fsSL https://claude.ai/install.sh | bash`. https://code.claude.com/docs/en/quickstart
- Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`. Windows CMD: `curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd`. Git for Windows is recommended so Claude Code can use the Bash tool; otherwise it uses PowerShell. https://code.claude.com/docs/en/quickstart
- Homebrew: `brew install --cask claude-code` (stable channel, about a week behind) or `claude-code@latest`; does not auto-update (`brew upgrade claude-code`). WinGet: `winget install Anthropic.ClaudeCode`. Native installs auto-update in the background. https://code.claude.com/docs/en/quickstart
- Verify: open a new terminal and run `claude --version`; it prints a version number followed by `(Claude Code)`. If `claude` is not found, the install directory is not on PATH (page links to its "Fix your PATH" section; not opened). https://code.claude.com/docs/en/quickstart
- Login: first run of `claude` prompts you to log in via browser. If `ANTHROPIC_API_KEY` is set and you approve the key when asked, the login prompt is skipped. Switch accounts later with `/login`. https://code.claude.com/docs/en/quickstart
- Cost: a subscription or pre-paid Console credits are needed; the quickstart gives no price. Any model use costs money, so keep exercises small. (Prices not verified.)
- Model: the startup screen shows the current model; switch with `/model` or `claude --model <name>`. https://code.claude.com/docs/en/how-claude-code-works
- Windows Git Bash and `Monitor` details are out of scope for this topic.

29. pytest collection errors (for the exercise R6 fix). The pytest source (`_pytest/main.py`, shown on the docs site) stops the run when `session.testsfailed and not session.config.option.continue_on_collection_errors`, using the message `f"{session.testsfailed} error{'s' if session.testsfailed != 1 else ''} during collection"` raised as `Interrupted`; the option `--continue-on-collection-errors` has help text "Force test execution even if collection errors occur". So an ImportError in one test file is a collection error: a plain `python -m pytest` stops with "Interrupted: 1 error during collection" and runs no tests. Run files separately (`python -m pytest test_textkit.py`, `python -m pytest test_truncate.py`) or add `--continue-on-collection-errors`. https://docs.pytest.org/en/stable/_modules/_pytest/main.html (the "Interrupted: " prefix in terminal output is not shown on this page; the how-to usage page https://docs.pytest.org/en/stable/how-to/usage.html does not mention collection errors.)

### 2b. Setup facts for the addition (added 2026-11)

- No new install needed. Plan mode: `claude --permission-mode plan` or `Shift+Tab`. Effort: `/effort`, `claude --effort <level>`, `CLAUDE_CODE_EFFORT_LEVEL`. https://code.claude.com/docs/en/permission-modes and https://code.claude.com/docs/en/model-config
- Check your model supports the level you set (see A16); the startup screen and `/model` show the current model. Effort changes token spend. https://code.claude.com/docs/en/model-config
- Committing: git installed and a repo with a clean tree; creating PRs uses `gh pr create` (or `glab mr create`) which needs `gh` signed in (docs say Claude opens PRs "with `gh` installed and signed in"). https://code.claude.com/docs/en/best-practices and https://code.claude.com/docs/en/common-workflows

## 3. Reference code

Sample 1, first session (shell). Source: https://code.claude.com/docs/en/quickstart
```bash
cd /path/to/your/project
claude
```
Then at the prompt:
```text
what does this project do?
add a hello world function to the main file
```
Changes: combined the three quickstart snippets into one block. Commands and prompts unchanged.

Sample 2, one-off and resume commands. Source: https://code.claude.com/docs/en/quickstart
```bash
claude -p "explain this function"
claude -c
```
Changes: Unchanged (two rows of the shell-commands table copied as code).

Sample 3, specific prompt that includes a check. Source: https://code.claude.com/docs/en/best-practices
```text
users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it
```
Changes: Unchanged.

Sample 4, short CLAUDE.md. Source: https://code.claude.com/docs/en/best-practices
```markdown
# Commands
- Install: pnpm install
- Run one test file: pnpm vitest run path/to/file.test.ts
- Typecheck: pnpm tsc --noEmit
```
Changes: kept only the first "Commands" section of the doc's example (omitted the Conventions and Gotchas sections). Lesson writers should swap in Python commands (for example pytest) as a lesson choice; that is not from the docs.

### 3b. Reference code for the addition (added 2026-11)

Sample 5, plan mode and effort from the shell. Sources: https://code.claude.com/docs/en/common-workflows (plan flag), https://code.claude.com/docs/en/model-config (effort flag)
```bash
claude --permission-mode plan
claude --effort high
```
Changes: combined two separate one-line snippets into one block. Unchanged otherwise.

Sample 6, in-session effort commands. Source: https://code.claude.com/docs/en/model-config and https://code.claude.com/docs/en/best-practices
```text
/effort
/effort high
/effort auto
```
Changes: the page describes these three forms in prose; I wrote them as a block. Not a literal code block from the docs.

Sample 7, make plan mode a project default. Source: https://code.claude.com/docs/en/permission-modes
```json
{
  "permissions": {
    "defaultMode": "plan"
  }
}
```
Changes: Unchanged (file is `.claude/settings.json`).

Sample 8, brainstorm-to-spec prompt. Source: https://code.claude.com/docs/en/best-practices
```text
I want to add rate limiting to the public API but haven't thought it through yet. Interview me until you could write the spec, then write it to SPEC.md.
```
Changes: Unchanged.

## 4. Versions

- Latest Claude Code version listed on the changelog page: 2.1.332, dated November 25, 2026 (re-opened 2026-11-26 and confirmed; only the first 100,000 of about 1.44 million characters were read, which is where the newest entry sits). Lessons should word this as "the latest version seen on the changelog on 2026-11-25/26". https://code.claude.com/docs/en/changelog
- Docs mention thresholds seen on the tools page: v2.1.283 (Auto mode as built-in starting mode), v2.1.327 (ExitWorktree prompt). https://code.claude.com/docs/en/tools-reference and https://code.claude.com/docs/en/how-claude-code-works
- No model IDs are needed for this topic. Date of check: 2026-11-25.

- (added 2026-11, checked 2026-11-26) Version thresholds from model-config: `/effort` slider `s` session-only needs v2.1.257+; `ultrathink` raising to `xhigh` in terminal needs v2.1.311+; `CLAUDE_CODE_DISABLE_ULTRATHINK` needs v2.1.316+. Models named on the effort page: Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 (default `medium`), Opus 4.7 (default `xhigh`). https://code.claude.com/docs/en/model-config

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Quickstart | https://code.claude.com/docs/en/quickstart | Install, login, first question, first change, essential commands | Terminal, account (1.1) | 20 min | Essential |
| How Claude Code works | https://code.claude.com/docs/en/how-claude-code-works | Agentic loop, tool categories, sessions, context, checkpoints, permission modes | Quickstart | 25 min | Essential |
| Tools reference | https://code.claude.com/docs/en/tools-reference | Exact tool names, permission column, Edit/Grep/Glob/Bash behavior | How Claude Code works | 30 min (skim) | Essential |
| Best practices | https://code.claude.com/docs/en/best-practices | Specific prompts, verification checks, CLAUDE.md, enforcement | Quickstart | 30 min | Essential |
| Claude Code 101 (Claude Academy) | https://academy.claude.com/courses/claude-code-101 | Free self-paced intro course (linked from quickstart; page itself not opened) | None | Not verified | Optional |
| (added 2026-11) Common workflows | https://code.claude.com/docs/en/common-workflows | Explore prompts, bug fix, refactor, tests, create PR, "Plan before editing" | Quickstart | 25 min | Essential |
| (added 2026-11) Permission modes, plan mode section | https://code.claude.com/docs/en/permission-modes | Entering and leaving plan mode, approval options, Ctrl+G | Quickstart | 15 min (plan section) | Essential |
| (added 2026-11) Model configuration, effort section | https://code.claude.com/docs/en/model-config | Effort levels, support per model, `/effort`, `--effort`, env var, ultrathink | Quickstart | 15 min (effort section) | Essential |

## 6. Maturity

Established for the core workflow (install, session, built-in tools, verify with tests), but the product changes fast. The changelog shows version 2.1.332, and details such as default permission mode, the default tool set (Glob/Grep absent on macOS and Linux) and task tools have changed across recent versions. Treat exact defaults as Emerging and re-check with `claude --version` and `/help`.

(added 2026-11) Plan mode and effort levels are documented, current features: treat as Established in concept, Emerging in details (model names, defaults, and thresholds shifted across recent versions; `max` and `ultracode` are newer). The "explore-plan-code-commit" name is a name used in the course references listed in GAP_ANALYSIS.md (gap M6: "Daily Claude Code workflow: explore-plan-code-commit, effort level, steering long sessions, context management inside a session"); it is not used on the official docs pages we opened. The sequence itself is composed from documented pieces.

## 7. Team advice, not from the docs

- For the exercise, pick a tiny Python repo (from 1.1) with a pytest test, so "checked result" means a pytest run that the transcript shows. Have the learner list tools by reading the permission prompts and tool-call lines in the transcript.
- Because Glob and Grep are absent by default on macOS/Linux, do not make "name Grep" a required answer; accept Bash running `grep`/`find` as the search step and teach why.
- Use a git branch or clean working tree before the first session so `git diff` is the review step, independent of checkpoints.
- Teach a daily routine as: clean tree, start `claude`, explore or plan first, small change, run the check, read the diff, commit yourself, `/clear` between unrelated tasks. This sequence is our suggestion composed from the docs' pieces.
- Prefer Manual or Accept edits mode for the first lesson so the learner sees each tool call; this is a teaching choice, not a docs recommendation.
- Warn that a model call costs money and that `ANTHROPIC_API_KEY` in the shell (from 1.6) can switch billing to the API rather than a subscription; confirm what the login screen reports.
- (added 2026-11) Teach the routine as four steps: Explore (read-only questions, optional subagent), Plan (plan mode, read and edit the plan with Ctrl+G, "No, keep planning" until right), Code (approve, small change plus a pass/fail check, ask for command output as evidence), Commit (read `git diff`, commit yourself or ask Claude, then `/clear`). This composition is our suggestion; the docs describe the pieces, not this named sequence.
- (added 2026-11) Skip plan mode for tiny changes (a rename, a one-line fix); use it when the change touches several files or the approach is unclear. This is a rule of thumb, not a docs statement.
- (added 2026-11) Exercise idea: run the same small task at `/effort low` and `/effort high`, compare time and `/usage`; note this is one sample, not a benchmark.
- (added 2026-11) Beware `CLAUDE_CODE_EFFORT_LEVEL` in the shell: by precedence it overrides `/effort`, which can confuse a learner.

## 8. Could not verify

- (Fix pass 2026-11-26) The full tools-reference page was re-read, including Read, Write and Task tool availability; those are now covered. Pytest's own docs page on the "Interrupted: N error during collection" terminal text was not found; only the pytest source on the docs site was opened.
- Best-practices page: first read only to roughly line 270 (2026-11-25), then re-read in full on 2026-11-26. Facts A12, A13, A21 and A22 (`/rewind`, `/clear`, effort guidance, default model and effort) come from its later sections.
- Changelog: only the first 100,000 characters were read; the latest-version answer comes from that portion.
- Pricing of subscriptions and API usage; the troubleshoot-install page; the Claude Academy course page. Default model: docs say Opus 5.5 at medium effort on most plans (best-practices, 2026-11-26); check yours on the startup screen.
- (Fix pass 2026-11-26) GAP_ANALYSIS.md was read (curriculum/GAP_ANALYSIS.md, row M6, JD R1, R3, R7; fix "Extend 3.1 (+0.5 h) and 3.3 (+0.5 h)"). Its evidence for M6 is: L01-A1 lessons 5-6, L01-A2 lessons 1-2, L01-B1, L01-D2, and L01-A14 (effort tutorial, cited under M1). These are entries in the survey files curriculum/landscape/01-anthropic-official.md. None of those course pages or survey files was opened in this run, so the course content itself is unchecked; the label "explore-plan-code-commit" comes from the GAP_ANALYSIS row text. Permission-modes and model-config pages were read only to the first 100,000 characters (remaining 21,905 and 34,659 unread; ultracode details beyond that unchecked). No official page found that names an "explore, plan, code, commit" workflow; no dedicated commit recipe found on pages opened. Claude Code changelog entries for effort/plan mode not checked.
- TOPICS.md notes for the content team: no note names 3.1 (the generic note about model-call cost applies).
