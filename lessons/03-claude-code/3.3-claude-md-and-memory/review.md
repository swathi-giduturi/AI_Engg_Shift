# Review record — 3.3 CLAUDE.md, memory files and instruction design

- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/memory matched (every quote and limit I checked is on the page, including: context not enforced configuration, user message delivery, under 200 lines, 200 lines or 25KB, v2.1.277, v2.1.283, v2.1.309, four hops, 4 MiB, 40,000 characters, /context all, Loaded line, compaction, /doctor trims). https://code.claude.com/docs/en/headless matched (exit codes, failure printed as result, --bare recommended and future default, -p loads CLAUDE.md without --bare, total_cost_usd, no trust dialog). https://code.claude.com/docs/en/best-practices matched (emphasis means hook, typecheck line works most of the time, two questions, IMPORTANT note, vitest example). Also opened https://code.claude.com/docs/en/cli-reference (--max-turns, --no-session-persistence, --model alias list and claude-sonnet-5 example, --setting-sources matched; --safe-mode and --max-budget-usd entries exist but their text was truncated, so their wording was not read) and https://code.claude.com/docs/en/changelog (2.1.332 on 2026-11-25 matched).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/lesson.md — Section 3.8, last line: "Only the last two save context, because they load later or not at all.": The bullets are imports, rules, and subdirectory CLAUDE.md files. "The last two" is rules and subdirectory files. But the same bullet says a rule with no `paths` frontmatter loads at launch, so it saves nothing. Interview Q4 says exactly that. The summary line overstates what the memory page says. FIX: Reword to: "Subdirectory CLAUDE.md files and path-scoped rules (rules with `paths:`) save context, because they load only on demand. Rules with no `paths` load at launch and do not."
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/lesson.md — Section 5, Part 1 CLAUDE.md and the test script (also lab.md step 1 and the grep in the script): The licence line `# SPDX-License-Identifier: MIT` is the rule under test, but SPDX is never explained. A learner starting from zero does not know what it is, or that it is only an invented convention for this repo. FIX: Add one sentence before Part 1, for example: "SPDX is a standard short way to name a software licence in a comment at the top of a file. Here it is only a rule we made up so that a script can check for it."
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/lesson.md — Section 2 and section 3.3 (first use of "hook"): Section 3.2 says "You met system prompts and user messages in topic 2.1", but 2.1 is not a listed prerequisite (only 3.2 is). In 3.3, "hooks (topic 4.4)" is used in a bullet list before the sentence that defines a hook. FIX: Add 2.1 as a transitive prerequisite in section 2, or add a one-line reminder of system prompt vs user message. Move the hook definition above the deterministic list, or write "hooks (defined just below)".
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/lab.md — Steps 2 and 4 (interactive `claude` in a new folder): Starting `claude` for the first time in a fresh folder may show a prompt or dialog that the lab does not mention. The headless page says only that `-p` shows no trust dialog, and the lab's fallback in step 5 is flagged untested. A beginner could be confused or answer the prompt wrongly. FIX: Add one line to steps 2 and 4: "If Claude Code asks you to trust the folder, read the prompt and accept it for these folders only. The content team did not see this prompt."
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/review.md — Header lines (Status, Review rounds, Links checked by reviewer): The record still says NOT REVIEWED, rounds 1, links none. Round 2 has now run. FIX: The orchestrator should update the record: round 2, links checked (memory, headless, best-practices, plus CLI reference and changelog), Blockers 0.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/resources.md with all eight sections and 30 key facts. The memory, best-practices, headless, CLI-reference and quickstart docs were opened, plus the changelog (latest version 2.1.332, 2026-11-25). No TOPICS.md notes name 3.3. Could not verify: whether claude-sonnet-5 is the current default model, the exact /context all output, the full changelog beyond the first 100K characters, and --setting-sources behaviour for user-level CLAUDE.md. No claude commands were run, so the before/after behaviour is untested. The 3.1 and 3.2 lesson folders had no files to match names against.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/lesson.md

Missing from the brief:
- Permission flags that let a `claude -p` run write files. The test therefore grades reply text only.
- `jq` install steps.
- Meaning of the `includeGitInstructions` and `attribution` settings.
- The 3.2 lesson.md (not yet written); prerequisites rely on its TOPICS.md row.

Unsure of:
- The Python CLAUDE.md (made-up `shop` repo, SPDX licence-line rule) is author-written, as the brief allowed.
- The diagram places managed and user files before the directory walk; this is inferred from "broad to specific".
- The `sonnet` alias target is unconfirmed.
- Practice Builder: Topic 3.3 practice set is complete in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.3-claude-md-and-memory/.

Written this run: solution.md, rubric.md, quiz.md, interview.md.
Already present from an earlier run, read and kept unchanged: lab.md, exercise.md, debug.md. The new solutions were traced by hand against their check scripts and fakes.

Could not do from the inputs:
- Nothing was run, so no real counts or costs are given.
- No `jq` install steps; a Python fallback is offered.
- Hooks and deny rules are named only, not written (topics 3.4 and 4.4).
