Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.5 Solutions

Your guide will differ from this one, because it rests on your own projects. Compare decisions, not wording. Where this file needs project evidence, it uses the synthetic "TicketBot" starter from `lab.md`. Every TicketBot number is made up. Never quote one as real.

---

## Part A — reference guide (learning prototype, three entries)

```text
Agentic patterns guide (synthetic example, TicketBot)

Start here
- Workflow: LLMs and tools orchestrated through predefined code paths. Your
  code decides the steps. Agent: the LLM dynamically directs its own process
  and tool use. The model decides the steps. (Anthropic, building effective agents)
- Simplicity rule: find the simplest solution possible, and add complexity only
  when it gives a measurable benefit. Try one prompt first, then a fixed chain.
- The pattern names come from one vendor's article. They are Emerging. Other
  teams may use other names.
- Published figures are marked "not ours". Our figures name a project.

Used: Routing 1 time, Evaluator-optimizer 1 time, Prompt chaining 1 time.
Three uses are thin evidence.

Pattern:         Routing
What it is:      Classify the input, then send it to a specialised follow-up task.
It fit when:     Most tickets were short password or billing questions and a few
                 were long and technical.
It did not fit:  Two nearly identical billing categories. The classifier split
                 them at random and the follow-up tasks were the same anyway.
Measured:        Synthetic: 200 invented tickets, 5.5 percent misrouted.
                 Cost per ticket 0.002 against 0.006 for the large model alone.
Do not use if:   Categories are not clearly distinct. Simplest alternative: one
                 prompt to one model.
Decision record: ADR 3, Send tickets to a small or large model by category
Maturity:        Emerging

Pattern:         Evaluator-optimizer
What it is:      One LLM generates, another evaluates and gives feedback, in a loop.
It fit when:     Reply drafts had clear criteria: correct policy, polite tone,
                 under 120 words.
It did not fit:  One-line factual replies. The loop added cost and no gain.
Measured:        Synthetic: 50 invented tickets, pass rate 70 to 88 percent with
                 a cap of 2 loops. About 2.1 times the cost of one draft.
Do not use if:   Criteria are vague, or one pass already meets them. Simplest
                 alternative: one draft with a checklist in the prompt.
Decision record: ADR 5, Reply drafts with a checking loop
Maturity:        Emerging

Pattern:         Prompt chaining
What it is:      Split the task into LLM steps that run in order, with optional
                 checks between them.
It fit when:     Refund replies always went find policy, extract rule, write reply.
It did not fit:  Not seen here.
Measured:        Not yet measured.
Do not use if:   The steps vary by input. Simplest alternative: one prompt.
Decision record: ADR 6, Fixed three-step refund reply
Maturity:        Emerging

Not yet used here: Orchestrator-workers. Source: Anthropic multi-agent research
system. Published, not ours: multi-agent systems use about 15 times the tokens
of chat. Agents about 4 times. These are from Anthropic's own data, not ours.

Running it in production
- Routing: watch the misroute rate weekly. (Synthetic incident: a new category
  appeared and went to the small model.)
- Evaluator-optimizer: the loop has a hard cap of 2.
- Prompt chaining: a bad step 1 spoils the rest, so check between steps.
```

**Decisions and why**

- **The opening section is short and holds the simplicity rule first.** The guide's first advice should not recommend complexity.
- **"Not yet used here" is kept out of the main entries.** The lesson says: no evidence, no entry.
- **Each entry has a negative line and a simple alternative.** Mistake 2 in the lesson is "only the good news".
- **Counts of uses are stated.** Three projects are thin evidence.
- **Published numbers sit on their own, marked.** Mistake 3.
- **"Not yet measured" stays blank-looking on purpose.** An invented number is worse than none.

---

## Part B — reference review of "Refund helper"

The key planted flaws (the rubric scores you on these six):

