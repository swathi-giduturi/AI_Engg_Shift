# 15.5 Exercise — a patterns guide, a written review and a teaching session

**Time:** 2 to 3 hours for Parts A to C, plus about 1.5 hours for Parts D and E (added 2026-11, deepening). **Cost:** none. No install (Python 3 for Part D only), no key, no model call. Do not put any real secret or customer data in any file.

You start from blank files. This is different from the lab: the lab used one pattern and one small design with the answers shown. Here you write several entries, review a larger design, and teach a different pattern, with no answers.

## Goal

Produce three documents that another engineer could use:

1. `patterns-guide.md` — a short agentic patterns guide built from your projects.
2. `review-refund-agent.md` — a written review of the design below.
3. `teaching-notes.md` — the plan and the results of teaching one pattern to another person.

## Inputs

- Your 15.4 reference architecture and decision records, and your three projects (7.3, 12.3, 14.3).
- **Fallback if those are not usable:** use the synthetic "TicketBot" starter in `lab.md` section 0. Its numbers are made up. If you use it, say so at the top of your guide, and keep the numbers marked synthetic.
- Your lab files, for the shapes only. Do not copy the lab entry into the exercise.

## Part A — the guide

Write `patterns-guide.md`.

**Requirements**

1. Three to four pattern entries, each for a different pattern from the lesson's vocabulary. At least one must be a pattern you did **not** use in your lab.
2. Every entry has all of these fields: pattern name, what it is, when it fit, when it did not fit, a measured result (or the words "not yet measured"), a "do not use if" line with the simplest alternative, a link to a decision record, and a maturity label.
3. The guide opens with a short opening section that includes at least these two items: the definitions of "workflow" and "agent" in the vendor's terms, and the simplicity rule.
4. Published numbers are quoted only with their source and marked "not ours". Your own numbers say which project and how measured.
5. If you have never built a pattern, you may include it only with the words "not yet used here" and a link to the source. It may not be one of your three to four main entries.
6. A closing section called "Running it in production" with at least one line per entry, drawn from an incident or a limit you met (13.9, or a limit stated in your decision records). If you have none, say so in one line.
7. A line in the guide saying how many times you used each pattern (the lesson warns that three projects are thin evidence).
8. At most about three pages.

## Part B — the review

Here is the design to review. It was made up for this exercise.

```text
Design: Refund helper
A support agent handles customer refund requests from start to finish. For
every incoming message, including questions like "what time do you open?", it
starts three subagents. Each subagent is told: "check policy". The agent then
reads the order with lookup_order(path), where path is a relative file path
such as "orders/123.json". It decides the amount, and calls
issue_refund(order_id, amount_text) to pay the customer, then emails them.
The agent keeps going until it decides the case is closed. The agent is built
on a framework that writes the prompts for us. We have not read the
framework's code. We tried five requests and they all worked, so we plan to
launch on Monday. Cost should be fine.
```

**Requirements**

1. Before any comment, write at the top: is this a workflow or an agent, which pattern it is, and whether the number of steps is unpredictable.
2. Write labelled comments. Use `Required:`, `Optional:`, `Nit:` and `FYI:`. Each comment has a reason ("Why:") that is a fact, a measurement or a principle from your sources.
3. At least one `Good:` line, specific, not generic praise.
4. At least one comment written as a question, where you do not know the author's reason.
5. At least one `FYI:` that gives a published figure with its source and marked "not ours".
6. Comment on the design, never the author. No sentence addresses the author with a judgement.
7. Do not write a replacement design.
8. End with a verdict and the top required changes (no more than three).
9. Put one sentence at the end saying what you would do if the author disagreed with your top required change, using the steps from the lesson.

## Part C — the teaching session

Write `teaching-notes.md`.

**Requirements**

1. Teach **evaluator-optimizer**, or another pattern from your guide that you did not teach in the lab.
2. Plan: listener, one diagram (five boxes or fewer), one tiny example in three sentences from your own project, one restate prompt, one try-a-question prompt.
3. Run it with a real person if you can. If you cannot, use a stand-in listener and write "stand-in listener" at the top, and say what that cannot tell you.
4. Record what the listener got wrong, in their words or as close as you can, and at least two revision items.
5. Apply the revision items to `patterns-guide.md` and note which sentence you changed.

## Part D — two small tools in code (added 2026-11, deepening)

Write both from a blank file. Python 3, standard library only, offline, no key. They are learning prototypes. Do not copy the lab's scripts; the lab used embedded sample data, here you read files.

**D1. `review_check.py`.** Run as `python review_check.py REVIEW_FILE`.

Requirements:

