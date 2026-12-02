Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.5 Debug task — a vendor comparison with a subagent

**Time:** about 30 to 45 minutes.

**Cost:** running the script calls a model, and the calls are billed to your API key. Each run is small (three tiny files, at most a few requests). Prices are on the pricing page, but we cannot say how many tokens your run will use, so we cannot give a total. Look at your usage page. Part B (added 2026-11, deepening) is offline and costs nothing. Reading and fixing the code costs nothing. Use only the synthetic files below, and set the key through the environment variable `ANTHROPIC_API_KEY`. Never write a key in any file.

**Setup**

1. Python 3.10 or later, a virtual environment, `pip install claude-agent-sdk`. The subagent caps need Python SDK v0.2.127 or later, so check your installed version.
2. Create a folder `vendor_docs/` next to the script with three small synthetic files.

   `vendor_docs/alpha.txt`
   ```text
   Alpha Software. Price: 12 per user per month. Support hours: weekdays 9 to 17.
   ```
   `vendor_docs/beta.txt`
   ```text
   Beta Systems. Price: 20 per user per month. Support hours: every day 8 to 20.
   ```
   `vendor_docs/gamma.txt`
   ```text
   Gamma Tools. Price: 9 per user per month. Support hours: weekdays 10 to 16.
   ```

**The code.** Save this as `compare_vendors.py`. It looks right. It contains three faults. Do not change anything until you have read the symptoms.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage


async def main():
    delegations = 0
    try:
        async for message in query(
            prompt="Compare the three vendors in ./vendor_docs on price and support hours. Return a short table.",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                agents={
                    "vendor-reader": AgentDefinition(
                        description="Helper.",
                        prompt="Look at the vendor.",
                        tools=["Read", "Grep", "Glob"],
                        model="sonnet",
                    ),
                },
            ),
        ):
            for block in getattr(message, "content", None) or []:
                if getattr(block, "name", None) in ("Agent", "Task"):
                    delegations += 1
            if isinstance(message, ResultMessage):
                print(message.result)
                print(f"{message.subtype}: ${message.total_cost_usd}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    print("delegations:", delegations)


asyncio.run(main())
```

---

## Symptoms

Work through them in order. Fixing one may reveal the next.

**Symptom 1.** You run the script. A table is printed, but it is incomplete: a vendor's row is missing, or it says the information is not available. You wanted the work split across the `vendor-reader` subagent, one vendor each, and the `delegations` counter reads above 0. But it counts `tool_use` blocks only, so it says nothing about whether a report came back before the table was written. Do not trust it. Add this inside the `async for` loop, after the existing `for block` loop, to record what happened to each Agent call:

```python
for block in getattr(message, "content", None) or []:
    if getattr(block, "name", None) in ("Agent", "Task"):
        agent_call_ids.add(block.id)
    if getattr(block, "tool_use_id", None) in agent_call_ids:
        print("AGENT RESULT:", repr(block.content)[:300], "is_error:", getattr(block, "is_error", None))
```

Also add `agent_call_ids = set()` next to `delegations = 0`. Run the script and copy down, word for word, every `AGENT RESULT` line (or note that there are none). Then decide: for each vendor, had a real report with its price and support hours arrived before the table was printed, or only a launch message? Rely on the text you recorded, not on a guess. Note: a result with `status: "async_launched"` is normal. By default a spawned subagent runs in the background and its report arrives in a later turn, so a launch message is not a failure in itself. Judge by whether a real report arrives before the answer. Whether the lead answers before the reports arrive depends on its own judgment on each run, so the symptom may not appear every time: run the script two or three times and keep the runs where it does.

**Symptom 2.** After the lead agent delegates and its reports arrive, the table still has problems. One vendor is described twice with slightly different wording, another vendor's row says the information is missing or is wrong, and the summaries from the subagents do not share a format. Running again changes which vendor is duplicated.

**Symptom 3.** A colleague asks: "If someone changes the prompt to 'all 12 vendors', and the lead agent spawns subagents that spawn more subagents, what is the most this script can spend, and how many can run at once?" You look at the script and cannot answer. Nothing in it can stop a run once it starts, and the cost line it prints only appears after the run ends.
---

## What to do

1. For each symptom, write down what you think the cause is before you change code. Use the lesson's section 8 (common mistakes) and section 5 (what each part does).
2. Fix one fault at a time and re-run after each.
3. Add a short comment above each fix saying what was wrong.
4. After all three fixes, check:
   - at least one `AGENT RESULT` line holds a real vendor report (price and support hours), not a refusal or an error (three is expected with this prompt, though the lead decides). `delegations > 0` alone is not enough;
   - each vendor appears once, in a common format, and for every row you can point to the recorded report it came from, which arrived before the table was printed;
   - you can state the most this script can spend, how many agents can run at once and how deeply they can nest, and give a value for each;
   - a run that hits the cap would print the result subtype `error_max_budget_usd` rather than hide it. To check the cap works without spending much, temporarily set it very low (for example `0.0001`) and confirm the run stops with that subtype or a printed error. Then restore your real value.
5. Write three lines for each fault: what you saw, the cause, and why the fix works.

Then do Part B and Part C (added 2026-11, deepening), then read `solution.md`.

---

# Part B (added 2026-11, deepening) — a cost estimate that looks right

**Time:** about 15 minutes. **Cost:** none. This script is offline, with synthetic numbers and no model call.

A team wrote a decision record for a rung-3 design. The record says the agent "costs only about 1.7 times the fixed workflow, so the extra cost is negligible", and the record's Status is "accepted". The estimate came from this script, which uses usage from one synthetic 5-turn agent run. Save it as `estimate_check.py`. It contains one fault.

```python
PRICE_IN = 2.00   # USD per million tokens, Claude Sonnet 5.5, pricing page 2026-11-27
PRICE_OUT = 10.00

# synthetic usage from one 5-turn agent run: (input_tokens, output_tokens) per turn
TRACE = [(3000, 400), (6000, 400), (9000, 400), (12000, 400), (15000, 400)]


def cost_usd(calls, in_tokens, out_tokens):
    return calls * (in_tokens * PRICE_IN + out_tokens * PRICE_OUT) / 1_000_000


def measured(trace):
    return sum(cost_usd(1, i, o) for i, o in trace)


def estimate(trace, turns):
    first_in, first_out = trace[0]
    return cost_usd(turns, first_in, first_out)


est = estimate(TRACE, turns=5)
real = measured(TRACE)
print(f"estimate ${est:.3f}  measured ${real:.3f}")
print(f"agent estimate is {est / real:.0%} of measured")
workflow = cost_usd(3, 3000, 400)
print(f"workflow ${workflow:.3f}; agent estimate is {est / workflow:.1f}x the workflow")
```

## Symptom 4

You run it and see:

```text
estimate $0.050  measured $0.110
agent estimate is 45% of measured
workflow $0.030; agent estimate is 1.7x the workflow
```

The estimate is less than half of what the same run actually used, and the "1.7 times" in the record came from the estimate line. A teammate who read the usage page after a week says the agent cost several times the workflow, not 1.7 times.

## What to do for Part B

1. Write down what you think the cause is before you change code. Use the lesson's section 4 (the cost method, and the note under Sample 3 about what the token counts mean in an agent loop) and the common mistakes in section 8.
2. Fix the fault and re-run. After the fix the estimate must agree with the measured figure on this trace, and the ratio to the workflow must change accordingly.
3. Say what else about the record is wrong given what the symptom shows (look at its Status and at the sentence that calls the extra cost negligible).
4. Write three lines: what you saw, the cause, why the fix works.

---

# Part C (added 2026-11, deepening) — a hybrid whose stops are hidden

**Time:** about 15 minutes. **Cost:** none. This script is offline. The agent is a stand-in function and the dollar amounts are invented. Do lab step 20 first if you have not done it, so you know what the output should look like.

A team built the hybrid from lesson 3.8: code handles the source whose page is known, and a bounded agent handles the open-ended sources. Save this as `hybrid_broken.py`. It contains one fault.

```python
MAX_TURNS = 3
MAX_USD = 0.10

SOURCES = [
    {"name": "s1", "url_known": True,  "pages_needed": 0, "usd_per_turn": 0.00},
    {"name": "s2", "url_known": False, "pages_needed": 2, "usd_per_turn": 0.03},
    {"name": "s3", "url_known": False, "pages_needed": 9, "usd_per_turn": 0.03},
    {"name": "s4", "url_known": False, "pages_needed": 9, "usd_per_turn": 0.06},
]


def fake_agent_turn(turn, pages_needed):
    """Stand-in for one model turn. Done when enough pages have been read."""
    return turn >= pages_needed


def run_bounded_agent(source):
    spent = 0.0
    for turn in range(1, MAX_TURNS + 1):
        spent += source["usd_per_turn"]
        if spent > MAX_USD:
            return "stopped: budget", spent
        if fake_agent_turn(turn, source["pages_needed"]):
            return "ok", spent
    return "stopped: max_turns", spent


def handle(source):
    if source["url_known"]:
        return "ok (code path, no model call)", 0.0
    return run_bounded_agent(source)


results = {s["name"]: handle(s) for s in SOURCES}
for name, (status, spent) in results.items():
    print(f"{name}: {status} (${spent:.2f})")
print(f"total: ${sum(spent for _, spent in results.values()):.2f}")
stopped = [n for n, (status, _) in results.items() if status.startswith("stopped")]
print("stopped (needs a human or a retry):", stopped)
```

## Symptom 5

The team's rule is that no source may spend more than `MAX_USD` ($0.10). You run it and see:

```text
s1: ok (code path, no model call) ($0.00)
s2: ok ($0.06)
s3: stopped: max_turns ($0.09)
s4: stopped: budget ($0.12)
total: $0.27
stopped (needs a human or a retry): ['s3', 's4']
```

The statuses and the stopped list look right. But the finance owner points at the `s4` line: $0.12 was spent on a source whose cap is $0.10, and the total is $0.27 where the lab's version of this mock gave $0.21. Raising `usd_per_turn` for a source makes the overshoot bigger. The cap "worked" only in the sense that it stopped the run after the money was gone.

## What to do for Part C

1. Write down what you think the cause is before you change code. Use the lesson's section 3.7 (stopping conditions) and 3.8 (give the agentic step its own stop conditions).
2. Fix it so that no source can spend more than `MAX_USD`, the statuses stay as they are, and the output matches the lab step 20 run (s4 at `$0.06`, total `$0.21`).
3. Write three lines: what you saw, the cause, why the fix works.

Then read `solution.md`.
