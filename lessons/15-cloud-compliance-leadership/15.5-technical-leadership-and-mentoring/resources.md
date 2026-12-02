# Resource brief: 15.5 Technical leadership: documenting patterns, reviewing other people's agent designs, mentoring

Outcome: write a short "agentic patterns" guide from your projects, review a flawed design in writing, and teach one pattern to another person. Prerequisite: 15.4. JD: R9. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Quotes below are as returned by that tool. Per the TOPICS.md note, this topic is mostly writing and reasoning: the practice tasks should be a guide to write, a flawed design to review in writing, and a teaching session, not a code build. The prerequisite 15.4 lesson.md and exercise.md were read on 2026-11-26. 15.4 names: a `refarch/` folder (evidence.md, qr.md, architecture.md, glossary.md, `adr/ADR-001-<short-name>.md`); nine layers (Entry and identity, Orchestration, Tools and MCP access, Context and memory, Guardrails and approvals, Evaluation, Observability, Cost controls, Deployment); ADRs use MADR headings (Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome, Consequences) plus `Status:` (Proposed, Accepted, Superseded by ADR-nnn) and `Confidence:` (Low, Medium, High) lines; quality requirements are `QR-n` rows; the decision log is append-only; invented numbers are labelled ASSUMED; 15.4 uses the word "pattern" with one name per pattern in glossary.md.

## 1. Key facts

1. Anthropic separates two kinds of system. Workflows: "Workflows are systems where LLMs and tools are orchestrated through predefined code paths." Agents: "LLMs dynamically direct their own processes and tool usage." https://www.anthropic.com/engineering/building-effective-agents
2. Pattern 1, prompt chaining: splits a task into sequential LLM steps with optional checks between them. Use when the task splits cleanly into fixed subtasks and you accept more latency for accuracy. https://www.anthropic.com/engineering/building-effective-agents
3. Pattern 2, routing: classifies an input and sends it to a specialised follow-up task. Use when distinct input categories are better handled separately (for example simple queries to a smaller model). https://www.anthropic.com/engineering/building-effective-agents
4. Pattern 3, parallelization: runs subtasks at the same time ("sectioning") or runs the same task several times ("voting"). Use for speed or for several perspectives to raise confidence. https://www.anthropic.com/engineering/building-effective-agents
5. Pattern 4, orchestrator-workers: a central LLM breaks the task down, delegates to worker LLMs and synthesises results. Use when subtasks cannot be predicted in advance (for example multi-file code changes). https://www.anthropic.com/engineering/building-effective-agents
6. Pattern 5, evaluator-optimizer: one LLM generates, another evaluates and gives feedback in a loop. Use when evaluation criteria are clear and iteration measurably helps. https://www.anthropic.com/engineering/building-effective-agents
7. Autonomous agent: LLMs using tools based on environmental feedback in a loop. Use when the number of steps is hard to predict. The article warns "the autonomous nature of agents means higher costs", so test in sandboxed environments. https://www.anthropic.com/engineering/building-effective-agents
8. Simplicity rule: find "the simplest solution possible, and only increasing complexity when needed"; add complexity only with measurable benefit. https://www.anthropic.com/engineering/building-effective-agents
9. Framework caution: frameworks can "create extra layers of abstraction that can obscure the underlying prompts". Start with direct API calls and understand any framework code you use. https://www.anthropic.com/engineering/building-effective-agents
10. Tool design (agent-computer interface, ACI): "invest just as much effort in creating good agent-computer interfaces"; "Poka-yoke your tools" (change arguments so mistakes are harder); require absolute filepaths over relative ones. https://www.anthropic.com/engineering/building-effective-agents
11. The article's summary principles: keep the design simple, show the agent's planning steps (transparency), craft the ACI with thorough tool documentation and testing. https://www.anthropic.com/engineering/building-effective-agents
12. Multi-agent evidence for a pattern entry: the research system is orchestrator-worker. A lead agent plans and spawns subagents; subagents return condensed findings; the lead synthesises. https://www.anthropic.com/engineering/multi-agent-research-system
13. Cost and fit numbers from that post, from Anthropic's own data ("In our data, agents typically use about 4× more tokens than chat interactions"; "multi-agent systems use about 15× more tokens than chats"), so the task value must justify the cost. Fit: "some domains that require all agents to share the same context or involve many dependencies between agents are not a good fit for multi-agent systems today"; "most coding tasks involve fewer truly parallelizable tasks than research". Only the 90.2% result is called an internal eval by the page. https://www.anthropic.com/engineering/multi-agent-research-system
14. Delegation lesson: give each subagent an objective, output format, tool/source guidance and clear boundaries; vague instructions caused duplicated work. Effort should scale with complexity (1 agent with 3-10 tool calls for simple fact-finding; 2-4 subagents with 10-15 calls each for comparisons). https://www.anthropic.com/engineering/multi-agent-research-system
15. Evaluation lesson: judge outcomes and reasonable process, not one fixed path. Start small (about 20 real queries). For state-changing agents, evaluate final state and checkpoints. https://www.anthropic.com/engineering/multi-agent-research-system
16. Production lessons: stateful agents need resume from checkpoints; full production tracing helps debug non-determinism; rainbow deployments shift traffic gradually while old and new versions run together. https://www.anthropic.com/engineering/multi-agent-research-system
17. ADR definitions: an Architectural Decision Record "captures a single AD and its rationale"; the collection of ADRs in a project is its "decision log". https://adr.github.io/
18. Nygard's ADR template has five parts. Title (short noun phrase, numbered sequentially, "Numbers will not be reused"). Context (forces at play, value-neutral language). Decision (full sentences, active voice, "We will..."). Status ("proposed", "accepted", or "deprecated"/"superseded" by a later ADR). Consequences ("All consequences should be listed here, not just the 'positive' ones."). https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
19. Length and tone for a decision record: it "should be one or two pages long", written to a future developer in full sentences. This is a good size model for a short patterns guide too (that last link is advice, see section 7). https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
20. Review standard (Google): the aim is that "the overall code health of Google's code base is improving over time"; approve once a change "definitely improves the overall code health", even if not perfect. "there is no such thing as 'perfect' code—there is only better code." https://google.github.io/eng-practices/review/reviewer/standard.html
21. "Technical facts and data overrule opinions and personal preferences." Design aspects are "almost never a pure style issue or just a personal preference" and are judged on principles. If the author shows several approaches are equally valid, accept the author's preference. https://google.github.io/eng-practices/review/reviewer/standard.html
22. Disagreement process: first try to reach consensus; if needed meet and record the outcome in writing "for future readers"; then escalate (team discussion, tech lead, maintainer, manager). "Don't let a CL sit around because the author and the reviewer can't come to an agreement." https://google.github.io/eng-practices/review/reviewer/standard.html
23. Comment manners: be courteous and respectful; comment on the code, not the developer; explain why. https://google.github.io/eng-practices/review/reviewer/comments.html
24. Severity labels: "Consider labeling the severity of your comments, differentiating required changes from guidelines or suggestions." Labels: "Nit:" (minor), "Optional (or Consider):" (not required), "FYI:" (information, no action now). https://google.github.io/eng-practices/review/reviewer/comments.html
25. Mentoring in review: "The primary goal of code review is to get the best CL possible"; "A secondary goal is improving the skills of developers so that they require less and less review over time." Balance pointing out problems with direction, since letting the developer decide often builds skill. https://google.github.io/eng-practices/review/reviewer/comments.html
26. "people learn from reinforcement of what they are doing well and not just what they could do better." Also, "it is the developer's responsibility to fix a CL, not the reviewer's." https://google.github.io/eng-practices/review/reviewer/comments.html
27. Educational comments are welcome; if not critical, mark them "Nit:" or otherwise not mandatory. Explanations only in the review tool "are not helpful to future code readers", so prefer making the code clearer. https://google.github.io/eng-practices/review/reviewer/standard.html and https://google.github.io/eng-practices/review/reviewer/comments.html

