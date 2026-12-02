# 15.4 Exercise — your reference architecture, and a linter you write

**Time:** 3 to 4 hours. **Cost:** none. No API key, no model call, no cloud account.

You will write two things:

- **Part 1 (the document).** A reference architecture for agents in a large company, with quality requirements and decision records, using evidence from **your three projects**.
- **Part 2 (the code).** `reflint.py`, written from a blank file, that checks the Part 1 folder against the lesson's rules.

**Part 3 (added 2026-11, deepening)** extends both with availability, tenancy, release and threat material. It is at the end of this file and adds about 2 hours. Do Parts 1 and 2 first.

This is different from the lab. The lab used synthetic evidence and a checker you typed. Here you use real evidence, and you write a stricter checker yourself. Do not copy the lab's `check_adr.py` without understanding it: this checker needs more.

If one of your projects is not usable, use its sample description in `MASTER.md` and label every invented number ASSUMED. ([lesson section 2](lesson.md))

---

## Goal

A folder `refarch/` that another team could read to build a similar agent system, where every claim is backed by evidence or labelled ASSUMED, and `python reflint.py refarch` ends with no FAIL lines.

## Folder layout (fixed)

```
refarch/
  evidence.md
  qr.md
  architecture.md
  glossary.md
  adr/ADR-001-<short-name>.md
  adr/ADR-002-....md
  ...
  adr.lock                 (created by reflint.py --lock)
reflint.py                 (next to refarch/, not inside it)
```

## Part 1 requirements — the document

1. **`evidence.md`.** At least 8 rows across your three projects. Each row has an ID, what was measured, the value, the project (`Project 1`, `Project 2` or `Project 3`) and where it is recorded (a report, a `DECISIONS.md` entry, a trace). Do not paste secrets, real customer data or internal hostnames. Use synthetic or redacted values.
2. **`qr.md`.** A table with the columns `ID | Pillar | Requirement (testable) | Evidence | Drives`, the same as lab Step 2. At least 6 requirements. Every pillar of the Azure five (Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency) is either covered or you say in `architecture.md` why not.
3. **Decision records.** At least 5 in `adr/`, using the lab's format (Status and Confidence lines, MADR headings from the lesson). All of these must be true across the set:
   - at least one record per project, using that project's evidence;
   - at least one record whose decision is **not to use multi-agent**, backed by evidence;
   - at least one pair where a newer record **supersedes** an older one, linked both ways;
   - every record has at least two considered options and at least one `- Bad:` consequence;
   - at least one record has Confidence `Low`, and the text says why;
   - no record is a design guide: link extra material instead.
4. **`architecture.md`.** Nine numbered layer headings (`## 1. ...` to `## 9. ...`), using the lesson's nine layers. Under each, one or more lines that start with `- Rule:`. Every rule cites an existing ADR id or says ASSUMED. Layer 9 (deployment) must come from your own module 13 work and say so, or say ASSUMED.
5. **`glossary.md`.** One name per pattern, other vendor names given once. Mark name-only matches as "near neighbour".
6. **Compliance.** Do not re-teach data handling. Link your 15.3 data-handling review from layer 4 or layer 5 (a path or a title is enough). If you have not done 15.3 yet, write `see 15.3 review (not yet written)` as a placeholder, or mark that rule ASSUMED, and come back to it after 15.3.
7. **Date.** Put today's date and the dates of the sources at the top of `architecture.md`. The lesson says the document goes stale.

## Part 2 requirements — `reflint.py`

Usage:

```bash
python reflint.py refarch            # check
python reflint.py refarch --lock     # record hashes of records (append-only check)
```

Use only the Python standard library. Print one line per problem:

```
FAIL C3 ADR-004-x.md: <your message>
WARN C8 ADR-005-y.md: <your message>
```

End with `PASS all checks` if there are no FAIL lines, otherwise a count of FAIL lines. Exit code 0 if no FAIL, otherwise 1. WARN lines do not change the exit code.

Checks. Each message must contain its code (C1 to C9), so that your tests can find it.

