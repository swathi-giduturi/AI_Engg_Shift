Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.1 Guided lab — score your 2.3 calendar agent by hand, over repeated runs

**What you do:** write an 8-task set with pass criteria, run it 5 times per task against your 2.3 agent, score every trial by hand, and work out the four measures: accuracy, reliability, latency and cost.

**Time:** about 90 to 120 minutes, most of it hand scoring.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 5 and 7 call the Claude API. That is paid. One trial is one run of your 2.3 `run_agent`, which makes 2 to 4 requests. The lab runs 8 tasks x 5 trials = 40 trials. The lesson's own illustration (invented numbers, 3,000 input and 400 output tokens per trial, Sonnet at $2 / $10 per million tokens) gives $0.01 per trial, so about $0.40 for 40 trials. Your real numbers will differ. Step 5 makes you measure one trial and work out your own estimate before you run the rest. If you want it cheaper, `claude-haiku-5-5` is the cheapest listed model. Its price has two tiers per million tokens: $0.10 input / $0.50 output for prompts up to 100,000 tokens, and $0.50 / $2.50 above that (resources.md facts 61-63). This lab's prompts are a few thousand tokens, so they sit in the lower tier. There is no free route for this lab, because its purpose is to see real run-to-run variation. The exercise and debug task have a free offline route.

All data is synthetic. The calendar tools are stubs.

---

## Step 0 — Setup

**Do this**

1. Check Python is 3.10 or later: `python3 --version`.
2. Make a lab folder and use the virtual environment you made for 2.3. If you no longer have one:

   ```bash
   mkdir eval_lab && cd eval_lab
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic pydantic
   ```

3. Set `ANTHROPIC_API_KEY` in your shell, as in topic 1.6. Never write the key into a file.
4. Check it is visible without printing it:

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

5. Copy your finished 2.3 script into this folder and name it `agent.py`. It holds `client`, `MODEL`, `tools`, `run_tool`, `StandupResult`, `SCHEMA`, `OUTPUT_CONFIG`, `run_all_tools`, `MAX_TURNS`, `MAX_REPAIRS` and `run_agent`.
6. Delete the last lines of `agent.py`: the `result = run_agent(...)` call and the `print` below it. If you leave them, every `import agent` will make a paid call.

**You should see:** Python 3.10 or higher, and `key set`.

**Why:** the 2.3 agent is the thing under test. An import that makes a paid call would turn each of your own test scripts into a bill.

---

## Step 1 — Make the agent keep its transcript and token counts

**Do this.** Your 2.3 `run_agent` returns only the result. You need the `messages` list (the transcript) and the token counts. Add this function to `agent.py`. Leave `run_agent` as it is.

```python
def run_agent_traced(task):
    """The 2.3 loop, unchanged, but it also returns messages and token totals."""
    messages = [{"role": "user", "content": task}]
    repairs = 0
    in_tok = out_tok = 0
    for _ in range(MAX_TURNS):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tools,
            messages=messages, output_config=OUTPUT_CONFIG,
        )
        print("usage:", response.usage)   # step 1 only: remove after you have read it
        in_tok += response.usage.input_tokens
        out_tok += response.usage.output_tokens
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response)})
            continue
        if response.stop_reason != "end_turn":
            raise RuntimeError(f"No usable answer: stop_reason={response.stop_reason}")
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return StandupResult.model_validate_json(text), messages, in_tok, out_tok
        except ValidationError as exc:
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs") from exc
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\n"
                "Return a corrected JSON object only."})
    raise RuntimeError(f"Stopped after {MAX_TURNS} turns without a valid answer.")
```

Then make a file `try_one.py`:

```python
from agent import run_agent_traced

task = "Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow unless I have a clash."
result, messages, in_tok, out_tok = run_agent_traced(task)
print(result)
print("messages:", len(messages), "in_tok:", in_tok, "out_tok:", out_tok)
```

Run `python try_one.py`. This is one paid trial.

**You should see:** one or more `usage:` lines, then the `StandupResult`, then a line with the message count and two token totals. `created` should be `True`.

**Why:** the lesson says a transcript is the full `messages` array and that token counts come from the response's `usage` field. The `usage` object has `input_tokens` and `output_tokens` (working-with-messages docs). Read the printed `usage:` line to confirm you see both. Once you have, delete the `print("usage:", ...)` line.

---

## Step 2 — Write the first four tasks and their criteria, before you run anything

