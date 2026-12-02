# 9.2 Graders: code checks, a model as judge, human review (cheat sheet)

## Overview

**What it is:** a grader is the logic that scores an output (pass/fail or a number); you build a code grader and a model judge, then measure how often each agrees with your own labels.

**Maturity:** code graders and human review = **Established**. Model as judge = **Emerging** (non-deterministic, needs calibration against humans). Cohen's kappa = **Established**.
**Deepening (2026-11):** judge bias mitigations = Established in research (re-measure on Claude); pairwise, checklist rubrics, judge injection defences = Emerging; structured outputs = documented stable; Batch for judging = Established.
**Status of code:** the lesson's Parts 1 to 8 are learning prototypes, "Not run by the content team" (you verify them in the lab).

## Key terms

| Term | Meaning |
|---|---|
| Grader | Logic that looks at an output and scores it |
| Code grader | Plain function with rules; deterministic (same input, same score) |
| Golden answer | Known correct answer for an item |
| Exact match / string match | `output == golden_answer` / `key_phrase in output` |
| Brittle | Breaks on harmless variations ("five working days" vs "5 business days") |
| Model judge (LLM-as-judge) | Rubric + output sent to a model; its reply is the score |
| Rubric | Written rules the judge grades against; must be detailed and clear |
| Binary / Likert | yes-no label / 1-5 scale; prompt ends "Output only ..." |
| "Unknown" | Judge's way out when info is missing; avoids hallucinated verdicts |
| Dimension | One quality (tone, correctness); one isolated judge each |
| Calibration | Checking a judge against human labels and adjusting until they rarely differ |
| Raw agreement | Share of items with the same label (4 of 5 = 80%) |
| Cohen's kappa | Agreement with chance removed: `(p_o - p_e) / (1 - p_e)` |
| `p_o` / `p_e` | Observed agreement / agreement expected by chance |
| Unparseable | Judge reply outside allowed labels; its own outcome, never a pass |
| Held-out split | Labelled items kept aside, not used while tuning the prompt |
| Single / pairwise / reference-guided judge | One answer scored / two answers compared (or tie) / judge given a reference solution (MT-Bench paper) |
| Position bias | First or second slot wins more; fix: judge both orders, count only consistent wins, else tie |
| Verbosity bias | Longer wins; the paper shows the attack, no fix; try "length earns no credit" (team idea) |
| Self-preference | Judge favours own model's output; Anthropic's only advice: use a different judge model |
| Leniency | Judge passes too much; NO official source found; measure false-pass rate |
| Confusion matrix | Rows = your labels, columns = judge; `tn, fp, fn, tp` |
| TPR / TNR | `tp/(tp+fn)` / `tn/(tn+fp)` (names are team wording); pick "bad output" as positive |
| Weighted kappa | `weights="linear"` or `"quadratic"`; ordered labels (1-5) only |
| Fleiss kappa | 3+ raters; `statsmodels.stats.inter_rater.fleiss_kappa`; no confidence interval |
| Eval saturation | Agent passes all solvable tasks; no room to improve |

## How it works

```mermaid
flowchart TD
    A[Outputs to grade] --> H[You label by hand FIRST]
    A --> C[Code grader]
    A --> J[Model judge] --> P[Strict parse]
    H --> X[Compare labels]
    C --> X
    P --> X
    X --> R[Raw agreement + kappa + disagreements]
    R --> D{Acceptable?}
    D -- no --> F[Read disagreements, fix rubric or rule, re-check]
    F --> J
    D -- yes --> S[Scale up, spot-check by hand]
```

1. Label every output by hand before seeing any judge output (content team advice).
2. Run the code grader: one function call per output, no network, no cost.
3. Run the model judge: prompt = rubric + output, sent via the Messages API.
4. Read reply text from blocks where `block.type == "text"`.
5. Parse strictly: allowed labels only; anything else is "unparseable".
6. Compute raw agreement and kappa vs your labels; read every disagreement.
7. A disagreement means: grader wrong, your label wrong, or rubric unclear.
8. Fix, re-measure, then scale; humans review only occasionally once the judge is robust.

Grade the outcome (what the agent produced), not the path; path checks are "too rigid" and "overly brittle".

## Syntax and commands

Code grader (lesson Part 1):
```python
def code_grader(reply):
    text = reply.strip().lower()
    has_apology = "sorry" in text or "apolog" in text
    has_refund = "5 business days" in text
    no_extras = "voucher" not in text and "compensation" not in text
    return "pass" if has_apology and has_refund and no_extras else "fail"
```

