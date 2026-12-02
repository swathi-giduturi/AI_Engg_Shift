Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.5 Solutions

Part 1 is the exercise: `architect.py`, the tests, and the three records. Part 2 is the debug task. Part 3 and Part 4 (added 2026-11, deepening) answer exercise part 4 and debug parts B and C. These are reference answers. Your wording will differ. Compare decisions, not wording.

---

# Part 1 — The exercise

## 1.1 `architect.py` (learning prototype)

```python
import re
import sys

FACT_KEYS = (
    "single_call_ok",
    "steps_known",
    "parallel_parts",
    "exceeds_context",
    "shared_context",
    "value_justifies_cost",
)

HEADINGS = ("Status:", "Context:", "Decision:", "Rejected alternatives:", "Consequences:", "Reopen if:")
REQUIRED = HEADINGS[1:]
VALID_STATUS = {"proposed", "accepted", "deprecated", "superseded"}
BANNED_IN_CONTEXT = ("too rigid", "better", "might", "more powerful", "best")


def choose_rung(facts):
    for key in FACT_KEYS:
        if key not in facts:
            raise ValueError(f"missing fact: {key}")
        if not isinstance(facts[key], bool):
            raise ValueError(f"fact {key} must be a bool, got {facts[key]!r}")
    if facts["single_call_ok"]:
        return "single_call"
    if facts["steps_known"]:
        return "workflow"
    wide = facts["parallel_parts"] or facts["exceeds_context"]
    if wide and not facts["shared_context"] and facts["value_justifies_cost"]:
        return "multi_agent"
    return "single_agent"


def _split(text):
    counts = dict.fromkeys(HEADINGS, 0)
    body = {h: [] for h in HEADINGS}
    current = None
    for line in text.splitlines():
        head = next((h for h in HEADINGS if line.startswith(h)), None)
        if head:
            counts[head] += 1
            current = head
            body[head].append(line[len(head):])
        elif current:
            body[current].append(line)
    return counts, {h: "\n".join(parts) for h, parts in body.items()}


def lint_adr(text):
    findings = []
    lines = text.splitlines()
    first = next((ln for ln in lines if ln.strip()), "")
    if not re.match(r"#\s+ADR\s+\d+:\s+\S", first):
        findings.append("L1: first line must look like '# ADR <number>: <title>'")

    counts, sec = _split(text)
    status = sec["Status:"].strip()
    if counts["Status:"] == 0 or status not in VALID_STATUS:
        findings.append(f"L2: Status missing or not one of {sorted(VALID_STATUS)}")
    for heading in REQUIRED:
        if counts[heading] != 1:
            findings.append(f"L3: heading '{heading}' appears {counts[heading]} times, expected 1")

    if counts["Decision:"] and "We will" not in sec["Decision:"]:
        findings.append("L4: Decision does not contain 'We will'")
    if counts["Consequences:"] and not any(
        ln.strip().startswith("- Negative") for ln in sec["Consequences:"].splitlines()
    ):
        findings.append("L5: Consequences has no line starting with '- Negative'")
    if counts["Rejected alternatives:"] and "single llm call" not in sec["Rejected alternatives:"].lower():
        findings.append("L6: Rejected alternatives does not mention 'single LLM call'")
    if counts["Context:"]:
        context = sec["Context:"].lower()
        for word in BANNED_IN_CONTEXT:
            if word in context:
                findings.append(f"L7: Context contains opinion word '{word}'")
    if status == "accepted" and not any(ln.startswith("Measured:") for ln in lines):
        findings.append("L8: Status is accepted but there is no 'Measured:' line")
    if len(lines) > 70:
        findings.append(f"L9: record is {len(lines)} lines, limit is 70")
    if counts["Decision:"]:
        decision = sec["Decision:"].lower()
        if "multi-agent" in decision or "subagent" in decision:
            if counts["Consequences:"] and "token" not in sec["Consequences:"].lower():
                findings.append("L10: multi-agent decision but Consequences never mentions token cost")
            if "max_budget_usd" not in text:
                findings.append("L10: multi-agent decision but no 'max_budget_usd' in the record")
    return findings


def main():
    paths = sys.argv[1:]
    if not paths:
        print("usage: python architect.py record.md [record.md ...]")
        return 2
    bad = False
    for path in paths:
        try:
            with open(path, encoding="utf-8") as handle:
                text = handle.read()
        except OSError as error:
            print(f"{path}: cannot read file ({error.strerror})")
            bad = True
            continue
        findings = lint_adr(text)
        if findings:
            bad = True
            for finding in findings:
                print(f"{path}: {finding}")
        else:
            print(f"OK {path}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning for each decision**

- **`choose_rung` mirrors Diagram 1 in the same order.** Single call first, then known steps, then the rung-4 questions. Order encodes "start at the lowest rung". Case 8 in the tests (both `single_call_ok` and `steps_known` True) proves it: the lower rung wins.
- **Multi-agent needs all three conditions together.** Wide or too big, no shared context, and value justifies cost. Each comes from the multi-agent article: heavy parallelization or information beyond one window; poor fit when agents share context or have many dependencies; value must justify token cost. A single missing condition falls to rung 3, never to a higher one.
- **Strict inputs.** A missing key raises instead of defaulting. A silent default of False would hide a forgotten fact, and a decision made on an unstated fact is exactly what the Context section exists to prevent. The `isinstance(..., bool)` check catches `"yes"`, which is truthy and would quietly be treated as True.
- **Pure functions.** `choose_rung` and `lint_adr` take values and return values. Only `main()` touches files and prints, so the tests need no files.
- **One pass to split sections.** `_split` loops once and remembers the current heading. Each finding then reads from the section it belongs to. Counting headings separately lets L3 report duplicates and missing sections without crashing the other checks.
- **Skipping checks on missing sections.** L4 to L7 and L10 run only if the heading exists. L3 already reports the problem. This gives one finding per fault and no traceback.
- **The linter checks structure, not quality.** It cannot tell whether a Context line is true or whether the rung is right. The banned-word check (L7) is a rough proxy for "opinion in Context". A record can pass and still be bad. That is why the rubric exists.
- **Errors for unreadable files are findings.** A missing path returns exit code 1 with one line, not a traceback.

## 1.2 `test_architect.py` (shape)

```python
from architect import choose_rung, lint_adr, FACT_KEYS