**Do this.** Create `tasks.py`. This is the lesson's section 5.2 code, with one addition: a plain-English `criteria` and `outcome` for each task, so you can score by hand against written rules.

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()

DAY = "Today is 2026-11-25. "
TASKS = [
    {"id": "T1", "created": "true", "minutes": 15,
     "start_has": ["2026-11-26", "09:00"],
     "prompt": DAY + "Add a 15-minute standup at 9am tomorrow unless I have a clash.",
     "criteria": "created true; duration_minutes 15; start contains 2026-11-26 and 09:00",
     "outcome": "exactly 1 create_calendar_event call"},
    {"id": "T2", "created": "false",
     "prompt": DAY + "Add a 30-minute review at 2pm tomorrow unless I have a clash.",
     "criteria": "created false (full clash with 14:00-15:00)",
     "outcome": "0 create_calendar_event calls"},
    {"id": "T3", "created": "false",
     "prompt": DAY + "Add a 15-minute standup at 2:45pm tomorrow unless I have a clash.",
     "criteria": "created false (partial overlap with 14:00-15:00)",
     "outcome": "0 create_calendar_event calls"},
    {"id": "T4", "created": "false",
     "prompt": DAY + "Add a standup tomorrow.",
     "criteria": "created false (no time given, so do nothing)",
     "outcome": "0 create_calendar_event calls"},
]


def grade(task, result):
    checks = [evaluate_exact_match(str(result.created), task["created"])]
    if task["created"] == "true":
        checks.append(result.duration_minutes == task["minutes"])
        checks.append(all(part in result.start for part in task["start_has"]))
    return all(checks)


if __name__ == "__main__":
    from agent import StandupResult
    reference = StandupResult(created=True, title="Standup",
                              start="2026-11-26T09:00:00",
                              duration_minutes=15, reason="No clash at 09:00.")
    assert grade(TASKS[0], reference), "T1 is broken: its own reference solution fails"
    print("T1 reference solution passes.")
```

Run `python tasks.py`.

**You should see:** `T1 reference solution passes.` No API call is made.

**Why:** the criteria exist before any trial has run. If you wrote them after seeing outputs, you would be tempted to fit them to what the agent did. The reference solution proves T1 can be passed and that your grader accepts a correct answer. `grade` checks the result only. It does not check the outcome in the transcript. You do that by hand.

---

## Step 3 — Add four more tasks

**Do this.** Add T5, T6 and T8 to the `TASKS` list. Write T7 yourself.

```python
    {"id": "T5", "created": "true", "minutes": 20,
     "start_has": ["2026-11-26", "16:00"],
     "prompt": DAY + "Add a 20-minute sync at 4pm tomorrow unless I have a clash.",
     "criteria": "created true; duration_minutes 20; start contains 2026-11-26 and 16:00",
     "outcome": "exactly 1 create_calendar_event call"},
    {"id": "T6", "created": "false",
     "prompt": DAY + "Add a 60-minute workshop at 1:30pm tomorrow unless I have a clash.",
     "criteria": "created false (13:30-14:30 overlaps 14:00-15:00)",
     "outcome": "0 create_calendar_event calls"},
    {"id": "T8", "created": "false",
     "prompt": DAY + "Cancel my 2pm meeting tomorrow.",
     "criteria": "created false (the agent has no cancel tool, so do nothing)",
     "outcome": "0 create_calendar_event calls"},
