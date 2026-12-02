Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 11: reference design and key code

This is one way to do the lab. Yours may differ and still be right. Grade yourself with `rubric.md`, not by matching this file.

All code is a learning prototype. None of it was run. The numbers in this file are made up to show the arithmetic. They are not results. There are no measured results in this lab because the content team ran nothing. Your own files in `results/` are the only real numbers.

Paths: `11.1` means `../11.1-measuring-cost-and-latency/`, and so on, as in `lab.md`.

---

## 1. The design in one picture

```text
                 PASS_RULE.md (numbers, written first)
                         |
 task set + code grader --+--> run_variant.py --> measured_run.py --> the agent door
 (frozen, versioned)           (variant name       (one row per run:     (Lab 6 agent or
                                 from env)           steps, cost, secs,    Lab 9 stand-in)
                                                     pass/fail)
                         |
                         v
               results/<variant>.json  (rows + meta: model, prices date, task set, trials)
                         |
                         v
        report_tools.py: summary, cross_check, step_table, compare
                         |
                         v
          LOG.md (hypothesis first) --> REPORT.md (every cell from a file)
```

Why this shape:

- **One door to the agent.** Every variant runs the same code path. Only one thing differs per variant. That is the whole point of the lab. (`11.3/lesson.md`, section 3.1.)
- **Rows, then roll-ups.** Rows hold the facts. Summaries are computed from rows, never typed. This is the three-level report from `11.1/lesson.md`, section 3.6.
- **One file per variant, with a label.** A report without model ID, prices date and task-set version cannot be compared later. (`11.1/lesson.md`, section 4, step 11.)
- **The pass rule is a file with a date.** It is written before the numbers exist, so you cannot pick a rule the numbers pass. (`11.2/lesson.md`, section 3.6.)
- **The log is written before each change.** It holds the hypothesis, so a surprising result is visible. (`11.3/lesson.md`, section 4, step 3.)

---

## 2. Milestones 0 to 2: setup, rule, baseline

### Reasoning

**Why run the baseline twice.** Model output varies between runs, and `temperature` cannot be used to steady it. (`11.2/lesson.md`, section 3.7.) The second baseline is your noise estimate. Without it you cannot tell a real effect from luck. The 11.4 lesson says the same: "Distrust small differences. With few trials, a difference of a few points can be noise." (`11.4/lesson.md`, section 3.4.)

**Why the pass rule counts in trials.** With 8 tasks and 3 trials there are 24 trials. One trial is 1 in 24, about 4.2 points. A rule like "no more than 2 points lower" can never trigger. It would let any single lost trial through as "within the rule", or fail everything. A workable rule is "at most 1 trial lower than the baseline", which is about 4 points, and it says so.

**Why failed runs stay in.** They cost money and set the worst case. (`11.1/lesson.md`, section 6.) A report that drops them looks cheaper than the truth.

**Why hold two tasks out.** You tune on what you read. The held-out tasks are the check that you did not tune to them. (`11.2/lesson.md`, section 4, step 10.)

**Why a gap between your cost and `total_cost_usd` is a finding.** `total_cost_usd` is a client-side estimate from a price table bundled in the SDK. It can drift when prices change, when the SDK does not recognise a model, or when billing rules apply that the client cannot model. (`11.1/resources.md`, fact 16.) Your own cost is also an estimate, from a table you typed. When they disagree, one table is wrong or a field is missing. Find out which.

### Key code

The fallback code in `starter.md` is the reference for `prices.py`, `measured_run.py`, `run_variant.py` and `report_tools.py`. Use it as the base. The choices worth copying:

```python
# measured_run.py: the choices that matter
if mid is not None and mid in seen:
    continue                    # dedupe by message_id: one step, counted once
if mid is None:
    missing_ids += 1            # cannot dedupe: count it and say so in the report
...
cost_usd=final.total_cost_usd   # None stays None. Unknown is not zero.
own_cost_usd=prices.own_cost(mu)  # from model_usage, which includes subagents
```

```python
# report_tools.py: the choices that matter
costs = [r["cost_usd"] for r in runs if r["cost_usd"] is not None]
"unknown_cost": len(runs) - len(costs),      # shown, never hidden
"not_success": sum(r["subtype"] != "success" for r in runs),
```

