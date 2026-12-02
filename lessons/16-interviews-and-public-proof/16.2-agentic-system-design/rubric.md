# 16.2 Rubric — grade your own exercise

Use this on your `design.md` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of your file that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | Clarify section with at least five questions and assumed answers, each marked as assumed | Count them |
| M2 | One clarify answer decides workflow versus agent, and the design follows it | Find the sentence |
| M3 | Estimate table with working shown, round numbers, and all assumptions labelled | Redo the arithmetic |
| M4 | The 4x and 15x multipliers are used and labelled as one vendor's historical numbers | Find the label |
| M5 | Architecture diagram with every box labelled and workflow patterns named | Read the diagram |
| M6 | Every agent box has a stopping condition | Find it on each agent box |
| M7 | The simplest design appears first, and multi-agent is not the starting point | Read the multi-agent paragraph |
| M8 | Box defence table with a simplest replacement and a reason for every box | One row per box |
| M9 | All five failure modes named, each with a detection method | Count five |
| M10 | Evaluation plan: about 20 real queries, end state not path, human review | Find all three |
| M11 | Security, cost and evolution each present | Find each |
| M12 | No real secret, real data or unverified number stated as a fact. The 90.2% and "40 to 70%" figures are either absent or labelled | Search your file for "%" |
| M13 | Seven-item checklist self-score at the end, with honest zeros | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Clarify quality | Questions cover users, finished task, what needs a person, scale, sensitive data and latency. None are filler |
| Q2 | Estimate quality | Peak is separated from average. A routed design total is compared with agent-for-all and multi-agent-for-all |
| Q3 | Defence evidence | Each box cites something from your own Project 1, 2 or 3 or a 15.4 record, not "best practice" |
| Q4 | Removed boxes | At least one default layer is removed with a reason, or each is kept with a reason |
| Q5 | Context plan | A named technique with the reason, tied to context rot or the size of the knowledge base |
| Q6 | State and recovery | Checkpoints and resume, not restart. Retry plus model adaptation |
| Q7 | Tool design | A minimal tool set, and one tool made harder to misuse (poka-yoke) |
| Q8 | Trade-offs said as trade-offs | Each states what is gained and what is paid, including the cost of a wrong route |
| Q9 | Evaluation depth | Names a judge rubric, an offline set plus online metrics, and a human review |
| Q10 | Fits 40 minutes | The file is complete in the time. You noted the blocks that ran long |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and redo the weakest section against the clock. 10 or below: re-read the lesson sections that match your zeros and repeat the exercise on the "refund agent" prompt (lesson section 5, Step 7). The "QA platform" prompt is used by the debug task, so keep it unseen until you do that.

---

## 2b. Part 2 items (added 2026-11, deepening)

Grade these on the operations addendum in `design.md` and on `ops_kit.py` with `test_ops_kit.py`. The original items above still apply to Part 1.

**Must-have items for Part 2.** All must be met.

| # | Item | How to prove it |
|---|---|---|
| M14 | Money table with model, input and output split, price and the date the price was read | Find the date |
| M15 | Limits check names RPM, ITPM and OTPM and says which binds | Find the three numbers |
| M16 | Boundaries stated: who may call, what it may reach, what it never holds | Find three lines |
| M17 | Reliability table has your own 429, a spend-cap 429, 529 and a refusal, each with a different action | Count four |
| M18 | `test_ops_kit.py` prints `all checks passed` and includes every row of the exercise's check table | Run it |
| M19 | No real key, no network call, standard library only | Read the imports |
| M20 | At least two items under "what you could not rely on", stated as guesses or questions | Find them |

**Quality items for Part 2.** Score each 0, 1 or 2. Maximum 16.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Money reasoning | The routed design is compared with agent-for-all and multi-agent-for-all in dollars, and the ratios agree with the token ratios |
| Q12 | Cost levers | Each lever is chosen or rejected with its catch (cache minimum size and stable prefix, Batch not live and no ZDR, tiering route errors) |
| Q13 | Runtime | State location, checkpoint, the trigger that would add a queue, a turn cap and your own wall-clock timer |
| Q14 | Error handling | Branches on the error code before it retries, and has a point where it stops and alerts |
| Q15 | Idempotency | A step key written before acting, and an honest answer to the `pending` case (review, not act again) |
| Q16 | Path safety | Decodes once, checks a whole segment, uses `resolve()` and `relative_to()`, and has a test for double encoding |
| Q17 | Test quality | Tests fail for the right reason: you tried breaking one function and a test went red |
| Q18 | Honesty about sources | Prices are dated, advice is labelled advice, unsourced numbers are labelled guesses |