| Code | Level | Rule |
|---|---|---|
| C1 | FAIL | Each ADR has a first line `# ADR-nnn: ...` that matches its file name; a `Status:` line that is `Proposed`, `Accepted` or `Superseded by ADR-nnn`; a `Confidence:` line that is `Low`, `Medium` or `High`; and the headings Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome, Consequences. (Decision Drivers is optional in MADR. In this document it is required, because it carries the requirement links. State that this is a house rule in a comment.) |
| C2 | FAIL | At least two numbered options under Considered Options, and at least one `- Bad:` line under Consequences. |
| C3 | FAIL | Decision Drivers cites at least one `QR-n`, and every cited id exists in `qr.md`. |
| C4 | FAIL | Every row in `qr.md`: the Requirement is testable (see below); Evidence names `Project 1`, `Project 2`, `Project 3` or `ASSUMED`; Drives lists only ADR ids that exist, or says `none yet`. |
| C5 | FAIL | Supersession is linked both ways. If A says `Superseded by B`, B must exist and have a line `Supersedes: A`. If B has `Supersedes: A`, A must exist and say `Superseded by B`. |
| C6 | FAIL | Append-only check, using `adr.lock` (see below). |
| C7 | FAIL | `architecture.md` has the nine numbered headings in order, each with at least one `- Rule:` line, and each rule cites an existing ADR id or contains `ASSUMED`. A rule that cites an id that does not exist fails. |
| C8 | WARN | An ADR that no row in `qr.md` drives and that `architecture.md` never cites. (A decision nobody depends on needs a second look.) |
| C9 | FAIL | Any `.md` file in the folder contains text that looks like a secret: a string starting `sk-` followed by 16 or more letters, digits, `_` or `-`, or a line like `api_key = <12 or more characters>` (case-insensitive). The `sk-` must not be preceded by a letter or digit, so prose such as `risk-based-approval-gate` is not a match. |

**"Testable" in C4 (a heuristic).** A requirement passes if it contains a digit, or starts with `No`, `Every` or `Never`. It fails if it contains a vague word (`fast`, `secure`, `scalable`, `reliable`, `affordable`) and no digit. Say in a comment why this is only a heuristic.

**The lock (C6).**
- `--lock` records, for every ADR whose status is not `Proposed`, a SHA-256 hash of the file text **with the `Status:` line removed**, keyed by ADR id, in `adr.lock` (JSON).
- `--lock` never changes a hash that is already stored. A changed record reports FAIL C6 instead, and the old hash stays.
- In check mode (no `--lock`): a stored hash that no longer matches is FAIL C6. A locked record whose file is missing is FAIL C6. An Accepted record with no stored hash is WARN C6 ("run --lock").
- Why the Status line is left out of the hash: the only edit allowed on an accepted record is its status, when it becomes Superseded.

## Constraints

- Write `reflint.py` yourself, from a blank file. No AI-written copy, no external packages.
- Keep each check in its own function so that you can test it alone.
- A bad or unreadable file must produce a FAIL line, not a crash with a traceback. Test this with an empty ADR file.
- Never print the text that matched C9. Print the file name and the code only. (If the linter echoes a secret, the log now holds it.)
- Do not read any environment variable and do not open any network connection.

## How to check it works

**Part 2 — plant faults.** Copy your finished folder to `refarch_bad/` and make one change at a time. After each change, run the linter and confirm the expected line, then undo the change.

| # | Change in the copy | Expected |
|---|---|---|
| 1 | Delete one option from an ADR so only one is left | FAIL C2 |
| 2 | Change `Confidence: Low` to `Confidence: Sure` | FAIL C1 |
| 3 | Remove the Decision Drivers heading from one ADR | FAIL C1 |
| 4 | Cite `QR-99` in a Decision Drivers section | FAIL C3 |
| 5 | Change a requirement in `qr.md` to `The agent must be fast` | FAIL C4 |
| 6 | Set a Drives cell to `ADR-099` | FAIL C4 |
| 7 | In the superseding ADR, delete the `Supersedes:` line | FAIL C5 |
| 8 | Run `--lock` on the good copy, then change one word in the Decision Outcome of an Accepted ADR and run the check | FAIL C6 |
| 9 | Run `--lock`, then change only the Status line of an Accepted ADR to `Superseded by ADR-00x` (with the link in place) | no C6 failure |
| 10 | Delete the line `## 5. ...` heading from `architecture.md` | FAIL C7 |
| 11 | Add `- Rule: Use the best model.` with no ADR and no ASSUMED | FAIL C7 |
| 12 | Add the text `api_key = abcdefghijklmnop1234` to `evidence.md` | FAIL C9, and the key text is not printed |
| 13 | Make one ADR empty (0 bytes) | FAIL lines, no traceback |

Item 12 is a fake string. Never use a real key, even to test.

**Part 1 — the good folder.** `python reflint.py refarch` prints `PASS all checks`. A passing linter proves structure only. Then grade yourself with `rubric.md`, which covers whether the reasons are good.

