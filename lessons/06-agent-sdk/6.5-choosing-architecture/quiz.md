# 6.5 Quiz — choosing the architecture

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** In one sentence each, define a workflow and an agent, using the question "who decides what happens next".

**2. (easy)** Name the four rungs of the ladder from simplest to most complex.

**3. (easy)** What are the five sections of a Nygard decision record? What should its Status be for a new record in this course, and why?

**4. (easy)** True or false: "A multi-agent design is better whenever the work can run in parallel." Explain.

**5. (medium)** Which of these three tasks can you write the steps down for before seeing the input? Say which rung each belongs on.

- a) Extract the same five fields from every purchase order, then check them in code.
- b) Find why an integration test fails when the fault could be in any of many files.
- c) Sort each incoming message into one of three fixed categories and reply from a template.

**6. (medium)** A subagent starts work. What does it see, what does it not see, and what comes back to the lead agent? Give one consequence for how you write the lead's instruction to it.

**7. (medium)** Your record says: "Context: A workflow would be too rigid for this task." Say what is wrong with that line and rewrite it as something a reviewer could check.

**8. (medium)** Name three of the four benefits of SDK subagents. For each, say a problem you would have to have measured before it justified moving up to rung 4.

**9. (hard)** A colleague proposes multi-agent for a code change that touches 15 files, because "15 files, 15 subagents, parallel". Give two reasons from the lesson why this is a poor fit, and say which rung you would try first and what would make you reopen the decision.

**10. (hard)** Your team's record chooses multi-agent for a weekly competitor scan. Name the three settings you must put in the configuration, say what each does and its default, and write two negative consequences with a mitigation each. Why must you not write "this will cost 15 times more" in the record?

**Added questions (added 2026-11, deepening).** Questions 11 to 17 cover the new lesson sections. Pass mark for these: 5 of 7. A calculator or Python is fine for 11 and 12.

**11. (medium)** On Claude Sonnet 5.5 at $2 per million input tokens and $10 per million output tokens, estimate one task for (a) an agent loop of 10 turns with 20,000 input and 500 output tokens per turn on average and (b) a fixed workflow of 3 steps with 3,000 input and 400 output tokens per step. Name two things the estimate leaves out.

**12. (medium)** A free agent takes 10 steps and each succeeds with probability 0.95. Compute the chance that all succeed. Then say why this number is a warning and not a forecast, and what you do about it.

**13. (hard)** Anthropic's multi-agent article and Cognition's "Don't Build Multi-Agents" give different headline advice. State each in one sentence. Which single factor decides for your problem, and which side does a 40-file rename lean to?

**14. (medium)** Name three answers to a context that is too big, in the order you would try them. Which one adds coordination cost, and what must you have before you use it?

**15. (medium)** Where should a human approval go in an agent that can read files, edit files and push to a shared branch? Which of the three levels (suggest-only, act-with-approval, act-then-report) would you give each action, and who defined those levels?

**16. (hard)** A teammate says: "We will use Managed Agents, so we need a multi-agent design." What is wrong with this? Then compute the page's example: a 1-hour Opus 5.5 session with 50,000 input and 15,000 output tokens, at $4 and $20 per million tokens plus $0.08 per session-hour. Name two limits of Managed Agents.

**17. (medium)** List the six parts of a Y-statement in order. When would you use MADR instead of a one-page Nygard record?

---

## Answers

**1.** In a workflow, your code decides the steps: "LLMs and tools are orchestrated through predefined code paths". In an agent, the model decides the steps: it "dynamically directs" its own process and tool use. (Lesson 3.1.)

