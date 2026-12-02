# 15.5 Rubric — grade your own exercise

Use this on `patterns-guide.md`, `review-refund-agent.md` and `teaching-notes.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line in your documents that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | The guide has 3 to 4 main entries, each for a different pattern, and each has all eight fields | Count them and the fields |
| M2 | Every entry has a "did not fit" line (or an honest "not seen here") and a "do not use if" line naming the simplest alternative | Read each entry |
| M3 | Every number is marked as yours (with project and method) or published (with source and "not ours"). No unmarked numbers. No invented numbers | The number check in the exercise |
| M4 | Every "Decision record" field names a real record of yours (or a TicketBot one if you used the fallback and said so) | The link check |
| M5 | The guide opens with the workflow and agent definitions and the simplicity rule | Read the first section |
| M6 | The review starts with a workflow-or-agent call, the pattern, and whether steps are unpredictable | Top of the review |
| M7 | The review finds at least 4 of the 6 key flaws (F1 agent where a workflow fits, F2 no iteration cap, F3 no human approval before the refund, F4 no evaluation plan, F5 unbounded cost, F6 vague subagent instructions) | Tick each flaw you named |
| M8 | Every review comment has a severity label and a "Why" that is a fact, measurement or principle | Count comments and labels |
| M9 | The review has at least one specific `Good:` line, one question, and one published figure marked "not ours" | Find each |
| M10 | The review ends with a verdict and no more than three top changes, and one sentence on what to do if the author disagrees | Last lines |
| M11 | No sentence in the review judges the author, and there is no replacement design | Read as the author |
| M12 | Teaching notes have a plan, a listener (or "stand-in listener" flagged), a restate, a try-a-question, what the listener got wrong, and at least two revision items. The outcome is fully met only with a real person. If you used a stand-in, record it as a gap and repeat the session with a person later | Read the notes |
| M13 | At least one revision item was applied to the guide, and you can name the changed sentence | Compare before and after |
| M14 | No real secret, customer data or private company detail appears in any file | Search your files |
| M15 (added 2026-11, deepening) | `review_check.py` runs on `bad-review.txt` and reports exactly the 2 expected findings with exit code 1, then 0 findings after the fix; it prints a one-line message and exits 2 on a missing file | Run it |
| M16 (added 2026-11, deepening) | `trial_stats.py` prints mean 0.60, pass@4 0.80, pass^4 0.40 and `t3` as never passed on the given file, and rejects unequal trial counts | Run it |
| M17 (added 2026-11, deepening) | `leadership-notes.md` has two SBI statements with observable behaviour, a design-doc outline with a real non-goal, a postmortem paragraph with no person named, and a STAR outline with "I" in the Action | Read each against the lesson's 3.7, 3.8, 3.10 and 5.6 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 30 (Q13 to Q15 added 2026-11, deepening).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Evidence | Every entry names one of your projects and a decision record. The entry says how many times you used the pattern |
| Q2 | Honesty | At least one entry is "not yet used here" or "not yet measured". No pattern is oversold |
| Q3 | Usefulness | A reader who has not seen your projects can pick a pattern for a new case from the guide alone |
| Q4 | Length | The guide is about three pages or fewer, in plain full sentences |
| Q5 | Production notes | Each entry has a "running it in production" line from a real limit or incident, or you say you have none |
| Q6 | Review severity | Severity matches the risk. Money changes and missing caps are `Required:`. Style points are `Nit:` or `Optional:` |
| Q7 | Review reasons | No "Required" rests on "I prefer" or "we usually" |
| Q8 | Mentoring tone | Questions come before orders where the author's reason is unknown. The fix is left to the author |
| Q9 | Extra flaws | You also caught one or more of: framework hides prompts, relative path, free-text amount, no tracing |
| Q10 | Verdict quality | The verdict follows from the findings (many Required items means not ready), and the top changes are the most important ones |
| Q11 | Teaching quality | The try-a-question has a case where the right answer is "no". "Got wrong" is specific, not "none" |
| Q12 | Closing the loop | A flaw you found in the review became a "do not use if" line, or a listener error became a clearer sentence |
| Q13 (added 2026-11, deepening) | Tool quality | Both scripts handle bad input without a traceback, use exit codes as specified, and have a short comment or usage note on what they cannot judge (reason quality, statistical meaning) |
| Q14 (added 2026-11, deepening) | Feedback quality | SBI behaviour lines are observable (no "careless", "lazy", "always"); the intent question is open, not leading |
| Q15 (added 2026-11, deepening) | Leadership honesty | The STAR Result has a number or says "not measured"; the postmortem action items are about process; you did not use DORA numbers as a personal score |

**Reading your score:** 24 to 30 with all must-haves is strong. 16 to 23: fix the zeros. 15 or below: redo the lesson sections that match your zeros.

---

## 3. Gaps to look for

Write down every gap you find. An honest list of gaps is worth more than a high score.

### Architecture (how the documents fit together)

- Does the guide link to decision records, and do the records still say "accepted"? A link to a superseded record means the entry is out of date.
- Is the guide a copy of the vendor table with your name on it?
- Are explanations kept only in the review file? The lesson says they should live in the guide or the design.
- Is there a place where reviews and teaching feed back into the guide, or are they dead ends?
- Does the guide's first advice recommend complexity? It should recommend the simplest design first.
- Does any entry blur "workflow" and "agent"?

### Code (here: the quality of the writing)

- Comments with no label, so the author cannot tell what blocks the design.
- Labels with no reason.
- A `Required:` comment with a reason that is a preference.
- A review that rewrites the design for the author.
- A review with no verdict, or a verdict with eight top changes.
- Pattern names used without a definition.
- An entry with only positive consequences.
- Teaching notes that record "went well" and nothing the listener got wrong.

### Security

- A real key, name, customer record or private design pasted into any file.
- A review of a design that fails to ask about approval before a state-changing tool, or about untrusted content in tool results. (Approval before writes is content team's advice, not a source's statement.)
- A guide entry that recommends giving an agent write access without a human check or a cap, with no warning.
- Private project details in a guide that other people will read. Describe them in general terms.
- Sharing a stand-in session transcript that holds private material.

### Performance (cost and speed, and your own time)

- A cost line missing from a multi-agent entry.
- Published figures (4x, 15x) used as if they were your own measurements.
- A review that does not ask whether the task's value justifies the cost.
- A guide so long that no one reads it.
- Endless review rounds with new small points each time. Ask: is it definitely better than what exists?
- A disagreement left open instead of the consensus, meeting, record and escalation steps.
- A teaching session that takes an hour for one idea.

### Gaps to look for, added 2026-11 (deepening)

**Architecture**

- A never-rule that exists only as prompt text, or whose only enforcement is a `prompt` or `agent` hook.
- A design doc with no alternatives considered, or with a negated goal listed as a non-goal.
- A disagreement across teams with no escalation path or no single writer for the proposal.

**Code**

- `review_check.py` that counts lines instead of paragraphs, or crashes on a missing file.
- A stats script that accepts unequal trial counts, so pass@k and pass^k are not comparable.
- A stats script that reports a 0% task as "the agent cannot do it" with no note to check the task and grader.

**Security**

- A real settings file, token or private path pasted into notes. Use synthetic data.
- A postmortem or STAR story that names a real colleague or private incident detail.
- A config check that is taken as proof of safety; it checks shape only.

**Performance**

- Quoting pass@k alone for a customer-facing agent that users expect to work every time; pass^k is the score for that case, and pass@k is for a tool where one success is enough (evals page).
- DORA numbers set as a goal, which invites gaming.
- A prompt change approved with no eval diff and no transcript reading.

---

## 4. After grading

1. Fix every must-have gap.
2. Pick your two worst quality scores and fix them.
3. Write three lines: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
