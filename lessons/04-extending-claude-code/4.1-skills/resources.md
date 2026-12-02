# Resources: 4.1 Skills

Topic outcome: write a skill from a blank file, with a description that triggers at the right time, and test that it does. Prerequisite: 3.3 (CLAUDE.md and memory). JD: R2, R3. No note in TOPICS.md "Notes for the content team" names 4.1. Researched 2026-11-25.

Main source (opened across fetches; the tail from character 100,000 was re-read on 2026-11-26): https://code.claude.com/docs/en/skills
Short name for it below: [CC-SKILLS]. Second source: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices [BP].

## 1. Key facts

1. A skill is a `SKILL.md` file with instructions; Claude uses it when relevant, or you invoke it with `/skill-name`. https://code.claude.com/docs/en/skills
2. When to create one: you keep pasting the same instructions, checklist or procedure, or a CLAUDE.md section has grown into a procedure. Unlike CLAUDE.md, a skill's body loads only when used. https://code.claude.com/docs/en/skills
3. A skill is a directory containing `SKILL.md` (required). Locations: personal `~/.claude/skills/<name>/SKILL.md` (all projects on this machine); project `.claude/skills/<name>/SKILL.md` (this repo, commit to share); nested `<subdir>/.claude/skills/<name>/SKILL.md`; plugin `<plugin>/skills/<name>/SKILL.md` (as `/plugin-name:skill-name`); enterprise via managed settings. https://code.claude.com/docs/en/skills
4. Precedence when names collide: enterprise over personal, personal over project. Skills take precedence over `.claude/commands/` files of the same name; commands still work. https://code.claude.com/docs/en/skills
5. `SKILL.md` has two parts: YAML frontmatter between `---` markers, then markdown instructions. The directory name (or frontmatter `name`) becomes the command; `description` helps Claude decide when to load the skill. https://code.claude.com/docs/en/skills
6. All frontmatter fields are optional; `description` is recommended. Field names must match exactly; unrecognized or misspelled fields are silently ignored. https://code.claude.com/docs/en/skills
7. Frontmatter fields (Claude Code): `name` (default: directory name; lowercase letters, numbers, hyphens); `description` (default: first non-empty line of content); `when_to_use` (extra trigger text appended to description); `argument-hint`; `arguments` (named positional args); `disable-model-invocation`; `user-invocable`; `allowed-tools`; `disallowed-tools`; `model`; `effort`; `context`; `agent`; `background`; `hooks`; `paths`; `shell`; `metadata`/`license`/`compatibility` (accepted, not acted on). https://code.claude.com/docs/en/skills
8. Two separate cases, both on https://code.claude.com/docs/en/skills (re-read 2026-11-26). (a) Line 1: "Claude Code reads the frontmatter only when the opening `---` is the file's first line. Otherwise it treats the whole file, `---` markers included, as skill content." (b) Bad YAML: "If the YAML between the markers doesn't parse, the skill still loads with no fields set" (so `/skill-name` works but Claude cannot match on description). `--debug` shows the parse error. The page's `description` default is "the first non-empty line of the markdown content"; the page does not itself link that default to the bad-YAML case, so what a learner sees there (description falling back to `---`, frontmatter text in the body) is an inference to test, not a documented result.
9. Description budget: `description` plus `when_to_use` combined text is capped at 1,536 characters in the skill listing, so put the key use case first. (Separate authoring guide, platform docs: `description` max 1,024 characters, `name` max 64 characters, no XML tags, reserved words `anthropic` and `claude` not allowed in name.) https://code.claude.com/docs/en/skills and https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
10. Progressive disclosure: each skill's description stays in context so Claude knows what is available; full content loads only when the skill is invoked. https://code.claude.com/docs/en/skills
11. Description guidance (authoring guide): "Be specific and include key terms. Include both what the Skill does and specific triggers/contexts for when to use it"; write in third person ("Processes Excel files", not "I can help you"). Vague examples to avoid: "Helps with documents", "Processes data", "Does stuff with files". https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices. The wording "keywords users would naturally say" is from the Claude Code troubleshooting step 1 ("Check the description includes keywords users would naturally say"): https://code.claude.com/docs/en/skills
12. Invocation control, three cases. Default: user yes, Claude yes, description in context yes. `disable-model-invocation: true`: user yes, Claude no, description NOT in context. `user-invocable: false`: user no (hidden from `/` menu), Claude yes, description in context. https://code.claude.com/docs/en/skills
13. Typing a skill name counts as permission only at message start or as a standalone word: `/deploy staging` runs directly; `go ahead and /deploy to staging` lets Claude run it while responding. https://code.claude.com/docs/en/skills
14. Arguments: `$ARGUMENTS` (full string), `$ARGUMENTS[N]` or `$N` (0-based), `$name` (from `arguments` list), `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`. If no placeholder receives the arguments, Claude Code appends `ARGUMENTS: <value>`. Quote multi-word indexed args. https://code.claude.com/docs/en/skills
15. Dynamic context injection: inline `` !`command` `` or a fenced block opened with ```` ```! ````; the command runs before Claude sees the content and its output replaces the placeholder. Page text ("When an injected command fails"): "With the default `bash` shell, any non-zero exit code counts as a failure. One carveout applies: Claude Code treats exit code 1 from search and comparison commands as a normal result and injects their output. Exit codes of 2 or higher fail even for those commands." and "append `|| true` to any other command you expect to exit non-zero." The list of search and comparison commands is on the tools-reference page, "Output limits" (https://code.claude.com/docs/en/tools-reference, opened 2026-11-26): "`grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, and `[`, plus `git diff` and `git grep`. Every other command that exits 1 counts as a failure, even when exit 1 is a benign informational outcome: no matches for `pgrep` and `jq -e`, files that differ for `cmp`." That passage is written about the Bash tool; the skills page links to it for injection, so `cat` is not on the list. `cat`'s and `grep`'s actual exit codes are general shell knowledge, not from these pages. With `shell: powershell` and the PowerShell tool enabled the list differs (includes `grep` and `git diff`, not `find` or `diff`). Admins can disable with `"disableSkillShellExecution": true`. https://code.claude.com/docs/en/skills
16. Supporting files: `SKILL.md` plus optional `reference.md`, `examples.md`, `scripts/helper.py` (scripts are executed, not loaded). Keep `SKILL.md` under 500 lines and reference supporting files from it; keep references one level deep. https://code.claude.com/docs/en/skills and https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
17. `allowed-tools` pre-approves tools for the invoking turn only (grant clears at the next user message); it does not restrict other tools. Example value: `Bash(git add *) Bash(git commit *) Bash(git status *)`. https://code.claude.com/docs/en/skills
18. `context: fork` runs the skill in a forked subagent (type from `agent`, default `general-purpose`); the skill body becomes the task prompt and the subagent has no conversation history. Guideline-only content produces no useful output. https://code.claude.com/docs/en/skills
19. Lifecycle: invoked content enters the conversation as one message and stays; Claude Code does not re-read the file on later turns. After auto-compaction it re-attaches the most recent invocation of each skill, keeping the first 5,000 tokens of each, within a combined 25,000-token budget (most recently invoked first). So put key instructions near the top. https://code.claude.com/docs/en/skills
20. Live change detection: adds, edits and removals under `~/.claude/skills/`, project `.claude/skills/` and `--add-dir` skill dirs take effect within the session. If a new skill does not appear, run `/reload-skills`. https://code.claude.com/docs/en/skills
21. Troubleshooting "not triggering" checklist: (1) description has keywords users naturally say; (2) skill appears when you ask `What skills are available?`; (3) rephrase the request closer to the description; (4) invoke directly with `/skill-name`; (5) if `/skill-name` is not recognized, the name may have been refused (zero-width/control characters, `<`, `>`, double or leading/trailing spaces); (6) if `paths` is set, files must be inside the directory the patterns are relative to. https://code.claude.com/docs/en/skills
22. "Triggers too often" fixes: make the description more specific; add `disable-model-invocation: true`. https://code.claude.com/docs/en/skills
23. Many skills: names are always listed, but descriptions are dropped (least-invoked first) to fit a budget of 1% of the model context window. Tools: `/doctor` (estimate of listing cost), `/context` (Skills row), `--debug` (warning in log), settings `skillListingBudgetFraction`, env var `SLASH_COMMAND_TOOL_CHAR_BUDGET`, `skillListingMaxDescChars`. https://code.claude.com/docs/en/skills
24. `skillOverrides` setting values: `"on"` (name and description listed, in `/` menu), `"name-only"` (name only listed, in menu), `"user-invocable-only"` (hidden from Claude, in menu), `"off"` (hidden from both). https://code.claude.com/docs/en/skills
25. `<` and `>` in `description`/`when_to_use` display as `&lt;`/`&gt;`; use square brackets or `argument-hint`. https://code.claude.com/docs/en/skills
26. Testing a skill: `claude plugin validate .claude/skills` (or `~/.claude/skills`) finds `SKILL.md` files whose frontmatter does not parse (needs v2.1.233+). `claude plugin eval` and a `tool_used: Skill` grader measure trigger rate for skills shipped in a plugin. https://code.claude.com/docs/en/skills
27. The `skill-creator` plugin: `/plugin install skill-creator@claude-plugins-official`; stores test cases in `evals/evals.json`, runs a subagent per case, writes `grading.json` and `benchmark.json` (with vs without skill), and does description tuning with should-trigger and should-not-trigger prompts. https://code.claude.com/docs/en/skills
28. Authoring guidance: build evaluations before extensive docs (find failures without a skill, write three scenarios, baseline, minimal instructions, iterate); checklist says at least three evaluations and testing with Haiku, Sonnet and Opus. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
29. Rule that must hold every time belongs in a hook, not a skill (hooks run on the event whether or not Claude follows the skill). Phrase judgment guidance to cover the whole task ("Run the tests after every edit"). https://code.claude.com/docs/en/skills
15a. Failed injected command (skills page, "When an injected command fails", re-read 2026-11-26): "A failed command aborts the entire skill invocation, not just its own placeholder. Claude never sees the skill content for that invocation. The abort shows `Shell command failed for pattern "..."`. The error message includes the command's output." https://code.claude.com/docs/en/skills
15b. stderr (skills page): "with the default `bash` shell, Claude Code merges stderr into stdout. Anything the command writes to stderr appears in the injected text." So a missing-file error from `cat` would appear in the skill text if the command does not fail; `2>/dev/null` and `|| true` are shell techniques, not from the page except `|| true` (see fact 15). https://code.claude.com/docs/en/skills
15c. Tools-reference intro: a skill "runs through the existing `Skill` tool rather than adding a new tool entry." Source: https://code.claude.com/docs/en/tools-reference
30. Bundled skills exist (`/doctor`, `/code-review`, `/batch`, `/debug`, `/loop`, `/claude-api`); they are prompt-based. https://code.claude.com/docs/en/skills

