Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.5 Guided lab — three problems, three decision records

**What you build:** three short decision records (ADRs), one for each problem in the lesson's section 9. You write them by hand in a text editor. An optional last step runs a tiny multi-agent sample so you feel what rung 4 costs in configuration.

**Time:** about 60 to 90 minutes for steps 1 to 14. Step 15 is optional, 15 more minutes. Steps 16 to 24 (added 2026-11, deepening) take about 75 more minutes. They need nothing but Python 3.10 or later and a text editor, and they never call a model.

**Code quality:** the only code is the optional sample in step 15. It is a learning prototype, not production.

**Cost — read this first.** Steps 1 to 14 are writing only. They cost nothing and need no install and no API key. Step 15 is optional. If you run it, it calls a model and the calls are billed to your API key. It is one lead agent and a subagent it may start (several are possible; the lead decides). The limits are `max_budget_usd=1.0` and a concurrency cap of 5. Prices are on the pricing page (lesson section 4 copies them), but how many tokens this run uses is unknown until you run it, and the expectation that the cost is small has no source, so the budget cap is the only guaranteed bound. Check the pricing page and your usage page. If you do not want to spend anything, skip step 15. Steps 1 to 14 teach the main skill.

**Fallback if you did not finish 6.4:** nothing here needs your 6.4 code. You only need the vocabulary: prompt chaining, routing, parallelization, evaluator-optimizer, and the free-running agent.

---

## Step 0 — Setup

**Do this**

1. Make a working folder inside this topic folder and enter it.

   ```bash
   mkdir work && cd work
   ```

2. Open `lesson.md` section 3.3 (the four rungs), section 3.4 (when each rung fits) and section 4 (the decision procedure). Keep them open.

3. For steps 1 to 14 you need no package and no environment variable. For optional step 15 only, you need Python 3.10 or later, `pip install claude-agent-sdk` in a virtual environment (topic 1.1), and the environment variable `ANTHROPIC_API_KEY` set in your shell (topic 1.6). Never write the key in any file.

**You should see:** an empty `work/` folder.

**Why:** the skill in this topic is reasoning and writing. Keeping setup empty stops you from reaching for code before you have decided anything.

---

## Step 1 — Create the record template

**Do this.** Create `adr_template.md` with this content.

```text
# ADR N: <short noun phrase>

Status: proposed

Context:
- 

Decision:
We will 

Rejected alternatives:
- Single LLM call: 
- Fixed workflow: 
- Single agent: 
- Multi-agent: 

Consequences:
- Positive: 
- Negative: 
- Neutral: 

Reopen if: 
```

Copy it three times: `adr_a.md`, `adr_b.md`, `adr_c.md`.

**You should see:** four files in `work/`.

**Why:** these are Nygard's five sections (Title, Status, Context, Decision, Consequences) plus the two team-advice additions: rejected alternatives and a reopening trigger. The template lists all four rungs under "Rejected alternatives" so you cannot forget rung 1. Status starts as `proposed` because nothing is measured yet.

---

## Step 2 — Problem A: write the Context first

**The problem.** A finance team receives supplier invoices as text. From each one they need the same six fields, checked, then saved as structured data.

**Do this.** In `adr_a.md`, fill only the Context section. Write 5 to 7 lines, each one a fact someone could check. Cover: what goes in, what comes out, how often it runs, whether anyone waits, whether the input fits one request, and what a wrong answer costs.

You have to invent some facts, because the problem does not give them. That is fine. Invent them as facts, for example "about 200 invoices arrive per day" and "a wrong amount causes a wrong payment". Use only synthetic facts. Do not use real company data.

**You should see:** a list of short factual lines. Test each line: could a colleague check it against reality? Does it avoid words like "better", "might", "too rigid", "more powerful"? If a line argues for a design, rewrite it as a fact or move it to the Decision later.

**Why:** Context holds value-neutral facts. A reviewer judges your record by this section. If the forces are not stated, nobody can check the decision. A line like "a workflow would be too rigid" is an opinion and does not belong here. (lesson 3.6 and common mistake 5)

