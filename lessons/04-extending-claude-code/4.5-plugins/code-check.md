# Code check: 4.5 Plugins

**Date:** 2026-11-27
**Python:** 3.12.13 (scratch venv `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
**Other tools:** jq 1.7.1, bash (macOS)
**Files read:** lesson.md, lab.md, solution.md, debug.md, exercise.md (exercise.md has no code blocks; lesson.md and debug.md have no Python blocks)
**Work folder (scratch only):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_04-extending-claude-code_4.5-plugins/`

**Summary:** the folder has one runnable Python sample, `check_kit.py` (solution.md, Part A). It is OFFLINE and it PASSES. Its three mutation runs and the hand tests of the shell guard script behave as the text says. The debug task (shipkit) reproduces its three symptoms at file level, and the fixed version runs clean. **No failures.** **LIVE samples were not executed.** Every step that needs the `claude` CLI (plugin install, validate, sessions, `--plugin-dir`, marketplace add) was only listed, not run. No packages were installed, no API key is set, and no network calls were made.

## Results

| Source file and section | Sample | Class | Result | Notes |
|---|---|---|---|---|
| solution.md, Part A, "The checker: check_kit.py" | `check_kit.py` (Python, stdlib only) | OFFLINE | PASS | `py_compile` OK. Run on the safeedit plugin and marketplace: 9 PASS lines, exit 0. Matches the "Expected checker output" block line for line. |
| solution.md, Part A, "Mutation tests" | 1) hooks.json without `"hooks"` wrapper, 2) `log-edit.sh` made non-executable, 3) marketplace entry name `safe-edit` | OFFLINE | PASS | Each run prints the expected FAIL line and exits 1. Run 1 also prints the other PASS lines (see Observations). |
| solution.md, Part A, "Hand tests" | `guard-secrets.sh` on 6 paths (bash, jq) | OFFLINE | PASS | Exit codes 2, 2, 2, 0, 0, 0 for `.env`, `.env.local`, `config/secrets/key.txt`, `src/app.py`, `environment.md`, `README.md`. Matches the expected line. Path changed from `~/plugins-ex/safeedit` to the work folder. |
| debug.md, "The code" plus `repro.sh` (before fixes) | shipkit files and `repro.sh` checks 1 to 4 (bash) | OFFLINE | PASS | Output matches solution.md B2 "before": `shipkit` vs `ship-kit`; four entries under `.claude-plugin/` including `skills/`; hooks key `PreToolUse` only; "Blocked by shipkit" and exit code 2. |
| solution.md, B1 fixes plus B2 "after" | fixed shipkit (entry name, skill moved out of `.claude-plugin/`, hooks wrapped, marketplace copy refreshed), then `repro.sh` again, then `check_kit.py` on the fixed plugin | OFFLINE | PASS | `repro.sh` after: `shipkit` and `shipkit`; only `plugin.json` under `.claude-plugin/`; key `hooks`; block still exit 2. Matches the B2 "after" table. `check_kit.py` on the fixed plugin: 8 PASS, exit 0. |
| lesson.md, lab.md, solution.md (proof run), debug.md (optional live check) | Shell blocks that call `claude` (`claude plugin validate`, `marketplace add`, `install`, `--plugin-dir`, sessions, `plugin details`) | LIVE | SKIPPED (not executed) | Not Python. Not run, because they need the Claude Code CLI and a session. No syntax check applies to shell. |
| lesson.md, lab.md, exercise.md, debug.md | Python blocks | — | none found | The folder contains one Python block in total (`check_kit.py`). |

Counts for the structured report: 1 Python sample found, 1 run, 1 passed, 0 failed, 0 syntax-only, 0 skipped. The other rows are supporting shell and JSON checks run against the Python checker or the debug task.

## Failures

None.

## Observations (not failures)

1. **Mutation 1 output.** solution.md says this run "prints only the single hooks failure". The `return` in `check_hooks` only skips the remaining hook checks. The run still prints the PASS lines for the other checks, then the one FAIL line, and exits 1. The result is correct, but the wording is slightly off.
2. **Debug symptoms 1 to 3 are partly unverified.** The messages `Plugin "shipkit" not found in marketplace`, `Couldn't load hooks from`, and "skill missing from `/` list" come from Claude Code at run time. They were not reproduced, because that needs the `claude` CLI (LIVE). What was verified is the file-level cause of each: the entry name mismatch, the skill inside `.claude-plugin/`, and the missing `"hooks"` wrapper.
3. **`repro.sh` uses relative paths.** It must run from the folder that holds `shipkit/` and `shipkit-market/`. The debug text says to save it in `~/shipkit-debug/`, which is correct.
4. **Claims not checked.** The lesson's claim that a hook listed in both settings and `hooks/hooks.json` runs twice, and the claim that `claude plugin validate` flags a missing hooks wrapper, both need the CLI. They were not checked.

