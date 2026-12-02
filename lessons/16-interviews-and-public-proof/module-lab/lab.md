Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 16 milestones

You build and run this yourself. Hints are not answers. The reference is in `solution.md`. Read it last.

Short names: "16.1 lesson" is `../16.1-python-coding-interviews/lesson.md`. "16.2 lesson" is `../16.2-agentic-system-design/lesson.md`. "16.3 lesson" is `../16.3-mock-interviews/lesson.md`.

Cost: none on the default route. See `README.md`.

## Ground rules for the whole sitting

- Use a timer for every timed part. Stop when it rings.
- Talk or write your reasoning as you go. A silent solution loses points on the routine.
- Write your first scores before you check any fact list or `solution.md`.
- After checking, you may lower a score. You may never raise one. (16.3 lesson, section 4, step 8.)
- Never put a key or real company data in any file. Use synthetic data only.
- The pass rules for the coding and design rounds are set by this lab. They are not from a source. The deep-dive rules are from 16.3 lesson, section 3.5.

## Milestone 0: setup (5 minutes)

Requirements

- Folder `lab16` with `fake.py` and `base.py` from `starter.md`.
- `python3 --version` shows 3.11 or newer.

How to check

- In `lab16`, run `python3 -c "from fake import FakeClient, reply; from base import run_tool; print(run_tool('add', {'a': 2, 'b': 3}))"`. You should see `5`. This proves both files import and the dispatcher works.

## Milestone 1: the scoring program (20 minutes)

Build this first. Then the pass rules are fixed before you see your own scores.

Requirements

- File `score.py` with three functions:
  - `quality(points)`: returns "Weak" for 0 to 4, "OK" for 5 to 7, "Strong" for 8 to 10. (16.3 lesson, section 3.5.)
  - `check_round(name, items)`: returns `(passed, total, reasons)`.
  - `final_scores(first_items, checked_items)`: returns the lowered scores, and raises `ValueError` if any checked score is higher than the first score.
- A command line: `python score.py scores_first.json` prints one verdict line per round, then the reasons for each failure. With a second file, `python score.py scores_first.json scores_checked.json`, it first applies `final_scores`.
- The file format is in `starter.md`, section 8. Each item has an `id` and a `scores` dictionary. Each score is 0, 1 or 2.
- Round rules:

| Round | Criteria (each 0 to 2) | Pass needs |
|---|---|---|
| coding | works, rules, routine, failing_test, explain (3 problems, 30 points) | Total 21 or more. No problem below 5. No 0 on works. |
| design | clarify, estimate, simplest, failure_modes, evaluation, security, cost, defence (one design, 16 points) | Total 12 or more. No 0 on clarify. No 0 on simplest. |
| deep_dive | correct, decision, evidence, cost, follow_up (6 questions, 60 points) | Total 42 or more. No answer below 5 (Weak). No 0 on correct. |

- The deep-dive rule is the 16.3 pass mark: 42 or more, no Weak answer, no 0 on Correct.
- Bad input must fail loudly: an unknown round name, a missing or extra criterion, or a score that is not 0, 1 or 2 raises `ValueError` with a clear message.
- File `test_score.py` with plain `assert` tests (no install needed). At least:
  1. All 2s passes with 30 coding points.
  2. A high total with one 0 on `works` still fails, and the reason names it.
  3. A coding problem that totals 4 fails because it is Weak, even if the overall total is 21 or more.
  4. `final_scores` accepts a lowered score and rejects a raised one.
  5. An out-of-range score raises `ValueError`.

Hints

- Keep the rules in one dictionary at the top of the file. Do not scatter numbers through the code.
- Collect all failure reasons in a list. Do not stop at the first.
- A design item has a `min_item` of 0, so the "no problem below" rule never fires for it.
- Match items by `id` in `final_scores`.

How to check

- `python test_score.py` prints one `ok` line per test and no traceback.
- Save the example from `starter.md`, section 8, as `scores_first.json`. Run `python score.py scores_first.json`. You should see PASS for all three rounds, with 27, 13 and 54 points. Change one deep-dive `correct` value to 0 and run again. You should see FAIL for `deep_dive`, with the reason. That is the 16.3 rule that one 0 on Correct fails the round.