---

## Step 3 — Problem A: walk the decision procedure

**Do this.** Walk Diagram 1 in the lesson for problem A. Write your answer to each question on paper.

1. Can one LLM call with good context and examples do it?
2. Can you write the steps down before seeing the input?

**Check your answer after writing yours.** Write your rung and your reason on paper first, then read on.

**You should see:** a defensible answer is this. One call can plausibly read an invoice and return six fields, so rung 1 is a real candidate for the extraction. But the task also says "checked, then saved". Checking and saving are steps you can write down before you see any invoice, and code can do them. Code steps are not LLM steps. Rung 2 means several LLM calls joined by code, and this task has only one LLM step. So the answer for A is rung 1: a single LLM call, with code doing the checks and the save.

If your answer to question 2 was "no, the steps depend on the invoice", look again. The six fields are the same every time. The steps are known.

**Why:** the test for an agent is "can you write the steps down before you see the input?". If yes, you do not need one. (lesson 3.4, mistake 4)

---

## Step 4 — Problem A: Decision and Rejected alternatives

**Do this.** Write the Decision in full sentences, active voice, starting "We will". Then fill each line under Rejected alternatives with a reason that points back at a Context fact.

Be honest about rung 1, which is your chosen rung here. Do not claim it works until you measured it. Write that you will measure it on a small set of past invoices before the record becomes `accepted`.

**You should see:** a Decision such as "We will use a single LLM call to extract the six fields, then code checks each field and code saves the record." Rejected fixed workflow: a second LLM step has no known failure of the single call to justify it. Rejected single agent: the steps are known, so the model has nothing to decide. Rejected multi-agent: the input fits one request, and parallel speed has no value if the facts you wrote say nobody waits live.

**Why:** a rejected alternative is only convincing if its reason is a fact from the Context. If your reason is "it is more complex", check that the complexity buys nothing here. (lesson section 5, sample 1)

---

## Step 5 — Problem A: Consequences and the reopening trigger

**Do this.** Write at least one positive, at least two negative and one neutral consequence. Then write the `Reopen if:` line: a measurable trigger.

**You should see:** negatives like "a seventh field needs a code change" or "a second LLM step, if we add one later, costs more than one call". A trigger such as "the extraction pass rate on the test set falls below our target" or "the invoices stop being text".

**Why:** Nygard asks for all results, positive, negative and neutral. A list with only good news is mistake 6. The trigger tells the next reader what evidence would change the decision.

---

## Step 6 — Problem A: status and cost line

**Do this.** Keep Status as `proposed`. Add one line to Consequences that states the cost relative to the simpler option, in words only. Do not write a dollar figure yet. (Steps 16 and 17 teach how to produce an estimate that states its method.)

**You should see:** a line such as "Negative: adding a second LLM step later would use more calls than one call. Exact cost unmeasured." No invented number.

**Why:** at this point you have no token counts, so any dollar figure would be invented. Do not invent numbers in a decision record. Status becomes `accepted` only after a measured comparison like the one in 6.4. (mistake 8)

---

## Step 7 — Problem B: Context

**The problem.** A test in a code repository fails. Nobody knows which file holds the fault or how many files must be read to find it. The fix must make the test pass.

**Do this.** Fill `adr_b.md`. Write the Context first, 5 to 7 factual lines. Include at least: the test result is a clear pass or fail, the number of files to read is unknown, and each next step depends on what the previous step found.

**You should see:** a Context that makes the last point visible: reading file 3 depends on what file 2 said. That is a fact about the work.

**Why:** "difficult or impossible to predict the required number of steps" is the stated test for an agent. Your Context must contain the facts that make the test true or false. (lesson 3.4)

---

## Step 8 — Problem B: walk the procedure and decide

**Do this.** Walk Diagram 1. Answer: can one call do it? Can you write the steps down before seeing the input? Then the two rung-4 questions: is the work wide with independent parts, or too big for one context window?