1. Split the file into paragraphs on blank lines. Skip a title paragraph that starts with `Review of`.
2. Every other paragraph must start with one of: `Good:`, `Required:`, `Optional:`, `Optional (question):`, `Nit:`, `FYI:`, `Verdict:`. Report any that do not.
3. `Required:`, `Optional:` and `Optional (question):` paragraphs must contain a reason (the word "why", any case). Report any that do not.
4. A `Verdict:` paragraph must list between 1 and 3 top changes, written as `(1)`, `(2)`, and so on. Report any other count. Report a missing verdict.
5. Print one line per finding, then `N findings`. Exit code 0 for no findings, 1 for findings, 2 if the file is missing or the argument count is wrong (print a one-line message, no traceback).

Check it with this file, saved as `bad-review.txt`:

```text
Review of "Report mailer"

Good: the recipient list is read from a fixed file.

Required: add a send cap per run. Why: no cap means no cost or spam bound.

Nit: rename tmp.

Optional: consider a dry-run flag.

Verdict: not ready. Top changes: (1) send cap (2) approval before send (3) eval plan (4) logging.
```

Expected: exactly 2 findings (the Optional paragraph has no reason, and the verdict lists 4 changes), exit code 1. Then fix the file and expect `0 findings` and exit code 0.

**D2. `trial_stats.py`.** Run as `python trial_stats.py trials.json`. Input is a JSON object mapping a task name to a list of trial results (`1` or `0`).

Requirements:

1. Print the number of tasks and trials per task, the mean per-trial success, **pass@k** (share of tasks with at least one success) and **pass^k** (share of tasks where all k trials succeeded), where k is the trial count.
2. Print the names of tasks that never passed, with a note to read transcripts and check the grader.
3. Reject input where tasks have different trial counts, or any task has an empty list, with a one-line error and exit code 2.
4. Use `{:.2f}` formatting.

Check it with this `trials.json`:

```text
{"t1": [1,1,1,1], "t2": [1,1,0,1], "t3": [0,0,0,0], "t4": [0,1,0,0], "t5": [1,1,1,1]}
```

Expected numbers: 5 tasks, 4 trials each, mean 0.60, pass@4 0.80, pass^4 0.40, never passed: `t3`. Then change `t3` to `[0,0,1,0]` and check that pass@4 becomes 1.00 while pass^4 stays 0.40.

## Part E — mentoring and leadership documents (added 2026-11, deepening)

Write `leadership-notes.md` with these four items, from your own projects (or the TicketBot starter, marked synthetic).

1. **SBI.** Two feedback statements in Situation, Behavior, Impact form: one positive, one about a behaviour that needs to change, each with an intent question for the second. No trait words.
2. **A mini design doc outline** (1 to 3 pages in real life; here only the section headings with one line each) for a change you would make to one of your projects: context and scope, goals, at least one real non-goal, the design with a trade-off, an alternative considered, and cross-cutting concerns. Then one sentence saying whether this change needs an RFC-style process, and why or why not.
3. **A blameless postmortem paragraph** for a real or synthetic agent incident: what happened, contributing causes (no person named), two action items about process.
4. **A STAR outline** for an R9 story, with percentages for Situation, Task, Action and Result as a rough guide, "I" in the Action, and a number in the Result (or "not measured").

## Constraints

- No code in Parts A, B, C and E. Plain text in Markdown. Part D is code.
- No real secrets, no real customer data, no private company names. Use your own projects only in general terms if they are private.
- Do not invent numbers. A blank "Measured" line is better than a guessed one.
- Do not use the lab's wording for your entries.
- Do not read `solution.md` until you have graded yourself with `rubric.md`.

## How to check it works

You cannot run these documents, so check them like a reader.

1. **The cold read.** Give the guide to someone who did not work on your projects, or read it yourself tomorrow morning. Can they pick a pattern for a new case, and can they tell when not to use it? If not, an entry is missing "when it did not fit" or "do not use if".
2. **The link check.** Every "Decision record" field points to a real record with a matching number. Every linked record has a status that is not "superseded". If it is superseded, update the entry.
3. **The number check.** Mark every number in your guide and review as "ours" or "published". Find its source or project for each one. Delete any you cannot place.
4. **The label check.** Count your review comments and count your labels. They must be equal.
5. **The author check.** Read the review as the author would. Is any sentence about the person? Does any comment tell them what to build instead of what is wrong?
6. **The verdict check.** Could the author tell, from the last five lines alone, whether they may build and what to do first?
7. **(added 2026-11, deepening)** Run both Part D scripts on the test inputs above and compare with the expected results. Run `review_check.py` on your own `review-refund-agent.md` too, and fix what it finds (or explain why a finding is a false positive).
8. Grade yourself with `rubric.md`.
