# Review — Project 3 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 3 (Blockers: 0)

## Open items

1. [Minor] lessons/12-project-3-enterprise-knowledge-agent/12.2-build/brief.md: The 'Permission settings (fallback for 10.3)' OPTIONS block leaves out disallowed_tools. The Requirements section of the same brief asks for a deny list next to dontAsk, so a learner who copies the fallback will not meet the brief's own requirement. FIX: Add a disallowed_tools line to the fallback with a placeholder comment (for example, tools that must never run, taken from your 12.1 access table), or add a sentence saying the learner must add it.
2. [Minor] lessons/12-project-3-enterprise-knowledge-agent/12.2-build/brief.md: The Memory fallback uses model 'claude-opus-5-5'. The 8.2 lab and the 11.1 cost fallback use claude-sonnet-5-5, so a learner on the fallback path mixes models, and the costs in 12.3 are no longer comparable. FIX: Add a note that the learner should use the same model as the rest of the project (for example claude-sonnet-5-5, which the 8.2 resources.md lists as supported).
3. [Minor] lessons/12-project-3-enterprise-knowledge-agent/12.3-prove-and-document/brief.md: The Cost function fallback has only a Sonnet price row. A learner who picked Opus in 12.2 because of the memory fallback has no price row for it, even though the 11.1 lesson has one. FIX: Add the claude-opus-5-5 row from the 11.1 lesson, section 5, Part 1, or tell the learner to copy every row they need from there.

## Builder notes

Project 3 brief written in /Users/coschool/Documents/Agentic_AI_engg/lessons/12-project-3-enterprise-knowledge-agent/. Files:
- README.md
- design-review.md (65 questions)
- 12.1-design/brief.md, 12.1-design/rubric.md
- 12.2-build/brief.md, 12.2-build/rubric.md
- 12.3-prove-and-document/brief.md, 12.3-prove-and-document/rubric.md

Limits:
- I read only the six prerequisite lessons (8.8, 10.3, 9.5, 8.2, 11.1, 10.7). The 10.3 lesson I read in full. The 9.5 lesson I read to line 556 of 737, so its final sections were not read. I did not read the resources.md files for 9.5, 8.2, 11.1 or 10.7. I did not read 8.4, 8.6, 9.3 or the 10.3 lines after 649.
- ROADMAP.md was not read. The hour figures are my estimates and the files say so.
- The 10 USD spending limit is my choice and is marked as such. It is not a price estimate.
- No file is a solution. The fallback starters in the 12.2 and 12.3 briefs reuse code from the lessons.