## 2. Setup facts

- Claude Code installed and signed in (from 3.1). Skills need no extra install; only a file at `~/.claude/skills/<name>/SKILL.md` or `.claude/skills/<name>/SKILL.md`. https://code.claude.com/docs/en/skills
- Create dir: `mkdir -p ~/.claude/skills/summarize-changes`. https://code.claude.com/docs/en/skills
- Running skills costs normal model usage on the learner's existing Claude Code plan or API key. No separate account needed. (Cost statement is an inference; see section 7.)
- Optional eval tool: inside `claude`, `/plugin install skill-creator@claude-plugins-official`. If "Marketplace "claude-plugins-official" not found": `/plugin marketplace add anthropics/claude-plugins-official`. If "Plugin "<name>" not found in marketplace": `/plugin marketplace update claude-plugins-official`. https://code.claude.com/docs/en/skills
- Debugging commands: `claude --debug`, `/reload-skills`, `/doctor`, `/context`, `/skills`. https://code.claude.com/docs/en/skills
- `claude plugin validate` requires Claude Code v2.1.233 or later. https://code.claude.com/docs/en/skills
- Python 3 only needed for the optional codebase-visualizer example. https://code.claude.com/docs/en/skills

## 3. Reference code

### A. summarize-changes (first skill)
Source: https://code.claude.com/docs/en/skills (saved to `~/.claude/skills/summarize-changes/SKILL.md`)
```yaml
---
description: Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
---

## Current changes

!`git diff HEAD`

## Instructions

Summarize the changes above in two or three bullet points, then list any risks you notice such as missing error handling, hardcoded values, or tests that need updating. If the diff is empty, say there are no uncommitted changes.
```
Unchanged.