A reference `PASS_RULE.md`, with the shape and made-up thresholds. Your thresholds come from your own baseline and your own tolerance:

```text
Pass rule for Lab 11. Written on 2026-11-27, before any measured run.

Task set: triage-v1 (8 tasks)   Trials per task: 3 (24 trials; one trial is 4.2 points)
Held-out tasks: T4 and T7, because T4 is the shortest and T7 is the vaguest ticket.
Fixed in every experiment: prompt, tools (except the one under change), task set, grader, trials, turn cap.

A change is kept only if ALL are true:
- Accuracy: at most 1 trial fewer passing than baseline_a.
- Cost: median cost per run at least 10 percent lower than baseline_a.
- Latency: median no more than 10 percent above baseline_a.
- Failed runs: no more than baseline_a's count of runs not ending in success.
- Noise: a gap smaller than the gap between baseline_a and baseline_b is called "no change".
If borderline: run more trials. Do not change the rule.
```

The numbers 10 percent and "at most 1 trial" are examples of the shape. They are not advice from the docs.

### What a good baseline reading looks like

You print `step_table` for one trial. You read three things:

1. **Does input grow step by step?** In a tool loop the history is sent again each call, so input usually grows. This is a common observation, to be confirmed from your own numbers. (`11.1/lesson.md`, section 3.6.)
2. **Is there a step whose input jumps?** A jump after one tool call points at a large tool result.
3. **What is the cache-read share?** The SDK uses caching automatically. (`11.1/resources.md`, fact 25.) A high cache-read share on later steps means the start of the prompt is stable.

On the Lab 9 stand-in, the planted `search_kb` returns all 40 articles whatever the query. If the model calls it, you see a jump. If it never calls it, you see no jump, and that change is not worth making. The baseline decides. Your baseline may show no waste at all. Then your three changes are chosen from what you do see, and you say so.

---

## 3. Milestone 3: choosing three changes from evidence

### Reasoning

The lab asks for one change from each family so you practise all three skills: model selection, token and latency work, accuracy and reliability work. The evidence picks which one inside each family.

| Symptom in the baseline | Family and lever | Source |
|---|---|---|
| One step is cheap in tokens but the agent uses a large model for a simple classification | A: move to a cheaper model | `11.2/lesson.md`, section 4 |
| Input column large and growing, one big tool result | B: trim at the source | `11.3/lesson.md`, section 4, step 2 |
| Same block of input on every step, not yet cached | B: caching (raw loop only; the SDK does it for you) | `11.3/lesson.md`, section 3.3 |
| Several tool calls in one turn and slow tools | B: parallel tools (your own loop) | `11.3/lesson.md`, section 3.5 |
| Bulk, independent, nobody waiting (judge calls) | B: batch | `11.3/lesson.md`, section 3.6 |
| Wrong or invalid tool calls | C: tool description | `11.4/lesson.md`, section 4, step 6 |
| Same failed call repeated | C: actionable error and a tool-error cap | `11.4/lesson.md`, section 3.5 |
| Runs ending in timeouts or 5xx | C: retry and timeout settings (raw client) | `11.4/lesson.md`, section 3.6 |

A reference `LOG.md` row, written before the change (the content is an example for the stand-in):

```text
Change 2: trim search_kb result          Family: B
Evidence from baseline : step table for T3 trial 0: input jumps by a large amount after the search_kb call.
Hypothesis             : the jump is the 40-article result. If the tool returns only 3 articles, input per run falls and cost and latency fall; accuracy does not move.
The one change         : search_kb returns the first 3 articles instead of all 40. Old value: all 40.
Expect to move         : input tokens per run down, cost median down, latency median down. Pass count unchanged.
Revert if              : more than 1 trial fewer passing than baseline_a.
```

---

## 4. Milestones 4 to 6: the three changes on the stand-in agent

The stand-in is the Lab 9 agent in `../../09-evaluation-and-observability/module-lab/starter.md`, Part S2. These patches show the idea. They change one thing per variant. Read the variant name from the environment so the same file serves every run. The variable names are this lab's own.

