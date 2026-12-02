# Review record — 4.1 Skills

- Status: PASS with minor items
- Review rounds: 2 (extension review 2026-11)
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/skills: matched. The page confirms no programmatic registration, the default user and project sources, the skills option values, the rejected name forms, the exact TypeScript and Python error strings, SDK 0.3.221 and 0.2.129, v2.1.274, the allowlist error text, the init array not changing with the skills list, the troubleshooting checks, and that Example F is copied exactly. One mismatch: the page says init comes 'near the start of the stream', not first. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview: matched. The page confirms the three levels and their token costs, scripts adding only their output to context, the cat pdf-processing/SKILL.md example, 'No practical limit on bundled content', no network and no runtime package install on the API, pre-built skills not available in Claude Code, no sync across surfaces, API skills shared across the workspace, not eligible for ZDR or HIPAA, status stable, and claude-sonnet-5-5 and claude-haiku-5-5 as supported. https://platform.claude.com/docs/en/build-with-claude/skills-guide: matched. The page confirms that Example E is copied exactly, anthropic-version 2026-10-21, no beta header in the part read, 20 skills per request, uploads under 30 MB, the name and description limits, POST /v1/skills with multipart files[], and display_name up to 255 characters taken from name if omitted. (Extension review 2026-11; the base-review list is under History.)

## Open items

1. [Should fix] resources.md — Section 1b, fact 53 ('Confirm loading: the first stream message is a system message with subtype init'): The SDK page does not say the init message is the first message. It says 'Near the start of the stream, the SDK yields a system message with subtype init'. The fact attributes a stronger claim to the page than the page makes. FIX: Change to 'Near the start of the stream, the SDK yields a system message with subtype init' and quote that wording.
2. [Should fix] lesson.md — Section 4, 'Flow through the Agent SDK' step 4; Example F last bullet ('The first one is the init message'): Both places say the first streamed message is the init message. The source says only that it comes near the start of the stream. FIX: Change both to say the init message comes near the start of the stream, and tell the learner to look for type system with subtype init, not just the first message.
3. [Minor] lab.md — Step 15, item 2 ('read the first message that prints') and 'You should see' ('the first message is a system message with subtype init'): The step tells the learner to read the first message, based on the same overstated claim. If another message comes first, the learner may misread the result. FIX: Change to 'find the system message with subtype init near the start of the output'.
4. [Minor] exercise.md / solution.md — exercise.md Part 3 check 1 ('The first printed message is the system message with subtype init'); solution.md D.2 first bullet: These repeat the 'first message' claim, which the SDK page does not make. FIX: Use the same 'near the start of the stream' wording in both files.
5. [Minor] lesson.md — Example E bullets and Section 10 'Not verified' (beta header): The skills-guide page shows no anthropic-beta header in any of its examples. The lesson calls the header unconfirmed because 45,550 characters of the guide were not read. That caveat is honest, but the read part already shows that the samples use only x-api-key, anthropic-version and content-type. FIX: Optional: read the rest of the guide (offset 100000) and either drop the caveat or keep it. No change is needed for accuracy.

## History

Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Links checked by reviewer: none

#### Open items

None.

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/resources.md with all 8 sections and 30 key facts. Sources opened: code.claude.com/docs/en/skills and the platform.claude.com skill best-practices page.

  Could not verify:
  - The current Claude Code version. Search results conflicted and looked stale, so the learner should run `claude --version`.
  - Parts of the skills page, because the fetch tool returned only summaries and cut off the last 21k characters. This covers the "What skills are available?", `/skills` and `/skill-doctor` sections.
  - A name length limit for Claude Code skills. The 64-character figure is from the platform page only.
  - The skill-creator GitHub page and the agentskills.io evaluation page, which I did not open.
  - The 3.3 lesson, which does not exist yet.

  TOPICS.md has no note naming 4.1.

- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/lesson.md

  Missing from the brief (flagged in the lesson, not filled from memory):
  - What the terminal shows when a skill is invoked; the trigger test gives only indirect signs.
  - Git basics: reference skill uses `git diff HEAD`, but git is topic 13.1, not a prerequisite. Its behaviour outside a repository is also unstated.
  - Body for the `commit` example; I added one line, labelled as ours.

  Unsure: 3.3 lesson.md does not exist yet, so names are aligned only with its resources.md. Stage 4 trigger test rests on team advice, not docs.