## Hints (no solution)

- Start with a function `section(text, heading)` that returns the lines under a heading up to the next line that starts with `#`. Most checks need it.
- Parse the `qr.md` table by lines that start with `| QR-`. Split on `|` and strip each cell.
- Load all ADRs once into a dict keyed by id, and pass the dict to the checks that need it.
- For C5, write the forward check and the backward check as two small loops.
- For C6, hash the text after removing the first line that starts with `Status:`.

---

# Part 3 — platform extensions: threats, scenarios, release, throttling (added 2026-11, deepening)

**Time:** about 2 hours. **Cost:** none. No API key, no model call, no network. Python 3.8 or newer, standard library only. All vendor numbers in the lesson are examples as of 2026-11-27, not targets. Your values come from your projects, or are labelled ASSUMED. This part is different from lab Part F: there you typed finished programs; here you write the checker and the simulators from blank files.

## Part 3 goal

Add to `refarch/` the documents a platform team would need beyond the first five records, and add two programs that check and simulate them: `platform_check.py` and `throttle.py` (both next to `refarch/`).

## Part 3 requirements — documents

1. **Two or more records from the standard ADR set** (lesson 3.15): choose from gateway yes or no, tenancy isolation level, durable execution and idempotency approach, build vs buy vs Managed Agents, approval gates, data retention. They follow the same rules as your first five (two options, a `- Bad:` line, QR drivers that exist). At least one has Confidence `Low` and a decision that depends on a preview or beta product, and says so. At least one has a `Y-statement:` line (lesson 3.17) of the form: In the context of ..., facing ... we decided for ... to achieve ..., accepting ... (as one paragraph).
2. **`scenarios.md`.** At least two quality scenarios. Each starts with a heading `## QS-1`, `## QS-2`, and so on, and has six labelled lines: `Source:`, `Stimulus:`, `Artifact:`, `Environment:`, `Response:`, `Measure:`. Each `Measure:` contains a digit and a unit. Each scenario is linked to a requirement in `qr.md` by a line `Requirement: QR-n` (this seventh line is a house rule). One scenario must be a failure-path scenario (what happens when a dependency breaks, with a probe or fallback).
3. **`threats.md`.** A table with the columns `ID | Risk | Layer | Mitigation`, with exactly the ten rows ASI01 to ASI10, in order. `Layer` is a number from 1 to 9 or `none`. `Mitigation` is an existing ADR id or the word `OPEN`. Use the risk names from lesson 3.12 only; the lesson gives no definitions, so do not invent any. Leave a row `OPEN` if no record mitigates it.
4. **`release.md`.** The release record for one of your three projects, as lines `model:`, `prompt:`, `tools:`, `config:`, `retires:` and `checked:`. `retires:` is either a date `YYYY-MM-DD` taken from the Claude deprecations page, or the words `none listed on YYYY-MM-DD` with the date you looked. `checked:` is the date you read the page. Do not guess a date. Layer 9 of `architecture.md` now cites this file and says what your module 13 work did, or ASSUMED.
5. **Link, do not repeat, 15.3.** Any tenancy or retention record links the 15.3 data-handling review.

## Part 3 requirements — `platform_check.py`

Usage:

```bash
python platform_check.py refarch --today 2026-11-27
```

Same output format as `reflint.py` (`FAIL C10 ...`, `WARN C10 ...`, final `PASS all checks` or a FAIL count, exit code 0 or 1). `--today` is optional and defaults to the real date; it exists so that your tests are repeatable.

| Code | Level | Rule |
|---|---|---|
| C10 | FAIL | `threats.md` has exactly the rows ASI01 to ASI10, once each, in order; `Layer` is `1` to `9` or `none`; `Mitigation` is `OPEN` or cites only ADR ids that exist in `refarch/adr/`. |
| C10 | WARN | One line per `OPEN` row: it must be listed as an open risk (arc42 section 11). |
| C11 | FAIL | `scenarios.md` has at least two `## QS-n` blocks; each has all six labels at the start of a line, a `Requirement: QR-n` line, and its `Measure:` contains a digit. |
| C12 | FAIL | `release.md` has non-empty `model:`, `prompt:`, `tools:`, `config:`, `retires:` and `checked:`; `retires:` is a real calendar date or `none listed on <date>`; a date in the past, or 7 days or fewer from `--today`, is a FAIL. |
| C12 | WARN | `retires:` is 8 to 60 days from `--today`. (Both thresholds are your own, ASSUMED. Say so in a comment.) |
| C13 | FAIL | Any ADR with a `Y-statement:` line (the paragraph up to the next blank line) must contain, in this order: `In the context of`, `facing`, `we decided for`, `to achieve`, `accepting`. |

