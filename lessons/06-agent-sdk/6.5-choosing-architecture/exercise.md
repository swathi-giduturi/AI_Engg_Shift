# 6.5 Exercise — an architecture advisor and a decision-record checker

Not run by the content team — the spec and the reference code in solution.md were never executed. If a test fails, check the spec tables here first, then the current official docs listed in resources.md.

**Time:** about 90 minutes for parts 1 to 3, and about 60 more for part 4 (added 2026-11, deepening).

**Cost:** none. This exercise is plain Python with the standard library. No model call, no API key, no install.

**Starting point:** a blank file, `architect.py`. Do not reuse lab files. The lab had you write records by hand. Here you write code that applies the lesson's rules, then use it on three new problems.

---

## Goal

Write `architect.py` with two functions and a small command line:

1. `choose_rung(facts)` turns the lesson's decision procedure (Diagram 1, plus the independence check in step 6) into code.
2. `lint_adr(text)` checks a decision record written in the lesson's layout and reports what is wrong.
3. A command line: `python architect.py adr_d.md adr_e.md adr_f.md` prints the findings for each file and exits with code 1 if any file has a finding.

Then write three decision records for the new problems below and make all three pass your own checker. A passing checker does not prove a record is good. You judge that with `rubric.md`.

---

## Part 1 — `choose_rung(facts)`

`facts` is a dictionary of booleans with exactly these keys:

| Key | Meaning |
|---|---|
| `single_call_ok` | One LLM call with retrieval and examples could do it. |
| `steps_known` | You can write the steps down before seeing the input. |
| `parallel_parts` | The work has independent parts that can run at once. |
| `exceeds_context` | The information is too big for one context window. |
| `shared_context` | The parts must share the same context or depend on each other. |
| `value_justifies_cost` | The task's value justifies the token cost. |

It returns one of these strings: `"single_call"`, `"workflow"`, `"single_agent"`, `"multi_agent"`.

Requirements:

- Follow the lesson: start at the lowest rung. Multi-agent only when the work is wide and independent or exceeds one context window, the parts do not share context, and the value justifies the cost. Otherwise a single agent.
- A missing key raises `ValueError` whose message names the missing key. Do not fall back to a default.
- A value that is not a `bool` raises `ValueError` naming the key.

### Check for part 1

Write `test_architect.py` with these cases (use plain `assert`, run with `python test_architect.py`, or use pytest if you know it from 1.1). Every case must pass.

| # | Facts (unlisted keys are False) | Expected |
|---|---|---|
| 1 | `single_call_ok` True | `"single_call"` |
| 2 | `steps_known` True | `"workflow"` |
| 3 | nothing True | `"single_agent"` |
| 4 | `parallel_parts` True, `value_justifies_cost` True | `"multi_agent"` |
| 5 | `parallel_parts` True, `value_justifies_cost` False | `"single_agent"` |
| 6 | `parallel_parts` True, `shared_context` True, `value_justifies_cost` True | `"single_agent"` |
| 7 | `exceeds_context` True, `value_justifies_cost` True | `"multi_agent"` |
| 8 | `single_call_ok` True and `steps_known` True | `"single_call"` |
| 9 | a dict with the key `value_justifies_cost` removed | raises `ValueError` mentioning `value_justifies_cost` |
| 10 | `steps_known` set to the string `"yes"` | raises `ValueError` mentioning `steps_known` |

Build the dictionaries with a small helper that fills in False for unlisted keys, so each test is one line.

---

## Part 2 — `lint_adr(text)`

`text` is the full text of a record. Return a list of finding strings. An empty list means no findings. Each finding starts with its code and a colon, for example `"L5: Consequences has no line starting with '- Negative'"`. After the code, the wording is yours.

The record layout is the lab's template. These words begin a line: `Status:`, `Context:`, `Decision:`, `Rejected alternatives:`, `Consequences:`, `Reopen if:`. A section is the text from its heading line up to the next heading line (any of the six), and includes the rest of its own heading line.

| Code | Finding when |
|---|---|
| L1 | The first non-empty line does not look like `# ADR <number>: <title>`. |
| L2 | There is no `Status:` line, or its value is not one of `proposed`, `accepted`, `deprecated`, `superseded`. |
| L3 | Any of `Context:`, `Decision:`, `Rejected alternatives:`, `Consequences:`, `Reopen if:` is missing or appears more than once. Report one finding per bad heading, so the message names it. |
| L4 | The Decision section does not contain `We will`. |
| L5 | The Consequences section has no line that, after stripping spaces, starts with `- Negative`. |
| L6 | The Rejected alternatives section does not mention `single LLM call` (ignore case). |
| L7 | The Context section contains any of these (ignore case): `too rigid`, `better`, `might`, `more powerful`, `best`. Name the word found. |
| L8 | Status is `accepted` and no line of the record starts with `Measured:`. |
| L9 | The record has more than 70 lines in total. |
| L10 | The Decision section mentions `multi-agent` or `subagent` (ignore case) and either the Consequences section does not contain `token`, or the whole record does not contain `max_budget_usd`. |

