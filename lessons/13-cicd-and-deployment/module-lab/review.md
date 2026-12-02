# Review — Lab 13 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/module-lab/solution.md: Section 5, review.yml: lab.md Milestone 4 requirement 2 says 'Tight permissions at the workflow level', but the reference puts the permissions: block under jobs.review. A learner who follows lab.md will build something different from the reference, and will not know which one the rubric expects. FIX: Either move the permissions: block to the top level of the reference review.yml, or change lab.md M4 req 2 to say 'workflow or job level'. Then make rubric.md say the same thing.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/module-lab/lab.md: Milestone 9 has 11 requirements in 0.6 h: running the generator, triage, writing first_bad.py, scoping, a hypothesis test, root cause, a rollback verdict, a runbook, a postmortem, an eval task and grader, comparing with the hidden answer, plus a second generator run under How to check. Milestone 7 (a service, Dockerfile, Compose additions, three releases and git reverts) also has only 0.6 h. The milestone times add up to 5.5 h, but a learner working alone is likely to go over in these two. FIX: Either mark the second generator run and the 'have someone else run the runbook' step as stretch, or move 0.2 h from M6 or M3 to M9 and state that 5.5 h assumes you use the starter fallbacks.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/module-lab/solution.md: Section 4: test_review_job_has_its_limits also asserts '--allowedTools'. lab.md M4 req 3 lists only --max-turns, --max-budget-usd, concurrency and permissions:, so the reference test is stricter than the spec the learner is given. FIX: Add '--allowedTools' to the lab.md M4 req 3 list, or add a note in the solution that this check is an extra.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/module-lab/solution.md: Section 6: eval-gate.yml uses actions/upload-artifact@v7, while 13.2 resources.md and the README's 13.2 citation show @v4. The 13.10 resources.md explains the difference, but the lab never tells the learner that the two topics disagree. FIX: Add one line to lab.md M5 hints: 'Use upload-artifact@v7 as in 13.10 resources.md fact 19; 13.2 shows v4 from an older guide.'

## Builder notes

Lab 13 is written in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/module-lab/. The folder has README.md, lab.md, starter.md, solution.md and rubric.md.

- **Structure:** lab.md has milestones 0 to 9, plus a wrap-up step that writes `RESULTS.md`. The eval-gate extension from GAP_ANALYSIS Step 6 is Milestone 5. The hours match the 5.5 h in TOPICS.md.
- **Cost:** the free core costs nothing. Paid steps are optional and marked PAID, under a lab cap of $5 (my own figure, not from any topic).
- **Fallbacks:** starter.md has fallbacks for Lab 5, Lab 6 and the 9.3 harness.

Things I could not confirm from the inputs:
- Several standard-library and Compose details are not in any topic's sources. They are flagged in the files.
- The guidance on `--permission-mode default` in the review workflow is flagged as unconfirmed.
- Nothing was run.
- 13.5 is left out on purpose.