**Check your answer after writing yours.** Write your rung and your reason on paper first, then read on.

**You should see:** a defensible answer is a single agent (rung 3). One call cannot read files it has not chosen yet. You cannot write the steps in advance. The steps depend on each other, so the work is not wide and independent. Multi-agent fits poorly where pieces depend on each other or must share the same context, and most coding tasks have fewer parallelizable parts than research.

**Why:** this is the case where an agent earns its cost. The clear pass or fail of the test is also a natural check on the result.

---

## Step 9 — Problem B: finish the record

**Do this.** Write the Decision, Rejected alternatives (all four rungs), Consequences and `Reopen if:`. Add a "tempting but wrong" rejection: write why one subagent per file would lose.

**You should see:** the Rejected workflow line says the steps cannot be written down. The Rejected multi-agent line says the work is sequential and dependent. Negatives include latency and cost. For example "an agent can take many turns, so we will set a turn cap and a spend cap". A trigger such as "the agent fails the test set at a rate we cannot accept" or "the tasks turn out to split into independent parts".

**Why:** "parallel is faster" is not a reason when the subtasks are not independent. (mistake 2)

---

## Step 10 — Problem C: Context, with a deliberate fork

**The problem.** A team must compare twelve software vendors against the same list of questions. Each vendor's public documentation is long. The answer for one vendor does not depend on any other vendor.

**Do this.** This problem is built so that its answer depends on a fact the problem does not give. In `adr_c.md`, write the Context twice, as two versions, `Context (version 1)` and `Context (version 2)`. Both share these lines: twelve vendors, same questions, answers independent of each other, the answers will be read by a person.

- Version 1 adds: the documentation for one vendor fits in one request, and which pages to read is known in advance.
- Version 2 adds: the documentation for one vendor does not fit in one request, which pages hold the answer is not known in advance, and the result informs a decision your team rates as high value.

**You should see:** two Context sections that differ by about three lines.

**Why:** the Context is where the decision lives. Change the facts and the right design changes. This is why a record with no stated forces cannot be checked.

---

## Step 11 — Problem C: decide for each version

**Do this.** Walk Diagram 1 twice.

**Check your answer after writing yours.** Write your rung and your reason for each version on paper first, then read on.

**You should see:**

- Version 1 leads to a fixed workflow using the parallelization pattern (sectioning). Your code runs one call per vendor at the same time, because the steps are known and the pieces are independent. No agent is needed. A fixed workflow gives predictability.
- Version 2 leads to multi-agent (rung 4), but only if the value question is answered yes. The work is wide with independent directions, and the information exceeds a single context window. This is the breadth-first case that Anthropic describes as suited to multi-agent. If you wrote that the value does not justify the token cost, Diagram 1 sends you back to a single agent.

**Why:** the same task statement gives two different answers. "Twelve independent things, so parallel" alone does not make it multi-agent. Parallel work in a fixed workflow already gives you the speed. Rung 4 is justified by what the fixed workflow cannot do: choose pages it cannot predict, or read more than one window holds.

---

## Step 12 — Problem C: write the record for version 2

**Do this.** Pick version 2 and finish the record. Your Consequences must name at least three of the reported multi-agent failure modes from lesson section 6 and your mitigation for each. Set a spend cap in the Decision (the name `max_budget_usd`) and mention the depth and concurrency limits by name.

**You should see:** a Decision such as "We will use a lead agent and subagents, one subagent per vendor, with `max_budget_usd`, a spawn depth of 1 and a concurrency cap." Consequences such as: "Negative: about an order of magnitude more tokens than a single chat in Anthropic's own system (their figure, 15x, from one system; ours is unmeasured)." "Negative: vague delegation can cause duplicate work, so each subagent gets an explicit objective, output format and boundaries." "Negative: non-determinism makes debugging harder, so we will trace every run." Trigger: "if a fixed workflow with retrieval passes the vendor test set, supersede this record."