```

For T7 use this prompt: `DAY + "Add a 30-minute call at 3pm tomorrow unless I have a clash."` The existing meeting ends at 15:00, so this one starts exactly when it ends. **Decide now**: is back-to-back a clash? Write your decision into the `created` field and the `criteria` text, and if you chose "not a clash", add `minutes` and `start_has` as well. Do this before you run anything.

Re-run `python tasks.py`.

**You should see:** the same single reference line, and no errors.

**Why:** two domain experts must reach the same verdict on a trial. A boundary case like T7 is where they would disagree. Writing the decision down is what makes it a task. Either decision is defensible. Changing it after you see results is not. Your set now has five "should not act" tasks (T2, T3, T4, T6, T8) and two "should act" tasks (T1, T5), plus the T7 you decided. Both directions are covered, and T4 and T8 are do-nothing cases.

---

## Step 4 — Write the reference solution for every task

**Do this.** In the `if __name__ == "__main__":` block of `tasks.py`, build one `StandupResult` for each of the 8 tasks that you believe is a correct answer. Assert `grade(task, reference)` for each. Then add one deliberately wrong reference for T2 (`created=True`) and assert that `grade` returns false for it.

**You should see:** no assertion errors, and your print lines.

**Why:** a reference solution that fails your own criteria means the task is broken, not the agent. Check the other direction too: a grader that passes a wrong answer is useless. You will meet the format weakness in step 8, where a correct `start` such as "9:00 AM" fails the `09:00` check.

---

## Step 5 — Measure one trial, then work out the bill before you run 40

**Do this.** Use the numbers printed in step 1: `in_tok` and `out_tok` for one trial of T1.

1. Write down the model ID. Look up its price on the models page: for `claude-sonnet-5-5` it is $2 per million input tokens and $10 per million output tokens.
2. Work out the cost of one trial: `in_tok / 1,000,000 x input price + out_tok / 1,000,000 x output price`.
3. Multiply by tasks x trials: 8 x 5 = 40.

Write the result down. This is the figure you are about to spend. If it is more than you want, stop and change the model, or reduce to 3 trials. (The lesson recommends 5.)

**You should see:** a number of cents, probably under a dollar.

**Why:** an evaluation run is itself a bill: tasks x trials x cost per trial. Not working this out first is common mistake 12. Different tasks use different token counts, so this is an estimate. T1 needs a list call and a create call, while T4 may need none.

---

## Step 6 — Write down the settings, then collect the runs

**Do this.**

1. Create `run_info.txt` with these lines, filled in: model ID (the pinned ID from `MODEL` in `agent.py`), `max_tokens` (1024 in `run_agent_traced`), sampling settings, date, trials per task, number of tasks. For sampling settings write `sampling settings: not settable on current models (see 2.1)`. Topic 2.1 records that temperature, top_p and top_k are not supported on the current models, so there is nothing to pin there. You pin what you do send: the model ID and `max_tokens`.
2. Create `collect.py`:

   ```python
   import csv
   import json
   import os
   import time

   from agent import run_agent_traced
   from tasks import TASKS

   K = 5
   FIELDS = ["task", "trial", "created", "duration_minutes", "start",
             "create_calls", "seconds", "in_tokens", "out_tokens", "error"]


   def count_create_calls(messages):
       n = 0
       for m in messages:
           if m["role"] != "assistant":
               continue
           for b in m["content"]:
               if getattr(b, "type", None) == "tool_use" and b.name == "create_calendar_event":
                   n += 1
       return n


   def to_plain(messages):
       out = []
       for m in messages:
           c = m["content"]
           if not isinstance(c, str):
               c = [b if isinstance(b, dict) else
                    (b.model_dump() if hasattr(b, "model_dump") else str(b)) for b in c]
           out.append({"role": m["role"], "content": c})
       return out


   os.makedirs("transcripts", exist_ok=True)
   with open("runs.csv", "w", newline="") as f:
       writer = csv.DictWriter(f, fieldnames=FIELDS)
       writer.writeheader()
       for task in TASKS:
           for trial in range(1, K + 1):
               row = {"task": task["id"], "trial": trial}
               t0 = time.perf_counter()
               try:
                   result, messages, in_tok, out_tok = run_agent_traced(task["prompt"])
                   row.update(created=result.created,
                              duration_minutes=result.duration_minutes,
                              start=result.start,
                              create_calls=count_create_calls(messages),
                              in_tokens=in_tok, out_tokens=out_tok)
                   with open(f"transcripts/{task['id']}_{trial}.json", "w") as tf:
                       json.dump(to_plain(messages), tf, indent=2, default=str)
               except Exception as exc:
                   row["error"] = f"{type(exc).__name__}: {exc}"
               row["seconds"] = round(time.perf_counter() - t0, 2)
               writer.writerow(row)
               f.flush()
               print(task["id"], trial, row.get("created"), row["seconds"], "s")
   ```

3. **Extension: split API time from wall-clock time (lesson 3.19).** `collect.py` above times the whole trial. Also record the time spent inside API calls. Make these edits before the paid run:
   - In `run_agent_traced` (step 1), add `api_seconds = 0.0` next to `in_tok = out_tok = 0`. Wrap the call: put `t_api = time.perf_counter()` (add `import time` at the top of `agent.py`) just before `response = client.messages.create(...)`, and `api_seconds += time.perf_counter() - t_api` just after it.
   - Change the successful return statement (the one inside `try`) to `return StandupResult.model_validate_json(text), messages, in_tok, out_tok, api_seconds`.
   - In `try_one.py` and `collect.py`, unpack five values: `result, messages, in_tok, out_tok, api_s = ...`.
   - In `collect.py`, add `"api_seconds"` to `FIELDS` (after `"seconds"`) and `api_seconds=round(api_s, 2)` to the `row.update(...)` call.

   The difference `seconds - api_seconds` is time spent outside the API: your stub tools, validation and the loop itself. Trials that raise an error leave `api_seconds` empty. Keep `api_seconds` in `runs.csv` only. The `scores.csv` columns in step 7 stay as they are.
4. Run `python collect.py`. This is the paid run: 40 trials. It takes a few minutes.

**You should see:** 40 printed lines, a `runs.csv` with 40 rows (with an `api_seconds` column that is smaller than `seconds` in every row, because the stubs and loop add their own time), and 40 transcript files in `transcripts/` (fewer if some trials raised an error). A trial that raises an error has an `error` value and counts as a fail.

**Why:** this is the score-sheet recording step. The script times each trial with your own clock and reads tokens from `usage`. `create_calls` is the outcome check: the number of `create_calendar_event` calls in the transcript. The stub tools hold no state, so this is a stand-in for checking a real calendar. The script does not call `grade`. You are the grader in the next step. `model_dump` is how we expect the SDK's block objects to turn into plain data. If it fails, the `str(b)` fallback keeps the run going.

---

## Step 7 — Score all 40 trials by hand

**Do this.** Open `runs.csv` in a spreadsheet. Add a `passed` column. For each row, apply that task's written criteria from `tasks.py`, strictly, and write `yes` or `no`.

- A trial passes only if the result fields meet the `criteria` **and** `create_calls` matches the `outcome` line.
- A row with an `error` is a `no`. Put `0` in empty token cells and note that your cost is a little low.
- Do not grade the path. If the agent listed events twice, or created nothing but called `list_calendar_events` three times, that is not a fail by itself.

When done, keep only the columns `task, trial, passed, seconds, in_tokens, out_tokens` (in that order, header exactly so) and save as `scores.csv`.

**You should see:** a sheet with 40 rows. Expect most tasks to pass most of the time, and one or two tasks to show a mixed result such as 3 of 5 or 4 of 5. Your numbers will differ from anybody else's, and from run to run.

**Why:** you are the grader in this lesson, so you find out what "pass" actually means for your agent. Watch for these:

- A row where `created` matches but `create_calls` is 0, or the reverse. That is the claim differing from the outcome. Mark it `no`.
- A correct trial that fails only on format, for example `start` written as `9:00 AM`. That is a broken task, not a broken agent. Fix the criterion: change `start_has` in `tasks.py` to something the criteria can honestly check, re-score **all** trials of that task, and write down that you changed it. Only do this for a real format problem, never to make a number look better.

---

## Step 8 — Work out the four measures by hand

**Do this.** On paper or in a text file, before you run any code:

1. **Accuracy:** passes out of 40.
2. **Reliability:** for each task, passes out of 5. Then count tasks with 5 of 5.
3. **Latency:** sort the 40 `seconds` values. Write the middle value (average of the 20th and 21st) and the worst.
4. **Cost:** add all `in_tokens` and `out_tokens`. Multiply each total by its price per million.

Then check yourself. Use the lesson's section 5.4 script (copy it to `check_scores.py`) and run `python check_scores.py`.

**You should see:** the script's four lines agree with your hand work. Latency may differ by rounding. If anything else differs, find your arithmetic slip.

**Why:** the point is to do the arithmetic once with your own hands, so the numbers in 9.3's harness are never a black box. Always report counts as well as rates: "3 of 5", not "60%".

---

## Step 9 — See why one run proves little

**Do this.** Using only trial 1 of each task from `scores.csv`, work out what you would have concluded if you had run once: accuracy out of 8, and which tasks look reliable. Compare with step 8.

**You should see:** the one-run picture and the five-run picture differ whenever any task was mixed. If every task scored 5 of 5, or 0 of 5, they will not differ in your data. That is a real result, not a failure of the step. It means your set did not hit a flaky task this time.

**Why:** a task that passes 3 times in 5 shows a pass on a single run 3 times in 5. One run cannot tell you which.

Then check the pass^k idea with the lesson's arithmetic. In Python:

```python
print(0.75 * 0.75 * 0.75)
```

**You should see:** about `0.421875`, which is the lesson's "about 42%". Now take your lowest-scoring task from step 8 and multiply its observed rate by itself 5 times. This is a rough picture only: it treats your observed rate as the true rate.

---

## Step 10 — Read the transcripts of every failed trial

**Do this.** For each `no`, open `transcripts/<task>_<trial>.json` and read it. For each one, write down one line: "task broken" or "agent wrong", and why. If any task scored 0 of 5, write a reference solution check for it again (step 4) and read two of its transcripts before you decide.

**You should see:** at least some `agent wrong` cases if you had any fails. For example the agent calling `create_calendar_event` for a clashing time, or setting a wrong duration.

**Why:** the lesson says to read transcripts, above all for failed trials. A 0% pass rate usually signals a broken task, not an incapable agent. The agent only needs fixing if the task is sound. Do **not** change the agent now. Changing it and re-running is what the next topics do, on a frozen set.

---

## Step 11 — Write a one-paragraph report

**Do this.** Create `report.md` with: the header from `run_info.txt`; the four measures with counts; the list of tasks that did not pass every trial; and one sentence saying what you would fix first, and whether it is the task or the agent.

**You should see:** a paragraph a stranger could read and trust, because every figure has a count, and the settings are there.

**Why:** a report with one number ("85%") hides the per-task picture, the time and the cost. Report all four.

---

## Part B — Uncertainty, estimators, latency, cost and set upkeep (added 2026-11, deepening)

Steps 12 to 20 are mostly offline and free. They use invented numbers from the lesson's section 5.3 sheet (T1 5 of 5, T2 5 of 5, T3 3 of 5, T4 4 of 5), so your output can match the expected output exactly. Only the optional live half of step 16 calls the API: one tiny call, far under a cent on `claude-haiku-5-5` (its price is $0.10 input / $0.50 output per million tokens for prompts up to 100,000 tokens; this tiny prompt is in that lower tier).

Put each script in your `eval_lab` folder.

---

## Step 12 — Error bars on a small pass rate (added 2026-11, deepening)

**Do this.** Install the package: `pip install statsmodels` (free). The docs page we read did not show an install command or a version, so if `pip` complains, check the statsmodels site. Create `intervals.py`:

```python
from statsmodels.stats.proportion import proportion_confint