### B. fix-issue (manual-only skill with argument)
Source: https://code.claude.com/docs/en/skills
```yaml
---
name: fix-issue
description: Fix a GitHub issue
disable-model-invocation: true
---

Fix GitHub issue $ARGUMENTS following our coding standards.
```
Unchanged.

### C. commit (allowed-tools)
Source: https://code.claude.com/docs/en/skills
```yaml
---
name: commit
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---
```
Changed: the docs page shows only this frontmatter block; no body was shown, so a body must be added by the lesson writer. Otherwise unchanged.

## 4. Versions

- Claude Code: no confirmed current version. The skills page (opened 2026-11-25) mentions behaviour changes "before v2.1.280", so the docs are at least at 2.1.280. A web search returned conflicting npm figures (2.1.185 on Snyk, 2.1.220 on a platform sub-package), which are older than 2.1.280 and so look stale. Learner should run `claude --version`. Source: https://code.claude.com/docs/en/skills
- Minimum versions in docs: `claude plugin validate` v2.1.233+; `/add-dir` loads nested skills sooner v2.1.257+. https://code.claude.com/docs/en/skills
- Skill listing budget default: 1% of model context window; per-entry cap 1,536 chars. Date checked: 2026-11-25.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Extend Claude with skills (Claude Code docs) | https://code.claude.com/docs/en/skills | Full skill reference: locations, frontmatter, invocation control, arguments, injection, lifecycle, troubleshooting, evals | 3.1, 3.3 | 40 min | Essential |
| Skill authoring best practices | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices | Description writing, naming, progressive disclosure, evaluation-driven development, checklist | Above | 30 min | Essential |
| Tools reference, "Output limits" and intro | https://code.claude.com/docs/en/tools-reference | Exit-1 carve-out command list (`grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`); skills run through the `Skill` tool | Skills page | 5 min (these sections only) | Optional |
| skill-creator plugin (GitHub README, opened 2026-11-26) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator | README says: create new skills, improve existing skills, measure skill performance; run evals; benchmark with variance analysis. The file names (`evals.json`, `grading.json`, `benchmark.json`) and description tuning come from the skills docs page, not this README | Above | 15 min | Optional |

