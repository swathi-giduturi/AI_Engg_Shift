# Lab 16 rubric: grade your own lab

This grades the lab, not your interview skill. Your interview skill is graded by the scoring program and the round rubrics in the lessons. Be strict. If you are unsure, give yourself the lower mark.

The pass rules for the coding and design rounds are set by this lab, not by a source. The deep-dive pass mark is from `../16.3-mock-interviews/lesson.md`, section 3.5.

## Must-have

All of these must be true. One miss means the lab is not done.

- [ ] `score.py` exists. It validates input, applies the three round rules, collects all reasons, and enforces "lower, never raise".
- [ ] `test_score.py` passes. It covers a zero on `works`, a Weak problem, `final_scores` both ways, and bad input.
- [ ] The scoring program was written before any round was scored.
- [ ] `loop.py` and `test_loop.py` exist. The tests cover two calls in one reply with one unknown tool, the turn cap, `max_tokens`, and a bad tool input. All pass.
- [ ] The loop answers every `tool_use` block, sets `is_error` on failure, appends the assistant message then one user message, and has a turn cap.
- [ ] `broken.py` was read, its six faults were written down with the rule each breaks, and `fixed.py` fixes it.
- [ ] `retry.py` and `test_retry.py` exist. The sleep is injected, a 400 is not retried, and the waits are 0.5 then 1.0.
- [ ] `round1_notes.md` shows the six routine steps with minute marks for each problem.
- [ ] `round2_design.md` has all five headings with minute marks, a drawn sketch, a named pattern, a stopping condition, five failure modes with detection, an evaluation plan, security, cost and evolution.
- [ ] The design says whether multi-agent fits, and checks the poor-fit list.
- [ ] Three boxes are defended with a simpler alternative and evidence.
- [ ] Six deep-dive questions were answered, each with the four parts, and each scored before the fact list was opened.
- [ ] Six rows were added to `INTERVIEW_NOTES.md`, each with a specific thing to improve.
- [ ] `scores_first.json` and `scores_checked.json` exist. No checked score is higher than its first score.
- [ ] `lab16_report.md` has the program's verdicts and a plan for any failed round.
- [ ] No file in `lab16` holds a key, a real customer name or real company data.

## Quality

Each item is worth one point. Count them. Twelve or more is good.

1. Every function in `score.py` is short and has one job.
2. The pass marks sit in one dictionary.
3. Error messages say what was wrong and what is allowed.
4. Tests use precise asserts, such as the exact waits `[0.5, 1.0]`, not just "no error".
5. The loop returns the stop reason, so the caller can tell a capped or cut-off run from a finished one.
6. The loop and the retry function can both be written from memory in the time given.
7. The fault list for `broken.py` was written before any fix.
8. The fix order was stated: message shape, then every block answered, then the exits.
9. The design starts from the simplest design and names the pattern.
10. Every number in the design is marked as assumed, own, or from a named source.
11. Published figures are attributed ("Anthropic reports"), never claimed as your own.
12. At least one default box was removed, with a reason.
13. Each deep-dive answer names a rejected alternative and a cost.
14. The MCP answers name a protocol version.
15. "What to improve" entries are specific, not "be clearer".
16. The report names a weakest criterion for each round from the numbers.

## Gaps to look for

### Architecture

- Rounds mixed in one file, so scores for different rounds cannot be told apart.
- Pass rules scattered through code, or edited after seeing scores.
- A design that starts with several agents and no reason why one agent or a workflow would fail.
- No stopping condition on an agent box.
- No estimate, or estimate numbers with no stated assumptions.
- Failure modes named with no way to detect them.
- An evaluation plan that checks the path and not the end state.
- A deep-dive that recites an article and has no sentence that starts "In my project".
- No plan for a failed round.

### Code

- A loop that exits only on `end_turn`, or has no cap.
- `results.append` inside the `try`, so a failed call gets no result.
- `tool_use_id` set to the tool name. Text before the `tool_result` blocks. Results with the `assistant` role.
- Tests that pass only on the happy path.
- A retry that retries a 400, retries for ever, or uses `time.sleep` inside a coroutine.
- A real sleep inside the retry test, so the test is slow.
- `score.py` that treats a missing criterion as zero instead of raising.
- A scoring program that lets a score be raised after checking.
- Trusting the fake client. It does not check message order, roles or ids. Faults 1 to 3 in `broken.py` do not raise there. You must read `last_messages`.

### Security

- A key written in any file. Keys belong in `ANTHROPIC_API_KEY` or another environment variable, never in a file.
- Real company or customer data used in place of synthetic data.
- A design with no statement about untrusted text in tool results, such as a diff or a ticket body.
- A design where the agent can post or act with no approval step and no limit.
- A security answer that cannot name an attack, a category or a second layer of defence.
- Sharing the answers publicly with employer detail in them. Nothing in this lab is published.

### Performance

- Time boxes ignored. The design ran past 40 minutes, or the coding problems past their limits.
- Coding answers that run independent tool calls one after another with no mention of running read-only calls together. Say it as a next step. Do not add async to a one-call problem first. (16.1 lesson, section 7.)
- Retries or turns with no cap. Each one is another model call, so a cap is also a cost cap.
- Retry wrapped around the SDK on top of the SDK's own retries, so attempts multiply.
- A design that gives agent or multi-agent cost to every item with no estimate of the token multiplier.
- A mock round done without a timer, so the real pressure was never practised.

## How to read the result

- All must-haves and 12 or more quality points: the lab is complete and well done.
- All must-haves and fewer than 12: complete, but go back over the quality items you missed.
- Any must-have missing: finish it before you move on.
- Any gap above that you can find in your own files: write it in `lab16_report.md` as a fix.