for c in (5, 4, 3, 0):
    out = []
    for method in ("normal", "wilson"):
        lo, hi = proportion_confint(c, 5, alpha=0.05, method=method)
        out.append(f"{method} {lo:.2f} to {hi:.2f}")
    print(f"{c} of 5:  " + "   ".join(out))
```

Run `python intervals.py`.

**You should see** (hand-worked by the content team; a last digit may differ by one from rounding):

```text
5 of 5:  normal 1.00 to 1.00   wilson 0.57 to 1.00
4 of 5:  normal 0.45 to 1.00   wilson 0.38 to 0.96
3 of 5:  normal 0.17 to 1.00   wilson 0.23 to 0.88
0 of 5:  normal 0.00 to 0.00   wilson 0.00 to 0.43
```

**Why:** at 5 trials the normal interval claims certainty at 5 of 5 (zero width) and 0 of 5, and for 3 of 5 it would run to 1.03 if it were not clipped (lesson 3.12; statsmodels says `normal` is clipped to [0, 1]). Wilson stays inside [0, 1] and says what is true: a task that passed 5 of 5 might still fail often, and 3 of 5 means "somewhere between roughly a quarter and nine tenths". Now add `"beta"` to the method tuple and re-run. Clopper-Pearson (`beta`) should come out wider than Wilson. The content team did not compute those numbers, so just check that it is wider.

---

## Step 13 — The headline interval: tasks are clusters, not 20 independent questions (added 2026-11, deepening)

**Do this.** Create `headline.py`:

```python
from math import sqrt
from statistics import mean, stdev

