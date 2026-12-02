# Resources: 3.3 CLAUDE.md, memory files and instruction design

Researched 2026-11-25. Outcome: write a CLAUDE.md for a new repository and show, with a before and after test, that it changes behaviour consistently. Prerequisite: 3.2. JD: R3.
No note in "Notes for the content team" names topic 3.3.

Source keys used below:
- MEM = https://code.claude.com/docs/en/memory
- BP = https://code.claude.com/docs/en/best-practices
- HL = https://code.claude.com/docs/en/headless
- CLI = https://code.claude.com/docs/en/cli-reference
- QS = https://code.claude.com/docs/en/quickstart

## 1. Key facts

1. Each Claude Code session begins with a fresh context window. CLAUDE.md files (written by you) and auto memory (notes Claude writes itself) carry knowledge across sessions. MEM
2. CLAUDE.md vs auto memory: CLAUDE.md = who writes it: you; contains instructions and rules; scope project, user or org; loaded every session. Auto memory = Claude writes it; learnings and patterns; per repository; loaded only when auto memory is on, up to the first 200 lines or 25KB of `MEMORY.md`. MEM
3. "Claude treats CLAUDE.md files and auto memory as context. They aren't enforced configuration." To block an action regardless of what Claude decides, use a PreToolUse hook. "The more specific and concise your instructions, the more consistently Claude follows them." MEM
4. Delivery: "CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself... there's no guarantee of strict compliance, especially for vague or conflicting instructions." MEM
5. Deterministic vs non-deterministic: prompt, CLAUDE.md and skills are non-deterministic (the model decides); hooks, deny rules and managed settings are deterministic (the harness enforces). "If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, that's a sign the line belongs in a hook." BP
6. When to add a line: Claude makes the same mistake a second time; a code review catches something Claude should have known; you type the same correction as last session; a new teammate would need the same context. MEM
7. What belongs (BP section "Keep CLAUDE.md short"): exact test, typecheck and lint commands and how to run one test file; places where code is misleading; decisions not in the repo; anything corrected twice already. Separate test, from BP section "Tell Claude what it can't see" ("A good test before you write anything down for Claude"): 1. "Could it find this by reading the code?" 2. "Would it actually go and look?" "If both are yes, leave it out." BP
8. Concrete, verifiable wording. Docs' examples: "Use 2-space indentation" instead of "Format code properly"; "Run `npm test` before committing" instead of "Test your changes"; "API handlers live in `src/api/handlers/`" instead of "Keep files organized". MEM
9. Size: "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." Structure with markdown headers and bullets. If two instructions contradict, "Claude may pick one arbitrarily". MEM
10. CLAUDE.md locations (load order, broad to specific): Managed policy (macOS `/Library/Application Support/ClaudeCode/CLAUDE.md`; Linux/WSL `/etc/claude-code/CLAUDE.md`; Windows `C:\Program Files\ClaudeCode\CLAUDE.md`); User `~/.claude/CLAUDE.md`; Project `./CLAUDE.md` or `./.claude/CLAUDE.md` (shared via source control); Local `./CLAUDE.local.md` (personal, add to `.gitignore`). MEM
11. Loading: CLAUDE.md and CLAUDE.local.md in the working directory and every directory above it load at launch, concatenated (not overriding), ordered from filesystem root down to the working directory, so closer files are read last. Within a directory `CLAUDE.local.md` is appended after `CLAUDE.md`. MEM
12. CLAUDE.md files in subdirectories under the working directory load on demand, once Claude reads, writes or edits a file in that subdirectory; they do not appear under "Memory files" in `/context all`; a `Loaded` line with the path appears in the terminal. MEM
13. `/init` generates a starting CLAUDE.md from the codebase (build commands, test instructions, conventions); if one exists it suggests improvements instead of overwriting. With env var `CLAUDE_CODE_NEW_INIT=1` it becomes an interactive multi-phase flow that can also set up skills and hooks. MEM
14. Verify a file loaded: run `/context all` and check the list under "Memory files". `/memory` lists CLAUDE.md, CLAUDE.local.md and other memory locations, toggles auto memory and opens the auto memory folder. MEM
15. Imports: `@path/to/import` inside CLAUDE.md. Relative paths resolve relative to the file containing the import; recursive imports are allowed to a maximum depth of four hops. Imports do not reduce context cost ("imported files load together with the CLAUDE.md that imports them"). Wrapping in backticks (`` `@README` ``) keeps text literal. Imports outside the working directory trigger a one-time approval dialog. MEM
16. Block-level HTML comments (`<!-- maintainer notes -->`) in CLAUDE.md are stripped before injection into context; comments inside code blocks are preserved. MEM
17. `.claude/rules/`: markdown files, discovered recursively, one topic per file (e.g. `testing.md`). Rules without `paths` frontmatter load at launch with the same priority as `.claude/CLAUDE.md`. A rule with `paths:` frontmatter (YAML list of globs, e.g. `"src/api/**/*.ts"`) loads only when Claude reads/writes/edits a matching file. `paths` is the only frontmatter field Claude Code reads. MEM
18. AGENTS.md: if the repo has `AGENTS.md` and no `CLAUDE.md`/`CLAUDE.local.md` in the working directory or above, Claude reads `AGENTS.md`; if both exist, Claude reads CLAUDE.md files only. To share one file, put `@AGENTS.md` at the top of CLAUDE.md. Reading AGENTS.md directly needs Claude Code v2.1.277 or later. MEM
19. Auto memory: on by default in local sessions. Four note types, recorded as a `type` frontmatter field: `user` (role, expertise, preferences), `feedback` (corrections and confirmed approaches), `project` (ongoing work and decisions not derivable from code), `reference` (where to find outside information). Stored at `~/.claude/projects/<project>/memory/` with a `MEMORY.md` index plus one file per memory; machine-local; shared by all worktrees of the same git repo. MEM
20. Auto memory limits and switches: first 200 lines or 25KB of `MEMORY.md` load at session start (topic files are read on demand). Turn off: `/memory` toggle (saves `autoMemoryEnabled` to `~/.claude/settings.json`), project setting `"autoMemoryEnabled": false`, or env var `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. Move it with `autoMemoryDirectory` (absolute path or `~/`). MEM
21. File size limits: a CLAUDE.md loaded at launch is given whole if 4 MiB or smaller (a larger file is skipped entirely). Subdirectory CLAUDE.md and on-demand rules have a per-file limit of 40,000 characters on a 200K context window; Claude then gets only the start plus a note to read the rest. Check with `wc -m path/to/CLAUDE.md`. MEM
22. Compaction: project-root CLAUDE.md survives `/compact` (re-read from disk and re-injected). Instructions given only in conversation can be lost, so put durable ones in CLAUDE.md. MEM
23. Audit tools: `/doctor prompt-audit` reports instructions written for older models, references to files or commands that do not exist, and contradictions (requires Claude Code v2.1.283 or later; proposes edits, changes nothing until asked). `/doctor` proposes trims for content Claude can derive from the code. MEM
24. Debug checklist when CLAUDE.md is ignored: confirm it is listed by `/context all`; make instructions more specific; look for conflicting files; check built-in git guidance competing with your commit/PR rules (`includeGitInstructions`, `attribution` settings); move must-run steps into hooks. The `InstructionsLoaded` hook can log which files load and why. MEM
25. Adding IMPORTANT is unlikely to fix a missed line: "Either the file has grown long enough that the line gets lost, or the line is a rule that can't have exceptions, in which case it belongs in a hook." BP
26. Instruction-vs-command example from the docs: a CLAUDE.md line `Typecheck: pnpm tsc --noEmit` gives Claude the command; "A line like `Always typecheck before you finish` in this file works most of the time, not every time." Enforcement needs a `Stop` hook. BP
27. Headless runs for repeatable tests: `claude -p "query"` runs non-interactively and exits (code 0 on success, non-zero on failure). `--output-format json` returns `result`, session ID, metadata and `total_cost_usd`. `claude -p` without `--bare` loads CLAUDE.md, auto memory, hooks and skills as an interactive session does. HL
    - Failures: HL says "Claude Code exits with code 0 on success and a non-zero code when the run fails, so your scripts can branch on the exit status. If you pass an invalid flag, Claude Code reports the error to stderr before the run starts. When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout." So a failed run can put error text in `result`. HL does not say whether the exit code is always non-zero for in-run failures (see section 8).
    - Default may change: HL note: "`--bare` is the recommended mode for scripted and SDK calls, and will become the default for `-p` in a future release." HL also says that in CI or scripted environments you should add `--bare` so Claude Code starts without loading the host's hooks, plugins, auto memory, or `CLAUDE.md`. A test that relies on plain `claude -p` loading CLAUDE.md may stop working once that default changes.
    - HL also says a `-p` session shows no workspace trust dialog and no per-server approval prompt.
28. `--bare` skips auto-discovery of hooks, skills, commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md; it does not use subscription login, so `ANTHROPIC_API_KEY` must be set. `--safe-mode` starts with all customizations disabled (CLAUDE.md, skills, plugins, hooks, MCP, auto memory) but authentication, model selection and permissions work normally. HL, CLI
29. Run-limiting flags (print mode only): `--max-turns` (limit agentic turns; no limit by default), `--max-budget-usd` (stop once estimated spend reaches the amount; client-side estimate; spend can pass the cap), `--no-session-persistence` (sessions not saved to disk). CLI
30. `--setting-sources` takes a comma-separated list of `user`, `project`, `local`. Project rules are skipped if `project` is excluded; `CLAUDE.local.md` is skipped if `local` is excluded. MEM, CLI

### 1b. Key facts: steering long sessions and in-session context management (added 2026-11)

Added 2026-11-26. Extra source keys: CW = https://code.claude.com/docs/en/context-window ; CP = https://code.claude.com/docs/en/checkpointing ; HW = https://code.claude.com/docs/en/how-claude-code-works ; CMD = https://code.claude.com/docs/en/commands ; BP = https://code.claude.com/docs/en/best-practices (sections "Keep cost and context down" and "Steer the session").

31. The context window holds "conversation history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills, and system instructions." "Claude compacts automatically, but instructions from early in the conversation can get lost. Put persistent rules in CLAUDE.md, and run `/context` to see what's using space." HW (https://code.claude.com/docs/en/how-claude-code-works)
32. Before you type anything, CLAUDE.md, auto memory, MCP tool names and skill descriptions already load into context. Every file read, command output and Claude reply adds more as the session runs. CW (https://code.claude.com/docs/en/context-window)
33. `/context [all]` shows current context usage as a colored grid, with optimization suggestions for context-heavy tools, memory bloat and capacity warnings; `all` expands the per-item breakdown (in fullscreen mode it is collapsed by default). CMD (https://code.claude.com/docs/en/commands)
34. `/clear [name]` starts a new conversation with empty context. A name labels the previous conversation in the `/resume` picker. Aliases: `/reset`, `/new`. To free context while continuing the same conversation use `/compact` instead. CMD
35. `/compact [instructions]` frees context by summarizing the conversation so far; optional focus instructions steer the summary. Examples from the docs: `/compact focus on the auth bug fix`, `/compact keep the API changes and the test commands`. CMD, CW, BP
36. `/rewind` (aliases `/checkpoint`, `/undo`) rewinds conversation and/or code to a previous point, or summarizes from a selected message. Shortcut: press `Esc` twice when the prompt input is empty. If the input has text (outside vim mode), double `Esc` clears it instead; the cleared text goes to input history (press `Up`). CMD, CP (https://code.claude.com/docs/en/checkpointing)
37. Rewind menu actions, exact names: **Restore code and conversation** (revert both); **Restore conversation** (rewind to that message, keep current code); **Restore code** (revert file changes, keep conversation); **Summarize from here** (compress the conversation from this point forward, freeing context); **Summarize up to here** (compress the conversation before this point, keep later messages intact); **Never mind** (back to the list, no change). The two code-restore options appear only if the selected checkpoint has tracked file changes. CP
38. Guide a summary: highlight a Summarize option with the arrow keys, type instructions where the row reads "add context (optional)", press `Enter`. Selecting with its number key summarizes immediately without instructions. Summarizing does not change files on disk, and the original messages stay in the session transcript. CP
39. Checkpoints: every prompt that starts a turn creates a checkpoint; snapshots are kept for the 100 most recent checkpoints; checkpoints are saved with the conversation, so `/rewind` still works after resuming a session. Snapshot files are deleted by the retention sweep (default about 30 days; `cleanupPeriodDays` keeps them longer); a restore whose snapshots are gone can fail with `No files were restored`. CP
40. Rewind limits: a file only changed by Bash commands is not tracked (use Git); subagent edits are usually not restored (except a foreground forked skill); external edits and edits from other concurrent sessions are normally not captured; symlinked and hard-linked files are skipped with the warning `Restored the code, but skipped N files`. Checkpoints are "not a replacement for version control." Remote actions (databases, APIs, deployments) cannot be checkpointed. CP, HW
41. After `/clear`, within the same Claude Code process, the rewind menu shows an extra top entry `/resume <session-id> (previous session)` to return to the cleared conversation until you exit or resume another session. CP
42. Summarize vs branch: Summarize "keeps you in the same session and compresses context, like a targeted `/compact`". To try a different approach while keeping the original intact, use `/branch [name]` or `claude --continue --fork-session`. CP, CMD
43. What survives compaction (CW "What survives compaction"): system prompt and output style still apply; project-root CLAUDE.md and unscoped rules are re-injected from disk; auto memory re-injected from disk; the plan from plan mode is re-injected; skill descriptions rebuilt (v2.1.304+); invoked skill bodies re-injected (capped 5,000 tokens each, 25,000 total, oldest dropped first); up to five most recently read or edited files are re-read (a file over 5,000 tokens returns as a path reference shown as `Referenced file`); a fresh Git status snapshot is read from the repository if the session started with one; background commands and subagents keep running; SessionStart hooks that match the `compact` source are run and their output is added to the compacted context (CW links this to hooks-guide "re-inject context after compaction"; see topic 4.4). CW
44. What does NOT survive compaction intact: nested subdirectory CLAUDE.md files and rules with `paths:` frontmatter are loaded on demand into message history, so compaction summarizes them away and Claude Code reloads them on demand; context that hooks added earlier is summarized with the rest of the conversation. CW says: "If a rule must persist across compaction, drop the `paths:` frontmatter or move it to the project-root CLAUDE.md." CW
45. The summary "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost." To control what is preserved: "add a 'Compact Instructions' section to CLAUDE.md or run `/compact` with a focus (like `/compact focus on the API changes`)." HW
46. Auto-compaction: Claude Code compacts automatically as the limit nears. If one file or tool output is so large that context refills after each summary, it stops auto-compacting after a few attempts and shows an error (the docs name this "Auto-compaction stops with a thrashing error", in troubleshooting). HW
47. `/autocompact [auto|<tokens>]` sets how full the window gets before automatic compaction (e.g. `/autocompact 500k`; `auto` returns to the model default). Saved to user settings. Requires v2.1.221 or later. CMD, CW
48. Cost reason to manage context: "Every request sends the whole conversation, so a session that's collected three unrelated tasks re-reads all three on every turn of the fourth." Discounted while the prompt cache is warm, full price after expiry. Cache lasts about an hour on a subscription and five minutes on an API key, cloud provider or usage credits. `/compact` is itself a big request on a long session. BP (https://code.claude.com/docs/en/best-practices)
49. Docs' guidance: `/clear` between unrelated tasks ("It costs nothing"); `/clear oauth-migration` names the session you leave. A session past about 200K tokens that sits idle on the one-hour cache is compacted shortly before the cache expires. `/usage` (alias `/cost`) shows where usage went. BP, CMD
50. Steering controls (BP "Steer the session"): `Esc` stops Claude mid-action and keeps everything up to that point; `/rewind` or `Esc` twice rolls back code, conversation or both; `/clear` starts over. Rule of thumb in the docs: "after two failed corrections run `/clear` and write a better prompt instead of a third", because a third correction adds to a conversation that already holds two failed attempts. BP
51. Steering without stopping: type a correction and press `Enter` while Claude works; it shows as queued and Claude reads it once the current tool calls finish, within the same turn. `Esc` cancels the running tool call and Claude waits for your next instruction; queued messages are then sent. HW
52. `/btw [question]` asks a side question without adding to the conversation. `/rename <name>` then `claude --resume <name>` resumes a named session later; `claude --continue` resumes the most recent. BP, CMD
53. Subagents: a subagent handles research "in its own separate context window, so the large file reads stay out of yours. Only the summary and a small metadata trailer come back." CW (https://code.claude.com/docs/en/context-window)
    - Cost caution: in the "What you can stop doing" table the row "Use subagents to protect your context window" says "Running out of context is rarely the problem anymore. Subagents are still great for parallel work, keeping noisy output out of your way, and independent review, but each of those costs extra tokens." BP (https://code.claude.com/docs/en/best-practices)
    - In the same table, the row "The context window is your main constraint, manage it aggressively" says most current models have a 1M-token window and compaction happens on its own, "so running out is rare. `/clear` between tasks is still worth doing, because a focused context gets you better answers and costs less." BP
54. A rule stated only in conversation (for example "don't push until I've reviewed") "can get lost when the conversation compacts, so anything that matters belongs in a deny rule." BP

## 2. Setup facts

- Install (macOS, Linux, WSL): `curl -fsSL https://claude.ai/install.sh | bash`. Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`. Homebrew: `brew install --cask claude-code`. WinGet: `winget install Anthropic.ClaudeCode`. Check with `claude --version`. QS
- Account needed: a Claude subscription (Pro, Max, Ultra, Team, Enterprise), a Claude Console account (API, pre-paid credits), or a supported cloud provider. First `claude` run prompts login. If `ANTHROPIC_API_KEY` is set and you approve it, login is skipped. QS
- Cost: subscription usage or API credits. Use `--max-budget-usd` and `--max-turns` on scripted test runs; `--output-format json` shows `total_cost_usd` (client-side estimate). HL, CLI
- Model flag: `--model` takes an alias (`sonnet`, `opus`, `haiku`, `fable`) or a full name; the CLI reference example is `claude --model claude-sonnet-5`. Pin the same model for before and after runs. CLI
- `--bare` needs `ANTHROPIC_API_KEY` in the environment (no OAuth or keychain). HL
- Optional env vars: `CLAUDE_CODE_NEW_INIT=1` (interactive `/init`), `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1` (load CLAUDE.md from `--add-dir` directories). MEM
- Version minimums seen on the docs: `/doctor prompt-audit` v2.1.283+; direct AGENTS.md reading v2.1.277+; size limit on on-demand files v2.1.309+. MEM
- No Python packages needed for this topic; a shell script that calls `claude -p` is enough.

