# START HERE

Written 2026-11-26. This is the handover guide. Read it first, whether you study alone or reopen this folder later from a different Claude account.

---

> **New here?** Read [WHO_IS_THIS_FOR.md](WHO_IS_THIS_FOR.md) first to check the starting point, and [HOW_THIS_WAS_BUILT.md](HOW_THIS_WAS_BUILT.md) to see how the course was made and how far to trust it.

## 1. What this folder is

This folder is a full self-study course for becoming an AI Agent Engineer. It has 87 topics in 16 modules, 13 module labs and 3 projects (9 milestones). The course was written from scratch, so nothing is skipped because of your background. `MASTER.md` says what you learn. `CLAUDE.md` says how a Claude mentor should work with you. `ROADMAP.md` gives the order and the estimated hours (about 635 hours in total).

All content was written by a team of AI agents (Claude Code subagents) and checked by an AI reviewer. Nobody has studied it yet. A small model ran the offline code samples once (see `curriculum/CODE_CHECK.md`); code that needs a live Claude API, Docker or a cloud account was only syntax-checked. You are the first person to use it, so you will also find its mistakes. Every topic has the files you need to check your own work, because no one will review your exercises for you.

---

## 2. Your first hour

Goal: start topic 1.1 (Python working environment). It costs nothing and needs no API key.

1. **Read the state of things (10 min).** Open `LEARNING_PROGRESS.md`. Read "Where we are" and the 1.1 row. Then skim `ROADMAP.md`: "How to read this", "Build order" and "Open points for your decision". The roadmap is marked APPROVED, but it says you should confirm it. The open points (pace, entry level, project order, money) are still yours to decide.
2. **Check the review record (5 min).** Open `lessons/01-foundations/1.1-python-environment/review.md`. The status block at the top is the current one; older reviews sit under "History". `LEARNING_PROGRESS.md` shows the same status for 1.1, which has a few minor items open.
3. **Check Python (2 min).** In a terminal, run `python3 --version`. You need 3.11 or newer. If it is older, install a newer Python first.
4. **Make a place for your code (2 min).** Keep your code apart from the course files. Use `exercises/1.1-python-environment/` in this folder. (The 1.1 lab says a `work/first-project` folder inside the topic folder is also fine. Either works. Pick one and keep to it.)
5. **Read the lesson (30–40 min).** Open `lessons/01-foundations/1.1-python-environment/lesson.md`. Read sections 1 to 8. Leave section 9 ("Explain it back") for later.
6. **Start the lab.** Open `lab.md` in the same folder. Do Step 0 and keep going. The whole lab takes about 60 to 75 minutes, so you will finish it in your next sitting.

---

## 3. How to study one topic

Each topic folder (`lessons/<module>/<topic>/`) has 10 core files, plus a cheat sheet and (in most folders) a code-check record. Use the core files in this order:

| Order | File | What you do |
|---|---|---|
| 1 | `lesson.md` | Read it. It has 10 sections: why it matters, prerequisites, concept, architecture, small example, real-world use, limits, common mistakes, explain it back, sources. |
| 2 | `lab.md` | Guided lab. Type and run each step. Compare with "You should see". |
| 3 | `exercise.md` | Solo exercise. Build it from a blank file. Do not copy the lab. |
| 4 | `debug.md` | Code with planted faults, usually 3. Some have more (for example 15.3 has four scripts with one fault each, and 9.5 adds a bonus fault). It gives symptoms only. Find and fix them all. |
| 5 | `solution.md` | Reference answers for the exercise and the debug task. See the rule below. |
| 6 | `rubric.md` | Grade your own exercise: must-have items, quality items, and gaps under architecture, code, security and performance. |
| 7 | `quiz.md` | Usually 10 questions; extended topics have more (about 13). Answer them all, then check the answers at the end. |
| 8 | `interview.md` | Usually 5 interview questions; extended topics have 6 or 7. Answer out loud or in writing, then compare with the "strong answer" notes. |

