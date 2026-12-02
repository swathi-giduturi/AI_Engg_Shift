# 15.5 Quiz — self-check

Ten questions, easy to hard. Answer on paper first, then check the answers at the end. Cost: none.

---

**1.** (Easy) In the vendor's terms, what is the difference between a workflow and an agent?

**2.** (Easy) Name the five parts of Nygard's decision record template.

**3.** (Easy) Which of these is a severity label from the review guidance: "Nit:", "Maybe:", "FYI:", "Optional (or Consider):"? Pick all that are.

**4.** (Easy) Why does every entry in your patterns guide need a "do not use if" line with the simplest alternative?

**5.** (Medium) Your guide says "multi-agent systems cost 15 times a chat". What is wrong, and how do you fix the line?

**6.** (Medium) A reviewer writes "Required: use a chain here. I prefer chains." What is wrong, and what are the two ways to fix it?

**7.** (Medium) You find one serious flaw and four small ones. When do you write "not ready", and when do you approve?

**8.** (Medium) You and the author disagree on a serious point and the design has waited for three days. What are the steps?

**9.** (Hard) A design runs three subagents, each told "research this", for every question, including very simple ones. Give two problems and the source behind each.

**10.** (Hard) After a teaching session the listener repeated your explanation word for word and answered your try-a-question correctly. Is the session a success? What would you do next, and why?

### Questions 11 to 17 (added 2026-11, deepening)

(Questions 1 to 10 are the original set; 11 to 17 cover the deepened lesson, 7 questions in all.)

**11.** (Easy) Name the four GROW stages in order and give the sample question for the first one.

**12.** (Medium) Rewrite this as SBI feedback: "You are careless with review comments." Invent a plausible situation, and add the optional fourth step.

**13.** (Medium) A team has the rule "never read .env" only in CLAUDE.md, plus a `prompt` hook that asks a model whether each action is safe. What is wrong, and what would you use instead?

**14.** (Medium) An eval over 4 tasks with 3 trials each shows pass@3 of 0.75 and pass^3 of 0.25. What does each number say, and which fits a customer-facing agent that users expect to work every time, and which fits a tool where one success is enough? One task passed 0 of 3 trials. What do you do first?

**15.** (Hard) A working group of eight people has edited one proposal document for three weeks and one person keeps objecting. Using the lesson's sources, name two things you would change and one thing you would do about the objector.

**16.** (Hard) Your manager wants your leadership impact shown as a DORA dashboard. What do DORA metrics measure, what does the page warn against, and what would you offer instead?

**17.** (Hard) Someone says: "We mentor each junior for months, so we do everything we can for their careers." What is missing, according to Hogan and staffeng, and give two concrete actions.

---

## Answers

**1.** A workflow is a system where LLMs and tools are orchestrated through predefined code paths, so your code decides the steps. An agent is a system where LLMs dynamically direct their own processes and tool usage, so the model decides the steps.

**2.** Title, Context, Decision, Status, Consequences.

**3.** "Nit:", "FYI:" and "Optional (or Consider):". "Maybe:" is not one. Note that "Required:" is the content team's own label in this lesson, not Google's.

**4.** It puts the simplicity rule in every entry: find the simplest solution possible and add complexity only when it brings a measurable benefit. A reader who needs less than the pattern is told so.

**5.** It states a published figure as if it were yours, with no source. It comes from Anthropic's own data, not ours. Name the source and mark it "not ours", and give your own measured figure separately (or "not yet measured").

**6.** The only reason is a preference, and technical facts and data overrule opinions and personal preferences. Either give a fact, measurement or principle (for example: the steps never change, so a fixed chain fits and costs less), or downgrade it to "Optional:" or drop it.

**7.** One rule: approve if the design definitely improves on the status quo and has no flaw that makes it unsafe or worse. Write "not ready" if any serious flaw would make it worse or unsafe, such as an uncapped write action, and list that change first. With one serious flaw, the answer is "not ready". Label the four small ones "Nit:" or "Optional:". (Google's test is "definitely improves the overall code health". Treating one unsafe or serious flaw as "not ready" is content team's advice.)

**8.** First try to reach consensus. If needed, meet and record the outcome in writing for future readers. Then escalate: team discussion, tech lead, maintainer, manager. Do not let it sit.

