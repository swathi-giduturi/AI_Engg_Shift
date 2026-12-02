# 3.5 Scripted runs: cheat sheet

**What it is:** running Claude Code with no person at the keyboard (`claude -p`), reading its JSON result, handling failure, and (added 2026-11) scheduling runs and checking their work afterwards.

**Maturity:** `claude -p` core = **Emerging** (flags and defaults still move; pin a version, recheck flags). Scheduling = **Emerging** (cloud tasks are a "research preview"). Checking work with tests, a `Stop` hook and human sign-off = **Established** practice; the Claude-specific hook and `/goal` mechanics are **Emerging**. Every code sample in the lesson is "Not run by the content team" (you verify in the lab). No price was verified.

## 1. Key terms

| Term | Meaning |
|---|---|
| Print mode (`-p`) | Non-interactive Claude Code: run the prompt, print, exit. Also "headless" / "scripted". |
| Agent SDK | Claude Code's engine as CLI + Python + TypeScript; same tools and agent loop. |
| stdout / stderr / exit code | Normal output / error channel / one number at exit (0 = success). |
| `result` | Free-text answer in the JSON. |
| `structured_output` | Schema-validated data field. Absent if no valid output. |
| `StructuredOutput` tool | Tool Claude Code adds when a schema is set; the agent calls it to answer. |
| `subtype` | Result termination state (`success`, `error_max_turns`, ...). |
| `is_error` | Can be `true` even on `success` (API error, refusal). |
| Turn | One pass of the agent loop. |
| `dontAsk` | Permission mode: anything that would prompt is denied. |
| `--bare` | Skips hooks, skills, commands, subagents, plugins, MCP, auto memory, CLAUDE.md. |
| Cloud scheduled task | Saved prompt + repos + connectors on Anthropic infra (formerly "routines"). |
| `/loop` | Session-scoped polling; not for unattended work. |
| Verifier | Separate code that re-runs tests / diffs output; does not trust Claude's words. |
| Heartbeat | A record written on every run, even failed; alert when missing (lesson's advice). |

## 2. How it works

1. Script starts `claude -p "<prompt>"` with flags (optional stdin, capped at 10MB).
2. Bad flag or bad schema: error on stderr, run never starts.
3. Setup loads (hooks, MCP, CLAUDE.md) unless `--bare`.
4. Agent loop runs; each tool call hits a permission check. No prompt possible, so unapproved calls are denied.
5. `--max-turns` / `--max-budget-usd` are checked as it runs.
6. With a schema, agent calls `StructuredOutput`; mismatch triggers re-prompt, then `error_max_structured_output_retries`.
7. One JSON result on stdout; process exits.
8. Script runs three checks in order (lesson's advice): exit code, `is_error` + `subtype`, `structured_output` present.

Scheduled flow: scheduler fires (may be late) -> new session, prompt is the only instruction -> work inside limits -> record + heartbeat -> verifier re-checks independently -> person signs off.

## 3. Syntax and commands

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" --max-turns 10 --max-budget-usd 0.50 \
  | jq '.structured_output'
```
(0.50 and 10 are placeholders, not recommended values.)

```python
if proc.returncode != 0 or data.get("is_error"):
    sys.exit(f"FAIL: exit {proc.returncode}, subtype {data.get('subtype')}")
if "structured_output" not in data:
    sys.exit("FAIL: the run ended without structured_output")
```

```bash
claude -p "Update the dependency pins and run the tests" --permission-mode auto --permission-prompts none
session_id=$(claude -p "Start a review" --output-format json | jq -r '.session_id')
claude -p "Continue that review" --resume "$session_id"
```

```bash
for file in $(cat files.txt); do
  claude --bare -p "Migrate $file to the new logger API and commit. Reply OK or FAIL." \
    --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
    --permission-mode dontAsk --max-turns 20
done
```
(No spend limit here; add `--max-budget-usd`. Try 3 files first.)

```json
{ "hooks": { "Stop": [ { "hooks": [
  { "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" } ] } ] } }
```
(File: `.claude/settings.json`. Exit 2 sends Claude back to work; stderr is the reason.)

```yaml
on:
  schedule:
    - cron: "0 9 * * *"
# step: uses: anthropics/claude-code-action@v1
#   with: anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}, prompt: "...",
#   claude_args: --allowedTools "..." --max-turns 10
```

Deepening (added 2026-11, deepening):

```bash
# partial tokens (stream-json needs --verbose)
claude -p "..." --output-format stream-json --verbose --include-partial-messages | \
  jq -rj 'select(.type == "stream_event" and .event.delta.type? == "text_delta") | .event.delta.text'
claude --strict-mcp-config --mcp-config ./mcp.json
claude -p --mcp-config ./mcp.json --permission-prompt-tool mcp__permissions__approve "query"
claude -p --append-system-prompt-file ./style.md --append-system-prompt "Always reply in French" "Summarize README.md"
claude --agents '{"reviewer":{"description":"Reviews code","prompt":"You are a code reviewer"}}'
```

- Stream: find the `result` message by `type`; `--input-format stream-json` stdin line shape is NOT documented for the CLI (issue 44911); `--replay-user-messages` needs both stream-json flags; `--forward-subagent-text` (v2.1.211+) adds subagent text, `parent_tool_use_id` null = main.
- Result fields (SDK type): `subtype`, `is_error`, `num_turns`, `result`, `stop_reason`, `total_cost_usd`, `usage`, `modelUsage`, `permission_denials`, `structured_output`, `errors` (error variant). Plain `json` envelope = same? unconfirmed.
- `system/init` CI gate: fail on non-empty `mcp_server_errors` or `plugin_errors`; bad MCP entries are skipped silently (exit 0). `capabilities` for feature detection.
- `--strict-mcp-config`: only `--mcp-config` servers (in `--bare`, only command-line servers). `MCP_TIMEOUT` 30 s default (v2.1.221+).
- System prompt: `--system-prompt[-file]` replaces (drops tool/safety guidance, git status); `--append-system-prompt[-file]` appends (file first, blank line, inline). Prompt recorded at first request; resume reuses it until compaction; `--system-prompt-snapshot off|on`.
- Sessions: `--session-id <uuid>`, `--fork-session`, `--resume <path.jsonl>`; `claude -p --continue` includes `-p` sessions.
- `--permission-prompt-tool mcp__<server>__<tool>`: missing tool -> exit 1 on first tool call; host makes the run wait unless `--permission-prompts none` or `permissions.denyInsteadOfPrompting: true`. Return contract: ONE text block whose text is `{"behavior": "allow"}` or `{"behavior": "deny", "message": "..."}` (optional `updatedInput` on allow; v2.1.86 to v2.1.206 needed `"updatedInput": {}`). No `structuredContent`: `structured_output=False` (FastMCP / MCPServer from `mcp.server`), `output_schema=None` + string return (`fastmcp`), no `outputSchema` (TypeScript). Wrong shape = `Permission prompt tool returned an invalid result` and the call does not run. Input of about 40 KB or more: do not copy it into `updatedInput` or `message`.
- `--agents` JSON: key = agent name (not starting with `-`); fields `prompt`, `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `autoCompactWindow`, `skills`, `initialPrompt`, `memory`, `effort`, `background`, `omitClaudeMd`, `isolation`; `color`/`experimental` ignored. Invalid value: exit 1, `Error: Invalid --agents configuration:` (v2.1.242+). Not validated with `--safe-mode` / `CLAUDE_CODE_SAFE_MODE`; inline JSON not checked on `--resume` / `--continue`. File form needs `-p` (v2.1.281+).
- `--restricted` (v2.1.248+): "Restricted mode for evaluation harnesses". Removes WebFetch and command-running built-in tools, refuses `bypassPermissions` and new cloud sessions. CAVEAT: "Hooks, plugins, and MCP servers you pass with flags can still run commands." `--tools ""` no built-ins; `--disallowedTools "mcp__*"` no MCP.
- `--bare`: "recommended mode for scripted and SDK calls that don't need hooks" (skips hooks); before v2.1.286 its limits on MCP, system reminders and background tasks held only partly (verified on the headless page 2026-12-01; resources fact 122).
- Container: `--cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs ... --network none --memory 2g --cpus 2 --pids-limit 600 --user 1000:1000 -v code:/workspace:ro`, proxy socket mounted. Never mount `~/.ssh`, `~/.aws`, `~/.config`; `.env` in code still leaks.
- Egress: proxy outside the agent (`ANTHROPIC_BASE_URL` for model calls, `HTTPS_PROXY` for all); allowlist still lets data out to allowed domains.
- OTel: `CLAUDE_CODE_ENABLE_TELEMETRY=1` (required), `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER`, `OTEL_EXPORTER_OTLP_ENDPOINT`; traces beta (`CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER`); `claude -p` reads `TRACEPARENT`. Metrics: `claude_code.cost.usage`, `claude_code.token.usage`, `claude_code.session.count`. Events: `claude_code.api_request`, `api_error`, `tool_result`. Short runs: set export intervals to `1000`; killed process loses buffer; `CLAUDE_CODE_OTEL_DIAG_STDERR=1` shows export errors.
- Cost sources: run = `total_cost_usd` (estimate); fleet = `claude_code.cost.usage`; billing = Console Cost page / Analytics API (Admin key) / cloud bill.
- GitHub trigger (cloud task): PR, Release, Issue events; filters Author, Title, Body, Base/Head branch, Labels, Is draft, Is merged; regex matches whole value (`.*hotfix.*`); needs Claude GitHub App; hourly caps drop events (numbers not found).
- Credentials: `claude auth status --text` shows `Sign-in ends:` (v2.1.318+); warning on stderr under 10 days; auth precedence: cloud vars, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `apiKeyHelper`, `CLAUDE_CODE_OAUTH_TOKEN`, profiles, `/login`.
- Rate limits are org-level; Claude Code workspace counts; set a lower limit on it. Built-in retries: up to 10, exponential backoff. One `claude` subprocess per session, about 1 GiB RAM / 5 GiB disk / 1 CPU as a start.

Other: `claude --version`, `claude auth status` (0 logged in, 1 not), `claude setup-token` -> `CLAUDE_CODE_OAUTH_TOKEN`, `--append-system-prompt` (keeps default) vs `--system-prompt` (replaces), `--tools` (restrict set), `--disallowedTools`, `--no-session-persistence`, `--fallback-model sonnet,haiku`, `--output-format stream-json` (needs `--verbose`), `/schedule`, `CRON_TZ=`, `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`, `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`.

Result subtypes: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. `stop_reason`: `end_turn`, `max_tokens`, `refusal`.

## 4. Decision rules

- Use `--output-format json` + `--json-schema` when a script needs data; not by parsing `result` text.
- Use `dontAsk` + allow list for CI; not `bypassPermissions` outside a container/isolated env.
- Use `--tools` to restrict tools; `--allowedTools` only skips prompts.
- Use `--bare` for repeatable scripted runs (needs `ANTHROPIC_API_KEY` or `apiKeyHelper`); not when the run needs a `Stop` hook or CLAUDE.md (or pass it via `--append-system-prompt`).
- Use `claude setup-token` / `CLAUDE_CODE_OAUTH_TOKEN` for subscription sign-in; not with `--bare`.
- Cloud task: must run without your machine. Desktop: needs local files. `/loop`: quick polling in an open session only. GitHub Actions cron: longest-established scheduler. OS cron: lesson's own design, not in docs.
- Retry rate limit, overloaded, network faults; do not retry `error_max_turns` (same limits) or `error_max_budget_usd`.
- Send SIGINT before SIGTERM so the turn ends cleanly.
- Do not go unattended if you cannot answer the five questions: what done looks like, can it self-check, what can it touch, what stops it, where the result goes and who signs off.
- Do not bill users from `total_cost_usd`.
- (Deepening) Unattended job that reads untrusted text: remove one of private data, untrusted text, egress; prefer removing egress (lesson's advice).
- (Deepening) `--strict-mcp-config` + `--bare` to keep repository content out; gate on `system/init` errors.
- (Deepening) Append the system prompt; replace only for a non-coding pipeline agent.
- (Deepening) Prefer rules + `dontAsk` to a permission host; if a host, add `--permission-prompts none`.
- (Deepening) Cap parallel jobs from org TPM/RPM, not CPU (lesson's advice; no official cap found). Alert on cost/turns vs baseline, error results, missing heartbeat, sign-in expiry.
- (Deepening) GitHub trigger: trusted repos only, with filters.

## 5. Common mistakes

- Only checking exit code -> also check `is_error` and `structured_output`.
- Using `structured_output` unchecked -> test it is present first.
- Regex on `result` -> use `--json-schema`.
- No `--max-turns` / `--max-budget-usd` -> set both, plus a wall-clock timeout.
- Turn limit too tight -> allow tool-call passes plus one for the final reply.
- Expecting a prompt -> pre-approve with `--allowedTools` or pick a mode; check `permission_denials`.
- `Bash(git diff*)` -> write `Bash(git diff *)` (space before `*`).
- `--bare` + OAuth token -> use `ANTHROPIC_API_KEY`.
- Stray `ANTHROPIC_API_KEY` bills the key -> `unset` it to use the subscription token.
- `format` in schema trusted -> validate yourself.
- Trusting "OK" or a Succeeded row -> run an independent verifier.
- `/loop` as a nightly job -> cloud, Desktop or GitHub Actions.
- Prompt lacks success criteria -> make it self-contained and explicit.
- Scheduling on the hour / wrong zone -> use e.g. 9:07; raw cron is UTC unless `CRON_TZ=`.
- Stop hook + `--bare` -> drop `--bare`.
- No branch protection on write tasks -> add a rule; person merges.
- Skipped schedule unnoticed -> heartbeat + alert on missing record.
- (Deepening) Broken MCP entry, exit 0, tool never ran -> read `mcp_server_errors`.
- (Deepening) Result taken by position in a stream -> find `type == "result"`.
- (Deepening) Invented stdin shape for stream-json -> capture a real exchange, pin version, or use the SDK.
- (Deepening) `--system-prompt` when you meant append -> use append flag.
- (Deepening) Edited prompt file, resumed, no change -> prompt is reused; new session or `--system-prompt-snapshot off`.
- (Deepening) Permission tool missing / host silent -> `claude mcp list`, check `mcp__<server>__<tool>`, `MCP_TIMEOUT`, `--permission-prompts none`.
- (Deepening) Credentials mounted in container -> mount only needed dirs read-only; inject via proxy.
- (Deepening) No metrics from short or killed runs -> intervals 1000, clean exit, `CLAUDE_CODE_OTEL_DIAG_STDERR=1`.
- (Deepening) Open GitHub trigger on a public repo -> add filters.

## 6. Numbers and limits

- Exit: 0 success, non-zero failure; other stated codes: 143 (SIGTERM), 1 (missing `--permission-prompt-tool` tool; `claude auth status` not logged in). Do not depend on other numbers. (headless, errors, CLI reference)
- (Deepening) `MCP_TIMEOUT` 30 s; stream drain cap 30 s; OTel metrics every 60 s, logs every 5 s by default; built-in retries up to 10; sign-in warning under 10 days; Stop-style caps unchanged.
- Piped stdin cap: 10MB. (headless)
- `--permission-prompts`: v2.1.259+. `-p` default Manual mode: v2.1.302+. Latest version when written: 2.1.332 (checked 2026-11-25).
- Background idle wait cap: 10 minutes default. (headless)
- Cloud task: min interval 1 hour; 100 scheduled runs/hour/account; 30/hour/task for Run now + API fires + one-off reruns; GitHub connection missing: skips up to 72 hours then turns off. (routines)
- `/loop`: min 1 minute; expires after 30 days (7 before v2.1.330); jitter up to half the gap, max 30 min. (scheduled tasks)
- Desktop: one catch-up run for the latest missed time within 7 days. (desktop scheduled tasks)
- `Stop` hook: gives up after 8 blocks in a row. (best practices)
- Auto mode: after 3 blocks in a row or 20 total (not configurable), the blocked action does not run and Claude keeps working; the run is not stopped. (permission modes)
- GitHub schedule disabled after 60 days of repo inactivity (public repo). (GitHub Actions)
- `setup-token` token lasts one year. (authentication)

## 7. Interview one-liners

1. **How does a pipeline know the step worked?** Three checks: exit code, `is_error` + `subtype`, `structured_output` present; parse stdout before giving up on non-zero.
2. **Permissions with nobody there?** Unapproved calls are denied; pre-approve with `--allowedTools`, use `dontAsk`; `bypassPermissions` only in isolation.
3. **Reliable data, not prose?** `--json-schema` with `--output-format json`, read `structured_output`; `format` not enforced; valid shape is not a true answer.
4. **Control cost and runaway?** `--max-turns`, `--max-budget-usd`, wall-clock timeout; cost is an estimate; retry only transient failures.
5. **Row says Succeeded, report empty?** Status shows how the session ended, not whether the work is right; read the transcript and run a verifier plus heartbeat alert.

## 8. Explain it back

Answer in your own words before checking the lesson (lesson section 9):

1. Exit code 0 and subtype `success`, yet the run produced no usable data: give two ways, the field to check for each, and why the exit code missed it.
2. What happens to a tool call that needs approval in `claude -p` on v2.1.302+ with no permission mode set? Two ways to let it through, and why `--allowedTools "Read"` does not stop Claude trying other tools.
3. Nightly report job on a build machine: would you use `--bare`? What you gain, what stops loading, how sign-in changes, and the two limits you would set (and what each looks like when hit).
4. A cloud task's History row says Succeeded but the morning report is empty: why, where to look, and what separate check you would build.
5. A nightly job that migrates files and pushes to `main`, started with `/loop` in a terminal: three things wrong, then the five "before it goes unattended" questions for a safer design.

6. (Deepening) Issue-reading job with a key and open network: the three legs, two controls, what each cannot stop.
7. (Deepening) `--mcp-config` run exits 0 but a tool never ran: why, which event/key, which two flags.
8. (Deepening) 20 nightly jobs: concurrency cap, telemetry and why short runs lose it, cost sources (run / fleet / billing), alerts.

## 9. Links

- Headless / print mode: https://code.claude.com/docs/en/headless (Essential)
- Best practices (checks, five questions, Stop hook): https://code.claude.com/docs/en/best-practices (Essential)
- Cloud scheduled tasks: https://code.claude.com/docs/en/routines.md (Essential)
- Securely deploying agents: https://code.claude.com/docs/en/agent-sdk/secure-deployment (Essential)
- Security: https://code.claude.com/docs/en/security (Essential)
- Monitoring (OTel): https://code.claude.com/docs/en/monitoring-usage (Essential)
- CLI reference (flag table): https://code.claude.com/docs/en/cli-reference (Essential)
