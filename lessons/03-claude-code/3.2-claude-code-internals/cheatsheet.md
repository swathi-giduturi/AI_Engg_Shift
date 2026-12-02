# Cheat sheet 3.2: How Claude Code works inside

**What it is:** Claude Code is a harness around a model. It runs a loop of gather context, take action, verify results, and it manages tools, the context window and sessions. The core pattern is **Established**. The product surface (permission modes, compaction, sessions, tool availability) is **Emerging**. Checked at version 2.1.332 on 2026-11-25. Check `/help` and the docs each time.

## 1. Key terms

| Term | Meaning |
|---|---|
| Agentic harness | The layer around the model that provides tools and manages what the model sees |
| Three phases | Gather context, take action, verify results. They blend. Tools are used in all three |
| Turn | One pass through the loop. Ends when output has no tool calls |
| Built-in tool | A tool that ships with Claude Code (`Read`, `Edit`, `Bash` ...) |
| Permission mode | Decides when Claude Code asks before a tool runs. `Shift+Tab` cycles modes: **Auto** (a classifier blocks risky actions instead of asking), **Manual** (asks before file edits and shell commands), **Accept edits** (edits files and runs common filesystem commands like `mkdir` and `mv` without asking), **Plan** (explores and proposes a plan without editing source files) |
| Context window | Limited text (tokens) the model sees at once. Never resets between turns |
| System reminders | Extra context Claude Code adds beside your messages (CLAUDE.md, output style, file-changed notes) |
| Compaction | History replaced with a summary to free space. Automatic near the limit. If one file or output refills context after each summary, it stops after a few attempts with a "thrashing" error |
| Session | One conversation in one project directory |
| Transcript | The session's JSONL record on disk |
| Resume / Fork | Resume: same session ID, appends. Fork: copy to a new ID, original unchanged |
| Checkpoint | Snapshot of code state taken before each prompt that starts a turn (not per edit). Last 100 kept. Files changed by Claude's edit tools only (not Bash-only changes). `Esc` `Esc` or `/rewind` (alias `/undo`) |

## 2. How it works

1. You type a request.
2. Harness assembles context: system prompt, tool definitions, CLAUDE.md, auto memory, history, your request.
3. Model evaluates. Output is text, tool calls, or both.
4. No tool calls: final answer, loop ends.
5. Tool calls: permission mode, rules and hooks check. Denied means a rejection message becomes the tool result (not a stop).
6. Allowed: harness runs the tool (checkpoint was taken when you sent the prompt). Read-only tools can run concurrently. `Edit`, `Write`, `Bash` run sequentially.
7. Result goes into context, back to step 3.
8. Every message, tool use and result is written to the JSONL transcript.

```text
2.2 loop map: typed request = first user msg | tool request = stop_reason "tool_use"
harness runs tool = run_tool | result = tool_result | denial = is_error True (closest)
final text = end_turn | transcript = messages saved to disk
```

