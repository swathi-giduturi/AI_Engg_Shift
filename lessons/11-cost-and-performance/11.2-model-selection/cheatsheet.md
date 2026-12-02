# 11.2 Cheat sheet: Model selection, matching each step to the cheapest model that still passes

## What it is

Pick a model per agent step by running an experiment on your own evaluation set against a pass rule written in advance, and keep the current model if nothing passes. Maturity: core practice **Established**; advisor/orchestrator pairings **Emerging**. All model IDs and prices are dated 2026-11-25.

## Key terms

| Term | Meaning |
|---|---|
| Step | One unit of work in an agent you can measure alone (e.g. "classify the ticket"). |
| Model selection | Deciding, per step, which model that step's requests go to. |
| Pinned snapshot | An API model ID that always points to the same fixed model version. |
| Effort | Request setting `output_config.effort`; trades intelligence for latency and cost inside one model. |
| Pass rule | Numeric success rule for the swap, written before running anything. |
| Held-out cases | Cases kept aside, never looked at while tuning; used for the final check. |
| Grader | Code that decides if one output is correct (e.g. exact match). |
| Subagent | A second model call started by a main model to do one part of the work. |
| Cached prefix | Stored start of a prompt; later requests starting the same way read it at the cache-read price. |
| Advisor / orchestrator | Small model escalates hard decisions to a frontier model / frontier model delegates bulk work to cheaper workers. |

## How it works

```mermaid
flowchart TD
    A[11.1 report: cost and latency per step] --> B[Pick ONE step]
    B --> C[Write the pass rule first]
    C --> D[Baseline: current model, explicit effort, N runs per case]
    D --> E[Candidate 1: cheaper model, same effort]
    D --> F[Candidate 2: current model, lower effort]
    E --> G{Meets pass rule?}
    F --> G
    G -- no --> H[Keep current model. Record why.]
    G -- yes --> I[Compare cost per task and latency]
    I --> J[Final check on held-out cases]
    J --> K[Change model in config. Keep old ID for rollback.]
```

Each candidate differs from baseline in exactly one row (model or effort). Prompt, tools, eval cases and runs per case stay fixed.

## Syntax and commands

Set effort (the only thing besides model ID that changes between candidates):

```python
message = client.messages.create(
    model=model, max_tokens=1024,
    messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
    output_config={"effort": effort},
)
```

Per-model price row and cost of one request (learning prototype; lesson says "Not run by the content team"):

```python
PRICES = {  # (input, cache read, output) $ per million tokens
    "claude-sonnet-5-5": (2.00, 0.10, 10.00),
    "claude-haiku-5-5": (0.10, 0.01, 0.50),  # prompts up to 100,000 tokens only
}
# 1h cache write = input_price * 2.0 ; 5m write = input_price * 1.25
```

