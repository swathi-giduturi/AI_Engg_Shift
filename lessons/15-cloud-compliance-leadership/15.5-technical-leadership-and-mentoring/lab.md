Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.5 Lab — one pattern entry, one review, one teaching session

**Time:** about 90 minutes. **Cost:** none. No packages, no API key and no model call. Steps 7 to 9 need Python 3 (standard library only). Steps 0 to 5 are text files and one conversation. Steps 6 to 10 (added 2026-11, deepening) add role-play notes and three small offline Python scripts (no network); they add about 45 minutes.

In this lab you do each of the three activities once, on small material, with the answers shown after each step. In the exercise you will do them again on bigger material with no answers.

---

## 0. Setup

1. Make a working folder, for example `~/patterns-lab/`. Open it in any text editor. Use `.md` files.
2. No environment variables are needed. Do not paste any real secret, key or customer data into any file in this lab.
3. Have these open for reference (all from `resources.md`):
   - Building effective agents (Anthropic): https://www.anthropic.com/engineering/building-effective-agents
   - Nygard, Documenting Architecture Decisions: https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
   - Google, How to Write Code Review Comments: https://google.github.io/eng-practices/review/reviewer/comments.html
4. **Choose your evidence.** You need one real pattern from your own work: a decision record (ADR) from 6.5 or 15.4, and a measured result from one of your three projects.
   - **If your 15.4 documents are usable:** pick the one project decision that best matches "routing", "prompt chaining", "parallelization", "orchestrator-workers", "evaluator-optimizer" or "autonomous agent". Use it in steps 1 and 2.
   - **If they are not usable, use the fallback starter below.** Say so in your notes. Every number in it is **synthetic**, made up for practice. Never quote it as a real result.

### Fallback starter (synthetic project "TicketBot")

```text
TicketBot is a made-up support-ticket assistant. Nothing here was measured.

Decision: ADR 3 "Send tickets to a small or large model by category" (routing)
Context:  Most tickets are short password or billing questions. A few are long
          and technical. The large model costs about three times the small one.
Decision: We will classify each ticket with one cheap call and send simple
          categories to the small model.
Status:   accepted
Consequences: Cost per ticket falls. A misrouted technical ticket gets a
          weaker answer. We must watch the misroute rate.
Measured (synthetic): 200 invented tickets, 11 misrouted (5.5 percent).
          Average cost per ticket 0.002 against 0.006 with the large model only.
Did not fit (synthetic): when we tried routing between two nearly identical
          billing categories, the classifier split them at random and the two
          follow-up tasks were the same anyway.
```

**What you should see:** a folder, three reference pages open, and either your own project decision or the fallback chosen. **Why:** the guide is only worth reading if it holds your evidence, and a fallback keeps you moving when the earlier work is not ready.

---

## 1. Write the decision record the entry will link to

1. Create `adr-routing.md`.
2. Fill in the five parts of the Nygard template for your chosen decision (or ADR 3 from the fallback):

```text
Title:        ADR <number>: <short noun phrase>
Context:      <forces at play, in neutral words>
Decision:     We will <...>.
Status:       <proposed | accepted | deprecated/superseded>
Consequences: <all of them, good and bad>
```

3. Check each part against this list:
   - Title has a number. Numbers are not reused.
   - Context describes forces and does not argue for your answer.
   - Decision is full sentences, active voice, starts with "We will".
   - Status is one of the allowed words.
   - Consequences list at least one negative result.

**What you should see:** a record of one page or less. **Why:** Nygard says a record "should be one or two pages long", written to a future developer. The record is the proof the guide entry will point to. If your Consequences have only good news, add the bad news now. Pattern entries get their "did not fit" line from there.

---

## 2. Write one pattern entry

1. Create `patterns-guide.md`.
2. Copy this shape and fill every field. Angle brackets mean "replace with your own words":

```text
Pattern:         <name>
What it is:      <one sentence, in the vocabulary of the vendor article>
It fit when:     <the case in your project>
It did not fit:  <a case where it was wrong or you rejected it, and why>
Measured:        <your number, the project it came from, how you measured it>
Do not use if:   <condition>. Simplest alternative: <one prompt, or a fixed chain>.
Decision record: <ADR number and title>
Maturity:        Emerging (pattern name from one vendor's article)
```

