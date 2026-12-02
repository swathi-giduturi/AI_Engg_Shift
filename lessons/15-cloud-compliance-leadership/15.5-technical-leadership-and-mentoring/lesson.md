# 15.5 Technical leadership: documenting patterns, reviewing other people's agent designs, mentoring

**Outcome:** you can write a short "agentic patterns" guide from your projects, review a flawed design in writing, and teach one pattern to another person.

**Maturity:** two labels apply.

- **Established** — the writing and review practices: decision records (the template dates from 2011) and written review standards. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
- **Emerging** — the vocabulary for agent patterns. The five workflow patterns in this lesson come from one vendor's article. The cost numbers come from Anthropic's own data, not ours, and may not match your systems. The brief for this lesson found no widely adopted standard catalogue of agentic patterns. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Maturity of the deepening material (added 2026-11, deepening):** Established for 1:1s, the GROW model, SBI feedback, design docs and RFCs, blameless postmortems and the STAR interview method. These are long-standing practices from Google, the Center for Creative Leadership (CCL), the Rust project, the Google SRE book and a university career centre. Emerging for the agent-specific parts: the anti-pattern catalogue in 5.4 is assembled from three Anthropic pages and has no cross-vendor standard. Prompt-diff review in pull requests relies on one tool's GitHub Action (promptfoo). Check the current Claude Code docs before copying the settings and hooks named in 5.4; the page shows no version. Golden paths and InnerSource are Established ideas, but the success claims in the Spotify post are the author's own account. ([resources brief, section 6](resources.md))