If a section is missing, skip the checks that depend on it (L4 to L7, L10) instead of crashing. L3 already reports it.

### Check for part 2

Put this record in `test_architect.py` as the constant `GOOD`. It must produce an empty list.

```text
# ADR 4: Routing workflow for support email replies

Status: proposed

Context:
- Input is one customer email, plain text, under 300 words.
- Output is a category (billing, delivery, account, other) and a reply from our template for that category.
- The four categories and their templates are fixed and written by the support lead.
- About 500 emails arrive per day. A reply is sent within an hour, not live.
- A wrong category sends the customer the wrong template.

Decision:
We will build a routing workflow. Step 1 classifies the email into one of the four categories. Step 2 fills the template for that category. Code rejects any category outside the four.

Rejected alternatives:
- Single LLM call: not rejected on evidence. We will measure it first on 50 past emails and supersede this record if it passes.
- Fixed workflow with parallel steps: the two steps depend on each other, so there is nothing to run at once.
- Single agent: the steps are known in advance, so the model has nothing to decide.
- Multi-agent: the input is 300 words and nobody waits live, so extra context windows add cost only.

Consequences:
- Positive: the same steps run every time.
- Positive: code rejects a category that is not one of the four.
- Negative: a fifth category needs a code change and a new template.
- Negative: two model steps cost more than one call. Exact cost unmeasured.
- Neutral: no agent loop, so no turn cap to manage.

Reopen if: a single call passes the 50-email test, or the categories stop being fixed.
```

Then add one test per finding. Build each bad record by changing `GOOD` with `str.replace`, so each test is short. Each mutation must produce the finding named, and the test must check that the code is present (not that the list is exactly one item).

| Mutation of `GOOD` | Expected code |
|---|---|
| Replace `Status: proposed` with `Status: accepted` | L8 |
| Replace `- Negative` with `- Cost` (all occurrences) | L5 |
| Replace `Single LLM call` with `One call` (all occurrences; note the capital S in `GOOD`) | L6 |
| Insert the line `- A workflow would be better here.` right after the `Context:` line | L7 |
| Replace `We will build` with `We choose to build` | L4 |
| Remove the whole `Reopen if:` line | L3 |
| Replace `We will build a routing workflow.` with `We will build a multi-agent system.` | L10 |
| Replace `# ADR 4:` with `ADR 4 -` | L1 |
| Replace `Status: proposed` with `Status: maybe` | L2 |
| Append 70 extra lines `x` | L9 |

Also add one test that a record with two `Decision:` lines gives an L3 finding that contains the word `Decision`.

---

## Part 3 — the command line and three records

Add a `main()` that takes file paths from `sys.argv`, prints `OK <path>` for a clean file or one line per finding as `<path>: <finding>`, and returns 1 if any file had a finding, else 0. Use it as `sys.exit(main())`. With no arguments it prints a usage line and returns 2. A path that does not exist prints a clear one-line error for that file and counts as a finding. It must not crash with a traceback.

Now take these three problems. All data is synthetic.

- **Problem D.** A shop wants each customer review (a short text) tagged with one of five topics (price, quality, delivery, support, other) and then answered with a reply drafted from that topic's own written policy. Each topic has its own policy document of about ten pages, and a reply must use only its own topic's policy. The team requires that code confirms the topic is one of the five before any reply is drafted, because a reply drafted from the wrong policy is a visible error to the customer. The five topics are fixed. About 2,000 reviews arrive a day. Replies go out the next morning, so nobody waits live. (Problem D was changed on 2026-12-01 so that it lands on a different rung from lab Problem A.)
- **Problem E.** A team must rename a function used in about 40 files of one repository, then fix every test that breaks because of it. A teammate says: "Use one subagent per file, because that is parallel." Each file's correct change depends on how the function is used elsewhere.
- **Problem F.** Every week, a company must scan thirty competitor sources for changes to their product pricing. Each source has many pages, and which pages hold the pricing differs by source and changes often. The sources are independent of each other. The weekly report guides decisions that the business rates as high value, and a human reviews it.

Do this for each problem:

1. Write the six facts for `choose_rung` as a dictionary and note the rung it returns. Put the three dictionaries in a file `problems.py` as `D`, `E`, `F`.
2. Write a record `adr_d.md`, `adr_e.md`, `adr_f.md` in the lab's layout, at most about two pages. Status `proposed`.
3. Your records must agree with your facts: the rung in the Decision is the rung `choose_rung` returns for that problem's facts.

---

## Part 4 — estimates, criteria and Y-statements (added 2026-11, deepening)

