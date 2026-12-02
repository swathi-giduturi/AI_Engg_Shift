# 4.1 Quiz — skills

13 questions, from easy to hard (questions 11 to 13 were added 2026-11). Write your answers down before you look at the answer section at the end. Nothing needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 2 out of 3 of the added questions 11 to 13. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What is a skill, and what are the two ways it can be invoked?

**2. (easy)** Give the full path of a personal skill named `release-notes` and of a project skill with the same name. Who gets each one? If both exist, which one is used?

**3. (easy)** A `SKILL.md` has no `name` field and no `description` field. What does Claude Code use for each?

**4. (easy)** True or false: "When a session starts, the full text of every skill is loaded into context." Explain.

**5. (medium)** Which of these descriptions is best, and what is wrong with each of the others?

- a) `Helps with spreadsheets`
- b) `I can help you clean up your CSV files whenever you need me to`
- c) `Removes duplicate rows from CSV files and reports how many were removed. Use when the user asks to deduplicate, clean or tidy a CSV.`
- d) `Use when working with <file>.csv`

**6. (medium)** Fill in the table for the three invocation cases.

| Setting | You can invoke | Claude can invoke | Description in context |
|---|---|---|---|
| Default | | | |
| `disable-model-invocation: true` | | | |
| `user-invocable: false` | | | |

**7. (medium)** A skill body contains this text:

```text
Compare $0 with $1 and list the differences.
```

You type `/compare-files old.txt "new version.txt"`. What does Claude receive? What would it receive if the body were only `Compare the two files.` with no placeholder at all?

**8. (medium)** A skill body has this line, and the command fails in some folders:

```text
!`git diff HEAD`
```

What happens when it fails? The author adds a sentence to the body: "If the command fails, say so." Does that help? What does help, and what does it cost?

**9. (hard)** A colleague's skill starts like this. They say: "It is manual-only, and nobody has ever seen an error from it."

```yaml
---
name: deploy
description: Deploys the current branch to staging. Use when the user wants to deploy or ship to staging.
disable_model_invocation: true
---
```

What is wrong, why was there no error, and what will happen in practice? How would you have caught it?

**10. (hard)** You test a new description by sending ten prompts, one after another, in a single session. The first three trigger the skill. So do the next seven, including "What is the capital of France?" You conclude that the description is too broad and rewrite it. What is wrong with the test, what does the lesson say causes the result, and how should the test be run?

## Added questions 11 to 13 (added 2026-11)

**11. (medium)** A skill has a 60-line `SKILL.md`, a 400-line `reference.md` and a script `scripts/check.py`. `SKILL.md` says "Run `scripts/check.py` on the file" and "For rare cases, see [reference.md](reference.md)". For a normal request that matches the description, say what is in context at each of the three levels, and what enters context from the script and from the reference file. Then say why the skill is still cheap, and why that does not mean `SKILL.md` can be any length.

**12. (hard)** You run an Agent SDK program from a folder, with `setting_sources=["user"]` and `skills="all"`. The first `system` message with subtype `init` does not list your project skill `todo-report`, which is in `.claude/skills/todo-report/SKILL.md` in that project. Give three things to check for a skill that is not found, and say what error you get if you pass `skills=["todo-report:*"]`. Would the `init` list change if you passed `skills=["todo-report"]` instead of `"all"`?

**13. (hard)** A teammate has a Claude Code skill whose body runs `curl` to fetch a rules file and `pip install` to add a library. They plan to upload it for use in the Messages API. List what the request must contain for a skill to run there, and say what will fail and why. Name two other facts about custom skills across surfaces that the team should plan for.

---
---

## Answers

**1.** A skill is a file named `SKILL.md` that holds instructions, inside its own directory. Claude can invoke it, by deciding from the description that it fits the request. You can invoke it, by typing `/` and the skill's name. — `lesson.md` section 3.1.

**2.** Personal: `~/.claude/skills/release-notes/SKILL.md`. You get it, in all projects on this machine. Project: `.claude/skills/release-notes/SKILL.md` inside the repository. Anyone using the repository gets it, once it is committed. If both exist, the personal one is used: enterprise wins over personal, and personal wins over project. — `lesson.md` section 3.3.

**3.** For the name, the directory name. For the description, the first non-empty line of the content. All frontmatter fields are optional. `description` is recommended. — `lesson.md` section 3.4.

**4.** False. Each skill's description stays in context so that Claude knows what is available. The full content loads only when the skill is invoked. This is progressive disclosure. One exception on the description side: a skill with `disable-model-invocation: true` does not have its description in context. — `lesson.md` sections 3.5 and 3.7.

**5.** c is best. It says what the skill does and when to use it, with words a user would type, in the third person. a is vague, like the guide's "Helps with documents". b is in the first person and does not say what the skill does. d says when but not what, and it contains `<` and `>`, which display as `&lt;` and `&gt;`. — `lesson.md` section 3.6 and mistakes 1 and 8.