**Why:** the 4x and 15x figures come from one research system. Use them as an order-of-magnitude warning, never as a forecast. (mistake 7)

---

## Step 13 — Self-check against this checklist

**Do this.** For each of your three records, tick every item.

1. Title is a short noun phrase naming the choice.
2. Status is `proposed`.
3. Every Context line is a checkable fact.
4. Decision starts "We will".
5. All four rungs appear under Rejected alternatives, including the single call.
6. Consequences has at least one negative.
7. There is a `Reopen if:` line.
8. No made-up dollar figure. (After step 17 an estimate is allowed, if it states the model, the price date, the token counts it assumed and the method.)
9. The record is no more than about two pages.

**You should see:** most people miss item 5 (the single call) or item 3 (an opinion in Context) the first time. Fix them now.

**Why:** this is the self-check you will repeat in the exercise, where you write code to do it for you.

---

## Step 14 — Compare the three records

**Do this.** Fill in this table in a file `summary.md`.

| Problem | Rung | The single fact that decided it | The fact that would change it |
|---|---|---|---|
| A | | | |
| B | | | |
| C (version 2) | | | |

**Check your answer after filling the table.** Read the next line only when the table is full.

**You should see:** the three records sit on three different rungs (rung 1, a single call, for A; a single agent for B, multi-agent for C version 2). Each "fact that would change it" matches the `Reopen if:` line of the record.

**Why:** a method that always gives the same answer is not a method. The point of the ladder is that the facts, not the preference, pick the rung.

---

## Step 15 (optional, may cost money) — see rung 4 in configuration

Only do this if you want to see the mechanics. Skip it if you want to spend nothing. Skipping does not stop you doing the exercise.

**Do this**

1. Make a folder `work/rung4/` (from inside `work/`: `mkdir rung4`). In it, create a tiny synthetic file `src/auth.py`, so the path is `work/rung4/src/auth.py`.

   ```python
   def check_password(user, password):
       # synthetic example, not a real system
       return password == "letmein"
   ```

2. Create `work/rung4/sample_rung4.py` (next to the `src` folder) with the sample from lesson section 5 (sample 2), with one change: set `max_budget_usd=1.0` instead of 5.0, and change the prompt to refer to `src/auth.py`. Also add this inside the `async for` loop, before the `isinstance(message, ResultMessage)` check, so you can see whether delegation happened.

   ```python
   for block in getattr(message, "content", None) or []:
       if getattr(block, "name", None) in ("Agent", "Task"):
           print("delegated to a subagent")
   ```

   The `"Task"` is the older name; match both (resources fact 22). If the block objects in your installed version have different field names, check the SDK docs.

3. Run it from inside `work/rung4/`, because the agent reads `src/auth.py` relative to the working directory.

   ```bash
   cd work/rung4
   python sample_rung4.py
   ```

   (If your shell is already inside `work/`, use `cd rung4`.)

**You should see:** (a result with `status: "async_launched"` is normal: by default a subagent runs in the background and its report arrives in a later turn. If the final answer looks incomplete, add "wait for each subagent" to the prompt.) The line `delegated to a subagent` at least once, then a line like `success: $<a small number>`. If the lead did not delegate, you will not see the delegated line. Fix: the prompt names the subagent, `"Agent"` is in `allowed_tools`, and the `description` is clear.

**Why:** this shows the configuration cost of one subagent: two required fields, two optional fields, one extra tool approval, two environment limits and a budget. Each belongs in the Consequences of any record that chooses rung 4. `total_cost_usd` includes the subagent's own requests. The limits need Python SDK v0.2.127 or later, so check your installed version if the caps seem ignored.

---

## Part 2 — numbers, non-functional criteria and more record formats (added 2026-11, deepening)

Steps 16 to 24 are independent of step 15. They use lesson sections 3.7 to 3.11 and the section 4 estimate. Steps 16, 17, 18 and 20 are code. They run offline: no model call, no API key, no cost. The token counts and the per-turn dollar amounts in them are invented. The prices are the pricing page figures as shown on 2026-11-27 (lesson section 4). Re-check them before you rely on them.