### 2b. Setup facts for the long-session addition (added 2026-11)

- No new install or packages: same Claude Code install as above. Commands are typed inside an interactive session (`/compact`, `/clear`, `/rewind`, `/context`, `/usage`); they are slash commands, not shell commands. CMD (https://code.claude.com/docs/en/commands)
- `/autocompact` needs Claude Code v2.1.221 or later; skill-description re-injection after compaction needs v2.1.304 or later. CMD, CW
- Practice needs a long enough session to fill context. Cost: normal subscription or API usage; `/compact` on a long session is itself a large request. BP
- A 1 million token window is supported by Fable models, Sonnet 5 and later, Haiku 5.5, Opus 4.6 and later, and Sonnet 4.6 (selected with a `[1m]` model variant; availability varies by plan), so compaction may be rare in short exercises. CW (https://code.claude.com/docs/en/context-window)
- Docs state the default model for interactive sessions is Claude Opus 5.5 at medium effort on most plans and providers. BP
- Docs say Bash-only file changes are not tracked by `/rewind` and to use version control such as Git to revert them. CP

## 3. Reference code

### A. Short CLAUDE.md that passes the "could it find this by reading code" test
Source: https://code.claude.com/docs/en/best-practices (section "Keep CLAUDE.md short")
```markdown
# Commands
- Install: pnpm install
- Run one test file: pnpm vitest run path/to/file.test.ts
- Typecheck: pnpm tsc --noEmit

# Conventions
- Use the error helpers in src/lib/errors.ts, never throw raw strings
- src/legacy/ is still live but don't copy its patterns into new code

# Gotchas
- Integration tests need DATABASE_URL set, see .env.example
```
Changes: Unchanged. (The lesson will need a Python equivalent, written by the lesson author, not taken from the docs.)

### B. Path-scoped rule file
Source: https://code.claude.com/docs/en/memory (section "Path-specific rules")
```markdown
---
paths:
  - "src/api/**/*.ts"
---

# API Development Rules

- All API endpoints must include input validation
- Use the standard error response format
- Include OpenAPI documentation comments
```
Changes: Unchanged.

### C. Imports and AGENTS.md sharing
Source: https://code.claude.com/docs/en/memory (sections "Import additional files" and "Share one file with other coding tools")
```text
See @README for project overview and @package.json for available npm commands for this project.

# Additional Instructions
- git workflow @docs/git-instructions.md
```
```markdown
@AGENTS.md

## Claude Code

Use plan mode for changes under `src/billing/`.
```
Changes: Unchanged (two separate docs snippets shown together).

### D. Non-interactive run with JSON output (for the before/after harness)
Source: https://code.claude.com/docs/en/headless
```bash
claude -p "Summarize this project" --output-format json | jq -r '.result'
```
Changes: Unchanged. Extra flags (`--max-turns`, `--max-budget-usd`, `--no-session-persistence`) are documented in CLI and can be appended.

### E. Compaction and rewind commands (added 2026-11)
Sources: https://code.claude.com/docs/en/context-window (section "When your context fills up"), https://code.claude.com/docs/en/best-practices ("Keep cost and context down"), https://code.claude.com/docs/en/commands
```text
/compact focus on the auth bug fix
/compact keep the API changes and the test commands
/clear oauth-migration
/autocompact 500k
/context all
/rewind
```
Changes: Unchanged strings, gathered from three pages into one block (one command per line; the `/rewind` line is from the commands table, no argument).

### F. Steering a compaction in CLAUDE.md (added 2026-11)
Source: https://code.claude.com/docs/en/how-claude-code-works (section "When context fills up"). The docs give only the instruction to add a "Compact Instructions" section to CLAUDE.md; they show no sample content. The sample below is NOT from the docs and is only a shape for the lesson author (see section 7):
```markdown
## Compact Instructions
(content written by the lesson author)
```
Changes: Heading text is the docs' name for the section; body deliberately left empty.

## 4. Versions

As of 2026-11-25:
- Claude Code: latest changelog entry 2.1.332 dated November 25, 2026 (previous: 2.1.331 on Nov 23, 2.1.330 on Nov 20). Source: https://code.claude.com/docs/en/changelog (only the first 100,000 characters of the page were read; the top entries were enough).
- Docs pages used (MEM, BP, HL, CLI, QS) were fetched on 2026-11-25. They do not state a single "current docs version".
- Model ID example in docs: `claude-sonnet-5` (CLI reference). Not confirmed as the default model.

### 4b. Versions for the addition (added 2026-11)

As of 2026-11-26, from pages opened in this run (none of them states a single docs version): `/autocompact` v2.1.221+; skill re-injection after compaction v2.1.304+; `/doctor prompt-audit` v2.1.283+ (commands page). Latest Claude Code version was not re-checked today; see section 4 (2.1.332 on 2026-11-25).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| How Claude remembers your project | https://code.claude.com/docs/en/memory | CLAUDE.md locations, load order, imports, rules, auto memory, troubleshooting | 3.2 | 40 min | Essential |
| Best practices for Claude Code ("Keep CLAUDE.md short", deterministic vs non-deterministic) | https://code.claude.com/docs/en/best-practices | What to put in CLAUDE.md, when to use hooks instead | 3.1 | 25 min | Essential |
| Run Claude Code programmatically | https://code.claude.com/docs/en/headless | `claude -p`, `--bare`, `--output-format json`, cost field | 3.1 | 20 min | Essential (for the test harness) |
| CLI reference | https://code.claude.com/docs/en/cli-reference | `--safe-mode`, `--max-turns`, `--max-budget-usd`, `--setting-sources`, `--model` | 3.1 | 15 min (skim) | Optional |
| Quickstart | https://code.claude.com/docs/en/quickstart | Install, login, first session | none | 10 min | Optional (covered in 3.1) |

### 5b. Resources for the addition (added 2026-11)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Explore the context window | https://code.claude.com/docs/en/context-window | What loads, what each read costs, what survives compaction, ways to act before auto-compact | 3.1 | 20 min | Essential |
| Checkpointing | https://code.claude.com/docs/en/checkpointing | `/rewind` menu, summarize options, limits | 3.1 | 15 min | Essential |
| How Claude Code works (sections "The context window", "Interrupt and steer") | https://code.claude.com/docs/en/how-claude-code-works | When context fills up, Compact Instructions, steering mid-task | 3.1 | 15 min | Essential |
| Best practices (sections "Keep cost and context down", "Steer the session") | https://code.claude.com/docs/en/best-practices | `/clear`, `/compact` focus, Esc, two-failed-corrections rule, cache costs | 3.1 | 10 min | Essential |
| Commands reference | https://code.claude.com/docs/en/commands | Exact rows for `/compact`, `/clear`, `/rewind`, `/context`, `/autocompact`, `/branch`, `/btw` | 3.1 | 10 min (skim) | Optional |

## 6. Maturity

Established for the core practice (project CLAUDE.md, user and local files, `/init`, `/memory`): documented, stable and the primary way to give Claude Code persistent instructions. Emerging for the surrounding parts: auto memory, AGENTS.md reading, `/doctor prompt-audit`, `CLAUDE_CODE_NEW_INIT`, and several limits are tied to recent version numbers (v2.1.277 to v2.1.309 in the docs), so details change quickly. Instruction adherence is probabilistic by the docs' own account (facts 3, 4), which is why a measured before/after test is needed.

### 6b. Maturity of the addition (added 2026-11)

`/clear`, `/compact`, `/rewind` and `Esc`: Established (long-documented core controls, listed on several official pages). Emerging: `/autocompact`, rewind "Summarize up to here", idle compaction and the 1M window changing how much manual management is needed; the docs' own "What you can stop doing" table says aggressive context management is mostly unneeded now but `/clear` between tasks still pays off. Exact sizes, caps and version numbers change often.

## 7. Team advice, not from the docs

- Treat adherence as a rate, not a yes/no. Run each condition (without and with the file) at least 5 to 10 times on the same prompts, same `--model`, and report counts. One run proves little (this is the 9.1 theme).
- Choose a measurable rule for the test, one that code can check: for example "tests live in `tests/` and use pytest", "every new function has type hints", "run `pytest -q` and report the result", or "never create files outside `src/` and `tests/`". Grade with a script (grep, `pytest`, `ls`), not by eye.
- Keep the "before" clean: a new repo inside this workspace sits below `/Users/coschool/Documents/Agentic_AI_engg/`, and by fact 11 the parent CLAUDE.md there would load too. Build the test repo in a folder outside it (for example in a temp or home folder), and note that `~/.claude/CLAUDE.md` and auto memory also load. Options: `--safe-mode` for "before", `--bare` (needs API key), or temporarily rename the file. Whatever is used, state it and keep it identical across runs. Mind that `--safe-mode` also removes your project CLAUDE.md, so it is a "before" condition only.
- Auto memory can leak behaviour between runs. Disable it for the test (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`) and use `--no-session-persistence` so runs do not resume earlier context.
- Pick tasks where the default behaviour differs from the rule, otherwise the "after" shows no change. A rule Claude would follow anyway is a weak test.
- Include a negative control: a rule-irrelevant prompt, to check the file does not break other behaviour.
- Suggest a stretch exercise: write a contradictory pair of rules, observe the inconsistency, then fix it; and move one "must always" rule into a hook (taught properly in 4.4) to compare.
- Mark all learner code as a learning prototype. Cap spend with `--max-budget-usd` and `--max-turns` in the harness.

### 7b. Team advice for the addition (added 2026-11; not from the docs)

- Make the survival test concrete: in one session state a rule only in chat, put another in the project-root CLAUDE.md, put a third in a `paths:` rule; run `/compact`; then probe all three. Docs predict which survive (facts 43, 44); the lab should record what actually happens, several runs each.
- Check with `/context` before and after `/compact` to show the size change; record the numbers.
- Teach the decision order as a habit: new unrelated task, `/clear`; same task but bloated, `/compact` with a focus; Claude went down a wrong path, `Esc` then `/rewind`; two failed corrections, `/clear` and one better prompt.
- Before using a code-restore option in `/rewind`, commit or stash in git so a Bash-only change is recoverable (follows from fact 40).
- The "Compact Instructions" content (what to preserve: failing test names, decisions, file paths in play) is a suggested practice, not a documented sample. Test it with a before/after like the main lab.
- Exercises that fill a 1M window are costly; use a small repo and large pasted files, or `/autocompact` with a small value, to trigger compaction cheaply (check the accepted values at the docs page first).

## 8. Could not verify

- Whether `claude-sonnet-5` is the current default model alias in a fresh session; the CLI page only shows it as an example value.
- The exact `/context all` output format and the exact wording of the "Loaded" line were not seen; only the docs' description was read.
- The changelog page was read only up to its first 100,000 characters (enough for the latest version, not the whole history).
- I did not run any `claude` command, so the before/after behaviour has not been tested in this run.
- The `--setting-sources` effect on user-level CLAUDE.md was not stated on the pages read (only on project rules and CLAUDE.local.md).
- Whether the exit code is always non-zero when a failure happens inside a `-p` run (HL says only that the failure is printed as the result on stdout and that failed runs exit non-zero).
- The existing 3.1 and 3.2 lesson folders had no files yet, so naming was not matched to them.

### 8b. Could not verify for the addition (added 2026-11)

- No sample "Compact Instructions" body exists on the pages read; only the section name is documented. Whether the heading text must match exactly was not stated.
- Default auto-compact thresholds per model and accepted `/autocompact` values live on https://code.claude.com/docs/en/model-config, which I did not open.
- The "Auto-compaction stops with a thrashing error" troubleshooting page was not opened; only the description on the how-claude-code-works page is cited.
- The best-practices and commands pages were read from a saved copy of the fetch; the commands page was read only for the first ~150 lines (alphabetical to `/skills`), which covered all rows cited.
- I ran no commands, so compaction survival behaviour in practice was not tested.
- Which of the sources states that `/compact` honours a CLAUDE.md "Compact Instructions" section beyond how-claude-code-works was not checked on the memory page.