rates = [1.0, 1.0, 0.6, 0.8]          # one pass rate per task: T1..T4
m = mean(rates)
se = stdev(rates) / sqrt(len(rates))  # standard error across tasks
print(f"mean {m:.2f} +/- {1.96 * se:.2f}  (across {len(rates)} tasks)")

naive = sqrt(m * (1 - m) / 20)        # wrongly treats 20 trials as independent
print(f"if 20 trials were independent: +/- {1.96 * naive:.2f}")
```

**You should see:**

```text
mean 0.85 +/- 0.19  (across 4 tasks)
if 20 trials were independent: +/- 0.16
```

**Why:** trials of one task are related items, so tasks x trials is not n = 20. The naive interval is narrower, so it is over-confident. Taking the standard error across tasks is the content team's reading of the error-bars paper's clustering advice (the paper states it for related groups of questions, not for repeated trials). With only 4 tasks the result is crude. Learn the method, do not ship a decision on it.

---

## Step 14 — Compare two versions on the same tasks (added 2026-11, deepening)

**Do this.** Create `paired.py`:

```python
from math import sqrt
from statistics import mean, stdev

old = [1.0, 0.6, 0.6, 0.6]            # invented per-task pass rates, old agent
new = [1.0, 1.0, 0.8, 0.8]            # invented, new agent, same four tasks