Four more files are reference, not steps:

- `resources.md` — the verified facts and links the lesson was built from. Go here when a step fails or you want the official docs. Its "Could not verify" section lists what the team could not confirm.
- `cheatsheet.md` — a one-page quick reference for revision and interviews. Written after the lesson; read the lesson first.
- `code-check.md` — what happened when a small model ran this topic's offline code (passes, failures, what was only syntax-checked). Missing in 6 folders.
- `review.md` — the AI reviewer's record. Read it **before** you study the topic (see below).

**When to read `solution.md`.** Only after one of these: your exercise passes the checks in `exercise.md`, or you have been stuck on one point for 30 minutes. For the debug task: after you have fixed all the faults, or spent 30 minutes on one. Your answer can differ from the solution and still be right. What matters is that it passes the checks and you can give a reason for each decision.

**How to read `review.md`.**

- The status block at the **top** is the current one. Older reviews are kept under the "History" heading at the bottom.
- The current status for each topic is also in the "Content review" column of `LEARNING_PROGRESS.md`.
- "PASS with minor items" means small issues are listed. "USABLE (items open, no blockers)" means real issues are listed but none stops you. About a third of the topics are USABLE. Read their open items first.
- Each open item names a file and a location, what is wrong, and the fix. Before you study, note each item that touches a file you will use. When you reach that spot, apply the fix in your head, or check the source in `resources.md`.
- Severity: **Blocker** (would mislead you; `LEARNING_PROGRESS.md` says if any are still open), **Should fix**, **Minor**.

**The completion rule.** A topic is complete only when you have both:

- (a) **explained it correctly.** Write your answers to the three prompts in lesson section 9 without looking. Then check them against the lesson. Score the quiz. If you get a quiz question wrong, re-read that part and explain it again.
- (b) **passed its exercise.** Your exercise passes the checks in `exercise.md`, and every must-have item in `rubric.md` is met.

Reading or watching never counts. If you skip a topic, record it as a gap (section 6).

---

## 4. Folder map

| Path | What it holds |
|---|---|
| `START_HERE.md` | This guide. |
| `WHO_IS_THIS_FOR.md` | Who the course is for, the starting point it assumes, cost and time. |
| `HOW_THIS_WAS_BUILT.md` | How the course was built: the thinking, the stages, what went wrong and what it taught. |
| `backup/` | The sessions that built the course (compressed), the workflow scripts as they were run, and copies of the agent and skill sources. See `backup/README.md`. |
| `MASTER.md` | What you learn: goals, competencies, the three projects, career aims. |
| `CLAUDE.md` | How a Claude mentor must work with you (teaching style, progress rules, sessions). Claude Code reads it automatically. |
| `ROADMAP.md` | Every module and topic in order, with outcomes, prerequisites, estimated hours, calendar views and open points. |
| `LEARNING_PROGRESS.md` | Your progress tracker: one row per topic, lab and project. |
| `DECISIONS.md` | Decisions made so far and why. |
| `INTERVIEW_NOTES.md` | Empty table for your interview answers and what to improve. |
| `USE_CASE_CATALOGUE.md` | A draft catalogue of 21 enterprise agent use cases (written 2026-11-26), with a glossary of terms and a full table. `MASTER.md` asks for at least 15. Nothing in it has been built or measured. |
| `TEAM_BLUEPRINT.md` | The first design of the agent team (v1). It is older than the real team. The real agent files are in `.claude/agents/`; where they differ, the agent files win. |
| `curriculum/TOPICS.md` | The build list: one row per topic in build order, with folders, outcomes, prerequisites, plus notes for the content team. |
| `curriculum/JD.md` | The target job description, with line IDs (R1–R10, P1–P7). |
| `curriculum/COMPETENCY_MAP.md` | Your starting skills mapped to the JD. A reference for where to slow down. |
| `curriculum/GAP_ANALYSIS.md` | The plan compared with free courses; it led to 8 new topics and 17 extensions. |
| `curriculum/landscape/` | Five files listing about 82 external courses and resources. |
| `lessons/` | All content. 16 module folders. Each teaching module has topic folders and a `module-lab/` folder. Modules 07, 12 and 14 are the projects. |
| `exercises/` | Empty. For your own topic code. |
| `projects/` | Empty. Can hold your project code. Project 3's README suggests `projects/enterprise-knowledge-agent/`. Project 1's README suggests a folder outside the course, such as `~/agentic-qa-platform/`. Project 2's README only says outside `lessons/`. Either place works. |
| `career/` | Empty. The Career Writer puts drafts here later. |
| `.claude/agents/` | The six agent definitions (hidden folder). |
| `.claude/skills/team/` | The `/team` skill (the Team Lead). |
| `curriculum/DEPTH_AUDIT.md` | The depth and breadth audit of all 87 topics, with the gap list the deepening pass worked from. |
| `curriculum/CODE_CHECK.md` | The result of running the lesson code offline with a small model. |
| `app/` | The study app: a static website that reads this folder. `app/README.md` has the run steps (`npm install`, `npm run build`, `npm run serve`); `app/PRODUCT_SPEC.md` is the original spec. Progress is saved in your browser. |
| `.claude/workflows/` | Six batch scripts: build, extend, deepen, close review items, audit, run lesson code (section 7). |