def facts(**true_keys):
    base = dict.fromkeys(FACT_KEYS, False)
    base.update(true_keys)
    return base

assert choose_rung(facts(single_call_ok=True)) == "single_call"
assert choose_rung(facts(steps_known=True)) == "workflow"
assert choose_rung(facts()) == "single_agent"
assert choose_rung(facts(parallel_parts=True, value_justifies_cost=True)) == "multi_agent"
assert choose_rung(facts(parallel_parts=True)) == "single_agent"
assert choose_rung(facts(parallel_parts=True, shared_context=True, value_justifies_cost=True)) == "single_agent"
assert choose_rung(facts(exceeds_context=True, value_justifies_cost=True)) == "multi_agent"
assert choose_rung(facts(single_call_ok=True, steps_known=True)) == "single_call"

missing = facts()
del missing["value_justifies_cost"]
try:
    choose_rung(missing)
    raise AssertionError("expected ValueError")
except ValueError as error:
    assert "value_justifies_cost" in str(error)

wrong_type = facts()
wrong_type["steps_known"] = "yes"
try:
    choose_rung(wrong_type)
    raise AssertionError("expected ValueError")
except ValueError as error:
    assert "steps_known" in str(error)

def codes(text):
    return [f.split(":")[0] for f in lint_adr(text)]

GOOD = """# ADR 4: Routing workflow for support email replies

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
"""

assert lint_adr(GOOD) == []
assert "L8" in codes(GOOD.replace("Status: proposed", "Status: accepted"))
assert "L5" in codes(GOOD.replace("- Negative", "- Cost"))
assert "L6" in codes(GOOD.replace("Single LLM call", "One call"))
assert "L7" in codes(GOOD.replace("Context:\n", "Context:\n- A workflow would be better here.\n", 1))
assert "L4" in codes(GOOD.replace("We will build", "We choose to build"))
assert "L3" in codes(GOOD.replace(
    "Reopen if: a single call passes the 50-email test, or the categories stop being fixed.", ""))
assert "L10" in codes(GOOD.replace("We will build a routing workflow.", "We will build a multi-agent system."))
assert "L1" in codes(GOOD.replace("# ADR 4:", "ADR 4 -"))
assert "L2" in codes(GOOD.replace("Status: proposed", "Status: maybe"))
assert "L9" in codes(GOOD + "\nx" * 70)
assert any("Decision" in f for f in lint_adr(GOOD + "\nDecision: We will again.\n"))
print("all tests passed")
```

Notes: the L9 mutation appends 70 lines on top of the 28-line record, so the total is well over 70. `GOOD` contains `Single LLM call` with a capital S, so the L6 mutation must match that spelling.

## 1.3 The three problems

### Facts for `problems.py`

```python
D = dict(single_call_ok=False, steps_known=True,  parallel_parts=False,
         exceeds_context=False, shared_context=False, value_justifies_cost=False)
E = dict(single_call_ok=False, steps_known=False, parallel_parts=False,
         exceeds_context=False, shared_context=True,  value_justifies_cost=False)
F = dict(single_call_ok=False, steps_known=False, parallel_parts=True,
         exceeds_context=True,  shared_context=False, value_justifies_cost=True)