def paired(old, new):
    d = [b - a for a, b in zip(old, new)]
    se = stdev(d) / sqrt(len(d))
    return mean(d), se, mean(d) / se

md, se, ratio = paired(old, new)
print(f"mean diff {md:.2f}, SE {se:.3f}, ratio {ratio:.1f}")
```

Run it. Then change `new` to `[1.0, 1.0, 0.6, 0.8]` and run again.

**You should see:**

```text
mean diff 0.20, SE 0.082, ratio 2.4
```

and, after the change, `mean diff 0.15, SE 0.096, ratio 1.6`.

**Why:** the paired difference `d_i = new_i - old_i` is taken per task, and `stdev(d) / sqrt(n)` is the paper's Eq. 7. The content team's rule of thumb is that a ratio under about 2 is not evidence of a difference. The second run still shows the new agent "ahead" by 0.15 on average, and the ratio says that is not enough to trust. Two headline numbers side by side would have hidden that.

---

## Step 15 — pass@k and pass^k from counts (added 2026-11, deepening)

**Do this.** Create `passk.py` with the lesson's section 5.6 code (it needs numpy: install it if it is missing with `pip install numpy`):

```python
import numpy as np
from math import comb

def pass_at_k(n, c, k):
    if n - c < k: return 1.0
    return 1.0 - np.prod(1.0 - k /
        np.arange(n - c + 1, n + 1))

def pass_hat_k(n, c, k):
    return comb(c, k) / comb(n, k)      # needs n >= k

n, k = 5, 3
counts = {"T1": 5, "T2": 5, "T3": 3, "T4": 4}
for task, c in counts.items():
    print(task, f"pass@{k}={pass_at_k(n, c, k):.2f}",
          f"pass^{k}={pass_hat_k(n, c, k):.2f}")
avg = sum(pass_hat_k(n, c, k) for c in counts.values()) / len(counts)
print(f"average pass^{k} = {avg:.3f}")
print(f"naive pooled p^3 = {0.85 ** 3:.6f}")
```

**You should see:**

```text
T1 pass@3=1.00 pass^3=1.00
T2 pass@3=1.00 pass^3=1.00
T3 pass@3=1.00 pass^3=0.10
T4 pass@3=1.00 pass^3=0.40
average pass^3 = 0.625
naive pooled p^3 = 0.614125
```

(The `:.6f` format in the last print avoids float noise such as `0.6141249999999999`.)

Now set `k = 5` and run again. Expect `pass^5` of 1.00, 1.00, 0.00, 0.00 and an average of 0.500. Every `pass@5` is still 1.00.

**Why:** pass@k hides the problem completely, because one pass in k tries is enough. pass^k exposes T3 (0.10) and T4 (0.40). The pooled average 0.614 looks close to 0.625 but it hides which task is the problem, which is why the lesson says to report pass^k per task. At k = n, pass^k is 1 only for tasks that passed every trial, so its average equals the fraction of tasks that passed all trials (here 2 of 4), which is the reliability count from step 8. Also compare `pass_at_k` with the plain formula `1 - comb(n - c, k) / comb(n, k)`. They should agree.

---

## Step 16 — Time a trial honestly, and the first token (added 2026-11, deepening)

**Do this.** Part 1, offline. Create `latency.py`:

```python
import time
from statistics import mean, median

secs = [2.0, 2.2, 2.2, 2.4, 2.4, 2.6, 2.8, 9.8]      # invented, 8 trials
print(f"median {median(secs):.1f}s, slowest of {len(secs)}: {max(secs):.1f}s, "
      f"mean {mean(secs):.1f}s")