Start a second blank file, `estimate.py`, and a test file `test_estimate.py`. This part uses lesson section 4 (cost, latency and the criteria table), section 3.7 (error compounding) and section 3.11 (Y-statements). It is plain Python with the standard library, no model call, no cost. Do not add it to `architect.py`.

### 4.1 The functions

| Function | Behaviour |
|---|---|
| `cost_usd(calls, in_tokens, out_tokens, price_in=2.00, price_out=10.00)` | USD for `calls` calls, each with the average tokens given. Prices are per million tokens, the Claude Sonnet 5.5 figures on the pricing page as shown on 2026-11-27. No caching. |
| `chain_success(p, n)` | `p ** n`. Raises `ValueError` if `p` is outside 0 to 1, or if `n` is not an `int` or is below 0. |
| `latency_s(sequential_calls, ttft_s, out_tokens, tokens_per_s)` | `sequential_calls * (ttft_s + out_tokens / tokens_per_s)`. The numbers you pass are invented: no page opened for this course gives an output speed for any model. |
| `parallel_latency(branch_latencies)` | The slowest branch. Raises `ValueError` for an empty list. |
| `fits(design, limits)` | Returns the list of failed criteria, in this order: `"cost"`, `"latency"`, `"testable"`, `"writes_gated"`. Empty list means the design fits. See the rules below. |
| `simplest(designs, limits)` | `designs` is a dict in order from simplest to most complex. Returns the name of the first design whose `fits` list is empty, or `None`. It must not sort or reorder. |
| `check_y(text)` | Returns the Y-statement parts that are missing or out of order, as a list of strings. Empty list means all six parts are present in order. Case is ignored. |

A `design` is a dict with keys `cost` (USD per task), `latency_s`, `testable_steps` (bool), `writes_gated` (bool). `limits` is a dict with keys `max_cost`, `max_latency_s`, `need_testable` (bool), `need_writes_gated` (bool). Rules for `fits`: cost and latency pass when they are less than or equal to the limit. `"testable"` fails only if `need_testable` is True and the design is not testable. `"writes_gated"` fails only if `need_writes_gated` is True and the design does not gate writes.

The six Y-statement parts, in order: `In the context of`, `facing`, `we decided for`, `and neglected`, `to achieve`, `accepting that`. A part counts as present if it is found after the end of the previous part that was found.

### 4.2 Checks for part 4

Use this data in `test_estimate.py`:

```python
DESIGNS = {
    "workflow":     {"cost": 0.03, "latency_s": 120.0, "testable_steps": True,  "writes_gated": True},
    "single_agent": {"cost": 0.45, "latency_s": 90.0,  "testable_steps": False, "writes_gated": True},
    "multi_agent":  {"cost": 6.75, "latency_s": 40.0,  "testable_steps": False, "writes_gated": False},
}
```

| # | Call | Expected |
|---|---|---|
| 1 | `round(cost_usd(10, 20_000, 500), 3)` | `0.45` |
| 2 | `round(cost_usd(3, 3_000, 400), 3)` | `0.03` |
| 3 | `round(chain_success(0.95, 10), 3)` | `0.599` |
| 4 | `chain_success(0.5, 0)` | `1.0` |
| 5 | `chain_success(1.2, 3)` | raises `ValueError` |
| 6 | `chain_success(0.9, 2.5)` | raises `ValueError` |
| 7 | `latency_s(3, 0.8, 400, 50.0)` | within 1e-9 of `26.4` |
| 8 | `parallel_latency([10, 40, 25])` | `40` |
| 9 | `parallel_latency([])` | raises `ValueError` |
| 10 | `simplest(DESIGNS, limits)` with `max_cost=1.0, max_latency_s=200, need_testable=True, need_writes_gated=True` | `"workflow"` |
| 11 | same, with `max_latency_s=100, need_testable=False` | `"single_agent"` |
| 12 | same, with `max_cost=10.0, max_latency_s=60, need_testable=False, need_writes_gated=False` | `"multi_agent"` |
| 13 | same as 12 but `need_writes_gated=True` | `None` |
| 14 | `simplest(DESIGNS, limits)` with `max_cost=0.02`, `max_latency_s=200`, both need flags False | `None` |
| 15 | `fits(DESIGNS["multi_agent"], limits)` with `max_cost=1.0, max_latency_s=30, need_testable=True, need_writes_gated=True` | `["cost", "latency", "testable", "writes_gated"]` |
| 16 | `fits(DESIGNS["workflow"], limits)` with `max_cost=0.03, max_latency_s=120.0`, both need flags False | `[]` (equal to the limit passes) |
| 17 | `check_y(` the Y-statement in lesson section 5, Sample 4 `)` | `[]` |
| 18 | the same text with the whole "and neglected" line removed | `["and neglected"]` |
| 19 | the same text with its last two lines swapped | `["accepting that"]` |
| 20 | the same text in upper case | `[]` |