### Two more problems used in Part 2 (added 2026-11, deepening)

Steps 20, 21 and 23 use Problems E and F. They are the same problems, in the same words, as in `exercise.md` Part 3 and in `solution.md`. Read them now. You do not write records for them in this lab. The exercise has you do that.

- **Problem E.** A team must rename a function used in about 40 files of one repository, then fix every test that breaks because of it. A teammate says: "Use one subagent per file, because that is parallel." Each file's correct change depends on how the function is used elsewhere.
- **Problem F.** Every week, a company must scan thirty competitor sources for changes to their product pricing. Each source has many pages, and which pages hold the pricing differs by source and changes often. The sources are independent of each other. The weekly report guides decisions that the business rates as high value, and a human reviews it.
- **Problem F, revisited.** A new fact arrives: for about twenty of the thirty sources, the pages that hold the pricing are known and stable. For the other ten, which pages hold the pricing differs by source and changes often. Two limits are added: the weekly run must finish within 20 minutes and cost no more than $8. The revisited problem supersedes the first version of F. The exercise and the solution use this same wording.

## Step 16 (added 2026-11, deepening) — estimate cost before building

**Do this.** Create `cost.py`.

```python
# USD per million tokens, Claude Sonnet 5.5 (pricing page, 2026-11-27).
PRICE_IN = 2.00
PRICE_OUT = 10.00


def cost_usd(calls, in_tokens, out_tokens):
    """Cost of `calls` model calls, each with the given average tokens. No caching."""
    return calls * (in_tokens * PRICE_IN + out_tokens * PRICE_OUT) / 1_000_000


agent = cost_usd(calls=10, in_tokens=20_000, out_tokens=500)
workflow = cost_usd(calls=3, in_tokens=3_000, out_tokens=400)

print(f"agent loop:     ${agent:.3f} per task")
print(f"fixed workflow: ${workflow:.3f} per task")
print(f"ratio:          {agent / workflow:.0f}x")
print(f"per month at 10,000 tasks: ${agent * 10_000:,.0f} vs ${workflow * 10_000:,.0f}")
```

Run it: `python cost.py`.

**You should see:**

```text
agent loop:     $0.450 per task
fixed workflow: $0.030 per task
ratio:          15x
per month at 10,000 tasks: $4,500 vs $300
```

**Why:** this is the lesson's method: tokens per call x calls x price, then x tasks per month. Check one line by hand: agent input is 10 x 20,000 = 200,000 tokens x $2 per million = $0.40, plus output 5,000 tokens x $10 per million = $0.05. The 15x here comes from the invented numbers. It is not Anthropic's 15x figure, and the two must never be mixed up in a record. If you see a different ratio, check that you did not swap `PRICE_IN` and `PRICE_OUT`.

---

## Step 17 (added 2026-11, deepening) — see how one assumption moves the estimate

**Do this.** Add to the end of `cost.py`.

```python
CACHE_WRITE = PRICE_IN * 1.25  # 5-minute cache write is 1.25x base input
CACHE_READ = 0.10              # Sonnet 5.5: 0.05x base, $0.10 per million tokens


def agent_cost_cached(turns, in_tokens, out_tokens, cached_tokens):
    """Assumes the same cached prefix on every turn: written once, then read."""
    fresh = in_tokens - cached_tokens
    first = cached_tokens * CACHE_WRITE + fresh * PRICE_IN + out_tokens * PRICE_OUT
    later = cached_tokens * CACHE_READ + fresh * PRICE_IN + out_tokens * PRICE_OUT
    return (first + (turns - 1) * later) / 1_000_000


print(f"agent, 18,000 of 20,000 input tokens cached: ${agent_cost_cached(10, 20_000, 500, 18_000):.3f}")
```

Run it again.

**You should see:** the four lines from step 16, then:

```text
agent, 18,000 of 20,000 input tokens cached: $0.151
```

**Why:** first turn is 18,000 x $2.50 + 2,000 x $2 + 5,000 (output, per-million units) = 54,000. Each of the other nine turns is 18,000 x $0.10 + 2,000 x $2 + 5,000 = 10,800. Total 151,200 per-million units, so $0.1512. One assumption cut the agent estimate by about two thirds, so an estimate without its assumptions is not checkable. Whether your loop really keeps an identical prefix is something you must verify with real usage data. This sample does not check it. Now write the assumptions list a record would carry: model, price date, tokens per call, number of calls, cached or not, and what is left out (tool-definition overhead, web search charges, the tokenizer difference for Claude 4.7 and later models). Compare with lesson section 4.

---

## Step 18 (added 2026-11, deepening) — error compounding as a warning

**Do this.** Create `compound.py`.

```python
for p in (0.99, 0.95, 0.90):
    row = "  ".join(f"n={n}: {p**n:.3f}" for n in (3, 10, 20))
    print(f"p={p:.2f}  {row}")

p = 0.95
with_retry = 1 - (1 - p) ** 2
print(f"one step with one retry on a perfect check: {with_retry:.4f}; ten steps: {with_retry**10:.3f}")
```

**You should see:**

```text
p=0.99  n=3: 0.970  n=10: 0.904  n=20: 0.818
p=0.95  n=3: 0.857  n=10: 0.599  n=20: 0.358
p=0.90  n=3: 0.729  n=10: 0.349  n=20: 0.122
one step with one retry on a perfect check: 0.9975; ten steps: 0.975
```

**Why:** the lesson's 0.95^10, about 0.60, is the middle row. This is the content team's arithmetic, not a measurement, and it assumes independent steps. Steps are rarely independent, and a "perfect check" does not exist, so the last line is an upper bound on what a check can buy. The lesson's point stands: a fixed workflow has a known n and a check you can put between steps, while a free agent has an unknown n. Write two sentences in your notes: why p^n is a warning and not a forecast, and what you would do to measure the real rate (repeated runs, as in 9.1 and 6.4).

---

## Step 19 (added 2026-11, deepening) — the criteria table and the blast-radius scale for Problem B

**Do this.** In `criteria_b.md`, make a table with the eight criteria of lesson section 4 as rows (steps known in advance, shared context, cost ceiling, latency ceiling, testability, blast radius, human checkpoint, observability need). Use three columns: fixed workflow, single agent, multi-agent. Fill every cell for Problem B (the failing test) with a fact or "fails" or "satisfies". Then list every action the agent in Problem B can take and give each a level from the lesson's scale: suggest-only, act-with-approval, act-then-report.

**You should see:** the workflow column fails the first row (the steps cannot be written down). The multi-agent column fails the second row (each next step depends on what the last found, so context is shared). The single-agent column satisfies every row once you add a turn cap and a spend cap. For the scale, a defensible split: reading files and running the tests is act-then-report (read-only or contained). Editing files in a scratch copy is act-then-report, and keeping the change (merging it) is act-with-approval. Pushing to a shared branch or deleting anything is suggest-only. Other answers are fine if each level is justified by "can it be undone?".

**Why:** the criteria choose between designs that can all do the job: choose the simplest column that satisfies every row. The three-level scale is the content team's own teaching aid. The safety-framework page does not define levels (lesson 3.7), so do not cite it as a standard. The human gate goes before the irreversible action, not after every step.

---

## Step 20 (added 2026-11, deepening) — a hybrid with stops in code, offline

**Do this.** Use Problem F, revisited (defined above): the sources are independent, and the pricing pages are known for about twenty of the thirty and not for the other ten. Build the hybrid from lesson 3.8: code routes, and a bounded agent runs only for the open-ended branch. Create `hybrid_mock.py`. The agent is a stand-in, so there is no model call. Four stand-in sources are enough: `s1` has a known page, `s2` to `s4` do not.