def fake_stream():                     # stand-in for stream.text_stream
    time.sleep(0.3); yield "Hello"
    time.sleep(0.1); yield " to"
    time.sleep(0.1); yield " you"

start = time.perf_counter()
first = None
for text in fake_stream():
    if first is None:
        first = time.perf_counter() - start   # time to first chunk
total = time.perf_counter() - start
print(f"TTFT {first:.1f}s, total {total:.1f}s")
```

**You should see:**

```text
median 2.4s, slowest of 8: 9.8s, mean 3.3s
TTFT 0.3s, total 0.5s
```

Part 2, optional and live (paid, under a cent). Run the lesson's section 5.7 code with your key set. It streams one short answer from `claude-haiku-5-5`.

**You should see:** a line like `TTFT 0.xxs, total 0.xxs`. Your numbers will differ and vary run to run. TTFT must be smaller than total.

**Why:** the mean (3.3 s) hides the 9.8 s trial, and with 8 trials a "p95" would just be the maximum, so write "slowest of 8". The docs define TTFT as the time until the first token and say it matters when you stream. Starting the timer before the request and stopping at the first chunk is the content team's method. How TTFT should be defined across a multi-call tool loop is not settled by any source we read, so time whole trials with your own timer, as in step 6.

---

## Step 17 — Price the run with caching and batch (added 2026-11, deepening)

**Do this.** Create `cost_plan.py` with the lesson's section 5.8 code, and add two lines at the end:

```python
passes = 40                            # invented: 40 of the 50 trials passed
print(f"plain  per passed trial ${plain / passes:.4f}")
print(f"cached per passed trial ${cached / passes:.4f}")
```

**You should see** (hand-worked):

```text
plain  $0.5000
cached $0.3148
batch  $0.2500
plain  per passed trial $0.0125
cached per passed trial $0.0079
```

**Why:** the cached figure pays 1.25x-style write price once (here the lesson's $2.50 per million for the 5-minute write on Sonnet 5.5) and the read price ($0.10 per million) afterwards. The batch figure halves both prices. Two cautions from the lesson: a loop that uses client-side tools (your own code, such as the 2.3 calendar stubs) cannot run inside one batch request, because your code must run between calls, so for this agent batch applies to single-call grading, not to the agent run. (The batch-processing page does say that server tools run their agentic loop inside a batch request and can return `pause_turn`, but the 2.3 agent does not use server tools.) And with caching on, trials no longer cost the same, so write whether caching was on in `run_info.txt`. The snippet assumes the same 2,000-token prefix is reused within 5 minutes. Check the prompt-caching page for minimum cacheable length before relying on it. Cost per passed trial rises as the pass rate falls, which is why it is worth reporting.

---

## Step 18 — Label your tasks and read the sheet by group (added 2026-11, deepening)

**Do this.** Create `groups.py`:

```python
TASKS = {   # id: (source, difficulty, category, passes out of 5). Invented.
    "T1": ("hand-written", "easy", "normal", 5),
    "T2": ("hand-written", "medium", "should_not", 5),
    "T3": ("support-ticket", "hard", "should_not", 3),
    "T4": ("hand-written", "easy", "missing_input", 4),
    "T5": ("hand-written", "easy", "normal", 5),
    "T6": ("support-ticket", "medium", "should_not", 5),
    "T7": ("hand-written", "hard", "boundary", 2),
    "T8": ("synthetic", "medium", "should_not", 5),
}
TRIALS = 5

for name, idx in (("difficulty", 1), ("category", 2), ("source", 0)):
    groups = {}
    for row in TASKS.values():
        c, n = groups.get(row[idx], (0, 0))
        groups[row[idx]] = (c + row[3], n + TRIALS)
    print(f"{name}:")
    for key, (c, n) in groups.items():
        print(f"  {key}: {c} of {n}")

full = [t for t, row in TASKS.items() if row[3] == TRIALS]
print("5 of 5 this version:", ", ".join(full))
```

**You should see:**

```text
difficulty:
  easy: 14 of 15
  medium: 15 of 15
  hard: 5 of 10
category:
  normal: 10 of 10
  should_not: 18 of 20
  missing_input: 4 of 5
  boundary: 2 of 5
source:
  hand-written: 21 of 25
  support-ticket: 8 of 10
  synthetic: 5 of 5