**9.** (a) Vague instructions: each subagent needs an objective, an output format, tool guidance and boundaries, or work is duplicated (multi-agent research system post). (b) Effort does not scale with the task: simple fact-finding needs one agent with a few tool calls, and multi-agent systems use about 15 times the tokens of chat, so the value must justify the cost (same post, Anthropic's own data, not ours). A third point would be the simplicity rule.

**10.** Probably not a strong one. Word-for-word repetition shows memory, and a correct answer to an easy question shows little. Ask a harder try-a-question, one where the right answer is "no" or where two patterns compete, and ask them to explain why. A misunderstanding is the most useful output, because it shows which sentence in your guide to fix. (This is content team's advice.)

**11.** Goal, Reality, Options, Will. Goal: "What do you want?" (Reality: "What's happening now?"; Options: "What could you do?"; Will: "What will you do?") Source: Google re:Work.

**12.** Example: Situation: "In yesterday's design review," Behavior: "you posted four review comments with no label and no reason," Impact: "so the author could not tell which one blocked the design." Intent: "What were you hoping to accomplish with those comments?" The original line judges a trait; SBI names an observable behaviour and its result. Source: CCL.

**13.** Both enforcement layers are non-deterministic: the best-practices page calls prompt instructions "non-deterministic" and says a `prompt` or `agent` hook "asks another model to decide, so it isn't deterministic either". Use a deny rule such as the page's `Read(./.env)` (deny rules hold in every permission mode), a `command`, `http` or `mcp_tool` hook, or a managed setting; add `onFailure: "block"` if the action must stop when the hook itself fails. Caveat from the same page: "Rules match tool calls, not intent". The `Read` deny catches `cat .env` but "won't catch a script that opens the file", so for an OS-level limit also turn on the sandbox with `/sandbox`, which picks up `Read` deny rules. The plain sandbox is not a hard guarantee: by default Claude can ask to retry a blocked command outside the sandbox through the normal permission flow, and strict sandbox mode (the `/sandbox` Overrides tab) turns that retry off. For a never-rule, use strict mode.

**14.** pass@3 = at least one correct trial in 3, per task (3 of 4 tasks). pass^3 = all 3 trials correct (1 of 4 tasks). The evals page says pass^k "especially matters for customer-facing agents where users expect reliable behavior every time", so pass^3 fits that agent; pass@k is for "tools where one success matters". pass@k alone makes a customer-facing agent look better than it is. (At k=1 the two scores are identical.) For the task with 0 of 3: read transcripts and check the task and grader. The page says "a 0% pass rate across many trials (i.e. 0% pass@100) is most often a signal of a broken task, not an incapable agent"; with only 3 trials this is a prompt to investigate, not the strong signal the page describes for about 100 trials. Source: Anthropic evals page (demystifying-evals-for-ai-agents).

**15.** Change: (a) research and iterate as a group but let one member write the proposal ("don't try to write the proposal as a group"); (b) ask for feedback as documents, not comments, which attract nit-picks. About the objector: mine for dissent from people likely to object and spend extra time with the frustrated ones, because a vocal minority filibustering is the most common way working groups fail. If the disagreement is structural, escalate to someone who can resolve it; consensus does not scale to large groups. Source: Larson.

**16.** DORA metrics measure delivery of one application: change lead time, deployment frequency, failed deployment recovery time, change fail rate, deployment rework rate. The page warns against setting them as goals (they get gamed), relying on one metric, comparing unlike applications and turning them into team competition. They do not measure mentoring directly. Offer people measures (the progress and its direction for engineers you sponsor), cheap signals such as how many designs cite the guide and how many review findings come from the catalogue (content team's advice), and eval pass rates before and after adoption. Source: dora.dev, staffeng.

**17.** Mentorship is advice; sponsorship is "feel on the hook to help get someone promoted", which means raising their name so they get visible, valuable work. staffeng says effective Staff engineers pair a moderate amount of mentorship with considerably more sponsorship. Actions: recommend them to lead a project or facilitate a postmortem; suggest they give a team talk or write a blog post; forward their project summary to a new audience; credit them publicly. Source: Hogan, staffeng.