```

`choose_rung(D)` is `"workflow"`, `E` is `"single_agent"`, `F` is `"multi_agent"`. (Problem D was changed on 2026-12-01 from a tag-and-summary task, which landed on `"single_call"`, so that Part 3 does not repeat the lab's rung pattern of rung 1, rung 3, rung 4.)

**Why these facts.**

- **D.** The steps are known: classify the review, then draft a reply from that topic's policy. The second step needs a different policy for each topic, so it is a routing workflow ("distinct categories that are better handled separately"). `single_call_ok` is False because the problem says code must confirm the topic is one of the five before any reply is drafted, and a single call gives code no place to do that. That is the problem's stated requirement, not a measured failure. So the record still commits to measuring a single call before it is accepted, as the support-email record in the exercise does.
- **E.** The steps cannot be written in advance: what breaks depends on what the rename touches. The pieces share context, because the right change in one file depends on how the function is used elsewhere. The teammate's "one subagent per file" is the tempting-but-wrong case. Parallel only helps when the subtasks are independent. `value_justifies_cost` is False here because nothing in the problem says the value of a rename justifies a large token multiple.
- **F.** The pages that hold pricing are not known in advance (`steps_known` False), thirty sources are independent (`parallel_parts`), each source is large (`exceeds_context`), nothing is shared, and the problem states high value with a human reviewer. This is the breadth-first case.

### Reference record D

```text
# ADR 1: Routing workflow for review replies

Status: proposed

Context:
- Input is one customer review, plain text, a few sentences.
- Output is one topic from five (price, quality, delivery, support, other) and a reply drafted from that topic's own written policy.
- Each topic has its own policy document of about ten pages. A reply must use only its own topic's policy.
- The team requires that code confirms the topic is one of the five before any reply is drafted.
- About 2,000 reviews arrive per day. Replies go out the next morning, so nobody waits live.
- The five topics are fixed.
- A reply drafted from the wrong policy is a visible error to the customer.

Decision:
We will build a routing workflow. Step 1 classifies the review into one of the five topics. Code rejects any topic outside the five and retries step 1 once. Step 2 drafts the reply with only that topic's policy in the prompt.

Rejected alternatives:
- Single LLM call: not rejected on evidence. We will measure it first on 100 past reviews with all five policies in one prompt, and supersede this record if it passes and the team drops the code check.
- Fixed workflow as a plain chain: step 2 needs a different policy for each topic, so the route must come from step 1's result. That is routing.
- Single agent: the steps are known in advance, so the model has nothing to decide.
- Multi-agent: each input is a few sentences and nobody waits live, so extra context windows add cost only.

Consequences:
- Positive: each reply sees only its own topic's policy, so the wrong policy is not applied by mistake.
- Positive: code rejects a topic that is not one of the five.
- Negative: two model steps cost more than one call. Exact cost unmeasured.
- Negative: a sixth topic needs a new policy document and a code change.
- Neutral: no agent loop, so no turn cap to manage.

Reopen if: the 100-review single-call test passes our accuracy target, or the topics stop being fixed.
```

### Reference record E

```text
# ADR 2: Single agent for a cross-file rename

Status: proposed

Context:
- The task is to rename one function used in about 40 files, then fix every test the rename breaks.
- Which files and tests break is not known until the rename is made and the tests are run.
- The correct change in one file depends on how the function is used in other files.
- The test suite gives a clear pass or fail.
- This is a one-off task, not a repeated service.

Decision:
We will use one agent with file and test tools. We will cap its turns and set max_budget_usd. We will review the final diff before it is kept.

Rejected alternatives:
- Single LLM call: the model cannot read files it has not yet chosen to open, and cannot run tests.
- Fixed workflow: the steps cannot be written down before seeing the code, because what breaks is found while working.
- Single agent: this is the chosen design. We will measure it on three past renames before we mark the record accepted.
- Multi-agent, one subagent per file: the files share context and depend on each other, so independent parallel work does not apply. Subagents see only the prompt string they are given, so each would lack what the others learn.

Consequences:
- Positive: one context holds everything learned about how the function is used.
- Positive: the test result is a clear stop condition.
- Negative: an agent takes many turns, so the run costs more and takes longer than a single call. Exact cost unmeasured.
- Negative: results can differ between runs, so we review the diff.
- Neutral: the turn cap and spend cap are settings to maintain.

Reopen if: the work turns out to split into independent parts, or one agent cannot fit the needed files in its context window.
```

### Reference record F

```text
# ADR 3: Lead agent with subagents for the weekly pricing scan

Status: proposed

Context:
- There are thirty competitor sources. Each has many pages.
- Which pages hold pricing differs by source and changes often.
- The sources are independent: the result for one does not depend on another.
- One source's pages can exceed what one context window holds.
- The weekly report guides decisions the business rates as high value, and a human reviews it.

Decision:
We will use a multi-agent design: a lead agent that gives each source to its own subagent and combines the returned summaries. Each subagent prompt will state its source, the exact output format, the tools it may use and what it must not do. We will set max_budget_usd, a spawn depth of 1 and a concurrency limit, and log every run.

Rejected alternatives:
- Single LLM call: the input is thirty large sources and cannot fit in one request.
- Fixed workflow: one call per source would work only if the pricing pages were known in advance. They are not, and they change.
- Single agent: possible, but one context window must hold everything and the sources are read one after another, so the run is slow and the context fills. We will measure this first on three sources and move up only if it fails.
- Multi-agent is the chosen design.