### 1A. Mentoring beyond code review: 1:1s, goal setting, SBI feedback, coaching vs directing, sponsorship (added 2026-11, deepening)

Reading note for 1A to 1H: pages opened 2026-11-27 through WebFetch (processed summaries; quotes are as returned by the tool).

28. 1:1 meetings (Google re:Work): "Choose a consistent time, generally lasting 30-60 minutes, every week or two." The agenda is shared and "Both the manager and team member should contribute." Sample topics: "What have you been up to?", "What can I help you with?", roadblocks, goal updates, administrative topics, next steps, "Career development and coaching". Feedback prompt for the manager: "Is there anything I should be doing for you that I am not doing?" Steps: recurring meeting, shared agenda in advance, start on time, ask for feedback, review action items, ask what else is on their mind (more issues often surface at the end). Purpose given: frequent 1:1s "can identify issues early and provides a forum for the manager to give feedback and guidance." https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings
29. Goal setting via the GROW model (Google re:Work). Four stages with the page's sample questions: Goal "What do you want?"; Reality "What's happening now?"; Options "What could you do?"; Will "What will you do?". The sequence moves a team member from an initial goal to a clear course of action. https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model
30. Coaching vs directing (same page). Two coach types. Teaching coach: "passes along an expertise to achieve something concrete" (fits when the person needs specific expertise for a concrete result). Facilitating coach: asks questions and listens rather than telling the person what to do (fits when the person needs room to work through a problem). Managers should be "adapting and flexing coaching styles based on the team member's needs and receptiveness"; the coach "knows when to stop giving advice and lets the team member choose their next steps." https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model
31. SBI feedback (Center for Creative Leadership), three steps: Situation "Describe the specific situation in which the behavior occurred."; Behavior "Describe the actual, observable behavior."; Impact "Describe the results of the behavior." Optional fourth step, Intent (SBII): "Inquire about the person's original intentions", with sample questions "What were you hoping to accomplish with that?" and "What was going on for you?"; the page says pairing one-way feedback with an intent inquiry makes the conversation two-way. Impact examples on the page: "I was impressed when you addressed that issue without being asked" and "I felt frustrated when you interrupted me..." (these illustrate the Impact step, not the whole SBI form). The page's own Behavior contrast: "You interrupted me while I was telling the team about the monthly budget" instead of "You were rude." (The search result for this tool noted that SBI is a CCL trademark; that line came from a search summary, not the page.) https://www.ccl.org/blog/feedback-you-can-fathom/
32. Sponsorship vs mentorship (Lara Hogan). "To sponsor someone is to feel on the hook to help get someone promoted." It means raising someone's name so they get visible, valuable work, and "is _not_ just giving advice and mentorship." Her four steps: learn the opportunities you have each week to raise names; find a person to sponsor; listen to their experiences, skills and growth goals; raise their name in those opportunities. Example actions: recommend someone to lead a project or facilitate a postmortem; suggest they write an engineering blog post or give a team talk; forward a project summary to a new audience; share feedback on their work with their manager; credit them publicly. https://larahogan.me/blog/what-sponsorship-looks-like/
33. Staff-level view (staffeng.com): the most effective Staff engineers "pair a moderate amount of mentorship with considerably more sponsorship"; sponsorship is "putting your thumb directly on the scale to help advance and support those around you"; "You're far more likely to change your company's long-term trajectory by growing the engineers around you" than through personal heroics. https://www.staffeng.com/guides/what-do-staff-engineers-actually-do