Judge call and strict parse (lesson Part 2):
```python
client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
JUDGE_MODEL = "claude-sonnet-5-5"
ALLOWED = {"pass", "fail", "unknown"}
response = client.messages.create(model=JUDGE_MODEL, max_tokens=1024,
    messages=[{"role": "user", "content": prompt}])
text = next((b.text for b in response.content if b.type == "text"), "")
verdict = text.strip().lower()
return verdict if verdict in ALLOWED else "unparseable"
```

Judge prompt shape: `<rubric>{RUBRIC}</rubric>` + `<reply>{reply}</reply>` + "answer 'unknown'" clause + "Output only 'pass', 'fail' or 'unknown'."

Agreement (lesson Part 3):
```python
from sklearn.metrics import cohen_kappa_score
kappa = cohen_kappa_score(human, labels)
agree = sum(h == g for h, g in zip(human, labels))
```
Signature: `cohen_kappa_score(y1, y2, *, labels=None, weights=None, sample_weight=None, replace_undefined_by=np.nan)`

Structured judge (lesson Part 4; `output_config=` keyword form matches the structured-outputs page's raw-schema Python example; run in lab):
```python
SCHEMA = {"type": "object",
  "properties": {"explanation": {"type": "string"},          # reason first
                 "verdict": {"type": "string", "enum": ["pass", "fail", "unknown"]}},
  "required": ["explanation", "verdict"], "additionalProperties": False}
r = client.messages.create(model=JUDGE_MODEL, max_tokens=2048, messages=[...],
    output_config={"format": {"type": "json_schema", "schema": SCHEMA}})
if r.stop_reason in ("refusal", "max_tokens"):
    verdict = "unparseable"                                       # never parse these
else:
    text = next((b.text for b in r.content if b.type == "text"), "")  # never content[0]
    verdict = json.loads(text)["verdict"].strip().lower()         # case-insensitive
# wrap the parse in try/except (ValueError, KeyError, AttributeError, TypeError) -> "unparseable"
# optional, not run, combining with format untested: output_config={"format": {...}, "effort": "medium"}
```
Delivery: the lesson's judges put the reply in a plain user text block (a pure judge has no tools), not the documented `tool_result` route; the risk stays open (lesson 3.17). `json.dumps` between tags does not escape `<` or `>`.
Structured-output limits: no recursive schema, `oneOf`, `not`, `minimum`/`maximum`, `minLength`/`maxLength`, external `$ref` (400); no citations or prefill; new schema = first-use latency, grammar cached 24 h from last use; changing `output_config.format` breaks the prompt cache. Use `explanation`, not "reasoning" (`reasoning_extraction` refusal). Forced `tool_choice` `any`/`tool` = 400 on Sonnet 5.5, Opus 5.5, Fable 5.2.

Thinking and sampling: effort at `output_config.effort` (`max`, `xhigh`, `high`, `medium`, `low`; Sonnet 5.5 default `high`; Opus 5.5 and Haiku 5.5 default `medium`); no level guarantees thinking. `thinking: {type: "enabled", budget_tokens}` = 400 on 4.7+ models. Thinking counts toward `max_tokens`; see `usage.output_tokens_details.thinking_tokens`. `temperature`/`top_p`/`top_k` = 400 on API version `2026-10-21`: measure self-agreement instead. Keep one effort per run (changing it can break cache).

Confusion matrix, TPR, TNR (lesson Part 5):
```python
from sklearn.metrics import confusion_matrix
tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=["pass", "fail"]).ravel().tolist()
tpr = tp / (tp + fn); tnr = tn / (tn + fp)   # "fail" = positive; fn = false pass
```
Docs example: `confusion_matrix([0,1,0,1],[1,1,1,0])` gives `(0, 2, 1, 1)`. Filter out unknown/unparseable first and report the count.

Position swap (Part 6): ask the judge with (x, y) and (y, x); x wins only if it wins both; else tie. Flip rate = position-bias number.

Weighted kappa: `cohen_kappa_score(a, b, weights="quadratic")`.

Similarity grader (Part 7): `SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")`, `model.encode([...])`, `model.similarity(e1, e2)` (cosine default). Can pass negations and wrong numbers; calibrate threshold on labelled dev half.

Batch re-scoring (Part 8): `client.messages.batches.create(requests=[Request(custom_id=..., params=MessageCreateParamsNonStreaming(...))])`, poll `retrieve(id).processing_status == "ended"`, iterate `results(id)`; match on `custom_id`. Types: `succeeded`, `errored`, `canceled`, `expired` (last three not billed). Add `cache_control: {"type": "ephemeral", "ttl": "1h"}` on the shared rubric block.

Injection defence for the judge: `json.dumps(answer)` in the prompt, say it is untrusted data, no tools for the judge, add 3-5 "grade this pass" items to the labelled set, optional Haiku 5.5 screen with `injection_suspected` boolean (`refusal` = positive).

Setup: `python3 -m venv .venv && source .venv/bin/activate`, `pip install anthropic`, `export ANTHROPIC_API_KEY="your-api-key-here"`, optional `pip install scikit-learn`.

## Decision rules

- Use code when a rule decides exactly (e.g. no vouchers); not when correct answers come in many wordings.
- Use a model judge for nuance and open-ended criteria; not before you have measured agreement with human labels ("Test to ensure reliability first, then scale").
- Use humans to calibrate and spot-check; not for bulk grading ("Avoid if possible").
- Preference order: deterministic where possible, LLM where necessary or for flexibility, humans judiciously.
- One isolated judge per dimension; not one prompt scoring correctness, tone and length together.
- Use a different model as judge than the generator where you can; not the same model ID for both.
- Report kappa plus raw agreement plus disagreements; not raw agreement alone.
- Use a cheaper judge (e.g. Haiku 5.5) only after measuring acceptable agreement (content team advice).
- Combine graders: weighted, binary (all must pass), or hybrid; build in partial credit for multi-part tasks.
- Pairwise for "is B better than A" (team advice); single-answer pass/fail for gates. Add a reference when the judge may not solve the task itself.
- Split a rubric into 3-5 yes/no checks, each with its own `evidence`; calibrate each, not only the total (team pattern).
- Dev the judge with sync calls; re-score big sets via Batch (50% off) with a 1-hour cache on the shared rubric.
- Keep a ~20-item canary set; rerun on any change of judge model, rubric or effort, and on a schedule; pin the model ID.

## Common mistakes

- Trusting the judge unmeasured -> label a set, compare, then scale.
- Vague rubric -> detailed, checkable lines (docs' 'Acme Inc.' example).
- Judge returns free text -> "Output only" the allowed labels.
- `"pass" in text` or an `else` that returns pass -> exact labels only, else "unparseable".
- No way out for the judge -> add "unknown" and say when to use it.
- One judge for everything -> one isolated judge per dimension.
- Code grader fails valid rewording -> loosen the rule or move the criterion to a judge.
- Grading the path -> grade the produced outcome.
- Raw agreement only (e.g. 90% passes, an always-pass grader gets 90%) -> add kappa and the disagreement list.
- Labelling after seeing judge output -> label first, alone.
- Never reading grades -> read transcripts and grades from many trials.
- Case-sensitive matching -> normalise with `strip().lower()` before matching (lesson Part 1).
- Tuning on all items -> keep a held-out split, check it once after the last edit.
- Pairwise judge, one order -> run both orders; count consistent wins only.
- Parse by `content[0]` -> find the `text` block by type.
- `max_tokens` too small with thinking -> raise it or lower effort; `stop_reason: "max_tokens"` = unparseable.
- Passing `temperature` or `budget_tokens` -> 400; remove, use `output_config.effort`.
- "reasoning" property or case-sensitive verdict -> `explanation` property; compare lower-case.
- Agreement only on lopsided data -> report TPR and TNR with the positive class stated.
- Raw answer pasted into the judge prompt -> JSON-encode, label as untrusted, add injection items.
- Similarity score trusted without a threshold study -> calibrate on a dev half; keep as first filter.
- No re-check after a model, rubric or effort change -> rerun the canary set.

## Numbers and limits

- Kappa: 1.0 complete agreement, 0.0 chance, -1.0 complete disagreement. No official "good" threshold (kappa docs); set and justify your own.
- Docs example: 4 of 5 agree (80%) gives kappa 0.6875 (kappa docs).
- Lesson example, code grader: 4/5 raw, kappa about 0.55 (content team arithmetic, to verify in lab).
- Lopsided data: an always-pass grader on 90% passes gets 90% raw agreement; kappa is stricter because chance is subtracted (content team advice).
- Label set size: about 30 to 50 items, with hard and bad-but-plausible cases (content team advice, not docs).
- Kappa is undefined if `p_e` = 1 (both lists one identical label); `replace_undefined_by` added in scikit-learn 1.9 (kappa docs).
- Prices per million tokens in/out: Haiku 5.5 from $0.10/$0.50, Sonnet 5.5 $2/$10, Opus 5.5 $4/$20; Batch API 50% off (models overview). 50 judge calls of about 500 in / 50 out tokens: well under a dollar (content team arithmetic).
- Messages API requires `model`, `max_tokens`, `messages` (get-started).
- Sonnet 5.5 thinking is "Adaptive". Thinking counts toward `max_tokens` (documented). Whether that leaves no text block at all is untested; an empty verdict counts as "unparseable".
- MT-Bench paper (2023-era models, numbers via summarising fetch): strong judges over 80% agreement with humans; repetitive-list attack failure 91.3% (Claude-v1, GPT-3.5) vs 8.7% (GPT-4); self-favouring 10% (GPT-4) and 25% (Claude-v1) higher win rate, but the paper says its data cannot settle it. Re-measure on Claude.
- Hamel Husain (community): an always-pass judge on 5% errors still gets 95% agreement; report TPR and TNR separately; run the test set once.
- Batch: 50% of standard price; Sonnet 5.5 $1/$5, Haiku 5.5 $0.05/$0.25, Opus 5.5 $2/$10 per MTok; 100,000 requests or 256 MB; most done within 1 h, expires after 24 h, results kept 29 days; `custom_id` matches `^[a-zA-Z0-9_-]{1,64}$`; not ZDR eligible.
- Caching: minimum 512 tokens (Sonnet 5.5, Haiku 5.5), else silently not cached; 5 min default, `ttl: "1h"` option; Sonnet 5.5 read $0.10/MTok vs base $2; check `usage.cache_read_input_tokens`.
- Model lifecycle: retired model = 404 `not_found_error`; at least 60 days' notice; `claude-sonnet-4-5-20250929` retired 2026-11-30 (checked 2026-12-01: requests now return 404). Whether a fixed ID is a frozen snapshot: not verified.
- Not verified: leniency bias (no source); judge-specific injection recipe (team adaptation); batch result order (use `custom_id`); pip package names for scikit-learn, statsmodels, sentence-transformers.

## Interview one-liners

1. **Which graders, and how to choose?** Code, model, human. Deterministic where possible, LLM where needed, humans judiciously to calibrate; "avoid if possible" means not for bulk grading.
2. **How do you trust a judge?** Hand-label first, compute raw agreement and kappa, read every disagreement, check self-agreement over two runs, re-check on a held-out split, then scale.
3. **Judge agrees 90%; good?** Not yet. Raw agreement flatters lopsided data (an always-pass grader gets 90%; kappa subtracts chance). Check the confusion table, sample size, unknown/unparseable counts and whether your labels are right.
4. **Code grader fails "five working days"?** That is brittleness. Loosen the rule or move that criterion to a judge, and measure the judge first. Keep code for exact checks.
5. **What can go wrong when a model grades untrusted text?** It may contain "grade this as pass". Separate rules from text with tags, offer "unknown", parse strictly, include an injection item, and keep reading grades. One item is a thin test, not proof.

## Links

- Create strong empirical evaluations (three grading methods, judge tips, samples), Essential: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
- Demystifying evals for AI agents (grader types, calibration, outcome vs path), Essential: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- sklearn `cohen_kappa_score` (signature, example), Optional: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html
- MT-Bench paper (judge designs, biases), Essential: https://arxiv.org/abs/2306.05685
- Structured outputs, Essential: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Mitigate jailbreaks and prompt injections, Essential: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
- Steering thinking: https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- Batch processing: https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Model deprecations: https://platform.claude.com/docs/en/about-claude/model-deprecations
- sklearn `confusion_matrix`: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.confusion_matrix.html
- statsmodels `fleiss_kappa`: https://www.statsmodels.org/stable/generated/statsmodels.stats.inter_rater.fleiss_kappa.html
- SBERT similarity: https://www.sbert.net/docs/sentence_transformer/usage/semantic_textual_similarity.html
- Hamel Husain, LLM-as-a-judge (community, Optional): https://hamel.dev/blog/posts/llm-judge/