---

## 5. Module labs and project briefs

**Order.** Follow the row order in `LEARNING_PROGRESS.md` (it is build order). Note one jump: after module 6 and before Project 1, do topics 9.1, 9.2, 8.1 and 10.1. Their module's other topics stay in place. The row order also moves some topics inside their module: 5.8 before 5.6 and 5.7, 6.7 before 6.6, 10.8 before 10.4, and 13.10 before 13.5. Just follow the rows.

**Module labs.** Each teaching module has `lessons/<module>/module-lab/`. Do the lab after the last topic of that module. Modules 07, 12 and 14 have no lab, because they are projects. Files:

- `README.md` — goal, which topics it combines, setup, environment variables.
- `lab.md` — milestones you build yourself.
- `starter.md` — synthetic data, mocks, and fallback starters if your earlier work is missing or broken.
- `solution.md` — reference design and key code. Read it after you try.
- `rubric.md` — how to grade yourself.
- `review.md` — the reviewer's record. All labs are "PASS with minor items".

Example: Lab 1 (`lessons/01-foundations/module-lab/`) is a command-line program that sorts support tickets with a model. It runs on a mock server with a fake key. Only its real-route milestones need a real API key.

Labs build on each other. Labs 9, 10, 11 and 13 reuse the Lab 6 agent. Lab 13 also reuses the Lab 5 server. Do Lab 5 and Lab 6 first if you can. If you skip one, the later lab's `starter.md` has a fallback starter.

**Projects.** Three projects, each in its own module folder:

| Project | Folder | When |
|---|---|---|
| 1. Agentic QA Engineering Platform | `lessons/07-project-1-agentic-qa-platform/` | After module 6 and the four early topics |
| 3. Enterprise Knowledge Agent | `lessons/12-project-3-enterprise-knowledge-agent/` | After modules 8 to 11 |
| 2. Autonomous Developer Assistant | `lessons/14-project-2-developer-assistant/` | After module 13 |

