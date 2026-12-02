# Review — Project 2 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 2 (Blockers: 0)

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/14-project-2-developer-assistant/14.2-build/brief.md: Section 7, check 6 ('A call with a mode or allow rule that skips the gate is still stopped by your hook') is listed under 'Without any model call'. But proving that a call skips the gate because of a mode or allow rule needs a real SDK session, and that calls the model. FIX: Move check 6 to the 'With model calls' list. Or reword it so the no-model version only pipes sample PreToolUse JSON into the never-rule hook and checks for exit 2, and keep the real skip-the-gate test in the model list.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/14-project-2-developer-assistant/14.2-build/brief.md: In Starter B, the learner must copy the permissions block and the checkout step from Starter A. If they miss it, the job runs with no checkout, and they may not see why. FIX: Add a one-line comment inside the Starter B YAML showing where the copied permissions block and checkout step go.

## Builder notes

Wrote 9 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/14-project-2-developer-assistant/: README.md, design-review.md (54 questions, no answers), and brief.md plus rubric.md in each of 14.1-design/, 14.2-build/ and 14.3-prove-and-document/.

Sources: only the lesson.md and resources.md of 13.4, 10.6, 6.5, 4.4, 13.5 and 9.3, cited by short keys. ROADMAP.md row 14 gave the 25.5-hour estimate.

Gaps:
- The prerequisites' own prerequisites (13.2, 3.5, 3.4, 10.3, 9.2) were not read.
- Neither the lessons nor TOPICS.md give prices. The USD 12 project cap, and its 4/8 split, are my suggestion and are labelled that way.
- Fallback starters are copies of lesson code. They are not run. The 9.3 harness starter is a pointer to the lesson plus a fake agent.
- The README lists the lessons' unverified items as open questions for the learner to test.
