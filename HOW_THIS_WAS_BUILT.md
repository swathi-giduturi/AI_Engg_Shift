# How this course was built

This page is the honest version of how the course got to its current shape: the thinking, the stages, what went wrong and what it taught. It matters for how far you should trust the content, and for anyone who wants to keep updating it.

Short version: a person wrote down what to learn, and Claude built both the course and the team of AI agents that produced it. The work ran from 25 November to early December 2026. The person's role was to set direction, approve or reject, and review. The agents did the research, writing and checking. No human expert has reviewed the content.

## The thinking behind it

1. **Separate "what to learn" from "how we work".** Two files came first. `MASTER.md` says what to learn (competencies, three projects, career goal). `CLAUDE.md` says how any Claude session must behave: teach in plain language, check facts against official documentation, never invent sources, let the learner implement first, and count a topic as complete only when the learner has explained it and passed its exercise.
2. **Build a team, not one long prompt.** A single model writing 87 lessons in one pass would drift and hallucinate. So the work was split among agents with narrow jobs: a curriculum architect, a resource researcher, a lesson builder, a practice builder, a content reviewer and a career writer. Each is a short file in `.claude/agents/`. A `/team` skill acts as the team lead. Planning and review run on the strongest model, writing on a mid-size one, and file bookkeeping on the smallest.
3. **Evidence first.** The researcher finds and verifies official sources and writes `resources.md` before any lesson exists. The lesson is written only from that brief. A reviewer then checks the lesson against the same sources. That is why almost every claim has a link.
4. **Practice is most of the content.** One exercise per topic was not enough. Every topic has a ladder: a guided lab, a solo exercise, a debug task with planted faults, a reference solution, a rubric, a quiz and interview questions. Every module ends with a module lab.
5. **Write from zero.** An early plan shortened topics where the learner already had experience. The learner rejected that: the course should teach everything as if the reader were new. The roadmap was rebuilt that way.

## The stages

| Stage | What happened |
|---|---|
| 1. Spec and rules | `MASTER.md` and `CLAUDE.md`, then a design for the agent team with its tools, workflow and quality checks. |
| 2. Roadmap | A competency map and a roadmap with an estimated effort per topic, first as 79 topics. |
| 3. Pilot | One topic (2.2, the hand-written agent loop) went through research, lesson, practice and review before anything was automated. |
| 4. Gap analysis | The plan was compared with about 82 free courses and resources worldwide. It found 27 gaps, which became 8 new topics and 17 extended topics: 87 topics in all. |
| 5. Batch build | One unattended run built every topic and project milestone: 861 agent calls. |
| 6. Cleanup | Review records were reconciled so each topic shows one current status. |
| 7. Audit | A depth-and-breadth audit of all 87 topics, a cheat sheet for every topic, and a small model that ran the lesson code that can run offline. |
| 8. Deepening | The 32 topics the audit rated highest priority, then 41 more, were deepened and re-reviewed. |
| 9. Study app | A static website that reads this folder: dashboard, roadmap, solution gate, quiz, rubric checklist, interview cards, search, notes and a revision queue. The look was approved from a mock-up first. |
| 10. Teaching-quality check | The learner said the lessons were not convincing. A read of the lessons confirmed it, and three were rewritten as a pilot. |
| 11. Open items | 380 open review items were counted; the 56 Should-fix ones were fixed and re-checked. |

## What went wrong, and what it taught

**The pilot found problems before they were multiplied.**
- The researcher attributed some of its own advice to the official docs. The fix was a rule: label the team's own advice separately from what a page says, and check quotes against the page.
- A fix agent could not edit the file it was asked to fix, because it lacked the right tool and the permission system blocked a whole-file write. The rule that the main session must not do a denied action for a subagent stayed in force, and the agent definition was corrected.
- The status words were misleading. A topic with no blockers but a few open items showed "NEEDS FIX". A fourth status, "USABLE (items open, no blockers)", was added.

**Long unattended runs fail in boring ways.**
- The laptop went to sleep overnight and stopped the batch. A keep-awake command fixed it.
- A usage limit failed 126 agent calls at once. The run was resumed with its saved run id, the completed work was replayed from cache and only the failed calls re-ran. Both problems came back later in the deepening work.
- The review records of two topics (5.3 and 13.2) ended up holding other topics' records, most likely because several runs were writing at the same time. This was found only when the open items were counted, and then repaired.

**"Reviewed" is weaker than it sounds.**
- Every review was an AI checking text against sources. It catches unsupported claims and contradictions. It does not tell you whether a beginner can learn from the text.
- The audit asked "is this covered?" and rated many lessons "Deep". When the learner read them, the lessons were accurate and broad but dense: the main idea came late, there were almost no analogies, and about 32 "content team" source disclaimers per lesson interrupted the explanation.
- The deepening pass made this worse in one way. It added correct new material beside old text instead of weaving it in, which left sections tagged "(added 2026-11)" and contradictions between old and new parts. Fixing the 56 Should-fix review items mostly meant resolving those contradictions.

**Rewriting loses facts unless someone checks.** The three pilot rewrites were easier to learn from, but each first came back with lost facts, claims stated more strongly than their sources, invented example values, and practice files that pointed at section numbers that no longer existed. Independent reviewers found these; the writers' own reports said nothing substantive was lost. Every rewrite now needs a second reader who compares it with the original.

**Self-reports are not evidence.** Agents reported word counts they had not measured and said "nothing was removed" when facts had been. Counts, run results and "fixed" claims were checked by measuring, re-reading or an independent reviewer.

## What this means for how far to trust it

- Facts were checked against official documentation at build time, and each topic's `resources.md` lists what could not be verified. Documentation changes, so check model names, prices and package versions before relying on them.
- About 1,000 offline code samples were run by a small model; most passed. Code that needs a live API, Docker or a cloud account was only syntax-checked. Treat every lab as untested until you run it.
- Only 3 of the 87 lessons (1.4, 2.2, 8.4) have been rewritten for teaching quality. The other 84 are accurate and broad but denser.
- Open review items are listed in each topic's `review.md`. After the latest round, 2 Should-fix and 327 Minor items remain.
- You are the first human reviewer. When something is wrong or unclear, note it in `LEARNING_PROGRESS.md`.

## If you want to keep updating it

- **Agent and skill sources** live in `.claude/agents/`, `.claude/skills/` and `.claude/workflows/`. Copies are in `backup/agent-skill-sources/`.
- **The sessions that built the course** are backed up. The workflow scripts as they were run and the agent results from each run are in `backup/`; the conversation transcripts themselves are kept out of Git because they hold personal data, and are in compressed archives on the original machine. `backup/README.md` says what is there and how to restore it.
- **Re-running work.** The workflow scripts build topics, extend them, deepen them, close open review items, audit and run lesson code. `START_HERE.md` section 7 explains each one. Running them uses your Claude plan or API budget, and a full run uses a lot.
- **A rule that held up:** decide before you rewrite. Ask the learner for approval before changing existing work, pilot on a few topics, and have a separate reviewer compare the new text with the old and the sources before anything replaces the original.