**2.** Single LLM call, fixed workflow, single agent, multi-agent. (Lesson 3.3. The ladder is the content team's teaching device. The descriptions come from the sources.)

**3.** Title, Status, Context, Decision, Consequences. A new record is `proposed`, because nothing has been measured yet. It becomes `accepted` only after a measured comparison like the one in 6.4. Later it may become `deprecated` or `superseded`. (Lesson 3.6. The "proposed until measured" rule is team advice.)

**4.** False. Parallel work helps only when the subtasks are independent. Multi-agent fits poorly where agents must share the same context or have many dependencies, where there are few parallelizable parts, or where the value does not justify the token cost. A fixed workflow can also run independent pieces in parallel (the sectioning form of parallelization), so "it is parallel" is not enough to reach rung 4. (Lesson 3.4 and mistake 2.)

**5.** Only (a) and (c) have steps you can write down in advance. (a) is a fixed workflow, or even a single call plus code checks. (c) is a routing workflow (or a single call). (b) cannot be written down: the number of files and the order depend on what is found, so it is a single agent. (Lesson 3.4.)

**6.** It sees its own `prompt`, the Agent tool's prompt string, the project CLAUDE.md and its tool definitions. It does not see the parent's conversation history, tool results or system prompt. Only its final message returns to the lead. So everything the subagent needs, such as the exact file path, the output format and the boundaries, must be written into the one prompt string. (Lesson 3.5 and mistake 9.)

**7.** It is an opinion, not a checkable fact. Context holds value-neutral facts, and opinions belong in the Decision. A rewrite: "The steps change depending on which files the test run points to, and the number of steps is not known before the run." A reviewer can check that against the real task. (Lesson 3.6 and mistake 5.)

**8.** Any three of: context isolation (you measured that tool results fill one agent's context and hurt the answer); parallelization (you measured that independent parts take too long in sequence and the wait matters); specialised instructions (one system prompt cannot serve two roles, shown by test failures); tool restrictions (you need an agent that must not have the tools another needs). If none solves a measured problem, there is no reason to climb. (Lesson 3.5.)

**9.** Two of: the pieces share context and depend on each other (the correct edit in one file depends on how it is used elsewhere); most coding tasks have fewer parallelizable parts than research; the token cost may not be justified; coordination between agents is a current weakness. Try a single agent first, with a turn cap and a spend cap. Reopen if the work turns out to split into independent parts, or the agent cannot fit the needed files in its context window. (Lesson 3.4 and section 7.)

**10.** `max_budget_usd`: a spend limit for the whole query, subagents included. It has no default, so with no value there is no limit. `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`: limits nesting; default 3; 1 stops nesting. `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`: limits how many run at once; default 20. Two negatives with mitigations, for example: vague delegation duplicates work or leaves gaps, mitigated by an explicit objective, output format, tool guidance and boundaries for each subagent; non-determinism makes debugging harder, mitigated by full tracing of every run. Do not write "15 times" as a forecast because that figure comes from one Anthropic research system and may not transfer. Use it as an order-of-magnitude warning and measure your own cost. (Lesson sections 5 and 8, mistakes 7 and 10.)

**Answers to the added questions (added 2026-11, deepening)**

**11.** (a) Input: 10 x 20,000 = 200,000 tokens x $2 per million = $0.40. Output: 10 x 500 = 5,000 x $10 per million = $0.05. About **$0.45**. (b) Input: 9,000 x $2 per million = $0.018. Output: 1,200 x $10 per million = $0.012. About **$0.03**. The ratio of about 15 comes from invented numbers, not from Anthropic's figure. Things left out, any two: caching, tool-definition and tool-use system prompt overhead, web search charges, the Batch discount, retries, the tokenizer difference on Claude 4.7 and later models (about 30% more tokens for the same text), and the fact that input grows each turn so 20,000 is an average. (Lesson section 4 and Sample 3.)

**12.** 0.95^10 is about 0.60. It is the content team's arithmetic, not a measurement, and it assumes independent steps. Steps are rarely independent, and a check or retry changes the odds. Anthropic's page only says autonomy means "the potential for compounding errors" and gives no formula. What to do: prefer a known number of steps you can test one by one, add stopping conditions and sandboxed testing for an agent, and measure the real rate with repeated runs. (Lesson 3.7, mistake 13.)

**13.** Anthropic: multi-agent suits breadth-first, parallel, independent work, and fits poorly where agents must share the same context. Cognition: multi-agent setups are fragile, so share context and full traces, and prefer a single-threaded linear agent. The deciding factor is shared context and dependencies (that the two agree on this is the content team's reading). A 40-file rename shares context and its edits must match, so it leans to Cognition's side and a single agent. (Lesson section 7, mistake 16.)

**14.** Any order that starts cheap, for example: trim or clear old tool results, compaction (summarise near the limit and start a new window), just-in-time retrieval (keep light identifiers and load content with tools), and only then a subagent for an isolated read-heavy subtask. Splitting into subagents adds coordination cost. You need a measured context failure before you use it, such as answers getting worse as the window fills. (Lesson 3.9, mistake 15.)

**15.** Put the approval before the irreversible action, not after every step. Reading files: act-then-report. Editing in a scratch copy or branch: act-then-report. Keeping the change in the working branch: act-with-approval. Pushing to a shared branch: suggest-only, or act-with-approval at most. The three levels are the content team's own teaching aid. Anthropic's safety page supports approval before high-stakes steps but does not define levels. (Lesson 3.7, mistake 14.)

**16.** The surface (where you build) and the pattern (workflow, agent, multi-agent) are separate decisions. Decide the pattern first. Each pattern can be built on more than one surface. The sum: input 50,000 x $4 per million = $0.20, output 15,000 x $20 per million = $0.30, runtime $0.08, total $0.58, which matches the page. Runtime counts only while the status is `running`. Limits, any two: it is a beta (needs the `managed-agents-2026-04-01` header), it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage, and it has no Batch discount. (Lesson 3.10, mistake 18.)

**17.** In the context of, facing, we decided for, and neglected, to achieve, accepting that. Use MADR when you have several options and want a pros-and-cons section for each, with headings such as Considered Options and Decision Outcome. Nygard is a good one-page start, and a Y-statement works as a one-line summary at the top. Whatever the format, name the rejected alternatives. (Lesson 3.11.)
