# 4.1 Interview questions — skills

Seven questions (questions 6 and 7 were added 2026-11) an interviewer may ask for an agent engineering role. They map to JD lines R2 (build custom tools, subagents, skills, slash commands, hooks and MCP servers) and R3 (write and maintain CLAUDE.md files, prompts and system instructions that produce consistent behaviour).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my TODO report skill I ..." is stronger than a general statement.

---

## Question 1 — What is a skill in Claude Code, and what happens between the user's message and the skill's instructions being followed?

*The interviewer may ask you to draw it.*

**A strong answer contains**

- A skill is a directory with a `SKILL.md` file: YAML frontmatter, then a markdown body of instructions.
- At session start, only each skill's name and description go into context. The body does not. This is progressive disclosure.
- On a normal request, the model compares the request with the descriptions and decides whether to invoke a skill. With `/skill-name`, the user decides.
- On invocation, Claude Code fills the argument placeholders and runs any injected commands first. Their output replaces the placeholders. The model reads the output, not the command.
- The content enters the conversation as one message and stays. The file is not re-read on later turns.
- After auto-compaction only the first 5,000 tokens of each skill are re-attached, so the key instructions go at the top.
- A sketch: listing in context, then one message added after invocation.

**A common weak answer**

"It's a saved prompt you can reuse." This misses that the model chooses when to load it, that the choice is made from the description alone, and that the body is not in context until then. An interviewer hears someone who has typed a slash command and has not written a skill.

---

## Question 2 — You have a team procedure. How do you decide between CLAUDE.md, a skill and a hook?

**A strong answer contains**

- **CLAUDE.md** for facts needed all the time. It is loaded in every session, so it costs context in every session.
- **A skill** for a repeatable procedure needed only sometimes. Its body loads only when used. The signals for creating one: you keep pasting the same instructions, or a CLAUDE.md section has grown into a procedure.
- **A hook** for a rule that must hold every time. A hook runs on its event whether or not the model follows instructions. A skill is guidance, not enforcement.
- When not to write a skill: a one-off instruction, or a trigger you cannot state in one sentence (probably two skills).
- Inside the skill decision, a second decision: may the model invoke it, or only a person? Skills with side effects are set to `disable-model-invocation: true`.
- A concrete example from your own work, with the reason for where it went.

**A common weak answer**

"I'd put it in CLAUDE.md so Claude always knows it." This ignores the context cost of loading a procedure in every session, and treats instructions as if they were enforced. A second weak answer puts a must-never-fail rule in a skill and is surprised when it is followed only most of the time.

---

## Question 3 — A teammate's skill is installed but Claude never uses it by itself. How do you investigate?

**A strong answer contains**

- Work from cheap checks to expensive ones, and separate "the skill is broken" from "the trigger is broken".
- **Does it parse?** `claude plugin validate` on the skills folder, or `claude --debug` for the parse error. Frontmatter must start on line 1. A file that fails to parse still loads with no fields set, which gives exactly this symptom: works by name, never by itself.
- **Is it listed?** Ask what skills are available. If not, check the path `<location>/<name>/SKILL.md` and run `/reload-skills`.
- **Does the body work?** Invoke it with `/skill-name`. This tests the instructions without testing the trigger.
- **Is the model allowed to invoke it?** `disable-model-invocation: true` removes the description from context.
- **Is the description good enough?** It must say what and when, with words users naturally say. Rephrase the request closer to the description to confirm the match.
- **Is the description being dropped?** With many skills, descriptions share a budget of 1% of the context window and are dropped least-invoked first. `/doctor`, `/context` and `--debug` show this.
- Also check field spellings by eye: misspelled fields are ignored with no error.

**A common weak answer**

"I'd rewrite the description to be more detailed." It may be the right fix, but it is a guess made before any check. It does not consider that the frontmatter may not be parsed at all, that the model may be barred from invoking the skill, or that the description may have been dropped from the listing.

---

## Question 4 — How do you test that a skill triggers at the right time? How confident can you be?

**A strong answer contains**

- Triggering is a model decision, so one successful prompt proves little.
- A set of prompts that should trigger and a set that should not, about five of each, with the results recorded in a table.
- The should-trigger set includes prompts that avoid the exact words of the description. The should-not set includes near misses, not only unrelated questions.
- Each prompt runs in a fresh session or after `/clear`. Invoked content stays in the conversation and biases every later answer.
- A clear way to decide "triggered": a fixed output shape in the body, such as a fixed first line, plus whatever the terminal shows when a skill loads.
- A with-skill and a without-skill run of the same task, to show that the skill changes the result.
- When a row fails, change the description, not the prompt, and re-run the whole table.
- Honest limits: ten prompts is a small sample. For more, the docs describe `claude plugin eval` with a `tool_used: Skill` grader and the `skill-creator` plugin's evaluations. These are newer tools, so check their current state. The authoring guide asks for at least three evaluations and for testing across Haiku, Sonnet and Opus.

