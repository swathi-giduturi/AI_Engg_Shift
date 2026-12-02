# 15.5 Interview questions — technical leadership for agentic work

Five questions an interviewer may ask for an agent engineering role. They map to JD line R9: "Document patterns and mentor engineers on effective agentic development practices."

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own guide, review and teaching session as examples: "in my guide I ..." is stronger than a general statement.

---

## Question 1 — How would you document agentic patterns for a team, and why not just link to a vendor article?

**A strong answer contains**

- A short guide, a few pages, one entry per pattern, with names defined in the guide because the vocabulary is Emerging (one vendor's article).
- The fields that make it yours: when it fit, when it did not, a measured result with its project, a "do not use if" line with the simplest alternative, and a link to the decision record.
- The decision log holds the "what we decided and why". The guide holds "what we recommend". Each entry links to an ADR, and a superseded ADR means the entry needs a check.
- The simplicity rule opens the guide.
- Honesty about evidence: how many times you used each pattern, and "not yet measured" instead of a guess.
- An example from your own projects.

**A common weak answer**

"I'd write a wiki page listing the patterns from the Anthropic article." It adds no evidence, no limits and no link to any decision. It also recommends complexity without saying when not to.

---

## Question 2 — Someone shares an agent design that you think is flawed. How do you review it?

**A strong answer contains**

- Read it all once. Decide workflow or agent and which pattern, and whether the steps are really unpredictable.
- Check it against stated principles: simplest design, cost against value, subagent instructions, tool design, evaluation plan, checkpoints and tracing. Add checks for an iteration cap, human approval before writes and bounded cost (these three are the content team's own checks).
- Write labelled comments with reasons. Facts and data overrule preferences.
- Say what is good. Ask a question where the reason is unknown.
- End with a verdict and the top changes.
- Approve when the design is definitely better, not when perfect.
- Do not rewrite it. The author fixes it.

**A common weak answer**

"I'd go through and point out everything that's wrong." No severity, no reasons, no good news, no verdict. The author cannot tell what blocks the design.

---

## Question 3 — The author disagrees with your main point. What do you do?

**A strong answer contains**

- First check your reason. If it is a preference and the author shows several approaches are equally valid, accept theirs.
- If it is a fact or principle, try for consensus first.
- If needed, meet, and record the outcome in writing for future readers.
- Escalate if still stuck: team discussion, tech lead, maintainer, manager.
- Do not let it sit. Work should not wait for an unresolved comment.
- An example of a time you changed your mind, or a comment you downgraded to "Optional".

**A common weak answer**

"I'd explain it again until they agree", or "I'm the senior one, so mine stands." The first has no end. The second treats rank as an argument and ignores the rule that facts beat opinions.

---

## Question 4 — How do you mentor a junior engineer who is building their first agent?

**A strong answer contains**

- The secondary goal of review: improve the author's skills so they need less review over time. Mentoring in review is where most of it happens.
- Point out the problem and give direction, but often let them choose the fix.
- Reinforce what they did well. People learn from that as well as from criticism.
- Mark educational comments as "Nit:" or not mandatory, so they are not blocking.
- Teach one pattern at a time: a diagram, a tiny example, ask them to restate it, then give a try-a-question. Record what they got wrong and improve the guide. (The session plan is content team's advice; the restate and try-a-question steps are formative assessment (Teach Tech Together, lesson 3.13). A strong candidate says so.)
- Move explanations into the guide, so you do not repeat them.

**A common weak answer**

"I'd pair with them and fix it for them" or "I'd tell them what to do step by step." It builds dependence, and fixing is the author's responsibility. A second weak answer is "I'd send them the docs."

---

## Question 5 — You have built only three agent projects. Why should anyone trust your patterns guide?

**A strong answer contains**

- Agree that three projects are thin evidence, and say it in the guide: counts of uses, "not yet used here", "not yet measured".
- Keep published figures and your own figures separate. The 4x and 15x figures are Anthropic's own data, not yours.
- The guide's value is the decisions and limits behind each entry, linked to records, not a claim of authority.
- The vocabulary is Emerging, with no widely adopted standard catalogue, so you define your terms.
- You treat the guide as living: reviews and teaching feed it, and a link to a superseded record flags a stale entry.

**A common weak answer**

"My projects worked, so the patterns are proven." It treats one success as proof and hides the limits. Another weak answer is to quote the 15x figure as a fact about your own systems.

---

## Senior-level questions 6 to 9 (added 2026-11, deepening)

## Question 6 — How do you review an agent's prompt change in a pull request?

**A strong answer contains**

- A prompt change is a code change: require the eval diff (before versus after) in the PR. A CI action such as the promptfoo GitHub Action can post it when `prompts/**` files change. (Name it as one option; the routine is assembled from two sources, not a single official practice.)
- Read transcripts of changed cases. Failures "should seem fair". Check whether the agent erred or the grader rejected a valid answer.
- Check the eval itself: ambiguity, grader bugs, saturation (100% gives no signal), gaming; cases where behaviour should and should not occur; grade outcomes, not exact paths.
- Ask which score is reported: pass@k rises with k, pass^k falls with k, and which fits the use.
- Ask whether the change could break a case not in the eval set. Say that this last check is your own advice.

**A common weak answer**

"I read the new prompt and it looks better." No eval, no transcripts, no scores. Another weak answer: treating a 0% pass rate as proof the agent is incapable.

---

## Question 7 — Where does a "never do X" rule belong in an agent system, and how would you spot a violation of that in a design review?

**A strong answer contains**

- Rules with zero exceptions go in deterministic mechanisms: deny rules, hooks of type `command`, `http` or `mcp_tool`, or managed settings. Prompt text and CLAUDE.md are "non-deterministic".
- A `prompt` or `agent` hook asks another model, so it is not enforcement. Auto mode is a classifier, so "never" rules belong in deny rules or hooks.
- Use `onFailure: "block"` when the action should stop if the hook itself fails.
- Know the limit of deny rules: "Rules match tool calls, not intent". A `Read` deny catches `cat .env` but "won't catch a script that opens the file", and a `WebFetch` deny does nothing about `curl` unless the sandbox is on. For OS-level limits, turn on the sandbox with `/sandbox`, and for a never-rule use strict mode (the `/sandbox` Overrides tab): by default Claude can ask to retry a blocked command outside the sandbox through the normal permission flow, and strict mode turns that retry off.
- The counter-risk: too many enforced rules; the page's rough signal is around forty, where most are probably preferences.
- In review, ask: which rules are in config and which only in prose? Name the sources, and say that config details can change between releases.

**A common weak answer**

"Put it in the system prompt in capital letters." That is non-deterministic and the page says adding emphasis probably will not fix an ignored line.

---

## Question 8 — Two teams disagree about a shared agent design and you have no authority over either. What do you do?

**A strong answer contains**

- Start with a written problem statement and ask for feedback on it. Form a small working group with the right stakeholders; research and iterate as a group, but one person writes the proposal.
- Ask for feedback as documents, not comments.
- Seek out dissent from the people most likely to object; spend time with the frustrated ones. Watch for a vocal minority.
- Keep your own manager informed ("never surprise your manager"); your authority is loaned.
- Small disagreements: iterate. Structural ones: escalate to someone who can decide; consensus does not scale and full consensus "is usually impossible". Record the outcome in writing.
- Disagree-and-commit works only if the organisation really follows it.

**A common weak answer**

"I'd get everyone in a room until we agree." No written problem statement, one writer or escalation path. Or "I'd go to the VP first", which surprises the manager and skips the working group.

---

## Question 9 — Tell me about a time you raised the technical level of a team. How do you show impact, and what would you say is not evidence?

**A strong answer contains**

- A STAR story: Situation about 20%, Task 10%, Action 60% in "I" language, Result 10% with a number and a lesson. An outline, not a memorised script.
- A mix of channels: guide, design review, teaching, a blameless postmortem, sponsorship (raising someone's name, not only advising).
- Honest measures: eval pass rates before and after, how many designs cite the guide, how many review findings come from the catalogue, the progress of people you sponsored.
- DORA metrics measure delivery of one application and should not be your personal score or a goal; they can be gamed.
- Admit what you could not measure.

**A common weak answer**

"We improved velocity by 30%." Uses "we", has no method and treats a delivery metric as a personal result. Another: listing the number of docs written.

---

## Self-check after answering

- **Strong:** at least four of the listed points without notes (for questions 6 to 9, at least four of the points listed), with one example from your own documents.
- **Partial:** two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
