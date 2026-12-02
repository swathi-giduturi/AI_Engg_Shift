# Review record — 4.2 Slash commands

- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: LINKS CHECKED: (1) https://code.claude.com/docs/en/slash-commands matched. It confirms the merge into skills, the older .claude/commands/ format with the same frontmatter except name and paths, 0-based $N, missing-argument behaviour, the appended ARGUMENTS: line, injection abort with the exit-1 carve-out, the 'fixed logic directly' quote, skill beats command, allowed-tools not restricting and clearing on the next message, and the invocation table. The last ~21,000 characters were not read. (2) https://code.claude.com/docs/en/commands matched. It confirms a command is recognised only at the start of the message, / lists and filters, and up to six skills can be chained. (3) https://code.claude.com/docs/en/tools-reference matched. It confirms exit code 1 is a valid result only for grep, rg, egrep, fgrep, find, diff, test, [, git diff and git grep, and that other commands such as ls count as failures.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/solution.md — Part B, B.1 Fault 2 cause: It says `$3` 'does not exist'. Under the documented rule (resources fact 14a, lesson 3.5), an indexed placeholder with no matching argument stays as literal text, so Claude sees the text `$3`, not an empty message. This is consistent with symptom 2 ('missing or made up') but is stated loosely. FIX: Change the sentence to say `$3` has no matching argument, so it stays in the prompt as the literal text `$3`.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/lesson.md — Section 3.7, 'Two rules:': The heading says two rules but three bullets follow, and the third (the exit-code carve-out) is not a rule of the same kind. The closing citation line is also detached from the tools-reference claim it supports. FIX: Change to 'Three rules:' (or 'Rules:'), and put the slash-commands citation on the first two bullets.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/lesson.md — Section 3.5, 'There are three kinds' followed by 'Two more rules' with four bullets: The counts do not match the lists below them (four bullets under 'Two more rules'). FIX: Change to 'Four more rules' or 'More rules'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/lesson.md — Section 3.8 'Also team advice: prefer .claude/skills/...' and resources.md section 7: The docs page, when fetched, itself recommends skills for new work, 'since skills also support supporting files'. The lesson labels this as team advice only. This is a mild under-attribution, not an invented claim. FIX: Say the docs call the commands folder the older format and recommend skills for supporting files, and keep the 'prefer skills for new work' wording as team advice.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/lesson.md — Section 5 Example 1, claim that argument-hint is 'quoted so the square brackets are read as text': This is a plain YAML point (an unquoted [x] parses as a list). resources.md does not source it, and the docs' own examples show the hint unquoted. FIX: Mark it as a YAML note (not a docs claim), or cite the docs example and say quoting is a safe choice.

## Notes from the team

- Researcher: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/resources.md. 27 key facts, 3 code samples, 3 resources, all 8 sections. No 4.2 note in TOPICS.md. Could not verify: personal ~/.claude/commands/ path; an @ file-reference section; whether $ARGUMENTS/! injection and /reload-skills apply identically to .claude/commands/ files; the per-command list on the commands page (only its intro read). The fetch tool summarises pages, so quote wording may differ slightly.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/lesson.md (Emerging; 3 samples, all learning prototypes, none run).

Missing from brief (flagged in lesson, not filled in):
- Personal `~/.claude/commands/` path; `@` file references (not taught).
- Whether `$ARGUMENTS`/`$N`/`!` injection and live reload apply to `.claude/commands/` files.
- "Description in context" cell for `user-invocable: false`; meaning of each `${CLAUDE_...}` value.

Unsure:
- Diagram order of injection vs substitution (marked unverified).
- Named-arguments body is derived from the rule; no docs sample.
- R2 quote copied from the 2.2 lesson, not checked against curriculum/JD.md.
- 4.1 lesson.md did not exist; relied on its TOPICS row.
- Practice Builder: All seven practice files already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.2-slash-commands/ (lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md). I did not rewrite them; I checked each against the spec, lesson.md and resources.md, and made two edits:
- lab.md step 5: corrected "one place too early" to "one place too late".
- debug.md proof table: removed a `--debug` parse-error hint that gave away fault 3.

Could not do: run any code or command; the static checkers and all expected outputs are traced by reading only.
