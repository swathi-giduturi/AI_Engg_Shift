# Review — Project 1 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/07-project-1-agentic-qa-platform/7.3-prove-and-document/brief.md: The cost warnings contradict each other. The example sizing is 45 agent runs plus 10 attack runs, at the suggested $0.50 cap per run. That allows up to about $27.50, but the stated limit for the whole project is $10. A learner working alone gets no rule for which limit wins before starting the evaluation. FIX: Add one line under Cost warnings: work out the planned total first (runs x measured cost per run, plus judge calls). If it is over $10, cut the runs per task or the number of tasks before starting. Or lower the per-run cap to fit, for example $10 / 55 runs is about $0.18.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/07-project-1-agentic-qa-platform/7.3-prove-and-document/brief.md: Two rules conflict. Requirements says the judge must use a different model from the one that produced the output (9.2). Cost warnings say to use claude-haiku-5-5 for workers and a larger judge model only if measured. If the workers run on Haiku, the judge cannot also be Haiku, so a learner following the cheap default breaks the rule. FIX: Change the cost line: if the workers use Haiku 5.5, the judge must use a different model (for example claude-sonnet-5-5). Point to the judge-call arithmetic in 9.2 to show this stays cheap.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/07-project-1-agentic-qa-platform/README.md: Section 6 gives about 6 hours for 7.3. That milestone also requires 30 to 50 hand labels, at least 45 agent runs, judge self-agreement runs, 10 attack runs, kappa calculations, a README and a demo. Six hours looks low for someone working alone. The README already points to ROADMAP.md as the approved plan. FIX: Either raise the 7.3 estimate (for example 8 to 10 hours) or mark which 7.3 deliverables are optional (the screen recording, labels beyond 20). Then check the number against ROADMAP.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/07-project-1-agentic-qa-platform/7.2-build/brief.md: Hint 2 says a bad input 'should exit with code 5 for a tool error'. This is written as a definite expectation, but the next bullet says to record what you see, and the 5.3 lesson marks Inspector exit codes as partly undocumented. A learner may think the server is broken if a different code appears. FIX: Reword: 'The 5.3 lesson reports exit code 5 for a tool error. Record the code you actually get.'

## Builder notes

Project 1 brief written in /Users/coschool/Documents/Agentic_AI_engg/lessons/07-project-1-agentic-qa-platform/: README.md, design-review.md (45 questions), and brief.md plus rubric.md in each of 7.1-design, 7.2-build and 7.3-prove-and-document.

Gaps:
- Time estimates (4, 10-12 and 6 hours) and the $10 / $0.50-per-run spending limits are my suggestions. They are labelled that way and need checking against ROADMAP.md, which I did not read.
- The 8.1 and 10.1 lesson.md files were only partly read. The 8.1 facts came from its resources.md and the first 700 lines of the lesson; the 10.1 facts came from its resources.md and the first 724 lines.
- The 6.2 lesson.md was not read. The SDK stdio config and hook facts come from the 6.2 resources.md.
- Nothing was run.
