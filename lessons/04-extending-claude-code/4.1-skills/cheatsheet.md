# Cheat sheet: 4.1 Skills (progressive disclosure, multi-file, API and Agent SDK, troubleshooting)

**What it is:** a skill is a `SKILL.md` file (in its own directory) of instructions that Claude loads when its description fits, or that you run with `/skill-name`.

**Maturity (content team's judgement):** core `SKILL.md` = **Established**. Progressive disclosure and multi-file skills = **Established**. Skills in the Messages API = **Emerging**. Skills in the Agent SDK = **Emerging**. Tooling (`skill-creator` evals, `claude plugin eval`, `claude plugin validate`, `paths`, `skillOverrides`) = **Emerging**. Code in the lesson is "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Skill | Directory with a required `SKILL.md`: YAML frontmatter + markdown body. |
| Invoke | Make a skill run: Claude decides from the description, or you type `/name`. |
| Progressive disclosure | Show a little first (description), the rest only when needed. |
| Level 1 / 2 / 3 | Metadata always loaded / body when triggered / other files only as needed. |
| Reference file | Loaded into context when Claude reads it. |
| Script | Run via bash; only its output enters context, never its code. |
| Dynamic context injection | `` !`command` `` runs before Claude sees the content; output replaces it. |
| `disable-model-invocation` | Manual-only: Claude cannot invoke, description not in context. |
| `container.skills` | Messages API field listing skills; they run in the code execution container. |
| `setting_sources` | Agent SDK option saying where skills are discovered. |
| Hook | Check Claude Code itself runs; use for rules that must always hold. |

## 2. How it works

1. Claude Code finds skills in the locations below (`/reload-skills` if a new one is missing).
2. Each description goes into context (not for `disable-model-invocation: true`).
3. You send a normal request or `/skill-name`.
4. Claude picks a skill from descriptions alone, or you chose it.
5. Placeholders filled; each `` !`cmd` `` runs; a failing exit aborts the invocation.
6. Content enters the conversation as ONE message and stays; the file is not re-read.
7. After auto-compaction, only the first 5,000 tokens of each recent skill are re-attached (25,000 shared budget).
8. Multi-file: body points to `reference.md` (read) or `scripts/helper.py` (run, output only).

```text
Startup:         L1 [name + description each]        ~100 tokens each
Request matches: L2 [SKILL.md body]                   < 5k tokens
Body points to:  L3 [reference.md] -> read into context
                    [scripts/helper.py] -> run; only OUTPUT enters
Not pointed to:  [examples.md] stays on disk, costs nothing
```

## 3. Syntax and commands

Locations (same name: enterprise > personal > project):
```text
~/.claude/skills/<name>/SKILL.md           personal, all projects
.claude/skills/<name>/SKILL.md             project, commit to share
<subdir>/.claude/skills/<name>/SKILL.md    nested
<plugin>/skills/<name>/SKILL.md            plugin: /plugin-name:skill-name
```
Frontmatter (opening `---` must be line 1):
```yaml
---
name: commit
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---
```
Placeholders: `$ARGUMENTS`, `$ARGUMENTS[N]` / `$N` (from 0), `$name`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`. No placeholder used: `ARGUMENTS: <value>` is appended.

Multi-file layout:
```text
my-skill/
├── SKILL.md      (required - overview and navigation)
├── reference.md  (loaded when needed)
├── examples.md   (loaded when needed)
└── scripts/helper.py (executed, not loaded)
```
Messages API:
```python
import anthropic  # the docs snippet omits this line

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
Upload: `POST /v1/skills` (multipart `files[]`); new version: `POST /v1/skills/{skill_id}/versions`.

Agent SDK:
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
`skills`: omitted = discovered skills enabled; `"all"`; list of exact names; `[]` = none. Explicit `tools` list needs `"Skill"`.

Debug and test: `claude plugin validate ~/.claude/skills` (v2.1.233+), `claude --debug`, `/reload-skills`, `/doctor`, `/context`, `What skills are available?`, `/plugin install skill-creator@claude-plugins-official`.

## 4. Decision rules

- **CLAUDE.md** when the fact is needed every session; **skill** for a repeatable procedure needed sometimes; **hook** for a rule that must hold every time (a skill is guidance, not enforcement).
- Use a skill when you keep pasting the same instructions or a CLAUDE.md section became a procedure; not for one-offs or a trigger you cannot state in one sentence (probably two skills; content team's advice).
- `disable-model-invocation: true` for side effects (commit, fix-issue); not when Claude should trigger it itself.
- `user-invocable: false` when only Claude should use it (hidden from `/` menu, description stays in context).
- Script when you need output only (token-cheap); reference file when Claude must read the content. Say "Run" or "See" in the body.
- Keep references one level deep from `SKILL.md`; add a table of contents to files over 100 lines.
- Messages API when you need pre-built `pptx`/`xlsx`/`docx`/`pdf`; not when the skill needs network or run-time installs (use Claude Code or the Agent SDK).
- `|| true` on injected commands that may exit non-zero (except search/compare commands exiting 1).

## 5. Common mistakes

- Vague description ("Helps with documents") → say what and when, user keywords, third person.
- `---` not on line 1 → frontmatter ignored; move it to line 1.
- Bad YAML → skill loads with no fields; fix YAML, check `claude --debug`.
- Misspelled field (`disable_model_invocation`) → silently ignored; compare names to the docs character by character.
- Expecting auto-trigger with `disable-model-invocation: true` → description is not in context; remove the field.
- Failing `` !`cmd` `` aborts everything → append `|| true` to commands expected to exit non-zero.
- Key instructions at the bottom → put them at the top (compaction keeps first 5,000 tokens).
- Testing all prompts in one session → use a fresh session or `/clear` per prompt.
- `<` `>` in description → shows `&lt;` `&gt;`; use `[ ]` or `argument-hint`.
- Nested reference chains → link every file directly from `SKILL.md`.
- SDK `skills=["x:*"]` → rejected; use exact names or `"all"`.
- `curl` / `pip install` in an API skill → no network or installs in the container; remove or stay in Claude Code.
- "Skills not found" in SDK → `setting_sources` must include `project` and `user`, `cwd` at or below `.claude/skills/`.

## 6. Troubleshooting a skill that does not trigger

Work through these in order:

| # | Check | If it fails |
|---|---|---|
| 1 | Description has keywords users would naturally say. | Rewrite: what it does and when, third person. |
| 2 | Skill appears when you ask `What skills are available?`. | Check the path; run `/reload-skills`. |
| 3 | Rephrase your request closer to the description. | If it now triggers, the description is too far from user wording. |
| 4 | Invoke it directly with `/skill-name`. | If this works but the others fail, the problem is the description. |
| 5 | `/skill-name` is not recognized. | Name may be refused: look for zero-width or control characters, `<`, `>`, double spaces, leading or trailing space. |
| 6 | If `paths` is set, files are inside the directory the patterns are relative to. | Fix the pattern or location. |

Other causes:
- **Malformed YAML:** loads with empty metadata; `/skill-name` works, description matching does not. Run `--debug`.
- **Listing overflow:** least-invoked descriptions dropped first; names always listed. Check `/doctor`, `/context`, `--debug`. Fixes: `skillListingBudgetFraction` (e.g. `0.02`), `SLASH_COMMAND_TOOL_CHAR_BUDGET`, `skillOverrides` `"name-only"`, or trim text. Per-entry cap 1,536 chars (`skillListingMaxDescChars`).
- **Claude stops following a skill:** a rule that must hold goes in a hook; judgment guidance should cover the whole task; after compaction re-invoke the skill and keep key instructions at the top.
- **SDK, skill not used:** confirm the name is in the `skills` list; make the description specific.
- **SDK, skills not found:** `setting_sources` includes `user` and `project`; `cwd` at or below the directory holding `.claude/skills/`; run `ls .claude/skills/*/SKILL.md` and `ls ~/.claude/skills/*/SKILL.md`.

## 7. Numbers and limits

| Limit | Value | Source |
|---|---|---|
| Level 1 / Level 2 size | ~100 tokens per skill / under 5k tokens | overview |
| `SKILL.md` body | under 500 lines | best-practices |
| Description in Claude Code listing (`description` + `when_to_use`) | 1,536 chars | skills page |
| `description` / `name` (authoring guide, API) | 1,024 / 64 chars | best-practices, skills-guide |
| After compaction | first 5,000 tokens per skill, 25,000 shared | skills page |
| Listing budget | 1% of context window; least-invoked descriptions dropped | skills page |
| API request | up to 20 skills; upload under 30 MB | skills-guide |
| `display_name` | up to 255 chars | skills-guide |
| Min versions | `claude plugin validate` v2.1.233+ | skills page |

## 8. Interview one-liners

- **What is a skill?** A directory with `SKILL.md`; only name and description sit in context until invoked, then the body loads as one message.
- **CLAUDE.md, skill or hook?** Always-needed facts, sometimes-needed procedure, must-always-hold rule.
- **Skill never auto-triggers?** Check it parses, is listed, works via `/name`, is not `disable-model-invocation`, and has a good description or was not dropped from the budget.
- **How to structure a large skill?** Short `SKILL.md` index under 500 lines, files one level deep, scripts for output-only work.
- **Same skill in API vs Claude Code?** API needs `container.skills` plus code execution, no network or installs, no sync across surfaces, no ZDR.

## 9. Links

- https://code.claude.com/docs/en/skills (Essential, 40 min: full Claude Code skill reference)
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices (Essential, 30 min: descriptions, multi-file patterns)
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview (Essential, 20 min: three levels, surfaces, limits)