1. **F1: agent used where a workflow or routing fits.** Refunds follow roughly the same steps. Hours questions need no agent. The number of steps is not unpredictable.
2. **F2: no iteration cap.** "Until it decides the case is closed."
3. **F3: no human approval before a write.** `issue_refund` pays money.
4. **F4: no evaluation plan.** Five requests is one small trial. The source advice is about 20 real queries, judging outcomes, and for state-changing agents the final state.
5. **F5: unbounded cost.** Three subagents on every message, plus an uncapped loop, and "should be fine" is not a measurement.
6. **F6: vague subagent instructions.** "check policy" gives no objective, output format, tool guidance or boundaries. It invites duplicated work.

Extra flaws that earn credit but are not required: a framework that hides the prompts, a relative path in `lookup_order`, a free-text `amount_text`, and no tracing or resume.

```text
Review of "Refund helper"

Notes first: this is an agent (the model decides when it is done) with an
orchestrator-workers shape. The task steps look mostly fixed: look up order,
apply policy, decide amount, pay, email.

Good: separating lookup_order from issue_refund gives two tools with clear
single jobs. That makes each easier to test.

Required: What does the agent decide that a fixed sequence could not? If
nothing, please use a prompt chain for refunds, and a routing step that sends
questions such as opening hours to a cheap answer without any refund path.
Why: the simplest solution that works should come first, and agents cost more.

Required: Please add a human approval step before issue_refund. Why: it
changes money, and a wrong payment is hard to undo.

Required: Please add a hard cap on the number of steps and a cost limit per
request. Why: "until it decides it is finished" has no upper bound, and the
real cost of this design is unknown until measured.

Required: Please add an evaluation plan before launch. Start with about 20 real
requests that include hard cases, and check the final result (was the right
amount paid), not only whether it ran. Why: five working requests are too few
to show how it behaves.

Required: If subagents stay, please give each an objective, an output format,
tool guidance and boundaries. Why: "check policy" given to three agents invites
the same work three times.

Optional: Consider requiring an absolute path in lookup_order, or an order ID
instead of a path. Why: it makes a wrong value harder to pass.

Optional: Consider making amount a number with a limit. Why: free text is
harder to check.

Optional (question): What does the framework do with the prompts? Can the team
read them? Why I ask: the vendor article warns that frameworks can obscure the
prompts.

FYI: published figures, not ours: agents use about 4 times the tokens of chat
and multi-agent systems about 15 times (Anthropic's own data, not ours). The
real figure for this design is unknown until measured.

Verdict: not ready to launch. Top changes: (1) human approval before
issue_refund, (2) a hard cap on steps per request, (3) an evaluation plan. Happy to talk through any of them.

If the author disagreed with change (1): try to reach agreement in writing,
then meet and write the outcome down for future readers, then escalate to the
tech lead, and do not leave the launch waiting on it.
```

**Why it is built this way**

- **Notes first.** The lesson says: read the design once, and decide workflow or agent before commenting.
- **Every comment has a label and a reason.** Mistake 4 and the comment standard.
- **The first Required comment is a question and gives the author the choice.** Mentoring: let the author decide.
- **The approval and cap checks are content team's advice**, not statements from a source. The review says "Why" from the risk, not from a source.
- **The published figure sits in its own `FYI:` line**, marked not ours. The Required cap comment keeps its own reason: no upper bound and no measured cost.
- **The framework question is labelled `Optional (question):`**, so it stays inside the label set and the count of comments equals the count of labels.
- **The verdict lists three single changes.** The chain-or-routing point (F1) is raised in the first Required comment, and the verdict names the three that block launch.
- **Not three Required comments only.** Many Required items on one design is a sign it is not ready. That is why the verdict says not ready, and the top three tell the author where to start.
- **No replacement design.** The author fixes it.
- **No sentence about the author.**

---

## Part C — reference teaching notes (evaluator-optimizer)