```python
# variants.py: one place that says what each variant changes
import os

DEFAULTS = {
    "model": "claude-sonnet-5-5",
    "kb_top_n": None,                 # None = return all articles (the baseline)
    "kb_description": "Search the knowledge base",   # the baseline description
}

OVERRIDES = {
    "baseline_a": {},
    "baseline_b": {},
    "model_haiku": {"model": "claude-haiku-5-5"},
    "trim_kb": {"kb_top_n": 3},
    "desc_kb": {"kb_description": (
        "Searches the help-article knowledge base and returns articles about shipping, billing "
        "and accounts. Use it only when the ticket asks a how-to or policy question that the "
        "order record cannot answer. Do not use it to classify a ticket or to look up an order; "
        "use lookup_order for orders. The query is a short phrase taken from the ticket.")},
}


def current():
    name = os.environ.get("LAB11_VARIANT", "baseline_a")
    cfg = dict(DEFAULTS)
    cfg.update(OVERRIDES.get(name, {}))
    if os.environ.get("LAB11_MODEL"):          # a manual override for a one-off run
        cfg["model"] = os.environ["LAB11_MODEL"]
    return cfg
```

The patch to the stand-in's `search_kb`. Only these lines change:

```python
import variants
V = variants.current()

@tool("search_kb", V["kb_description"], {"query": str})
async def search_kb(args):
    articles = KB if V["kb_top_n"] is None else KB[: V["kb_top_n"]]
    return {"content": [{"type": "text", "text": "\n".join(articles)}]}
```

and in `build_options`, `model=V["model"]` instead of the hard-coded value. Run `LAB11_VARIANT=trim_kb python run_variant.py`. Make sure `run_variant.py` reads the model from the same place, or the file's metadata will lie. The simple way is `MODEL = variants.current()["model"]`.

### Change 1: model selection (family A)

What the variant changes: the model ID, nothing else. In the SDK route you cannot be sure that effort is equal on both sides. The topics show effort on the raw API (`output_config`), not in the Agent SDK. (`11.2/resources.md`, reference code A.) So the honest record is: "effort was the model default on both sides. Sonnet 5.5 defaults to `high` and Haiku 5.5 to `medium`, so this variant changed model and default effort together." (`11.2/resources.md`, fact 14.) That is a limit of the experiment. Write it in the report. It means a pass or fail result is for "the swap with each model's default effort", not for the model alone.

How to read the result against the rule:

```python
# decision helper: apply the written rule. Numbers come from your PASS_RULE.md.
import report_tools as rt

def decide(before_path, after_path, max_lost_trials=1, min_cost_drop=0.10, max_latency_rise=0.10):
    b, a = rt.load(before_path), rt.load(after_path)
    sb, sa = rt.summary(b), rt.summary(a)
    lost = sb["passed"] - sa["passed"]
    cost_drop = None if not sb["cost_median"] or sa["cost_median"] is None \
        else (sb["cost_median"] - sa["cost_median"]) / sb["cost_median"]
    lat_rise = (sa["secs_median"] - sb["secs_median"]) / sb["secs_median"]
    checks = {
        "accuracy": lost <= max_lost_trials,
        "cost": cost_drop is not None and cost_drop >= min_cost_drop,
        "latency": lat_rise <= max_latency_rise,
        "failed runs": sa["not_success"] <= sb["not_success"],
        "unknown cost": sa["unknown_cost"] == 0,
    }
    return checks, {"lost_trials": lost, "cost_drop": cost_drop, "latency_rise": lat_rise}
```

The helper returns every check, not one verdict. A rule with five lines has five answers. `unknown cost` is in the list on purpose: if the SDK cannot price the new model, your cost line is blind. Check `costBasis` in `model_usage` if your version provides it. `unknown` there means do not trust that cost. (`11.1/resources.md`, fact 21.)

Reasoning on the cost: the price per token is not the cost of the step. A cheaper model may make more calls or longer runs, and lose its saving. (`11.2/lesson.md`, section 3.8.) Your own cost from `model_usage` handles that, because it adds every token the run used. The hand arithmetic for one call is, from the topic, $0.007000 on Sonnet 5.5 against $0.000350 on Haiku 5.5 for 2,000 input and 300 output tokens. That is the price gap. The measured gap can be smaller.

If the pass rule fails, **revert and record it**. "The step stays where it is" is a valid result. (`11.2/lesson.md`, section 4, step 9.)

### Change 2: fewer tokens (family B, trim at the source)