**Reading your Part 2 score:** 13 to 16 with all must-haves is strong. 8 to 12: fix the zeros, then re-run the tests after deliberately breaking one function to confirm they catch it. Below 8: redo the lab Part B steps that match your zeros.

---

## 2c. Part 3 items (added 2026-11, deepening)

Grade these on the integration addendum in `design.md` and on `guards.py` with `test_guards.py`.

**Must-have items for Part 3.** All must be met.

| # | Item | How to prove it |
|---|---|---|
| M21 | Prompt-versus-RAG comparison with the knowledge base size stated, a price with its date, and a cost per question and per day for both | Redo the arithmetic |
| M22 | Access and freshness are written as questions, not as facts | Find the two questions |
| M23 | At least one job that may use Batch and one that must not, with the retention consequence | Find both |
| M24 | `test_guards.py` prints `all guards passed` and includes every row of the exercise's check table | Run it |
| M25 | Standard library plus your own `ops_kit.py` only, no real token or key | Read the imports and the test data |
| M26 | The 400 for a token in the query and the layout of the 403 header are marked as your own choice | Find the comments |
| M27 | Two production layers cut, each with a trigger | Find the triggers |

**Quality items for Part 3.** Score each 0, 1 or 2. Maximum 16.

| # | Item | What "fully" looks like |
|---|---|---|
| Q19 | Prompt or RAG reasoning | Says what could still force RAG below the line (access, growth, a cold cache) and does not claim a verified access-filtering recipe |
| Q20 | RAG numbers | Improvement figures are labelled "one vendor's dataset" and you say you would measure on your own questions |
| Q21 | Batch judgement | Not in a live path, no ZDR, 1-hour cache idea for long batches |
| Q22 | Authorization rules | Audience check, per-scope 403, no token in the query, no passthrough to an upstream API |
| Q23 | Containment | Isolation option chosen with its trade-off, flags listed, and the allowlist limit stated |
| Q24 | Observability | Settings are complete (otlp, beta flag, endpoint, diagnostics), a slow tool is told from a waiting person, content logging off, alerts labelled as guesses |
| Q25 | Parser quality | `audit_container` uses `shlex`, accepts both flag forms, compares values, and has a test for a wrong value such as `--memory 20g` |
| Q26 | Test quality | You broke `make_batch` (for example removed `fullmatch`) or `audit_container` on purpose and a test went red |

**Reading your Part 3 score:** 13 to 16 with all must-haves is strong. 8 to 12: fix the zeros, then break one function and confirm a test catches it. Below 8: redo lab Part C steps that match your zeros.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Does the first sketch have a lead agent and subagents with no argument that a workflow or single agent would fail?
- Is there any agent whose arrow loops back to itself with nothing that ends the loop?
- Are the subagents labelled only "research" or "helper"? Each needs an objective, an output format, tool guidance and boundaries.
- Does the design use the same effort for an easy question and a hard one? Look for routing or effort-scaling rules.
- Are all eight default layers drawn with no reason, instead of the boxes the problem needs?
- Does every subagent's full history flow back into one context?
- Is the checklist's "simplest design first" shown by an order in the file, or only claimed?
- (Part 2) Are the production boxes (queue, session store, credential proxy) all drawn with no trigger, in a low-volume design that does not need them?
- (Part 2) Is "fallbacks" or a second model presented as protection against an outage? It only covers refusals. Is any failover claimed with no test on the evaluation set?
- (Part 2) Is Batch in the live path, or used for data that must stay under ZDR?
- (Part 3) Is RAG drawn without checking the 200,000-token shortcut, or is the shortcut taken without asking who may see which document?
- (Part 3) Is the multi-tenant design only a prompt instruction, with no per-tenant settings, directory and egress rules?
- (Part 3) Is an MCP server drawn with no statement of who authenticates, what the audience is and what scopes each tool needs?

### Code

Part 1 has no code, so read the first bullets as "precision in the written design". Part 2 has code, and its bullets are marked "(Part 2)".

