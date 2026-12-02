# 15.4 Rubric — grade your own exercise

Use this on your `refarch/` folder and your `reflint.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the file and line that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python reflint.py refarch` prints `PASS all checks` | Run it |
| M2 | `reflint.py` is your own, standard library only, with one function per check | Read imports and function list |
| M3 | All 13 planted-fault tests give the expected result (test 9 gives no C6 failure; test 12 does not print the key text; test 13 gives no traceback) | Run the table in `exercise.md` |
| M4 | At least 5 ADRs, at least one per project, each with at least 2 considered options and at least one `- Bad:` consequence | Open the files |
| M5 | At least one ADR whose decision is not to use multi-agent, with evidence for the simpler design | Find the record |
| M6 | At least one supersede pair, linked both ways, and the old record changed only in its Status line | Compare with your lock file or your own copy |
| M7 | At least one ADR with Confidence Low, and the text says why | Find the record |
| M8 | `qr.md` has at least 6 testable requirements, each linked to an ADR or marked `none yet`, each with a project or ASSUMED as evidence | Read the table |
| M9 | `architecture.md` has the nine numbered layers; each rule cites an ADR or says ASSUMED | Run the linter and read it |
| M10 | Every number in the document either points to a project artefact or says ASSUMED | Pick five numbers and trace each |
| M11 | No secret, real customer data or internal hostname in any file. The linter never prints a matched secret | Search the folder; read C9 |
| M12 | `glossary.md` gives one name per pattern, the others once, and marks name-only matches "near neighbour" | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Rejected options are real | Each rejected option is one a sensible engineer might choose, with a reason it lost |
| Q2 | Honest confidence | Confidence matches the evidence. No High next to an unmeasured option |
| Q3 | Consequences | Each record has bad consequences that someone could act on (a reopen trigger, a cost, a limit) |
| Q4 | Pillar coverage | Every Azure pillar is covered or you explain why not. Pillar trade-offs are named in at least one record |
| Q5 | Pattern risks | Each pattern in the document has its known risk named beside it, and each loop or handoff has a stated exit condition |
| Q6 | Records are short | No record is a design guide. Each fits on one screen and links extra material |
| Q7 | Compliance | Data handling is linked to the 15.3 review, not repeated |
| Q8 | Dates | The document and its sources are dated, with a note that the multi-agent patterns are Emerging |
| Q9 | Linter messages | Each message says what is wrong and where, and a new reader could fix the file from it alone |
| Q10 | Linter limits | Your comments say what the linter cannot check (meaning, truth of evidence, a deleted lock file) |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the tests. 10 or below: re-read lesson sections 3.4 and 3.5 and redo the weakest records.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Does the document start from several agents and justify each step down? It should start from the lowest level and justify each step up.
- Is any pattern used where a simpler one would do (the lesson's antipatterns)? Are there agents with no real specialisation?
- Does any rule describe a product instead of a rule a team could be checked against?
- Do any two files use different names for the same pattern?
- Do concurrent agents share mutable state anywhere in your design? If so, is it named and handled?
- Is any decision driven by no requirement, or any requirement driving no decision, without comment?
- Does the document say who owns it and when it should be reviewed, given that vendor guidance goes stale?
- Is there a single point where all four guardrail positions (input, tool call, tool response, output) are covered?

### Code

- Does one malformed file crash the linter with a traceback instead of a FAIL line?
- Does a check depend on dict order, or on files being read in a certain order?
- Is the lock hash computed over the whole file, so a legal status change breaks it? Or over a file that includes line endings that differ between machines?
- Does `--lock` overwrite an existing hash? That would defeat the check.
- Are regular expressions anchored (`^`, `re.M`) so a word inside a paragraph is not read as a Status line?
- Is the "testable" heuristic described as a heuristic? Could a vague requirement slip through it (for example one that starts with "No")? Do you say so?
- Does C5 check both directions?
- Are paths built with `Path`, not by joining strings?

### Security

- Is any secret, token, customer name, or internal hostname in evidence or ADR text? Did you use synthetic or redacted values?
- Does C9 echo the matched text anywhere (print, exception, log)? It must not.
- Does the architecture say that tool access is least privilege, with an allow list, and that user identity is carried and trimmed in every agent? Are there records that show how?
- Does any rule let the agent act with more authority than the user who asked?
- Is an approval gate stated for risky tools, with the state persisted at mandatory gates?
- Does the document say that the lock file is only a convenience and that version-control history is the real record?

### Performance (cost and speed)

- Does the document name the cost of each step up in complexity: more model calls, latency, coordination overhead?
- Is there a cost requirement with a number, and a record that shows what happens when a design breaks it?
- Does the cost layer say to match the model to the task and to measure tokens per agent and per run?
- Is any latency or cost number unmeasured and not labelled ASSUMED?
- Does the linter read each file once, or does it re-read every file per check? (Small here, but the habit matters when the log grows to hundreds of records.)

---

## 3b. Part 3 grading (added 2026-11, deepening)

Grade `exercise.md` Part 3 here: `scenarios.md`, `threats.md`, `release.md`, the extra records, `platform_check.py` and `throttle.py`.

### Must-have items (all required)

| # | Item | How to prove it |
|---|---|---|
| M13 | `python platform_check.py refarch --today 2026-11-27` ends with `PASS all checks` (WARN lines allowed) | Run it |
| M14 | All 12 planted-fault tests (14 to 25) give the expected result, including no traceback for an empty `threats.md` | Run the table |
| M15 | `python throttle.py` prints `all throttle tests passed`; T1 to T6 are asserts; breaking `Ramp` (two steps in one `tick`) makes the T3 assert fail (`tick(60)` gives 60 instead of 40) | Run it, then break it |
| M16 | Both programs are your own, standard library only, one function per check, no environment variables, no network | Read imports |
| M17 | At least two new records, one Low confidence and resting on a preview or beta product (and saying so), one with a valid Y-statement; any tenancy or retention record links 15.3 | Open the files |
| M18 | `threats.md` has exactly ASI01 to ASI10; every mitigation is OPEN or an ADR that exists and really addresses the risk | Read the table |
| M19 | `release.md` dates come from the Claude deprecations page on a dated visit, or say `none listed on <date>`; no guessed date | Check against the page |
| M20 | Every vendor number you used (tier limit, burn rate, cutoff value, retirement date) is labelled as an example or ASSUMED | Pick five numbers and trace them |

### Quality items (0, 1 or 2 each; maximum 14)

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Scenarios are testable | Each Measure has a number and a unit; one scenario has a failure path with a probe and a manual escalation |
| Q12 | Threat table is honest | Open rows stay open; no row points at a record only to look finished |
| Q13 | Release record | Holds model, prompt, tools and config together, with a retirement date and a check date |
| Q14 | Throttle semantics | Bucket refills continuously, never exceeds capacity, refuses requests larger than capacity; Ramp moves one step per 60 seconds and `on_429` restarts the wait |
| Q15 | Checker messages | Each line names the file or id and says what to change |
| Q16 | Thresholds are labelled | The 7-day and 60-day thresholds and the cutoff values are marked as your own or vendor examples, in comments and in the documents |
| Q17 | Decision quality | The new records name the isolation level or the build-vs-buy trade-off, and say what you give up |

Reading your score: 12 to 14 with all must-haves is strong. 8 to 11: fix the zeros. Under 8: redo `throttle.py` first, then the records.

### Gaps to look for in Part 3

**Architecture**

- Does the document claim a gateway, a second provider or a registry without an ADR that records the cost (single point of failure, a second evaluation baseline, a private registry to build)?
- Does any tool take a tenant id argument that the model could fill in? Is there a test that fails if one does?
- Is the queue bounded, and does the design say where work is shed (at the producer)?
- Does the design say what happens to a long-running agent when a new version is released (the old version stays up until its runs end)?
- Do you rely on "exactly-once" anywhere? The verified approach is at-least-once plus idempotent handlers.

**Code**

- Can an invalid date, an empty file or a missing file crash a checker with a traceback?
- Are threshold comparisons off by one (a retirement date exactly 7 days away should FAIL; exactly 60 days should WARN)?
- Does the token bucket use the clock you pass in everywhere, or does one line call the real clock?
- Does `Ramp.tick` ever move two steps in one call, or move when fewer than 60 seconds have passed?
- Does the Y-statement check search the phrases in order, from the end of the previous match?

**Security**

- Does any tenant-isolation test pass only because a model refused? That counts as a failure.
- Is the tenant id derived from the validated identity, and any cache partitioned by tenant?
- Does any new file hold a key, a token or a real hostname? Does neither program print a matched secret or read the environment?
- Do OPEN threat rows stay visible as risks, instead of being quietly dropped?

**Performance**

- Do your capacity numbers count only uncached input against ITPM, and are they labelled ASSUMED?
- Is there a stated spend cap or cost-per-task SLO, and a stop rule for a spend-cap 429 (no blind retry)?
- Does bulk work start low and ramp by one step per minute, rather than bursting?
- Is the number of workers bounded so the aggregate downstream rate stays under your tier limits?

---

## 4. After grading

1. Fix every must-have gap and re-run the linter and the 13 tests.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