Constraints: standard library only; one function per check; an empty or unreadable file is a FAIL line, never a traceback; do not read environment variables; no network.

## Part 3 requirements — `throttle.py`

Write, from a blank file, with a clock passed in as a function (so tests need no sleeping):

1. `TokenBucket(capacity, refill_per_second, clock)` with `try_take(n=1)` that returns `True` or `False`. Capacity is replenished continuously, not reset at fixed intervals (the token bucket description in lesson 3.7). It never holds more than `capacity`. A request for more than `capacity` always returns `False`. It starts full.
2. `Ramp(start, step, ceiling)` with `tick(now)` and `on_429(now)`, both returning the current allowed rate. It raises the rate by one step at most once per 60 seconds, never above `ceiling`, and `on_429` drops one step (never below `start`) and restarts the 60-second wait. This models "hold traffic where requests succeed, raise by at most one step per minute".
3. `BoundedQueue(max_depth)` with `offer(job)` that returns `False` (shed at the producer) when the queue is already at `max_depth`, and `take()` that removes the oldest job.
4. A block under `if __name__ == "__main__":` that runs the tests below with `assert` and prints `all throttle tests passed`.

Tests to implement (the expected values are fixed, so you can check your code against them):

| # | Test | Expected |
|---|---|---|
| T1 | `TokenBucket(1, 1.0, clock)`: `try_take()` at t=0, again at t=0, at t=0.5, at t=1.0 | `True`, `False`, `False`, `True` |
| T2 | Same bucket, idle until t=100, then `try_take(2)`, `try_take(1)`, `try_take(1)` | `False`, `True`, `False` |
| T3 | `Ramp(20, 20, 100)`: `tick(0)`, `tick(59)`, `tick(60)`, `tick(120)` | 20, 20, 40, 60 |
| T4 | Continuing T3: `on_429(130)`, `tick(189)`, `tick(190)` | 40, 40, 60 |
| T5 | Continuing: `tick(1000)`, `tick(1060)`, `tick(1120)` | 80, 100, 100 |
| T6 | `BoundedQueue(2)`: `offer("a")`, `offer("b")`, `offer("c")`, `take()`, `offer("d")` | `True`, `True`, `False`, `"a"`, `True` |

## How to check Part 3 works

Copy the finished folder to `refarch_bad/` and make one change at a time, as in Part 2. Confirm the expected line, then undo.

| # | Change in the copy | Expected |
|---|---|---|
| 14 | Delete one row from `threats.md` | FAIL C10 |
| 15 | Set one Mitigation to `ADR-099` | FAIL C10 |
| 16 | Set one Layer to `12` | FAIL C10 |
| 17 | Change a `Measure:` line to `Measure: it feels quick` | FAIL C11 |
| 18 | Delete a `Stimulus:` line | FAIL C11 |
| 19 | Set `retires:` to a date 3 days after `--today` | FAIL C12 |
| 20 | Set `retires:` to a date 40 days after `--today` | WARN C12, no FAIL |
| 21 | Set `retires:` to a date 2 days before `--today` | FAIL C12 |
| 22 | Delete the `config:` line | FAIL C12 |
| 23 | Remove the word `accepting` from a Y-statement | FAIL C13 |
| 24 | Make `threats.md` empty (0 bytes) | FAIL C10, no traceback |
| 25 | Set `retires:` to `2026-02-30` | FAIL C12 (not a real date) |

Then run `python throttle.py`. It must print `all throttle tests passed`. Finally, break your `Ramp` on purpose (let `tick` jump two steps in one call) and confirm the T3 assert fails (`tick(60)` gives 60 instead of 40). The asserts run in order, so T5 is never reached.

## Part 3 hints (no solution)

- `re.split` with one capture group on `^## (QS-\d+)` gives you the ids and bodies alternately.
- `datetime.date.fromisoformat` raises `ValueError` on a date that does not exist. Catch it.
- For C13, flatten the paragraph with `" ".join(text.split())`, then search for each phrase starting after the end of the previous one.
- For the token bucket, store the token count and the time of the last refill. On every call add `elapsed * refill_per_second`, then cap at `capacity`.
- For `Ramp`, store the time of the last change, and start it at 0.
