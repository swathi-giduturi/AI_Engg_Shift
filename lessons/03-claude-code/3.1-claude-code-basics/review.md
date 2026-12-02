# Review record — 3.1 Claude Code basics: setup, a first session, the built-in tools, a daily working routine

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: LINKS CHECKED: https://code.claude.com/docs/en/tools-reference (matched: Glob/Grep absent by default on macOS/Linux/WSL, Glob 100-file cap, task tools on Opus 4.7/Sonnet 4.6/Haiku 4.5, v2.1.268, activate-before-launch and CLAUDE_ENV_FILE, Edit checks); https://code.claude.com/docs/en/how-claude-code-works (matched: three phases, five tool categories, permission modes and v2.1.283, checkpoints with Esc twice, Esc and queued messages, JSONL under ~/.claude/projects, /init and /doctor); https://code.claude.com/docs/en/best-practices (matched: pass/fail check quote, single most useful CLAUDE.md line, /goal, Stop hook exit code 2, /code-review, /verify, evidence quote, under 200 lines, CLAUDE.local.md, /context all). Also opened and matched: the quickstart (install commands, `claude --version` output, ANTHROPIC_API_KEY login skip, command tables) and the changelog (top entry 2.1.332, November 25, 2026).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/lab.md — Cost paragraph at top ("Steps 2 to 13 call a model") and Step 14: Step 14 also starts Claude Code and sends a request, so it costs money. The cost warning says only steps 2 to 13 do, so the paid range is wrong. FIX: Change to "Steps 2 to 14 call a model" (step 3 only runs /help and /doctor). Update the "roughly a dozen short requests" figure to match.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/lab.md — Step 5 "Why" ("A `Bash` call does ask") and the "Check your log" line: States as fact that a Bash call asks permission in Manual mode. The tools-reference table says Bash needs permission, but that is a general column. Read-only commands such as ls or grep may not prompt, and the lab never ran this. A learner who sees no prompt may think something is wrong. FIX: Reword to "the docs table says Bash asks; note whether yours did". Label it as an observation to record, not a guaranteed result.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/lab.md — Step 13, items 3 and 4: After `claude -p ...` runs, `claude -c` continues the most recent conversation in the folder. That may be the one-off -p query rather than the lab session. The step says it "already has an earlier conversation" without saying which one. FIX: Tell the learner to note which conversation `claude -c` reopened. Or swap the two commands so `claude -c` runs before `claude -p`.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/resources.md — Setup facts, "Model:" bullet: Cites only how-claude-code-works for "the startup screen shows the current model; switch with /model". That page has /model and `--model` but says nothing about the startup screen. The quickstart says "version, current model, and working directory shown above" the prompt. FIX: Cite https://code.claude.com/docs/en/quickstart for the startup screen and how-claude-code-works for /model and --model. Update the matching line in lesson.md section 5.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/resources.md — Header line 3 and section 8 ("Best-practices page: only roughly the first 270 lines ... were read"): Self-description is inconsistent. Fact 25 cites the 200-line guidance, and the quoted checks, /goal, Stop hook and CLAUDE.local.md all sit later in the page than line 270 of the saved copy. The lesson also says "we read only roughly the first 270 lines". Everything attributed to the page matched when I opened it, but the stated coverage does not. FIX: Restate how much of best-practices was actually read, or re-read it fully. Update the matching note in lesson.md section 10.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/lesson.md — Section 5 Part 1 ("curl -fsSL ... | bash") and lab Step 1: Teaches piping a remote script into bash with no note that the learner is running unreviewed code. The command is the quickstart's own, so it is accurate, but the safety framing is missing. FIX: Add one sentence: this runs a script from the vendor's domain, so read it first (`curl -fsSL https://claude.ai/install.sh` without the pipe) if you prefer. Label that as team advice.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/resources.md with 28 key facts and all 8 sections. Sources: quickstart, tools-reference, how-claude-code-works, best-practices, changelog (latest version 2.1.332, 2026-11-25).

Not verified:
- Read and Write tool behaviour, and the task-tool model list.
- Later parts of best-practices (plan mode, /rewind).
- Changelog beyond its first 100,000 characters.
- Pricing, the troubleshoot-install page, the Claude Academy course page, and the default model name.

Key finding for the lesson: Glob and Grep are not default tools on macOS, Linux or WSL. Claude searches through Bash there.

- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/lesson.md

Missing from brief (listed in the lesson, not filled in): on-screen look of tool-call lines and permission prompts; Read/Write behaviour; task-tool model list; prices; PATH fix steps; default model name; Git commands (13.1 is not a prerequisite, so Git is marked optional).

Unsure: the Part 3 prompt (greet function plus pytest check) and the tool-to-phase mapping are content-team compositions, labelled as such. The app.py/test_app.py names come from the 1.1 lesson. Nothing was run.

- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.1-claude-code-basics/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- Nothing was run. No real transcript, screen layout or pytest summary wording is shown; expected tool sequences are labelled as expectations.
- No price figure; cost is stated as small and unverified.
- No PATH-fix steps.
- Two helpers are not in the brief and are flagged or worth a reviewer's look: `bash -c` (debug.md check B) and a Python one-line file comparison (exercise.md check 2).
- Progress files not updated (outside the topic folder).