## 6. Maturity

Established for the core (a `SKILL.md` with `name` and `description`, personal and project locations). Emerging for the surrounding tooling: skill-creator evals, `claude plugin eval`, `paths`, `skillOverrides`, `/skill-doctor`; these carry recent minimum versions (v2.1.233+, v2.1.257+) and the docs change often. Basis: the docs themselves cite many recent version gates; the label is my judgement.

## 7. Team advice, not from the docs

- Test trigger behaviour with a set of should-trigger and should-not-trigger prompts (for example 5 and 5) in fresh sessions, since a loaded skill stays in context and contaminates later turns. Record hits as a table.
- Test in a fresh session or with `/clear` between prompts; a skill invoked earlier will bias the next answer.
- Write the description first, then the body; if you cannot state the trigger in one sentence, the skill is probably two skills.
- Compare a with-skill run against a without-skill run on the same task, the same method as the 3.3 before/after test.
- Do not put secrets in a skill; project skills get committed. Shell injection (`!`command``) runs commands automatically, so review any shared skill before using it.
- Cost: skill runs use normal tokens; a large description set costs context on every turn.
- Use a skill for repeatable procedure, CLAUDE.md for facts always needed, hooks for rules that must never be skipped (the docs say the last point; the split is my summary).

## 8. Could not verify

- Current Claude Code version (npm registry not opened; search results conflicting and stale).
- Page sections "What skills are available?", `/skills` menu, `/skill-doctor`: the fetch tool returns summarised text for the first 100,000 characters. The final 21,000 characters (troubleshooting, skill-creator, budget text) were read on 2026-11-26 and facts 21 to 23, 25 to 27 were confirmed there. `/skills` menu and `/skill-doctor` details were not read beyond mentions.
- A name length limit for Claude Code skills: not found on the skills page; the 64-character limit is from the platform authoring guide.
- Whether the skill-creator plugin defines `evals.json` etc. (README does not show them; the docs page does). Also the contents of the 3.3 lesson (not yet written), so names are not aligned with it.
- Exact behaviour of `paths` beyond the quoted definition; `agentskills.io` evaluation page and `claude plugin eval` page not opened.

