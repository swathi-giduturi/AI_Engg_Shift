# 4.1 Skills

**Outcome:** you can write a skill from a blank file, with a description that triggers at the right time, and test that it does.

**Maturity:** the core of this lesson is **Established**: a `SKILL.md` file with a `name` and a `description`, stored in the personal or the project location. The tooling around it is **Emerging**: the `skill-creator` evaluations, `claude plugin eval`, `claude plugin validate`, the `paths` field and the `skillOverrides` setting. These carry recent minimum versions (v2.1.233 and later) and the docs change often. The label is the content team's judgement, based on the version gates the docs cite. ([skills](https://code.claude.com/docs/en/skills))

**Maturity of the extension (added 2026-11):** progressive disclosure and multi-file skills are **Established**, because several docs pages describe them the same way. Skills in the Messages API are **Emerging**: the docs call the feature stable, but the API version string is date-based and the guide was only partly read. Skills in the Agent SDK are **Emerging**: options such as `skills` and prefixed names carry recent version gates. These labels are the content team's judgement. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview), [skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide), [sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Cost note:** running a skill uses normal model usage on your existing Claude Code plan or API key. No separate account is needed. This is the content team's inference, not a statement from the docs.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." Skills are named in this line. This lesson is where you build your first one.
- **R3** — "Write and maintain CLAUDE.md files, prompts, and system instructions that produce consistent, high-quality agent behavior." A skill is a set of instructions, and its description is a small prompt that decides when those instructions load. Writing and testing that description is instruction design.

**In real systems**

Teams repeat procedures: how to write a commit, how to review a change, how to fix an issue. Without skills, someone pastes the same instructions into the chat each time, or the procedure sits in CLAUDE.md and costs context in every session. The docs give exactly these two signals for creating a skill: you keep pasting the same instructions, checklist or procedure, or a CLAUDE.md section has grown into a procedure. ([skills](https://code.claude.com/docs/en/skills))

Claude Code itself ships with bundled skills, such as `/doctor`, `/code-review`, `/batch`, `/debug`, `/loop` and `/claude-api`. They are prompt-based, like the ones you will write. ([skills](https://code.claude.com/docs/en/skills))

**Added 2026-11.** Skills also run outside the terminal. You can pass skills to the Claude Messages API, and you can let an agent built with the Agent SDK use skills from the filesystem. Both routes use the same `SKILL.md` format. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview), [sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills)) Skills that are never triggered are a common failure, so this lesson now also covers a troubleshooting method.

Later topics build on this one: 4.2 (slash commands), 4.3 (subagents) and the module 4 lab, which needs one skill.

---

## 2. Prerequisites

You need one earlier topic.

- **3.3 CLAUDE.md, memory files and instruction design.** You must know that CLAUDE.md is loaded in every session, that instructions are context and not enforced configuration, that specific wording is followed more consistently than vague wording, and how to run a before and after test. This lesson reuses all four ideas.

Through 3.3 you also have 3.1 and 3.2: Claude Code is installed and signed in, and you know what the context window and a session are.

**Added 2026-11.** The two new sections on the API and the Agent SDK assume you can read short Python code. The API section needs an Anthropic API key in `ANTHROPIC_API_KEY`. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide)) This lesson's sources do not name an earlier topic that teaches the Messages API or the Agent SDK. Read those two sections as an introduction, and run their code in the lab only if you have the access. The Claude Code parts need nothing new.

**One gap to know about.** The example skill runs the command `git diff HEAD`. Git is taught later, in topic 13.1. For this lesson you only need to know that this command prints the changes you have not yet committed. That meaning is taken from the example skill's own description ("Summarizes uncommitted changes"), not from a git reference. The lab will give you a folder where the command works.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a skill is