```text
Pattern taught:    Evaluator-optimizer
Listener:          A colleague who has used chat tools but built no agents.
1. Diagram:        [Task] -> [Generator] -> [Evaluator] -> pass? -> [Done]
                   fail: feedback goes back to [Generator]; hard cap of 2 loops.
2. Tiny example:   In TicketBot (synthetic) one model drafts a reply. A second
                   checks it for policy, tone and length. If it fails, the
                   draft goes back with the feedback, up to two times.
3. Restate:        "Tell me in your own words what this pattern does."
4. Try a question: "Would you use it to check that a one-line opening-hours
                   answer is right? Why or why not?"
5. Got wrong:      The listener said the evaluator "writes a better draft".
                   They also said yes to the try-a-question, "because more
                   checking is always better".
6. Revision items: (a) In the guide, add "the evaluator only judges and gives
                   feedback. The generator rewrites." (b) Move the "did not fit"
                   line about one-line factual replies up, directly under the
                   definition.
```

**Why**

- One pattern, one diagram, one example from the learner's own work.
- The restate shows what was understood, not what was said.
- The try-a-question tests use in a case where the answer is "no".
- Lines 5 and 6 turn the listener's confusion into two changes in the guide.
- If you used a stand-in, say so, and say it cannot show you how a real person misreads you.

---

## Debug task answers

**Fault 1. Published number presented as your own (common mistake 3).**

- Where: Document 1, the `Measured:` line. "Multi-agent systems use 15 times the tokens of chat" has no source, no project and no measuring method. It is a published figure from Anthropic's own data, not ours. The reader repeated it as the team's cost and it was wrong for their system (about 6 times).
- Fix:

```text
Measured:        Ours: about 6 times the tokens of one chat call for the research
                 helper (made-up team; measured over 20 runs).
                 Published, not ours: about 15 times, from Anthropic's multi-agent
                 research system (Anthropic's own data).
```

- Why: the lesson says to name the source of published figures and give your own figure separately. (Your number in a real guide must be one you measured. If you have none, write "not yet measured" and keep the published line.)

**Fault 2. A comment about the person (common mistake 5).**

- Where: Document 2, "You clearly did not think about cost. Anyone who has built agents would have spotted that the loop has no limit, and you should have asked someone." It judges the author, repeats the first Required comment, and adds no reason.
- Fix: delete it. The first Required comment already says it, about the design. If you want more, write "Required: ... Why: ..." about the design, not "you".
- Why: be courteous, comment on the design and not the developer, and explain why.

**Fault 3. No verdict (common mistake 9).**

- Where: Document 2 ends with an FYI and has no verdict line. The author fixed the labelled comments, then nobody knew whether to build.
- Fix: add at the end:

```text
Verdict: not ready to build. Top changes: (1) a hard iteration cap, (2) human
approval before marking an invoice paid. Happy to talk through either.
```