---

# Extension (added 2026-11): progressive disclosure, multi-file skills, skills in the API and Agent SDK, troubleshooting

Researched 2026-11-26. Short names: [OVERVIEW] https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview ; [BP] best-practices page (above); [API-GUIDE] https://platform.claude.com/docs/en/build-with-claude/skills-guide ; [SDK-SKILLS] https://code.claude.com/docs/en/agent-sdk/skills ; [CC-SKILLS] https://code.claude.com/docs/en/skills

## 1b. Key facts (added 2026-11)

### Progressive disclosure
31. Three levels. Level 1 Metadata: always loaded at startup, about 100 tokens per skill, `name` and `description` from frontmatter. Level 2 Instructions: loaded when the skill is triggered, under 5k tokens, the `SKILL.md` body. Level 3+ Resources: loaded as needed, no token cost until accessed. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
32. Level 3 detail: reference files load into context when read; scripts run through bash and only their output enters context (script code never does). https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
33. Claude reads `SKILL.md` using bash when a request matches the description; it then reads other files only if the instructions point to them. Overview example: for a PDF text task Claude does `bash: cat pdf-processing/SKILL.md` and does not read `FORMS.md`. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
34. Doc claim: there is "no practical limit on bundled content" because files cost no context until accessed. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
35. Even so, `SKILL.md` should be concise: once loaded, every token competes with conversation history. Keep the body under 500 lines; split into separate files when approaching the limit. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
36. In Claude Code, after a skill is invoked its rendered content stays in the conversation and is not re-read; after auto-compaction the first 5,000 tokens of each recent skill are re-attached within a shared 25,000-token budget. https://code.claude.com/docs/en/skills

### Multi-file skills
37. Layout from Claude Code docs: `my-skill/SKILL.md` (required, overview and navigation), `reference.md` (detailed API docs, loaded when needed), `examples.md` (loaded when needed), `scripts/helper.py` (executed, not loaded). Link them from `SKILL.md` under a heading such as "Additional resources", for example `[reference.md](reference.md)`. https://code.claude.com/docs/en/skills
38. Three patterns in the authoring guide: Pattern 1 high-level guide with references (`FORMS.md`, `REFERENCE.md`, `EXAMPLES.md`); Pattern 2 domain-specific organization (`reference/finance.md`, `sales.md`, `product.md`, `marketing.md`, with `SKILL.md` as a navigation index); Pattern 3 conditional details (basic content inline, advanced files such as `REDLINING.md` linked for specific needs). https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
39. Keep references one level deep from `SKILL.md`. Reason given: with nested references Claude "might use commands such as `head -100` to preview content rather than reading entire files, resulting in incomplete information". https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
40. Reference files longer than 100 lines should start with a table of contents so Claude sees the full scope even on partial reads. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
41. Make execution intent explicit: "Run `analyze_form.py` to extract fields" (execute) versus "See `analyze_form.py` for the extraction algorithm" (read as reference). Execution is preferred for most utility scripts. Name files descriptively (`form_validation_rules.md`, not `doc2.md`); use forward slashes in paths. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
42. In Claude Code, `${CLAUDE_SKILL_DIR}` resolves a bundled script path at personal, project or plugin level, e.g. `allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/render.sh *)`. https://code.claude.com/docs/en/skills
43. Authoring guide observation checklist: unexpected file read order, missed references, repeatedly read file (move it into `SKILL.md`), never-accessed bundled file (probably unnecessary or poorly signalled). https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices

### Skills in the Claude API
44. Messages API usage: list each skill's `type` and `skill_id` in `container.skills`, and include the code execution tool, whose container the skills run in. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
45. `container.skills` entry fields: `type` (`anthropic` pre-built, `custom` uploaded), `skill_id` (`pptx`, `xlsx`, `docx`, `pdf`; or generated like `skill_01AbCdEfGhIjKlMnOpQrStUv` for custom), optional `version` (date such as `20251013` or `latest` for Anthropic; `skver_...` or `latest` for custom). Code execution tool entry: `{"type": "code_execution_20250825", "name": "code_execution"}`. https://platform.claude.com/docs/en/build-with-claude/skills-guide
46. Limits: up to 20 skills per request; upload under 30 MB uncompressed; `name` max 64 chars, lowercase letters, numbers, hyphens, no `anthropic` or `claude`; `description` max 1,024 chars, non-empty. https://platform.claude.com/docs/en/build-with-claude/skills-guide
47. Upload custom skills with `POST /v1/skills` (multipart `files[]`; `SKILL.md` at the root or in one enclosing folder). `display_name` optional (up to 255 chars), derived from `SKILL.md` `name` if omitted. New versions: `POST /v1/skills/{skill_id}/versions`; a version is a complete snapshot, and the new `SKILL.md` `name` must match. https://platform.claude.com/docs/en/build-with-claude/skills-guide
48. API runtime: sandboxed container, no network access, no runtime package installation. Claude Code skills have full network access. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
49. Custom skills do not sync across surfaces: claude.ai uploads, API uploads and Claude Code filesystem skills are separate. API skills are workspace-wide. Skills are not covered by zero data retention. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
50. Security: use skills only from trusted sources; audit all bundled files (scripts, images) and be wary of skills that fetch external URLs. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview

### Skills in the Agent SDK
51. Skills are filesystem artifacts (`.claude/skills/<name>/SKILL.md`); "The SDK doesn't provide a programmatic API for registering them." Discovery depends on `settingSources` (TypeScript) or `setting_sources` (Python); default `query()` options load user and project sources. If set explicitly, include `'project'` and `'user'`. https://code.claude.com/docs/en/agent-sdk/skills
52. The `skills` option on `query()` controls what Claude can invoke: omitted means discovered skills are enabled; `"all"`; a list of names (plugin skills as `plugin:skill`); `[]` for none. Setting `skills` adds them to `allowedTools` automatically; if you pass an explicit `tools` list, include `"Skill"`. The list takes exact skill names only; the page lists these rejected forms: an empty name, a name containing parentheses, commas or control characters, a name padded with whitespace, and "a wildcard form such as a bare `*` or a `:*` suffix". The page's only example is `docs:*`; a form such as `style-*` is not documented either way. To enable everything, the page says to pass `skills: "all"` rather than a wildcard. https://code.claude.com/docs/en/agent-sdk/skills
53. Confirm loading: the first stream message is a `system` message with subtype `init`; its `skills` array lists user-invocable skills with a `description` or `when_to_use`, along with bundled skills included with Claude Code; `slash_commands` lists commands. Skills with `user-invocable: false` do not appear in either. The page says: "The array lists the same skills whether or not they're in your `skills` list", so the array does not shrink to match the `skills` allowlist. https://code.claude.com/docs/en/agent-sdk/skills
54. Dispatch by name: sending `/<name>` in the prompt runs a user-invocable skill even if the `skills` list omits it. An unmatched `/<name>` is sent to Claude as an ordinary message (since v2.1.274; before that it returned `Unknown command: /<name>`). https://code.claude.com/docs/en/agent-sdk/skills
55. SDK errors: an unlisted skill invoked by Claude returns `Skill <name> is not in this session's skills allowlist`. Bad list entries are rejected before the session starts: TypeScript throws an `Error`, e.g. for `skills: ["docs:*"]`: `Invalid skill name "docs:*": wildcard-suffix names are not allowed; list each skill by its exact name.` (double quotes); Python raises `ValueError`, e.g. for `skills=["docs:*"]`: `ValueError: Invalid skill name 'docs:*': wildcard-suffix names are not allowed; list each skill by its exact name.` (single quotes). An empty name reports `Skill names must be non-empty strings.` (TS) or `Skill names must be non-empty strings` (Python, no full stop) (checks added in TS SDK 0.3.221 and Python SDK 0.2.129). https://code.claude.com/docs/en/agent-sdk/skills
56. `allowedTools`/`allowed_tools` pre-approves tools but does not restrict others; both it and skill `allowed-tools` are ignored if managed settings set `allowManagedPermissionRulesOnly`. https://code.claude.com/docs/en/agent-sdk/skills