The routing and the loop are given. You write the body of `run_bounded_agent`, where the stops live. Its rules:

- It runs at most `MAX_TURNS` turns. One turn costs the source's `usd_per_turn`.
- No source may ever spend more than `MAX_USD`. A turn that would take the spend over `MAX_USD` must not be run.
- It returns `(status, spent)`. `status` is `"ok"` only when `fake_agent_turn` reported the work finished. Each other way the loop can end gets its own status, named in the expected output below.

```python
MAX_TURNS = 3
MAX_USD = 0.10

SOURCES = [
    {"name": "s1", "url_known": True,  "pages_needed": 0, "usd_per_turn": 0.00},
    {"name": "s2", "url_known": False, "pages_needed": 2, "usd_per_turn": 0.03},
    {"name": "s3", "url_known": False, "pages_needed": 9, "usd_per_turn": 0.03},
    {"name": "s4", "url_known": False, "pages_needed": 9, "usd_per_turn": 0.06},
]


def fake_agent_turn(turn, pages_needed):
    """Stand-in for one model turn. Done when enough pages have been read."""
    return turn >= pages_needed


def run_bounded_agent(source):
    # TODO: you write this, following the three rules above.
    raise NotImplementedError


def handle(source):
    if source["url_known"]:
        return "ok (code path, no model call)", 0.0
    return run_bounded_agent(source)


results = {s["name"]: handle(s) for s in SOURCES}
for name, (status, spent) in results.items():
    print(f"{name}: {status} (${spent:.2f})")
print(f"total: ${sum(spent for _, spent in results.values()):.2f}")
stopped = [n for n, (status, _) in results.items() if status.startswith("stopped")]
print("stopped (needs a human or a retry):", stopped)
```

Run it. Then change `MAX_TURNS` to `10` and run it again. The final two lines of the script (the stopped list) are given, so your statuses must start with `stopped` for them to work.

**You should see** the first run (this is how you check your own code; no reference code is shown here):

```text
s1: ok (code path, no model call) ($0.00)
s2: ok ($0.06)
s3: stopped: max_turns ($0.09)
s4: stopped: budget ($0.06)
total: $0.21
stopped (needs a human or a retry): ['s3', 's4']
```

With `MAX_TURNS = 10`, only the `s3` line changes, to `s3: stopped: budget ($0.09)`, and the total stays `$0.21`.

**Why:** s1 never reaches a model, so it is a fixed step. Only the open-ended sources get an agent, and each agent has its own two stops. s3 hits the turn cap first (three turns of $0.03 is $0.09, under the $0.10 budget). With the cap raised, the budget bites first, because a fourth turn would reach $0.12. s4 costs $0.06 a turn, so the second turn would reach $0.12 and the budget stops it after one. Three things matter for your records. First, a stopped run is a different status from `ok`, and the final line surfaces it instead of counting it as a success. Second, check your spend column against the cap: if any source shows more than `$0.10`, your cap did not hold, and you should fix your code until every line stays within the cap. Third, the dollar amounts are invented stand-ins. The real stops in the SDK are `max_budget_usd` and the two subagent limits (lesson section 5), whose behaviour at the limit is described there.

---

## Step 21 (added 2026-11, deepening) — context pressure and the Cognition counterpoint

**Do this.** Two short writing tasks, about five lines each.