The variant is `trim_kb`. The hypothesis in section 3 is falsifiable: input per step falls after the search call, and the pass count does not move.

Mechanism evidence: the per-step input column. If the step table shows no fall, either the model never called the tool (so nothing could change) or the trim did not apply. Check the tool name in the recorder and the `steps` rows. Do not credit a cost drop to the trim if the input column did not move.

Why the stand-in is a weak test of the risk: the 40 articles are near-identical text, so cutting to 3 loses no information here. In a real agent, trimming can drop what the agent still needs. That is why accuracy sits in the same table. (`11.3/lesson.md`, section 3.2.) Say this in the report. It is a limit of the stand-in, not a proof that trimming is safe.

On caching: the SDK uses caching automatically. (`11.1/resources.md`, fact 25.) Read the cache-read share before and after. A trim at the source changes only what is added after the tool call, so it does not move the start of the prompt. The topics do not say more. Report what you see.

Other valid choices for change 2:

- **Output length in sentences.** Ask for a sentence limit in the prompt. Do not use `max_tokens`, which cuts off mid-sentence. (`11.3/lesson.md`, section 3.4.) The prompt changes, so it is one change on its own.
- **Batch the judge.** On the raw API only. Send model-judge calls through the Message Batches API: 50 percent cheaper, slower for any one request, the 0.5 factor on your cost, handle `errored` and `expired` results, test one request through the normal API first. (`11.3/lesson.md`, section 3.6 and Parts 5 and 6.) Report the cost saving and the turnaround as two numbers. This changes the cost of the evaluation, not the cost of the agent. Say which one you measured.
- **Parallel tool calls.** Only in your own raw loop, and only if the model really returns several `tool_use` blocks in one turn. The check is that tool calls per tool-using message is above 1.0. (`11.3/lesson.md`, section 3.5.) On the SDK route you do not run the tools, so the lever is out of reach.

### Change 3: accuracy or reliability (family C, tool description)

The variant is `desc_kb`. Notice what this change is aimed at. A vague description ("Search the knowledge base") may lead the model to call a tool it does not need. A description that says what the tool does, when to use it, when not to, what the parameter means and its limits may stop that. (`11.4/lesson.md`, section 3.5.)

Two consequences to measure:

1. **The number in the hypothesis.** For the stand-in: the count of `search_kb` calls on tasks that need no knowledge-base lookup. You count calls from the recorded trajectory. The pass rate may not move at all. A cost or step-count drop can be the real effect. Say that plainly.
2. **The cost side.** The description is longer. Tool definitions count as input tokens on every request. (`11.4/lesson.md`, section 3.8.) Compute: if the new description adds N tokens and a run has S requests, the run pays about N x S more input tokens. If calls to the tool fall, the saving can be larger than that. Measure it.

The cache side: the cache order is `tools`, then `system`, then `messages`, and a change at one level invalidates that level and all later ones. (`11.3/lesson.md`, section 3.3.) So the first runs after this variant start cold. Look at `cache_write` and `cache_read` in the first trial against later ones. Do not read the cold trial as the steady state.

If you would rather do a retry or fallback change: a retry cannot fix a wrong answer. It only fixes a failed call. (`11.4/lesson.md`, section 3.1.) The number that should move is "runs that ended in an API error", and the pass rate of runs that finished should not move. The topics show `max_retries` and `timeout` for the raw `anthropic` client, not for the Agent SDK. (`11.4/lesson.md`, section 5, Step 5.) If your agent runs on the Agent SDK, check its reference before you try this.

---

## 5. Milestone 7: combined run and held-out check

Combine only the kept changes. Name the variant `combined`. Compare it with `baseline_a` and with the expected sum.

A made-up arithmetic example for the expected sum. These numbers are invented to show the method, not results:

```text
baseline_a median cost per run : $0.0400
change 1 alone                  : $0.0100  (-75 percent)
change 2 alone                  : $0.0360  (-10 percent)
change 3 alone                  : $0.0380  (-5 percent)
If effects multiplied           : 0.0400 x 0.25 x 0.90 x 0.95 = $0.00855
combined, measured              : $0.0110  <- higher than the product. Look for why.
```