3. If you have no measurement, write `Measured: not yet measured` and nothing else. Do not guess a number.
4. If you quote a published figure, write it on its own line with its source, for example `Published, not ours: multi-agent systems use about 15 times the tokens of chat (Anthropic, multi-agent research system, Anthropic's own data, not ours).`

**What you should see:** one entry that a colleague could act on without asking you anything. **Why:** the table in the vendor article is public. The "It fit when", "Measured" and "Decision record" fields are what make the entry yours. "Do not use if" puts the simplicity rule into the entry: find "the simplest solution possible, and only increasing complexity when needed".

**Self-check (answer yes or no to each):**

- Does the entry name one of your projects?
- Is the measured number yours, or clearly marked as published?
- Does the "Decision record" field match the ADR file from step 1?
- Does it name a simpler alternative?

Four yeses means the entry is done. Fix any no before step 3.

---

## 3. Review a small flawed design in writing

Here is a made-up design. Read it once all the way through, then answer the three questions below it before you write any comment.

```text
Design: Meeting-notes tagger
One autonomous agent reads each new meeting note and decides which of 12 tags
fit. It then calls write_tag(note_id, tag) to change the shared wiki page. The
agent keeps working until it decides it is finished. We will check quality by
reading a few of its outputs.
```

1. Create `review-tagger.md`.
2. Answer these first, as notes at the top of the file:
   - Is this a workflow or an agent, by the lesson's definitions? Which pattern is it?
   - Does the task have an unpredictable number of steps?
   - What happens if the agent loops forever, and what happens if it tags a page wrongly?
3. Write the review. Use the label template, with one more label of your own, "Required:":

```text
Good:      <one sound choice, said specifically>
Required:  <change that must happen>. Why: <a fact or a principle>.
Optional:  <idea that is not required>. Why: <reason>.
Nit:       <minor point; technically should be done but low impact>
FYI:       <information, no action now>
Verdict:   <ready or not ready>. Top changes: (1) ... (2) ...
```

**What you should see (answers for this lab only):**

