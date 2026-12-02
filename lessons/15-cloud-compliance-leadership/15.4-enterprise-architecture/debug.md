# 15.4 Debug task — a decision log that looks fine and is not

**Time:** 30 to 45 minutes. **Cost:** none.

Below is part of the decision log and requirements table for a made-up company's "Contoso HR assistant" (synthetic; all numbers invented). Each file looks complete. It has headings, a status, a confidence line and a table. It contains **3 faults**. Each matches a common mistake from the lesson (section 8). A short code file in Part 2 (added 2026-11, deepening) adds a **fourth fault**.

You do not need to run anything. If you want, copy the files into `adr/` and `qr.md` and run the lab's `check_adr.py`, but a passing script does not mean the log is sound. Some faults are about meaning, not format.

**Your job:** for each symptom, find the fault, name the common mistake, say what is wrong, and write the corrected text. Write your answers in a file before you open `solution.md`.

---

## The files

### `qr.md`

```markdown
| ID   | Pillar      | Requirement (testable)                                  | Evidence                  | Drives  |
|------|-------------|---------------------------------------------------------|---------------------------|---------|
| QR-1 | Reliability | Every agent loop stops at 8 tool-call rounds.           | Project 2, incident note  | ADR-002 |
| QR-2 | Performance | The HR assistant must be fast and easy to use.          | Project 3, trace review   | ADR-004 |
| QR-3 | Security    | No tool call outside the agent's allow list.            | Project 2, security review| ADR-004 |
```

### `adr/ADR-002-iteration-cap.md`

```markdown
# ADR-002: Cap agent loops at 20 tool-call rounds

Status: Accepted
Confidence: Medium

## Context and Problem Statement
The HR assistant once retried a failing search tool many times. How should a
loop stop?

## Decision Drivers
- QR-1: every agent loop stops at a fixed number of rounds.

## Considered Options
1. No cap, rely on the model to stop
2. Hard cap on tool-call rounds
3. Token budget per run

## Decision Outcome
Chosen: option 2, with a cap of 20 rounds. The busiest passing run used
5 rounds (trace review 1). 20 leaves room for harder questions.

### Consequences
- Good: a runaway loop is bounded.
- Bad: a legitimate long task may be cut off and must be told so.

### Confirmation
Review the cap when the median rounds per run changes by more than 2.

Update 2026-11-02: changed from 8 to 20 after talking to the support team.
```

Note for readers: the review pack printed on 2026-10-15 shows this record with the decision "Cap agent loops at 8 tool-call rounds" and the same Status line.

### `adr/ADR-004-multi-agent-for-leave-requests.md`

```markdown
# ADR-004: Use a lead agent with three worker agents for leave requests

Status: Accepted
Confidence: High

## Context and Problem Statement
Employees ask the HR assistant about leave balance and leave policy. We need
a robust, scalable design that handles every kind of leave question.

## Decision Drivers
- QR-2: the assistant must be fast and easy to use.
- QR-3: no tool call outside the agent's allow list.

## Considered Options
1. Lead agent with a balance worker, a policy worker and a form worker

## Decision Outcome
Chosen: option 1. Splitting the work gives each agent one job.

### Consequences
- Good: each agent has one responsibility.
- Bad: more model calls per question.

### Confirmation
Review after the next release.
```

---

## Symptoms

**Symptom 1.** A reviewer from another team reads ADR-004 and says: "I cannot tell why you did not use one agent with a search tool. Nothing in this record would help me argue for or against your choice, and the record says Confidence is High, yet there is no measurement in it." Your team lead asks you to make the record useful to the next person who reconsiders the decision.

**Symptom 2.** An auditor compares the review pack printed on 2026-10-15 with the file in the repository today. The pack says the loop cap is 8 rounds. The file says the title and the outcome are 20 rounds, and a note at the bottom contradicts both. There is only one record, still marked Accepted. The auditor cannot tell, from the log alone, which number was in force on 2026-10-20, or why the number changed. Also, QR-1 still says 8.

**Symptom 3.** The QA lead is asked to write a test for QR-2 and cannot. She says she can write a test for QR-1 and QR-3 in an hour, but QR-2 has no number or check she could pass or fail, and the "Project 3, trace review" evidence names no figure.

---

## Part 2 — the retry wrapper (added 2026-11, deepening)

**Time:** 15 to 20 minutes. **Cost:** none. No network call; the API is a stand-in. Python 3.8 or newer.

The HR assistant's workers call the model through this wrapper. A teammate says: "It handles 429 correctly: it waits and retries." The error body below is **synthetic**, built from the field names in lesson 3.7.

### `retry_wrapper.py`

```python
import time


def fake_call(attempt):
    """Stand-in for the API after the monthly spend cap was reached (synthetic)."""
    body = {"error": {"type": "rate_limit_error",
                      "details": {"error_code": "enforced_spend_limit_reached"}}}
    return 429, body, {}


def call_with_retry(call, sleep=time.sleep, demo_limit=6):
    attempt = 0
    while True:
        attempt += 1
        status, body, headers = call(attempt)
        if status == 200:
            return body
        if status == 429:
            wait = float(headers.get("retry-after", 1))
            print(f"attempt {attempt}: 429, waiting {wait}s")
            sleep(wait)
            if attempt >= demo_limit:  # demo only: this line stops the demo, the real service has no such line
                raise RuntimeError("demo stopped: still retrying")
            continue
        raise RuntimeError(f"unexpected status {status}")


if __name__ == "__main__":
    try:
        call_with_retry(fake_call, sleep=lambda s: None)
    except RuntimeError as exc:
        print(exc)
```

Run it: `python3 retry_wrapper.py`. You will see:

```
attempt 1: 429, waiting 1.0s
attempt 2: 429, waiting 1.0s
attempt 3: 429, waiting 1.0s
attempt 4: 429, waiting 1.0s
attempt 5: 429, waiting 1.0s
attempt 6: 429, waiting 1.0s
demo stopped: still retrying
```

(The demo passes a `sleep` that does nothing, so it ends at once. The real service sleeps one second per attempt.)

**Symptom 4.** On the 29th the organisation's monthly spend cap was reached. The next morning the on-call engineer finds every worker busy and no task completing. The logs hold one 429 per second per worker, all night. None of the 429 responses has a `retry-after` header. Nobody was alerted, and the dashboard shows the workers as healthy. A cost owner asks why the system kept calling an API that was refusing every request.

---

## What to hand in

For each symptom write:

1. The fault, in one line.
2. Which common mistake from the lesson's section 8 it matches (name or number).
3. Corrected text for the file (the lines you would change or add, not the whole file).
4. For Symptom 2, the exact list of files you would create or change, and which lines in each.
5. For Symptom 4, the corrected `call_with_retry` (the whole function), and a one-line test that proves the fix: your function must stop after exactly one attempt on the stand-in above.

Invent numbers only if you label them ASSUMED.
