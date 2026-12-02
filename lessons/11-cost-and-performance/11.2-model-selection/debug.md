Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.2 Debug task — a model comparison you cannot trust

**Time:** about 30 to 45 minutes.

**Cost:** running the script calls the API 36 times with short prompts (2 models x 6 cases x 3 runs). That is a fraction of a cent to a few cents. You can find two of the three faults by reading and hand arithmetic, with no API call.

## The code

A teammate wrote this script to decide whether a "route a message to a team" step can move from `claude-sonnet-5-5` to `claude-haiku-5-5`. It looks reasonable. It has three faults.

Save it as `compare.py`. Set `ANTHROPIC_API_KEY` in your shell as in the lab. Do not put a key in the file.

```python
import anthropic

client = anthropic.Anthropic()

MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"]  # baseline first
EFFORT = "medium"
RUNS = 3

# Dollars per million tokens
INPUT_PRICE = 2.00
CACHE_READ_PRICE = 0.10
OUTPUT_PRICE = 10.00

PROMPT = "Route this message to one team: sales, support or legal. Reply with one word.\n\n"
CASES = [
    ("Can I get a quote for 200 seats?", "sales"),
    ("My login stopped working this morning.", "support"),
    ("Please send your data processing agreement.", "legal"),
    ("Do you offer volume pricing?", "sales"),
    ("The dashboard will not load.", "support"),
    ("We need to review the terms of the contract.", "legal"),
]


def request_cost(usage):
    return (
        usage.input_tokens * INPUT_PRICE
        + (usage.cache_read_input_tokens or 0) * CACHE_READ_PRICE
        + usage.output_tokens * OUTPUT_PRICE
    ) / 1_000_000


def run_model(model):
    correct, costs, out_tokens = 0, [], []
    for text, expected in CASES:
        for _ in range(RUNS):
            message = client.messages.create(
                model=model,
                max_tokens=1024,
                temperature=0,
                messages=[{"role": "user", "content": PROMPT + text}],
            )
            answer = next((b.text for b in message.content if b.type == "text"), "")
            correct += answer.strip().lower() == expected
            costs.append(request_cost(message.usage))
            out_tokens.append(message.usage.output_tokens)
    n = len(CASES) * RUNS
    return correct / n, sum(costs) / n, sum(out_tokens) / n


print(f"effort for both runs: {EFFORT}")
results = {m: run_model(m) for m in MODELS}
for model, (accuracy, cost, tokens) in results.items():
    print(f"{model}: accuracy {accuracy:.0%}, cost/call ${cost:.6f}, output tokens/call {tokens:.1f}")

base_accuracy = results[MODELS[0]][0]
cand_accuracy = results[MODELS[1]][0]
print("PASS" if cand_accuracy >= base_accuracy - 0.02 else "FAIL")
```

## Symptoms

1. **The first run crashes.** The script stops on the first API call with an HTTP 400 error from the SDK. It does so whichever model is listed first, and it does so before any answer is graded.
2. **The saving looks far too small.** After you get the script to run, the report shows Haiku's cost per call only a little below Sonnet's, or nearly equal when token counts are similar. By hand, the same 2,000 input and 300 output tokens cost $0.007 on Sonnet 5.5 and $0.00035 on Haiku 5.5, a gap of about 20 times. The script's gap is nowhere near that.
3. **The two runs are not comparable.** Average output tokens per call differ between the models by more than a model swap alone would explain.

## Your task

