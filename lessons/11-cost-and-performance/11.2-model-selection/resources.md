# Resource brief: 11.2 Model selection: matching each step to the cheapest model that still passes

Outcome: move one step of an agent to a cheaper model without losing quality, proven by your evaluation set. Prerequisite: 11.1. JD: R7. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. Cut-off notes are given where the tool said so. 11.1 names (read from `lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lab.md`): report script `cost_report.py`, cost function `cost_of(usage, prices)`, price table `PRICES` (dict keyed by model ID, each with keys `input`, `write_5m`, `read`, `output`; no Haiku 5.5 row, 5-minute writes only), step runner `run_task(task_id, trial, prompt)`, saved baseline `baseline_report.json` (keys `model`, `prices_read`, `task_set`, `runs`; each row has `cost_usd`, `model_s`, `tool_s`, `stop_reason`). The reference code in section 3 uses its own constant names; they are not the 11.1 names.

## 1. Key facts

1. Choosing a model means balancing capabilities, speed and cost. Criteria listed: Capabilities, Speed, Cost, Effort. https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
2. Docs say: "Tuning effort is often a better lever than switching models." Effort trades intelligence for latency and cost within one model. https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
3. Option 1, efficiency-first: start with Claude Haiku 5.5, test thoroughly, check whether performance meets requirements, "Upgrade only if necessary for specific capability gaps." Option 2, capability-first: start with Claude Opus 5.5, optimise prompts, evaluate, then lower effort or downgrade models over time. https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
4. To decide whether to change models: create benchmark tests specific to your use case ("Having a good evaluation set is the most important step in the process"), test with your actual prompts and data, compare accuracy, response quality and handling of edge cases, then weigh performance and cost. https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
5. Selection matrix from the docs: Fable 5.2 = highest capability (agent sessions that run for hours, deep research). Opus 5.5 = complex agentic coding and enterprise work. Sonnet 5.5 = speed and capability for everyday coding, agent and enterprise work, including agentic tool use. Haiku 5.5 = lowest latency and price, including real-time, high-volume processing and "subagent tasks". https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
6. Current model API IDs (each is a pinned snapshot): `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. All four have a 1M-token context window and 128K max output. https://platform.claude.com/docs/en/models/overview
7. Base prices per million tokens (input / output): Fable 5.2 $8 / $40. Opus 5.5 $4 / $20. Sonnet 5.5 $2 / $10. Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens, and $0.50 / $2.50 for prompts over 100,000 tokens. Haiku 5.5 cache prices per MTok: for prompts up to 100,000 tokens, 5-minute write $0.125, 1-hour write $0.20, cache hit $0.01; for prompts over 100,000 tokens, 5-minute write $0.625, 1-hour write $1, cache hit $0.05. https://platform.claude.com/docs/en/about-claude/pricing
8. Haiku 5.5 is priced by prompt length: a request whose prompt is over 100,000 tokens pays the higher prices. Prompt length counts all input tokens, including cache reads and writes. Each request is priced on its own. https://platform.claude.com/docs/en/about-claude/pricing
9. Cache read price is a share of base input: 0.05x on Opus 5.5 and Sonnet 5.5 ($0.20 and $0.10 per MTok), 0.025x on Fable 5.2 ($0.20), 0.1x on other models (Haiku 5.5: $0.01 for prompts up to 100,000 tokens, $0.05 for prompts over 100,000 tokens). Cache writes: 5-minute 1.25x, 1-hour 2x base input (Haiku 5.5 over 100,000 tokens: 5-minute $0.625, 1-hour $1 per MTok; so the full Haiku 5.5 price table exists on the pricing page for both tiers). https://platform.claude.com/docs/en/about-claude/pricing
10. Batch API is 50% off input and output tokens (Sonnet 5.5 batch $1 / $5; Haiku 5.5 batch $0.05 / $0.25 up to 100k prompt). Batch and caching discounts can be combined. https://platform.claude.com/docs/en/about-claude/pricing
11. Tool use adds tokens: the `tools` parameter, `tool_use` blocks and `tool_result` blocks count, and a hidden tool-use system prompt adds 286 tokens when `tool_choice` is `auto` or `none` with at least one tool, on Opus 5.5, Sonnet 5.5 and Haiku 5.5 (with no `tools`, `none` adds 0). For `tool_choice` `any` or `tool` the table shows 406 tokens on Haiku 5.5 and a blank cell for Opus 5.5 and Sonnet 5.5, so check the pricing table for forced tool use. A step with tools has a cost floor. https://platform.claude.com/docs/en/about-claude/pricing
12. Claude 4.7 and later models use a newer tokenizer that produces approximately 30% more tokens for the same text than earlier models. Count tokens with that model's ID before comparing cost across generations. https://platform.claude.com/docs/en/about-claude/pricing
13. Effort is set per request with `output_config.effort`. With no value, the model default applies. Levels: `max` (no limit on token spending, deepest reasoning), `xhigh` (extended capability for long-horizon work), `high` (as many tokens as the task needs), `medium` (balanced, moderate savings), `low` (most efficient, "some capability reduction", suits subagents and simple tasks). https://platform.claude.com/docs/en/build-with-claude/effort
14. Defaults: `medium` on Opus 5.5 and Haiku 5.5, `high` on Sonnet 5.5 and Fable 5.2. Setting effort to the default behaves the same as omitting it. https://platform.claude.com/docs/en/build-with-claude/effort
15. Effort affects all output tokens, including text, tool calls and arguments, and thinking. Lower effort means fewer and terser tool calls. Effort is "a behavioral signal, not a strict token budget." https://platform.claude.com/docs/en/build-with-claude/effort
16. Haiku 5.5 guidance: start with `medium`; `low` is for short tool tasks and simple high-volume requests, but "In long agent prompts, the model is more likely to skip a search, stop early, or skip a check at `low`." Use `xhigh` or `max` only where evals show a gain, and compare with Sonnet 5.5 on performance, cost and speed. https://platform.claude.com/docs/en/build-with-claude/effort
17. Sonnet 5.5 guidance: for agentic coding and multistep tool use start at `medium` for well-specified tasks, `high` for harder ones. Docs say to run a fresh effort sweep on your evals rather than carry over settings from an earlier model. https://platform.claude.com/docs/en/build-with-claude/effort
18. Changing top-level `output_config.effort` between requests can invalidate cached prefixes. Docs advise holding it constant within cached conversations. https://platform.claude.com/docs/en/build-with-claude/effort
19. Thinking-mode traps when switching model: Opus 5.5 rejects `thinking: {"type": "disabled"}` with a 400 at every effort level. Sonnet 5.5 uses `between_tools` instead of `"disabled"` (400 at `xhigh`/`max`). Haiku 5.5 accepts `"disabled"` at `high` or below only. Forced tool use (`tool_choice` `any` or `tool`): the choosing page links the Opus 5.5 breaking changes; per-model restrictions are in facts 54 to 57. https://platform.claude.com/docs/en/build-with-claude/effort and https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
20. Combining models: the "advisor" pattern runs a smaller model that escalates hard decisions to a frontier model. The "orchestrator" pattern has a frontier model delegate bulk work to lower-cost workers. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
21. Docs say: "Tune one model before you add a second: sweep effort on your current model first." "Build a pairing only if it beats the single model's whole curve of score against spend." Judge a pairing against the same model at lower effort and the next model down running alone. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
22. Measured by Anthropic: for "work larger than one context window" (one session or subagent per part), Opus 5.5 with Sonnet 5.5 subagents cost about a third less than one Opus 5.5 session per part at its default effort (`medium`) and scored about the same on the defect-search benchmark. Haiku 5.5 subagents: "On an internal coding benchmark on Claude Managed Agents, they were an alternative to lowering effort, not better." Adding them to Opus 5.5 at `medium` (baseline), with a short delegation prompt, cut cost per attempt by 32% and the pass rate by about 4 percentage points (95% interval 1.3 to 7.1), "about what a mix of `low` and `medium` without subagents would give at that cost." Delegation does not always win: for one dependent chain, the orchestrator's model alone at lower effort came out ahead in every case measured on earlier models. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
23. Good success criteria are specific, measurable, achievable, relevant. Listed criteria include task fidelity, consistency, latency and price. Eval principles: be task-specific (include edge cases), automate grading where possible, prefer volume over hand-graded quality. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
24. Grading methods named: exact match, cosine similarity, ROUGE-L, LLM-based Likert scale, LLM-based binary classification. For LLM-graded methods the code comment says: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (cut off at 100,000 of 151,306 characters; later samples unread)
25. Per-request cost is computed from the response `usage` object: `input_tokens`, `output_tokens`, `cache_read_input_tokens`, and `cache_creation` (`ephemeral_5m_input_tokens`, `ephemeral_1h_input_tokens`). See Reference code B. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
26. Models API: you can query `max_input_tokens`, `max_tokens` and a `capabilities` object per model, so a step can check a candidate model's capabilities before the swap. https://platform.claude.com/docs/en/models/overview
27. API version `2026-10-21` removes `temperature`, `top_p` and `top_k`: a request that sends any of them returns a 400 on every model. So eval variance cannot be pinned down with temperature; repeat runs instead. https://platform.claude.com/docs/en/api/versioning

### 1b. Dynamic routing, cascades and escalation (added 2026-11, deepening)

Audit bullet: "Dynamic routing and cascades (router per request; escalate cheap to expensive)". Opened 2026-11-27. The word "cascade" does not appear in the docs text read; the docs describe the same idea as an escalation policy (re-run failures at a stronger setting).

28. Routing as a workflow: "Routing classifies an input and directs it to a specialized followup task." Classification can be done by an LLM or by a more traditional classification model or algorithm. One named use: send easy or common questions to smaller, cost-efficient models and hard or unusual ones to more capable models. The page names Claude Haiku 4.5 and Claude Sonnet 4.5 in that example (older models than the current lineup). https://www.anthropic.com/engineering/building-effective-agents
29. The same post advises "finding the simplest solution possible, and only increasing complexity when needed", and adding complexity "only when it demonstrably improves outcomes". https://www.anthropic.com/engineering/building-effective-agents
30. Escalation policy (the docs' version of a cascade): "When a task's outcome is checkable, the cheapest policy on the effort curve is not a fixed setting: run every task at a low setting and re-run only the failures at a higher one." Measured (effort levels, same model): `low` with failures re-run at `high` solved about 97% for about $0.17 per task; `medium` with failures re-run at `high` about 97% for about $0.24; everything at `high` 95.3% for $0.29. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
31. Two conditions on that policy, as the docs state them: you need a failure signal ("a checker that passes bad work lets those failures through"), and "every first-pass failure takes two runs' worth of wall-clock time", so the saving is paid for in latency on the failures. The docs also say to use it "for the saving, not the lift": most of the small lift is the second attempt. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
32. The docs measured this cascade across effort levels of one model, not across models. No source opened gives a measured model-to-model cascade (for example Haiku 5.5 first, Sonnet 5.5 on failure). https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
33. Advisor tool details: tool `type` is `advisor_20260301`, `name` must be `"advisor"`, beta header `advisor-tool-2026-03-01` (sent as `anthropic-beta`, or the SDK `betas` parameter). Parameters: `model` (required, advisor model ID, billed at its rates), `max_uses` (default unlimited; calls past the cap return `advisor_tool_result_error` with `error_code: "max_uses_exceeded"`), `max_tokens` (minimum 1024), `caching` (`{"type": "ephemeral", "ttl": "5m" | "1h"}`, off by default). https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
34. Advisor pairing rule: the advisor must be Claude Sonnet 4.6 or more capable and at least as capable as the executor. A Sonnet 5.5 executor accepts only Mythos/Fable 5.x, Opus 5.5, Opus 5 and Sonnet 5.5 as advisors; Haiku 5.5, Sonnet 5, Opus 4.8 and Opus 4.7 advisors return a 400 `invalid_request_error` with a Sonnet 5.5 executor. A Haiku 5.5 executor accepts a wider set that includes Opus 5.5 and Sonnet 5.5. https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5 and https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
35. Advisor billing and limits: top-level `usage` is executor tokens only; entries in `usage.iterations` with `type: "advisor_message"` bill at the advisor's rates, `type: "message"` at the executor's. Advisor output is typically 400 to 700 text tokens (1,400 to 1,800 including thinking). The tool definition is about 1,000 prompt tokens per request even if never consulted. Advisor caching breaks even at roughly three advisor calls per conversation. The advisor sub-inference does not stream. Advisor results from Opus 5.5, Sonnet 5.5 and Haiku 5.5 come back encrypted (`advisor_redacted_result`); errors do not fail the request (the executor continues without advice). https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool and https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
36. Advisor measured results: an executor that consulted often scored 1.7 points higher (at the edge of run-to-run noise) for about 2.1 times the cost; executors that rarely consulted scored within noise or lower. On Chartography the pairing scored 7 points below the executor alone. Failure mode: lowering effort can collapse the consult rate. Docs: "Recheck at every model release". Docs also say to measure the consult rate on your own tasks. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
37. Docs' own 4-step method for any multimodel design: (1) pull tasks from production logs weighted like real traffic, write outcome checks, record cost per task beside the score; (2) baseline the model tiers across effort levels and plot score against spend; (3) if a gap remains, add the strategy that fits and re-run; (4) "Run the winner in shadow on a traffic slice before cutover, then keep the suite running." https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
38. Pricing a multi-call or paired task: price each of five token counts at its own rate (uncached input, 5-minute and 1-hour cache writes, cache reads, output) and sum across the task's requests. With the advisor tool or compaction, some tokens appear only in `usage.iterations`; sum over it. https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence

### 1c. Statistical decision-making (added 2026-11, deepening)

Audit bullet: "runs/cases needed, binomial CIs, paired comparison, false-pass risk ('2 points below' unworkable at 3 x 3)". The "unworkable" judgement is not in any source; see section 7 for the arithmetic.

39. Anthropic recommends reporting the standard error of the mean (SEM) with each eval score: "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 × SEM from the mean score." https://www.anthropic.com/research/statistical-approach-to-model-evals
40. Paired comparison: because models answer the same questions, use paired differences; this removes question-difficulty variance. The post reports frontier-model question scores often correlate 0.3 to 0.7 and says a higher correlation gives a smaller SE of the mean difference. Report mean difference, SE, CI and correlation for any model comparison. https://www.anthropic.com/research/statistical-approach-to-model-evals
41. Resampling: with chain-of-thought, resample answers from the same model several times and average per question before applying the CLT. Clustering: if questions are grouped, cluster SEs on the unit of randomization; clustered SEs can be "over three times as large as naive standard errors". Power analysis: state a hypothesis (A beats B by a margin) and compute the number of questions needed. https://www.anthropic.com/research/statistical-approach-to-model-evals
42. Formulas as written in the paper (HTML version): SE = sqrt(Var(s)/n) with Var(s) = (1/(n-1)) sum (s_i - mean)^2 (Eq. 1); for binary scores SE_Bernoulli = sqrt(mean(1 - mean)/n) (Eq. 2); CI95 = mean +/- 1.96 x SE (Eq. 3); paired SE uses the per-question differences s_{A-B,i} (Eq. 7); unpaired SE_{A-B} = sqrt(SE_A^2 + SE_B^2); paired from correlation: sqrt(SE_A^2 + SE_B^2 - 2 SE_A SE_B Corr(s_A, s_B)). https://arxiv.org/html/2411.00640v1
43. Sample size (Eq. 9): n = (z_{alpha/2} + z_beta)^2 (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2, with omega^2 = Var(x_A) + Var(x_B) - 2 Cov(x_A, x_B). Worked example: omega^2 = 1/9, delta = 0.03, alpha = 0.05, beta = 0.20 gives n about 969 questions. Raising samples per question K_A = K_B from 1 to 10 lowers the minimum detectable effect from 13.2% to 7.5% (at n = 198). https://arxiv.org/html/2411.00640v1
44. The paper warns that applying the Bernoulli formula to fractional scores (such as F1) gives intervals that are too wide (conservative). https://arxiv.org/html/2411.00640v1
45. Binomial confidence intervals in code: `statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method='normal', alternative='two-sided')`. Methods: `normal` (default, asymptotic), `agresti_coull`, `beta` (Clopper-Pearson, exact, "in general conservative"), `wilson` (Wilson score), `jeffreys`, `binom_test`. `normal`, `agresti_coull` and `wilson` are clipped to [0, 1]. The page does not recommend a method for small samples. https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
46. Anthropic's own latency cookbook does this in practice: 154 tasks, 33 configurations of Opus 5.5, Sonnet 5.5 and Haiku 5.5, each run repeated three times, significance checked with a bootstrap test at p < 0.05, and a fixed quality bar ("accuracy at least 95% of tasks correct") set before optimising. Its baseline (Opus 5.5 at `medium`) scored 99.0% at $0.2512 per task. https://platform.claude.com/cookbook/latency-optimization-latency-optimization (cut off at 100,000 of 127,811 characters)

### 1d. Latency as a selection criterion (added 2026-11, deepening)

Audit bullet: "Latency as a selection criterion with numbers (TTFT, OTPS); prototype measures none". The docs give no absolute seconds or tokens/second per model; only relative labels and the cookbook's own results.

47. Relative latency labels in the models table: Fable 5.2 Moderate, Opus 5.5 Moderate, Sonnet 5.5 Fast, Haiku 5.5 Fastest. "Relative to the current lineup. Actual latency depends on prompt length, output length, and thinking effort." https://platform.claude.com/docs/en/models/overview
48. Definitions: time to first token (TTFT) is "the time it takes for the model to generate the first token of the response, from when the prompt was sent". Cookbook adds time to last token (TTLT) and output tokens per second (OTPS, the rate between first and last token), with the model: TTLT is about calls x TTFT + output tokens / OTPS + extra client or server latency. It reports p50 and p90 (p90 matters for voice, p50 for chat). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency and https://platform.claude.com/cookbook/latency-optimization-latency-optimization
49. Measuring: the cookbook's `timed_stream()` starts `time.perf_counter()` before the request, records the first `thinking` and first `text` delta, and uses stream completion as "done" (TTLT). It sets `max_retries=0` so retries stay outside the timed section and runs each variant several times in alternating order, reporting medians. Reference code C2 below. https://platform.claude.com/cookbook/latency-optimization-latency-optimization
50. Latency levers named in the docs: choose the model (Haiku 5.5 is called fastest; effort is "its main control for speed and cost"), shorten prompt and output, set `max_tokens` (blunt: cuts off mid-sentence), and stream. The docs say to first make a prompt work well without constraints, then reduce latency. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
51. Thinking affects latency and cost: thinking tokens "are billed as output tokens, even when the thinking text isn't returned to you, and they count toward `max_tokens`". On Haiku 5.5 a small `max_tokens` "can stop after a `thinking` block and before any text". https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5
52. Fast mode: `speed: "fast"` on the request gives "up to 2.5x higher output tokens per second at premium pricing"; the gain is in OTPS, "not time to first token (TTFT)". Same model, no change in intelligence. Supported models listed: Fable 5.2, Mythos 5.2, Opus 5.5 (Opus 5 research preview, Opus 4.8 deprecated); Haiku 5.5 and Sonnet 5.5 are not in the list. Opus 5.5 fast pricing $8 / $40 per MTok. Not available with the Batch API or Priority Tier. `usage.speed` reports `"fast"` or `"standard"`. Fast mode has its own rate limit; exceeding it returns 429 (or 529) rather than silently downgrading, and a fallback to standard speed misses the prompt cache. https://platform.claude.com/docs/en/build-with-claude/fast-mode
53. Advisor and fallback cost latency too: a failed first pass doubles wall-clock time for that task (fact 31), and the advisor sub-inference does not stream (the stream pauses during the call). https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence and https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool

### 1e. Per-model forced tool use (`tool_choice`) (added 2026-11, deepening)

Audit bullet: "Per-model tool_choice restrictions for forced tool use". This closes the "Could not verify" note in section 8 for Opus 5.5 and Sonnet 5.5.

54. Claude Opus 5.5 and Claude Sonnet 5.5 do not support forced tool use. `tool_choice` set to `{"type": "any"}` or `{"type": "tool", "name": "..."}` returns a 400 `invalid_request_error` with the message `tool_choice: type "tool" and "any" are not supported for this model.` `{"type": "auto"}` (default) and `{"type": "none"}` are supported. The same validation applies to the token counting endpoint. https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5 and https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5
55. Docs' replacement for forced tool use on those models: keep `tool_choice: {"type": "auto"}` and set `strict: true` (strict tool use), or move the schema to structured outputs; to make the model call a tool rather than answer in text, say in the prompt when the tool applies. https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5
56. The advisor page lists Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1 executors as rejecting `tool_choice` types `tool` and `any`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
57. Haiku 5.5: its "What's new" breaking-change list does not include forced tool use, and its prompting guide lists forcing the call with `tool_choice` as one of three options for a skipped tool call when thinking is off with JSON output ("this restored the tool call, though the model then writes no text before the call"). So the docs show Haiku 5.5 accepting forced `tool_choice`, while Opus 5.5 and Sonnet 5.5 reject it. For forced `tool_choice` combined with thinking, see fact 58: adaptive thinking supports forced tool use; only a real Haiku 5.5 call confirms it for that model. https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5 and https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5
58. The advisor page says: "Forcing tool use cannot be combined with manual extended thinking (`thinking: {type: "enabled"}`): the API returns a `400 invalid_request_error` if you enable both. Adaptive thinking supports forced tool use." (Corrected 2026-12-02: fact 57's "not found" is answered by this sentence.) Haiku 5.5 thinking is adaptive by default (fact 59), and `"enabled"` returns 400 on Haiku 5.5 anyway. Fact 92 (define-tools) adds that a forced call's response starts with the tool call and has no `thinking` block. Remaining caveat: no page read names Haiku 5.5 with forced `tool_choice` and thinking together, so confirm with a real call on Haiku 5.5. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool (page text read to character 100,000 of 109,575)

### 1f. Thinking and adaptive thinking as a third lever (added 2026-11, deepening)

Audit bullet: "Extended/adaptive thinking settings as a third lever". Levers are then: model, effort, thinking mode.

59. What each `thinking` value does, per model (table on the thinking page). Opus 5.5: no field and `"adaptive"` give adaptive thinking; `"enabled"` with `budget_tokens`, `"between_tools"` and `"disabled"` all return 400. Sonnet 5.5: adaptive by default; `"between_tools"` turns up-front thinking off at `high` effort or below; `"enabled"` and `"disabled"` return 400. Haiku 5.5: adaptive by default; `"disabled"` turns thinking off at `high` effort or below; `"enabled"` and `"between_tools"` return 400. Fable 5.2: adaptive only; the rest 400. "At `high` effort or below" means `low`, `medium`, `high` work and `xhigh`/`max` return 400. https://platform.claude.com/docs/en/build-with-claude/thinking
60. `between_tools` on Sonnet 5.5: takes no other field (`display`, `budget_tokens`, `block_binding` return 400); a per-message `output_config.effort` that differs from the level in effect returns 400; short progress updates between tool calls still come back as `thinking` blocks. https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5
61. Error messages on Opus 5.5: `"thinking.type.disabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.` and the same with `"thinking.type.enabled"`. https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5
62. `thinking.display`: `"summarized"` returns a summary of the reasoning, `"omitted"` (default on Claude 5 and later models) returns thinking blocks with an empty `thinking` field. Either way the block is billed the same. Select content blocks by `type`, not position, because a response can start with `thinking` blocks even if the request never mentions thinking. https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5
63. Switching models mid-conversation: every thinking block records its producing model; a block the target cannot read is dropped before the model sees it, the request still succeeds and dropped blocks are not billed. E.g. Sonnet 5.5 to Opus 5.5 keeps reasoning "on the Claude API and Claude Models on Google Cloud (Google managed) only". Keep conversations append-only: a changed `system`, `tools` or earlier message can fail the prefix check (might or might not be a 400). https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5 and https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5
64. Haiku 5.5 keeps thinking blocks from all earlier assistant turns in context and they count as input tokens (Haiku 4.5 kept only the latest turn's). Multi-turn costs rise; thinking block clearing is the documented way to remove them. https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5
65. Haiku 5.5 tuning measured by Anthropic: moving `low` to `medium` roughly halved early stopping in a long coding-agent prompt and "more than doubled the output tokens for each attempt". Haiku 5.5 sometimes skips a search at `low` effort with long system prompts; reasoning-like text in user-facing replies occurs more with thinking off or `low`, and the guide suggests adaptive thinking and `medium`. At `xhigh` in multi-turn chats it can end a turn with no visible text, so check for empty replies. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5
66. Changing top-level `output_config.effort` between requests invalidates the prompt cache for the conversation's messages; per-message effort (beta header `mid-conversation-output-config-2026-07-01`, needs adaptive thinking) keeps the cache. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5

### 1g. Models API capabilities in code (added 2026-11, deepening)

Audit bullet: "Using the Models API capabilities object in code".

67. Endpoint `GET /v1/models`. Query parameters: `after_id`, `before_id`, `lifecycle` (array of `active`, `deprecated`, `retired`, up to 3; default returns active and deprecated), `limit` (default 20, range 1 to 1000). Response: `data` (list of ModelInfo), `first_id`, `last_id`, `has_more`. https://platform.claude.com/docs/en/api/models/list
68. ModelInfo fields: `id`, `display_name`, `type` (`"model"`), `created_at`, `lifecycle`, `deprecated_at`, `retires_at`, `line` (`haiku`, `sonnet`, `opus`, `fable`, `mythos`, or null; "do not infer a line from the `id`"), `max_input_tokens`, `max_tokens`, `capabilities`. https://platform.claude.com/docs/en/api/models/list
69. `capabilities` keys (always present for all known capabilities): `batch`, `citations`, `code_execution` (can code run in the code execution tool call the request's other tools, i.e. programmatic tool calling), `context_management` (`clear_thinking_20251015`, `clear_tool_uses_20250919`, `compact_20260112`), `effort` (`low`, `medium`, `high`, `max`, and `xhigh` which can be null), `image_input`, `pdf_input`, `server_tools` (`web_search`, `code_execution`), `structured_outputs`, `thinking` (`types.adaptive`, `types.enabled`, `types.disabled`, `types.between_tools`). Each leaf is `{"supported": bool}`. https://platform.claude.com/docs/en/api/models/list
70. `thinking.types.disabled.supported` is false "exactly when a request that sends it gets a 400 from this model" (true on a model without thinking). Even when true, the request can still fail for another reason, such as an effort level not allowed with thinking off. Example from the docs: for Sonnet 5.5 the Models API reports `between_tools.supported` true and `disabled.supported` false. So a step can read `capabilities` before the swap instead of finding a 400 in production. The capabilities object does not report forced `tool_choice` support (no such key in the response schema read). https://platform.claude.com/docs/en/models/overview and https://platform.claude.com/docs/en/api/models/list
71. The `server_tools` check does not cover other server tools such as web fetch, and a supported tool can still be rejected for your organization (for example an admin turned web search off). https://platform.claude.com/docs/en/models/overview

### 1h. LLM-as-judge for open-ended steps (added 2026-11, deepening)

Audit bullet: "LLM-as-judge grading for open-ended steps; calibration and bias". Only the grader patterns are verified. No opened source gives judge bias or calibration guidance (see section 8).

72. Two LLM-grading patterns in the docs: a Likert scale ("a psychometric scale that uses an LLM to judge subjective attitudes or perceptions", example: rate tone 1 to 5) and binary classification (example: does a response contain PHI, answer `yes` or `no`). Prompts constrain output ("Output only the number." / "Output only 'yes' or 'no'.") and the code parses it with `int(...)` or `.strip().lower()`. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
73. Docs' code comment in both graders: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." The sample grader calls `claude-opus-5-5`. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
74. Docs on grading choice: "Automate when possible" and "Prioritize volume over quality: More questions with slightly lower signal automated grading is better than fewer questions with high-quality human hand-graded evals." Code-based graders suit clear-cut answers; LLM grading suits nuance such as empathy or tone. https://platform.claude.com/docs/en/test-and-evaluate/define-success
75. Grader output in the docs' samples is a bare token (a number or yes/no); the docs' samples show no reasoning field, no bias test and no agreement check against human labels. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

### 1i. Alternatives: distillation, fine-tuning, prompt changes (added 2026-11, deepening)

Audit bullet: "Fine-tuning/distillation and prompt-optimisation as alternatives (judgement)". The audit marked this as judgement. Verified only in part.

76. Amazon Bedrock Model Distillation: "the process of transferring knowledge from a larger more intelligent model (known as teacher) to a smaller, faster, cost-efficient model (known as student)". You choose a teacher and a student, prepare prompts as `.jsonl` files (optionally labeled prompt-response pairs, or existing teacher responses from invocation logs in S3 via CloudWatch Logs invocation logging), then create a distillation job. Data synthesis may grow the dataset to a maximum of 15k prompt-response pairs and adds teacher inference charges at on-demand rates. Only you can access the distilled model. https://docs.aws.amazon.com/bedrock/latest/userguide/model-distillation.html
77. With invocation-log prompt-response pairs, the teacher model in the job must match the model in the log or the logs are not used. `requestMetadata` can be added to `InvokeModel`/`Converse` calls to filter logs. https://docs.aws.amazon.com/bedrock/latest/userguide/model-distillation.html
78. Prompt-side fixes the docs give for moving down to Haiku 5.5, each with the failure it addresses: add "Keep working until everything the user asked for is done..." text for early stopping in long agent prompts; add a "run a real check" paragraph when it reports code changes done without checking; add today's date (and a nudge) to the system prompt for search tools; for `output_config.format` JSON with thinking off, use adaptive thinking, drop the format on tool-calling requests, or force the call. Anthropic reports these as its own testing; test them on your eval. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5
79. Docs also say existing Haiku 4.5 prompts "should perform well without changes, unless they ask the model to write its reasoning in the response", which can return `stop_reason: "refusal"` with `stop_details.category` of `reasoning_extraction`. Haiku 5.5 has no server-side fallback; handle the refusal in your client, and retrying the same request usually returns another refusal. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5

### 1j. Multi-provider selection and gateway routing (added 2026-11, deepening)

Audit bullet: "Multi-provider selection and gateway/fallback routing (Emerging)". Verified from one maintainer source (LiteLLM docs) and the Anthropic models table; no vendor-neutral standard was found.

80. Claude is offered on several platforms with different IDs. Bedrock IDs: `global.anthropic.claude-fable-5-2`, `anthropic.claude-opus-5-5`, `anthropic.claude-sonnet-5-5`, `anthropic.claude-haiku-5-5`. Claude Models on Google Cloud (Google managed), Microsoft Foundry, Claude Platform on AWS and Google (Anthropic managed): same IDs as the Claude API (`claude-opus-5-5` and so on). Bedrock and Google Cloud (Google managed) set their own lifecycle dates. https://platform.claude.com/docs/en/models/overview
81. Platform differences that matter to a swap: fast mode and the advisor tool are not on every platform; thinking-block carry-over after a model switch is limited to the Claude API and Google Cloud (Google managed) for several pairs. https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5 and https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
82. LiteLLM `Router`: `from litellm import Router`; `Router(model_list=model_list, num_retries=3)`. Each `model_list` entry has `model_name` (alias; deployments sharing an alias are load-balanced) and `litellm_params` (`model`, `api_key`, `api_base`, `api_version`), optional `rpm`, `tpm`, `weight`, `order`, `model_info`. After all `order` levels are exhausted "the router falls through to any configured fallbacks"; full fallback config is on the reliability page, which was not opened. https://docs.litellm.ai/docs/routing
83. LiteLLM retries and routing: `RateLimitError` uses exponential backoff, other errors retry immediately; `retry_after` sets a minimum wait. `routing_strategy` values: `simple-shuffle` (default, recommended for production), `usage-based-routing` (v1, not recommended for production), `usage-based-routing-v2`, `latency-based-routing`, `least-busy`, `cost-based-routing`, or a custom strategy. Cooldown: default `cooldown_time` 5 seconds; with no `allowed_fails` a deployment cools down on a 429, when more than 50% of calls fail in the current minute, or on 401, 404 or 408. `context_window_fallbacks` and `enable_pre_call_checks=True` handle deployments with too small a context window. https://docs.litellm.ai/docs/routing
84. No opened source states the cost or latency of adding a gateway layer, or how gateway routing interacts with Anthropic prompt caching. https://docs.litellm.ai/docs/routing

### 1k. Tool loop, streaming helper and client retries (added 2026-11-27, deepening)

Closes review item 1: sources for lesson Part 6 (`timed_stream`, `max_retries=0`) and Part 7 (tool loop). Opened 2026-11-27. Note: the URL `.../tool-use/implement-tool-use` redirected to the define-tools page; the loop details are on handle-tool-calls and the tutorial page.

85. A client tool is declared in the top-level `tools` parameter. A user-defined tool has `name` (must match regex `^[a-zA-Z0-9_-]{1,128}$`), `description` and `input_schema` (a JSON Schema object); `input_examples` is optional. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
86. When Claude calls a client tool, the response has `stop_reason` of `tool_use` and one or more `tool_use` content blocks with `id`, `name` and `input`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
87. The documented steps: run each tool named by a `tool_use` block; in a new request keep the earlier messages and add the response's `content` unchanged as an `assistant` message; add a `user` message with one `tool_result` block per `tool_use` block "even if the tool failed"; send the same `tools` again; if `stop_reason` is `tool_use` again, repeat. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
88. `tool_result` fields: `type` is `tool_result`, `tool_use_id` (the `id` of the `tool_use` block), `content` (optional; string or list of content blocks), `is_error` (optional; `true` if the tool failed or the call was invalid). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
89. Formatting rules: tool result blocks must immediately follow their tool use blocks (no message between); in the user message the `tool_result` blocks come FIRST, any text after them; text before a `tool_result` causes a 400. Error text quoted: "tool_use ids were found without tool_result blocks immediately after". https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
90. On a failing tool, send `is_error: true`; "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." The tutorial excerpt read has no iteration cap in its loop (the page was read to character 100,000 of 138,645; a cap may be in the unread part). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls and https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent
91. Tool use adds input tokens per tool definition and per example (about 100 tokens for a few flat values, about 200 nested, per `input_examples` entry), and `tool_choice` changes invalidate cached message blocks. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
92. With `tool_choice` `any` or `tool` the response starts with a tool call, with no text before `tool_use` and no `thinking` block. The define-tools page lists Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1, Mythos 5.1 as returning 400 for `any` and `tool`; Haiku 5.5 is named as accepting forced tool use. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
93. SDK retries: by default the SDK retries up to two times (three attempts in all) on connection errors, timeouts, 408, 409, 429 and 5xx. `max_retries` is set on the client (`Anthropic(max_retries=0,  # default is 2)`) or per request (`client.with_options(max_retries=5).messages.create(...)`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
94. SDK timeout: default 10 minutes; `timeout` option accepts a float or `httpx2.Timeout`; on timeout the SDK raises `APITimeoutError` (a subclass of `APIConnectionError`), and timed-out requests are retried twice by default. So with default retries a timed or failed call can be silently repeated and inflate measured latency. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
95. Streaming helper: `client.messages.stream(...)` is a context manager exposing `text_stream` (accumulated text deltas) and `get_final_message()`. The page shows it only in the async form (`async with client.messages.stream(...) as stream:`, `async for text in stream.text_stream`, `await stream.get_final_message()`); the sync form is the same without `async`/`await` (the cookbook's sync `with api.stream(**request) as stream` / `stream.get_final_message()` in code F shows it). The alternative `client.messages.create(..., stream=True)` returns only an iterable of events, uses less memory and builds no final message. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
96. Long requests: avoid a large `max_tokens` without streaming; the SDK raises `ValueError` if a non-streaming request is expected to take longer than about 10 minutes. Usage per request is on `message.usage`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

## 2. Setup facts

- Install: `pip install anthropic` (PyPI shows version 2.14.0, Python 3.10 or later). https://pypi.org/project/anthropic/
- Auth: the quickstart says "The SDKs and CLI read your key from `ANTHROPIC_API_KEY`" and gives `export ANTHROPIC_API_KEY="your-api-key-here"`; its Python example is `client = anthropic.Anthropic()` with no key argument. https://platform.claude.com/docs/en/get-started (opened 2026-11-26). The effort page's curl sample only uses `$ANTHROPIC_API_KEY`; it does not state SDK behaviour.
- The SDK sets the `anthropic-version` header for you; current version is `2026-10-21`. https://platform.claude.com/docs/en/api/versioning
- Model IDs to use in the exercise: `claude-sonnet-5-5` (expensive side) and `claude-haiku-5-5` (cheap side); optionally `claude-opus-5-5`. https://platform.claude.com/docs/en/models/overview
- Cost: pay-per-token on a Claude Console API account; the pricing page says new users receive free credits to test the API. Running an eval set on two models multiplies calls, so keep the set small. https://platform.claude.com/docs/en/about-claude/pricing
- Needs the learner's 11.1 outputs: `baseline_report.json` and `cost_report.py` (`cost_of`, `PRICES`) from 11.1, plus a 9.x evaluation set (not read; see section 8). 11.1's `PRICES` has no Haiku 5.5 row, so the learner adds one (two tiers, facts 7 and 9) or computes cost per request by prompt length.

### 2b. Extra setup for the deepening topics (added 2026-11, deepening)

- Models API call needs only the API key and the `anthropic-version` header; the docs' curl sample sends `Authorization: Bearer $ANTHROPIC_API_KEY` (other pages send `x-api-key`; this page's sample is the one quoted). https://platform.claude.com/docs/en/api/models/list
- Advisor tool: beta header `advisor-tool-2026-03-01`; Python call is `client.beta.messages.create(..., betas=["advisor-tool-2026-03-01"], tools=[{"type": "advisor_20260301", "name": "advisor", "model": ...}])`. Available on the Claude API, Claude Platform on AWS and Claude Models on Google Cloud (Anthropic managed). Beta: expect change. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
- Statistics: `pip install statsmodels` gives `statsmodels.stats.proportion.proportion_confint` (install command is the standard pip name; the statsmodels page opened does not itself show an install line). https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- Gateway option: LiteLLM `from litellm import Router` (package name `litellm`; the routing page opened does not show an install line). https://docs.litellm.ai/docs/routing
- Fast mode is not available on Haiku 5.5 or Sonnet 5.5, so a latency test of the cheap model cannot use it; Opus 5.5 fast mode costs $8 / $40 per MTok. https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Cost: each added comparison (more models, effort levels, repeated runs) multiplies calls. The cookbook sweep was 33 configurations x 3 runs on 154 tasks (my arithmetic: up to about 15,000 task runs if every task ran in every configuration; the page read does not say), so size your own sweep deliberately. https://platform.claude.com/cookbook/latency-optimization-latency-optimization

## 3. Reference code

### A. Setting effort on a request
Source: https://platform.claude.com/docs/en/build-with-claude/effort (Python tab)
```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=4096,
    messages=[
        {
            "role": "user",
            "content": "Analyze the trade-offs between microservices and monolithic architectures",
        }
    ],
    output_config={"effort": "low"},
)

for block in response.content:
    if block.type == "text":
        print(block.text)
```
Changed: added `import anthropic` (the docs tab omits imports); model `claude-opus-5-5` changed to `claude-haiku-5-5`; effort `"medium"` changed to `"low"`.

### B. Cost of one request from `usage`
Source: https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
```python
import anthropic

INPUT_PER_MTOK = 4.00  # Claude Opus 5.5
# 0.05x the input price on Claude Opus 5.5; the multiplier differs by model
CACHE_READ_PER_MTOK = 0.20
OUTPUT_PER_MTOK = 20.00

client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
)
usage = response.usage
cache_writes = usage.cache_creation
writes_1h = cache_writes.ephemeral_1h_input_tokens if cache_writes else 0
writes_5m = cache_writes.ephemeral_5m_input_tokens if cache_writes else 0
cost = (
    usage.input_tokens * INPUT_PER_MTOK
    # 1-hour cache writes bill at 2x the input price, 5-minute at 1.25x; reads at the cache-read price.
    + writes_1h * INPUT_PER_MTOK * 2.0
    + writes_5m * INPUT_PER_MTOK * 1.25
    + (usage.cache_read_input_tokens or 0) * CACHE_READ_PER_MTOK
    + usage.output_tokens * OUTPUT_PER_MTOK
) / 1_000_000
print(f"Request cost: ${cost:.6f}")
```
Changed: added `import anthropic` (the page excerpt omits it). Otherwise unchanged. The learner swaps the three price constants per model (table in section 1, facts 7 and 9).

### C. Exact-match grader (the eval pattern)
Source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
```python
import anthropic

client = anthropic.Anthropic()


def get_completion(prompt: str):
    message = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    return next(block.text for block in message.content if block.type == "text")


def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```
Changed: kept only `get_completion` and `evaluate_exact_match`; dropped the `tweets` list, the output loop and the accuracy print; added `import anthropic` (docs tab omits it). The learner passes the model ID in as a parameter instead of the hard-coded `claude-opus-5-5` (not in the original).

### D. List models and read capabilities (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/api/models/list
```bash
curl https://api.anthropic.com/v1/models \
    -H 'anthropic-version: 2026-10-21' \
    -H "Authorization: Bearer $ANTHROPIC_API_KEY"
```
Unchanged. The response shape (fields in facts 67 to 70) includes, per model, `capabilities.thinking.types.disabled.supported` and `capabilities.effort.xhigh`.

### E. Advisor tool request (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool (Python equivalent shown there)
```python
response = client.beta.messages.create(
    model="claude-sonnet-5",
    max_tokens=16000,
    betas=["advisor-tool-2026-03-01"],
    tools=[{
        "type": "advisor_20260301",
        "name": "advisor",
        "model": "claude-opus-5-5",
    }],
    messages=[{
        "role": "user",
        "content": "Build a concurrent worker pool in Go with graceful shutdown. Keep it brief.",
    }],
)
```
Unchanged. Note the docs sample uses executor `claude-sonnet-5`; a `claude-sonnet-5-5` executor with an `claude-opus-5-5` advisor is a valid pair per the Sonnet 5.5 page (fact 34), but that exact request was not shown.

### F. Timing a streaming call, TTFT and TTLT (added 2026-11, deepening)
Source: https://platform.claude.com/cookbook/latency-optimization-latency-optimization (abridged in the notebook; read through WebFetch)
```python
start = time.perf_counter()
with api.stream(**request) as stream:
    for event in stream:
        if event.type == "content_block_delta":
            kind = event.delta.type.removesuffix("_delta")
            if kind == "text" or (kind == "thinking" and event.delta.thinking):
                marks.setdefault(kind, time.perf_counter() - start)
    message = stream.get_final_message()
return message, {**marks, "done": time.perf_counter() - start}
```
Unchanged from the notebook excerpt. It is a fragment: `api`, `request` and `marks` (a dict) are defined elsewhere in the notebook, and `import time` is needed. It is shown as abridged, so check the notebook for the full `timed_stream()`.

### G. Tool-use loop (added 2026-11-27, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent (Python, loop section; WebFetch text)
```python
while response.stop_reason == "tool_use":
    tool_use = next(block for block in response.content if block.type == "tool_use")
    result = run_tool(tool_use.name, tool_use.input)

    messages.append({"role": "assistant", "content": response.content})
    messages.append(
        {
            "role": "user",
            "content": [
                {
                    "type": "tool_result",
                    "tool_use_id": tool_use.id,
                    "content": json.dumps(result),
                }
            ],
        }
    )

    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        tools=tools,
        tool_choice={"type": "auto", "disable_parallel_tool_use": True},
        messages=messages,
    )
```
Unchanged except the two leading comment lines were dropped. It is a fragment: `response` (first call), `messages`, `tools`, `run_tool` and `import json` are defined elsewhere. It handles one `tool_use` block per turn because the sample sets `disable_parallel_tool_use: True`; the handle-tool-calls page says to send one `tool_result` per `tool_use` block (fact 87). It has no iteration cap (fact 90). The learner changes `model` to the model under test.

### H. Streaming helper (added 2026-11-27, deepening)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (Streaming helpers)
```python
async def main() -> None:
    async with client.messages.stream(
        max_tokens=1024,
        messages=[
            {
                "role": "user",
                "content": "Say hello there!",
            }
        ],
        model="claude-opus-5-5",
    ) as stream:
        async for text in stream.text_stream:
            print(text, end="", flush=True)
        print()

        message = await stream.get_final_message()
        print(message.to_json())


asyncio.run(main())
```
Unchanged (async form as shown on the page; needs `import asyncio` and an `AsyncAnthropic` client). The sync form is not shown on this page; use code F for the sync pattern.

### I. Retries and timeout options (added 2026-11-27, deepening)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (Retries, Timeouts)
```python
# Configure the default for all requests:
client = Anthropic(
    max_retries=0,  # default is 2
)

# Or, configure per-request:
client.with_options(max_retries=5).messages.create(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
    model="claude-opus-5-5",
)
```
Unchanged. Timeout form on the same page: `Anthropic(timeout=20.0)` and `client.with_options(timeout=5.0)`.

## 4. Versions (checked 2026-11-25)

- Python SDK `anthropic` 2.14.0, released November 24, 2026, Python 3.10+. https://pypi.org/project/anthropic/
- API version header `2026-10-21` (latest). https://platform.claude.com/docs/en/api/versioning
- Current models: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. Retirement "not sooner than" Nov 9, 2027 (Fable 5.2), Sep 22, 2027 (Opus 5.5), Sep 28, 2027 (Sonnet 5.5), Oct 7, 2027 (Haiku 5.5). https://platform.claude.com/docs/en/models/overview
- Re-checked 2026-11-27 (added 2026-11, deepening): models overview still shows the same four IDs, default effort (`high` Fable 5.2 and Sonnet 5.5, `medium` Opus 5.5 and Haiku 5.5) and prices, and API version header `2026-10-21` appears in the current docs samples (Models API, thinking, fast mode, advisor pages). https://platform.claude.com/docs/en/models/overview and https://platform.claude.com/docs/en/api/models/list. The `anthropic` package version was not re-checked on 2026-11-27; the 2.14.0 figure above is from 2026-11-25.
- Beta identifiers seen 2026-11-27: advisor tool `advisor_20260301` with header `advisor-tool-2026-03-01`; `thinking-binding-controls-2026-08-01`; `mid-conversation-output-config-2026-07-01`; fast mode needs `fast-mode-2026-02-01` only on Opus 5 and Opus 4.8 (not on Opus 5.5). Fast mode on Opus 4.8 is removed November 30, 2026. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool and https://platform.claude.com/docs/en/build-with-claude/fast-mode
- LiteLLM, statsmodels: version numbers not shown on the pages opened.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Choosing the right model | https://platform.claude.com/docs/en/about-claude/models/choosing-a-model | Criteria, efficiency-first vs capability-first, selection matrix, eval-driven upgrade/downgrade | 11.1 | 15 min | Essential |
| Models overview | https://platform.claude.com/docs/en/models/overview | Model IDs, prices, context, retirement dates, Models API capabilities | none | 10 min | Essential |
| Pricing | https://platform.claude.com/docs/en/about-claude/pricing | Per-model price table, cache and batch multipliers, tool-use token overhead | 11.1 | 15 min | Essential |
| Effort | https://platform.claude.com/docs/en/build-with-claude/effort | `output_config.effort` levels, per-model defaults and guidance, cache interaction | none | 20 min | Essential |
| Optimizing for cost and intelligence | https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence | Advisor and orchestrator pairings, measured results, cost-per-request code | the pages above | 20 min | Optional |
| Create strong empirical evaluations | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests | Success criteria, eval design, grading methods | 9.x eval basics | 20 min | Essential |
| Adding error bars to evals (Anthropic) (added 2026-11, deepening) | https://www.anthropic.com/research/statistical-approach-to-model-evals | SEM, 95% CI, paired differences, clustering, power analysis | basic statistics | 15 min | Essential |
| Adding Error Bars to Evals (paper, HTML) (added 2026-11, deepening) | https://arxiv.org/html/2411.00640v1 | The formulas (Eq. 1 to 10), sample-size example | basic statistics | 30 min | Optional |
| Model thinking page (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/thinking | Per-model table of accepted `thinking` values, display, thinking cost | effort page | 20 min | Essential |
| Opus 5.5 and Sonnet 5.5 "What's new" (added 2026-11, deepening) | https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5 | Forced tool use 400, `between_tools`, thinking-block binding, advisor pairs (Opus page: https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5) | thinking page | 15 min | Essential |
| Advisor tool (added 2026-11, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool | Tool type, parameters, pairing rules, billing in `usage.iterations`, limits | optimizing-for-cost page | 20 min | Optional |
| Latency optimization cookbook (added 2026-11, deepening) | https://platform.claude.com/cookbook/latency-optimization-latency-optimization | TTFT/TTLT/OTPS timing, quality-threshold sweep over Opus/Sonnet/Haiku 5.5 | 11.1 | 30 min | Optional |
| List Models API (added 2026-11, deepening) | https://platform.claude.com/docs/en/api/models/list | `capabilities` object, lifecycle, pagination | API key | 10 min | Optional |
| Prompting Claude Haiku 5.5 (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5 | Effort levels, prompt additions that fix early stopping and skipped checks | effort page | 15 min | Essential for a move to Haiku |
| Fast mode (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/fast-mode | `speed: "fast"`, OTPS not TTFT, supported models, fallback | none | 10 min | Optional |
| Handle tool calls (added 2026-11-27, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `stop_reason` `tool_use`, `tool_result` fields, ordering rules, `is_error` | define-tools page | 10 min | Essential for a tool step |
| Python SDK (added 2026-11-27, deepening) | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | `max_retries`, `timeout`, `client.messages.stream` helper, usage | none | 10 min | Essential for latency timing |
| LiteLLM Router (added 2026-11, deepening) | https://docs.litellm.ai/docs/routing | Gateway routing strategies, retries, cooldowns, fallbacks | none | 15 min | Optional |
| Bedrock model distillation (added 2026-11, deepening) | https://docs.aws.amazon.com/bedrock/latest/userguide/model-distillation.html | Teacher/student distillation workflow and data options | AWS account | 10 min | Optional |

## 6. Maturity

Established for the practice: pick the cheapest model that passes your own eval set, then re-check. The docs state it (choosing page) and it needs no special features. Emerging for multi-model pairings (advisor tool is described as a beta feature; the optimizing-for-cost-and-intelligence page (Advisor strategy section) says "Recheck at every model release"). Model lineup, prices and effort defaults change often, so treat specific IDs and prices as dated 2026-11-25.

### Maturity of the added areas (added 2026-11, deepening)

- Statistics for eval comparison: Established (standard methods; Anthropic and the paper recommend them).
- Effort sweep and thinking-mode choice: Established for the API parameters; settings are recalibrated per model release (Sonnet 5.5 page), so re-sweep.
- Escalate-on-failure by effort: Emerging (one measured benchmark in the docs). Model-to-model cascades and routers: Emerging; no measured model-to-model cascade was found in the docs read.
- Advisor tool: Experimental (beta header on the advisor page; the optimizing-for-cost-and-intelligence page (Advisor strategy section) says "Recheck at every model release").
- Gateway and multi-provider routing: Emerging; Anthropic docs describe their own platforms, not gateways.
- Distillation of a Claude model on Bedrock: not verified for current Claude 5.x models (see section 8).

## 7. Team advice, not from the docs

- Swap one step at a time and keep everything else fixed (prompt, tools, eval set, effort). Otherwise you cannot say what caused a change.
- Set the pass rule before you run: for example, "accuracy no more than 2 points below baseline, measured on N repeated runs". Decide it before seeing the numbers.
- Run each case several times; model output varies and temperature is not settable on the current API version (fact 27). Compare the spread, not one number.
- Try the cheap model at the same effort first, then try effort changes on the current model as a rival option (the docs' own rule in fact 21).
- Report cost per task using 11.1 numbers for the whole step, not per-token price. A cheaper model that makes more tool calls or retries can lose its saving.
- Check the eval set covers the step you move, including its hard cases. A set that never exercises the step proves nothing.
- Use a held-out part of the eval set for the final check, so you did not tune the prompt to it.
- Keep a rollback: the model ID in one config value per step.

### Added 2026-11, deepening (all of this is team advice or my own arithmetic, none of it from a source)

- Why "2 points below" fails at 3 cases x 3 runs: 9 trials. Even a perfect 9/9 has a Wilson 95% lower bound of about 0.70 (n / (n + 1.96^2) = 9 / 12.84), so the data cannot rule out a real pass rate of 70%. One flipped trial moves the score by 11 points. A "2 points" tolerance is smaller than one trial. Fix the tolerance (the margin you accept) and the sample size together, using Eq. 9 from the paper (fact 43), before running.
- Make the pass rule a statement about the interval, not the point estimate. Example: "cheap model passes if the lower bound of the 95% CI on the paired difference (cheap minus baseline, per case) is above minus 5 points", with the margin chosen from what a failure costs. Use McNemar-style thinking: only cases where the two models disagree carry information.
- Treat repeated runs of one case as one cluster (fact 41), not as independent samples; otherwise the CI is too narrow.
- Zero failures in n runs: a rough upper bound on the failure rate is about 3/n (the "rule of three"); this is general statistics, not from the opened pages.
- False pass is the costly error here (shipping a worse model); false fail only wastes money. Choose alpha accordingly and keep a held-out set that the prompt was never tuned against.
- Rank rivals by cost per successful task, not per call: total cost of all attempts, retries, escalations and judge calls divided by tasks that passed.
- For a cascade, log the first-pass pass rate and the escalation rate. Cost per task is roughly cheap cost + escalation rate x expensive cost (my formula); if the checker passes bad work, the formula hides quality loss.
- Router design: start with a rule or a small classifier on features you already have (task type, input length, tool set) before a model-based router; measure router errors as their own eval (what share of hard cases went to the cheap model).
- Measure TTFT and OTPS from a streaming call with your real prompt and tools, at p50 and p90, per model and per effort; the models table labels are relative only. For a tool loop, add the number of calls: more calls multiply TTFT (cookbook formula).
- Tool-loop steps: the cheap model may make more calls or retry; compare whole-run cost and latency, not one call (consistent with 11.1).
- Before the swap, call the Models API and assert the capabilities your step uses (effort levels, `thinking.types`, `structured_outputs`); separately keep a test for forced `tool_choice` because the capabilities object has no key for it (fact 70).
- Going from Opus 5.5 or Sonnet 5.5 to Haiku 5.5 does not break forced `tool_choice`, but going the other way does (facts 54 and 57). Check direction.
- LLM-as-judge: use a judge from a different model than the one being tested; hand-label a sample (say 30 to 50 cases), compute agreement with the judge, and swap answer order to test position bias. These are common practice, not taken from the opened pages.
- Distillation or fine-tuning is only worth considering after effort, prompt changes and a cheaper model have failed your eval and volume is high; it adds a data pipeline, training cost, and a model you must re-validate at each base-model release.
- Gateway: log the resolved model ID on every call, or your 11.1 cost report cannot tell which model served a request. Check fallbacks do not silently route to a model your eval never tested.

## 8. Could not verify

- The 9.x evaluation topics' file names (only TOPICS.md rows read), so eval-set file names are not given. Only 11.1's lab.md was read for 11.1 names; the other 11.1 files were not opened.
- The full tail of the develop-tests page (cut off at 100,000 of 151,306 characters) and of the optimizing-for-cost page (cut off at 100,000 of 195,771).
- Individual model overview pages (`/models/haiku-5-5/overview`, `/models/sonnet-5-5/overview`) were not opened. UPDATE 2026-11-27: the Opus 5.5, Sonnet 5.5 and Haiku 5.5 "What's new" pages were opened; forced `tool_choice` restrictions for Opus 5.5 and Sonnet 5.5 are now in fact 54 (the old note that they were unverified is closed).
- The Haiku 5.5 "From $0.10" price: read from pricing page as two tiers (100,000-token threshold); not independently re-checked elsewhere.
- Any measured accuracy of Haiku 5.5 versus Sonnet 5.5 on agent steps: no source states one for general agents, so none is claimed.

### Added 2026-11-27 (deepening)

- Model-to-model cascade or router with measured results: not found in the docs read; the optimizing-for-cost page was read only to character 100,000 of 195,771 (references section and later parts unread). The word "cascade" is absent from the part read.
- LLM-as-judge bias and calibration (position, verbosity, self-preference, agreement with human labels): not found. The develop-tests page (read to character 100,000 of 151,306; the remainder was fetched but only returned code samples in other languages) and the define-success page (cut off at 100,000 of 151,306 characters; grading tips section not reached) gave only the grader patterns and the "different model" comment.
- Fine-tuning or distillation of current Claude 5.x models: the Bedrock distillation page was opened but the supported-model list (the "prerequisites" page) was not; a search returned only Claude 3 Haiku and 3.5 Haiku era announcements, which were not opened. No Anthropic-docs page on fine-tuning current models was found.
- Prompt optimisation tool: the prompt-improver URL I tried redirected to the general prompting best-practices page; the improver's behaviour is not verified. The Haiku 5.5 prompting guide was used instead (facts 78, 79).
- Absolute TTFT or OTPS numbers per model: none in the docs read; only relative labels and cookbook results. The cookbook page was read to character 100,000 of 127,811.
- Whether forced `tool_choice` works with Haiku 5.5 when thinking is on: CORRECTED 2026-12-02. The advisor page states "Adaptive thinking supports forced tool use" and a 400 only for `thinking: {type: "enabled"}`. Still not verified: a page naming Haiku 5.5 with both together; confirm with a real call.
- Whether the Models API `capabilities` object has any key for forced `tool_choice`: none appears in the schema read, so it cannot be used for that check.
- LiteLLM reliability/fallback page (`/docs/proxy/reliability`) not opened; fallback config shape not verified. Other gateways (OpenRouter, Portkey, Bedrock cross-region) not opened.
- The Opus 5.5 and Sonnet 5.5 migration guides, and the effort-per-message page, were not opened.
- Paper formulas were read through the HTML version via WebFetch's processed text; check the symbols against the original before putting them on a slide.