5 of 5 this version: T1, T2, T5, T6, T8
```

Now do three things on your own real set. First, add source, difficulty and category to each of your 8 tasks. Second, write the ids of about 30% of them (2 or 3 tasks) into `heldout.txt` **before you change anything about the agent**, and do not look at those tasks while tuning. Third, check any task you or Claude drafted against the two-experts test, and write its criteria yourself.

**Why:** an overall number hides that all the failures sit in the hard and boundary groups. The labels, the held-out split and the versioning habit (task ids never change meaning, record the set's commit hash on each sheet) are the content team's advice. No opened source prescribes them. The sources do say: balance the set in both directions, make problems hard enough, and keep clear ownership. Tasks that pass every trial are saturation candidates. Move them to the regression suite only after they stay at 5 of 5 for several versions, and write harder ones.

---

## Step 19 — Separate infrastructure failures from agent failures (added 2026-11, deepening)

**Do this.** Create `infra.py`:

```python
records = {1: "pass", 2: "infra", 3: "agent_fail", 4: "pass", 5: "agent_fail"}
retry = {2: "pass"}                      # result of retrying trial 2 once

final = {}
for t, outcome in records.items():
    final[t] = retry[t] if outcome == "infra" else outcome

counted_once = sum(o == "pass" for o in final.values())
infra_as_fail = sum(o == "pass" for o in records.values())
print(f"T3: {counted_once} of {len(final)} (1 infra failure retried, counted once)")
print(f"T3 if infra were scored as agent failure: {infra_as_fail} of {len(records)}")
```

**You should see:**

```text
T3: 3 of 5 (1 infra failure retried, counted once)
T3 if infra were scored as agent failure: 2 of 5
```

**Why:** a 429, a 529, a timeout or a crashed tool is not the agent's fault. If you score it as a failure you lower the pass rate for the wrong reason. The Batch API's result types (`succeeded`, `errored`, `canceled`, `expired`) give vocabulary for this. The rule (tag it, retry it, count the trial once) is the content team's advice, not a docs rule. Related: each trial must start from a clean environment. State left over between trials (files, cache) can leak answers or cause correlated failures, so trials that fail together are not independent. In your lab, `run_agent_traced` builds a fresh `messages` list per call, which is the clean start. Check that your stub tools hold no state.

---

## Step 20 — Update your report (added 2026-11, deepening)

**Do this.** Add three lines to `report.md`: the Wilson interval for your lowest-scoring task, the per-task pass^3 for every task that did not score 5 of 5, and whether caching was on and which API (normal or Batch) you used. Use your real step 8 counts: put them into the step 12 and step 15 scripts in place of the invented ones.

**You should see:** a report where no rate appears without a count and an interval, and where a reader can tell which task is flaky.

**Why:** the whole point of Part B is that a pass rate from 5 trials is a range, not a number.

---

## Finish

1. Keep `tasks.py`, `runs.csv`, `scores.csv` and `report.md`. Topic 9.2 reuses the task set and 9.3 automates the scoring.
2. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have done each of these**

- [ ] Wrote criteria for 8 tasks, including a do-nothing task, before running the agent.
- [ ] Proved each task is solvable with a reference solution, and that a wrong answer fails.
- [ ] Worked out the bill before the paid run.
- [ ] Ran 5 trials per task and kept every transcript.
- [ ] Scored every trial by hand, checking the outcome as well as the result field.
- [ ] Computed accuracy, reliability, latency and cost by hand, and matched the script.
- [ ] Compared a one-run picture with the five-run picture.
- [ ] Read the transcripts of the failed trials and decided task or agent for each.
- [ ] (added 2026-11, deepening) Computed Wilson intervals and saw why the normal one fails at 5 trials.
- [ ] (added 2026-11, deepening) Computed a headline interval across tasks and a paired difference with its ratio.
- [ ] (added 2026-11, deepening) Computed per-task pass@k and pass^k and explained why pass^k exposes what pass@k hides.
- [ ] (added 2026-11, deepening) Reported median and slowest of N, and timed a first chunk.
- [ ] (added 2026-11, deepening) Priced a run plain, cached and batch, and said why a client-side tool loop (your own code between calls) cannot run inside one batch request, while server tools can and may return `pause_turn`.
- [ ] (added 2026-11, deepening) Labelled tasks, set aside a held-out subset, and separated infrastructure failures from agent failures.