**6.** — `lesson.md` section 3.7.

| Setting | You can invoke | Claude can invoke | Description in context |
|---|---|---|---|
| Default | Yes | Yes | Yes |
| `disable-model-invocation: true` | Yes | No | No |
| `user-invocable: false` | No (hidden from the `/` menu) | Yes | Yes |

**7.** Claude receives "Compare old.txt with new version.txt and list the differences." Positions count from 0, and the quotes keep the two words together as one argument, so `$1` stands for the whole second file name. With no placeholder in the body, Claude Code appends `ARGUMENTS: <value>` to the content, so Claude receives the body followed by that line with the full argument string. — `lesson.md` section 3.8.

**8.** A non-zero exit from an injected command counts as a failure and aborts the whole invocation. One exception, from the skills page: exit code 1 from search and comparison commands is treated as a normal result and their output is injected; exit codes of 2 or higher fail even for those. `git diff HEAD` is not covered as a search command in this topic's sources, and outside a git repository it exits with 128, so it aborts. The added sentence does not help. The command runs before Claude sees the content, so when the invocation is aborted the body never reaches Claude. What helps is appending `|| true` to the command. The cost is that a failure now looks like empty output, so the body must say what to do with empty output, and the answer may hide the real situation (for example "no changes" in a folder where the command could not run at all). — `lesson.md` section 3.9 and mistake 9.

**9.** The field name is misspelled. The real field is `disable-model-invocation`, with hyphens. Unrecognized or misspelled fields are silently ignored, which is why there was no error. The skill is in the default case, so Claude can invoke it, and its description is in context. The description is a good one, so a request such as "ship this to staging" is likely to trigger a deploy that nobody typed. To catch it: compare each field name character by character with the docs list, and run a should-not-trigger prompt for every skill that is meant to be manual-only. A parse check does not catch it, because the frontmatter does parse. — Mistake 3, `lesson.md` section 3.7.

**10.** The test is wrong, so the conclusion is not supported. Invoked skill content enters the conversation as one message and stays there. After the first trigger, every later answer is produced with the skill body already in the conversation, so later prompts appear to "trigger" whatever they say. The description may be fine. Run each prompt as the first message of a fresh session, or run `/clear` between prompts. Use about five prompts that should trigger and five that should not, and record each result in a table. Only then judge the description. — Lesson section 5 (stage 4), section 4 (step 8) and mistake 12.

**Answers to questions 11 to 13 (added 2026-11)**

**11.** Level 1: the name and description are always loaded, about 100 tokens. Level 2: when the request matches, the `SKILL.md` body loads (under 5k tokens). Level 3: files load only as needed. Running the script puts only its output in context, and never its code. The reference file enters context only if Claude reads it, which the body asks for only in rare cases. The skill is cheap because bundled files cost nothing until accessed. That is not a licence for a long `SKILL.md`: once loaded, its tokens compete with the conversation, so keep it under 500 lines and split detail into linked files. — `lesson.md` section 3.10.

**12.** Check: (1) `setting_sources` includes `'project'` as well as `'user'`, because this run lists only `user`, so the project is never searched, and that is the fault here. (2) `cwd` is at or below the directory that holds `.claude/skills/`, in the same repo. (3) The files exist: `ls .claude/skills/*/SKILL.md` and `ls ~/.claude/skills/*/SKILL.md`. Also the name must be in the `skills` list if you pass a list. And a skill with `user-invocable: false` does not appear in the `init` message at all. Passing `skills=["todo-report:*"]` fails before the session starts: Python raises `ValueError: Invalid skill name 'todo-report:*': ...`, TypeScript throws an `Error` (`Invalid skill name "..."`). The page rejects an empty name, parentheses, commas or control characters, whitespace padding, and a bare `*` or a `:*` suffix. A hyphen-star name such as `todo-*` is not documented as rejected. The `init` list would not change: it includes bundled Claude Code skills and lists the same skills whether or not they are in your `skills` list. — `lesson.md` section 3.13, mistake 17.

**13.** The request needs the skill in `container.skills` (`type`, `skill_id`, optional `version`) and the code execution tool in `tools`, because the skill runs in that tool's container. Custom skills are uploaded first with `POST /v1/skills`. The `curl` step fails and so does `pip install`, because the container has no network access and no run-time package installation. Remove those steps, or keep the skill in Claude Code. Other facts to plan for: custom skills do not sync across surfaces (claude.ai, the API and Claude Code are separate uploads), API skills are workspace-wide, versions are full snapshots so keep the source in version control, skills are not covered by zero data retention, and a request takes at most 20 skills. Any two are enough. — `lesson.md` sections 3.12, mistake 18.