A **skill** is a file named `SKILL.md` that holds instructions. Claude uses it when it is relevant, or you invoke it yourself by typing `/skill-name`. ([skills](https://code.claude.com/docs/en/skills))

**Invoke** means "make the skill run". There are two ways it can happen.

- **Claude invokes it.** Claude decides, from the skill's description, that the skill fits your request.
- **You invoke it.** You type `/` and the skill's name.

### 3.2 How a skill differs from CLAUDE.md

In 3.3 you learned that CLAUDE.md is loaded in every session. A skill is different: its body loads only when the skill is used. ([skills](https://code.claude.com/docs/en/skills))

So the split is as follows. This summary is the content team's, not a quote from the docs.

| Use | For |
|---|---|
| CLAUDE.md | Facts that are needed all the time. |
| A skill | A repeatable procedure that is needed only sometimes. |
| A hook (topic 4.4) | A rule that must hold every time. |

The last row does come from the docs. A rule that must hold every time belongs in a hook, not a skill, because a hook runs on its event whether or not Claude follows the skill. ([skills](https://code.claude.com/docs/en/skills)) A **hook** is a check that Claude Code itself runs, rather than something the model chooses to do. You met the idea in 3.3 and you will build hooks in 4.4.

### 3.3 Where a skill lives

A skill is a **directory** (a folder) that contains a `SKILL.md` file. The file is required. Where you put the directory decides who can use the skill. ([skills](https://code.claude.com/docs/en/skills))

| Location | Path | Who gets it |
|---|---|---|
| Personal | `~/.claude/skills/<name>/SKILL.md` | You, in all projects on this machine. |
| Project | `.claude/skills/<name>/SKILL.md` | Anyone using this repository. Commit it to share it. |
| Nested | `<subdir>/.claude/skills/<name>/SKILL.md` | A subdirectory of a project. |
| Plugin | `<plugin>/skills/<name>/SKILL.md` | Users of the plugin. Invoked as `/plugin-name:skill-name`. |
| Enterprise | Set through managed settings. | Everyone in the organisation. |

Source: [skills](https://code.claude.com/docs/en/skills). `~` means your home folder. This lesson uses only the personal and project locations. The plugin and enterprise rows are out of scope here and are covered in later topics.

If two skills have the same name, enterprise wins over personal, and personal wins over project. ([skills](https://code.claude.com/docs/en/skills))

### 3.4 The two parts of SKILL.md

`SKILL.md` has two parts. ([skills](https://code.claude.com/docs/en/skills))

1. **Frontmatter.** A block at the very top of the file, between two `---` lines. It holds settings written as `key: value` lines. This format is called YAML.
2. **Body.** Markdown text below the frontmatter. These are the instructions Claude follows when the skill runs.

Two frontmatter fields matter most. ([skills](https://code.claude.com/docs/en/skills))

- `name` — becomes the command you type. If you leave it out, the directory name is used. It may contain lowercase letters, numbers and hyphens.
- `description` — helps Claude decide when to load the skill. If you leave it out, the first non-empty line of the content is used.

All frontmatter fields are optional. `description` is recommended. ([skills](https://code.claude.com/docs/en/skills))

### 3.5 Progressive disclosure

**Progressive disclosure** means "show a little first, and the rest only when needed". For skills it works like this: each skill's description stays in context, so that Claude knows what is available. The full content loads only when the skill is invoked. ([skills](https://code.claude.com/docs/en/skills))

This is why the description is the most important line you will write. Before a skill is invoked, the description is the only part of it that Claude can see. If the description does not match what the user says, Claude has nothing else to go on.

Compare this with 2.2, where the model never saw your Python function, only the tool definition. Here the model does not see the skill body, only the description, until the skill is invoked.

### 3.6 What makes a good description

Three rules.

1. Say **what** the skill does and **when** to use it. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))
2. Be specific and include key terms and triggers. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)) Use the keywords users would naturally say. That wording comes from the Claude Code troubleshooting steps. ([skills](https://code.claude.com/docs/en/skills))
3. Write in the third person: "Processes Excel files", not "I can help you".

The guide also lists vague descriptions to avoid: "Helps with documents", "Processes data", "Does stuff with files". ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

There are length limits.

- In Claude Code, the `description` text plus the optional `when_to_use` text is capped at 1,536 characters in the skill listing. So put the key use case first. ([skills](https://code.claude.com/docs/en/skills))
- The separate authoring guide gives a maximum of 1,024 characters for `description` and 64 characters for `name`. It also says no XML tags, and the words `anthropic` and `claude` are not allowed in a name. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

`when_to_use` is an optional field. Its text is extra trigger text, appended to the description. ([skills](https://code.claude.com/docs/en/skills))

### 3.7 Who is allowed to invoke

Two frontmatter fields control who can invoke a skill. There are three cases. ([skills](https://code.claude.com/docs/en/skills))

| Setting | You can invoke | Claude can invoke | Description in context |
|---|---|---|---|
| Default (neither field set) | Yes | Yes | Yes |
| `disable-model-invocation: true` | Yes | No | No |
| `user-invocable: false` | No (hidden from the `/` menu) | Yes | Yes |

Use `disable-model-invocation: true` for a skill that should run only when you ask for it by name.

### 3.8 Arguments

An **argument** is text you type after the skill name, as in `/fix-issue 123`. Inside the skill body, a placeholder is replaced by that text. ([skills](https://code.claude.com/docs/en/skills))

| Placeholder | Replaced by |
|---|---|
| `$ARGUMENTS` | The full argument string. |
| `$ARGUMENTS[N]` or `$N` | The argument at position N, counting from 0. |
| `$name` | A named argument, from the `arguments` list in the frontmatter. |
| `${CLAUDE_SESSION_ID}` | The session ID. |
| `${CLAUDE_SKILL_DIR}` | The skill's directory. |
| `${CLAUDE_PROJECT_DIR}` | The project directory. |

If no placeholder receives the arguments, Claude Code appends `ARGUMENTS: <value>` to the content. Quote multi-word arguments when you use indexed placeholders. ([skills](https://code.claude.com/docs/en/skills))

### 3.9 Dynamic context injection

**Dynamic context injection** means running a shell command and placing its output into the skill content. You write it inline as an exclamation mark followed by the command in backticks, like the line `` !`git diff HEAD` `` in the example below. There is also a block form: a fenced code block opened with three backticks and `!`. ([skills](https://code.claude.com/docs/en/skills))

The order matters. The command runs **before** Claude sees the content, and its output replaces the placeholder. So Claude reads the output, not the command. ([skills](https://code.claude.com/docs/en/skills))

With the default `bash` shell, any non-zero exit code counts as a failure, and the whole invocation is aborted. One carve-out applies: Claude Code treats exit code 1 from search and comparison commands as a normal result and injects their output. Exit codes of 2 or higher fail even for those commands. Append `|| true` to any other command you expect to exit non-zero. ([skills](https://code.claude.com/docs/en/skills))

The list of search and comparison commands is on the tools-reference page, under "Output limits": `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, plus `git diff` and `git grep`. Every other command that exits 1 counts as a failure. So `grep` is on the list and `cat` is not. ([tools-reference](https://code.claude.com/docs/en/tools-reference)) That passage is written about the Bash tool, and the skills page links to it for injection.

When a command fails, the whole invocation is aborted. Claude never sees the skill content for that invocation. The abort shows `Shell command failed for pattern "..."`, and the error message includes the command's output. ([skills](https://code.claude.com/docs/en/skills))

Also, with the default `bash` shell, Claude Code merges stderr into stdout. Anything the command writes to stderr appears in the injected text. ([skills](https://code.claude.com/docs/en/skills)) So a command that prints an error but does not fail puts that error text into the skill content.

Two notes are general shell knowledge, not from these pages. First, `cat` exits 1 on a missing file, so it aborts. Second, `git diff HEAD` outside a repository is expected to exit 128, which is not exit 1, so the carve-out does not cover it. Treat the 128 as unverified and confirm it in the lab. An administrator can switch this feature off with the setting `"disableSkillShellExecution": true`. ([skills](https://code.claude.com/docs/en/skills))

### 3.10 The three levels of progressive disclosure (added 2026-11)

Section 3.5 gave the short version. The overview page splits it into three **levels**. A level is a stage at which more of the skill is loaded. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

| Level | What loads | When | Token cost |
|---|---|---|---|
| 1. Metadata | `name` and `description` from the frontmatter | Always, at startup | About 100 tokens per skill |
| 2. Instructions | The `SKILL.md` body | When the skill is triggered | Under 5k tokens |
| 3+. Resources | Other files and scripts in the skill directory | As needed | None until accessed |

Level 3 has two different behaviours. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

- A **reference file** is loaded into context when Claude reads it.
- A **script** is run through bash. Only its output enters context. The script code never does.

The overview page describes the mechanism like this. Claude reads `SKILL.md` using bash when a request matches the description. It reads other files only if the instructions point to them. In the page's PDF example, Claude runs `cat pdf-processing/SKILL.md` and does not read `FORMS.md`. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

The page also claims there is "no practical limit on bundled content", because files cost no context until they are accessed. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview)) Even so, keep `SKILL.md` short. Once it is loaded, every token competes with the conversation history. Keep the body under 500 lines, and split it into separate files when you approach that limit. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

In Claude Code, the loaded body stays in the conversation. It is not re-read. After auto-compaction only the first 5,000 tokens of each recent skill are re-attached, within a shared 25,000-token budget. ([skills](https://code.claude.com/docs/en/skills)) This is the same rule as in section 4, step 9.

### 3.11 Multi-file skills (added 2026-11)

A **multi-file skill** is a skill directory that holds more than `SKILL.md`. The Claude Code docs give this layout. ([skills](https://code.claude.com/docs/en/skills))

- `SKILL.md` is required. It holds the overview and the navigation.
- `reference.md` holds detailed API docs, loaded when needed.
- `examples.md` holds usage examples, loaded when needed.
- `scripts/helper.py` is a utility script. It is executed, not loaded.

Link the files from `SKILL.md`, under a heading such as "Additional resources", for example `[reference.md](reference.md)`. ([skills](https://code.claude.com/docs/en/skills))

The authoring guide names three patterns. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

1. **High-level guide with references.** `SKILL.md` is short and points to `FORMS.md`, `REFERENCE.md` and `EXAMPLES.md`.
2. **Domain-specific organization.** Files such as `reference/finance.md`, `sales.md`, `product.md` and `marketing.md`. `SKILL.md` is a navigation index.
3. **Conditional details.** Basic content stays inline. Advanced files such as `REDLINING.md` are linked for specific needs.

The guide also gives these rules. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

- **Keep references one level deep from `SKILL.md`.** With nested references, Claude "might use commands such as `head -100` to preview content rather than reading entire files, resulting in incomplete information".
- **Start long reference files with a table of contents.** This applies to files over 100 lines. Claude then sees the full scope even on a partial read.
- **Say whether Claude should run a script or read it.** "Run `analyze_form.py` to extract fields" means execute. "See `analyze_form.py` for the extraction algorithm" means read as reference. Execution is preferred for most utility scripts.
- **Name files descriptively** (`form_validation_rules.md`, not `doc2.md`). Use forward slashes in paths.

In Claude Code, `${CLAUDE_SKILL_DIR}` gives the path of a bundled script, whether the skill is personal, project or plugin level. For example: `allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/render.sh *)`. ([skills](https://code.claude.com/docs/en/skills))

To see how Claude uses your files, watch these signs. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

| Sign | Meaning |
|---|---|
| Unexpected file read order | The structure may not be clear. |
| Missed references | The links need to be more explicit. |
| A file read again and again | Move its content into `SKILL.md`. |
| A bundled file never accessed | Probably unnecessary, or poorly signalled. |

### 3.12 Skills in the Claude API (added 2026-11)

The **Messages API** is the HTTP interface to Claude. You can attach skills to a request. The skills run in the **code execution tool's container**, a sandbox that the tool provides. So you list each skill in `container.skills` and also include the code execution tool. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

Each entry in `container.skills` has these fields. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide))

- `type`: `anthropic` for a pre-built skill, or `custom` for one you uploaded.
- `skill_id`: `pptx`, `xlsx`, `docx` or `pdf` for pre-built skills. A custom skill gets a generated ID such as `skill_01AbCdEfGhIjKlMnOpQrStUv`.
- `version` (optional): a date such as `20251013`, or `latest`, for Anthropic skills. `skver_...` or `latest` for custom skills.

The code execution tool entry is `{"type": "code_execution_20250825", "name": "code_execution"}`. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide))

Limits and rules. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide))

- Up to 20 skills per request.
- An upload must be under 30 MB uncompressed.
- `name`: at most 64 characters, lowercase letters, numbers and hyphens, with no `anthropic` or `claude`.
- `description`: non-empty, at most 1,024 characters.

To upload a custom skill, send `POST /v1/skills` as multipart `files[]`. `SKILL.md` sits at the root or in one enclosing folder. `display_name` is optional (up to 255 characters). If you omit it, it is taken from the `name` in `SKILL.md`. To add a new version, send `POST /v1/skills/{skill_id}/versions`. A version is a complete snapshot, and the new `SKILL.md` `name` must match. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide))

The API runtime differs from Claude Code. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

- The container is sandboxed, with no network access and no runtime package installation. Claude Code skills have full network access.
- Pre-built skills `pptx`, `xlsx`, `docx` and `pdf` are available on claude.ai, the Claude API and some cloud platforms; not available in Claude Code. On the API they need the code execution tool.
- Custom skills do not sync across surfaces. claude.ai uploads, API uploads and Claude Code filesystem skills are separate. API skills are workspace-wide.
- Skills are not covered by zero data retention.

### 3.13 Skills in the Agent SDK (added 2026-11)

The **Agent SDK** lets you run Claude Code's agent loop from your own program. In the SDK, skills are filesystem files, `.claude/skills/<name>/SKILL.md`. "The SDK doesn't provide a programmatic API for registering them." ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

Two settings decide what the agent can use. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

1. **Discovery.** `settingSources` (TypeScript) or `setting_sources` (Python) says where skills are found. The default `query()` options load user and project sources. If you set it yourself, include `'project'` and `'user'`.
2. **The `skills` option on `query()`.** It controls what Claude can invoke. Omitted: discovered skills are enabled. `"all"`: all of them. A list of names: only those (plugin skills as `plugin:skill`). `[]`: none. The list takes exact skill names only. The page lists these rejected forms: an empty name, a name with parentheses, commas or control characters, a name padded with whitespace, and "a wildcard form such as a bare `*` or a `:*` suffix". Its only example is `docs:*`. A form such as `style-*` is not documented either way. To enable everything, pass `skills: "all"` rather than a wildcard.

Setting `skills` adds them to `allowedTools` automatically. If you pass an explicit `tools` list, include `"Skill"`. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

`allowedTools` (Python: `allowed_tools`) pre-approves tools but does not restrict others. Both it and the skill `allowed-tools` field are ignored if managed settings set `allowManagedPermissionRulesOnly`. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant U as You
    participant C as Claude Code
    participant M as Claude (the model)

    Note over C: Session start. Read each skill's name and description
    C->>M: Skill listing (names and descriptions only)
    U->>C: "What changed in my code?"
    C->>M: Your message
    Note over M: Compare the request with the descriptions
    M-->>C: Invoke summarize-changes
    Note over C: Read SKILL.md. Run each !`command`. Put the output in its place
    C->>M: Skill content, as one message
    M-->>U: Answer that follows the skill's instructions
    Note over C,M: The content stays in the conversation. The file is not re-read
```

### What is in context, and when

```text
Before the skill is invoked:
  [ skill listing: name + description of each skill ]      <- small
  [ your messages ]

After the skill is invoked:
  [ skill listing ]
  [ your messages ]
  [ ONE message: the skill body, with command output filled in ]   <- stays
```

### Step by step

1. **Claude Code finds the skills.** It looks in the locations from section 3.3. Adds, edits and removals under `~/.claude/skills/` and the project `.claude/skills/` take effect within the session. If a new skill does not appear, run `/reload-skills`. ([skills](https://code.claude.com/docs/en/skills))
2. **The descriptions go into context.** Each skill's description stays in context so that Claude knows what is available. A skill with `disable-model-invocation: true` is the exception: its description is not in context. ([skills](https://code.claude.com/docs/en/skills))
3. **You send a message.** Either a normal request, or `/skill-name`.
4. **The skill is chosen.** With a normal request, Claude decides from the descriptions whether a skill fits. With `/skill-name`, you chose it. ([skills](https://code.claude.com/docs/en/skills))
5. **Placeholders are filled.** Arguments replace `$ARGUMENTS` and the other placeholders. Each injected command runs, and its output replaces the placeholder. A failing exit aborts the invocation, and the abort shows `Shell command failed for pattern "..."` with the command's output. Any non-zero exit fails, except exit code 1 from search and comparison commands such as `grep` and `git diff`, which is treated as a normal result (exit 2 or higher still fails). `cat` is not on that list. ([skills](https://code.claude.com/docs/en/skills), [tools-reference](https://code.claude.com/docs/en/tools-reference))
6. **The content enters the conversation as one message.** ([skills](https://code.claude.com/docs/en/skills))
7. **Claude follows the instructions** and answers.
8. **The content stays.** Claude Code does not re-read the file on later turns. ([skills](https://code.claude.com/docs/en/skills))
9. **After auto-compaction, part of it is re-attached.** Auto-compaction is Claude Code shortening a long conversation to free context (you met `/compact` in 3.3). After it, Claude Code re-attaches the most recent invocation of each skill. It keeps the first 5,000 tokens of each, within a combined budget of 25,000 tokens, most recently invoked first. So put the key instructions near the top of the body. ([skills](https://code.claude.com/docs/en/skills))

### When typing the name counts as permission

Typing a skill name counts as your permission to run it only at the start of a message or as a standalone word. `/deploy staging` runs the skill directly. `go ahead and /deploy to staging` lets Claude run it while it responds. ([skills](https://code.claude.com/docs/en/skills))

### When you have many skills

Skill names are always listed. Descriptions share a budget of 1% of the model's context window. When they do not fit, descriptions are dropped, least-invoked first. A skill with a dropped description is hard for Claude to match. To check, use `/doctor` (an estimate of the listing cost), `/context` (the Skills row) or `claude --debug` (a warning in the log). ([skills](https://code.claude.com/docs/en/skills))

### Three levels in action (added 2026-11)

```text
Startup:        Level 1  [ name + description of every skill ]   ~100 tokens each
Request matches: Level 2  [ SKILL.md body ]                       < 5k tokens
Body points to: Level 3  [ reference.md ]  -> read into context
                         [ scripts/helper.py ] -> run; only OUTPUT enters context
Not pointed to: [ examples.md ] stays on disk, costs nothing
```

1. At startup only level 1 is loaded for each skill.
2. Your request matches a description, so Claude reads the `SKILL.md` body (level 2).
3. The body links to `reference.md` only for certain cases. Claude reads that file only when the task needs it.
4. If the body says "Run `scripts/helper.py`", the script runs and only its output enters context.
5. Files that are never pointed to are never read.

Source for the steps: [overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview). The Claude Code docs describe the same layout. ([skills](https://code.claude.com/docs/en/skills))

### Flow through the API (added 2026-11)

```mermaid
sequenceDiagram
    participant A as Your program
    participant API as Messages API
    participant X as Code execution container

    A->>API: messages.create with container.skills and the code execution tool
    API->>X: Skills available in the sandbox
    X-->>API: Skill files read, scripts run (no network)
    API-->>A: Response
```

1. Your program sends a request. It lists skills in `container.skills` and includes the code execution tool.
2. The skills run in the code execution container. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
3. The container has no network access and cannot install packages at run time. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

This lesson's sources do not describe how the response is shaped. Check it in the lab.

### Flow through the Agent SDK (added 2026-11)

1. Your program calls `query()` with options. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))
2. Skills are discovered from the filesystem, using `setting_sources` and `cwd`.
3. The `skills` option decides which discovered skills Claude may invoke.
4. The first stream message is a `system` message with subtype `init`. Its `skills` array lists user-invocable skills, each with a `description` or `when_to_use`, along with the bundled skills that come with Claude Code. `slash_commands` lists commands. Skills with `user-invocable: false` appear in neither. The page says: "The array lists the same skills whether or not they're in your `skills` list". So the array does not shrink to match your `skills` allowlist. Use this message to confirm that loading worked, not to check the allowlist.
5. Sending `/<name>` in the prompt runs a user-invocable skill, even if the `skills` list omits it. An unmatched `/<name>` is sent to Claude as an ordinary message (since v2.1.274; before that it returned `Unknown command: /<name>`).

Source for the five steps: [sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills).

---

## 5. Small working example

There are three small skills. The first is the main one. Build it from a blank file.

### Step 0 — create the directory (learning prototype)

```bash
mkdir -p ~/.claude/skills/summarize-changes
```

Not run by the content team — you will run and verify it in the lab.

Source: [skills](https://code.claude.com/docs/en/skills). This makes a personal skill directory. The directory name, `summarize-changes`, becomes the command `/summarize-changes`.

### Example A — `summarize-changes`, a skill Claude can trigger (learning prototype)

Save this as `~/.claude/skills/summarize-changes/SKILL.md`.

```yaml
---
description: Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
---

## Current changes

!`git diff HEAD`

## Instructions

Summarize the changes above in two or three bullet points, then list any risks you notice such as missing error handling, hardcoded values, or tests that need updating. If the diff is empty, say there are no uncommitted changes.
```

Not run by the content team — you will run and verify it in the lab.

Copied unchanged from the docs. Source: [skills](https://code.claude.com/docs/en/skills)

**What each important part does**

- The first `---` is on line 1. Claude Code reads the frontmatter only when the opening `---` is the file's first line. Otherwise it treats the whole file, `---` markers included, as skill content. ([skills](https://code.claude.com/docs/en/skills)) This is a different case from YAML that fails to parse. See mistake 2 in section 8.
- There is no `name` field. The directory name is used, so the command is `/summarize-changes`. ([skills](https://code.claude.com/docs/en/skills))
- The `description` has two sentences. The first says **what** the skill does. The second says **when** to use it. This is the pattern from section 3.6. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))
- Look at the words in the second sentence: "what changed", "commit message", "review their diff". These are words a user would naturally type. They are the triggers.
- It is written in the third person: "Summarizes", not "I summarize".
- `` !`git diff HEAD` `` is dynamic context injection. The command runs before Claude sees the content. Claude receives the output in its place. ([skills](https://code.claude.com/docs/en/skills))
- If that command fails (see section 3.9 for the exit-code rule), the whole invocation is aborted. ([skills](https://code.claude.com/docs/en/skills)) The docs page does not say how `git diff HEAD` behaves in a folder that is not a git repository. Check this in the lab.
- The `## Instructions` section asks for a fixed output shape: two or three bullets, then risks. A fixed shape makes the skill easy to test, because you can see whether the answer followed it.
- The last sentence covers the empty case. Without it, Claude would have to guess what to do with no changes.

### Example B — `fix-issue`, a manual-only skill with an argument (learning prototype)

Save this as `.claude/skills/fix-issue/SKILL.md` inside a project.

```yaml
---
name: fix-issue
description: Fix a GitHub issue
disable-model-invocation: true
---

Fix GitHub issue $ARGUMENTS following our coding standards.
```

Not run by the content team — you will run and verify it in the lab.

Copied unchanged from the docs. Source: [skills](https://code.claude.com/docs/en/skills)

**What each important part does**

- `name: fix-issue` sets the command explicitly.
- `disable-model-invocation: true` means only you can invoke it. Claude cannot, and the description is not in context. ([skills](https://code.claude.com/docs/en/skills))
- That is why the short description is acceptable here. It is not used for triggering.
- `$ARGUMENTS` is replaced by everything you type after the name. `/fix-issue 123` becomes "Fix GitHub issue 123 following our coding standards." ([skills](https://code.claude.com/docs/en/skills))

### Example C — `commit`, a skill that pre-approves tools (learning prototype)

```yaml
---
name: commit
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---

Check the current changes, stage them, and commit them with a short message that says what changed.
```

Not run by the content team — you will run and verify it in the lab.

The frontmatter is copied unchanged from the docs. The docs page shows only the frontmatter. **The one-line body is the content team's addition**, so that the file is complete. Source: [skills](https://code.claude.com/docs/en/skills)

**What each important part does**

- `allowed-tools` pre-approves the listed tools. Claude can use them without asking you first. ([skills](https://code.claude.com/docs/en/skills)) Permissions are taught fully in topic 3.4.
- The grant lasts for the invoking turn only. It clears at your next message. ([skills](https://code.claude.com/docs/en/skills))
- It does **not** restrict other tools. It adds approvals. It is not a fence. ([skills](https://code.claude.com/docs/en/skills))
- `disable-model-invocation: true` keeps a skill with side effects under your control. It runs only when you type `/commit`.

### How to test that a skill triggers

A skill that exists is not a skill that works. Test in four stages, cheapest first.

**Stage 1 — does the file parse?** Run `claude plugin validate ~/.claude/skills` (or `.claude/skills` for a project). It finds `SKILL.md` files whose frontmatter does not parse. It needs Claude Code v2.1.233 or later. ([skills](https://code.claude.com/docs/en/skills)) Check your version with `claude --version`.

**Stage 2 — is the skill listed?** In a session, ask `What skills are available?` and look for your skill. ([skills](https://code.claude.com/docs/en/skills))

**Stage 3 — does the body work?** Invoke it directly with `/summarize-changes`. ([skills](https://code.claude.com/docs/en/skills)) This tests the instructions without testing the trigger.

**Stage 4 — does the description trigger at the right time?** This stage is the content team's method, not a procedure from the docs.

1. Write about five prompts that **should** trigger the skill and five that **should not**.
2. Run each prompt in a fresh session, or run `/clear` between prompts. A skill that was invoked earlier stays in the conversation and biases the next answer.
3. Record each result in a table like this one.

| Prompt | Should trigger? | Did it? |
|---|---|---|
| "What changed in my code?" | Yes | |
| "Write me a commit message." | Yes | |
| "Review my diff." | Yes | |
| "Explain what a context window is." | No | |
| "Rename this variable to `total`." | No | |

4. Also run the same task once with the skill and once without it, and compare. This is the same before and after method you used in 3.3.

**How do you know it triggered?** This lesson's sources do not say what the terminal shows when a skill loads, so write down what you see in the lab. Two signs help. First, the answer follows the body's fixed shape (two or three bullets, then risks). Second, a skill "runs through the existing `Skill` tool rather than adding a new tool entry". ([tools-reference](https://code.claude.com/docs/en/tools-reference)) So an invocation is a call to the `Skill` tool, and the docs' `tool_used: Skill` grader checks for that. Which exact text the terminal prints for that call is not documented here. Look for it in the lab.

The docs also describe heavier tools for this job. They are Emerging.

- `claude plugin eval` with a `tool_used: Skill` grader measures the trigger rate for skills shipped in a plugin. ([skills](https://code.claude.com/docs/en/skills))
- The `skill-creator` plugin (`/plugin install skill-creator@claude-plugins-official`) stores test cases in `evals/evals.json`, runs a subagent per case, writes `grading.json` and `benchmark.json` (with the skill against without it), and tunes descriptions with should-trigger and should-not-trigger prompts. ([skills](https://code.claude.com/docs/en/skills))

### Example D — a multi-file skill (added 2026-11) (learning prototype)

The layout, from the Claude Code docs. ([skills](https://code.claude.com/docs/en/skills))

```text
my-skill/
├── SKILL.md (required - overview and navigation)
├── reference.md (detailed API docs - loaded when needed)
├── examples.md (usage examples - loaded when needed)
└── scripts/
    └── helper.py (utility script - executed, not loaded)
```

The link block at the end of `SKILL.md`:

```markdown
## Additional resources

- For complete API details, see [reference.md](reference.md)
- For usage examples, see [examples.md](examples.md)
```

Not run by the content team — you will run and verify it in the lab.

Copied unchanged from the docs. Source: [skills](https://code.claude.com/docs/en/skills)

**What each important part does**

- `SKILL.md` is the only file that must exist. It stays short and works as a map.
- The two links tell Claude that `reference.md` and `examples.md` exist. Claude reads a linked file only if it needs it. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- Both links go straight from `SKILL.md`. Nothing is nested. That is the one-level-deep rule. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))
- `helper.py` is executed, not loaded. Only its output enters context.

**Measure the three levels.** This is the content team's exercise, not from the docs. Add a 400-line reference file to a skill. Run `/context` before and after invoking the skill. Compare the cost of level 1 with the cost of levels 2 and 3. `/context` shows a Skills row. ([skills](https://code.claude.com/docs/en/skills))

### Example E — a skill in the Messages API (added 2026-11) (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Copied from the docs, with `import anthropic` added. Source: [skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide)

**What each important part does**

- `container.skills` lists the skill. `type: "anthropic"` means a pre-built skill, and `skill_id: "pptx"` picks the PowerPoint skill.
- `version: "latest"` takes the newest version. A date such as `20251013` pins one.
- The `tools` line adds the code execution tool. The skill runs in its container.
- The docs sample uses the model `claude-opus-5-5`. The overview lists `claude-sonnet-5-5` and `claude-haiku-5-5` as supported too.
- You need `ANTHROPIC_API_KEY`. The docs' curl samples also send the header `anthropic-version: 2026-10-21`. The part of the guide that was read showed no beta header, but the rest was not read, so treat that as unconfirmed.
- The package name `anthropic` and its install command are not stated in the pages read. Confirm them in the lab.

### Example F — enable filesystem skills in the Agent SDK (added 2026-11) (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Copied unchanged from the docs. Source: [sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills)

**What each important part does**

- `cwd` must be at or below the directory that holds `.claude/skills/`, in the same repo. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))
- `setting_sources=["user", "project"]` makes the SDK look in `~/.claude/skills/` and in the project.
- `skills="all"` lets Claude invoke every discovered skill.
- `allowed_tools` pre-approves `Read`, `Write` and `Bash`. It does not restrict other tools.
- The loop prints each streamed message. The first one is the `init` message. Read its `skills` array to confirm loading.

**Prove the difference.** This is the content team's exercise. Run the example from a temporary project with `setting_sources=[]`, then with `["user", "project"]`. Read the `init` message each time. The package name `claude_agent_sdk` is as shown on the SDK page. The install command is not shown there.

### Troubleshooting a skill that does not trigger (added 2026-11)

Work through these checks in order. They come from the Claude Code docs. ([skills](https://code.claude.com/docs/en/skills))

| # | Check | If it fails |
|---|---|---|
| 1 | The description has keywords users would naturally say. | Rewrite it. Say what it does and when to use it, in the third person. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)) |
| 2 | The skill appears when you ask `What skills are available?`. | Check the path. Run `/reload-skills`. |
| 3 | Rephrase your request closer to the description. | If it now triggers, the description is too far from user wording. |
| 4 | Invoke it directly with `/skill-name`. | If this works but the other checks fail, the problem is the description. |
| 5 | `/skill-name` is not recognized. | The name may have been refused. Look for zero-width or control characters, `<`, `>`, double spaces, or a leading or trailing space. |
| 6 | If `paths` is set, the files are inside the directory the patterns are relative to. | Fix the pattern or the location. |

Three more causes.

- **Malformed YAML.** The skill loads with empty metadata. `/skill-name` works, but description matching does not. Run with `--debug`. ([skills](https://code.claude.com/docs/en/skills))
- **Listing overflow.** With many skills, descriptions are dropped, least-invoked first. That removes the keywords Claude needs. Names are always listed. Check `/doctor`, `/context` and `--debug`. Fixes: set `skillListingBudgetFraction` (for example `0.02`), set `SLASH_COMMAND_TOOL_CHAR_BUDGET`, set `skillOverrides` to `"name-only"` for some skills, or trim text. The per-entry cap is 1,536 characters, configurable with `skillListingMaxDescChars`. ([skills](https://code.claude.com/docs/en/skills))
- **Claude stops following a skill.** A rule that must hold goes in a hook. Judgment guidance should cover the whole task ("Run the tests after every edit"). After compaction, invoke the skill again and keep key instructions at the top. ([skills](https://code.claude.com/docs/en/skills))

**Inconsistent point of view in the description** "can cause discovery problems", says the platform guide. Keep it in the third person. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

For the SDK, two more checks. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

- **Skill not being used:** confirm the name is in the `skills` list, and make the description specific with keywords.
- **Skills not found:** confirm `setting_sources` includes `user` and `project`. Confirm `cwd` is at or below the directory holding `.claude/skills/`, in the same repo. Run `ls .claude/skills/*/SKILL.md` and `ls ~/.claude/skills/*/SKILL.md`.

**Break it on purpose.** This is the content team's exercise. Make a copy of a working skill. Misspell `description`. Then put a blank line before `---`. Then give it a 2,000-character description. Diagnose each with the checklist and `--debug`. Which of the three still lets `/skill-name` work?

---

## 6. Real-world use

**Shared through the repository**

A team skill lives in `.claude/skills/<name>/SKILL.md` and is committed, so everyone who uses the repository gets it. ([skills](https://code.claude.com/docs/en/skills)) Personal habits stay in `~/.claude/skills/`.

**Supporting files**

A production skill is often more than one file. The directory can hold `SKILL.md` plus optional files such as `reference.md`, `examples.md` and `scripts/helper.py`. Scripts are executed, not loaded into context. Keep `SKILL.md` under 500 lines, reference the supporting files from it, and keep those references one level deep. ([skills](https://code.claude.com/docs/en/skills), [best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

```text
.claude/skills/review-change/
  SKILL.md          <- required; short; points to the files below
  reference.md      <- detail, read only when needed
  examples.md
  scripts/helper.py <- executed, not loaded
```

The directory name `review-change` is an illustration. The file names are the ones the docs give.

**Evaluation before documentation**

The authoring guide says to build evaluations before writing extensive docs. Find where Claude fails without a skill, write three scenarios, measure the baseline, write minimal instructions, then iterate. Its checklist asks for at least three evaluations, and for testing with Haiku, Sonnet and Opus. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

**Side effects are manual**

Skills that change things, such as `commit` and `fix-issue` above, set `disable-model-invocation: true` in the docs' own examples. ([skills](https://code.claude.com/docs/en/skills)) The person decides when they run.

**Cost and context**

- Every description costs context on every turn. The listing has a budget of 1% of the context window, and descriptions are dropped when it overflows. ([skills](https://code.claude.com/docs/en/skills))
- An organisation can adjust what is listed with the `skillOverrides` setting. Its values are `"on"` (name and description listed), `"name-only"`, `"user-invocable-only"` (hidden from Claude, still in the `/` menu) and `"off"` (hidden from both). ([skills](https://code.claude.com/docs/en/skills))

**Security**

The docs say an administrator can disable shell execution in skills with `"disableSkillShellExecution": true`. ([skills](https://code.claude.com/docs/en/skills)) The rest of this list is the content team's own advice, not a statement from the docs.

- Do not put secrets in a skill. Project skills get committed.
- An injected command runs automatically when the skill is invoked. Read any shared skill before you use it.

**Observability**

`claude --debug` shows frontmatter parse errors and the warning about dropped descriptions. `/doctor` and `/context` show the listing cost. ([skills](https://code.claude.com/docs/en/skills))

**Multi-file skills in practice (added 2026-11)**

Use the patterns from section 3.11. A large domain skill keeps `SKILL.md` as an index and puts each area in its own file, so a request about one area reads one file. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)) Prefer scripts for utility work, so only their output costs context. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

**Skills in the API and the Agent SDK (added 2026-11)**

- API skills are workspace-wide. Custom uploads do not sync with claude.ai or Claude Code. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- Versions are full snapshots. Content team advice, not from the docs: keep the upload source in version control, and do not port a Claude Code skill that calls `curl` or `pip install` to the API without checking, because the API sandbox has no network.
- In the Agent SDK, a production agent can limit what Claude may invoke with a name list in `skills`. An unlisted skill that Claude tries to invoke returns `Skill <name> is not in this session's skills allowlist`. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))
- Bad list entries are rejected before the session starts, with an `Error` in TypeScript or a `ValueError` in Python. Example for `skills: ["docs:*"]` in TypeScript (double quotes): `Invalid skill name "docs:*": wildcard-suffix names are not allowed; list each skill by its exact name.` Example for `skills=["docs:*"]` in Python (single quotes): `ValueError: Invalid skill name 'docs:*': wildcard-suffix names are not allowed; list each skill by its exact name.` The checks were added in TypeScript SDK 0.3.221 and Python SDK 0.2.129. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))
- Security: use skills only from trusted sources. Audit all bundled files, such as scripts and images. Be wary of skills that fetch external URLs. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- API calls bill as normal API usage. This is an inference. Skills are not eligible for zero data retention or HIPAA, per the overview page.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A skill is guidance, not enforcement.** A rule that must hold every time belongs in a hook. ([skills](https://code.claude.com/docs/en/skills))
- **Triggering is a model decision.** Claude decides from the description. That is why you test with several prompts, not one. (The decision is stated in the docs; the testing advice is the content team's.)
- **The file is read once.** After invocation, Claude Code does not re-read `SKILL.md` on later turns. An edit you make mid-conversation does not change content that is already in the conversation. ([skills](https://code.claude.com/docs/en/skills))
- **Long skills can be cut.** After auto-compaction only the first 5,000 tokens of each skill are kept, inside a shared 25,000-token budget. ([skills](https://code.claude.com/docs/en/skills))
- **Many skills crowd each other out.** Descriptions are dropped, least-invoked first, when the listing budget is full. ([skills](https://code.claude.com/docs/en/skills))
- **`allowed-tools` does not restrict.** It only pre-approves. ([skills](https://code.claude.com/docs/en/skills))

**Alternatives**

| Alternative | Use it when | Trade-off |
|---|---|---|
| CLAUDE.md (topic 3.3) | The information is needed in every session. | It costs context every session; a skill's body does not. ([skills](https://code.claude.com/docs/en/skills)) |
| A hook (topic 4.4) | The rule must hold every time. | It runs on its event whether or not Claude follows instructions. ([skills](https://code.claude.com/docs/en/skills)) |
| A file in `.claude/commands/` (topic 4.2) | You already have such files. | They still work. A skill with the same name takes precedence. ([skills](https://code.claude.com/docs/en/skills)) |
| `context: fork` on a skill (subagents, topic 4.3) | The skill is a complete task that can run on its own. | It runs in a forked subagent with no conversation history, and the body becomes the task prompt. Guideline-only content produces no useful output. ([skills](https://code.claude.com/docs/en/skills)) |

A **subagent** is a separate Claude instance with its own context. Topic 4.3 teaches it.

**When not to use a skill**

- When the content is a fact needed all the time. Put it in CLAUDE.md.
- When the rule can have no exceptions. Use a hook.
- When you cannot state the trigger in one sentence. The skill is probably two skills. Split it. (Content team's advice.)
- When the instruction is a one-off. A skill pays back only when the procedure repeats. (Content team's advice, following the docs' "you keep pasting the same instructions" signal.)

**Added 2026-11 — limits of multi-file, API and SDK skills**

- **"No practical limit" is not "no cost".** Bundled files are free until read, but a loaded `SKILL.md` competes with the conversation. Keep it under 500 lines. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview), [best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))
- **Nested references can be read partly.** Claude may preview a file with `head -100`. Keep references one level deep. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))
- **API limits.** Up to 20 skills per request, uploads under 30 MB, no network, no runtime package install. ([skills-guide](https://platform.claude.com/docs/en/build-with-claude/skills-guide), [overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- **Skills do not sync across surfaces.** Upload separately to claude.ai, the API and Claude Code. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- **No ZDR.** Skills are not covered by zero data retention. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))
- **No programmatic registration in the SDK.** Skills must be files on disk. Discovery depends on `setting_sources` and `cwd`. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))
- **Pre-built `pptx`, `xlsx`, `docx` and `pdf` skills** work on the API with code execution, not in Claude Code. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

**When not to use the API route:** when the skill needs network access or run-time installs. Use Claude Code or the Agent SDK instead. This follows from the sandbox rule above.

---

## 8. Common mistakes

**1. A vague description**

- *How to spot it:* the skill is listed but never triggers. The description reads like "Helps with documents" or "Processes data".
- *How to fix it:* say what it does and when to use it, with the words users naturally say, in the third person. Then rephrase your request closer to the description to confirm the match. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices), [skills](https://code.claude.com/docs/en/skills))

**2. Frontmatter that does not start on line 1, or does not parse**

These are two separate cases. ([skills](https://code.claude.com/docs/en/skills))

- *Case (a), opening `---` is not on line 1.* Claude Code does not read the frontmatter. It treats the whole file, `---` markers included, as skill content. What you will see: the `---` lines and the `key: value` text appear as part of the skill body, and none of your fields (such as `name` or `description`) take effect.
- *Case (b), the YAML between the markers is malformed.* The skill still loads, with no fields set. `/skill-name` works, but Claude cannot match on the description. What you will see: `claude --debug` shows the parse error. The `description` default is the first non-empty line of the content, so it probably falls back to `---`, and the frontmatter text probably lands in the body. That last part is an inference from the two documented rules. Confirm it in the lab.
- *How to fix it:* for (a), put `---` on the first line (no blank line or text before it). For (b), fix the YAML. Run `claude --debug` to see the parse error, or `claude plugin validate ~/.claude/skills`.

**3. A misspelled field name**

- *How to spot it:* a setting has no effect, and there is no error. Unrecognized or misspelled fields are silently ignored. For example, `disable_model_invocation` with underscores is not the field `disable-model-invocation`.
- *How to fix it:* field names must match exactly. Compare each one, character by character, with the list in the docs. ([skills](https://code.claude.com/docs/en/skills))

**4. Expecting Claude to trigger a skill that has `disable-model-invocation: true`**

- *How to spot it:* the skill runs with `/name` but never by itself.
- *How to fix it:* that field removes the description from context. Remove the field if Claude should be able to invoke the skill. ([skills](https://code.claude.com/docs/en/skills))

**5. The skill triggers too often**

- *How to spot it:* it loads for requests that have nothing to do with it. Your should-not-trigger prompts fail.
- *How to fix it:* make the description more specific, or add `disable-model-invocation: true`. ([skills](https://code.claude.com/docs/en/skills))

**6. The new skill does not appear**

- *How to spot it:* it is missing when you ask `What skills are available?`.
- *How to fix it:* check the path is `<location>/<name>/SKILL.md`, then run `/reload-skills`. ([skills](https://code.claude.com/docs/en/skills))

**7. `/skill-name` is not recognized**

- *How to spot it:* typing the command does nothing, although the file exists.
- *How to fix it:* the name may have been refused. Look for hidden or control characters, `<`, `>`, double spaces, or a leading or trailing space in the name. ([skills](https://code.claude.com/docs/en/skills))

**8. Using `<` and `>` in the description**

- *How to spot it:* the description displays `&lt;` and `&gt;`.
- *How to fix it:* use square brackets, or the `argument-hint` field. ([skills](https://code.claude.com/docs/en/skills))

**9. An injected command that can fail**

- *How to spot it:* the skill aborts before Claude answers.
- *How to fix it:* a failing exit aborts the whole invocation. Any non-zero exit fails, except exit 1 from search and comparison commands (exit 2 or higher still fails). Append `|| true` to any other command you expect to exit non-zero. ([skills](https://code.claude.com/docs/en/skills))

**10. Key instructions at the bottom of a long body**

- *How to spot it:* Claude stops following the skill late in a long session.
- *How to fix it:* put the key instructions near the top. Only the first 5,000 tokens survive auto-compaction. Keep `SKILL.md` under 500 lines and move detail into supporting files. ([skills](https://code.claude.com/docs/en/skills))

**11. Using a skill for a rule that must never be skipped**

- *How to spot it:* the rule is followed most of the time, not every time.
- *How to fix it:* move it to a hook. For guidance that stays in the skill, phrase it to cover the whole task, such as "Run the tests after every edit". ([skills](https://code.claude.com/docs/en/skills))

**12. Testing every prompt in one session**

- *How to spot it:* every prompt after the first seems to "trigger", including the ones that should not.
- *How to fix it:* the invoked content stays in the conversation. ([skills](https://code.claude.com/docs/en/skills)) Use a fresh session or `/clear` between prompts. (The fix is the content team's advice.)

**13. A `paths` field that points at the wrong place**

- *How to spot it:* the skill has a `paths` field and never triggers.
- *How to fix it:* the files must be inside the directory that the patterns are relative to. ([skills](https://code.claude.com/docs/en/skills)) This lesson's sources have no more detail on `paths` than this. Read the docs page before you use it.

**14. Nested references (added 2026-11)**

- *How to spot it:* `SKILL.md` links to a file that links to another file, and Claude gives incomplete answers.
- *How to fix it:* link every file directly from `SKILL.md`. Claude may preview nested files with `head -100`. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

**15. A long reference file with no table of contents (added 2026-11)**

- *How to spot it:* Claude reads part of a file and misses sections.
- *How to fix it:* start any reference file over 100 lines with a table of contents. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

**16. Unclear script intent (added 2026-11)**

- *How to spot it:* Claude reads a script when you wanted it run, or the reverse.
- *How to fix it:* write "Run `analyze_form.py` to extract fields" to execute. Write "See `analyze_form.py` for the algorithm" to read. ([best-practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices))

**17. Skills listed but missing from the SDK (added 2026-11)**

- *How to spot it:* the `init` message does not list the skill, or the SDK says `Skill <name> is not in this session's skills allowlist`.
- *How to fix it:* add the name to `skills`, make sure `setting_sources` includes `user` and `project`, and check `cwd`. Do not use wildcards in the list. If you pass an explicit `tools` list, include `"Skill"`. ([sdk-skills](https://code.claude.com/docs/en/agent-sdk/skills))

**18. Porting a skill that needs the network to the API (added 2026-11)**

- *How to spot it:* the skill works in Claude Code but fails in the API.
- *How to fix it:* the API container has no network access and no run-time package install. Remove those steps or keep the skill in Claude Code. ([overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview))

**19. Dropped descriptions in a crowded listing (added 2026-11)**

- *How to spot it:* a skill that once triggered stops, and `/doctor` or `claude --debug` warns about the listing.
- *How to fix it:* raise `skillListingBudgetFraction`, set `skillOverrides` to `"name-only"` for low-value skills, or shorten descriptions. ([skills](https://code.claude.com/docs/en/skills))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A user types "what changed in my code?" and the `summarize-changes` skill runs. Describe everything that happens, in order, from session start to the answer. Say what Claude can see of the skill before it is invoked, what it sees after, and at which moment `git diff HEAD` runs.
2. You have a procedure for writing release notes. Explain how you would decide between putting it in CLAUDE.md, in a skill, or in a hook. Then explain what `disable-model-invocation: true` changes, and name one skill where you would set it and one where you would not.
3. Your new skill is listed, and `/my-skill` works, but Claude never triggers it by itself. Give three possible causes and the check for each. Then describe the test you would run to show that the fixed description triggers at the right time and not at the wrong time, and say why you would not run all the prompts in one session.

**Added 2026-11**

4. Explain the three levels of progressive disclosure. For each, say what loads, when, and roughly what it costs. Then say what happens to a script versus a reference file at level 3, and why a skill with a 400-line reference file can still be cheap.
5. You want a skill to run in the Claude API and in an Agent SDK program. For each route, say where the skill lives, what you must configure so that Claude can use it, and one thing that differs from Claude Code. Say how you would confirm in the SDK that the skill was loaded.
6. A skill with twelve descriptions in a crowded listing no longer triggers. List the checks you would run in order, name two settings that can fix it, and say how you would tell malformed YAML from a dropped description.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Extend Claude with skills (Claude Code docs) — https://code.claude.com/docs/en/skills
- Skill authoring best practices — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- skill-creator plugin (optional; README says it creates and improves skills and runs evals and benchmarks; the file names and description tuning come from the skills docs page) — https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator
- Added 2026-11: Agent Skills overview — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Added 2026-11: Using Agent Skills with the API — https://platform.claude.com/docs/en/build-with-claude/skills-guide
- Added 2026-11: Agent SDK, extend agents with skills — https://code.claude.com/docs/en/agent-sdk/skills
- Tools reference ("Output limits" and intro) — https://code.claude.com/docs/en/tools-reference
- Added 2026-11: the authoring best-practices page above (multi-file sections) and the Troubleshooting section of the Claude Code skills page above.

**Not verified in this lesson's sources — check in the lab before relying on it**

- Added 2026-11: whether the Skills API needs a beta header (the last 45,550 characters of the guide were not read); the `anthropic` and Agent SDK package names, install commands and current versions; the Skills API response shapes, list and delete endpoints; and the pages `https://code.claude.com/docs/en/debug-your-config.md`, `/skill-doctor` and the agentskills.io evaluation page, which were not opened. None of the new code has been run.

- No example in this lesson has been run.
- The current Claude Code version is not confirmed. Run `claude --version`. `claude plugin validate` needs v2.1.233 or later.
- What the terminal shows when a skill is invoked. The sources do not say, so section 5 gives only indirect signs.
- How `git diff HEAD` behaves outside a git repository, and git itself, which is taught in 13.1.
- The tail of the skills docs page (troubleshooting, listing budget, skill-creator) was re-read later and those facts were confirmed. The `/skills` menu and `/skill-doctor` were not read beyond mentions.
- The exit codes of `cat` and `git diff HEAD` (outside a repository) are general shell knowledge, not from the docs. The carve-out list itself is documented on the tools-reference page.
- A name length limit for Claude Code skills. The 64-character limit comes from the platform authoring guide, not the Claude Code page.
- The `paths` field beyond its one-line definition, and the `claude plugin eval` page.
- The body of Example C is the content team's addition. The docs show only its frontmatter.