Why: the rule "lower, never raise" and the pass marks are easy to bend when you are tired and generous. Code does not bend. (16.3 lesson, section 7: self-scoring tends to be generous, in the content team's judgement.)

## Milestone 2: coding round (55 minutes, then scoring)

Use the six-step routine on every problem: restate, ask about edge cases, state the plan and its cost, write a first working version, test with one failing input, say what you would add with more time. (16.1 lesson, section 3.2.) Keep a file `round1_notes.md` with a minute mark beside each step.

### Problem A: the loop (30 minutes)

Prompt, as an interviewer would put it: "Write an agent loop. It must handle several tool calls in one reply, a failing tool, and it must never run for ever."

Requirements

- File `loop.py` with `run_agent(client, tool_defs, task, max_turns=5)`. Write it from a blank file. Import `MODEL` and `run_tool` from `base.py`.
- It returns a pair: the stop reason and the text.
- It answers every `tool_use` block, pass or fail.
- It stops at the turn cap and says so.
- File `test_loop.py` with plain asserts and the fake client. At least these tests:
  1. One reply with two `tool_use` blocks, one of them an unknown tool name, then an `end_turn` reply.
  2. A script that never stops asking for tools, with `max_turns=2`.
  3. A reply with `stop_reason` of `max_tokens`.
  4. A tool that fails because of bad input.

Hints

- What does the loop do with any stop reason other than `tool_use`? (16.1 lesson, section 3.4, table.)
- Where does the `results.append(...)` line sit relative to the `try`?
- What goes in `tool_use_id`? What goes in the assistant message, and what in the user message?
- A script that is too short raises `IndexError` in the fake. What does that tell you?

How to check

- Test 1: the call returns `("end_turn", "The sum is 5.")` for the 16.1 script. The last user message in `client.messages.last_messages` holds two `tool_result` blocks: `t1` with content `5`, and `t2` with `is_error` true. (The content team expects this. It is not measured. 16.1 lesson, Sample 2.)
- Test 2: returns `("max_turns", "")`, and one scripted reply is left unused.
- Test 3: returns `("max_tokens", ...)` with the partial text.
- Test 4: the result has `is_error` true and a message that says what went wrong.
- Also check by reading `last_messages`: the message before the results is `assistant`, and the results message is `user` with no text before the `tool_result` blocks. The fake does not enforce these rules, so you must look. (16.1 lesson, Sample 6 note.)

### Problem B: fix the broken loop (10 minutes)

Requirements

- Copy `broken.py` from `starter.md`, section 3.
- Run the two scripts described there. Write down what you see.
- In `round1_notes.md`, list every fault you find. For each, name the rule it breaks and what would happen against the real API.
- Write the order in which you would fix them, and say it out loud.
- Fix the code in `fixed.py`. Run it on the same two scripts.

Hints

- Use the fixing order from 16.1 lesson, section 5, Sample 6: message shape first, then every block answered, then the exits.
- Inspect `last_messages` for the shape faults. The fake will not raise a 400.
- Look at the `while` condition and think about what happens on `max_tokens`.

How to check

- With the max_tokens script, the broken loop does not return an answer. It asks the model again and the fake raises `IndexError`. The fixed loop returns the stop reason.
- Your fault list has six items. Each one maps to a rule in 16.1 lesson, section 3.4 to 3.5.
- In the fixed version, the user message holds `tool_result` blocks only.

### Problem C: retry with backoff (15 minutes)

Prompt: "Write a function that calls an unreliable async function. Retry on rate limits and server errors. Do not retry bad requests. Make it testable."

Requirements

- File `retry.py` with `ApiError` (carries `status_code`), `is_retryable(exc)` and `async call_with_retry(call, max_attempts=3, base_delay=0.5, sleep=asyncio.sleep)`.
- Retry timeouts and the codes 408, 409, 429 and 5xx. Never retry a 400.
- Waits double: 0.5, then 1.0.
- The sleep function is a parameter, so a test does not wait.
- File `test_retry.py` with at least four tests: retry then succeed, a 400 is not retried, attempts run out, and a `TimeoutError` is retried.
- In `round1_notes.md`, write what you would add with more time: jitter, a cap on total time, reading `retry-after`. Say why you did not add them. (16.1 lesson, Sample 4, "What this prototype leaves out".)

Hints

- Never use `time.sleep` inside a coroutine.
- A bare `raise` re-raises the same error. When do you want that?
- Your fake sleep is an `async def` that appends the wait to a list.

How to check

- For the outcomes `[429, 500, "ok"]` the result is `ok` and the recorded waits are `[0.5, 1.0]`. (Expected, not measured. 16.1 lesson, Sample 4.)
- For `[400, "ok"]` the call raises at once and the recorded waits are `[]`.
- For three 503 errors, the call raises after two waits.

Why: the SDK retries by default up to two times, on connection errors, timeouts, 408, 409, 429 and 5xx. Your function copies that policy for your own tools. (16.1 lesson, section 3.7.)

### Score the coding round (10 minutes)

For each of A, B and C, write five numbers, 0 to 2 each, into `scores_first.json` under `coding`.

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| works | Tests fail or the code crashes. | The happy path passes. One required behaviour is missing. | All your tests pass and match the "how to check" lines. |
| rules | Two or more rule breaks from the lesson lists. | One rule break. | None. |
| routine | Two or fewer of the six steps are in your notes. | Three to five steps. | All six. |
| failing_test | No failing-input test. | A failing input is tested but the assert is loose. | A failing input is tested with a precise assert. |
| explain | Your notes have no reasoning. | Reasoning for some blocks. | One sentence of reasoning before each block. |

Then check against the lesson lists: 16.1 lesson, section 3.4 to 3.7 and the Sample 6 table. Lower anything that was too generous. Save a copy as `scores_checked.json` with the lowered numbers. Never raise.

## Milestone 3: system design round (55 minutes, then scoring)

Prompt: "Design a code review agent." (One of the practice prompts in 16.2 lesson, section 9.) Do not use the support triage example from the lesson.

Requirements

- File `round2_design.md`. Use the 40-minute plan from 16.2 lesson, section 4.1 and put a minute mark on each heading:
  1. Clarify, about 5 minutes.
  2. Estimate, about 5 minutes.
  3. Sketch, about 10 minutes. Stop sketching at about minute 20.
  4. Deep dive, about 10 minutes. Stop at about minute 30.
  5. Trade-offs, failures, evaluation, evolution, about 10 minutes.
- Clarify: at least four questions, each with an assumed answer written down. The answers must say what the system may do without a person.
- Estimate: round numbers, every assumption written. Apply the 4 times and 15 times token multipliers, and say they are one vendor's historical numbers. No prices (none are in the sources).
- Sketch: a Mermaid diagram or a photo of a paper drawing. Name the pattern. Draw the simplest design first. Give every agent a stopping condition.
- Say whether multi-agent fits. Check the task against the poor-fit list: shared context, many dependencies, most coding tasks, low-value tasks.
- Deep dive on one or two parts: tools (minimal set, mistake-proofing), context (one named technique), or state (checkpoints).
- Name five failure modes: hallucination, prompt injection, provider outage, embedding drift, multi-tenant isolation. For each, say how you detect it, using your own projects where you can.
- Evaluation: about 20 real queries, an LLM judge with a rubric, the end state not the path, human testing kept.
- Security and cost: one paragraph each.
- Evolution: A/B prompt tests, evaluation gates, gradual model migration.
- Defence: pick three boxes. For each, write the simplest thing that could replace it, why you did or did not replace it, and one piece of evidence from your 15.4 records or projects. Use `starter.md`, section 5 if you have none.
- Remove at least one default box from the eight-layer list, with a reason. (16.2 lesson, section 5, step 3: removing a default box with a reason is a good sign.)

Hints

- Read your own `round2_design.md` aloud once. If a box has only "best practice" as its reason, it fails the defence.
- Tool results can carry untrusted text. Say where that enters your design. (16.1 lesson, section 6, Security.)
- Treat quoted numbers as someone else's. Say whose.

How to check

- Count your headings. All five are present with minute marks.
- Count your boxes. Each has a reason and a simpler alternative.
- Every number is either assumed (marked) or from your own runs (named) or from a source (named).

Score the design round

Write eight numbers, 0 to 2 each, under `design` in `scores_first.json`, one per criterion in the milestone 1 table. The checklist is checklist I from 16.2 lesson, section 6.2, plus the defence.

| Criterion | 2 means |
|---|---|
| clarify | Four or more questions, answers assumed aloud, and one answer decided workflow or agent. |
| estimate | Load and tokens with stated assumptions and the multipliers. |
| simplest | Simplest design drawn first, pattern named, complexity added only with a reason. |
| failure_modes | All five named, each with a detection method. |
| evaluation | All four evaluation points are stated. |
| security | Injection and the approval or limit on actions are covered. |
| cost | A cost or latency trade-off is stated as a first-class constraint. |
| defence | Three boxes defended with a simpler alternative and evidence. |

Score 1 when it is partly there, 0 when it is missing. Then check against 16.2 lesson, section 3 to 6. Lower, never raise. Update `scores_checked.json`.

## Milestone 4: project deep-dive (45 minutes, then scoring)

This is a round of six questions for the Agentic AI Engineer role: M1, M2, A2, C1, S1 and P1. The cards are in `starter.md`, section 6.

Requirements

- Open your own `DECISIONS.md` for a few minutes beforehand. Close it before you answer. If it is not usable, use `starter.md`, section 4.
- Put the six cards face down. Draw one at a time.
- For each question:
  1. Answer in four parts: decision, rejected alternative, evidence, cost. About two to three minutes. Type it into `round3_answers.md`, or speak it and note it.
  2. Take the printed follow-up and answer it.
  3. Write five numbers, 0 to 2: correct, decision, evidence, cost, follow_up. Write them before you look at any fact list.
  4. Now open the fact list for that question in 16.3 lesson, section 6. Lower any score that was wrong. Lower Correct to 0 if a technical statement was wrong.
  5. Add a row to `INTERVIEW_NOTES.md`: date, topic, question, Weak, OK or Strong, and one specific thing to improve.
- Use only your own measured numbers as results. For published figures, say "Anthropic reports". (16.3 lesson, section 3.4.)
- For M1 and M2, name the MCP protocol version you built against. (16.3 lesson, section 6.1.)
- For A2, check the task against the four poor-fit questions before you answer.
- For S1 and P1, use your own Lab 10 and Lab 13 work. If those are not done, use the fallbacks.
- Do not bluff. If you did not verify something, say "I have not verified that; I would check the spec". (16.3 lesson, mistake 10.)

Hints

- Write one line per area before the round naming the project decision you will start from. Start each answer there. (16.3 lesson, mistake 1.)
- If your answer has no sentence that starts "In my project", Evidence is 0.
- Do not read ahead to the next card.

How to check

- Six rows in `INTERVIEW_NOTES.md`, each with a specific improvement.
- Six items under `deep_dive` in `scores_first.json`, with ids M1, M2, A2, C1, S1, P1.
- No score in `scores_checked.json` is higher than in `scores_first.json`.

## Milestone 5: verdicts and report (10 minutes)

Requirements

- Run `python score.py scores_first.json scores_checked.json`. It applies the lowering rule and prints a verdict for each round.
- Write `lab16_report.md` with:
  - A table: round, total, verdict.
  - Your weakest criterion in each round, from the numbers.
  - For each failed round, the lesson section to reread and a new prompt or new questions for the repeat. For the deep-dive, the repeat uses different questions from the bank in 16.3 lesson, section 6. For the design round, use another practice prompt: support triage, enterprise knowledge agent or QA platform.
  - One sentence: what you will change in the way you practise.
- Check that no file in `lab16` holds a key, a real customer name or real company data.

How to check

- The program exits with code 0 only if all three rounds pass.
- If a round fails, that is a normal outcome. Do the repeat on another day. A failed mock round is not a failed lab. The lab is done when all three rounds are sat, scored and recorded, and the report is written.
- If any area scores Weak twice, stop the rounds and go back to that module's lesson and lab. (16.3 lesson, section 7.)

## Done when

- `test_score.py`, `test_loop.py` and `test_retry.py` all pass.
- `fixed.py` fixes the broken loop.
- `round2_design.md`, `round3_answers.md`, `INTERVIEW_NOTES.md` rows and `lab16_report.md` exist.
- `scores_first.json` and `scores_checked.json` exist, and the program gave a verdict.
- Then read `solution.md`, and use `rubric.md` to grade the lab itself.