- It is an agent: the model decides when it is done. But the task is the same every time: read the note, pick tags from a fixed list. That fits a **fixed workflow**, or a classification step, not an autonomous agent. The vendor article says to find the simplest solution that works and to use an agent when the number of steps is hard to predict. Here it is not.
- **No iteration cap.** "Until it decides it is finished" has no hard stop. A run can cost without limit.
- **No human approval before a write.** `write_tag` changes a shared page with no check. (This check is content team's advice. The lesson says so.)
- **No evaluation plan.** "Reading a few outputs" is not a plan. The source advice is to start with about 20 real examples and judge the outcome.
- A good review labels three flaws `Required:`: the pattern choice (agent where a fixed workflow fits), the missing iteration cap, and the missing evaluation plan, each with a reason. Human approval before `write_tag` is `Required:` or `Optional:` depending on how much damage a wrong tag does on a shared page. Say why you chose.
- A `Good:` line might praise the fixed list of 12 tags: a small closed set is easy to test.
- Your verdict should be "not ready to build", with the top two or three changes.

**Why:** you practise three habits that matter more than the specific flaws: label every comment, give a reason for every comment, and end with a verdict.

**Now check your own review against this list:**

- Every comment has a label.
- Every comment has a "Why" that is a fact or principle, not "I prefer".
- No sentence is about the author. Compare "you did not think about cost" with "the design has no cost limit".
- You did not write a replacement design. You pointed at the problem and left the fix to the author.
- Where you were unsure why the author chose something, you asked a question first.
- It ends with a verdict.

---

## 4. Plan a teaching session

1. Create `teaching-plan.md`.
2. Pick **one** pattern. For this lab, use routing, or the pattern from step 2.
3. Choose your listener:
   - **Best:** a colleague, friend or classmate who does not know the pattern. Tell them it will take 15 minutes and that you are testing your explanation, not them.
   - **Stand-in:** if nobody is available, write your explanation down and ask a model to play a novice who restates it and answers your question. This is weaker. It may flatter you and may not misunderstand the way a person does. Write "stand-in listener" in your notes and in any report. (If you use a model this way it costs a very small amount. You can also skip the model and read your explanation aloud to an empty chair, then answer the restate and try-a-question prompts yourself, but that tells you very little.)
4. Fill in the plan (the method is content team's advice):

```text
Pattern taught:    <one pattern>
Listener:          <who, and what they already know>
1. Diagram:        <one drawing, drawn live, five boxes or fewer>
2. Tiny example:   <one case from your project, in three sentences>
3. Restate:        "Tell me in your own words what this pattern does."
4. Try a question: "Would you use it for <new case>? Why or why not?"
5. Got wrong:      <fill in after the session>
6. Revision items: <fill in after the session>
```

5. Run the session. Draw, tell the example, then stop talking. Ask for the restatement. Do not correct them until they finish. Then ask the try-a-question prompt.
6. Fill in lines 5 and 6 straight afterwards.

**What you should see:** at least one thing the listener got wrong or left out. **Why:** if the listener repeated you perfectly, you probably asked a question that was too easy. A misunderstanding usually shows a weak sentence in your guide, so each item under "Got wrong" turns into a change to `patterns-guide.md`.

Example of a good line 5 and 6: `Got wrong: thought routing meant the model chooses tools. Revision item: add "the first call only sorts the input; the follow-up task does the work" to the Routing entry.`

---

## 5. Close the loop

1. Open `patterns-guide.md`. Apply each revision item from step 4.
2. If your review in step 3 found a flaw you expect to see again (for example "agent where a fixed workflow would do"), add it to the guide as a "Do not use if" line on the matching entry.
3. Do not leave the explanation only in your review file. Explanations that live only in the review thread "are not helpful to future code readers".

**What you should see:** a guide entry that is clearer than it was in step 2. **Why:** this is the knowledge loop in the lesson's diagram. Reviews and teaching feed the guide.

---

## 6. Feedback, 1:1 and coaching practice (added 2026-11, deepening)

**Cost:** none. Best done as role-play with a real person. If nobody is available, write your answers and say "solo, no listener" in your notes. The practice plan is content team's advice; the methods come from lesson sections 3.7.

1. Create `mentoring-notes.md`.
2. **SBI.** Write feedback in Situation, Behavior, Impact form for this event, then add one intent question (SBII):
   - Event: in Tuesday's design review, a colleague changed the iteration cap in the shared design doc from 5 to 20 and did not tell the group. Two reviewers had already approved the design with the cap at 5.
3. **1:1 agenda.** Write a shared agenda for a 30-minute 1:1 with a junior engineer building their first agent. Use at least five items from the lesson's list (3.7).
4. **GROW.** The junior engineer asks: "Should I use a chain or an agent for my ticket tagger?" Write the four GROW questions you would ask, in order, one per stage. Decide first: teaching coach or facilitating coach? Say why.

**What you should see (one acceptable answer, yours will differ in wording):**

```text
SBI:
Situation: In Tuesday's design review,
Behavior:  you changed the iteration cap in the shared doc from 5 to 20 without saying so in the meeting,
Impact:    so two reviewers approved the design against a cap that no longer existed.
Intent:    "What were you hoping to accomplish with that change?"

1:1 agenda (shared in advance, 30 minutes):
- What have you been up to?
- What can I help you with?
- Roadblocks on the tagger
- Goal update: first eval set of about 20 real tickets
- Next steps and action items from last time
- Career development
- Ask: "Is there anything I should be doing for you that I am not doing?" (leave time for what else is on your mind)

GROW (facilitating coach, because the person is choosing between two designs and needs room to think):
Goal:    "What do you want the tagger to do for users?"
Reality: "What's happening now? What does a ticket go through today?"
Options: "What could you do? What would a fixed chain look like, and what would an agent add?"
Will:    "What will you do first, and by when?"
```

**Why:** the behaviour line names something a camera could record ("changed the cap without saying so"), not a trait ("careless"). The impact line says what happened, so the colleague hears a result and not a judgement. The intent question makes the conversation two-way. For GROW, the first question is the Goal question. If the engineer had asked "how do I write a subagent brief?", a teaching coach would answer directly, because that is specific expertise for a concrete result.

**Self-check:** Does your Behavior line avoid words like "careless", "lazy" or "again"? Does your GROW list stop asking and end with a commitment (Will)? If not, fix them.

---

## 7. A review linter you run offline (added 2026-11, deepening)

**Cost:** none. You need Python 3 (any recent version). No packages, no key, no network. This is a **learning prototype**: a crude heuristic that checks the form of a review, not its quality. It cannot tell whether a "Why" is a fact or a preference.

1. Create `review_lint.py` and paste this:

```python
import re

LABELS = ("Good:", "Required:", "Optional (question):", "Optional:", "Nit:", "FYI:", "Verdict:")
NEEDS_WHY = ("Required:", "Optional (question):", "Optional:")


def lint_review(text):
    findings = []
    has_verdict = False
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    for n, p in enumerate(paragraphs, start=1):
        if p.startswith("Review of"):
            continue
        label = next((l for l in LABELS if p.startswith(l)), None)
        if label is None:
            findings.append(f"paragraph {n}: NO LABEL")
        elif label == "Verdict:":
            has_verdict = True
        elif label in NEEDS_WHY and "why" not in p.lower():
            findings.append(f"paragraph {n}: NO REASON ({label[:-1]} needs a Why)")
        if re.search(r"\byou\b", p, re.IGNORECASE):
            findings.append(f"paragraph {n}: ABOUT AUTHOR")
    if not has_verdict:
        findings.append("whole review: NO VERDICT")
    return findings


SAMPLE = """Review of "Invoice checker"

Good: the list of allowed invoice states is short and closed.

Required: add an iteration cap. Why: a run with no hard stop has no cost bound.

Optional: consider logging each tool call.

You clearly did not think about cost.

FYI: published figure, not ours: agents use about 4 times the tokens of chat."""

findings = lint_review(SAMPLE)
for f in findings:
    print(f)
print(f"{len(findings)} findings")
```

2. Run `python review_lint.py` (or `python3`).

**What you should see:**

```text
paragraph 4: NO REASON (Optional needs a Why)
paragraph 5: NO LABEL
paragraph 5: ABOUT AUTHOR
whole review: NO VERDICT
4 findings
```

**Why:** paragraphs are numbered from the top of the text, and the title paragraph is number 1. Paragraph 4 is the Optional comment with no reason. Paragraph 5 has no label and addresses the author. There is no `Verdict:` paragraph. These are the lesson's mistakes 4, 5 and 9.

3. Fix `SAMPLE` yourself: add a reason to the Optional comment, delete the paragraph about the author, and add a `Verdict:` paragraph. Run again.

**What you should see:** `0 findings`. **Why:** the linter passes a review whose form is right. It would also pass a review with a weak reason, so the human check from step 3 still matters. A word such as "you" inside a reason ("so you can...") would be a false positive; the check is crude on purpose.

---

## 8. Read an eval result: pass@k and pass^k (added 2026-11, deepening)

**Cost:** none. Offline, standard library only. The data is **synthetic**: four made-up tasks, three made-up trials each. No model is called. This is what a prompt-diff review reads when a PR changes a prompt (lesson 5.5).

1. Create `trials.py`:

```python
TRIALS = {
    "task-a": [True, True, True],
    "task-b": [True, False, True],
    "task-c": [False, False, False],
    "task-d": [False, True, False],
}

n = len(TRIALS)
total = sum(len(t) for t in TRIALS.values())
single = sum(sum(t) for t in TRIALS.values()) / total
pass_at_k = sum(any(t) for t in TRIALS.values()) / n
pass_hat_k = sum(all(t) for t in TRIALS.values()) / n
never = [name for name, t in TRIALS.items() if not any(t)]

print(f"mean per-trial success: {single:.2f}")
print(f"pass@3 (any of 3): {pass_at_k:.2f}")
print(f"pass^3 (all 3): {pass_hat_k:.2f}")
print("0% across every trial, read transcripts and check the grader:", never)
```

2. Run it.

**What you should see:**

```text
mean per-trial success: 0.50
pass@3 (any of 3): 0.75
pass^3 (all 3): 0.25
0% across every trial, read transcripts and check the grader: ['task-c']
```

**Why:** the same twelve trials give three different headline numbers. pass@k asks "at least one correct in k attempts" and rises with k. pass^k asks "all k succeed" and falls with k. Which one a PR reports must fit the agent. The evals page says pass@k suits "tools where one success matters" and pass^k suits "agents where consistency is essential": "This metric especially matters for customer-facing agents where users expect reliable behavior every time." So for a customer-facing agent that users expect to work every time, quote pass^k; for a tool where one success is enough, pass@k. At k=1 the two are identical: "both equal the per-trial success rate". Here, 6 of 12 trials passed, so the mean is 0.50. Task-a is the only task that passed every trial, so pass^3 is 1 of 4. Task-c passed nowhere. The evals page says "a 0% pass rate across many trials (i.e. 0% pass@100) is most often a signal of a broken task, not an incapable agent". With only 3 trials, a 0% task is a prompt to read transcripts and check the grader, not the strong signal the page describes for about 100 trials. These definitions are simple counts over recorded trials, not a statistical estimator.

3. Change `TRIALS["task-c"]` to `[False, True, False]` and run again.

**What you should see:** `mean per-trial success: 0.58`, `pass@3 (any of 3): 1.00`, `pass^3 (all 3): 0.25`, and an empty list. **Why:** one lucky trial lifts pass@3 to 1.00 and leaves pass^3 unchanged, so a PR that quotes only pass@k can look better than it is.

---

## 9. Check a settings file for never-rules (added 2026-11, deepening)

**Cost:** none. Offline. This checks the **shape** of a settings object, not whether Claude Code accepts it. The `permissions` block is the shape from the Claude Code best-practices page. The hook is cut down to its `type` field, so it is **not** a complete valid hook; real hooks need more fields, so see the current docs in `resources.md`.

1. Create `settings_check.py`:

```python
import json

SETTINGS = json.loads("""
{
  "permissions": {
    "allow": ["Bash(pnpm tsc --noEmit)"],
    "ask": ["Bash(git push *)"],
    "deny": []
  },
  "hooks": {
    "Stop": [{"hooks": [{"type": "prompt"}]}]
  }
}
""")

MODEL_BASED = {"prompt", "agent"}


def check(settings):
    out = []
    if not settings.get("permissions", {}).get("deny"):
        out.append("no deny rules: never-rules may live only in prose")
    for event, groups in settings.get("hooks", {}).items():
        for group in groups:
            for hook in group.get("hooks", []):
                if hook.get("type") in MODEL_BASED:
                    out.append(f"{event} hook of type {hook['type']!r} asks a model, so it is not deterministic enforcement")
    return out


findings = check(SETTINGS)
for f in findings:
    print("FINDING:", f)
if not findings:
    print("no findings")
```

2. Run it.

**What you should see:**

```text
FINDING: no deny rules: never-rules may live only in prose
FINDING: Stop hook of type 'prompt' asks a model, so it is not deterministic enforcement
```

**Why:** the best-practices page calls prompt instructions "non-deterministic" and says a `prompt` or `agent` hook "asks another model to decide, so it isn't deterministic either". For rules with zero exceptions it names deny rules, hooks of type `command`, `http` or `mcp_tool`, and managed settings.

3. Edit `SETTINGS`: set `"deny"` to `["Read(./.env)"]` and the hook type to `"command"`. Run again.

**What you should see:** `no findings`. **Why:** the two checks are satisfied. This does not prove the config is complete; it proves only that the two common mistakes are absent.

---

## 10. Blameless rewrite and a non-goal (added 2026-11, deepening)

**Cost:** none. Add both answers to `mentoring-notes.md`.

1. **Blameless rewrite.** Rewrite this postmortem sentence so it names contributing causes and no person: "Dana's careless prompt change took the bot down on Friday." Include one action item.
2. **Non-goals.** For the FAQ answer bot in section 5.2 of the lesson, write one goal and one real non-goal for a design doc. A non-goal is something that "could reasonably be goals, but are explicitly chosen not to be goals". "The bot should not be slow" is a negated goal, not a non-goal.

**What you should see (one acceptable answer):**

```text
Blameless: The prompt change shipped without a before-and-after eval run, so the regression was not seen before release. An action item to require an eval diff on every pull request that changes prompts might prevent a repeat.

Goal:     Answer questions from the policy documents with a cited source.
Non-goal: Answering questions that are not covered by the policy documents (they go to a person).
```

**Why:** the blameless line says what the process allowed, and the action item is about the process. The non-goal is something a reader might expect and that you chose to leave out, so the design doc gives the reader a boundary. Source: lesson 3.8 and 3.10. The wording of the action item follows the SRE book's example pattern; the example itself is made up here.

---

## Done when

- `adr-routing.md`, `patterns-guide.md` (one entry), `review-tagger.md` and `teaching-plan.md` exist.
- Your review has a verdict and labelled, reasoned comments.
- You have written down at least one thing your listener got wrong, and changed the guide because of it.
- **(added 2026-11, deepening)** `mentoring-notes.md` has an SBI line, a 1:1 agenda, four GROW questions, a blameless rewrite and a non-goal.
- **(added 2026-11, deepening)** `review_lint.py` prints `4 findings` and then `0 findings` after your fix; `trials.py` prints the four lines shown; `settings_check.py` prints two findings and then `no findings`.

Next: `exercise.md`.