1. Take Problem C, version 2 (documentation too big for one request). List, in order, the answers to context pressure from lesson 3.9: trim tool results, compaction, just-in-time retrieval, one subagent for an isolated read-heavy subtask, a full multi-agent system. For each, write the measured failure that would make you move to the next one.
2. Read lesson section 7 on the Cognition post. Write what each side (Anthropic's multi-agent article and Cognition) would say about Problem C version 2, and then about the 40-file rename (Problem E, defined at the start of Part 2). End with the one factor that decides.

**You should see:** for (1), every move up is tied to something you could measure, for example "the answer to the vendor questions gets worse as the window fills" for moving from trimming to compaction. The step to a subagent is justified by "detailed search context is read-heavy and only a short summary is needed" (the article puts a sub-agent's summary at roughly 1,000 to 2,000 tokens). For (2), Problem C version 2 is wide, independent and read-heavy, so it leans to Anthropic's side. The rename shares context and the edits must match, so it leans to Cognition's side. The deciding factor is shared context and dependencies.

**Why:** splitting is the one answer to context pressure that adds coordination cost (lesson 3.9). "The context is too big" with no measurement is mistake 15. Say in your notes that the claim that the two pages "agree on the deciding factor" is the content team's reading of them.

---

## Step 22 (added 2026-11, deepening) — Y-statements and a MADR record

**Do this.**

1. In `y_statements.md`, write one Y-statement for each of Problems A, B and C (version 2), using the six parts in order: In the context of, facing, we decided for, and neglected, to achieve, accepting that.
2. Convert your Problem B record into MADR headings in a file `adr_b_madr.md`: title, Context and Problem Statement, Considered Options, Decision Outcome with Consequences, and Pros and Cons of the Options. Skip the optional headings you do not need.

**You should see:** each Y-statement names at least two neglected alternatives and ends with a real drawback (not "accepting that nothing is perfect"). The MADR file has your four rungs as the Considered Options, and each has a pros-and-cons entry that points at a Context fact.

**Why:** the Y-statement forces you to say what you gave up. MADR is useful when you have several options and want a table of pros and cons. Use Nygard for a one-page start, a Y-statement as the top line, and MADR when options need a table (team advice). Whatever the format, rejected alternatives are required.

---

## Step 23 (added 2026-11, deepening) — choose the surface, and check the Managed Agents arithmetic

**Do this.**

1. Write a short surface record (one Y-statement) for Problem B and another for Problem F. The options are the Agent SDK, the Client SDK and Managed Agents (lesson 3.10). Decide the pattern first, then the surface.
2. Check the pricing page's example by hand. A 1-hour Opus 5.5 session with 50,000 input and 15,000 output tokens, at $4 and $20 per million, plus $0.08 per session-hour.

**You should see:** for (2), input is 50,000 x $4 per million = $0.20, output is 15,000 x $20 per million = $0.30, session runtime is $0.08, total $0.58, as the page's example states. Runtime is counted only while the status is `running`, so idle time adds nothing. For (1), a defensible answer for Problem B is the Agent SDK: you want Claude Code's loop and file tools inside your own process, and the work is interactive and short. A defensible answer for Problem F is Managed Agents or the Agent SDK. Managed Agents suits long-running, asynchronous work with no infrastructure of your own, but it is a beta, and it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage, so the record must list that as a negative if the data is sensitive.

**Why:** the pattern and the surface are separate decisions (the framing is the content team's). "We use Managed Agents, so we need multi-agent" is mistake 18. Topic 6.7 owns the Managed Agents lab.

---

## Step 24 (added 2026-11, deepening) — add the new facts back into your records

**Do this.** Revise your Problem A, B and C records. Add: an estimate line that states its method (steps 16 and 17), a negative consequence about compounding errors or testability (step 18), a line naming where the human gate sits (step 19), and one line on the surface (step 23). Keep each record to about two pages.

**You should see:** a Problem C record that now has a cost line such as "about N times the single-agent estimate by our arithmetic on Sonnet 5.5 prices as of 2026-11-27, token counts invented, to be replaced by measured usage". If your line has a dollar figure with no assumptions, put the assumptions back.

**Why:** the self-check in step 13 stays valid. A number in a record is fine when it carries its model, price date, token assumptions and method, and a reader can redo the sum.

---

## What you now have

Three records on different rungs, a summary table, and (optionally) a measured sign that delegation costs configuration. (Added 2026-11, deepening: also a cost estimator and its sensitivity, an error-compounding table, a criteria table, a hybrid with code-level stops, Y-statements, a MADR record and a surface choice.) Next, do `exercise.md`, where you write the same checking in code.