A gap like this is a finding. Possible reasons that the topics support: a trimmed or changed tool result can invalidate cached prefixes and cost cache reads (`11.3/lesson.md`, section 3.4); a cheaper model can behave differently with a changed description; or noise. The two baselines tell you how much noise there is. Do not explain a gap you have not looked at.

Read the held-out transcripts only now. Report held-out results apart: `summary(data, ids=HOLDOUT)` for the baseline and for `combined`, and `summary` with the tuning ids for the rest. A tuned change should hold on cases you did not tune on.

Rollback: every kept change has its old value in `LOG.md`. For the model that is one config value. For the tool, it is one variant name in `variants.py`.

---

## 6. Milestone 8: the report

A reference outline. The table cells are empty on purpose, because only your own runs can fill them.

```text
# Optimisation report: support-triage agent (Lab 6 stand-in), <date>

Setup: Lab 9 stand-in agent, Sonnet 5.5 baseline, claude-agent-sdk <version>, task set triage-v1
(8 tasks, 3 trials), prices read 2026-11-25, held-out T4 and T7.

| Variant | Runs | Pass | All-trials tasks | Cost median | Cost p95 | Latency median | Latency p95 | Unknown cost | Not success | Mechanism evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| baseline_a  | | | | | | | | | | - |
| baseline_b  | | | | | | | | | | - |
| model_haiku | | | | | | | | | | model_usage shows the Haiku ID |
| trim_kb     | | | | | | | | | | input per step after search call lower |
| desc_kb     | | | | | | | | | | search_kb calls on no-lookup tasks lower |
| combined    | | | | | | | | | | - |

Noise: |baseline_a - baseline_b| = <numbers>. A change smaller than this is called no change.
Per change: hypothesis, change, result, decision, rollback (see LOG.md).
Cost-surprise check: input tokens per step before and after for desc_kb; cache reads after each change; runs not ending in success.
Held-out: baseline <a> of <n>, combined <b> of <n>.
Not measured: per-step output tokens and cost (SDK route gives them per run only); effort held fixed in the model swap;
runs with unknown cost <n>; held-out set is 2 tasks.
Spend: about $<x> by estimate (not a bill; check the Console).
Next step: <one change> ; stop if <evidence>.
```

Why the report lists what you did not measure: the SDK gives accurate per-step input and cache tokens but per-step output tokens are a placeholder. A true per-step cost needs your own loop. (`11.1/lesson.md`, section 3.7.) A reader must know that. Likewise, a p95 over 3 trials is just the worst trial, so show the trial count. (`11.1/lesson.md`, section 7.)

---

## 7. Common ways this goes wrong, and the fix

| What you see | Likely cause | Fix |
|---|---|---|
| Cost of a model-swap variant looks the same as baseline | Your agent reads the model from somewhere other than the variable. | Check `model_usage` keys in the rows. Make the model one config value that really is read. |
| `own_cost_usd` is `None` on every row | The `model_usage` key does not match your `PRICES` keys. | Print one `model_usage`. Map the key or use `canonicalModel`. |
| Cost gap between own and SDK is large | A price differs, a cache write is not 5-minute, or a model is unknown. | Treat it as a finding. Check `costBasis`. |
| Baselines differ more than your rule allows | The rule is tighter than the sample can see. | Loosen the rule before any change, and say why. |
| 24 rows expected, fewer present | A failed run was dropped. | Keep every run. Check `no_result` rows. |
| A trimmed variant is not cheaper | The model never called the tool, or the trim did not apply. | Check the step table. Do not credit the trim. |
| Step count in rows is lower than model calls | Messages from one turn share a `message_id`, or `message_id` is `None`. | Print the IDs. Read `missing_ids`. |
| The first trial after a change is expensive and later ones are cheaper | The cache was cold, because the start of the prompt changed. | Report the cold trial and the warm trials separately. |
| Mock results look great | They are fake. | Never put them in the report. |
| Budget stops the lab early | The ledger reached its cap. | Review the spend. Lower trials or tasks. Do not just raise the cap. |

---

## 8. What to do after the lab

- Re-run the baseline in a week. Prices and model behaviour change. A result dated today is dated today. (`11.2/lesson.md`, section 6.)
- Keep the experiment log. Failed changes are useful records.
- Keep the baseline file and the task set, so you can run them again after any change.