### 1B. Design docs and RFC processes (added 2026-11, deepening)

34. Design doc (Google, Malte Ubl): "relatively informal documents" written by the primary author(s) before coding starts, recording the high-level implementation strategy and key design decisions with emphasis on trade-offs. Write one when the design problem is ambiguous (problem complexity, solution complexity, or both) and the benefits of consensus, documentation and senior review outweigh the extra work. Skip docs that are "implementation manuals" (they explain how, with no trade-offs or alternatives). https://www.industrialempathy.com/posts/design-docs-at-google/
35. Typical design-doc sections (same page): context and scope ("This isn't a requirements doc. Keep it succinct!"); goals and non-goals (non-goals are "things that could reasonably be goals, but are explicitly chosen not to be goals", not negated goals); the actual design ("the place to write down the trade-offs"); alternatives considered ("why the selected solution is the best given the project goals"); cross-cutting concerns (security, privacy, observability). Length: "The sweet spot for a larger project seems to be around 10-20ish pages"; a "mini design doc" of 1-3 pages suits incremental work. Reviews range from a team mailing list to formal design review meetings and can become "a dangerous trap of overhead." https://www.industrialempathy.com/posts/design-docs-at-google/
36. RFC process (Rust RFCs README, a maintainer repo). An RFC is required for "substantial" changes; not for refactoring/rephrasing, changes that strictly improve measurable quality. Minor additions to `std` go through an ACP (a lighter approval process) instead of an RFC. Steps: fork the repo; copy `0000-template.md` to `text/0000-my-feature.md` (no number yet); fill in motivation, design, drawbacks and alternatives; open a pull request (the PR number becomes the RFC number); a sub-team triages and assigns a member; build consensus by addressing feedback as new commits, not squashing visible commits; a sub-team member proposes a final comment period (FCP) with a disposition (merge, close or postpone); the FCP begins after all sub-team members sign off. https://github.com/rust-lang/rfcs/blob/master/README.md
37. FCP and disagreement rules (same page): the FCP is a formal, time-limited window for final objections. It lasts ten calendar days, is open for at least five business days, and is widely advertised. If substantial new arguments appear, the FCP is cancelled and the RFC goes back to development. The FCP "does not require consensus amongst all participants in the RFC thread (which is usually impossible)"; the sub-team makes the final decision and comments on its rationale if the thread does not make it clear. https://github.com/rust-lang/rfcs/blob/master/README.md

### 1C. Influencing without authority and cross-team disagreement (added 2026-11, deepening)

38. Authority is loaned (staffeng.com, "Staying aligned with authority"): you must "learn the art of staying aligned with organizational authority" because your authority is loaned to you. Advice: "Never surprise your manager" (treat each surprise as an incident to learn from); share your weekly focus proactively and ask in 1:1s how your priorities fit theirs; feed your manager context from across the organization, making clear you are conveying information, not handing them a problem; keep your own values distinct from the organization's and advocate "without getting kicked out of the room"; "People can only change so quickly." The page does not directly address disagreement. https://staffeng.com/guides/staying-aligned-with-authority/
39. Building alignment across teams (Will Larson, "Socializing strategy"): start with a problem statement and solicit feedback on it; form a working group with "the right folks to build consensus among key stakeholders"; "Do the initial research as a group, and iterate on the proposal as a group, but don't try to write the proposal as a group" (one member synthesizes and writes); solicit feedback as documents rather than comments, because "document comments encourage nit-picks and minute feedback rather than more useful big picture feedback"; share the approach repeatedly. https://lethain.com/socializing-strategy/
40. Disagreement handling (same page): mine for dissent "from the folks who are most likely to have objections"; spend extra time with the people who are really frustrated; "The most common way that working groups fail is that they encounter a vocal minority that filibusters their proposal"; "Consensus doesn't scale to very large groups"; small disagreements get iterated on, structural ones "escalate to someone who can effectively resolve the disagreement"; organizations must "genuinely follow disagree-and-commit" or they rely on frequent escalations. https://lethain.com/socializing-strategy/ (This complements fact 22, Google's written-outcome and escalation steps.)

### 1D. Blameless postmortems (added 2026-11, deepening)