Consequences:
- Positive: each subagent has its own context window, so a large source does not crowd out the others.
- Positive: sources are read in parallel, which shortens the wait.
- Negative: far more tokens than one agent. Anthropic reports about 15 times a chat for its own system. That is one system's figure, so ours is unmeasured and we will measure it.
- Negative: vague delegation can duplicate work or leave gaps. Mitigation is the explicit subagent prompts above.
- Negative: runs are non-deterministic and harder to debug. Mitigation is full tracing of each run.
- Neutral: three limits (budget, depth, concurrency) are settings to maintain.

Reopen if: the three-source single-agent test passes our accuracy and time targets, or a fixed workflow becomes possible because the pricing pages become predictable.
```

**Which answer is right for F.** Record F above answers Problem F as first stated in the exercise, and multi-agent is its correct answer (it is the rung `choose_rung(F)` returns). The exercise's Part 4 then revisits F with one new fact (about twenty of the thirty pricing pages are known and stable) and two limits (20 minutes, $8). Under the revisited problem the correct answer is the hybrid, and it supersedes record F. Section 3.3 shows the row that changed. The two answers do not conflict: they answer two versions of the problem. If you are comparing your own work, check which version you were answering.

Check with your own linter: record F passes L10 because it names `max_budget_usd` and mentions tokens in Consequences. Notice the honest middle: Rejected single agent says "we will measure this first". A multi-agent record that never tests rung 3 is the "start at the top" mistake.

**What a weak version of these records would look like.** "We will use multi-agent because it is more powerful" in E, no single-call line in D, and no negatives in F. Your linter catches some of these structurally (L5, L6, L7). It cannot catch a wrong rung.

---

# Part 2 — The debug task

## Fault 1 — the prompt never asks the lead to wait for the subagents

**Symptom:** the table is incomplete (a vendor row is missing or says the information is not available). The `AGENT RESULT` lines you recorded show `status: "async_launched"` for the Agent calls, and the final answer was printed before a real vendor report (price and support hours) arrived.

**Cause:** the subagents page says: "By default, a subagent your main agent spawns runs in the background. The Agent tool result has `status: "async_launched"`, and the report arrives in a later turn." It also says "Claude waits when its next action needs the report: the call blocks and returns `status: "completed"`", and that you can choose by asking in the prompt ("run the test-runner agent and wait for it") or by setting `background` in the definition. The debug prompt said nothing about waiting, so the lead was free to answer on its own judgment before the reports came back. The page does not say how often a lead answers early, so the symptom can be intermittent: that is why the task says to run the script more than once. The counter counts `tool_use` blocks even when no report has arrived, so only a real report in the result counts. A launch message alone is normal, not a fault. (Resources fact 26; lesson section 4, rung 4 step 7.)

**Fix:** ask for the wait in the prompt.

```python
prompt=(
    "Compare the three vendors in ./vendor_docs on price and support hours. "
    "Wait for each subagent's report before you answer. Return a short table."
),
```

The counter matches both `"Agent"` and `"Task"` because older versions used `"Task"`. This version of the script lists `"Agent"` in `allowed_tools`, as every example on the subagents page does. The page does not say what happens when it is left out, so this task does not rely on that.

## Fault 2 — vague delegation

**Symptom:** duplicate rows, a missing vendor, a different format from each subagent, and different results from run to run.

**Cause:** the `description` was `"Helper."`, so the lead had no clear rule for when to use the agent. The `prompt` was `"Look at the vendor."`: no objective, no output format, no boundaries. And the subagent sees only its own prompt plus the one prompt string the lead passes. It does not see the lead's conversation. The top-level prompt also did not say how to split the work. (Common mistake 9.)

**Fix:** a clear description and prompt, and a top-level prompt that names the subagent and the split.

```python
prompt=(
    "Compare the three vendors in ./vendor_docs on price and support hours. "
    "Use the vendor-reader agent once per file: alpha.txt, beta.txt and gamma.txt. "
    "In each call, pass the exact file path. Wait for each subagent's report before you answer. "
    "Then combine the three answers into one short table."
),
...
"vendor-reader": AgentDefinition(
    description="Reads one vendor file and reports its price and support hours. Use once per vendor file.",
    prompt=(
        "You read exactly one vendor file whose path is given in the request. "
        "Report only two facts: price and support hours, copied from the file. "
        "Return one line in the form: <vendor name> | <price> | <support hours>. "
        "Do not read any other file. Do not guess. If a fact is missing, write 'not stated'."
    ),
    tools=["Read"],
    model="sonnet",
),
```

**Why it works:** each subagent gets an objective, an output format, tool guidance and a boundary. One file per call means no two subagents share a vendor and none is left out. A fixed output line makes the lead's combining step simple. Restricting `tools` to `["Read"]` uses the tool-restriction benefit, because this agent needs nothing else.

## Fault 3 — no spend, depth or concurrency limits

**Symptom:** nobody can say what the script can spend or how many agents can run. A bigger prompt could make the cost climb with nothing to stop it.

**Cause:** `max_budget_usd` has no default, so with no value there is no limit. Depth defaults to 3 and concurrency to 20, so a subagent tree can form and many can run at once. Cost counts every subagent's requests. (Common mistake 10.)

**Fix:**

```python
options=ClaudeAgentOptions(
    allowed_tools=["Read", "Grep", "Glob", "Agent"],
    agents={...},
    env={
        "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
        "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "3",
    },
    max_budget_usd=1.0,
),
```

**Why these values:** depth 1 stops subagents from starting their own subagents. Concurrency 3 matches the three files here. The budget of 1.0 is a ceiling for this synthetic task, chosen to be far above a three-file run and low enough that a runaway ends early. At the cap, the result subtype is `error_max_budget_usd`, and the `except` block prints the error after the result was printed. The limits apply from Python SDK v0.2.127. If the caps seem ignored, check your installed version first.

## Check you made all three fixes work

- At least one `AGENT RESULT` holds a real vendor report, not a refusal or error (a `delegations` count above 0 alone is not enough), and each row of the table traces to a report that arrived before the table was printed.
- Three rows, one per vendor, one format.
- Temporarily set `max_budget_usd` very low and confirm the run ends with the budget subtype or the printed error, then restore it.

## The pattern behind all three faults

They are three costs of rung 4 from the lesson's sections 4 and 5: results that arrive in a later turn unless you ask the lead to wait, more configuration per subagent, and limits that must be set deliberately. A real decision record that chooses multi-agent lists exactly these in its Consequences.

---

# Part 3 — Exercise part 4: estimates, criteria, Y-statements (added 2026-11, deepening)

## 3.1 `estimate.py` (learning prototype)

```python
Y_PARTS = ("In the context of", "facing", "we decided for", "and neglected", "to achieve", "accepting that")


