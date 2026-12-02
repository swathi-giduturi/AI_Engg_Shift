# 6.6 Interview questions — multi-agent orchestration

Five questions (plus three senior-level ones added 2026-11, deepening, at the end) an interviewer may ask for an agent engineering role. They map to JD lines R1 (design and develop agents and multi-agent workflows with the Agent SDK) and R2 (build custom tools and subagents).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my release-readiness lead I ..." is stronger than a general statement.

---

## Question 1 — Walk me through one handoff from a lead to a worker

*The interviewer may ask you to draw it.*

**A strong answer contains**

- The lead calls the `Agent` tool. The call carries the worker's name and a prompt string. `"Agent"` does not have to be in `allowed_tools`: the permissions page says calls that need no approval, like `Agent`, "run whether or not you list them" (and they run as normal in `dontAsk` mode). The docs' examples list it anyway. To block delegation, use `disallowed_tools=["Agent"]` (or `"Agent(fork)"` for forks only).
- The worker starts fresh. It gets its own definition prompt plus that prompt string, its tools, and CLAUDE.md when loaded. It does not get the lead's history, tool results or system prompt.
- The prompt string is the only channel down, so the brief must carry the paths, decisions and format the worker needs.
- Only the worker's final message comes back. Its intermediate tool calls stay inside it.
- The lead may summarize the report unless told to keep it word for word.
- Your code can see the handoff as a `tool_use` block named `Agent` (or `Task` on older versions), and can tell worker messages by `parent_tool_use_id`.

**A common weak answer**

"The lead sends the task to the worker and gets the answer back." It hides what the worker can and cannot see, and never says why the brief matters. The interviewer hears someone who has not hit the failure where a worker works on the wrong thing because the lead left something out.

---

## Question 2 — What is a contract between a lead and a worker, and how do you enforce it?

**A strong answer contains**