41. Definition (Google SRE book, ch. 15 "Postmortem Culture: Learning from Failure"): blameless postmortems focus on "identifying the contributing causes of the incident without indicting any individual or team"; everyone involved is treated as acting on good intent with the information they had. https://sre.google/sre-book/postmortem-culture/
42. Postmortem triggers listed on the page: "User-visible downtime or degradation beyond a certain threshold"; "Data loss of any kind"; "On-call engineer intervention (release rollback, rerouting of traffic, etc.)"; "A resolution time above some threshold"; "A monitoring failure (which usually implies manual incident discovery)"; and "any stakeholder may request a postmortem for an event." https://sre.google/sre-book/postmortem-culture/
43. Best practices (same page): "It is also important not to stigmatize frequent production of postmortems by a person or team."; "An unreviewed postmortem might as well never have existed."; "Make sure that writing effective postmortems is a rewarded and celebrated practice."; survey teams on whether the process supports their goals. Wording example: blame "We need to rewrite the entire complicated backend system!" vs blameless "An action item to rewrite the entire backend system might actually prevent these annoying pages". Culture-sustaining activities named: "Postmortem of the month" newsletter feature, "postmortem reading clubs", senior leadership participation. https://sre.google/sre-book/postmortem-culture/

### 1E. Community of practice: talks, office hours, inner source, golden paths (added 2026-11, deepening)