Not in the 2.2 loop: permission checks, hooks, checkpoints, compaction, session persistence. (The map is the content team's teaching frame, not shown in docs.)

## 3. Syntax and commands

Tool names (used in permission rules, subagent tool lists, hook matchers):

```text
Read  Edit  Write  Bash  Glob  Grep  WebFetch  WebSearch  Agent  AskUserQuestion
```

Caveat: `Glob` and `Grep` are absent by default on macOS, Linux and WSL (searches run as `Bash` with `find` / `grep`). They return if named in `--tools` or `--allowedTools`, or if a subagent lists them and leaves out `Bash`. Windows has them by default.

Context commands and files:

```text
/context                       what uses space
/compact focus on the API changes
/clear                         fresh context; old session kept for /resume
~/.claude/projects/<project>/<session-id>.jsonl     transcript
cleanupPeriodDays              settings.json, retention
```

Sessions:

```bash
claude -n fix-auth-tests
claude --continue
claude --resume
claude --resume fix-auth-tests
claude --continue --fork-session
```

In-session: `/rename`, `/resume`, `/branch` (same as fork). `Esc` stops. `Esc` `Esc` rewinds a checkpoint.

Agent SDK (reading aid, not run by the content team):

```python
options=ClaudeAgentOptions(
    allowed_tools=["Read", "Edit", "Bash", "Glob", "Grep"],
    setting_sources=["project"],
    max_turns=30,
    effort="high",
)
# ResultMessage.subtype: success | error_max_turns | error_max_budget_usd
#   | error_during_execution | error_max_structured_output_retries
```

CLAUDE.md compaction hint (learning prototype): a "Summary instructions" section listing what to always preserve.

## 4. Decision rules

- Use `/compact` when the same task continues. Use `/clear` when the next task is unrelated (content team judgement).
- Put lasting rules in project-root CLAUDE.md, not only in chat. It is re-injected after compaction.
- Use a subagent for big searches or noisy test runs. It has its own context and returns only a summary.
- Use `--continue` / `--resume` to keep history. Use `--fork-session` or `/branch` for a second line of work, not a second resume.
- Use Plan mode to explore without editing source files. Manual asks before edits and shell commands.
- Use a longer `old_string` to edit one of several repeats. Use `replace_all: true` only when all should change.
- Do not rely on checkpoints for remote actions (database, API, deployment).
- Do not run unattended without `max_turns` and `max_budget_usd`. Both default to "No limit".
- `allowed_tools` only auto-approves. It does not block. `disallowed_tools` blocks.

## 5. Common mistakes

| Mistake | Fix |
|---|---|
| New session expected to remember | `--continue` / `--resume`; put lasting facts in CLAUDE.md |
| Rule given once in chat, lost after compaction | Move it to project-root CLAUDE.md |
| Large outputs fill the window | `/context`, then `/compact`, `/clear` or a subagent |
| Shell state expected between `Bash` calls | Each command is a separate process; env vars do not persist. `cd` carries over only from a foreground command that exits 0 and ends inside the project directory or an added working directory (`--add-dir`, `/add-dir`, `additionalDirectories`); otherwise the cwd resets to the project directory |
| `Edit` fails | Match must be exact (whitespace) and unique |
| Checkpoint treated as full undo | Files only; guard remote actions before they run |
| One session resumed in two terminals | Fork instead; messages can go missing |
| Denial thought to end the run | It is a tool result; press `Esc` to stop |
| Rules written for `Glob`/`Grep` never fire | On macOS/Linux/WSL searches appear as `Bash`; write rules for `Bash`, or name them in `--tools` / `--allowedTools` |
| Transcript shared or committed | Content team advice: it can hold secrets; read it locally, read-only |
| Unattended loop with no limit | Set both limits; branch on subtype |

## 6. Numbers and limits

| Item | Value | Source |
|---|---|---|
| `Edit` checks | 3: read before edit, exact match, unique | tools-reference |
| `Bash` timeout | 2 min default (`BASH_DEFAULT_TIMEOUT_MS`), 10 min max (`BASH_MAX_TIMEOUT_MS`) | tools-reference |
| `Bash` output inline | ~30,000 chars valid, ~10,000 chars failure | tools-reference |
| Survives compaction | system prompt, output style, root CLAUDE.md, auto memory, up to 5 recent files (over 5,000 tokens: path only), skills 5,000 tokens each / 25,000 total | context-window |
| Summarized away | path-scoped rules, nested CLAUDE.md (reload on demand) | context-window |
| Transcript retention | 30 days default | sessions |
| Auto mode default | Starting mode from 2.1.283 (interactive terminal, VS Code). On earlier versions Auto is the starting mode only on Pro, Max, Ultra and Team plans | how-it-works |
| Docs example sizes (illustrative only) | system prompt 4,200 tokens; CLAUDE.md 1,800; file read 1,100-2,400; `npm test` 1,200; 22,225 before `/compact`, 17,095 after | context-window |

Compaction can "thrash": if one file or output refills context after each summary, auto-compaction stops after a few attempts and shows a "thrashing" error.

## 6b. Deepening facts (added 2026-11, deepening). Numbers are Emerging: re-check.

**Prompt caching** (prompt-caching): exact prefix match; one change recomputes everything after it. Layers: 1 system prompt + tool defs, 2 CLAUDE.md/memory/rules, 3 conversation. Breaks: `/model`, effort change (most models), fast mode, MCP add/remove (no tool search), compact, many images, upgrade. Keeps: file edits, CLAUDE.md edit (read at start), mode, output style, skills, `/rewind`, subagent spawn. TTL: main = 1h on subscription plan usage, 5m on API key/credits; everything else 5m. `promptCacheTtl`, `CLAUDE_CODE_PROMPT_CACHE_TTL`, `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` (`5m`/`1h`, v2.1.242+). Check `/usage` "Prompt cache (main)". `DISABLE_PROMPT_CACHING=1` exists; leave caching on.

**Tool search** (mcp): `ENABLE_TOOL_SEARCH` unset/`true` deferred, `auto` 10% threshold, `auto:N`, `false` upfront. Deny `ToolSearch` = upfront. `alwaysLoad` per server. Cuts: 4,096 chars upfront, 16,384 via search. MCP output: 25,000 tokens max, spills over 50,000 chars to `tool-results`.

**Order for one tool call** (team's assembly, not one documented list): PreToolUse hook, rules (deny > ask > allow, first match), mode/classifier, run, PostToolUse. Hook exit 2 blocks even with an allow rule. Hook `allow` does not beat deny/ask rules. `updatedInput` rewrites input. Hook precedence deny > defer > ask > allow. `dontAsk` auto-denies prompts.

**Built-in subagents** (sub-agents): Explore (read-only), Plan (read-only), general-purpose, claude, statusline-setup, claude-code-guide, web-fetch. Tool is `Agent` (was `Task`, v2.1.63). Returns summary only. Nesting 3 layers. Cache 5m default.

**Tool internals** (tools-reference): `Read` max 25,000 tokens, refuses file over 256 KB, `offset`/`limit`, `PARTIAL view` does not count for edit check. `Write` overwrites whole file. `Edit` refuses non-UTF-8. `WebFetch`: a separate model call answers; first 100,000 chars; 15-min page cache; redirects to a new host return only the URL. `WebSearch`: titles and URLs, 200 calls per interactive session. `Glob` max 100 files. `Bash` over ~30,000 chars spills to a file.

**Background**: `run_in_background`, `Ctrl+B`, `/tasks`, output read with `Read` (`TaskOutput` removed v2.1.277). Timeout moves a command to background. Unattended limit 30 min default (10 for `-p` text prompt), max 2h. Not restored on resume. Survives compaction.

**Thinking**: charged even if collapsed. Keep-all models keep earlier thinking in context as input. Pass `signature` and `redacted_thinking` back unchanged in a tool loop. Effort: `low`/`medium`/`high`/`xhigh`/`max`; `max` can overthink.

**Compaction**: compacts at model limit; 1M-window models at about 967K; `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` = 200K. `/autocompact 500k`, `autoCompactWindow`, `--autocompact`, `CLAUDE_CODE_AUTO_COMPACT_WINDOW` (bare number = tokens; `/autocompact 200` = 200,000; min 100K). `PreCompact` matcher `manual`/`auto`, exit 2 blocks, stdout becomes summary instructions (keep under 10,000 characters per hook; longer output is cut at the cap and a marker is appended). `PostCompact` has no decision control.

**Transcript**: format internal, changes per release. Use `/export`, `--output-format stream-json`, hook `transcript_path`, or the SDK. See tool inputs: `claude -p "..." --output-format stream-json --verbose`.

**Not verified**: real system prompt text and size; summary token budget; one documented hook/rules/classifier/checkpoint order; Claude Code's own thinking calls.

## 7. Interview one-liners

1. **Walk through "fix the failing test".** Context is assembled, model requests `Bash`, permission check, tool runs, result goes back into context, repeat with `Read`, `Edit` (checkpoint was taken when you sent the prompt), `Bash` to verify. A text-only answer ends the loop. All of it is in the transcript.
2. **What does the harness add to a hand-written loop?** Permission checks, hooks, checkpoints, compaction, session persistence. Compaction is the hardest: a hand-written loop never trims `messages`.
3. **Agent forgot an early instruction after two hours. Why?** Compaction replaced history with a summary. Fix: put the rule in project-root CLAUDE.md, which is re-injected from disk.
4. **What safeguards sit between agent and your files?** Permission check (denial returns a rejection result), checkpoints (local files only), the transcript as a record. Unattended: turn and budget limits.
5. **Test works in my terminal, fails in the agent's.** `Bash` runs each command in a separate process, so env vars do not persist between commands.

Honesty note: the Claude Code to Messages API mapping is reasoned, not documented. Do not claim to know raw requests.

## 8. Links

- How Claude Code works (Essential, 25 min): https://code.claude.com/docs/en/how-claude-code-works
- How the agent loop works, Agent SDK (Essential, 30 min): https://code.claude.com/docs/en/agent-sdk/agent-loop
- Tools reference (Essential, 20 min): https://code.claude.com/docs/en/tools-reference
- Explore the context window (Essential, 15 min): https://code.claude.com/docs/en/context-window
- Manage sessions (Optional, 15 min): https://code.claude.com/docs/en/sessions
- Quickstart (Optional, 15 min): https://code.claude.com/docs/en/quickstart
- Changelog (first 100,000 characters read): https://code.claude.com/docs/en/changelog
- Prompt caching: https://code.claude.com/docs/en/prompt-caching
- Permissions: https://code.claude.com/docs/en/permissions
- Hooks: https://code.claude.com/docs/en/hooks
- Model config: https://code.claude.com/docs/en/model-config
- Sub-agents: https://code.claude.com/docs/en/sub-agents
- MCP (tool search): https://code.claude.com/docs/en/mcp
- Checkpointing: https://code.claude.com/docs/en/checkpointing
- Thinking (API): https://platform.claude.com/docs/en/build-with-claude/thinking

## 9. Explain it back

Answer in your own words, without looking at the lesson.

1. Walk through "Fix the failing tests in auth.ts": each turn, its tool, and the matching 2.2 name (`messages`, `tools`, `tool_use`, `run_tool`, `tool_result`, `end_turn`). Mark steps with no 2.2 match.
2. Name the three `Edit` checks. Use them to explain why Claude reads a file before editing, and why one changed space can fail an edit.
3. After two hours Claude ignores an early rule. Explain what happened in the context window, what survives compaction and what does not, and what you would change. What would you add to your 2.2 loop to stay inside the window?