Project 3 comes before Project 2 on purpose (Project 2 needs CI/CD). Each project folder has a `README.md` (it covers the problem, scope, prerequisites, cost, time and how to work, but the section names differ between projects), a `design-review.md` (questions a senior engineer would ask; answer them in writing after the design milestone and again at the end), a `review.md` (the reviewer's record), and three milestone folders (design, build, prove and document), each with `brief.md` and `rubric.md`. A project is not a lesson: there is no full solution. Do the milestones in order. Do not start the build until the design rubric is clean.

---

## 6. Tracking your progress

You update these files yourself. Do it at the end of every study session.

| File | What to update |
|---|---|
| `LEARNING_PROGRESS.md` | In the topic row: "Lesson approved" (yes once you have read it and found it usable), "Exercise passed" (yes only when the completion rule is met), "Status" (not started / in progress / complete / skipped), "Date". Update the "Passed" and "Date" columns for labs and projects the same way. Change "Updated:" at the top and the "Where we are" lines. |
| `LEARNING_PROGRESS.md` sections | "Pending exercises": anything started but not passed. "Knowledge gaps and revision items": weak areas, skipped topics, and quiz questions you got wrong. Bring these back later. "Known content items to watch": mistakes you find in the content. |
| `INTERVIEW_NOTES.md` | One row per interview question you practise: date, topic, question, Weak / OK / Strong, what to improve. |
| `DECISIONS.md` | One row per real decision: date, what, why, what you rejected. For example, your answers to the roadmap's open points. |
| `USE_CASE_CATALOGUE.md` | It is already a draft with 21 rows. Review it: mark the rows you keep, change or drop. Correct rows as you learn the matching topics, and add new use cases you meet. |

Be honest. Never mark a topic complete because you read it. Never write a result you did not measure. If something did not run, write "not run".

---

## 7. Using the agent team later

You can study with no agents at all. The team is for fixing, rebuilding or extending content, and for career drafts.

**The agents** (in `.claude/agents/`):

| Agent | What it does | Model |
|---|---|---|
| `curriculum-architect` | Plans what to learn and in what order. Writes the competency map, roadmap and `TOPICS.md`. If `ROADMAP.md` is APPROVED, it writes `ROADMAP.proposed.md` instead of overwriting. | opus |
| `resource-researcher` | Finds and verifies sources for one topic. Writes `resources.md`. The only agent that runs web searches. (`content-reviewer` can also open web pages to check links.) | sonnet |
| `lesson-builder` | Writes `lesson.md` from `resources.md` only. | sonnet |
| `practice-builder` | Writes lab, exercise, debug, solution, rubric, quiz and interview files. | sonnet |
| `content-reviewer` | Checks a topic folder and returns PASS or a fix list. It has no write tool. | opus |
| `career-writer` | Drafts posts, READMEs, resume bullets and interview answers in `career/<module folder>/`, only for modules marked complete in `LEARNING_PROGRESS.md`. Drafts only; never publishes. It has not been run yet. | sonnet |

**The `/team` command.** Start Claude Code in this folder and type one of:

- `/team plan` — runs the Curriculum Architect. It brings you a proposed roadmap to approve.
- `/team topic 2.4` — builds one topic: research, lesson, practice, review. If the review says FIX, the builders fix and it reviews once more. After 2 failed reviews it stops and records the open items. So there is at most 1 fix round.
- `/team status` — summarises content status.

Caveats in the `/team` skill as written:

- Both `topic` and `status` use `curriculum/CONTENT_STATUS.md`, which does not exist. `status` reads it, and `topic` tries to update a row in it. Ask the Team Lead to use the "Content review" column of `LEARNING_PROGRESS.md` instead.
- It does not write or append to the topic's `review.md`. Ask for this, or record the verdict yourself.
- On FIX, it sends items only to `lesson-builder` and `practice-builder`. Fix items for `resources.md` are not sent to `resource-researcher`. Ask for this if the review lists any.

`/team` does not route to the Career Writer. To use it, ask Claude directly, for example: "Use the career-writer subagent for module 01-foundations." Do this only after the module is marked complete.

The Team Lead must stop and ask you before: accepting a roadmap change, overwriting a PASS topic or deleting a file, anything that leaves the folder (publish, post, send, push), and anything that costs money.

**The workflow scripts** (in `.claude/workflows/`). They run many agents in parallel. They are run through Claude Code's workflow feature: ask Claude to run the workflow by name with the args shown. How you launch one may differ by Claude Code version and account. Check the current Claude Code docs if the name is not recognised.

1. `build-learning-topics.js` — builds topics from scratch. For each topic: research, lesson, practice, review with up to 2 fix rounds, then it writes `review.md`.
   - Args: `{"ids": ["2.2", "2.4"]}` builds only those topics.
   - Args: `{"ids": [], "skip": ["2.2"]}` builds **every** topic row except the skipped ones. (A comment in the script says "there should be 79"; there are now 87.)
   - Warning: it rewrites the topic's files and overwrites `review.md`. Back up the topic folder first.
2. `extend-topics.js` — adds new material to topics that already exist. It keeps existing content, marks new headings "(added 2026-11)", and appends a review to `review.md`.
   - Args: `{"items": [{"id": "5.6", "add": "what to add, in one or two sentences", "rebuildResources": true}]}`
   - `rebuildResources: true` re-verifies the whole `resources.md` (use when a spec changed). Leave it out or set `false` to only add facts.
   - The prompt points agents to `curriculum/GAP_ANALYSIS.md` for evidence. If your addition is not from that file, say so in the `add` text.
3. `deepen-topics.js` — closes the gaps listed for a topic in `curriculum/DEPTH_AUDIT.md`: research, lesson, practice, an offline code run, review with up to 2 fix rounds, then a new status block at the top of `review.md`. Args: `{"ids": ["1.2"], "venv": "path/to/venv"}`.
4. `close-open-blockers.js` — works through the open items in a topic's `review.md` and re-checks them. Args: `{"folders": ["01-foundations/1.5-calling-http-apis"], "round": 1}`.
5. `audit-and-cheatsheets.js` — audits depth and breadth by module and writes the cheat sheets. It was a one-off; re-run only if you add topics.
6. `run-lesson-code.js` — runs the offline code samples of each topic with a small model and writes `code-check.md`. Args: `{"venv": "path/to/venv"}`.

**Paths.** The scripts use the folder Claude Code was opened in (`ROOT = '.'`). If agents cannot find files, pass the absolute path of this folder as `args.root`. Scripts that run code (`deepen-topics`, `run-lesson-code`) also take `args.venv`, the folder of a Python virtual environment you built (see section 10). The `/team` skill and the agents use relative paths.

**Copy the whole folder, including `.claude`.** The agents, the `/team` skill and the workflow scripts all live in the hidden `.claude` folder. If it is missing, none of them work. On macOS, Finder hides it; press Cmd+Shift+. to show hidden files, or copy from the terminal:

```bash
cp -R /path/to/Agentic_AI_engg /new/path/
ls -a /new/path/Agentic_AI_engg/.claude   # should list agents, skills, workflows
```

Then open Claude Code in the new folder and run `/agents` to confirm the six agents are listed.

---

## 8. What was never verified

- **Code was only partly run.** The content team did not run it. Afterwards a small model ran about 1,000 offline samples (`curriculum/CODE_CHECK.md`); code needing a live Claude API, Docker or a cloud account, and samples whose packages were not installed, were not run. Labs and solutions still say "not run by the content team" at the top. If a step fails, check the official docs listed in that topic's `resources.md`.
- **Model IDs, prices and package versions were checked on 2026-11-25 and 2026-11-26.** Examples used in the content: `claude-sonnet-5-5`, `claude-haiku-5-5`, and prices per million tokens. These change. Check the official model and pricing pages before you rely on them.
- **Some documentation pages were read only in part.** Long pages can be cut off. Each `resources.md` lists what could not be confirmed in its "Could not verify" section. Read it.
- **All reviews were done by AI, not a person.** A PASS means an AI reviewer checked the content against its sources. It does not mean an expert approved it. You are the first human reviewer.
- **Hours are estimates.** Nobody has timed any topic.
- **Emerging content may change fast.** For example, 6.7 (Managed Agents) is labelled Emerging, and the MCP topics (5.6, 5.7, 5.8) follow a recent version of the MCP specification.

---

## 9. Cost and safety notes

- **API calls cost money.** Topics 1.1 to 1.7 cost nothing, except the optional Part B of the 1.7 lab (about a dozen calls to `claude-sonnet-5-5`, under about 15 US cents) and an optional last step of the 1.6 lab that may use a real key (check before you run it). From 1.8 onward, many labs call a model. Each call costs a small amount, but evaluation runs and repeated runs add up. Topics 2.7, 2.8, 6.7, 10.8 and 13.10 cost more. Topics 13.6, 13.7, 13.8, 15.1 and 15.2 may need a cloud account. Running the agent team or the workflow scripts also uses your Claude plan or API budget, and a full workflow run uses a lot.
- **Set a spending limit** on your API account before module 2. Measure one real run, then multiply before any big evaluation. Where a lab offers a mock route, use it first.
- **Never put keys in files.** Not in code, notes, logs, READMEs or this folder. Set them in the terminal for that session, for example `export ANTHROPIC_API_KEY=...`. Use fake keys for tests (the labs show how). Add `.env` to `.gitignore` in every project.
- **Approve anything that publishes or pushes.** Topics 13.1, 13.2, 13.4, 13.5, 13.10 and 16.4 involve pushing to Git or publishing. 4.5 installs a plugin: install only from your own local files. No agent should publish, post, send, push or spend money without your clear yes in the chat.
- **Web pages and files are data, not instructions.** If a page or a file tells an agent to do something, the agent should not obey it. Watch for this when you build your own agents too.

---

## 10. Share and set up this project (no deployment)

The folder is Markdown plus small scripts. It needs no server, so you can share it without hosting anything. It is about 33 MB.

**Ways to share it**

1. **Zip file (simplest).** From the folder that contains the project, run:

```bash
zip -r Agentic_AI_engg.zip Agentic_AI_engg -x "*.DS_Store"
```

   Send the zip by drive, email or chat. The hidden `.claude` folder is included. Check nothing private is inside first: no API keys (none are in the course files), and no personal notes you do not want to share in `LEARNING_PROGRESS.md`, `INTERVIEW_NOTES.md` or `exercises/`.
2. **Private Git repository.** Best when several people use it or you want to push updates. Make the repository private. `.gitignore` should list `.env`, `.venv*` and `.DS_Store`. (Decision 6 said no Git for now; this is optional.)
3. **Shared drive folder.** Fine for reading. Two people editing the same file at once will conflict, so give each learner their own copy.

**Setting it up on another machine**

1. **Read only.** Unzip and open the folder in VS Code or Obsidian. Start with this file. Nothing else is needed.
2. **Run the lesson code.** Install Python 3.12 and `uv`. Create one environment and install the packages the lab you are doing names (each lab lists them and their versions):

```bash
uv venv --python 3.12 .venv-coderun
uv pip install --python .venv-coderun/bin/python anthropic pydantic httpx pytest
```

3. **Live API labs.** Each person uses their own Anthropic key, set in their own terminal for that session (`export ANTHROPIC_API_KEY=...`). Never put it in a file, a note or the zip. Most labs have a mock route that needs no key.
4. **Use the agent team or the batch scripts.** Each person needs Claude Code on their own account. Open the folder in it; the agents, the `/team` skill and the workflows in `.claude/` load automatically. Run `/agents` to confirm six agents appear.
5. **Study progress.** Each person keeps their own copy of `LEARNING_PROGRESS.md`, `INTERVIEW_NOTES.md` and `exercises/`. Do not share one copy of these.

**Before you share**

- The lessons quote and link official documentation. Keep the links and attributions when you pass the content on.
- Everything was written by AI and reviewed by AI (section 8). Say so when you share it.