- Practice Builder: Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/

  Written this run: solution.md, rubric.md, quiz.md, interview.md.
  Already present and complete, kept unchanged: lab.md, exercise.md, debug.md. The new files are built to match them.

  Could not do from the inputs:
  - Nothing was run, so the trigger-test results in solution.md are left blank.
  - Sources do not say whether an injected command's error text enters the skill content; flagged in solution.md.
  - exercise.md relies on one `grep` exit-code fact that is not in resources.md (flagged there).
  - No Module 4 note in TOPICS.md names 4.1.

---

### Extension review — 4.1 (2026-11)

Added: progressive disclosure, multi-file skills, skills in the API and Agent SDK, troubleshooting skills that do not trigger

- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Links checked: https://code.claude.com/docs/en/agent-sdk/skills: matched. The page confirms no programmatic registration, the default user and project sources, the skills option values, the rejected name forms, the exact TypeScript and Python error strings, SDK 0.3.221 and 0.2.129, v2.1.274, the allowlist error text, the init array not changing with the skills list, the troubleshooting checks, and that Example F is copied exactly. One mismatch: the page says init comes 'near the start of the stream', not first. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview: matched. The page confirms the three levels and their token costs, scripts adding only their output to context, the cat pdf-processing/SKILL.md example, 'No practical limit on bundled content', no network and no runtime package install on the API, pre-built skills not available in Claude Code, no sync across surfaces, API skills shared across the workspace, not eligible for ZDR or HIPAA, status stable, and claude-sonnet-5-5 and claude-haiku-5-5 as supported. https://platform.claude.com/docs/en/build-with-claude/skills-guide: matched. The page confirms that Example E is copied exactly, anthropic-version 2026-10-21, no beta header in the part read, 20 skills per request, uploads under 30 MB, the name and description limits, POST /v1/skills with multipart files[], and display_name up to 255 characters taken from name if omitted.

#### Open items

(Items 1, 2, 3, 4, 5 are still open and moved to the Open items list at the top of this file.)

#### Notes

- Researcher: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/resources.md. I appended a new block marked "(added 2026-11)". It has 32 new key facts (31-62) and sections 2b to 8b. It adds 3 reference code samples (multi-file layout, Messages API container.skills, Agent SDK setting_sources/skills) and 5 resources. Existing content is unchanged.

Could not verify:
- Skills API beta headers: the last 45,550 characters of the skills guide were not read, and the part read showed none.
- Package names, install commands and current SDK versions for `anthropic` and the Agent SDK.
- The debug-your-config page, /skill-doctor details and the agentskills.io evaluation page were not opened.
- The Skills API response shapes and the list and delete endpoints were not read.
- Lesson Builder: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/lesson.md with Edit only. No existing text was changed.

Added, each marked "(added 2026-11)":
- Maturity labels, a why-it-matters note, and a prerequisite note.
- Concept sections 3.10 to 3.13: the three levels, multi-file skills, skills in the API, skills in the Agent SDK.
- Three-levels, API and SDK flows in section 4.
- Examples D, E and F, plus a troubleshooting checklist with break-it exercises.
- Real-world and limits additions.
- Mistakes 14 to 19.
- Explain-it-back prompts 4 to 6.
- New sources and a new not-verified list.

Missing from the brief:
- Whether the Skills API needs a beta header.
- Package names, install commands and current versions for the anthropic package and the Agent SDK.
- API response shapes.
- The debug-your-config page.
- Which earlier topic teaches the API or the Agent SDK.

I wrote "twelve descriptions" in explain-it-back prompt 6. That number is arbitrary.

No code was run.
- Practice Builder: Extended 4.1 practice for progressive disclosure, multi-file skills, SDK/API and troubleshooting. Files edited are in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.1-skills/:
- lab.md: steps 12-16, plus header, cost, Finish and checklist edits.
- exercise.md: Part 2 (todo-triage) and optional Part 3 (SDK).
- solution.md: Parts C and D.
- rubric.md: M15-M21, Q11-Q14, gap bullets under all four headings, scoring bands.
- quiz.md: Q11-13 and answers, with header and pass mark updated.
- interview.md: Q6-7.

All added headings are marked "(added 2026-11)". debug.md is unchanged, because adding a fourth fault would break its "3 faults" contract. I could not verify the Skills API beta header, package install commands, SDK message shapes or /context output. Those are flagged in the files.
