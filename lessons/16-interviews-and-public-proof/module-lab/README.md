Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 16: one full mock interview loop in a single sitting

## Goal

You sit one full mock interview loop, alone, in one sitting. It has three rounds:

1. A coding round.
2. A system design round.
3. A project deep-dive.

You score each round against its rubric. You also write a small scoring program first, so the pass rules are fixed before you see your own scores.

This lab comes from the Lab 16 row in `curriculum/TOPICS.md`: "One full mock interview loop in a single sitting: a coding round, a system design round and a project deep-dive, each scored against its rubric". Needs 16.1 to 16.3. Estimated 3 hours.

## Gap analysis extension

`curriculum/GAP_ANALYSIS.md`, section 8, Step 6 ("Extend module labs"), lists extensions for Labs 2, 4, 5, 10 and 13 only. Lab 16 has no extension listed, so none is added here.

## What it combines

| Topic | What this lab takes from it |
|---|---|
| 16.1 Python coding interviews | The six-step routine, the fake client, the loop, the broken-loop fix, retry with an injected sleep. See `../16.1-python-coding-interviews/lesson.md` and `resources.md` in that folder. |
| 16.2 Agentic system design | The 40-minute plan, the seven steps, the scoring checklist I. See `../16.2-agentic-system-design/lesson.md` and `resources.md`. |
| 16.3 Mock interviews | One question at a time, the four-part answer, the five-criterion rubric, the pass mark, `INTERVIEW_NOTES.md`. See `../16.3-mock-interviews/lesson.md` and `resources.md`. |

Earlier work that the lab reuses, and where the fallback is:

| Earlier work | Used for | Fallback in `starter.md` |
|---|---|---|
| 2.2 tool use and the hand-written loop | Names in the coding round (`run_tool`, `MAX_TURNS`, `messages`) | Section 1 (`fake.py`) and section 2 (`base.py`) |
| 1.4 async code | The injected `sleep` in the retry problem | Section 2 (`base.py` needs no async) and the retry spec in `lab.md` |
| 15.4 decision records and the three projects | Evidence in the design round | Section 5 (three invented decision records) |
| Your `DECISIONS.md` from Projects 1 to 3 | Evidence in the deep-dive | Section 4 (an invented project, "TicketBot") |
| Lab 10 attack | Security question S1 | Section 6 (S1-fallback) |
| Lab 13 planted failure | Production question P1 | Section 6 (P1-fallback) |
| `INTERVIEW_NOTES.md` | Recording each answer | Section 7 (the columns) |

Topic 16.4 (public proof) is not part of this lab. Nothing here is published or pushed.

## Prerequisites

- Topics 16.1, 16.2 and 16.3 read.
- Python 3.11 or newer. `asyncio.timeout` needs 3.11. (16.1 lesson, header and section 7.)
- Standard library only. You need no install.
- A timer, such as the one on your phone.
- Ideally your own `DECISIONS.md`. If it is not usable, use the invented project in `starter.md`. Evidence from an invented project is practice only. It is not real evidence.

## Setup

1. Make a folder called `lab16`. Keep it outside any repository you plan to publish.
2. Copy `fake.py` and `base.py` from `starter.md` into it.
3. No environment variables are needed for the default route.
4. Optional route only: if you use Claude as the interviewer through the API, the key goes in the environment variable `ANTHROPIC_API_KEY` (topic 2.1). Never write the key in a file. This lab gives no code for that route.

## Time

About 3 hours. These are estimates, not measurements.

| Part | Minutes |
|---|---|
| Setup and the scoring program | 25 |
| Coding round, with scoring | 65 |
| System design round, with scoring | 55 |
| Project deep-dive, with scoring | 45 |
| Report | 10 |

You can split the sitting if you must. Do not look at `solution.md` between rounds.

## Cost

The default route costs nothing. No model call is made. The coding round uses a fake client. The design round and the deep-dive are written answers that you score yourself. (16.1 lesson, cost note; 16.3 lesson, cost note.)

If you choose to have Claude play the interviewer through the API, it costs normal model usage. No prices were checked for this lab, and no model is named. Before you start, set yourself a limit. The content team suggests a small amount, such as 5 USD. That figure is a suggestion, not a fact from the docs. Stop when you reach it. The local route is to use the printed follow-ups in `starter.md`.

## Files

- `lab.md`: the milestones.
- `starter.md`: fallback starters and synthetic data.
- `solution.md`: reference design and code. Read it last.
- `rubric.md`: how to grade your own lab.