## Not executed

LIVE samples were not executed. These are all shell blocks that call `claude`. No Python sample was LIVE, so no import check against `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic` was needed, and none was run. `check_kit.py` imports only the standard library (`json`, `os`, `re`, `sys`, `pathlib`).

## Deepening run (2026-11-27)

**Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus any block named as a failure in this file.
**Work folder (scratch only):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/4.5/`
**Python:** 3.12 scratch venv `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`. Each run was capped at 60 seconds. Offline only. No packages were installed and no API was called.

**Summary:** two Python blocks are in scope. One is a live Agent SDK sample and was compile-checked only. The other is `check_extra.py`, which was run offline. It did not match its expected output in three of five invocations. The likely cause is the fixture, not the checker: the expected output describes the finished kit from the Part 2 exercise (a `userConfig` option, `bin/`, version 1.1.0), and the fixture I had is the Part A kit (version 1.0.0, no `userConfig`, no `bin/`). I did not build the finished kit, so these mismatches are reported as failures and are not resolved here.

### Counts

| Measure | Count |
|---|---|
| Python blocks in scope | 2 |
| Python blocks run (offline) | 1 (5 invocations) |
| Invocations matching expected output | 2 of 5 |
| Invocations mismatching expected output | 3 of 5 |
| Not run (compile-check only, live) | 1 |
| Syntax-only (py_compile) | 2 (both blocks compiled OK) |
| Failure blocks named in code-check.md | 0 (its Failures section says "None" and it has no code blocks) |

### Failures table

| Source (file, section) | Sample and invocation | Expected (from text) | Actual | Likely cause |
|---|---|---|---|---|
| solution.md, "Part A2", "`check_extra.py`", expected output | `check_extra.py ./safeedit ./safeedit-market` (main run) | 6 PASS lines including `userConfig option blocked_dir is valid`, `bin/safeedit-status is executable`, and `entry safeedit: no conflicting version`; exit 0 | 6 PASS lines, exit 0, but the lines differ: `no userConfig (nothing to check)`, `no bin/ folder (nothing to check)`, `no .lsp.json (nothing to check)`, `entry safeedit: source is a relative path inside the marketplace`, and `entry safeedit: no conflicting version`. The `userConfig` and `bin/` checks are not present | Fixture is the Part A kit, not the finished Part 2 kit. Exit code matches |
| solution.md, "Part A2", mutation (a) | `userConfig.blocked_dir.type = "text"` | `FAIL: userConfig option blocked_dir: type 'text' is not one of [...]` and the other lines PASS; exit 1 | The FAIL line has the same type message but adds `; title is required; description is required`. Exit 1 | Fixture has no `blocked_dir` option, so `jq` creates one with only `type`. Title and description are missing in the fixture |
| solution.md, "Part A2", mutation (d) | `marketplace` entry `version = "2.0.0"` | `FAIL: entry safeedit: version '2.0.0' differs from plugin.json '1.1.0'; ...` ; exit 1 | `FAIL: entry safeedit: version '2.0.0' differs from plugin.json '1.0.0'; ...` ; exit 1 | Fixture `plugin.json` is version 1.0.0. The expected text assumes 1.1.0 from the finished kit |

### Matches (not failures)

- Mutation (b), `${user_config.*}` in a shell-form hook command: the FAIL line matches the expected text exactly. Exit 1.
- Mutation (c), bad `.lsp.json`: the FAIL line matches the expected text exactly. Exit 1.

### Not run

- **lesson.md, section 5.11, "Loading a plugin from the Agent SDK" (lines 668 to 687).** Classified LIVE. `py_compile` passed. `claude_agent_sdk` is already installed in the scratch venv, so the import would succeed. Running it calls `query()` with prompt "Hello", which makes a live Claude call, so it was not executed. No expected output is given in the text to compare against.
- Not in scope: solution.md, line 172 (`check_kit.py`). It sits under "## Part A", which has no deepening heading. It was run in the earlier code check above.
- Not Python: the deepening sections of lab.md, exercise.md, debug.md, and cheatsheet.md contain shell, JSON, and text blocks only. The only other fenced block type in the deepening sections is a mermaid diagram in lesson.md section 4, which is not in scope.

### Observations (not failures)

1. The `check_extra.py` text says "Expected output on the finished kit". To get a clean comparison, the Part 2 exercise must be built first (add `userConfig` `blocked_dir`, `bin/safeedit-status`, and bump the version to 1.1.0). Then rerun the main case and mutations (a) and (d).
2. `check_extra.py` is run from the copied fixture folder, not `~/plugins-ex`. Its `safeedit/` and `safeedit-market/` copies come from the earlier Part A work folder.