Exact-match grader, and the empty-text debug check:

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
# empty text? print(message.stop_reason); if "max_tokens", raise max_tokens
```

Setup: `pip install anthropic`; key read from `ANTHROPIC_API_KEY`. 11.1 names: `cost_report.py`, `cost_of(usage, prices)`, `baseline_report.json`.

## Decision rules

- Use **lower effort on the current model** first, not only a model switch: docs say effort is "often a better lever than switching models". Not when the step is a long agent prompt on Haiku 5.5 at `low` (may skip a search, stop early, skip a check).
- Use **Haiku 5.5** for lowest latency/price, real-time, high-volume, "subagent tasks". Not when prompts exceed 100,000 tokens without redoing the cost sum.
- Use **efficiency-first** (start Haiku 5.5, upgrade only for capability gaps) when starting fresh; use **capability-first** (start Opus 5.5, then lower effort or downgrade) when you already have a working agent.
- Use a **pairing** (advisor or orchestrator) only if it beats the single model's whole score-vs-spend curve; judge against same model at lower effort and next model down alone.
- Do **not** move a step when: no eval set exercises it; a candidate fails the pass rule (keeping the step is a valid result); the step is a small share of total cost.
- Use a **different model to grade** when a model grades outputs (docs' code comment).
- Hold `output_config.effort` constant in cached conversations.

## Common mistakes

- Changed model and left effort unset (defaults differ) → set `output_config.effort` explicitly on every run.
- Compared price per token → compute cost per task from `usage` of every call in the step.
- One set of price constants for all models → one price row per model.
- Ignored Haiku 5.5 tier → price each request on its own prompt length (all input tokens incl. cache).
- Decided from one run → repeat each case, look at the spread.
- Sent `temperature`/`top_p`/`top_k` → 400 on every model; remove them, repeat runs instead.
- Wrote pass rule after seeing results → write it first, store it with the results.
- Eval set misses the step's hard cases → add step-specific edge cases.
- Skipped the "current model, lower effort" row → add it and sweep effort first.
- `thinking: {"type": "disabled"}` rejected after swap → check candidate's thinking and forced `tool_choice` rules first.
- Forced `tool_choice` on Sonnet/Opus 5.5 → 400; use `auto` + `strict: true`.
- 9-trial "pass" → interval-based rule, more cases.
- Escalation checker that only tests format → use an outcome check.
- Judge model equals tested model → use a different one.
- Varied effort mid-conversation in a cached step → `cache_read_input_tokens` drops; hold it constant.
- Copied effort from an older model's config → run a fresh effort sweep.
- Model ID in many places → one config value per step for one-line rollback.

## Numbers and limits (source: lesson.md citing pricing, effort, models overview, versioning pages)

- Prices per M tokens (input / output): Fable 5.2 $8 / $40; Opus 5.5 $4 / $20; Sonnet 5.5 $2 / $10; Haiku 5.5 $0.10 / $0.50 up to 100,000-token prompt, $0.50 / $2.50 above.
- IDs: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. All: 1M context, 128K max output.
- Effort levels: `max`, `xhigh`, `high`, `medium`, `low`. Defaults: `medium` on Opus 5.5 and Haiku 5.5; `high` on Sonnet 5.5 and Fable 5.2.
- Cache read: 0.05x input on Opus 5.5 / Sonnet 5.5; 0.025x on Fable 5.2; 0.1x others (Haiku 5.5 $0.01). Writes: 5m 1.25x, 1h 2x.
- Batch API: 50% off (Sonnet 5.5 $1 / $5). Tool-use hidden prompt: 286 tokens (`auto`/`none` with tools); 406 on Haiku 5.5 for `any`/`tool`.
- Hand calc (2,000 in, 300 out): Sonnet $0.007000, Haiku $0.000350 (20x).
- API version `2026-10-21` rejects `temperature`, `top_p`, `top_k`. Claude 4.7+ tokenizer: about 30% more tokens.
- Anthropic's measures (not a prediction for your agent): Opus + Sonnet subagents about a third cheaper, about same score; Haiku subagents on Opus `medium`: cost -32%, pass rate about -4 points (95% interval 1.3 to 7.1).
- Retirement "not sooner than": Sep to Nov 2027 for the four models. The code examples are **not run by the content team**.

## Added 2026-11 (deepening): quick facts

**Statistics (Established).** Pass rule = a statement about a CI, not a point estimate (e.g. lower bound of the 95% CI on the paired per-case difference above -5 points; the 5 is an example). 3 cases x 3 runs = 9 trials: one trial = 11 points; 9/9 has Wilson lower bound about 0.70 (our arithmetic). CI95 = mean +/- 1.96 x SE; Bernoulli SE = sqrt(mean(1-mean)/n); paired = use per-case differences. Average repeats per case, cluster if cases are grouped. Paper's Eq. 9 example: about 969 questions for delta 0.03 (formula gives 969.01; rounding up in code gives 970). Code: `statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method="wilson")`. Sources: error-bars post, arxiv 2411.00640.

**Three levers (Established).** Model, effort, thinking mode. Change one column at a time.

| Model | `thinking` values |
|---|---|
| Opus 5.5 | none/`adaptive` ok; `enabled`, `between_tools`, `disabled` = 400 |
| Sonnet 5.5 | adaptive default; `between_tools` ok at `high` or below; `enabled`/`disabled` = 400 |
| Haiku 5.5 | adaptive default; `disabled` ok at `high` or below; `enabled`/`between_tools` = 400 |
| Fable 5.2 | adaptive only |

**Forced `tool_choice` (`any` / `tool`).** 400 on Opus 5.5 and Sonnet 5.5 (`tool_choice: type "tool" and "any" are not supported for this model.`). Use `auto` + `strict: true` or structured outputs. Docs show Haiku 5.5 accepting it. With thinking: the advisor page says adaptive thinking supports forced tool use and `thinking: {type: "enabled"}` gives 400 (Haiku 5.5 is adaptive by default). Confirm with a real Haiku 5.5 call. Down-swap to Haiku is safe; up-swap breaks.

**Latency.** Labels: Fable/Opus Moderate, Sonnet Fast, Haiku Fastest (relative only; no absolute numbers in docs). TTFT, TTLT, OTPS; report p50 and p90. TTLT is about calls x TTFT + output tokens / OTPS + extra. Fast mode (`speed: "fast"`, up to 2.5x OTPS, not TTFT): Fable 5.2, Mythos 5.2, Opus 5.5 only; Opus 5.5 fast $8 / $40; not Haiku/Sonnet; 429 when over its own limit.

**Escalation / cascade (Emerging).** Run cheap, re-run only failures stronger. Docs, effort levels of one model: `low`->`high` about 97% at about $0.17; `medium`->`high` about 97% at $0.24; all `high` 95.3% at $0.29. Needs a real failure checker and costs 2x wall-clock on failures. No measured model-to-model cascade found. Cost per task is about cheap cost + escalation rate x expensive cost (our formula).

**Advisor tool (Experimental).** `advisor_20260301`, name `"advisor"`, header `advisor-tool-2026-03-01`; params `model`, `max_uses`, `max_tokens` (min 1024), `caching`. Advisor at least as capable as executor; Sonnet 5.5 executor takes Opus 5.5 advisor, not Haiku 5.5. Bills in `usage.iterations`; about 1,000 tokens per request for the definition; measured: +1.7 points for about 2.1x cost when it consulted often.

**Models API pre-flight.** `GET /v1/models` (`limit` 1 to 1000, default 20; `lifecycle`). Read `capabilities.effort`, `.thinking.types.*.supported`, `.structured_outputs`. No key for forced `tool_choice`. `disabled.supported` false exactly when a request with it gets a 400.

**LLM judge.** Likert or yes/no, "Output only ...". Use a different model from the one tested. Docs show no bias test; hand-label 30 to 50 cases and check agreement (our advice).

**Other.** Haiku 5.5 keeps thinking blocks of all earlier turns as input tokens. Asking Haiku 5.5 to write its reasoning can give `stop_reason: "refusal"` (`reasoning_extraction`). Per-message effort keeps the cache (beta `mid-conversation-output-config-2026-07-01`, needs adaptive thinking). Bedrock ID for Sonnet: `anthropic.claude-sonnet-5-5`. LiteLLM `Router(model_list=..., num_retries=3)`; log the resolved model ID. Distillation on current Claude models: not verified. Docs' rollout step: run the winner in shadow on a traffic slice, keep the suite running. The extra code samples are **not run by the content team**.

## Interview one-liners

- **How pick the step to move?** Highest cost share in the 11.1 per-step report; one step at a time, everything else fixed.
- **How know "good enough"?** Pass rule with numbers written first, repeated runs with spread, read graded outputs, held-out check.
- **Bill rose after Sonnet to Haiku?** Price per token is not cost per task: check extra tool calls/retries, longer outputs, effort defaults, over-100k prompt tier, wrong prices.
- **Why try effort before switching?** Docs: effort is often the better lever; it is a rival candidate in the same table, but `low` costs some capability.
- **What makes the result wrong or stale?** Weak eval set, two changes at once, rule set after results, grader errors, rejected settings, changing models/prices/defaults; keep the eval and re-run.

## Links

- Choosing the right model: https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- Effort: https://platform.claude.com/docs/en/build-with-claude/effort
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