**A common weak answer**

"I asked it a question and the skill ran, so it works." One prompt, no should-not cases, and usually all in one session. This shows the skill can trigger. It does not show that it triggers at the right time and stays quiet at the wrong time, which was the question.

---

## Question 5 — What are the security and cost concerns when a team shares skills through a repository?

**A strong answer contains**

- **Injected commands run automatically.** A `` !`command` `` line runs when the skill is invoked, before the model or the user sees anything. Read a shared skill before using it. An administrator can switch the feature off with `"disableSkillShellExecution": true`.
- **No secrets in skill files.** Project skills are committed.
- **Side effects stay manual.** A skill that commits, deploys or deletes gets `disable-model-invocation: true`, so a person decides when it runs. Check the spelling: a misspelled field is silently ignored and the skill becomes model-invocable with no warning.
- **`allowed-tools` is not a fence.** It pre-approves the listed tools for the invoking turn. It does not restrict other tools.
- **A skill is not enforcement.** A rule with no exceptions belongs in a hook.
- **Cost.** Every description is in context on every turn. The listing has a budget of 1% of the context window, and descriptions are dropped when it overflows, which makes those skills hard to match. Keep descriptions short with the key use case first, keep `SKILL.md` under 500 lines, and move detail into supporting files. An organisation can trim the listing with `skillOverrides`.

**A common weak answer**

"Skills are just markdown, so there's no real risk." This misses that a skill can run shell commands by itself, that the files are committed, and that a one-character spelling mistake can turn a manual-only skill into one the model runs. A second weak answer says "`allowed-tools` limits what the skill can do", which is the opposite of what the field does.

---

## Question 6 (added 2026-11) — How do you structure a large skill so it stays cheap and reliable?

**A strong answer contains**

- The three levels of progressive disclosure: metadata always loaded (about 100 tokens per skill), the `SKILL.md` body when triggered (under 5k tokens), and bundled files only as needed.
- The distinction at level 3: a reference file is read into context, and a script is run, so only its output enters context. The body says "run" or "see" to make the intent explicit.
- A short `SKILL.md` as an index, under 500 lines, with detail in linked files. Name the patterns: guide with references, domain-specific files, conditional details.
- References one level deep from `SKILL.md`, because nested files may be previewed with `head -100`. A contents list at the top of any file over 100 lines.
- "No practical limit on bundled content" is not "no cost": a loaded body competes with the conversation.
- How to check it works: look at which files Claude reads. A file read every time belongs in `SKILL.md`. A file never read is unnecessary or poorly signalled. Use `/context` before and after.
- An example from your own `todo-triage` or `style-check` skill.

**A common weak answer**

"Put everything in `SKILL.md` so Claude has all the context." This loads every token on every trigger and pushes toward the 500-line limit. Another weak answer links files in a chain, or says "bundled files are free, so I can add as many as I like" without saying how Claude will know when to read each.

---

## Question 7 (added 2026-11) — The same skill is needed in Claude Code, the Agent SDK and the Messages API. What differs?

**A strong answer contains**

- Same `SKILL.md` format on each route.
- **Claude Code:** filesystem skills in personal, project or plugin locations, full network access, live reload.
- **Agent SDK:** also filesystem skills, with no programmatic registration. Discovery depends on `setting_sources` and `cwd`. The `skills` option limits what Claude may invoke. Some wildcard forms (a bare `*` or a `:*` suffix) are rejected, and an explicit `tools` list needs `"Skill"`. Confirm loading from the `init` message.
- **Messages API:** `container.skills` with `type`, `skill_id` and `version`, plus the code execution tool, because skills run in its container. Custom skills are uploaded with `POST /v1/skills`, and versions are full snapshots.
- The API sandbox has no network and no run-time package install, so a skill that calls `curl` or `pip install` must change. Pre-built `pptx`, `xlsx`, `docx` and `pdf` skills are available on claude.ai, the Claude API and some cloud platforms; not available in Claude Code. On the API they need the code execution tool.
- Custom skills do not sync across surfaces. Skills are not covered by zero data retention. Use skills only from trusted sources and audit bundled scripts.
- Name what you would verify first: the Skills API guide's header requirements, since this was only partly read when the lesson was written.

**A common weak answer**

"Upload it once and it works everywhere." This ignores that surfaces do not sync, that the API has no network, and that the SDK finds skills only on disk. A second weak answer says the SDK has a function to register a skill, which the docs say it does not.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own skills.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