### Troubleshooting skills that do not trigger
57. Claude Code order of checks: keywords in description; skill appears for `What skills are available?`; rephrase; invoke `/skill-name`; if `/skill-name` is unrecognised, the name may have been refused; `paths` scope. Malformed YAML: skill loads with empty metadata, `/skill-name` works, description matching does not; run with `--debug`. Facts 8, 21 above cover the same page. https://code.claude.com/docs/en/skills
58. Listing overflow cause: with many skills, descriptions are dropped starting with the least invoked, which removes the keywords Claude needs. Names are always listed. Check `/doctor`, `/context`, `--debug`; fix with `skillListingBudgetFraction` (e.g. `0.02`), `SLASH_COMMAND_TOOL_CHAR_BUDGET`, `skillOverrides` set to `"name-only"`, or trim text (per-entry cap 1,536 chars, configurable with `skillListingMaxDescChars`). https://code.claude.com/docs/en/skills
59. "Claude stops following a skill" cases: must-hold rules go in a hook; judgment guidance should cover the whole task ("Run the tests after every edit"); after compaction, invoke the skill again and keep key instructions at the top. https://code.claude.com/docs/en/skills
60. Description wording: third person; what it does plus when to use; the platform page warns inconsistent point of view "can cause discovery problems". https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
61. SDK "Skill not being used" checks: confirm the name is in the `skills` list; make the description specific with keywords. SDK "Skills not found" checks: `setting_sources` includes `user` and `project`; `cwd` is at or below the directory holding `.claude/skills/`, in the same repo; `ls .claude/skills/*/SKILL.md` and `ls ~/.claude/skills/*/SKILL.md`. https://code.claude.com/docs/en/agent-sdk/skills
62. Related docs page for diagnosing why a skill is not appearing or triggering: https://code.claude.com/docs/en/debug-your-config.md (linked from the skills page; not opened).

## 2b. Setup facts (added 2026-11)

- API route needs an Anthropic API key in `ANTHROPIC_API_KEY` and the code execution tool in `tools`. The curl samples send `x-api-key`, `anthropic-version: 2026-10-21`, `content-type: application/json`. The part of the guide read (first 100,000 of 145,550 characters) showed no beta header; the rest was not read. https://platform.claude.com/docs/en/build-with-claude/skills-guide
- Python SDK client for the API samples: `anthropic.Anthropic()`; TypeScript: `new Anthropic()`. Package names (`anthropic`, `@anthropic-ai/sdk`) are not stated in the pages read for this extension.
- Agent SDK packages as shown in the SDK page: Python `claude_agent_sdk` (imports `query`, `ClaudeAgentOptions`); TypeScript `@anthropic-ai/claude-agent-sdk`. Install commands not shown on that page. https://code.claude.com/docs/en/agent-sdk/skills
- Pre-built skills `pptx`, `xlsx`, `docx`, `pdf` are available on claude.ai, the Claude API and some cloud platforms; not available in Claude Code. On the API they need the code execution tool. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Cost: API calls bill as normal API usage (inference; see 7b). Skills are not ZDR or HIPAA eligible per the overview page.
- Model ID in the doc samples: `claude-opus-5-5`. The overview lists `claude-sonnet-5-5` and `claude-haiku-5-5` as supported too. https://platform.claude.com/docs/en/build-with-claude/skills-guide

## 3b. Reference code (added 2026-11)

### D. Multi-file skill layout and link block
Source: https://code.claude.com/docs/en/skills
```text
my-skill/
├── SKILL.md (required - overview and navigation)
├── reference.md (detailed API docs - loaded when needed)
├── examples.md (usage examples - loaded when needed)
└── scripts/
    └── helper.py (utility script - executed, not loaded)
```
```markdown
## Additional resources

- For complete API details, see [reference.md](reference.md)
- For usage examples, see [examples.md](examples.md)
```
Unchanged.