- Two pieces of text carry everything: the brief going down and the report coming up.
- The brief needs an objective, an output format, guidance on tools and sources, and clear task boundaries (Anthropic's list). Vague briefs caused duplicated work and misread tasks.
- The report is a fixed shape, for example `status`, `findings`, `error`. This shape is team advice, not an SDK feature. Say that honestly.
- The `status` field lets a worker say "I could not do this" instead of returning something that looks like an answer.
- Enforcement is in code: parse the report and validate it with a typed model. A report that breaks the shape counts as a failed worker. Do not trust the lead's summary or free text.
- The SDK does not check your contract. That last step is yours.

**A common weak answer**

"I tell the worker in the prompt to return JSON." Asking is not enforcing. A model can ignore the instruction, add text around the JSON or return a shape you did not expect. A strong answer names what happens then.

---

## Question 3 — One of your two workers fails. What happens, and what does your program return?

**A strong answer contains**

- At least three failure kinds and what the lead receives: an API error (partial output with a "cut off" note, or `Agent terminated early due to an API error` if it produced nothing), `maxTurns` reached (output marked partial), and the worker cannot do the task, such as a missing file (whatever it wrote in its final message, which is why `status` exists).
- Safeguards that stop it becoming endless or expensive: a retry rule in the lead's task, `maxTurns` on each worker, `max_budget_usd`, the concurrency and depth caps, and a `try` / `except` around `query()`.
- The program returns a partial result: the good worker's findings kept, the failed worker named with a reason, and a verdict of "incomplete" rather than a confident answer.
- Optional extra: resume a worker after an API error clears (capture `session_id` and the agent ID), matching Anthropic's advice to resume from the point of failure.
- An honest note: the docs give no sample for this, so you test it by making a worker fail on purpose.

**A common weak answer**

"I would retry it." Retrying with no limit is one of the common mistakes. A strong answer says how many times, who decides (code, not the model), and what is returned when the retries run out.

---

## Question 4 — When would you not use multiple agents?

**A strong answer contains**

- Cost: Anthropic reports about 4 times the tokens for an agent and about 15 times for a multi-agent system, compared with chat. Quote it as a reported figure.
- Poor fit per Anthropic: tasks where all agents need the same context, or with many dependencies between subtasks. Coding has fewer parallel subtasks than research.
- Good fit: independent, parallel subtasks with high enough value to pay for the tokens, and context worth isolating.
- The decision comes from a written record (6.5): name the parallel, independent split and the value, or use a single agent.
- Your own evidence: measure `total_cost_usd` for both versions on the same task. Do not assume.

**A common weak answer**

"Multi-agent is always better because the agents specialise." This ignores cost, shared context and failure compounding. An interviewer will ask what you measured.

---

## Question 5 — The lead model decides what runs in parallel. Is that what you want? What is the alternative?

**A strong answer contains**

- Model-led orchestration adapts to what the workers find, but is not fully predictable. The docs say workers can run concurrently but show no way to force two in one turn, so you check by watching handoffs and `parent_tool_use_id` rather than assuming.
- Delegation is also the model's choice: the lead may do the work itself. You push it with naming the worker in the prompt and a clear `description`.
- The alternative is code orchestration: your Python runs separate `query()` calls with `asyncio.gather(..., return_exceptions=True)`. A failed worker is an exception you catch, and the order is deterministic. The cost is that no lead model adapts the plan. This is team advice, not the docs' SDK pattern, so say so.
- A mature answer: start with one lead and two workers, compare against a single agent, and pick the least moving parts that do the job. Mention that for dozens or hundreds of agents the docs point to the `Workflow` tool: see lesson 3.14 (TypeScript Agent SDK v0.3.149+; Python unverified).

**A common weak answer**

"The lead launches the workers in parallel, so it is fast." This states as a fact something the docs do not promise. A strong answer says how you would verify it and what you would do if it ran one after the other.

---

## Added questions, senior level (added 2026-11, deepening)

Questions 6 to 8 are harder. Expect follow-ups such as "what did you measure?" and "what would you not trust?".

## Question 6 — Your lead delegates to workers and one worker's report contains hidden instructions. Walk me through the controls.

**A strong answer contains**

- The report is untrusted text. Validate it against a typed model, ignore any instruction inside it, never run a command taken from it, and never paste it unchecked into a higher-privilege worker's prompt.
- The built-in scan (Claude Code v2.1.210 or later) marks tag imitation and `Human:` / `Assistant:` line starts and may prepend a `[harness: ...]` line, but it "never removes or rewords" text and it does not change what an instruction in a report can do. It is not a substitute for restricting what a subagent can reach.
- Least privilege per worker: a `tools` allowlist, `disallowedTools`, deny rules, and a `PreToolUse` hook, because auto-approved tools never reach `canUseTool`, and a hook deny applies even in `bypassPermissions`.
- Permission-mode inheritance: a parent in `bypassPermissions`, `acceptEdits` or `auto` forces that mode on its workers. A locked-down headless set is `allowed_tools=["Read","Glob","Grep"]` with `permission_mode="dontAsk"`.
- Agents cannot grant each other consent. Spawn limits (depth, concurrency, `max_budget_usd`) are security controls too, because "Either instruction only steers Claude, so set the limits as well."
- Honest limits: none of this was run by you in the lesson, and a clean scan proves nothing.

**A common weak answer**

"The SDK scans the output, so injection is handled." It reverses the docs: the scan flags, never removes, and does not limit what the report can lead Claude to do. A strong answer names where the real limit sits (permissions) and what you test.

---

## Question 7 — Design cost attribution, tracing and failure recovery for a lead with ten workers in production.

**A strong answer contains**

- Cost fields: `usage` counts only the top-level loop; `total_cost_usd` and `model_usage` include workers; there is no per-worker dollar field. All are client-side estimates, not billing data, so do not bill from them.
- Per-worker split: run each worker as its own `query()` call (each result is its own cost), or use the OTel metrics `claude_code.token.usage` and `claude_code.cost.usage` by `agent.name` (user-defined names appear as `custom` unless `OTEL_LOG_TOOL_DETAILS=1`).
- Tracing: the CLI exports directly to your collector. A subagent's `llm_request` and `tool` spans nest under the parent's `claude_code.tool` span, with `agent_id` and `parent_agent_id`. Use `otlp`, never `console`; export errors are silent without `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. Say it is beta and the nesting for parallel workers is unverified.
- Failure recovery: a failure table (API error with or without partial text, background failure, `maxTurns` partial, cannot-do-task via `status`), `maxTurns`, `max_budget_usd`, the stall window (`CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`, which also applies to subagents; the restart rule of at most five restarts from the same prompt is documented for workflow agents only, and non-workflow subagent restart behaviour was not verified), and resume with `session_id` and agent ID. A report can open with a model-switch warning line.
- Idempotency: a restarted workflow agent can repeat side effects (files "stay changed"); for ordinary workers a retry or resume may repeat a write (content team inference, not a docs statement). The docs give no idempotency guarantee, so make writes create-if-absent, or use read-only workers. Mention rainbow deployments so a new version does not disrupt running agents.
- Past dozens of agents, consider a `Workflow` script (TypeScript, version-gated; Python unverified) where a failed agent is `null` and results stay out of the lead's context.

**A common weak answer**

"Add logging and retry on failure." It names no field, no attribution route and no idempotency rule. The interviewer will ask which number you would trust for cost, and what happens when a retry repeats a write.

---

## Question 8 — When workers disagree or need shared state, what do you build, and how do you evaluate it?

**A strong answer contains**

- Be honest first: no source gives a method for resolving conflicting findings. The documented mechanisms are voting and sectioning, competing hypotheses (agent teams), and adversarial review in workflows, where a claim that could not be checked is listed as unverified, not refuted.
- Your design is judgement, labelled as such: decide the rule before the run in code (majority on a closed answer, report both with evidence, or a third reviewer that sees only claims and citations), and require `evidence` and `confidence` in the contract. Note that majority counts workers, not evidence quality.
- Shared state: workers share nothing by default; the brief is the only channel down. Options are external store plus references, the lead's saved plan, script variables in a workflow, and (agent teams only) a task list with file locking. One writer per file, or `isolation: worktree` for file-defined subagents. The "blackboard" name is judgement, not a documented pattern.
- Evaluation: about 20 realistic queries to start; a single LLM judge call with a 0.0 to 1.0 score and pass-fail was most consistent; grade the correct final state, not the exact process; grade the lead's task division as well as the answer, because small changes to the lead change worker behaviour. Use SDK signals: `Agent` blocks with `subagent_type`, `parent_tool_use_id`, `num_turns`, `subtype`, `model_usage`. Run each case several times.
- Mention what you would not claim: that the lead launches workers in parallel (measure calls per message), or that tracing works because no error appeared.

**A common weak answer**

"The lead picks the best answer." No source supports the lead resolving conflicts well, and the answer gives no rule, no evidence field and no test. A strong answer says how you would test it with two deliberately conflicting workers.