- Why: the standard is approve when the design is definitely better, not when perfect. The verdict says which side of that line the design is on and what to do first. (The verdict line is content team's advice.)

---

**Fault 4 (added 2026-11, deepening). A never-rule enforced only by non-deterministic means (common mistakes 13 and 14).**

- Where: Document 3. The rule "NEVER delete anything under /data/prod" is a line in the system prompt, and the second layer is a hook of type `prompt`, which asks a model whether the cleanup looks safe. Both layers rely on a model's judgement. The review then praised "two layers" and approved with no change.
- Why it failed: the Claude Code best-practices page calls prompt instructions "non-deterministic" and says "A prompt alone can't guarantee either of those." It says a `prompt` or `agent` hook "asks another model to decide, so it isn't deterministic either". Two non-deterministic layers are still not a guarantee.
- Fix to the design (the reviewer's comment, not a replacement design):

```text
Required: Enforce the /data/prod rule outside the model. Use a hook of type
command, http or mcp_tool that checks the path before a shell deletion runs, and
set onFailure: "block" if the action must stop when the hook itself fails. Also
turn on the sandbox (/sandbox) as the OS-level layer for shell deletions, in
strict mode (the /sandbox Overrides tab), because by default Claude can ask to
retry a blocked command outside the sandbox through the normal permission flow
and strict mode turns that retry off. A deny rule alone matches tool calls, not
intent, so a script can get around it.
Why: the prompt rule and a prompt hook are both non-deterministic, so neither
can guarantee a never-rule.
Optional (question): What are the exact commands the agent needs? Why I ask:
a short allow list would make the deny check easier to reason about.
Verdict: not ready. Top changes: (1) deterministic enforcement of the
/data/prod rule, (2) an evaluation plan that includes cases where deletion
must be refused.
```

- Also fix the original review: "Good: two layers" is not specific praise of a sound choice, and "Verdict: approved. Top changes: (1) none." contradicts the symptom. Approve only when the design definitely improves things and has no unsafe flaw.
- Caveat: the exact matching rules for deny entries and the fields of each hook type are in the current Claude Code docs; this answer does not give a config because those details are not in `resources.md`. The lab's `settings_check.py` checks only the two mistakes' shape.

---

## Part D — reference tools (added 2026-11, deepening, learning prototype)

Compare decisions, not wording. Not run by the content team; the expected outputs below were worked out by hand.

**`review_check.py`**

```python
import re
import sys

LABELS = ("Good:", "Required:", "Optional (question):", "Optional:", "Nit:", "FYI:", "Verdict:")
NEEDS_WHY = ("Required:", "Optional (question):", "Optional:")


def check(text):
    findings = []
    verdict_seen = False
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    for n, p in enumerate(paragraphs, start=1):
        if p.startswith("Review of"):
            continue
        label = next((l for l in LABELS if p.startswith(l)), None)
        if label is None:
            findings.append(f"paragraph {n}: no label")
            continue
        if label in NEEDS_WHY and "why" not in p.lower():
            findings.append(f"paragraph {n}: {label[:-1]} comment has no reason")
        if label == "Verdict:":
            verdict_seen = True
            top = len(re.findall(r"\(\d+\)", p))
            if top < 1 or top > 3:
                findings.append(f"paragraph {n}: verdict lists {top} top changes, want 1 to 3")
    if not verdict_seen:
        findings.append("no verdict")
    return findings


def main(argv):
    if len(argv) != 2:
        print("usage: python review_check.py REVIEW_FILE")
        return 2
    try:
        with open(argv[1], encoding="utf-8") as fh:
            text = fh.read()
    except OSError as err:
        print(f"cannot read {argv[1]}: {err}")
        return 2
    findings = check(text)
    for f in findings:
        print(f)
    print(f"{len(findings)} findings")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

Expected on `bad-review.txt` (paragraph 1 is the title):

```text
paragraph 5: Optional comment has no reason
paragraph 6: verdict lists 4 top changes, want 1 to 3
2 findings
```

Exit code 1. Separately, if you run `review_check.py` on the reference review from Part B, expect two "no label" findings: the "Notes first" paragraph and the "If the author disagreed" paragraph. The exercise requires both as unlabelled paragraphs, so these are expected false positives. Do not "fix" them by adding a label. After you add a reason to the Optional paragraph and cut one top change, it prints `0 findings` and exits 0.

**`trial_stats.py`**

```python
import json
import sys


def stats(trials):
    if not isinstance(trials, dict):
        raise ValueError("top level must be a JSON object")
    if not trials:
        raise ValueError("no tasks")
    counts = {len(t) for t in trials.values()}
    if len(counts) != 1 or 0 in counts:
        raise ValueError("every task needs the same, non-zero number of trials")
    k = counts.pop()
    n = len(trials)
    wins = sum(sum(1 for r in t if r) for t in trials.values())
    return {
        "n": n,
        "k": k,
        "mean": wins / (n * k),
        "pass_at_k": sum(any(t) for t in trials.values()) / n,
        "pass_hat_k": sum(all(t) for t in trials.values()) / n,
        "never": sorted(name for name, t in trials.items() if not any(t)),
    }


def main(argv):
    if len(argv) != 2:
        print("usage: python trial_stats.py TRIALS_JSON")
        return 2
    try:
        with open(argv[1], encoding="utf-8") as fh:
            s = stats(json.load(fh))
    except (OSError, ValueError) as err:
        print(f"error: {err}")
        return 2
    print(f"tasks: {s['n']}, trials per task: {s['k']}")
    print(f"mean per-trial success: {s['mean']:.2f}")
    print(f"pass@{s['k']}: {s['pass_at_k']:.2f}")
    print(f"pass^{s['k']}: {s['pass_hat_k']:.2f}")
    print("0% across every trial (read transcripts, check the grader):", s["never"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

Expected on the exercise's `trials.json`:

```text
tasks: 5, trials per task: 4
mean per-trial success: 0.60
pass@4: 0.80
pass^4: 0.40
0% across every trial (read transcripts, check the grader): ['t3']
```

With `t3` set to `[0,0,1,0]`: mean 0.65, pass@4 1.00, pass^4 0.40, and an empty list.

**Decisions and why**

- **Paragraph-based parsing.** A review comment can span lines, so lines would miscount. The cost: a review with no blank lines between comments counts as one paragraph. Say so in the tool's usage note.
- **"Optional (question):" is its own label**, listed before `Optional:` so that the longer label matches first, and so the count of labels equals the count of comments.
- **The verdict check counts `(n)` markers.** It checks the form of the lesson's "top changes, no more than three" rule, not whether they are the right changes. A script cannot judge whether a reason is a fact or a preference; that stays a human check from the rubric.
- **Exit codes 0, 1 and 2.** A caller (for example a CI job) can tell "review is malformed" from "tool misused".
- **Different trial counts are rejected.** pass^k and pass@k are only comparable when every task has the same k.
- **The definitions are plain counts over recorded trials**, not an estimator. The lesson names pass@k and pass^k as definitions, not as formulas for estimating from more samples.
- **Note on 0.65:** `t3` has one success, so 13 of 20 trials pass; 13 / 20 = 0.65.

### Reference answers for Part E

```text
SBI (positive):
Situation: In Thursday's design review of the FAQ bot,
Behavior:  you answered each cost question with a token count from your own test run,
Impact:    so I could approve the cost section without another round.

SBI (needs to change):
Situation: In Tuesday's design review,
Behavior:  you changed the iteration cap in the shared doc from 5 to 20 without saying so in the meeting,
Impact:    so two reviewers approved against a cap that no longer existed.
Intent:    "What were you hoping to accomplish with that change?"

Mini design doc outline (made up: add a refund-amount check to TicketBot):
Context and scope: refunds are paid by one tool; wrong amounts reach customers. Not a requirements doc.
Goals:             a numeric amount check before payment; a log of each check.
Non-goals:         changing the refund policy itself; refunding without a human approval.
Design:            a check function between the model's amount and issue_refund. Trade-off: one extra
                   step per refund, in exchange for catching wrong amounts early.
Alternatives:      trusting the prompt to produce the right amount (rejected: no hard stop).
Cross-cutting:     security (the check is code, not prompt), observability (each check logged).
RFC? No: a small change inside one project, so a 1 to 3 page mini design doc is enough. An RFC-style
public process is for substantial changes that affect others and need a final comment period.

Blameless postmortem (synthetic):
What happened: a prompt change shipped on Friday and the ticket bot gave wrong refund answers for two hours.
Contributing causes: the change had no before-and-after eval run; the eval set had no refund edge cases.
Action items: (1) require an eval diff in every pull request that changes prompts; (2) add refund edge cases
to the eval set. Both are about the process.

STAR outline (synthetic): Situation 20%: a teammate's agent design lacked an iteration cap and approval
before a write. Task 10%: I was the reviewer. Action 60%: I read the design once, labelled each comment with a
reason, asked a question about the loop, and ended with a verdict. Result 10%: the author added a cap of 5 and
an approval step before launch (not measured beyond that); I moved the explanation into the guide.
```

Why these choices: the behaviour lines are observable, the non-goals are things a reader could expect, the postmortem names no one, and the STAR Action says "I" and the Result states what was and was not measured. The RFC question has no single right answer; the point is to give a reason tied to scope, as the lesson's Rust RFC description does ("substantial" changes).

---

## What a strong self-grade looks like

You found each fault from the symptom, not from guessing. You rewrote only the affected lines. You did not add a new design.