44. Golden path (Spotify engineering blog): the "opinionated and supported path" for building something (backend service, website, data pipeline), delivered as a step-by-step tutorial. Properties: optional (leave it and "you will not have the same support"), opinionated (blessed tools), supported by the platform, one tutorial per discipline, kept current when tools change, not meant to restrict engineers. Reported results (author's account and internal data, not independent measurement): less reinventing, fewer decisions, most-read technical docs, most new engineers complete one in their first two weeks. Caveats on the page: tutorials seen as too long; simplifying the path can hide "a lot of black boxes"; distributed ownership created coordination gaps. https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/
45. InnerSource (InnerSource Commons): "the application of open source practices and principles to software development within the enterprise." Practices: guest and host teams (the guest implements the feature in the host's codebase and opens a pull request); roles of product owner, contributor and trusted committer (reviews and mentors the contributor); README and CONTRIBUTING files that explain how to contribute; transparency about direction and decisions; prioritized mentorship by the host team; voluntary code contribution. Benefits listed: guest teams get features on their own timeline, host teams scale capacity, contributors build skills, the company reuses solutions and reduces silos. https://innersourcecommons.org/learn/learning-path/introduction/
46. Backstage software templates (Backstage docs): templates are for "standardizing your tooling with your organization's best practices" and "quickly spinning up new projects". The page does not use the term "golden paths." https://backstage.io/docs/overview/what-is-backstage
47. Office hours and talks: no official source opened for office-hour format. Sponsorship examples (fact 32) include suggesting someone give a team talk. Teaching technique from Teach Tech Together (fact 52).

### 1F. Measuring leadership impact (added 2026-11, deepening)

48. DORA metrics (dora.dev): throughput = change lead time (commit to production), deployment frequency, failed deployment recovery time; instability = change fail rate, deployment rework rate. Cautions on the page: do not set the metrics as goals ("Setting metrics as a goal" invites gaming, Goodhart's law); do not rely on one metric; do not compare unlike applications; do not turn it into competition between teams; starting with conversations or the DORA Quick Check can beat building elaborate integrations. These measure delivery of one application or service, not mentoring or leadership directly. https://dora.dev/guides/dora-metrics/
49. People-based measures from the staff-engineer view: Michelle Bu measures impact by her sponsored engineers' "progress" and "the directionality of that progress." https://www.staffeng.com/guides/what-do-staff-engineers-actually-do
50. Agent-specific measures that official sources give: an eval suite should start with "20-50 simple tasks drawn from real failures"; capability evals "should start at a low pass rate", regression evals should be nearly 100%; a capability eval that reaches high pass rates can graduate into a regression suite. A guide's adoption can be tracked with the same pass-rate numbers before and after. (The last sentence is advice, see section 7.) https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1G. Agent-specific anti-pattern catalogue and reviewing agent code and prompts (added 2026-11, deepening)

51. Anti-patterns documented by Anthropic, each with the documented fix:
   - Agent used where a workflow would do: Anthropic's advice is to find "the simplest solution possible" and add complexity only with measurable benefit (fact 8). https://www.anthropic.com/engineering/building-effective-agents
   - Over-spawning: early research agents made errors like "spawning 50 subagents for simple queries"; fix: scaling rules in the prompt. https://www.anthropic.com/engineering/multi-agent-research-system
   - Endless searching: agents "scouring the web endlessly for nonexistent sources"; fix: explicit guardrails. Same page.
   - Vague delegation causing duplicated work (one subagent on the 2021 chip crisis while two others duplicated work on 2025 supply chains); fix: "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries." Same page.
   - Preferring SEO content farms over authoritative sources; fix: source-quality heuristics in the prompt. Same page.
   - Bad tool descriptions: "Bad tool descriptions can send agents down completely wrong paths"; a tool-testing agent that rewrote descriptions "resulted in a 40% decrease in task completion time for future agents." Same page.
   - Claiming done without a check: "Claude said it was done and it wasn't quite, usually because it had no way to check its own work"; fix: give a pass/fail check to run and ask for evidence (the command and its output). https://code.claude.com/docs/en/best-practices
   - A must-never rule written only as a prompt line: CLAUDE.md or prompt instructions are "non-deterministic"; for rules with zero exceptions use a hook, a deny rule or a managed setting. The page says "A prompt alone can't guarantee either of those." Same page.
   - Auto mode as the only guard: "Auto mode is a classifier model judging each action rather than a hard rule ... your 'never' rules belong in deny rules or hooks." Same page.
   - Prompt/model-based hooks used as enforcement: a `prompt` or `agent` hook "asks another model to decide, so it isn't deterministic either"; for real enforcement use `command`, `http` or `mcp_tool` hooks, plus `onFailure: "block"` if the action should stop when the hook itself fails. Same page.
   - Too many enforced rules: "If you ever find yourself at forty of them, most are probably preferences that Claude could have weighed on its own." Same page.
   - Bloated CLAUDE.md: every line "takes a little of Claude's attention on every task"; if Claude ignores a line, adding IMPORTANT probably will not fix it. Same page.
   - Over-eager reviewer: "A reviewer that's asked to find problems will always find something." Same page.
   - Framework abstraction hiding prompts (fact 9).
52. Teaching technique (Teach Tech Together, chapters read only as table of contents plus first 100,000 characters): "People learn fastest when teachers identify and clear up learners' misconceptions as the lesson is being delivered" (formative assessment; it gives feedback to teacher and learner and is not a pass/fail); summative assessment "takes place at the end of the lesson"; novices "don't know what they don't know"; experts' mental models "include exceptions and special cases"; working memory "could only hold 7±2 items" (later research suggests "might be as low as 4±1"). Chapter titles seen: "Mental Models and Formative Assessment", "Expertise and Memory", "Cognitive Architecture", "Teaching as a Performance Art" (sections Live Coding, Lesson Study, Giving and Getting Feedback on Teaching), "In the Classroom" (Peer Instruction, Pair Programming, Assess Prior Knowledge), "Exercise Types". Chapter bodies for Live Coding, Peer Instruction and Giving Feedback were not readable (cut off). https://teachtogether.tech/en/index.html
53. Reviewing agent prompts (prompt diffs) and eval diffs: the promptfoo GitHub Action runs when a pull request changes prompt files, posts a PR comment with a before-vs-after comparison and a link to a web viewer ("allows you to interactively explore the before vs. after"). Action `promptfoo/promptfoo-action@v1`; inputs `github-token` (required), `prompts` (required glob of prompt files, e.g. `'prompts/**/*.json'`), `config` (required path to the promptfoo config, e.g. `'prompts/promptfooconfig.yaml'`), `openai-api-key` (optional), `cache-path` (optional); needs permission `pull-requests: write`; runner needs Node.js `>=22.22.0` (24 LTS recommended); example workflow triggers on pull requests touching `prompts/**`. The exact YAML indentation could not be read from the tool output. https://www.promptfoo.dev/docs/integrations/github-action/
54. What to check in an eval diff (Anthropic): grade outcomes, not the exact path; "Failures should seem fair: it's clear what the agent got wrong and why"; read transcripts to tell whether the agent erred or the grader rejected a valid solution; the page says "a 0% pass rate across many trials (i.e. 0% pass@100) is most often a signal of a broken task, not an incapable agent" (re-opened 2026-12-01; re-verified 2026-12-01: the page gives the full sentence and goes on to advise rechecking the task specification and graders; the context is about 100 trials, so with only 3 trials a 0% task is a prompt to read transcripts and check the grader, not the strong signal the page describes; that last clause is our advice, see section 7); eval failure modes are ambiguity, grader bugs (a grader rejected a value differing only in rounding precision), saturation (100% gives no improvement signal) and gaming; include cases where behaviour should occur and cases where it should not. Definitions: task, trial, grader, transcript, outcome ("the final state in the environment"), harness; pass@k = at least one correct in k attempts (rises with k); pass^k = all k succeed (falls with k). When each matters (page quotes, re-opened 2026-12-01): "pass@k for tools where one success matters, pass^k for agents where consistency is essential"; "This metric especially matters for customer-facing agents where users expect reliable behavior every time." At k=1: "At k=1, they're identical (both equal the per-trial success rate)." So for a tool run once, the number is pass@1 (= pass^1); the choice between the two scores is about the agent type, not run count. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1H. Behavioural interview framing for R9 (STAR) (added 2026-11, deepening)

55. STAR (MIT CAPD career centre): Situation (about 20% of the answer) "explain the situation so that your interviewer understands the context of your example"; Task (about 10%) "the task that you took responsibility for completing or the goal of your efforts"; Action (about 60%) "the actions that you personally took"; Result (about 10%) the outcomes, quantified where possible, plus lessons learned. Percentages are a rough guide. Pitfalls: untruthful answers; "we" language (use "I" and say how you contributed); vague answers; yes/no answers; unrelated examples (tie stories to the job description); memorized scripts (prepare outlines instead). https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews
56. Mapping for R9 stories (our mapping, advice, see section 7): the five tasks in this topic produce five story candidates (guide written, flawed design reviewed, pattern taught, postmortem facilitated, cross-team disagreement resolved).

## 2. Setup facts

- No install, SDK, API key or model ID is needed. All three tasks (guide, written review, teaching session) are documents and a conversation. Source: TOPICS.md note on low-code topics (/Users/coschool/Documents/Agentic_AI_engg/curriculum/TOPICS.md).
- Inputs needed from earlier work: the learner's three projects and the 15.4 reference architecture and decision records (TOPICS.md row 15.4). If those are not usable, the lesson needs a fallback starter (TOPICS.md notes ask for a fallback on reused work).
- Cost: none, unless the learner chooses to run a model to test a flawed design. Any model call has a small cost (TOPICS.md notes).
- Teaching task needs one other person (colleague, friend, or a stand-in). Whether a stand-in is acceptable is a lesson-design choice, see section 7.

### Setup facts added 2026-11 (deepening)

- Python 3, standard library only (json, re, sys), is needed for lab steps 7 to 9 and exercise Part D scripts: offline, no API key, no cost. These scripts are content-team code, not from an official source (see section 3 note).
- Facts 28 to 56 need no install beyond that. If you choose to try the promptfoo GitHub Action described in 5.5 (optional, not part of the lab or exercise; fact 53), you need tooling: a GitHub repository with Actions, a promptfoo config file, a provider API key stored as a GitHub Secret (the page lists `openai-api-key` as an optional input; a Claude key setup was not shown on the page I read), `pull-requests: write` permission, and Node.js `>=22.22.0` on the runner. Source: https://www.promptfoo.dev/docs/integrations/github-action/ . Cost: model calls made by the eval are billed by the provider; the page gives no figure.
- The Claude Code examples in 3.D use `.claude/settings.json`; 3.E is a prompt typed in a session. Claude Code best-practices says the sandbox is turned on with `/sandbox` in a session. Source: https://code.claude.com/docs/en/best-practices
- Teaching session and 1:1 role-play need one other person, no software.

## 3. Reference code

No code is required for the main tasks. Official text templates are given below. Note (added 2026-12-01): the Python scripts in lab steps 7 to 9 and exercise Part D are content-team learning prototypes, not official samples. They encode only these sourced facts: fact 54 (pass@k = at least one of k trials correct, pass^k = all k correct, for the counts); fact 51 and block D below (deny-rule and hook-type checks: `deny` rules, `command`/`http`/`mcp_tool` hooks vs `prompt`/`agent` hooks); and fact 24 plus the content team's own labels (for the review linter). Anything beyond those is the content team's design.

### A. ADR template (Nygard)
Source: https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
Sections as returned by the page (structure only, not full wording):
```
Title:        short noun phrase, numbered, e.g. "ADR 1: Deployment on Ruby on Rails 3.0.10"
Context:      forces at play (technological, political, social, project-local); value-neutral
Decision:     "We will ..." in full sentences, active voice
Status:       proposed | accepted | deprecated/superseded (point to replacement)
Consequences: all of them, not only the positive ones
```
Changed from the original: this is a condensed outline built from the tool's summary, not a verbatim copy.

### B. Review comment labels (Google)
Source: https://google.github.io/eng-practices/review/reviewer/comments.html
```
Nit: <minor point; technically should be done but low impact>
Optional (or Consider): <idea that is not strictly required>
FYI: <not expected in this change; worth thinking about for the future>
```
Changed from the original: placeholders in angle brackets added after each label. The angle-bracket text is a paraphrase of the page, which (re-opened 2026-11-26) defines Nit as "This is a minor thing. Technically you should do it, but it won't hugely impact things."; Optional (or Consider) as "I think this may be a good idea, but it's not strictly required."; FYI as "I don't expect you to do this in this CL, but you may find this interesting to think about for the future." A Nit is therefore not ignorable; Optional/Consider is the not-required label.

### C. SBI and SBII feedback template (added 2026-11, deepening)
Source: https://www.ccl.org/blog/feedback-you-can-fathom/
```
Situation: Describe the specific situation in which the behavior occurred.
Behavior:  Describe the actual, observable behavior.
Impact:    Describe the results of the behavior.
Intent (optional, SBII): Inquire about the person's original intentions.
           "What were you hoping to accomplish with that?"
           "What was going on for you?"
```
Changed from the original: the four lines are the page's step wordings laid out as a template; the page presents them as prose steps. Example sentences on the page: "I was impressed when you addressed that issue without being asked." and "I felt frustrated when you interrupted me because it broke my train of thought."

### D. Rules that cannot have exceptions, as configuration (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/best-practices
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
Unchanged (both blocks are copied from the page, file `.claude/settings.json`; the page shows them as two separate examples). Page notes: exit code 2 blocks the stop and stderr goes back to Claude as the reason; after eight blocked stops in a row with no tool call between them Claude Code overrides the next block (cap raised with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`); `deny` rules hold in every permission mode. Added 2026-12-01 (page re-opened): "Rules match tool calls, not intent." The `Read` rule does catch `cat .env` (Claude Code recognizes common file-reading commands) but "won't catch a script that opens the file"; a `WebFetch` deny rule for a domain "does nothing about `curl` to that same domain, unless the sandbox is on"; for an OS-level limit on filesystem or network access turn on the sandbox with `/sandbox`, which confines Claude's shell commands on macOS, Linux and WSL2 and picks up `Read` deny rules and `WebFetch(domain:...)` rules ("for anything security-related you want both"). Added 2026-12-02 (page re-opened): "By default Claude can still ask to retry a blocked command outside the sandbox, and that request goes through the normal permission flow. Strict sandbox mode, in the `/sandbox` **Overrides** tab, turns that retry off." The page's deterministic-vs-non-deterministic table lists "the sandbox in strict mode" (not the plain sandbox) under deterministic controls for "What it can touch". So for a never-rule, the plain `/sandbox` is not a hard guarantee; use strict mode. The page's example puts `git push *` under `ask` but does not define `ask`; its exact behaviour is in the permissions docs (https://code.claude.com/docs/en/permissions), which were not opened in this run.

### E. Review prompt against a spec (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/best-practices
```text
use a subagent to review the rate limiter diff against SPEC.md, check every requirement is implemented and the listed edge cases have tests, report gaps that affect correctness and skip style
```
Unchanged. The page says not to drop "skip style" because a reviewer asked to find problems "will always find something".

## 4. Versions

No SDK or package is used. Pages dated: building-effective-agents notes "much of its tooling landscape has changed since December 2024" (publication date not shown by the tool). Nygard post URL date is 2011-11-15 (from the URL). Google eng-practices and adr.github.io show no version. Checked 2026-11-25.

Added 2026-11-27 (deepening): promptfoo action referenced as `promptfoo/promptfoo-action@v1` (page 4's runner needs Node.js `>=22.22.0`); the Claude Code best-practices page names defaults of "Claude Opus 5.5 at medium effort" on most plans and providers and says new terminal and VS Code sessions start in auto mode (not needed for this topic's tasks). Rust RFC README, SRE book, re:Work, CCL, staffeng, Spotify and InnerSource pages show no version. Checked 2026-11-27.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Building effective agents (Anthropic) | https://www.anthropic.com/engineering/building-effective-agents | Five workflow patterns, agents, simplicity, ACI; the vocabulary for the patterns guide and for reviewing a design | 15.4 | 30 min | Essential |
| How we built our multi-agent research system (Anthropic) | https://www.anthropic.com/engineering/multi-agent-research-system | Orchestrator-worker case study, cost numbers, delegation, evaluation, production lessons; evidence for a pattern entry | Building effective agents | 30 min | Essential |
| Documenting Architecture Decisions (Nygard) | https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions | The ADR template and why short records matter | none | 10 min | Essential |
| Google Engineering Practices: The Standard of Code Review | https://google.github.io/eng-practices/review/reviewer/standard.html | What a reviewer should approve, facts over opinions, conflict steps | none | 15 min | Essential |
| Google Engineering Practices: How to Write Code Review Comments | https://google.github.io/eng-practices/review/reviewer/comments.html | Courtesy, explaining why, severity labels, teaching through review | Standard of code review | 15 min | Essential |
| Architecture Decision Records (adr.github.io) | https://adr.github.io/ | ADR and decision-log definitions, links to templates | none | 10 min | Optional |

### Resources added 2026-11 (deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Google re:Work: Hold effective one-on-one meetings; Coach using the GROW model | https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings and https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model | 1:1 structure, GROW questions, teaching vs facilitating coach | none | 20 min | Essential |
| CCL: Feedback you can fathom (SBI/SBII) | https://www.ccl.org/blog/feedback-you-can-fathom/ | Situation-Behavior-Impact and Intent | none | 10 min | Essential |
| Lara Hogan: What does sponsorship look like? | https://larahogan.me/blog/what-sponsorship-looks-like/ | Sponsorship vs mentorship, concrete actions | none | 10 min | Optional |
| Design Docs at Google (Ubl) and Rust RFCs README | https://www.industrialempathy.com/posts/design-docs-at-google/ and https://github.com/rust-lang/rfcs/blob/master/README.md | When to write a design doc, sections, RFC steps and FCP | Nygard ADR page | 30 min | Essential |
| Google SRE book ch. 15: Postmortem Culture | https://sre.google/sre-book/postmortem-culture/ | Blameless postmortems, triggers, culture | none | 25 min | Essential |
| Will Larson: Socializing strategy; staffeng: Staying aligned with authority | https://lethain.com/socializing-strategy/ and https://staffeng.com/guides/staying-aligned-with-authority/ | Cross-team alignment and disagreement, influence without authority | none | 20 min | Optional |
| Anthropic: Demystifying evals for AI agents; promptfoo GitHub Action | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents and https://www.promptfoo.dev/docs/integrations/github-action/ | Eval vocabulary and failure modes; prompt-diff in PRs | Building effective agents | 40 min | Essential (evals) / Optional (promptfoo) |
| Claude Code best practices | https://code.claude.com/docs/en/best-practices | Documented agent failure patterns and the deterministic vs non-deterministic split | none | 25 min | Essential |
| MIT CAPD: STAR method | https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews | Answer structure and pitfalls for R9 stories | none | 10 min | Optional |
| Spotify golden paths; InnerSource Commons intro; DORA metrics; Teach Tech Together | https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/ ; https://innersourcecommons.org/learn/learning-path/introduction/ ; https://dora.dev/guides/dora-metrics/ ; https://teachtogether.tech/en/index.html | Community-of-practice mechanisms, delivery metrics and their cautions, teaching technique | none | 15 min each | Optional |

## 6. Maturity

Established for the writing and review practices: ADRs (2011 post), and code-review standards are long-standing engineering practice. Emerging for the agent pattern vocabulary: the five workflow patterns come from one vendor's article, and the multi-agent post's token figures are from Anthropic's own data (only the 90.2% result is called an internal eval), and the post says domains needing shared context or many dependencies are "not a good fit" and most coding tasks have fewer parallelizable parts than research; none of this may match the learner's systems. There is no widely adopted standard catalogue of agentic patterns that I opened in this run.

Added 2026-11 (deepening): Established for 1:1s, GROW, SBI, design docs and RFCs (the Rust project), blameless postmortems and STAR (long-standing management and engineering practice, from Google, CCL, the SRE book and university career centres). Emerging for the agent-specific parts: the anti-pattern catalogue in 1G is assembled from three Anthropic pages and has no cross-vendor standard, prompt-diff review in pull requests relies on one tool's action (promptfoo), and the Claude Code settings named on the best-practices page may change between releases (content team's advice; the page shows no version). Golden paths and InnerSource are Established as ideas but the success claims in the Spotify post are the author's own account.

## 7. Team advice, not from the docs

- Pattern entries need the learner's own evidence: a pattern guide entry should name the pattern, when it fit, when it did not, a measured result from one of the three projects, and a link to the decision record. Suggested fields are our design, not a source's.
- Keep the guide short (a few pages), mirroring the "one or two pages" ADR advice, so people read it. Add a "when not to use it" line for every pattern, with the simplest alternative.
- For the flawed-design review, plant 4 to 6 known flaws (for example agent used where a fixed workflow suffices, no iteration cap, no human approval on a write action, no evaluation plan, unbounded cost) and score the learner's review on finding them, labelling severity, and being courteous. The review should end with a clear verdict and the top required changes.
- Teaching session: ask the learner to teach one pattern with a diagram and one tiny example, then ask the listener to restate it and to try a question. Record what the listener got wrong as revision items. If no person is available, a stand-in (a written explanation plus a model playing a novice) is a weaker substitute and should be flagged as such.
- The review should critique the design, not the author, and should ask questions before dictating fixes, to match the mentoring guidance above.

### Team advice added 2026-11 (deepening), not from the docs

- Organise the anti-pattern catalogue (fact 51) as: symptom, how to spot it in a design doc or prompt diff, documented fix, source. Use it as the checklist for the flawed-design review.
- Review a prompt change like code: require the eval diff in the PR, read at least a few transcripts of changed cases, and ask whether the change could break a case that is not in the eval set. Whether to use promptfoo or another harness is a team choice.
- Track the guide's impact with a few cheap signals (how many designs cite it, how many review findings come from the catalogue, eval pass rate before and after adoption). Do not use DORA numbers as a personal leadership score, because the DORA page itself warns against metrics as goals.
- Make each STAR story one of your own projects, with a number in the Result and "I" in the Action. Prepare outlines, not scripts (MIT page).
- Keep a short blameless postmortem for any failed exercise run of the teaching session; use the SRE headings only as a model, the page does not give a template.
- Run the 1:1 and SBI parts as role-play with a real person if possible. The sources describe the methods, not how to practise them; the practice plan is ours.

## 8. Could not verify

- Did not open a source on teaching or mentoring technique outside code review (the mentoring facts come only from Google's review pages).
- Did not read the full text of MADR; adr.github.io gave no template sections or guidance on when to write an ADR.
- Publication dates of the Anthropic articles were not shown by the fetch tool.
- (Update 2026-11-27: the first bullet above is now partly closed by facts 28 to 33 and 52; Teach Tech Together chapter bodies on live coding, peer instruction and feedback were still not readable.)
- Added 2026-11-27: no official source opened for office-hours format, for "sponsorship vs mentorship" definition of mentorship itself (Hogan's page does not define it), for measuring mentoring or leadership impact beyond DORA's delivery metrics and one staffeng quote, or for the exact YAML of the promptfoo workflow. Lara Hogan's earlier URL guess (/blog/what-does-sponsorship-look-like/) returned 404; the working URL is the one in fact 32. Will Larson's "Socializing strategy" says nothing on 1:1s. The GSA 18F 1:1 page could not be reached. Re:Work's "coach managers to coach" URL returned a 404 page. No Claude-specific promptfoo setup was seen. No official source says how to review agent prompts as a practice beyond the promptfoo and Anthropic eval pages; the "prompt diff plus eval diff" review routine is assembled from those two (see section 7). The CCL trademark note came only from a search summary.
- Read 15.4 lesson.md (first 150 lines) and exercise.md only; the rest of 15.4 (lab, solution, rubric) was not read. 15.4 ADRs use MADR headings with Status and Confidence lines, not Nygard's five-part template shown in section 3.A; the 15.5 lesson should say which it uses.