**Cost note:** this topic needs no install beyond Python 3 for lab steps 7 to 9 and exercise Part D (standard library only, offline, no key, no cost). It needs no API key and no model call. All three tasks are documents and one conversation. If you choose to run a model to test a design, that has a small cost. If you choose to try the promptfoo GitHub Action described in 5.5 (optional, not part of the lab or exercise), it needs a GitHub repository with Actions, a promptfoo config, a provider key stored as a GitHub Secret and Node.js `>=22.22.0` on the runner; model calls made by the eval are billed by the provider, and the source gives no figure. ([promptfoo action](https://www.promptfoo.dev/docs/integrations/github-action/))

**A note on sources:** some advice in this lesson is the content team's own design, not a statement from a source. Each such item is marked "content team's advice".

---

## 1. Why this matters

**In the job description**

- **R9** — "Document patterns and mentor engineers on effective agentic development practices." This lesson covers both halves. You document patterns in a guide. You mentor through written review and through teaching.

**In real systems**

You have built three projects. What you learned is in your head and in your decision records. Other engineers cannot use it there. Three activities move it to them.

1. **A patterns guide** tells a colleague which design to pick and which to avoid, before they build.
2. **A design review** catches a problem in someone else's design, before it is built.
3. **Teaching** raises a colleague's skill, so they need less review next time.

The third point has a source. Google's review guidance names two goals for review. The primary goal is to get the best change possible. The secondary goal is "improving the skills of developers so that they require less and less review over time." ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

A team without these activities repeats its debates. Each engineer rediscovers the same lessons at full cost.

---

## 2. Prerequisites

You need one earlier topic. Topic 6.4 is also the place where the pattern definitions live (see the end of this section).

- **15.4 Enterprise architecture for agentic systems.** You must have a reference architecture and a set of decision records, built from evidence in your three projects. This lesson turns those into a guide for other people.

Your 15.4 outputs live in a `refarch/` folder: `evidence.md`, `qr.md` (quality requirements, rows numbered QR-n), `architecture.md` (nine layers), `glossary.md` (one name per pattern) and `adr/ADR-001-<short-name>.md`. 15.4 ADRs (ADR = architectural decision record, defined in 3.4) use MADR (the Markdown decision-record template your 15.4 records use) headings (Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome, Consequences) plus a `Status:` line (Proposed, Accepted, Superseded by ADR-nnn) and a `Confidence:` line (Low, Medium, High). Invented numbers there are labelled ASSUMED. ([15.4 lesson](../15.4-enterprise-architecture/lesson.md)) Topics 6.4 and 6.5 are the earlier pattern and decision-record topics. The pattern definitions are not repeated in full here. Use 6.4 and your own `refarch/glossary.md` (one name per pattern) as the reference. What is new in this topic is the anti-pattern catalogue (5.4) and the review labels (5.2).

If your 15.4 documents are not in a usable state, say so before you start the practice tasks. The pattern guide needs real evidence from your own work.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a pattern is

A **pattern** is a named, reusable shape for a solution, with a statement of when it fits. The name matters. It lets two engineers say "use routing here" and mean the same thing.

A **patterns guide** is a short document that lists the patterns your team uses, when each fits, and when each does not.

### 3.2 The shared vocabulary

Your guide needs words that readers can look up. This lesson uses Anthropic's vocabulary. Remember that it is Emerging: it comes from one vendor's article.

Two definitions are kept here, with the simplicity rule. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

- A **workflow** is a system "where LLMs and tools are orchestrated through predefined code paths." Your code decides the steps.
- An **agent** is a system where "LLMs dynamically direct their own processes and tool usage." The model decides the steps.

(An LLM is a large language model, from topic 1.7.)

The five workflow patterns (prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer) and the autonomous agent are defined in 6.4. Use one name per pattern, as in your `refarch/glossary.md` from 15.4. They are not redefined here. The new vocabulary in this topic is the anti-pattern catalogue (5.4) and the review labels (5.2). ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

Two warnings travel with the patterns, and both belong in any guide.

- **The simplicity rule.** Find "the simplest solution possible, and only increasing complexity when needed." Add complexity only when it brings a measurable benefit. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **The cost of autonomy.** The article warns that "the autonomous nature of agents means higher costs", and says to test agents in sandboxed environments. (A **sandbox** is a test environment that cannot change real data.) ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

### 3.3 Evidence: what makes a pattern entry worth reading

Anyone can copy the vendor's pattern list. Your guide is valuable because it adds what happened in your projects.

Published evidence looks like this. Anthropic's research system uses the orchestrator-workers pattern. A lead agent plans and starts **subagents** (worker agents). Each subagent returns condensed findings. The lead combines them. The same post reports, from Anthropic's own data, that agents use about 4 times the tokens of a chat, and multi-agent systems about 15 times. (A **token** is the unit of text the model reads and writes, and is billed by; see 1.7.) So the value of the task must justify the cost. The post makes two separate statements about fit. First, domains where all agents must share the same context, or that have many dependencies between agents, are "not a good fit" for multi-agent systems today. Second, and separately, most coding tasks have fewer truly parallelizable subtasks than research does. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

Those numbers are Anthropic's, measured on Anthropic's system. Your guide should quote your own measured numbers from your own projects, and say where they came from.

### 3.4 The decision record

An **Architectural Decision Record (ADR)** "captures a single AD and its rationale", where AD means architectural decision. The collection of ADRs in a project is its **decision log**. ([adr.github.io](https://adr.github.io/))

You wrote ADRs in 6.5 and 15.4. Here they play a new role. Each pattern entry in your guide links to the ADR that proves the entry. The guide says "what we recommend". The ADR says "what we decided once, and why".

Nygard's template has five parts: Title, Context, Decision, Status and Consequences. A record "should be one or two pages long", in full sentences, written to a future developer. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions)) Section 5 shows the template.

### 3.5 What a design review is

A **design review** is a written response to someone else's proposed design, before it is built. You say what must change, what could change, and whether the design may go ahead.

The sources for this section are Google's pages on code review. They talk about code. In the words of those pages, the change under review is a "CL". This lesson applies the same principles to a design document. That transfer is the content team's choice. One line in the source supports it: design aspects are "almost never a pure style issue or just a personal preference", and they are judged on principles. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

Five principles carry the whole practice.

1. **Better, not perfect.** Approve once a change "definitely improves the overall code health", even if it is not perfect. "there is no such thing as 'perfect' code—there is only better code." ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
2. **Facts beat taste.** "Technical facts and data overrule opinions and personal preferences." If the author shows that several approaches are equally valid, accept the author's preference. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
3. **Comment on the work, not the person.** Be courteous and respectful. Explain why. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
4. **Label severity.** "Consider labeling the severity of your comments, differentiating required changes from guidelines or suggestions." The labels are "Nit:" (minor), "Optional (or Consider):" (not required) and "FYI:" (information, no action now). ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
5. **The author fixes it.** "it is the developer's responsibility to fix a CL, not the reviewer's." ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

### 3.6 What mentoring is

**Mentoring** is helping another engineer get better at the work, not doing the work for them.

Inside code review, the Google pages give three usable rules. Sections 3.7 to 3.13 add mentoring outside review.

- **Balance pointing out problems with giving direction.** Point out the problem and give direction. Letting the developer decide the fix often builds their skill. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
- **Reinforce what is good.** "people learn from reinforcement of what they are doing well and not just what they could do better." ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
- **Teach, but mark it.** Educational comments are welcome. If one is not critical, mark it "Nit:" or otherwise not mandatory. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

The teaching-session method in section 5 is content team's advice. Section 3.13 adds sourced teaching technique from Teach Tech Together; its chapters on live coding, peer instruction and giving feedback could not be read, so those are not covered.

### 3.7 Mentoring beyond code review: 1:1s, GROW, coaching, SBI, sponsorship (added 2026-11, deepening)

Review is one channel. Four more are sourced.

**The 1:1 meeting.** A **1:1** is a recurring private meeting between two people. Google re:Work says: "Choose a consistent time, generally lasting 30-60 minutes, every week or two." Both people contribute to a shared agenda. Sample topics: "What have you been up to?", "What can I help you with?", roadblocks, goal updates, administrative topics, next steps and career development. A good question for the senior person: "Is there anything I should be doing for you that I am not doing?" Steps: set a recurring meeting, share the agenda in advance, start on time, ask for feedback, review action items, and ask what else is on their mind (more issues often surface at the end). Frequent 1:1s "can identify issues early and provides a forum for the manager to give feedback and guidance." ([re:Work 1:1s](https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings))

**The GROW model.** **GROW** is a four-stage coaching sequence with sample questions. Goal: "What do you want?" Reality: "What's happening now?" Options: "What could you do?" Will: "What will you do?" It moves a person from an initial goal to a clear course of action. ([re:Work GROW](https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model))

**Coaching versus directing.** The same page names two coach types. A **teaching coach** "passes along an expertise to achieve something concrete". Use it when the person needs specific expertise for a concrete result. A **facilitating coach** asks questions and listens instead of telling. Use it when the person needs room to work through a problem. A good coach flexes the style "based on the team member's needs and receptiveness" and "knows when to stop giving advice and lets the team member choose their next steps." ([re:Work GROW](https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model)) Applied to agent work: teach directly how to write a subagent brief; ask questions when the engineer is deciding between a chain and an agent. (That application is content team's advice.)

**SBI feedback.** **SBI** (Situation, Behavior, Impact) is a three-step feedback form from the Center for Creative Leadership. Situation: "Describe the specific situation in which the behavior occurred." Behavior: "Describe the actual, observable behavior." Impact: "Describe the results of the behavior." An optional fourth step, Intent (SBII), is "Inquire about the person's original intentions", for example "What were you hoping to accomplish with that?" or "What was going on for you?" The page says pairing one-way feedback with an intent inquiry makes the conversation two-way. Impact examples on the page: "I was impressed when you addressed that issue without being asked" and "I felt frustrated when you interrupted me...". The page's own Behavior contrast: "You interrupted me while I was telling the team about the monthly budget" instead of "You were rude." The first is observable; the second is a judgment of the person. ([CCL](https://www.ccl.org/blog/feedback-you-can-fathom/))

**Sponsorship.** Lara Hogan: "To sponsor someone is to feel on the hook to help get someone promoted." It means raising someone's name so they get visible, valuable work, and it "is _not_ just giving advice and mentorship." Her four steps: learn the opportunities you have each week to raise names; find a person to sponsor; listen to their experiences, skills and growth goals; raise their name. Example actions: recommend them to lead a project or facilitate a postmortem, suggest they write a blog post or give a team talk, forward their project summary to a new audience, share feedback on their work with their manager, credit them publicly. ([Hogan](https://larahogan.me/blog/what-sponsorship-looks-like/)) The staffeng guide says the most effective Staff engineers "pair a moderate amount of mentorship with considerably more sponsorship", and that you are far more likely to change a company's long-term trajectory by growing the engineers around you than through personal heroics. ([staffeng](https://www.staffeng.com/guides/what-do-staff-engineers-actually-do))

### 3.8 Design docs and RFCs (added 2026-11, deepening)

Your patterns guide says what to do in general. A **design doc** records one design before it is built. Google's Malte Ubl describes design docs as "relatively informal documents" written by the primary authors before coding starts. They record the high-level implementation strategy and key decisions, with emphasis on trade-offs. Write one when the design problem is ambiguous and the benefits of consensus, documentation and senior review outweigh the extra work. Skip docs that are "implementation manuals" (how, with no trade-offs or alternatives).

Typical sections: context and scope ("This isn't a requirements doc. Keep it succinct!"); goals and non-goals (non-goals are "things that could reasonably be goals, but are explicitly chosen not to be goals", not negated goals); the design itself ("the place to write down the trade-offs"); alternatives considered; cross-cutting concerns (security, privacy, observability). Length: "The sweet spot for a larger project seems to be around 10-20ish pages"; a "mini design doc" of 1 to 3 pages suits incremental work. Review can become "a dangerous trap of overhead." ([Ubl](https://www.industrialempathy.com/posts/design-docs-at-google/)) This is the document you review in a written design review.

An **RFC** (request for comments) is a design doc with a public process. The Rust RFC process requires an RFC for "substantial" changes, not for refactoring or changes that strictly improve measurable quality. Minor additions to `std` go through an ACP (a lighter approval process) instead of an RFC. Steps: fork the repo; copy `0000-template.md` to `text/0000-my-feature.md`; fill in motivation, design, drawbacks and alternatives; open a pull request (its number becomes the RFC number); a sub-team triages and assigns a member; build consensus by addressing feedback as new commits, not squashing visible commits; a sub-team member proposes a **final comment period (FCP)** with a disposition (merge, close or postpone); the FCP begins after all sub-team members sign off. The FCP is a time-limited window for final objections: ten calendar days, open at least five business days, widely advertised. If substantial new arguments appear, it is cancelled and the RFC returns to development. The FCP "does not require consensus amongst all participants in the RFC thread (which is usually impossible)"; the sub-team decides and comments on its rationale. ([Rust RFCs](https://github.com/rust-lang/rfcs/blob/master/README.md))

### 3.9 Influencing without authority and cross-team disagreement (added 2026-11, deepening)

You will often lead people who do not report to you. staffeng says your authority is loaned to you, so learn to stay aligned with organisational authority. Advice: "Never surprise your manager"; share your weekly focus and ask in 1:1s how it fits their priorities; pass on context from across the organisation, making clear you are conveying information, not handing them a problem; keep your own values distinct and advocate "without getting kicked out of the room"; "People can only change so quickly." The page does not directly address disagreement. ([staffeng alignment](https://staffeng.com/guides/staying-aligned-with-authority/))

Will Larson on building alignment across teams: start with a problem statement and ask for feedback on it; form a working group with "the right folks to build consensus among key stakeholders"; "Do the initial research as a group, and iterate on the proposal as a group, but don't try to write the proposal as a group" (one member writes); ask for feedback as documents, because "document comments encourage nit-picks and minute feedback rather than more useful big picture feedback"; share the approach repeatedly. For dissent: mine for it "from the folks who are most likely to have objections"; spend extra time with people who are really frustrated. "The most common way that working groups fail is that they encounter a vocal minority that filibusters their proposal." "Consensus doesn't scale to very large groups." Small disagreements get iterated on; structural ones "escalate to someone who can effectively resolve the disagreement"; organisations must "genuinely follow disagree-and-commit" or rely on frequent escalations. ([Larson](https://lethain.com/socializing-strategy/)) This complements Google's written-outcome and escalation steps in section 4.

### 3.10 Blameless postmortems (added 2026-11, deepening)

A **postmortem** is a written review of an incident. In a **blameless** one, the Google SRE book says, you focus on "identifying the contributing causes of the incident without indicting any individual or team"; everyone is treated as acting on good intent with the information they had. Triggers the page lists: user-visible downtime or degradation beyond a threshold; data loss of any kind; on-call intervention (rollback, rerouting traffic); a resolution time above a threshold; a monitoring failure (which usually implies manual discovery); and any stakeholder may request one. Practices: "It is also important not to stigmatize frequent production of postmortems by a person or team."; "An unreviewed postmortem might as well never have existed."; "Make sure that writing effective postmortems is a rewarded and celebrated practice." Wording example: blame says "We need to rewrite the entire complicated backend system!"; blameless says "An action item to rewrite the entire backend system might actually prevent these annoying pages". Culture activities named: a "Postmortem of the month" newsletter feature, "postmortem reading clubs" and senior leadership participation. ([SRE book ch. 15](https://sre.google/sre-book/postmortem-culture/)) The page gives no template; use its ideas, not a fixed form (content team's advice).

### 3.11 Community of practice: golden paths, InnerSource, templates (added 2026-11, deepening)

A guide helps only if people find and use it. Three sourced mechanisms:

- **Golden path** (Spotify): the "opinionated and supported path" for building something, delivered as a step-by-step tutorial. It is optional ("you will not have the same support" if you leave it), opinionated, supported by the platform, one tutorial per discipline, and kept current. Spotify reports (author's account, not independent measurement) less reinventing, fewer decisions, most-read technical docs, and that most new engineers finish one in their first two weeks. Caveats on the page: tutorials seen as too long; simplifying the path can hide "a lot of black boxes"; split ownership created coordination gaps. ([Spotify](https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/))
- **InnerSource**: "the application of open source practices and principles to software development within the enterprise." Practices: guest and host teams (the guest builds the feature in the host's codebase and opens a pull request); roles of product owner, contributor and trusted committer (who reviews and mentors the contributor); README and CONTRIBUTING files; transparency about direction and decisions; prioritised mentorship by the host team. ([InnerSource Commons](https://innersourcecommons.org/learn/learning-path/introduction/))
- **Backstage software templates** are for "standardizing your tooling with your organization's best practices" and "quickly spinning up new projects". The page does not use the term "golden paths". ([Backstage](https://backstage.io/docs/overview/what-is-backstage))

Office hours and talks: no official source on office-hour format was opened, so this lesson gives none. Giving a team talk is named as a sponsorship action (3.7).

### 3.12 Measuring leadership impact (added 2026-11, deepening)

- **DORA metrics** measure delivery of one application. Throughput: change lead time, deployment frequency, failed deployment recovery time. Instability: change fail rate, deployment rework rate. The page warns: do not set the metrics as goals (they get gamed), do not rely on one metric, do not compare unlike applications, do not turn them into team competition. They do not measure mentoring or leadership directly. ([DORA](https://dora.dev/guides/dora-metrics/))
- **People measures.** Michelle Bu measures impact by her sponsored engineers' "progress" and "the directionality of that progress." ([staffeng](https://www.staffeng.com/guides/what-do-staff-engineers-actually-do))
- **Agent measures.** An eval suite should start with "20-50 simple tasks drawn from real failures". Capability evals "should start at a low pass rate"; regression evals should be nearly 100%; a capability eval that reaches high pass rates can graduate into a regression suite. ([Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Tracking a guide's adoption with pass rates before and after is content team's advice. So are the cheap signals: how many designs cite the guide, how many review findings come from the catalogue.

### 3.13 Teaching technique (added 2026-11, deepening)

Teach Tech Together gives these ideas (read as a table of contents plus the first 100,000 characters). "People learn fastest when teachers identify and clear up learners' misconceptions as the lesson is being delivered." That is **formative assessment**: it gives feedback to teacher and learner and is not pass/fail. **Summative assessment** "takes place at the end of the lesson". Novices "don't know what they don't know". Experts' mental models "include exceptions and special cases", so experts forget what is hard. Working memory "could only hold 7±2 items" (later research suggests "might be as low as 4±1"). ([Teach Tech Together](https://teachtogether.tech/en/index.html)) This supports the restate and try-a-question steps in 5.3: they are formative checks. It also supports the five-boxes-or-fewer diagram limit (content team's link). The chapter bodies for live coding, peer instruction and giving feedback were not readable, so they are not covered.

---

## 4. Architecture and execution flow

There is no software architecture in this topic. The "system" is a knowledge loop. Evidence flows from your projects to other people, and their confusion flows back to improve your documents.

### Diagram

```mermaid
flowchart TD
    P[Your three projects: measured results] --> A[Decision log: ADRs from 6.5 and 15.4]
    A --> G[Patterns guide: one entry per pattern, each linked to an ADR]
    G --> R[Written design review: labelled comments, then a verdict]
    G --> T[Teaching session: diagram, tiny example, listener restates]
    R -->|recurring flaw found| G
    T -->|what the listener got wrong| V[Revision items]
    V --> G
    R -->|disagreement settled| A
```

### Step by step

**Stage 1 — write the guide**

1. **Collect the evidence.** List each pattern you actually built in your three projects. For each one, find the ADR and the measured result.
2. **Write one entry per pattern.** Content team's advice for the fields: pattern name, when it fit, when it did not fit, a measured result from one of your projects, and a link to the decision record.
3. **Add a "when not to use it" line to every entry**, with the simplest alternative. This is content team's advice. It puts the simplicity rule into every entry. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
4. **Keep it short.** A few pages. This is content team's advice, modelled on the "one or two pages" length Nygard gives for a single decision record. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**Stage 2 — review a design**

5. **Read the whole design once before commenting.** Ask: is this a workflow or an agent, by the definitions in 3.2? Which pattern is it?
6. **Check the design against sourced principles.** Section 5.2 gives a checklist.
7. **Write each comment with a severity label and a reason.** ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
8. **Ask before you dictate.** Content team's advice: where you are unsure of the author's reason, ask a question first. This matches the guidance that letting the developer decide often builds skill. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
9. **Say what is good.** At least one comment should reinforce a sound choice. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
10. **End with a verdict and the top required changes.** This is content team's advice. The standard behind the verdict is sourced: approve when the design is definitely an improvement, not when it is perfect. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
11. **If you and the author disagree, follow the steps.** First try to reach consensus. If needed, meet, and record the outcome in writing "for future readers". Then escalate: team discussion, tech lead, maintainer, manager. "Don't let a CL sit around because the author and the reviewer can't come to an agreement." ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**Stage 3 — teach a pattern** (the method is content team's advice)

12. **Pick one pattern.** Teach it with one diagram and one tiny example.
13. **Ask the listener to restate it** in their own words.
14. **Ask the listener to try one question**, such as "would you use this pattern for X?"
15. **Record what the listener got wrong** as revision items.

**Stage 4 — close the loop**

16. **Feed the results back.** A flaw you keep finding in reviews becomes a line in the guide. A point your listener misunderstood becomes a clearer sentence in the guide. This follows a sourced idea: explanations that live only in the review tool "are not helpful to future code readers", so improve the lasting document instead. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

**Stage 5 — grow people and the practice (added 2026-11, deepening)**

17. **Set up a 1:1 rhythm.** Recurring, shared agenda, 30 to 60 minutes every week or two. ([re:Work](https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings))
18. **Pick the coaching style.** Specific expertise needed: teach. Person needs room to think: ask GROW questions (Goal, Reality, Options, Will). ([re:Work GROW](https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model))
19. **Give feedback in SBI form.** Name the situation, the observable behaviour and its impact; optionally ask about intent. ([CCL](https://www.ccl.org/blog/feedback-you-can-fathom/))
20. **Sponsor, not only advise.** Each week, look for a chance to raise a colleague's name. ([Hogan](https://larahogan.me/blog/what-sponsorship-looks-like/))
21. **For a large or ambiguous design, write a design doc first** (or an RFC if it needs a public process), then review it as in Stage 2. ([Ubl](https://www.industrialempathy.com/posts/design-docs-at-google/))
22. **After an incident, run a blameless postmortem** and review it. ([SRE book](https://sre.google/sre-book/postmortem-culture/))
23. **Check the signals** in 3.12, without turning them into targets.

---

## 5. Small working example

This topic has no code. The examples are three short documents. Each is a **learning prototype**: a shape to learn from, not a finished document to copy.

### 5.1 One pattern entry, linked to a decision record (learning prototype)

First, the decision record template. Your own 15.4 records use MADR headings, not this one. This lesson shows Nygard's five-part outline because it is the shortest. It maps onto MADR like this (content team's mapping): Context = Context and Problem Statement; Decision = Decision Outcome; Status = the `Status:` line; Consequences = Consequences. Link your guide entries to your `ADR-nnn` files in `refarch/adr/`.

```text
Title:        short noun phrase, numbered, e.g. "ADR 1: Deployment on Ruby on Rails 3.0.10"
Context:      forces at play (technological, political, social, project-local); value-neutral
Decision:     "We will ..." in full sentences, active voice
Status:       proposed | accepted | deprecated/superseded (point to replacement)
Consequences: all of them, not only the positive ones
```

Not run by the content team — you will run and verify it in the lab.

This is a condensed outline, not a verbatim copy of the original page. Source: [Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

Now one guide entry. The fields are the content team's design, not a source's. Angle brackets mark what you fill in from your own project.

```text
Pattern:        Routing
What it is:     Classify the input, then send it to a specialised follow-up task.
It fit when:    <the case in your project where input categories were clearly distinct>
It did not fit: <a case where you tried or considered it and it was wrong, and why>
Measured:       <your number, the project it came from, and how you measured it>
Do not use if:  <condition>. Simplest alternative: <one prompt, or a fixed chain>.
Decision record: <ADR number and title from your decision log>
Maturity:       Emerging (pattern name from one vendor's article)
```

Not run by the content team — you will run and verify it in the lab.

The "What it is" line is from [building effective agents](https://www.anthropic.com/engineering/building-effective-agents). All other fields are content team's advice.

**What each important part does**

- **Title, numbered.** ADR titles are numbered in sequence, and "Numbers will not be reused." So a link from your guide to "ADR 7" always points to the same decision. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Context, value-neutral.** State the forces at play without arguing for a side. The reader should be able to see the problem before they see your answer. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Decision, "We will ...".** Full sentences, active voice. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Status.** "proposed", "accepted", or "deprecated"/"superseded" by a later ADR. If your guide links to a superseded record, the entry is out of date. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Consequences.** "All consequences should be listed here, not just the 'positive' ones." Your "It did not fit" line often comes straight from here. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Measured.** This is the line that makes the entry yours. Leave it blank rather than guess. An invented number is worse than none.
- **Do not use if.** Every entry names the simplest alternative. A reader who needs less should be told so.

### 5.2 A written review of a small flawed design (learning prototype)

Here is a short design proposal. It has planted flaws.

```text
Design: FAQ answer bot
Every customer question goes to a lead agent. The lead agent starts three
subagents for every question. Each subagent is told: "research this".
A tool, read_doc(path), takes a relative path to a policy document.
The steps are always the same: find the document, extract the answer, format it.
We will ship when the demo looks good.
```

Not run by the content team — you will run and verify it in the lab.

This design is made up by the content team for teaching.

Before the review, here is the comment label template.

```text
Nit: <minor point; technically should be done but low impact>
Optional (or Consider): <idea that is not required>
FYI: <information, no action needed in this change>
Optional (question): <a non-required comment phrased as a question> (content team's label)
```

Not run by the content team — you will run and verify it in the lab.

Placeholders in angle brackets were added by the content team and paraphrase the page. The page says a Nit is minor: technically you should do it, but it will not hugely impact things. So a Nit is not ignorable. "Optional (or Consider)" is the label for what is not required. Source: [review comments](https://google.github.io/eng-practices/review/reviewer/comments.html)

The source names labels for the non-required comments only. In this lesson we add our own label, "Required:", for changes that must happen. That label is content team's advice.

We add one more label of our own: "Optional (question):" is a non-required comment phrased as a question (content team's label). Use it when you are unsure of the author's reason and want to ask before you suggest a change.

Now the review.

```text
Review of "FAQ answer bot"

Good: the three steps (find, extract, format) are stated clearly. That makes
the design easy to reason about.

Required: The steps never change, so this fits a fixed prompt chain. What does
the lead agent decide that code could not? If nothing, please use a chain.
Why: the simplest solution should be tried first, and agents cost more.

Required: Please add an evaluation plan before shipping. Start with about 20
real questions and judge the outcome. Why: "the demo looks good" is one run.

Required: If subagents stay, each needs an objective, an output format, tool
guidance and clear boundaries. Why: "research this" invites duplicated work.

Optional: Consider making read_doc take an absolute path, so a wrong
directory cannot be passed by mistake.

FYI: Published, not ours: multi-agent systems use about 15x the tokens of
chat (Anthropic's own data, multi-agent research system). Worth measuring
your own number.

Verdict: not ready to build. Top changes: (1) chain instead of lead agent,
(2) evaluation plan. Happy to talk through either one.
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- **"Good:" comes first.** People learn from reinforcement of what they do well. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
- **First Required comment.** It rests on the simplicity rule, on the workflow definition (predefined code paths), and on the prompt chaining fit (a task that splits into fixed subtasks). It asks a question before it states the fix. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Second Required comment.** The source advice is to start evaluation small, with about 20 real queries, and to judge outcomes and reasonable process rather than one fixed path. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Third Required comment.** Each subagent needs an objective, an output format, tool or source guidance and clear boundaries. Vague instructions caused duplicated work in the published system. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) The same post says effort should scale with complexity: one agent with 3 to 10 tool calls for simple fact-finding. Three subagents for every FAQ question does not scale effort to the task.
- **Optional comment.** The source says to "Poka-yoke your tools", which means changing the arguments so that mistakes are harder. Its own example is requiring absolute file paths over relative ones. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **FYI comment.** It gives a fact and asks for nothing now. The figure is from [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system).
- **Every comment has a "Why".** Explaining why is part of the comment standard. Each "why" is a fact or a principle, not a taste. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html), [review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
- **No comment names the author.** Every sentence is about the design. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
- **The reviewer does not rewrite the design.** Fixing it is the author's job. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))
- **Verdict and top changes.** Content team's advice: end with a clear verdict and the most important required changes, so the author knows what to do first.

**A checklist for reviewing an agent design**

| Question | Source |
|---|---|
| Is this the simplest design that works? Is the added complexity measured? | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| Workflow or agent? Does the task really have an unpredictable number of steps? | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| If multi-agent: does the task value justify the token cost? Does the task need shared context or have many dependencies (the post calls these "not a good fit")? Separately, does it have enough parallelizable subtasks (the post says most coding tasks have fewer than research)? | [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Does each subagent get an objective, output format, tool guidance and boundaries? | [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Are the tools hard to misuse, and documented and tested? | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| Does the design show the agent's planning steps (transparency)? | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| Is there an evaluation plan? For agents that change state, does it check the final state and checkpoints? | [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Can a stateful agent resume from a checkpoint? Is there production tracing? | [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Does a framework hide the prompts? Does the team understand the framework code? | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |

Content team's advice adds three more checks that the sources in this brief do not state: is there an iteration cap, is there human approval before a write action, and is the cost bounded? You met these in 2.2, 10.6 and 11.1.

### 5.3 A teaching session plan (learning prototype)

The whole plan is content team's advice.

```text
Pattern taught:    <one pattern, e.g. evaluator-optimizer>
Listener:          <who, and what they already know>
1. Diagram:        <one drawing, drawn live, five boxes or fewer>
2. Tiny example:   <one case from your project, in three sentences>
3. Restate:        "Tell me in your own words what this pattern does."
4. Try a question: "Would you use it for <new case>? Why or why not?"
5. Got wrong:      <what the listener misunderstood>
6. Revision items: <what you will explain better, and where in the guide>
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- **One pattern only.** One idea per session, as in this curriculum.
- **Restate.** You find out what the listener understood, not what you said.
- **Try a question.** A new case tests whether the listener can apply the pattern, not just repeat it.
- **Got wrong.** This is the most useful line. A misunderstanding usually shows a weak sentence in your guide.
- **A stand-in listener.** If no person is available, a written explanation plus a model playing a novice is a weaker substitute. Say that it is a stand-in when you report the result.

### 5.4 An anti-pattern catalogue as a review checklist (added 2026-11, deepening) (learning prototype)

Each row: symptom, how to spot it in a design doc or prompt diff, documented fix, source. The layout is content team's advice; every row's content comes from the source.

| Symptom | Spot it by | Documented fix | Source |
|---|---|---|---|
| Agent used where a workflow would do | Steps never change | Find "the simplest solution possible"; add complexity only with measurable benefit | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |
| Over-spawning | "50 subagents for simple queries" | Scaling rules in the prompt | [multi-agent](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Endless searching | Agent "scouring the web endlessly for nonexistent sources" | Explicit guardrails | same |
| Vague delegation, duplicated work | Subagents told only "research this" | Objective, output format, tool and source guidance, clear task boundaries | same |
| Content-farm sources preferred | Weak sources in answers | Source-quality heuristics in the prompt | same |
| Bad tool descriptions | "Bad tool descriptions can send agents down completely wrong paths" | Test and rewrite descriptions; a tool-testing agent that did this gave "a 40% decrease in task completion time for future agents" | same |
| Claiming done without a check | "Claude said it was done and it wasn't quite, usually because it had no way to check its own work" | Give a pass/fail check; ask for evidence (command and output) | [best practices](https://code.claude.com/docs/en/best-practices) |
| Must-never rule only in a prompt | Rule lives in CLAUDE.md text; the page calls such instructions "non-deterministic" | Hook, deny rule or managed setting. "A prompt alone can't guarantee either of those." Caveat: a deny rule alone matches tool calls, not intent, so a script can get around a `Read` deny; add the sandbox (`/sandbox`) for OS-level limits. By default Claude can still ask to retry a blocked command outside the sandbox through the normal permission flow; strict sandbox mode (the `/sandbox` Overrides tab) turns that retry off, so for a never-rule use strict mode | same |
| Auto mode as the only guard | No deny rules | "Auto mode is a classifier model judging each action rather than a hard rule ... your 'never' rules belong in deny rules or hooks." | same |
| Model-based hook used as enforcement | A `prompt` or `agent` hook blocks an action | Such a hook "asks another model to decide, so it isn't deterministic either"; use `command`, `http` or `mcp_tool` hooks, plus `onFailure: "block"` if the action must stop when the hook itself fails | same |
| Too many enforced rules | A long deny list | "If you ever find yourself at forty of them, most are probably preferences that Claude could have weighed on its own." | same |
| Bloated CLAUDE.md | Long file, ignored lines | Every line "takes a little of Claude's attention on every task"; adding IMPORTANT probably will not fix an ignored line | same |
| Over-eager reviewer | Review always finds something | "A reviewer that's asked to find problems will always find something." Scope it (see the prompt below) | same |
| Framework hides prompts | Nobody can show the prompt text | Start with direct API calls; understand framework code | [building effective agents](https://www.anthropic.com/engineering/building-effective-agents) |

Two configuration examples show "rules with zero exceptions" as settings, not prose. They are copied from the best-practices page and belong in `.claude/settings.json` (shown there as two separate examples). **Learning prototype.**

```json
{
  "permissions": {
    "allow": ["Bash(pnpm tsc --noEmit)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./.env.local)", "Read(./secrets/**)"]
  }
}
```

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }
        ]
      }
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

**What each part does.** `deny` rules hold in every permission mode, so they suit never-rules. The page's example also puts `git push` under `ask` (see the permissions docs for its exact behaviour). A deny rule is not complete enforcement: "Rules match tool calls, not intent." The `Read` rule catches `cat .env` but "won't catch a script that opens the file", and a `WebFetch` deny "does nothing about `curl` to that same domain, unless the sandbox is on". For an OS-level limit, turn on the sandbox with `/sandbox`; it picks up `Read` deny rules, and the page says for anything security-related you want both. The plain sandbox is not a hard guarantee: "By default Claude can still ask to retry a blocked command outside the sandbox, and that request goes through the normal permission flow." Strict sandbox mode, in the `/sandbox` Overrides tab, turns that retry off, and the page's table lists "the sandbox in strict mode" as the deterministic control. For a never-rule, use strict mode. The `Stop` hook is a `command` hook (deterministic): exit code 2 blocks the stop and stderr goes back to Claude as the reason. After eight blocked stops in a row with no tool call between them, Claude Code overrides the next block; the cap is raised with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. In a design review, ask: which rules here are in config and which are only prose? ([best practices](https://code.claude.com/docs/en/best-practices))

A review prompt scoped against a spec (copied from the same page; keep "skip style", because without it the reviewer "will always find something"):

```text
use a subagent to review the rate limiter diff against SPEC.md, check every requirement is implemented and the listed edge cases have tests, report gaps that affect correctness and skip style
```

Not run by the content team — you will run and verify it in the lab.

### 5.5 Reviewing prompt and eval diffs (added 2026-11, deepening) (learning prototype)

A prompt change is a code change. The routine below is assembled by the content team from two sources; no official source states it as one practice.

1. Require the eval diff in the pull request. The promptfoo GitHub Action (`promptfoo/promptfoo-action@v1`) runs when a PR changes prompt files and posts a PR comment with a before-versus-after comparison and a link to a web viewer. Inputs: `github-token` (required), `prompts` (required glob of prompt files, for example `'prompts/**/*.json'`), `config` (required path to the promptfoo config, for example `'prompts/promptfooconfig.yaml'`), `openai-api-key` (optional), `cache-path` (optional). It needs `pull-requests: write` permission. The exact workflow YAML could not be read from the source, so none is shown here; a Claude-specific setup was also not shown. ([promptfoo](https://www.promptfoo.dev/docs/integrations/github-action/))
2. Read a few transcripts of changed cases. Failures "should seem fair: it's clear what the agent got wrong and why". Transcripts tell you whether the agent erred or the grader rejected a valid solution. The page says a 0% pass rate across many trials (i.e. 0% pass@100) "is most often a signal of a broken task, not an incapable agent". That is about roughly 100 trials. With only 3 trials, a 0% task is a prompt to read transcripts and check the grader, not the strong signal the page describes. ([Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
3. Check the eval itself. Failure modes: ambiguity, grader bugs (one grader rejected a value differing only in rounding precision), saturation (100% gives no improvement signal) and gaming. Include cases where behaviour should occur and cases where it should not. Grade outcomes ("the final state in the environment"), not the exact path. ([Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
4. Know the two scores. **pass@k**: at least one correct in k attempts (rises with k). **pass^k**: all k succeed (falls with k). Ask which one the PR reports and whether it fits the use. Per the page, pass^k "especially matters for customer-facing agents where users expect reliable behavior every time", and pass@k is for "tools where one success matters". At k=1 the two scores are identical (both equal the per-trial success rate), so for a single run the number to quote is pass@1. ([Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
5. Ask whether the change could break a case that is not in the eval set (content team's advice).

### 5.6 A STAR story for R9 (added 2026-11, deepening) (learning prototype)

The MIT career centre's **STAR** method: Situation (about 20% of the answer), Task (about 10%), Action (about 60%, "the actions that you personally took"), Result (about 10%, quantified where possible, plus lessons learned). The percentages are a rough guide. Pitfalls: untruthful answers, "we" language (say "I" and how you contributed), vague or yes/no answers, unrelated examples, memorised scripts (prepare outlines). ([MIT CAPD](https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews)) Our mapping (advice): this topic gives five story candidates: guide written, flawed design reviewed, pattern taught, postmortem facilitated, cross-team disagreement resolved.

```text
Story:     Review of a flawed agent design
Situation: <team, design, why a review was needed>
Task:      <what I was responsible for>
Action:    <what I did: read once, labelled comments, verdict; use "I">
Result:    <a number from my project, plus what I learned>
```

Not run by the content team — you will run and verify it in the lab.

An outline, not a script (outline layout is content team's advice).

### 5.7 An SBI feedback example (added 2026-11, deepening) (learning prototype)

Template from CCL; the filled example is content team's, built on the same step wording.

```text
Situation: In yesterday's design review of the FAQ bot,
Behavior:  you answered each of my questions with a measured token count from your test run,
Impact:    so I could approve the cost section without further rounds.
Intent (optional): "What were you hoping to accomplish with that?"
```

Not run by the content team — you will run and verify it in the lab. Practise this and the 1:1 as role-play with a real person if possible. The sources describe the methods, not how to practise them; the practice plan is ours.

---

## 6. Real-world use

**The guide lives next to the decision log.** In a team, the patterns guide sits in the same place as the ADRs and links to them. When an ADR is superseded, the guide entry that links to it is checked. The status values that make this possible are part of the ADR template. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**Reviews are written and labelled.** A written review can be read later by someone who was not in the room. When a disagreement is settled in a meeting, the outcome is recorded in writing "for future readers". ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**Reviews do not stall work.** If author and reviewer cannot agree, the matter is escalated rather than left open. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**Production lessons become guide entries.** The published multi-agent case study lists lessons that only appear in production: stateful agents need to resume from checkpoints, full production tracing helps debug non-determinism, and **rainbow deployments** shift traffic gradually while old and new versions run together. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) A mature guide has a short "running it in production" note per pattern, drawn from your own incidents (topic 13.9).

**Cost belongs in the guide.** A guide that recommends a multi-agent pattern without a cost line misleads the reader. The published figure is about 15 times the tokens of chat. Quote your own measured figure beside it. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Review is where most mentoring happens.** A reviewer who explains why, labels teaching comments as not mandatory, and lets the author choose the fix is mentoring in every review. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html), [review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**Delivery of knowledge (added 2026-11, deepening).** Teams that scale this work use a golden path or InnerSource, not just a document. A golden path is an optional, supported tutorial; a trusted committer reviews and mentors contributors from other teams. ([Spotify](https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/), [InnerSource Commons](https://innersourcecommons.org/learn/learning-path/introduction/))

**Big designs go through a design doc or RFC (added 2026-11, deepening).** The Rust project requires an RFC for substantial changes and uses a final comment period for last objections. ([Rust RFCs](https://github.com/rust-lang/rfcs/blob/master/README.md))

**Incidents feed the guide (added 2026-11, deepening).** SRE teams write blameless postmortems after triggers such as data loss or an on-call rollback, and review every one. Lessons from your agent incidents become lines in the guide. ([SRE book](https://sre.google/sre-book/postmortem-culture/))

**Prompt changes are reviewed with an eval diff (added 2026-11, deepening).** A CI action can post before-and-after results on each PR that touches prompts. ([promptfoo](https://www.promptfoo.dev/docs/integrations/github-action/))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The pattern vocabulary is Emerging.** It comes from one vendor's article. That article itself notes that much of the tooling landscape has changed since December 2024. Another team may use different names for the same shapes. Define each name in your guide. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Published numbers are not your numbers.** The 4x and 15x figures come from Anthropic's own data, not ours. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Three projects are thin evidence.** A pattern that fit once has not been proven in general. Say how many times you used it.
- **The review rules were written for code.** Applying them to design documents is the content team's transfer, as section 3.5 says.
- **Teaching technique has partial sourcing.** The restate and try-a-question steps are content team's advice, supported by the formative-assessment idea in 3.13. Teach Tech Together's chapters on live coding, peer instruction and giving feedback could not be read.
- **A guide goes stale.** A link to a superseded ADR is the usual sign.
- **What could not be verified (added 2026-11, deepening).** No official source was opened for office-hours format, for a definition of mentorship itself (Hogan does not define it), for measuring mentoring beyond DORA's delivery metrics and one staffeng quote, or for the exact promptfoo workflow YAML. No official source says how to review agent prompts as a practice; the routine in 5.5 is assembled from two pages. The staffeng alignment page does not address disagreement, and Larson's page says nothing on 1:1s. Treat the Spotify results as the author's account.
- **Design docs can become overhead.** Ubl warns review can be "a dangerous trap of overhead"; use a 1 to 3 page mini doc for incremental work. ([Ubl](https://www.industrialempathy.com/posts/design-docs-at-google/))
- **Consensus has limits.** Rust's RFC page says the final comment period "does not require consensus amongst all participants in the RFC thread (which is usually impossible)", and Larson says it "doesn't scale to very large groups". Plan an escalation path. ([Rust RFCs](https://github.com/rust-lang/rfcs/blob/master/README.md), [Larson](https://lethain.com/socializing-strategy/))
- **DORA is not a leadership score.** It measures one application's delivery, and metrics set as goals get gamed. ([DORA](https://dora.dev/guides/dora-metrics/))
- **Golden paths have costs.** Long tutorials, hidden black boxes and coordination gaps. ([Spotify](https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Decision log only, no guide | Nothing extra to maintain. Every decision is already recorded. ([adr.github.io](https://adr.github.io/)) | A reader must read every record to find the general lesson. |
| Point to the vendor article only | No writing at all. | No evidence from your systems, and no "when it did not fit for us". |
| Review in a meeting, not in writing | Faster conversation. | Nothing remains for future readers unless the outcome is written down. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html)) |
| Fix the design yourself | Fast result. | The author learns less, and fixing is the author's responsibility. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html)) |

**When not to use these practices**

- **Do not write a pattern entry without evidence.** If you have not built it and measured it, link to the source article and say "not yet used here".
- **Do not hold a design to perfection.** If it is definitely an improvement, approve it and mark the rest as "Nit:" or "Optional:". ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
- **Do not argue a pure preference.** If the author shows that several approaches are equally valid, accept theirs. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))
- **Do not use the guide to recommend complexity.** The guide's first advice should be the simplicity rule. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Do not write a long guide.** Content team's advice: a few pages, so that people read it.

---

## 8. Common mistakes

**1. A guide that copies the vendor's table and adds nothing**

- *How to spot it:* no entry mentions your projects, a number you measured, or an ADR.
- *How to fix it:* add the "It fit when", "Measured" and "Decision record" fields to each entry (content team's advice).

**2. Only the good news**

- *How to spot it:* no entry has a "did not fit" or "do not use if" line. Linked ADRs list only positive consequences.
- *How to fix it:* "All consequences should be listed here, not just the 'positive' ones." Add the simplest alternative to each entry. ([Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**3. Quoting published numbers as if they were yours**

- *How to spot it:* "multi-agent costs 15x" appears with no source and no project name.
- *How to fix it:* name the source for published figures, and give your own measured figure separately. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**4. Review comments with no severity**

- *How to spot it:* the author cannot tell which comments block the design. They fix the small ones and miss the large one.
- *How to fix it:* label each comment. Use "Nit:", "Optional:" and "FYI:" for what is not required. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

**5. Comments about the person**

- *How to spot it:* sentences that start with "you" and judge, such as "you clearly did not think about cost".
- *How to fix it:* comment on the design, and explain why. "The design has no cost limit. Why this matters: ..." ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

**6. Opinion presented as a requirement**

- *How to spot it:* a "Required" comment whose only reason is "I prefer" or "we usually".
- *How to fix it:* give a fact, a measurement or a principle. If there is none, downgrade it to "Optional:" or drop it. "Technical facts and data overrule opinions and personal preferences." ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**7. Holding out for the perfect design**

- *How to spot it:* a design goes through many review rounds, and each round raises new small points.
- *How to fix it:* ask one question: is it definitely better than what exists? If yes, approve. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**8. Rewriting the design for the author**

- *How to spot it:* your review contains a full replacement design.
- *How to fix it:* point out the problem, give direction, and let the author decide. Fixing is the author's responsibility. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

**9. A review with no verdict**

- *How to spot it:* the review ends after the last comment. The author does not know whether to proceed.
- *How to fix it:* end with a verdict and the top required changes (content team's advice).

**10. A disagreement left open**

- *How to spot it:* the design has been waiting for days on one unresolved comment.
- *How to fix it:* try for consensus, then meet and record the outcome in writing, then escalate. ([review standard](https://google.github.io/eng-practices/review/reviewer/standard.html))

**11. Explanations that live only in the review thread**

- *How to spot it:* you explain the same point in a third review.
- *How to fix it:* put the explanation in the design document or the guide. Explanations only in the review tool do not help future readers. ([review comments](https://google.github.io/eng-practices/review/reviewer/comments.html))

**12. Teaching by talking only**

- *How to spot it:* the session ends and you cannot say what the listener misunderstood.
- *How to fix it:* ask the listener to restate the pattern and to try a question. Record what they got wrong (content team's advice).

**Added 2026-11 (deepening)**

**13. A never-rule written only as a prompt line**

- *How to spot it:* "never touch .env" appears only in CLAUDE.md or a system prompt.
- *How to fix it:* those instructions are "non-deterministic". Use a deny rule, a hook or a managed setting. ([best practices](https://code.claude.com/docs/en/best-practices))

**14. A prompt hook treated as enforcement**

- *How to spot it:* a `prompt` or `agent` hook is the only thing stopping a harmful action.
- *How to fix it:* it "isn't deterministic either". Use a `command`, `http` or `mcp_tool` hook; add `onFailure: "block"` if the action must stop when the hook fails. ([best practices](https://code.claude.com/docs/en/best-practices))

**15. A reviewer prompt with no scope**

- *How to spot it:* every review returns many style points.
- *How to fix it:* give it a spec and say "skip style". ([best practices](https://code.claude.com/docs/en/best-practices))

**16. Approving a prompt change with no eval diff**

- *How to spot it:* the PR changes `prompts/**` and shows only "looks better".
- *How to fix it:* require the before-and-after comparison and read changed transcripts. ([promptfoo](https://www.promptfoo.dev/docs/integrations/github-action/), [Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**17. Reading a 0% pass rate as a weak agent**

- *How to spot it:* a team wants to drop the agent after many failed trials.
- *How to fix it:* the page says 0% across many trials (i.e. 0% pass@100) "is most often a signal of a broken task, not an incapable agent". With only a few trials the signal is weaker, so read transcripts and check the grader. ([Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**18. Feedback that judges the person**

- *How to spot it:* "you are careless" with no situation or behaviour.
- *How to fix it:* use SBI: situation, observable behaviour, impact; ask about intent. ([CCL](https://www.ccl.org/blog/feedback-you-can-fathom/))

**19. Advice only, never sponsorship**

- *How to spot it:* you mentor someone for months and have never raised their name.
- *How to fix it:* recommend them for a project, a postmortem facilitation or a talk. ([Hogan](https://larahogan.me/blog/what-sponsorship-looks-like/))

**20. Blame in a postmortem**

- *How to spot it:* an individual is named as the cause; people avoid writing postmortems.
- *How to fix it:* focus on contributing causes, reward the practice and review every postmortem. ([SRE book](https://sre.google/sre-book/postmortem-culture/))

**21. Writing a proposal by committee**

- *How to spot it:* a working group has edited one document for weeks.
- *How to fix it:* research and iterate as a group, but one member writes. ([Larson](https://lethain.com/socializing-strategy/))

**22. Using DORA numbers as a personal score**

- *How to spot it:* a metric becomes someone's target.
- *How to fix it:* use it as a conversation starter for one application, not a goal. ([DORA](https://dora.dev/guides/dora-metrics/))

**23. STAR answer in "we" language**

- *How to spot it:* the Action part never says what you personally did.
- *How to fix it:* use "I", name your contribution, add a number to the Result. ([MIT CAPD](https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague says: "Our patterns guide can just link to the vendor article." What does a guide entry built from your own projects add? Name the fields you would include, and say why each "when not to use it" line should name a simpler alternative.
2. You are reviewing a design and you find one serious problem and four small ones. How do you write the review so that the author can tell them apart? What standard do you use to decide whether to approve? What do you do if the author disagrees with your serious point?
3. Two goals of review were named in this lesson. What is the second one? Give three things a reviewer can do in a written review that help the author improve, and say why rewriting the design for the author is not one of them.

**Added 2026-11 (deepening)**

4. A colleague asks you for help choosing between a chain and an agent. Which coaching style do you use, and which GROW question comes first? Then give SBI feedback on a behaviour you saw, in three sentences.
5. A reviewer finds an agent design where the "never delete production data" rule is only a line in the prompt. Explain why that is a defect, and name two ways to enforce it that are deterministic. Why is a `prompt` hook not one of them?
6. You are asked to show leadership impact in an interview and in a team review. Tell one STAR story with "I" and a number. Then say why DORA numbers are the wrong score for you.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Building effective agents (Anthropic) — https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system (Anthropic) — https://www.anthropic.com/engineering/multi-agent-research-system
- Documenting Architecture Decisions (Nygard) — https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- Google Engineering Practices: The Standard of Code Review — https://google.github.io/eng-practices/review/reviewer/standard.html
- Google Engineering Practices: How to Write Code Review Comments — https://google.github.io/eng-practices/review/reviewer/comments.html
- Architecture Decision Records — https://adr.github.io/

Added 2026-11 (deepening), all from `resources.md`:

- Google re:Work, one-on-ones — https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings
- Google re:Work, GROW — https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model
- CCL, Feedback you can fathom — https://www.ccl.org/blog/feedback-you-can-fathom/
- Lara Hogan, sponsorship — https://larahogan.me/blog/what-sponsorship-looks-like/
- staffeng, what Staff engineers do — https://www.staffeng.com/guides/what-do-staff-engineers-actually-do
- staffeng, staying aligned with authority — https://staffeng.com/guides/staying-aligned-with-authority/
- Design docs at Google — https://www.industrialempathy.com/posts/design-docs-at-google/
- Rust RFCs README — https://github.com/rust-lang/rfcs/blob/master/README.md
- Will Larson, Socializing strategy — https://lethain.com/socializing-strategy/
- Google SRE book, Postmortem Culture — https://sre.google/sre-book/postmortem-culture/
- Spotify golden paths — https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/
- InnerSource Commons — https://innersourcecommons.org/learn/learning-path/introduction/
- Backstage — https://backstage.io/docs/overview/what-is-backstage
- DORA metrics — https://dora.dev/guides/dora-metrics/
- Anthropic, Demystifying evals for AI agents — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- promptfoo GitHub Action — https://www.promptfoo.dev/docs/integrations/github-action/
- Claude Code best practices — https://code.claude.com/docs/en/best-practices
- MIT CAPD, STAR — https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews
- Teach Tech Together — https://teachtogether.tech/en/index.html

**Not verified in the brief — treat with care**

- The brief read each page through a tool that returns a processed summary. Quotes are as that tool returned them, not checked against the raw pages.
- Mentoring outside code review is now sourced (3.7 to 3.13), but the teaching-session method itself is content team's advice; Teach Tech Together chapters on live coding, peer instruction and giving feedback were not readable.
- The Google pages are about code review. Applying them to design documents is the content team's choice.
- The brief does not define the term "CL". This lesson says only that the pages use it for the change under review.
- The publication dates of the two Anthropic articles were not shown to the brief's author.
- The 15.4 outputs (folder, MADR headings, Status and Confidence lines) are taken from 15.4's lesson.md, read in part. Its lab, solution and rubric were not checked against this lesson. The mapping from Nygard to MADR in 5.1 is content team's.
- The pattern-entry fields, the "Required:" label, the verdict line and the three extra review checks (iteration cap, human approval, bounded cost) are content team's advice, not statements from the sources.