def cost_usd(calls, in_tokens, out_tokens, price_in=2.00, price_out=10.00):
    """USD per million-token prices; Claude Sonnet 5.5 on the pricing page, 2026-11-27. No caching."""
    return calls * (in_tokens * price_in + out_tokens * price_out) / 1_000_000


def chain_success(p, n):
    if not 0 <= p <= 1:
        raise ValueError(f"p must be between 0 and 1, got {p!r}")
    if isinstance(n, bool) or not isinstance(n, int) or n < 0:
        raise ValueError(f"n must be an int >= 0, got {n!r}")
    return p ** n


def latency_s(sequential_calls, ttft_s, out_tokens, tokens_per_s):
    return sequential_calls * (ttft_s + out_tokens / tokens_per_s)


def parallel_latency(branch_latencies):
    if not branch_latencies:
        raise ValueError("need at least one branch")
    return max(branch_latencies)


def fits(design, limits):
    failed = []
    if design["cost"] > limits["max_cost"]:
        failed.append("cost")
    if design["latency_s"] > limits["max_latency_s"]:
        failed.append("latency")
    if limits["need_testable"] and not design["testable_steps"]:
        failed.append("testable")
    if limits["need_writes_gated"] and not design["writes_gated"]:
        failed.append("writes_gated")
    return failed


def simplest(designs, limits):
    for name, design in designs.items():  # dicts keep insertion order: simplest first
        if not fits(design, limits):
            return name
    return None


def check_y(text):
    low = text.lower()
    pos = 0
    missing = []
    for part in Y_PARTS:
        found = low.find(part.lower(), pos)
        if found == -1:
            missing.append(part)
        else:
            pos = found + len(part)
    return missing
```

**Reasoning for each decision**

- **Prices are default arguments, not hidden constants.** A reader sees the model and the date in the docstring, and a record can pass other prices. A price with no date is mistake 17.
- **`chain_success` rejects bad input.** `p = 1.2` is not a probability. `n = 2.5` is not a number of steps. A silent answer for either would give a confident wrong warning. The `bool` check is there because `True` is an `int` in Python.
- **`parallel_latency` is `max`.** Parallel branches take as long as the slowest one (lesson section 4). An empty list has no slowest branch, so it raises instead of returning 0.
- **`fits` returns the reasons, not a bool.** A failed criterion list tells you what to change. The order is fixed (cost, latency, testable, writes_gated) so tests can compare lists. "Equal to the limit passes" is the rule in the spec (`<=`, so `>` fails).
- **`simplest` never sorts.** The caller passes designs in order from simplest to most complex. Returning the first that fits is the lesson's rule: choose the simplest column that satisfies every row. Sorting by cost would pick a different design, and that would be a different rule. `None` means no design fits, and that is information: relax a limit or redesign.
- **`check_y` looks forward only.** Each part must be found after the end of the previous found part. A missing part does not move the position, so one missing part gives one finding. Swapped lines give a finding for the part that is now out of order. It checks the shape, not the quality. A statement can pass and still say nothing.

## 3.2 `test_estimate.py` (shape)

```python
from estimate import cost_usd, chain_success, latency_s, parallel_latency, fits, simplest, check_y

DESIGNS = {
    "workflow":     {"cost": 0.03, "latency_s": 120.0, "testable_steps": True,  "writes_gated": True},
    "single_agent": {"cost": 0.45, "latency_s": 90.0,  "testable_steps": False, "writes_gated": True},
    "multi_agent":  {"cost": 6.75, "latency_s": 40.0,  "testable_steps": False, "writes_gated": False},
}

