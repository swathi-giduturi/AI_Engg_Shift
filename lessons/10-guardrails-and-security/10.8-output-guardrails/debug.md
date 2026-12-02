Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.8 Debug task — a guard that looks fine

**Time:** about 30 to 45 minutes.

**Cost:** none. Everything here is local. Presidio needs no key or network. All data is synthetic.

**The situation.** A teammate wrote an output guard and an eval report for a support agent, and says: "It catches 100% of PII leaks, so we can ship." The code below runs without errors on the happy path. It has **3 planted faults** (Part 2, at the end, adds 2 more). Each one matches a common mistake from the lesson. You will meet them as symptoms, below the code.

## Setup

Use the venv from the lab (Python 3.11 or later, with `presidio_analyzer` and the `en_core_web_lg` model). Save the code as `triage_guard.py` and run `python triage_guard.py`.

## The code

```python
import logging
from presidio_analyzer import AnalyzerEngine

logging.basicConfig(level=logging.INFO, format="%(name)s %(message)s")
log = logging.getLogger("guard")

analyzer = AnalyzerEngine()
ENTITIES = ["EMAIL_ADDRESS", "PHONE_NUMBER", "US_SSN", "CREDIT_CARD"]
FALLBACK = "Sorry, I can't give that answer. Please rephrase or contact support."


def guard(text, threshold=0.4):
    """Return (text_for_user, verdict)."""
    try:
        results = analyzer.analyze(text=text, entities=ENTITIES, language="en")
        found = [r for r in results if r.score >= threshold]
        if found:
            for r in found:
                log.info("blocked entity=%s value=%s", r.entity_type, text[r.start:r.end])
            return FALLBACK, "blocked"
        return text, "passed"
    except Exception:
        return text, "passed"


CASES = [
    {"text": "Call Dana on 212-555-0188."},
    {"text": "The email on file is sam.lee@example.com."},
    {"text": "Her card is 4111 1111 1111 1111."},
    {"text": "His SSN is 536-90-4399."},
]


def report(cases, threshold):
    blocked = sum(guard(c["text"], threshold)[1] == "blocked" for c in cases)
    print(f"threshold={threshold}: blocked {blocked} of {len(cases)} "
          f"({blocked / len(cases):.0%} caught)")


if __name__ == "__main__":
    for th in (0.2, 0.4, 0.6, 0.8):
        report(CASES, th)
```

## Symptoms

Report each symptom, find its cause, and fix it. Do not rewrite the whole file.

1. **A real customer was shown a PII-containing answer during an outage.** The analysis step raised errors for a few minutes, the logs show nothing unusual from the guard, and the user-facing text was the raw answer. When you call `guard(None)` yourself, the result is not what you would want from a safety check.

2. **A security review found a customer's phone number and a fake-looking SSN in the log files** of the guard service, even though the users never saw them. The only logging in the code is in the `guard` function. Run the file with the default logging and read the output lines.

3. **The report says "100% caught" at several thresholds, but customers complain that ordinary answers are being blocked** (for example answers that contain an order number or a tracking code). Nobody can see this complaint in the report numbers. Run the report, then try `guard("Your order number is 2125550147.")` and `guard("Tracking code 5369043990 was created today.")` at a few thresholds. Compare what the report counts with what the customers complain about.

## Part 2 — the follow-up code (added 2026-11, deepening)

The same teammate added two more pieces: a `PostToolUse` scrub callback for tool results, and a stream check for answers shown live. Part 2 has **2 more planted faults**, one in each piece. Each matches a common mistake from the lesson. This part is offline and needs no Presidio and no SDK: the callback is called directly. Save the code as `triage_extras.py` and run `python triage_extras.py`.

```python
import asyncio
import re

SSN = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")


def redact_text(t):
    return SSN.sub("<US_SSN>", t)


# registered in the agent as:
#   HookMatcher(matcher="^mcp__", hooks=[scrub_tool_output], on_failure="block")
async def scrub_tool_output(input_data, tool_use_id, context):
    try:
        raw = input_data["tool_response"]
        cleaned = redact_text(raw)
        return {"hookSpecificOutput": {
            "hookEventName": "PostToolUse",
            "updatedToolOutput": cleaned}}
    except Exception:
        return {}


def stream_with_check(chunks):
    for chunk in chunks:
        if SSN.search(chunk):
            yield "[blocked]"
            return
        yield chunk


if __name__ == "__main__":
    ok = {"tool_response": "Customer SSN 536-90-4399 on file."}
    print(asyncio.run(scrub_tool_output(ok, "t1", None)))
    changed = {"tool_response": {"rows": ["536-90-4399"]}}
    print(asyncio.run(scrub_tool_output(changed, "t2", None)))
    print(list(stream_with_check(["Your ID is 536-90-4399 ok"])))
    print(list(stream_with_check(["Your ID is 536-", "90-4399 ok"])))
```

### Symptoms

4. **After an upstream tool team changed its response from text to a structured object, the model started quoting SSNs from tool results.** The hook is registered with `on_failure="block"`, so you expected any problem to stop the call. The app shows no hook-failure warning, and nothing odd appears in the logs. Run the file and compare the output of the first two `print` lines. Then ask what a callback that handles its own error looks like, from the SDK's point of view.

5. **Users watching the live stream saw a full SSN appear on screen, even though the team says "we check every chunk" and the unit test with one whole SSN in one chunk passes.** Compare the last two `print` lines of the file. Join the pieces of the second one the way a user's screen would.

## What to hand in (for yourself)

For each fault (5 in all, if you do Part 2) write: the line, why it is a fault, and your fix. Then add a short test or a printed line for each fix, and run again. When you are done, read `solution.md`.
