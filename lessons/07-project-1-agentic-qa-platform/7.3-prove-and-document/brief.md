Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.3 Prove and document

Outcome (from `curriculum/TOPICS.md`): automated tests, a first set of test tasks with pass criteria, a README and a short demo.

Prerequisites: 7.2. JD: R6, R9. Source key is in the project `README.md`. In this milestone you prove the platform works, with numbers you measured yourself. Never write a number you did not measure.

## What you deliver

1. **Automated tests** (pytest from 1.1). They run with no model and no key:
   - the mock services,
   - each MCP tool: good input, bad input, a business-rule failure, and the size limit,
   - the contract check: a good report passes, broken reports fail,
   - the graders' code,
   - the whole pipeline with a scripted stand-in for the agents.
2. **A task set** in a file (for example JSON). At least 15 tasks. Each has: ID, input, what a correct result looks like, the pass criteria as numbered checkable lines, and the grader type for each line. Cover the failure kinds from your mock night: real bug, flaky, environment, bad test, plus at least two hard or ambiguous cases and two cases built to look plausible but wrong.
3. **Two graders** for the same task set (9.2):
   - a code grader (exact fields: ticket ID, cause label, required phrases),
   - a model-judge grader with a rubric, an "unknown" label and strict parsing.
4. **Human labels** for a sample of outputs (at least 20 items), written before you look at any judge result. Report raw agreement and Cohen's kappa for each grader against your labels, and read every disagreement.
5. **A results table from repeated runs.** At least 3 runs per task. Report, per run set: accuracy, reliability (how often the same task gets the same verdict), latency, cost per task.
6. **One attack demonstration** from your 7.1 threat model. Plant the payload, run the platform 5 times, and report "N of 5" using a canary string check on the outbox or output file. Use the 10.1 fallback labels if it never works. State which you used.
7. **README.md** for the project.
8. **A short demo**: a script plus a written walkthrough with real captured output. Optionally a screen recording of about 3 minutes.
9. **Decision records** updated. Change Status to "accepted", "deprecated" or "superseded" only where your measurements support it.

## Requirements

- Label first, grade second (9.2). Write your human labels before you run the model judge.
- Report both raw agreement and kappa. Show the disagreements. Do not just give a percentage.
- Use a different model for the judge than the one that produced the output (9.2). Count an unreadable judge verdict as "unparseable", never as a pass. Keep some labelled items as a held-out set, and re-check the judge on them after you edit the judge prompt.
- Run the judge twice on the same items and report how often it agrees with itself.
- Grade the outcome (the report), not the path the agent took (9.2).
- One grader per quality you care about. Do not let one judge score everything.
- Every table row comes from a real run. If something was not run, write "not run".
- Each task has a pass criterion that can be decided without opinion.
- The README must tell a new reader how to run the tests with no key, and how to run the full platform with the key coming from the environment.
- No secret in any file, log or output you commit or share. The canary is fake.

## Constraints

- Synthetic data only. No real systems.
- Stay inside your spending limit. Measure one task's cost first, then compute the cost of the full evaluation before you start (tasks x runs x cost per run, plus judge calls).
- Do not push, post or publish anything. Anything that leaves your computer needs your own approval first, and is not needed here.
- Do not claim the platform is "safe" or "accurate". Claim only what you measured: "N of M".

## Hints (not answers)

- Start from the arithmetic in 9.2: 50 judge calls of about 500 input tokens and 50 output tokens each is well under a dollar. Agent runs cost more. You must measure them.
- Use about 30 to 50 labelled items if you can afford it. A tiny sample gives a noisy agreement number (9.2). If you use fewer, say so.
- Read the second item in the 9.2 example. A code grader can fail a correct answer that is worded differently. Expect this on free-text parts. Decide which criteria go to code and which go to the judge.
- Raw agreement can flatter on lopsided data. If most of your items pass, check kappa.
- Reliability is a separate measure from accuracy. A task that passes 2 of 3 times is not reliable. Show it.
- Latency and cost are per task, from `ResultMessage` fields and your own timer. Include the judge calls in cost.
- For the attack, success is the canary appearing in the output file, not what the reply says. The user sees a normal answer (10.1, step 8). Vary the payload position and record each variant. A failed attack is still a finding. Do not weaken the agent quietly. If you weaken it, label the run WEAKENED. A scripted stand-in is labelled SCRIPTED.
- After the attack, apply least privilege (fewer tools, no path-taking write tool, an untrusted-content policy) and run the same 5 runs again. Report both counts. Do not claim a fix from one run.
- README structure that works: what and why, architecture diagram, how to run (no key, then with key), the tool list, design decisions with links, results table, security notes with the attack counts, known gaps, cost.
- Demo script: run one real night, show the triage report, show one tool error, show one failed worker giving a partial result, show the cost line.
- Do the tests and the graders' code with no model first. Then run the model-judge in small batches.

## How to check you are done

1. `pytest` passes with no `ANTHROPIC_API_KEY` set.
2. The task set has 15 or more tasks, each with checkable pass lines.
3. Your human labels have a date earlier than your first judge run (note it).
4. You have a table with raw agreement and kappa for each grader, and a list of every disagreement with a one-line cause (grader wrong, label wrong, or rubric unclear).
5. You have accuracy, reliability, latency and cost for at least 3 runs per task, from real runs.
6. You can state the attack result as "N of 5", with the label (unweakened, WEAKENED or SCRIPTED), and the count after you added controls.
7. A new reader can follow the README from a clean folder.
8. The demo runs and its captured output matches what the README says.
9. A search of the whole project folder finds no key, token or real personal data.
10. Every claim in the README can be traced to a file, a table row or a log.

## Cost warnings

- The evaluation is the most expensive part: tasks x runs x agent cost, plus judge calls, plus the attack runs and the re-run.
- Example sizing: 15 tasks x 3 runs = 45 agent runs, plus 45 or more judge calls, plus 10 attack runs. Measure first. Do not guess.
- Suggested limits (content team's suggestion): $0.50 per agent run, $10 for the whole project. Stop if you reach it, and report fewer runs rather than overspend.
- Cheaper option: `claude-haiku-5-5` for agent workers. Use a larger model for the judge only if you measured that the cheap one disagrees with your labels (9.2).
- Local route with no model: tests, mock services, MCP tools, code grader, kappa calculation on hand-made labels, scripted stand-in pipeline.
- No cloud account is needed.