Y4 = """In the context of the weekly release notes job,
facing the need for predictable output with a wrong heading counting as a visible error,
we decided for a two-step fixed workflow with a code check between the steps
and neglected a single agent and a multi-agent design
to achieve the same steps every run and a testable check between them,
accepting that a fourth heading needs a code change and that two calls cost more than one."""


def lim(max_cost, max_latency_s, need_testable, need_writes_gated):
    return dict(max_cost=max_cost, max_latency_s=max_latency_s,
                need_testable=need_testable, need_writes_gated=need_writes_gated)


def raises(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return True
    return False


assert round(cost_usd(10, 20_000, 500), 3) == 0.45
assert round(cost_usd(3, 3_000, 400), 3) == 0.03
assert round(chain_success(0.95, 10), 3) == 0.599
assert chain_success(0.5, 0) == 1.0
assert raises(chain_success, 1.2, 3)
assert raises(chain_success, 0.9, 2.5)
assert abs(latency_s(3, 0.8, 400, 50.0) - 26.4) < 1e-9
assert parallel_latency([10, 40, 25]) == 40
assert raises(parallel_latency, [])

assert simplest(DESIGNS, lim(1.0, 200, True, True)) == "workflow"
assert simplest(DESIGNS, lim(1.0, 100, False, True)) == "single_agent"
assert simplest(DESIGNS, lim(10.0, 60, False, False)) == "multi_agent"
assert simplest(DESIGNS, lim(10.0, 60, False, True)) is None
assert simplest(DESIGNS, lim(0.02, 200, False, False)) is None
assert fits(DESIGNS["multi_agent"], lim(1.0, 30, True, True)) == ["cost", "latency", "testable", "writes_gated"]
assert fits(DESIGNS["workflow"], lim(0.03, 120.0, False, False)) == []

lines = Y4.splitlines()
assert check_y(Y4) == []
assert check_y("\n".join(l for i, l in enumerate(lines) if i != 3)) == ["and neglected"]
swapped = lines[:4] + [lines[5], lines[4]]
assert check_y("\n".join(swapped)) == ["accepting that"]
assert check_y(Y4.upper()) == []
print("all estimate tests passed")
```

Notes: case 11 passes `need_testable=False` and keeps `need_writes_gated=True`, as the spec says "same, with". Case 16 relies on `0.03 > 0.03` being False for the same float on both sides, which is true because both are the literal `0.03`.

## 3.3 Reference answers for the writing tasks

These are examples. Your numbers will differ. Compare the method and the decisions.

**Problem F in this section is the revisited version.** It adds one fact to the problem of Part 1: for about twenty of the thirty sources the pricing pages are known and stable (ten are not). It also adds two limits: the run finishes within 20 minutes (1,200 s) and costs at most $8. The row that changes the answer is "steps known in advance": in Part 1 no source's pages were known, so a lead agent with subagents was the answer. With twenty known sources, code can handle those twenty, and only ten need an agent. The revisited answer, the hybrid, supersedes record F. Part 1's record F is not wrong for the problem it answered.

**`y_statements.md`.** Each passes `check_y`.

```text
In the context of answering 2,000 customer reviews a day from five topic policies,
facing the need that each reply uses only its own topic's policy and that a wrong policy is a visible error,
we decided for a routing workflow that classifies first and drafts from that topic's policy second
and neglected a single call with all five policies, a single agent and a multi-agent design
to achieve a code-checked topic before any reply is drafted and a short prompt per reply,
accepting that two calls cost more than one and that a sixth topic needs a code change.
```

```text
In the context of renaming one function across about 40 files and fixing the broken tests,
facing steps that cannot be written in advance and files whose correct change depends on each other,
we decided for one agent with a turn cap, a spend cap and a diff review
and neglected one subagent per file and a fixed workflow
to achieve one context that holds everything learned about how the function is used,
accepting that an agent takes many turns and that runs can differ.
```

```text
In the context of the weekly scan of thirty competitor sources for pricing changes (Problem F, revisited: twenty pricing pages known, ten not),
facing ten unpredictable pricing pages, large independent sources, a high-value report and a 20-minute, $8 limit,
we decided for a code loop over the sources with a bounded agent only where the pricing page is not known
and neglected a single agent and a full multi-agent design
to achieve testable fixed steps and parallel reads with a cost ceiling,
accepting that two code paths must be maintained and that a stopped agent needs a human or a retry.
```

This statement supersedes record F of Part 1 (see the note at the start of this section): it neglects the single agent because it fails the latency row, and it neglects the full multi-agent design because the hybrid satisfies every row with less complexity.

A strong statement names two neglected options and a real drawback. "Accepting that nothing is perfect" would pass `check_y` and still be a fail.

**`criteria_f.md`.** Problem F, revisited. Columns are listed simplest first. The order is the content team's reading: the hybrid keeps control flow in code and bounds its agent steps, so it sits below a free-running single agent. The order between the hybrid and the single agent does not decide the answer here, because the single agent fails a row. All numbers are invented, from the assumptions in the exercise and the functions in `estimate.py`: a turn takes 1.0 s plus output tokens at 50 tokens per second, and prices are Claude Sonnet 5.5 as on 2026-11-27. The limits are $8 and 1,200 s.

| Criterion | Fixed workflow | Hybrid (code loop, bounded agent for the ten unknown-page sources) | Single agent | Multi-agent |
|---|---|---|---|---|
| Steps known in advance | Fails for the ten unknown-page sources | Satisfies: the twenty known sources take the code path | Satisfies | Satisfies |
| Shared context | Satisfies (sources independent) | Satisfies | Satisfies, but one window must hold everything | Satisfies |
| Cost ceiling ($8 per run) | Not computed: it cannot handle ten sources | $3.22: 20 x $0.056 + 10 x $0.21. Passes | $6.30: 30 x 6 turns x $0.035. Passes | $6.56: lead $0.256 + 30 x $0.21. Passes |
| Latency ceiling (1,200 s) | Not computed (fails row 1) | 66 s, if the code loop runs the thirty sources in parallel: slowest branch is an open-ended source, 6 turns x 11 s. Passes. (Run one source after another, it is 920 s, which also passes: see the note below.) | **1,980 s**: 180 sequential turns x 11 s. **Fails** | 202 s: lead 8 x 17 s = 136 s, then 66 s in parallel. Passes |
| Testability (wanted, not a hard limit) | Each step testable | Code path testable, agent step bounded | Whole run only | Whole run only |
| Blast radius | Read-only | Read-only | Read-only | Read-only |
| Human checkpoint | Report is reviewed by a person | Same, plus stopped sources flagged | Same | Same |
| Observability need | Per-step logs | Trace for agent steps, logs for code steps | Full trace | Full trace across the subagent tree |

**Note on the hybrid's 66 s.** The exercise says the hybrid's code loop runs the thirty sources in parallel (sectioning) and ignores any concurrency cap, so the latency is the slowest branch. A known-source call is 1.0 s + 600 / 50 = 13 s, and an open-ended source is 6 turns x (1.0 s + 500 / 50) = 66 s. If the loop instead ran the sources one after another, the figure would be 20 x 13 s + 10 x 66 s = 260 s + 660 s = 920 s. That is still under the 1,200 s limit, so the hybrid passes either way, but only the parallel version gives the 66 s above. Sequential 920 s is slower than the multi-agent column's 202 s, yet it still satisfies the row.

**Which row makes the single agent lose: the latency ceiling.** One agent reads thirty sources one after another: 30 x 6 turns x 11 s is 1,980 s, which is over the 1,200 s limit. Its cost ($6.30) is within the $8 limit, so cost is not the reason. The plain workflow fails the first row. The multi-agent column satisfies every row, but it is more complex than the hybrid, so by the lesson's rule (choose the simplest column that satisfies every row) the hybrid wins. The hybrid is the answer for the revisited Problem F. The 1,980 s figure comes from invented numbers and must be replaced by measured ones.

Measure: the pass rate on a set of sources with known answers, the cost and time per source, and how often the agent step stops at its caps. If the agent step is needed for most sources, the hybrid is a multi-agent design in disguise and the record should be reopened.

**`estimates.md`** (for Problem F, revisited). Model Claude Sonnet 5.5, prices as shown on the pricing page on 2026-11-27 ($2 input and $10 output per million tokens), no caching. All token counts are invented and are averages per call.

```python
from estimate import cost_usd

hybrid = 20 * cost_usd(1, 25_000, 600) + 10 * cost_usd(6, 15_000, 500)
multi = cost_usd(8, 12_000, 800) + 30 * cost_usd(6, 15_000, 500)
print(f"hybrid ${hybrid:.2f}  multi-agent ${multi:.2f}")
```

Expected output:

```text
hybrid $3.22  multi-agent $6.56
```

By hand: 20 single calls at $0.056 is $1.12. Ten open-ended sources at 6 turns of 15,000 input and 500 output tokens is $0.21 each, $2.10. Hybrid total $3.22. Multi-agent: lead, 8 turns, $0.256, plus 30 subagents at $0.21, $6.30, total $6.556. The ratio of 2.0 comes from invented numbers, so it is not a forecast and it is not Anthropic's 15x.

Left out: tool-definition and tool-use system prompt overhead on every request (lesson section 4), prompt caching, web search charges, retries and stopped runs, the way input grows each turn (an average was used), and the tokenizer difference on Claude 4.7 and later models. Re-measure with real usage data.

**`surface.md`.**

```text
In the context of the one-off cross-file rename,
facing a short interactive job that needs file and test tools in our own repository,
we decided for the Agent SDK in our own process
and neglected the Client SDK, where we would write the tool loop, and Managed Agents
to achieve Claude Code's loop, permissions and hooks with no hosting work,
accepting that the Agent SDK is a 0.x version and that we run the process ourselves.
```

```text
In the context of the weekly pricing scan,
facing long-running read-only work that runs on a schedule with a human reviewer,
we decided for the Agent SDK on our own scheduler
and neglected Managed Agents and the Client SDK
to achieve control over data handling, caps and logging in our own process,
accepting that we operate the hosting, the schedule and the retries ourselves.
```

Limits of Managed Agents, from the lesson: it is a beta (header `managed-agents-2026-04-01`), it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage, and it is billed on tokens plus $0.08 per session-hour while the status is `running`. For scan data that is public, Managed Agents is also a defensible choice. The pattern was decided first, and the surface second.

**`human_gate.md`** for Problem E.

| Action | Level | Reason |
|---|---|---|
| Read files, search the code | act-then-report | Read-only. Nothing to undo. |
| Run the test suite | act-then-report | Contained. No lasting change. |
| Edit files in a scratch copy or branch | act-then-report | Undone by deleting the copy. |
| Keep the change (merge the diff into the working branch) | act-with-approval | Hard to undo once others build on it. The human reads the diff first. |
| Push to a shared branch, delete files outside the scratch copy | suggest-only | Visible to others or lost. The agent proposes and a human acts. |

The scale is the content team's own teaching aid, not from Anthropic. The gate sits before the irreversible step, not after each edit.

---

# Part 4 — Debug parts B and C (added 2026-11, deepening)

## Fault 4 — the estimate uses the first turn for every turn

**Symptom:** the estimate is $0.050 and the measured figure is $0.110. The "1.7 times" came from the estimate.

**Cause:** `estimate` multiplies the first turn's tokens by the number of turns. In an agent loop the input grows each turn, because earlier messages and tool results are sent again. The first turn (3,000 tokens) is the smallest of the five (3,000 to 15,000). The lesson says the same under Sample 3: 20,000 is an average, not a fixed size. The estimate therefore undercounts.

**Fix:**

```python
def estimate(trace, turns):
    avg_in = sum(i for i, _ in trace) / len(trace)
    avg_out = sum(o for _, o in trace) / len(trace)
    return cost_usd(turns, avg_in, avg_out)
```

**Why it works.** The average input is (3,000 + 6,000 + 9,000 + 12,000 + 15,000) / 5 = 9,000. Then 5 x (9,000 x $2 + 400 x $10) per million is $0.110. The output is now:

```text
estimate $0.110  measured $0.110
agent estimate is 100% of measured
workflow $0.030; agent estimate is 3.7x the workflow
```

The 100% is only because the average comes from the same trace. For a new task you take the average from earlier traces, and you check it against real usage data.

**What else is wrong with the record.**

- **"About 1.7 times" is wrong.** It is 3.7 times on this trace. At 10,000 tasks a month that is $1,100 against $300, a gap of $800 a month (invented volume).
- **"Negligible" is an opinion with no number behind it.** Whether $800 a month matters depends on the value of a task. The record should state that.
- **Status "accepted" with no measured comparison.** One synthetic trace is not the 6.4 comparison, and the record has no `Measured:` line. It should stay `proposed`.
- **The estimate has no assumptions.** It states no model, price date, token counts or what was left out (mistake 17).

## Fault 5 — the budget check runs after the spend, so the cap is overshot

**Symptom:** `s4` shows `$0.12` against a `$0.10` cap, and the total is `$0.27` instead of the lab's `$0.21`. The statuses are right.

**Cause:** `run_bounded_agent` adds the turn's cost to `spent` first and only then compares `spent` with `MAX_USD`. By the time the check fires, the money for the turn that crossed the cap is already spent. `s4` costs $0.06 a turn: after turn 1 the spend is $0.06 (under the cap), turn 2 is run and the spend becomes $0.12, and only then is the run stopped. A cap that is checked after the spend limits the damage to one extra turn, and one turn can be large. The check must ask "would the next turn break the cap?" before the turn is run. (This is about the offline mock. How the real `max_budget_usd` is enforced is in the official docs listed in resources.md, and this solution does not claim it.)

**Fix:**

```python
def run_bounded_agent(source):
    spent = 0.0
    for turn in range(1, MAX_TURNS + 1):
        if spent + source["usd_per_turn"] > MAX_USD:
            return "stopped: budget", spent
        spent += source["usd_per_turn"]
        if fake_agent_turn(turn, source["pages_needed"]):
            return "ok", spent
    return "stopped: max_turns", spent
```

**Why it works.** The check now adds the next turn's cost to what has been spent and compares that with the cap before running the turn, so `spent` can never exceed `MAX_USD`. Each way out of the loop still returns its own status, so a stopped source is not reported as `ok`, and the stopped list at the end still names the sources that need a human or a retry. Expected output:

```text
s1: ok (code path, no model call) ($0.00)
s2: ok ($0.06)
s3: stopped: max_turns ($0.09)
s4: stopped: budget ($0.06)
total: $0.21
stopped (needs a human or a retry): ['s3', 's4']
```

A related fault is a loop with one `break` and one `return "ok"` for every way out, which reports a cut-off run as a success. The debug file's code avoids it by returning a separate status for each stop. Check that your lab step 20 code did the same.

This is the offline version of a real rule. In the SDK, a run that hits `max_budget_usd` returns the result subtype `error_max_budget_usd`. Your code must read that subtype and not treat every result as a success (lesson sections 3.7 and 5).