- Are the estimate's numbers and arithmetic consistent between the table and the text?
- Is the Mermaid diagram valid, with each box label in quotes where it holds punctuation?
- Is any stopping condition vague ("stops when done") where a number or a rule is needed?
- Does the delegation text give an output format that the lead can actually combine?
- Does the evaluation check the exact order of tool calls? It should check the end state.
- Is the answer to "what if step 7 of 10 fails?" "run it again"? It should be "resume from a checkpoint".
- (Part 2) Does `classify_error` treat every 429 the same? It must read `error_code` first.
- (Part 2) Does `RetryBudget` retry without a cap on attempts, or count requests after the check? Run the 100-call test and look at the number of calls (110).
- (Part 2) Does `run_once` write the record after acting, or act again on a `pending` record?
- (Part 2) Does `safe_path` decode twice, or check with `startswith` on the raw string instead of resolving first?
- (Part 2) Does a test print success without any assert that could fail?
- (Part 3) Does `make_batch` use a check that accepts a trailing newline, or count ids per batch so they repeat across batches?
- (Part 3) Does `authorize` check scope before audience, or return only the first missing scope?
- (Part 3) Does `audit_container` search for substrings, so `--memory 20g` or `--network host` slips through?
- (Part 3) Does the parser let a bare flag such as `--read-only` swallow the next token?

### Security

- Is the identity or tenant filter enforced in code at retrieval, or only requested in the prompt?
- Is isolation tested with a named test case from one tenant against another?
- Is there a prompt-injection path: could text inside a retrieved document instruct the model? What stops it?
- Does a state-changing action need a person or a guardrail? (Here the agent should be read-only.)
- Do logs hold raw prompts or personal data? The lesson advises prompt hashes and model versions.
- Is testing done in a sandbox with guardrails?
- Did you put any real secret or real document name in the file? It must be invented data.
- (Part 2) Do keys sit in the agent's environment or in a mounted `~/.aws`? They belong in a proxy outside the boundary.
- (Part 2) Is the allowlist presented as a data barrier? Inside allowed domains the agent can still send data out.
- (Part 2) Does an MCP server forward the client's token to an upstream API? Token passthrough is explicitly forbidden.
- (Part 2) Is the memory path check missing, or does it miss URL-encoded dots?
- (Part 2) Does a state-changing tool exist with no approval, no idempotency key, and no answer for "nobody approves"?
- (Part 2) Is memory or trace content written with secrets or personal data? Content logging is off by default for a reason.
- (Part 3) Does the bearer token ever appear in a URL query string, or does an upstream call reuse the client's token?
- (Part 3) Is a container flag list presented as a full review? It cannot see `.env` or `*.pem` files in a read-only mount, or what is in the image.
- (Part 3) Is the telemetry configured with `console`, without the beta flag or a collector, so traces fail silently?
- (Part 3) Does a Batch job carry data that must keep ZDR or HIPAA eligibility?

### Performance (cost and speed)

- Is there an estimate at all? If not, nothing else on cost can be trusted.
- Does the estimate treat cost and latency as first-class constraints?
- Is multi-agent used where the task is low-value or has shared context?
- Does the design use the same number of agents and tool calls for easy and hard inputs?
- Is the agent's iteration cap high enough to be meaningless?
- Does the design say whether subagents run one after another (synchronous) and name that as a bottleneck if so?
- Did you quote the routing saving as a fact? It is unverified and must be measured.
- (Part 2) Does the estimate stop at tokens, with no price and no date?
- (Part 2) Did you check only the per-minute average and one limit? Check RPM, ITPM and OTPM and name the binding one; a burst can trip a limit.
- (Part 2) Is a cache assumed to hit with no check of the minimum size, a stable prefix, and the usage fields?
- (Part 2) Does the design retry at every layer? Retry storms multiply load. Use at most three attempts and a retry budget.
- (Part 2) Is the spend-cap 429 retried? It cannot succeed until the next month.
- (Part 2) Does the design use a latency number that no source gives? Say you would measure.
- (Part 3) Is a changing value (time, run id) placed at the start of the prompt, so the cache can never hit?
- (Part 3) Is the full-prompt cost computed without the question and answer tokens, or without saying the cache must stay warm?
- (Part 3) Does a nightly job use live calls at full price where Batch (50 percent off, no waiting user) would fit?
- (Part 3) Are fan-out and subagent counts fixed whatever the task, with no effort-scaling rule?

---

## 4. After grading

1. Fix every must-have gap in `design.md`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