1. Find the cause of each symptom. Write one sentence per fault naming the line and why it is wrong.
2. Fix each one with the smallest change.
3. Run the fixed script. Check cost per call against your own hand arithmetic for each model.
4. Then answer: with the fixes, is the verdict printed on the last line a trustworthy basis for a decision? What would you add before you act on it? (Think about the lesson's list of what the prototype does not do.)

Do not read `solution.md` until you have tried.

---

## Part 2 — a decision script you cannot trust (added 2026-11, deepening)

**Cost:** none. This script is offline. It calls no API and needs no key.

A teammate wrote `decide.py` to decide on a swap and to price a "Haiku first, Sonnet on failure" policy. All numbers are synthetic. It looks reasonable and it runs. It has three faults.

```python
RUNS = 5
MARGIN = 0.20   # low-stakes step: the team accepts up to a 20-point drop

# passes out of RUNS, for each of 20 cases
BASE = [5] * 20
CAND = [5] * 18 + [0, 0]


def paired_ci(diffs):
    n = len(diffs)
    mean = sum(diffs) / n
    var = sum((d - mean) ** 2 for d in diffs) / (n - 1)
    se = (var / n) ** 0.5
    return mean, mean - 1.96 * se, mean + 1.96 * se


# Part 1: the swap decision
trial_diffs = []
for b, c in zip(BASE, CAND):
    for run in range(RUNS):
        trial_diffs.append((run < c) - (run < b))
mean, lo, hi = paired_ci(trial_diffs)
print(f"mean diff {mean:.3f}, 95% CI ({lo:.3f}, {hi:.3f})")
print("PASS" if lo > -MARGIN else "FAIL")

# Part 2: the escalation policy
VALID = {"billing", "bug", "other"}
CHEAP_COST, STRONG_COST = 0.00035, 0.007
TICKETS = [  # (cheap model's answer, correct answer)
    ("billing", "billing"), ("bug", "bug"), ("other", "other"), ("billing", "billing"),
    ("bug", "bug"), ("billing", "bug"), ("other", "other"), ("billing", "other"),
    ("bug", "billing"), ("other", "other"),
]
escalated, cost, correct = 0, 0.0, 0
for cheap_answer, right in TICKETS:
    answer, spent = cheap_answer, CHEAP_COST
    if answer not in VALID:
        answer, spent = right, spent + STRONG_COST   # the strong model gets it right
        escalated += 1
    cost += spent
    correct += answer == right
n = len(TICKETS)
print(f"escalation rate {escalated / n:.0%}, accuracy {correct / n:.0%}, cost per task ${cost / n:.6f}")


# Part 3: try the step on a stronger model
def fake_api(model, request):
    forced = request.get("tool_choice", {}).get("type") in ("any", "tool")
    if forced and model in ("claude-opus-5-5", "claude-sonnet-5-5"):
        raise RuntimeError('400 invalid_request_error: tool_choice: type "tool" and "any" '
                           "are not supported for this model.")
    return "ok"


STEP_MODEL = "claude-haiku-5-5"   # change to "claude-sonnet-5-5" to test an upgrade
REQUEST = {"tool_choice": {"type": "any"}, "output_config": {"effort": "medium"}}
try:
    print(fake_api(STEP_MODEL, REQUEST))
except RuntimeError as err:
    print(err)
```

Save it as `decide.py` and run `python decide.py`.

### Symptoms

4. **The interval looks tight and the verdict is a pass.** The script prints `mean diff -0.100, 95% CI (-0.159, -0.041)` and `PASS`. Yet the candidate fails 2 of the 20 cases on every one of its 5 runs. A colleague who works with one pass rate per case gets a mean of the same size, an interval whose upper end is above zero and whose lower end is near -0.23, and a `FAIL`. Nobody can say why the two intervals differ.
5. **The saving looks too good.** The escalation line prints `escalation rate 0%`, with a cost per task of `$0.000350`, which is the cheap model's price on its own. On the same line accuracy is 70%. The policy never seems to use the strong model, and wrong answers reach the user.
6. **The upgrade test fails.** With `STEP_MODEL` set to `claude-haiku-5-5` the script prints `ok`. Change it to `claude-sonnet-5-5` and it prints a 400 `invalid_request_error` about `tool_choice`, although the request has not changed.

### Your task

1. Find the cause of each symptom. One sentence per fault, naming the line and why it is wrong.
2. Fix each with the smallest change and run the script again.
3. For fault 4, say what the right unit of analysis is, and what the corrected interval and verdict are.
4. For fault 6, say what you change in the request and where the docs say to look, and what you keep checking afterwards.

Do not read `solution.md` until you have tried.