Cases 11 to 15 share the same `limits` dict with only the listed keys changed. Build it with a small helper that takes the four values.

### 4.3 Writing, built on your code

**Problem F, revisited.** Part 3 asked for one record on Problem F. A new fact has arrived, plus two limits. The new fact: for about twenty of the thirty sources, the pages that hold the pricing are known and stable. For the other ten, which pages hold the pricing differs by source and changes often. The limits: the weekly run must finish within 20 minutes (1,200 seconds) and cost no more than $8 per run. Testability is wanted but is not a hard limit, because a human reviews the report. In 4.3 the revisited Problem F supersedes your Part 3 record for F. Say so in `criteria_f.md`, and name the row where the new fact changes the answer. (Your Part 3 record F stays as written. It answered the problem as first stated.)

Put these in files and keep each short.

1. `y_statements.md`: one Y-statement for each of Problems D, E and F (F as revisited above), in the six parts. Check each with `check_y` from a three-line script. A passing check does not mean the statement is good: it must name at least two neglected alternatives and a real drawback.
2. `criteria_f.md`: the criteria table (eight rows from lesson section 4) for Problem F, revisited, with four columns, listed simplest first: fixed workflow, hybrid (a fixed outer loop over the thirty sources, with a bounded agent only for the ten sources whose pricing page is not known), single agent, multi-agent. Fill the cost and latency cells with numbers from your code, using these invented assumptions: an open-ended source takes 6 turns of 15,000 input and 500 output tokens; a known source takes one call of 25,000 input and 600 output tokens; the lead in multi-agent takes 8 turns of 12,000 input and 800 output tokens; every turn has a time to first token of 1.0 s and an output speed of 50 tokens per second; ignore any concurrency cap. The hybrid's code loop runs the thirty sources in parallel (the sectioning form of parallelization), so its latency is the slowest branch. A single agent reads all thirty sources one after another with the open-ended source's turn count. Check each column against the limits with `fits`. Name the single row that makes the single agent lose. Say which column is the simplest that satisfies every row, and what you would measure to check.
3. `estimates.md`: a cost estimate for Problem F, revisited, in two designs (the hybrid and the multi-agent design), using `cost_usd`. State the model, the price date, the token counts you assumed (the ones in item 2), the number of calls, and three things the estimate leaves out. Do not quote Anthropic's 4x or 15x figures as your result.
4. `surface.md`: one Y-statement choosing the surface (Agent SDK, Client SDK or Managed Agents) for Problem E and one for Problem F. State at least one limit of the Managed Agents option.
5. `human_gate.md`: for Problem E, list each action the agent takes and the level you give it from the lesson's scale (suggest-only, act-with-approval, act-then-report), with the reason in terms of reversibility.

---

## Requirements

- Python 3.10 or later, standard library only. No model call anywhere.
- `choose_rung` and `lint_adr` are plain functions that take values and return values. They print nothing and read no file. Only `main()` reads files and prints.
- Every record has the five Nygard sections, plus rejected alternatives (all four rungs) and a `Reopen if:` line.
- Consequences in each record has at least one negative, and the cost is stated in words relative to a simpler option. No dollar figure unless it states the model, the price date, the assumed token counts and the method (the same rule as lab step 13). The estimates in Part 4 follow this rule.
- If any record chooses multi-agent, it names `max_budget_usd`, a spawn depth limit and a concurrency limit, and lists at least two reported multi-agent failure modes with a mitigation each.
- Do not put any secret in any file.

## Constraints

- No third-party package. No regular-expression library gymnastics needed: `re` from the standard library is allowed.
- `lint_adr` must not call `choose_rung`, and must not decide whether a design is good. It checks structure only.
- Keep `architect.py` under about 140 lines.

## How to check it works

1. `python test_architect.py` prints no assertion error. Every test in the tables above is present.
2. `python architect.py adr_d.md adr_e.md adr_f.md` prints `OK` three times and the exit code is 0 (`echo $?` in your shell).
3. `python architect.py missing.md` prints one clear error line, no traceback, and the exit code is 1.
4. Break one of your own records on purpose (change `Status: proposed` to `Status: maybe`), run the command, see an L2 line, then change it back.
5. In `problems.py`, run `choose_rung` on `D`, `E` and `F`, and check each result matches the Decision of its record.
6. (Added 2026-11, deepening) `python test_estimate.py` prints no assertion error and every case in the part 4 table is present. Run `check_y` on the three statements in `y_statements.md`.
7. Grade yourself with `rubric.md`. Then read `solution.md`.

**Stuck?** Re-read lesson section 3.3 and section 4 for `choose_rung`, and section 3.6 for the record sections. For splitting the record into sections, loop over the lines once and remember which heading you are currently under.