### E. Messages API with a skill
Source: https://platform.claude.com/docs/en/build-with-claude/skills-guide
```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    container={
        "skills": [{"type": "anthropic", "skill_id": "pptx", "version": "latest"}]
    },
    messages=[
        {"role": "user", "content": "Create a presentation about renewable energy"}
    ],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)
```
Unchanged (the docs snippet omits `import anthropic`; add it to run).

### F. Agent SDK: enable filesystem skills (Python)
Source: https://code.claude.com/docs/en/agent-sdk/skills
```python
import asyncio
import os

from claude_agent_sdk import query, ClaudeAgentOptions


async def main():
    options = ClaudeAgentOptions(
        cwd=os.getcwd(),  # .claude/skills/ here or in a parent directory
        setting_sources=["user", "project"],  # Load skills from filesystem
        skills="all",  # Let Claude invoke every discovered skill
        allowed_tools=["Read", "Write", "Bash"],
    )

    async for message in query(
        prompt="Help me process this PDF document", options=options
    ):
        print(message)


asyncio.run(main())
```
Unchanged.

## 4b. Versions (added 2026-11-26)

- Messages API header in the skills guide samples: `anthropic-version: 2026-10-21`; code execution tool `code_execution_20250825`. https://platform.claude.com/docs/en/build-with-claude/skills-guide
- Agent SDK minimums stated: TypeScript SDK 0.3.221 and Python SDK 0.2.129 (skill-name validation); Claude Code v2.1.274 (unmatched `/<name>` behaviour), v2.1.309 (prefixed names for `add_dirs` clashes). Current SDK versions not stated. https://code.claude.com/docs/en/agent-sdk/skills
- Skills overview page marks status "stable" for Claude API. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview

## 5b. Resources (added 2026-11)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Agent Skills overview | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview | Three-level progressive disclosure, token costs, surfaces, limits, security | 4.1 basics | 20 min | Essential |
| Using Agent Skills with the API | https://platform.claude.com/docs/en/build-with-claude/skills-guide | `container.skills`, upload, versions, limits (read up to char 100,000 of 145,550) | API key, Messages API basics | 30 min | Essential |
| Agent SDK: extend agents with skills | https://code.claude.com/docs/en/agent-sdk/skills | `settingSources`, `skills` option, init message, errors, troubleshooting | Agent SDK basics | 25 min | Essential |
| Skill authoring best practices (multi-file sections) | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices | Patterns 1 to 3, one-level-deep rule, TOC rule, scripts | 4.1 basics | 30 min | Essential |
| Claude Code skills, Troubleshooting section | https://code.claude.com/docs/en/skills | Not triggering, too often, stops following, descriptions cut short | 4.1 basics | 10 min | Essential |

## 6b. Maturity (added 2026-11)

Progressive disclosure and multi-file skills: Established (documented identically on several pages). Skills in the Messages API: Emerging (docs say "stable" but the API version string is date-based and the guide was only partly read; confirm before teaching exact fields). Agent SDK skills: Emerging (options such as `skills` and prefixed names carry recent version gates). Eval and trigger-rate tooling: Emerging, as in section 6. The labels are my judgement.

## 7b. Team advice, not from the docs (added 2026-11)

- Teach the three levels with a measurement: add a 400-line reference file to a skill, then check `/context` before and after invoking it, to see Level 1 cost versus Level 2/3 cost.
- Exercise for troubleshooting: break a skill on purpose (misspell `description`, put a blank line before `---`, add a 2,000-character description) and have the learner diagnose each using the checklist and `--debug`.
- Run the Agent SDK example from a temp project with `setting_sources=[]` first, then with `["user","project"]`, and read the `init` message to prove the difference.
- API skills cannot reach the network; do not port a Claude Code skill that calls `curl` or `pip install` to the API without checking.
- Keep API uploads under version control as the source of truth, since versions are full snapshots.

## 8b. Could not verify (added 2026-11)

- Beta header requirements for the Skills API: the guide's last 45,550 characters were not read; the portion read showed none. Treat as unconfirmed.
- Python and TypeScript package names and install commands for `anthropic` and the Agent SDK, and current SDK versions: not on the pages read.
- `https://code.claude.com/docs/en/debug-your-config.md`, `/skill-doctor` details and the `agentskills.io` evaluation page were not opened.
- Skills API response shapes, list/delete endpoints and the code execution package list: not read.
