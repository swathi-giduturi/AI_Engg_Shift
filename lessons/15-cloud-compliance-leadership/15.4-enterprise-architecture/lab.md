Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.4 Lab — a mini reference architecture with decision records

**Time:** about 90 minutes for Parts A to E, plus about 90 minutes for Part F (added 2026-11, deepening). **Cost:** none. No API key, no model call, no cloud account. ([resources.md, section 2](resources.md))

**What you build.** For a made-up company, "Northwind Insurance", you write a quality-requirements table, three decision records (one of them supersedes another), and a nine-layer architecture file. You check the records with a small Python script. Everything uses **synthetic evidence** given below. In the exercise you repeat the work with evidence from your own three projects.

---

## Setup

1. You need Python 3 and a text editor. The checker uses only the standard library. No `pip install`.
2. No environment variables are needed. Do not put any key, password or real company name in these files.
3. Make the working folder:

```bash
mkdir -p ~/arch-lab/adr
cd ~/arch-lab
```

**You should see:** nothing printed. `ls` shows an `adr` folder.
**Why:** the decision log lives in its own folder, next to the other documents. Lesson 3.4 says to store the log openly with the workload's documentation.

---

## Part A — the evidence

### Step 1. Create `evidence.md`

Type this file exactly. Every row is **synthetic**: invented for this lab. In the exercise you replace it with real numbers.

```markdown
# Evidence (SYNTHETIC - invented for the lab)

System: Northwind claims FAQ agent. Eval set: 50 questions.

| ID | What was measured | Value | Where recorded |
|----|-------------------|-------|----------------|
| E1 | Eval pass count, single agent with a search tool | 46 of 50 | eval report 1 |
| E2 | Eval pass count, fixed retrieval pipeline (no agent) | 38 of 50 | eval report 1 |
| E3 | Average cost per answered question, single agent | $0.021 | cost report 1 |
| E4 | Incident: search tool returned an error, agent retried the same call | 14 times before a person stopped it | incident note 1 |
| E5 | Most tool calls in one run, across the 50 passing runs | 5 | trace review 1 |
| E6 | Planted attempts to call a tool outside the allow list | 3 of 20 got through before the allow list, 0 of 20 after | security review 1 |
| E7 | Runs with a complete trace | 50 of 50 | trace review 1 |
| E8 | p95 latency | NOT MEASURED | - |
```

**You should see:** nothing printed.
**Why:** lesson section 3.5 says every claim should point to evidence, and anything unmeasured must be labelled. Row E8 is an honest gap, not an error.

---

## Part B — quality requirements

### Step 2. Create `qr.md`

```markdown
# Quality requirements

| ID   | Pillar      | Requirement (testable)                                       | Evidence       | Drives           |
|------|-------------|--------------------------------------------------------------|----------------|------------------|
| QR-1 | Reliability | Every agent loop stops at 8 tool-call rounds and reports it. | E4, E5         | ADR-002          |
| QR-2 | Security    | No tool call outside the agent's allow list.                 | E6             | ADR-001, ADR-003 |
| QR-3 | Cost        | Average cost per answered question under $0.03.              | E3             | ADR-001          |
| QR-4 | Performance | p95 latency under 12 seconds for a claims question.          | ASSUMED (E8)   | none yet         |
```

**You should see:** nothing printed.
**Why:**
- Two terms used above: p95 latency is the time within which 95 of every 100 requests finish; an allow list is the list of tools an agent may call, and any other call is refused.
- Each requirement is a statement a test can pass or fail. A number or a "no ..." makes it testable (section 3.3).
- QR-1 uses 8 because E5 shows 5 calls in the busiest passing run. That is evidence plus a margin.
- QR-4 says ASSUMED in plain sight, and drives no decision yet. Section 5 says a requirement that drives no decision may not be architecturally significant.

### Step 3. Add QR-5 yourself

Add one row, QR-5. It must be about **answer quality**, testable on the 50-question eval set, and use E1 as evidence. Pick a threshold the evidence supports. It must drive ADR-001 and ADR-003.

Check yourself:
- Does the requirement contain a number a test can compare against?
- Is the threshold at or below what E1 already achieved (46 of 50)? A target no design has met needs the word ASSUMED.

**Hint for the pillar:** the Azure pillars are Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency. Answer quality is not named by any of them. Choose the closest pillar and be ready to say why. (A common choice is Reliability, as "the answer is right often enough".) Either choice is fine if you can defend it.

**You should see:** a fifth row. Example (yours may differ): `QR-5 | Reliability | At least 44 of the 50 eval questions pass. | E1 | ADR-001, ADR-003`.

---

## Part C — decision records

### Step 4. Create the first record

Create `adr/ADR-001-single-agent-for-claims-faq.md`:

```markdown
# ADR-001: Use one agent with a search tool for the claims FAQ, not multi-agent

Status: Accepted
Confidence: Medium

## Context and Problem Statement
The claims FAQ agent answers staff questions from policy documents.
Should one agent do the work, a fixed pipeline, or several agents?

## Decision Drivers
- QR-2: no tool call outside the allow list.
- QR-3: average cost per answered question under $0.03.
- QR-5: at least the eval threshold you wrote in Step 3.

## Considered Options
1. Fixed retrieval pipeline, then one direct model call
2. Single agent with a search tool
3. Multi-agent: a lead agent with retrieval and answer workers

## Decision Outcome
Chosen: option 2. It is the lowest level of complexity that met the quality
requirements. Option 1 passed 38 of 50 (E2). Option 2 passed 46 of 50 (E1)
at $0.021 per question (E3).

### Consequences
- Good: one allow list to maintain.
- Bad: one context window holds everything, so context size must be monitored.
- Bad: option 3 was not built or measured (assumed to cost more: multi-agent
  multiplies model calls).

### Confirmation
Re-run the 50-question eval set on each release. Reopen this decision if the
pass count drops below the QR-5 threshold or the tool count passes 8.

## Pros and Cons of the Options
### Multi-agent (option 3)
- Good: each agent has one responsibility.
- Bad: coordination overhead, latency and failure modes; user identity must be
  trimmed in every agent.
```

**You should see:** nothing printed.
**Why:** this follows the MADR headings from section 5, plus Status and Confidence lines (Microsoft's ADR guidance asks for both). The title states the decision. Three options are listed, including the rejected ones. The outcome cites evidence by ID. A Bad consequence is written down, not hidden.

### Step 5. Write ADR-002 yourself

Create `adr/ADR-002-iteration-cap.md`. Use the same headings. Requirements:
- Decision: how an agent loop stops. QR-1 drives it.
- At least **two** considered options. Suggested: (1) no cap, rely on the model to stop; (2) hard cap on tool-call rounds; (3) a token budget per run.
- Cite E4 (the incident) and E5 (the busiest passing run) in the outcome.
- At least one `- Bad:` consequence.
- Set Confidence honestly. Ask: did you measure option 3? If not, say so.

**You should see:** nothing printed yet.
**Why:** a loop with no exit is mistake 12. Anthropic's guidance and the Azure page both name a maximum number of iterations as a stopping condition.

### Step 6. Create the checker

Create `check_adr.py`:

```python
import re
import sys
from pathlib import Path

REQUIRED = [
    "## Context and Problem Statement",
    "## Considered Options",
    "## Decision Outcome",
    "### Consequences",
]
CONF_OK = {"Low", "Medium", "High"}


def section(text, heading):
    out, inside = [], False
    for line in text.splitlines():
        if line.strip() == heading:
            inside = True
            continue
        if inside and line.startswith("#"):
            break
        if inside:
            out.append(line)
    return "\n".join(out)


def check(path, qr_ids):
    text = path.read_text(encoding="utf-8")
    problems = []
    first = text.splitlines()[0] if text.strip() else ""
    if not re.match(r"# ADR-\d{3}: \S", first):
        problems.append("first line must look like '# ADR-001: decision'")
    m = re.search(r"^Status: (.+)$", text, re.M)
    status = m.group(1).strip() if m else ""
    if not (status in ("Proposed", "Accepted")
            or re.fullmatch(r"Superseded by ADR-\d{3}", status)):
        problems.append(f"bad or missing Status: {status!r}")
    m = re.search(r"^Confidence: (.+)$", text, re.M)
    if not m or m.group(1).strip() not in CONF_OK:
        problems.append("Confidence must be Low, Medium or High")
    for heading in REQUIRED:
        if heading not in text:
            problems.append(f"missing heading: {heading}")
    options = re.findall(r"^\d+\. \S", section(text, "## Considered Options"), re.M)
    if len(options) < 2:
        problems.append(f"only {len(options)} considered option(s); need at least 2")
    if not re.search(r"^- Bad:", section(text, "### Consequences"), re.M):
        problems.append("no '- Bad:' line under Consequences")
    for qid in re.findall(r"QR-\d+", section(text, "## Decision Drivers")):
        if qid not in qr_ids:
            problems.append(f"{qid} is cited but not in qr.md")
    return problems


def main():
    qr_path = Path("qr.md")
    qr_text = qr_path.read_text(encoding="utf-8") if qr_path.exists() else ""
    qr_ids = set(re.findall(r"^\| (QR-\d+)", qr_text, re.M))
    files = sorted(Path("adr").glob("ADR-*.md"))
    if not files:
        print("FAIL no ADR files found in adr/")
        return 1
    failed = 0
    for f in files:
        problems = check(f, qr_ids)
        if problems:
            failed += 1
            print(f"FAIL {f.name}")
            for p in problems:
                print(f"     - {p}")
        else:
            print(f"PASS {f.name}")
    print("All checks passed." if not failed else f"{failed} file(s) failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
```

Run it:

```bash
python3 check_adr.py
```

**You should see:**

```
PASS ADR-001-single-agent-for-claims-faq.md
PASS ADR-002-iteration-cap.md
All checks passed.
```

**If you see a FAIL:** read the line under it. It names the rule. Fix your file, not the script.
**Why:** the script turns the lesson's rules (alternatives listed, honest consequences, a confidence level, a valid status, requirement links) into checks. It cannot judge whether your reasons are good. That is your job in the rubric.

### Step 7. Break a record on purpose

Open ADR-001 and delete **two** option lines: `1. Fixed retrieval pipeline, then one direct model call` and `3. Multi-agent: a lead agent with retrieval and answer workers`. That leaves only option 2. (Deleting just one would leave two options, and the checker would still print PASS.) Save and run the checker again.

**You should see:** `FAIL ADR-001-...` with `only 1 considered option(s); need at least 2`. The status of ADR-002 stays PASS.
**Why:** this is common mistake 1, a record with no alternatives. Put both lines back and run again to see PASS.

### Step 8. New evidence arrives: write ADR-003, which supersedes ADR-001

Append two rows to `evidence.md`:

```markdown
| E9  | Tool count after adding policy, billing and claims-history tools | 14 (was 3) | tool list |
| E10 | Same 50-question eval set, single agent with 14 tools | 35 of 50 | eval report 2 |
| E11 | Same set, prototype lead agent with 3 workers | 44 of 50, $0.064 per question | eval report 2 |
```

Now do these three things, in this order:

1. Create `adr/ADR-003-lead-agent-with-workers.md`. It needs: `Status: Accepted`, a Confidence line, a line `Supersedes: ADR-001`, at least two options, Decision Drivers citing QR-2 and QR-5, evidence by ID in the outcome, and `- Bad:` consequences. One consequence must deal with **QR-3**: E11 costs $0.064, above the $0.03 target. Decide what you do about that and record it. Good options: accept a higher target and say so, or reject the multi-agent option. Whichever you choose, say why and set Confidence to match.
2. In ADR-001, change **only** the status line to `Status: Superseded by ADR-003`. Do not touch any other line.
3. If you accepted a higher cost, update QR-3 in `qr.md` (the requirements table is a working document, not a record) and make sure the ADR-003 text says that you did.

Run `python3 check_adr.py`.

**You should see:** three PASS lines and `All checks passed.`
**Why:**
- The log is append-only. ADR-001 was right for the evidence of its day. Its text stays. Only its status changes, as the lesson says in "How a decision changes later".
- This is also a pillar trade-off: accuracy (QR-5) against cost (QR-3). Section 7 says to record the trade-off in the ADR.
- E10 is the "confirmation" trigger written in ADR-001 (tool count passing 8) firing as designed.

Verify the link in both directions:

```bash
grep -n "Supersede" adr/*.md
```

**You should see:** one line in ADR-001 with `Superseded by ADR-003` and one line in ADR-003 with `Supersedes: ADR-001`. If either is missing, the link is one-way and a reader of one file cannot find the other.

---

## Part D — the layers

### Step 9. Create `architecture.md`

Create the file with exactly nine `##` headings, numbered. Under each, write one to three lines that start with `- Rule:`. Each rule must either cite an ADR (for example `(ADR-002)`) or contain the word ASSUMED. Skeleton:

```markdown
# Northwind agent reference architecture (SYNTHETIC lab example)

## 1. Entry and identity
- Rule: ...
## 2. Orchestration
## 3. Tools and MCP access
## 4. Context and memory
## 5. Guardrails and approvals
## 6. Evaluation
## 7. Observability
## 8. Cost controls
## 9. Deployment
```

Content guidance, from the lesson's step list in section 4:
- Layer 1: carry the user identity through every agent; security trimming in every agent.
- Layer 2: the lowest level of complexity that meets the requirements; maximum iterations (cite ADR-002); name the pattern you use once, e.g. "orchestrator-workers", and put other vendors' names in a separate `glossary.md`.
- Layer 3: least privilege; allow list (cite QR-2's ADR); timeouts, retries, circuit breakers.
- Layer 4: persist only the minimum; monitor context size.
- Layer 5: four guardrail points: user input, tool calls, tool responses, final output; approvals scoped to risky tools.
- Layer 6: scoring rubrics or model-as-judge, not exact match.
- Layer 7: instrument every operation and handoff; keep an audit trail.
- Layer 8: model per task complexity; monitor tokens per agent and per run (cite the cost decision).
- Layer 9: lesson 3.6 gives sourced practices (pinned versions, deploy beside the old version, staged rollout, re-point to roll back). This lab has no deployment evidence, so write `- Rule: ... (ASSUMED, no evidence in this lab)`. Step 18 then adds the release-record rule.

Check the structure:

```bash
grep -c "^## [1-9]\. " architecture.md
grep -c "^- Rule:" architecture.md
```

**You should see:** `9` from the first command. The second prints at least `9`.
**Why:** layers and rules, not a product diagram (mistake 13). A rule with no ADR and no ASSUMED label is a claim with no evidence (mistake 9).

### Step 10. Write `glossary.md`

Write a table with three columns, one row per pattern you named in `architecture.md`, giving your chosen name and the other vendors' names. Use only the lesson's section 3.2 table. For each row you take from the Google Cloud column or from the orchestrator-workers row, add the words "near neighbour".

**You should see:** a short file. Every pattern name in `architecture.md` appears in the glossary.
**Why:** mistake 11, mixed vocabularies. The lesson says to pick one name and state the others once. It also warns that the Google column and the last row are matched by name only.

---

## Part E — self-review

### Step 11. Review as an outsider

Answer these in `review-notes.md`, one line each:

1. Which of ADR-001 to ADR-003 has the lowest confidence, and what would raise it?
2. Which requirement has no measured evidence? (Expected: QR-4.) What would it cost to measure it?
3. Which rule in `architecture.md` has no ADR? Is it labelled ASSUMED?
4. Which of the lesson's section 7 antipatterns could someone read into your design? Is the extra agent in ADR-003 backed by "prompt complexity, tool overload or security requirements"? (E9 and E10 are the tool-overload evidence.)
5. Did you edit any accepted record other than its status line?

**You should see:** five honest lines. If every answer says "nothing wrong", look again.
**Why:** section 3.5 says the review is where unlabelled claims get caught.

---

## Part F — availability, tenancy, idempotency, release and threats (added 2026-11, deepening)

Part F needs Parts A to E finished (the `qr.md`, `adr/` and `architecture.md` files). It adds six small offline Python programs, three more records, a threat table and a quality scenario. **Cost: none.** No API key, no network call, no cloud account. Python 3.8 or newer, standard library only. Every API error body, tier number and date below is a **stand-in or a vendor example as of 2026-11-27** from lesson sections 3.6 to 3.17. None is a target for your system. Re-read the vendor pages before using any number. ([resources.md, facts 31 to 51, 57 to 59, 68 to 74](resources.md))

### Step 12. Burn-rate and capacity arithmetic

Create `sre_calc.py`:

```python
"""sre_calc.py - burn-rate and capacity arithmetic. Learning prototype.
Every input is ASSUMED or a vendor example (lesson 3.7)."""

SLO_BUDGET = 0.001        # a 99.9% SLO allows 0.1% of requests to fail
WINDOW_HOURS = 30 * 24    # 720 hours: assumed 30-day SLO window

# (name, burn-rate threshold, long window in minutes, short window in minutes)
ALERTS = [("page", 14.4, 60, 5), ("page", 6, 360, 30), ("ticket", 1, 4320, 360)]


def burn(error_rate):
    # round() removes float noise so that 14.399999 is not read as below 14.4
    return round(error_rate / SLO_BUDGET, 6)


def budget_used_pct(threshold, long_minutes):
    return threshold * (long_minutes / 60) / WINDOW_HOURS * 100


def evaluate(title, rates):
    """rates maps a window length in minutes to the error rate seen in it."""
    print(title)
    for name, threshold, long_m, short_m in ALERTS:
        long_burn, short_burn = burn(rates[long_m]), burn(rates[short_m])
        # multiwindow rule: BOTH windows must be at or above the threshold
        fire = long_burn >= threshold and short_burn >= threshold
        print(f"  {name:<7}{threshold:<5}{'FIRE' if fire else 'quiet'} "
              f"(long burn {long_burn}, short burn {short_burn})")


print("Budget used when an alert fires at its threshold:")
for name, threshold, long_m, short_m in ALERTS:
    pct = budget_used_pct(threshold, long_m)
    print(f"  {name:<7}{threshold:<5}long {long_m:>4}m short {short_m:>3}m -> {pct:.1f}% of the budget")

evaluate("Case A: sustained outage, 2% errors in every window",
         {5: 0.02, 30: 0.02, 60: 0.02, 360: 0.02, 4320: 0.02})
evaluate("Case B: short spike that has already recovered",
         {5: 0.0005, 30: 0.0005, 60: 0.02, 360: 0.004, 4320: 0.0012})

# Capacity sketch (lesson 3.7): numbers are ASSUMED except the Start-tier limits.
ITPM_LIMIT, OTPM_LIMIT = 2_000_000, 400_000
RPM, UNCACHED_IN, OUT_TOKENS = 300, 4000, 500
used_in = RPM * UNCACHED_IN
used_out = RPM * OUT_TOKENS
print(f"ITPM check (assumed {RPM} requests/min, {UNCACHED_IN} uncached input tokens each)")
print(f"  used {used_in} of {ITPM_LIMIT} ITPM = {used_in / ITPM_LIMIT * 100:.1f}%")
print(f"OTPM check (assumed {OUT_TOKENS} output tokens each)")
print(f"  used {used_out} of {OTPM_LIMIT} OTPM = {used_out / OTPM_LIMIT * 100:.1f}%")
hit = 0.8
total_in = ITPM_LIMIT / (1 - hit)
print(f"Cache effect: {ITPM_LIMIT} ITPM at {hit * 100:.0f}% cache hits processes about "
      f"{total_in:.0f} total input tokens/min")
```

Run it: `python3 sre_calc.py`

**You should see:**

```
Budget used when an alert fires at its threshold:
  page   14.4 long   60m short   5m -> 2.0% of the budget
  page   6    long  360m short  30m -> 5.0% of the budget
  ticket 1    long 4320m short 360m -> 10.0% of the budget
Case A: sustained outage, 2% errors in every window
  page   14.4 FIRE (long burn 20.0, short burn 20.0)
  page   6    FIRE (long burn 20.0, short burn 20.0)
  ticket 1    FIRE (long burn 20.0, short burn 20.0)
Case B: short spike that has already recovered
  page   14.4 quiet (long burn 20.0, short burn 0.5)
  page   6    quiet (long burn 4.0, short burn 0.5)
  ticket 1    FIRE (long burn 1.2, short burn 4.0)
ITPM check (assumed 300 requests/min, 4000 uncached input tokens each)
  used 1200000 of 2000000 ITPM = 60.0%
OTPM check (assumed 500 output tokens each)
  used 150000 of 400000 OTPM = 37.5%
Cache effect: 2000000 ITPM at 80% cache hits processes about 10000000 total input tokens/min
```

**Why:**
- The first three lines reproduce the SRE workbook table for a 99.9% SLO (2%, 5%, 10% of budget). Check one by hand: 14.4 x 1 hour = 14.4 hours of budget, and 14.4 / 720 = 2%. The 720 comes from the assumed 30-day window (our inference; the page gives the percentages).
- Case B is the reason for the short window. The 1-hour window still shows burn 20, but the last 5 minutes are healthy, so the 14.4 page stays quiet instead of paging a person about an incident that is already over. The ticket still fires because the slower windows remain above burn 1.
- The capacity lines are the lesson's sketch: 300 x 4,000 = 1,200,000 is 60 percent of the Start-tier ITPM. Only uncached input counts, which is why the 80 percent cache-hit line works out to about 10,000,000 total input tokens a minute (2,000,000 / 0.2).
- Try it: change `ITPM_LIMIT` to the Build-tier figure from the lesson (5,000,000) and re-run. The percentage should fall to 24.0.

### Step 13. Triage an API error before retrying

Create `errors_triage.py`. The bodies are **synthetic** and use only the field paths the lesson names (`error.type` and `error.details.error_code`); they are not captured responses.

```python
"""errors_triage.py - decide what to do with an API error. Learning prototype.
No network call is made. Bodies are SYNTHETIC stand-ins."""

STOP_ACTIONS = {"STOP", "FIX_CONFIG", "FIX_REQUEST", "NO_RETRY"}


def triage(status, body, headers):
    err = body.get("error", {})
    etype = err.get("type")
    code = err.get("details", {}).get("error_code")
    if status == 429 and code == "enforced_spend_limit_reached":
        return "STOP", "spend cap: no retry-after, retries fail until 00:00 UTC on the 1st"
    if status == 429 and code == "ramp_limit_exceeded":
        return "BACKOFF_THEN_RAMP", "wait at least retry-after, hold traffic, raise one step per minute"
    if status == 429:
        return "RETRY_AFTER", "wait " + str(headers.get("retry-after", "?")) + "s"
    if status == 404 and etype == "not_found_error":
        return "FIX_CONFIG", "model retired or wrong ID: check the release record"
    if status == 400:
        return "FIX_REQUEST", "invalid_request_error: removed parameter or self-set limit"
    if status == 500:
        if headers.get("x-should-retry") == "false":
            return "NO_RETRY", "x-should-retry is false"
        return "RETRY", "api_error: retry with backoff"
    if status == 504:
        return "USE_STREAMING", "timeout_error: stream long requests"
    if status == 529:
        return "RETRY_BACKOFF", "overloaded_error: back off, may affect all users"
    return "STOP", "unhandled status " + str(status)


def run(script):
    attempts = 0
    for status, body, headers in script:
        attempts += 1
        if status == 200:
            return f"ok after {attempts} attempt(s)"
        action, _note = triage(status, body, headers)
        if action in STOP_ACTIONS:
            return f"gave up after {attempts} attempt(s): {action}"
    return f"script ended after {attempts} attempt(s)"


RATE = (429, {"error": {"type": "rate_limit_error"}}, {"retry-after": "12"})
RAMP = (429, {"error": {"type": "rate_limit_error", "details": {"error_code": "ramp_limit_exceeded"}}},
        {"retry-after": "5"})
SPEND = (429, {"error": {"type": "rate_limit_error", "details": {"error_code": "enforced_spend_limit_reached"}}}, {})
RETIRED = (404, {"error": {"type": "not_found_error"}}, {})
BAD = (400, {"error": {"type": "invalid_request_error"}}, {})
NOTRY = (500, {"error": {"type": "api_error"}}, {"x-should-retry": "false"})
SERVER = (500, {"error": {"type": "api_error"}}, {})
BUSY = (529, {"error": {"type": "overloaded_error"}}, {})
OK = (200, {}, {})

for status, body, headers in [RATE, RAMP, SPEND, RETIRED, BAD, NOTRY, SERVER, BUSY]:
    err = body["error"]
    label = err.get("details", {}).get("error_code") or err["type"]
    action, note = triage(status, body, headers)
    print(f"{status} {label}: {action} - {note}")

print("rate-limited twice then ok:", run([RATE, RATE, OK]))
print("spend cap first:", run([SPEND, RATE, OK]))
```

Run it: `python3 errors_triage.py`

**You should see:**

```
429 rate_limit_error: RETRY_AFTER - wait 12s
429 ramp_limit_exceeded: BACKOFF_THEN_RAMP - wait at least retry-after, hold traffic, raise one step per minute
429 enforced_spend_limit_reached: STOP - spend cap: no retry-after, retries fail until 00:00 UTC on the 1st
404 not_found_error: FIX_CONFIG - model retired or wrong ID: check the release record
400 invalid_request_error: FIX_REQUEST - invalid_request_error: removed parameter or self-set limit
500 api_error: NO_RETRY - x-should-retry is false
500 api_error: RETRY - api_error: retry with backoff
529 overloaded_error: RETRY_BACKOFF - overloaded_error: back off, may affect all users
rate-limited twice then ok: ok after 3 attempt(s)
spend cap first: gave up after 1 attempt(s): STOP
```

**Why:** three different 429s need three different reactions. The spend-cap 429 has no `retry-after` header, and SDK retries fail until access resumes (the 1st at 00:00 UTC, or sooner after a tier increase requested by a person), so a generic "retry on 429" loop would spin for days or weeks (common mistake 15). Stop retrying and alert. The 404 line is the retired-model case (mistake 14). Note what the script does not do: it does not sleep, because the point is the decision. The real SDK already retries a failed request up to two times by default, so your own loop should add decisions, not a second blind retry layer.

### Step 14. A cutoff that closes again

Create `cutoff.py`. It uses a fake clock so the output is repeatable.

```python
"""cutoff.py - per-tool cutoff with a recovery probe. Learning prototype.
Thresholds are vendor EXAMPLES (AGENTOPS04-BP03), not targets."""


class Cutoff:
    def __init__(self, max_consecutive, recovery_s, clock):
        self.max_consecutive = max_consecutive
        self.recovery_s = recovery_s
        self.clock = clock
        self.state = "normal"
        self.fails = 0
        self.opened_at = None

    def allow(self):
        if self.state == "blocked":
            if self.clock() - self.opened_at >= self.recovery_s:
                self.state = "probing"
                return True          # exactly one probe call is let through
            return False
        if self.state == "probing":
            return False             # a probe is already in flight
        return True

    def record(self, ok):
        if self.state == "probing":
            if ok:
                self.state, self.fails = "normal", 0
            else:
                self.state, self.opened_at = "blocked", self.clock()
            return
        if ok:
            self.fails = 0
            return
        self.fails += 1
        if self.fails >= self.max_consecutive:
            self.state, self.opened_at = "blocked", self.clock()


now = [0]
cut = Cutoff(max_consecutive=5, recovery_s=30, clock=lambda: now[0])

for _ in range(5):
    cut.record(ok=False)             # five consecutive timeouts
print("after 5 timeouts: state=" + cut.state)
for t in (0, 29):
    now[0] = t
    print(f"t={t} allow={cut.allow()}")
now[0] = 30
print(f"t=30 allow={cut.allow()} state={cut.state}")
cut.record(ok=False)
print("probe fails -> state=" + cut.state)
now[0] = 59
print(f"t=59 allow={cut.allow()}")
now[0] = 60
print(f"t=60 allow={cut.allow()} state={cut.state}")
cut.record(ok=True)
print("probe succeeds -> state=" + cut.state)
now[0] = 61
print(f"t=61 allow={cut.allow()}")
```

Run it: `python3 cutoff.py`

**You should see:**

```
after 5 timeouts: state=blocked
t=0 allow=False
t=29 allow=False
t=30 allow=True state=probing
probe fails -> state=blocked
t=59 allow=False
t=60 allow=True state=probing
probe succeeds -> state=normal
t=61 allow=True
```

**Why:** this is the state machine from lesson 3.7: normal, blocked, then a probe after the recovery interval. The failed probe restarts the wait from t=30, so the next probe is at t=60, not t=31. Now delete the `if self.clock() - self.opened_at >= ...` branch so `allow()` returns `False` forever once blocked, and re-run. The tool never comes back. That is the named anti-pattern (mistake 17): "open on failure but never close after recovery because no probe re-enables access". Put it back. The policy is per tool, not global: one `Cutoff` object per tool.

### Step 15. Async request-reply, idempotency key and back-pressure

Create `async_api.py`:

```python
"""async_api.py - 202 + Location + Retry-After, duplicate keys, shedding. Learning prototype.
HTTP shapes follow the Azure async request-reply pattern (lesson 3.14). In-memory only."""


class Api:
    def __init__(self, max_queue):
        self.max_queue = max_queue
        self.keys = {}       # idempotency key -> job id
        self.status = {}     # job id -> Pending / Running / Succeeded
        self.queue = []
        self.next_id = 1

    def submit(self, key):
        if key in self.keys:  # duplicate: return the existing status resource
            return "202", f"/status/{self.keys[key]}", "duplicate key: existing status resource"
        if len(self.queue) >= self.max_queue:
            # The sources say "shed work at the producer"; the HTTP code is your design choice.
            return "SHED", "", f"queue full ({self.max_queue}), shed at producer"
        jid = self.next_id
        self.next_id += 1
        self.keys[key] = jid
        self.status[jid] = "Pending"
        self.queue.append(jid)
        return "202", f"/status/{jid}", ""

    def worker_step(self):
        if self.queue:
            self.status[self.queue.pop(0)] = "Running"

    def finish(self, jid):
        self.status[jid] = "Succeeded"

    def poll(self, jid):
        if self.status[jid] == "Succeeded":
            return 303, f"/result/{jid}"
        return 200, self.status[jid]


def show(api, key):
    code, loc, note = api.submit(key)
    if code == "202":
        line = f"submit {key} -> 202 {loc} retry-after 5"
        if note:
            line += f" ({note})"
    else:
        line = f"submit {key} -> {code}: {note}"
    print(line)


api = Api(max_queue=3)
for k in ("k1", "k2", "k1", "k3", "k4"):
    show(api, k)
print("poll /status/1 ->", *api.poll(1))
api.worker_step()
print("poll /status/1 ->", *api.poll(1))
api.finish(1)
print("poll /status/1 ->", *api.poll(1))
show(api, "k4")
```

Run it: `python3 async_api.py`

**You should see:**

```
submit k1 -> 202 /status/1 retry-after 5
submit k2 -> 202 /status/2 retry-after 5
submit k1 -> 202 /status/1 retry-after 5 (duplicate key: existing status resource)
submit k3 -> 202 /status/3 retry-after 5
submit k4 -> SHED: queue full (3), shed at producer
poll /status/1 -> 200 Pending
poll /status/1 -> 200 Running
poll /status/1 -> 303 /result/1
submit k4 -> 202 /status/4 retry-after 5
```

**Why:**
- The repeated `k1` creates no second work item. That is the sourced rule: a duplicate key returns the existing status resource. Without it, a client that timed out and retried would run the task twice.
- `k4` is refused because the queue is full. Letting it pile up would only make latency grow. After a worker takes a job, there is room again, and `k4` is accepted. The lesson's caution: autoscaling workers without bounding their aggregate downstream rate only moves the overload.
- Polling shows `200` with a status while the job is unfinished, then `303` to the result, as in the pattern. What the demo leaves out: a retention policy for status resources, cancel via DELETE, and a dead-letter queue for poison messages.

### Step 16. Tenant id from code, never from the model

Create `tenant.py`:

```python
"""tenant.py - the tenant id comes from the validated identity. Learning prototype.
TOKENS stands in for a validated JWT; a real system verifies a signature (not shown)."""

TOKENS = {"tok-a": {"sub": "u1", "tenant": "acme"}, "tok-b": {"sub": "u2", "tenant": "globex"}}
DOCS = {("acme", "d1"): "acme payroll", ("globex", "d1"): "globex roadmap"}
TOOL_SCHEMA = {"name": "read_doc",
               "input_schema": {"type": "object",
                                "properties": {"doc_id": {"type": "string"}},
                                "required": ["doc_id"]}}


def authenticate(token):
    return TOKENS[token]


def read_doc(ctx, doc_id):
    return DOCS.get((ctx["tenant"], doc_id), "not found")


def run_tool(ctx, tool_input):
    allowed = set(TOOL_SCHEMA["input_schema"]["properties"])
    for name in tool_input:
        if name not in allowed:
            raise ValueError(f"unexpected argument '{name}'")
    return read_doc(ctx, tool_input["doc_id"])


NAIVE_CACHE, SAFE_CACHE = {}, {}


def answer_naive(ctx, query):
    if query not in NAIVE_CACHE:                  # key has no tenant: the common mistake
        NAIVE_CACHE[query] = read_doc(ctx, "d1")
    return NAIVE_CACHE[query]


def answer_safe(ctx, query):
    key = (ctx["tenant"], query)                  # tenant is part of the key
    if key not in SAFE_CACHE:
        SAFE_CACHE[key] = read_doc(ctx, "d1")
    return SAFE_CACHE[key]


acme, globex = authenticate("tok-a"), authenticate("tok-b")
print("globex reads d1 ->", run_tool(globex, {"doc_id": "d1"}))
try:
    run_tool(globex, {"doc_id": "d1", "tenant_id": "acme"})
except ValueError as exc:
    print("model-supplied tenant_id rejected:", exc)
assert "tenant_id" not in TOOL_SCHEMA["input_schema"]["properties"]
print("schema test passed: no tool accepts tenant_id")
answer_naive(acme, "what is in d1?")
print("naive cache, acme asks then globex asks: globex sees", repr(answer_naive(globex, "what is in d1?")))
answer_safe(acme, "what is in d1?")
print("partitioned cache, same sequence: globex sees", repr(answer_safe(globex, "what is in d1?")))
```

Run it: `python3 tenant.py`

**You should see:**

```
globex reads d1 -> globex roadmap
model-supplied tenant_id rejected: unexpected argument 'tenant_id'
schema test passed: no tool accepts tenant_id
naive cache, acme asks then globex asks: globex sees 'acme payroll'
partitioned cache, same sequence: globex sees 'globex roadmap'
```

**Why:** the Azure multitenant guide says to use deterministic code for tenant identifiers, to take the id from a validated claim and never from the client or the model, and to partition any semantic cache by tenant ("a common mistake"). Line 4 is a cross-tenant leak that no model refusal produced: the cache served it. Every check here is plain code, so none can pass "only because the model refused". That is the rule for your own isolation tests: a refusal-only pass counts as a failure. This demo shows the shared-deployment level of isolation only; it does not replace network or subscription isolation.

### Step 17. A release record and a model retirement date

Create `release_check.py`. The retirement dates are the examples in lesson 3.6, **as of 2026-11-27**. They will go stale, so the script fixes `TODAY` to keep the output repeatable.

```python
"""release_check.py - one release record, retirement dates, canary split. Learning prototype."""
import hashlib
import json
from datetime import date

TODAY = date(2026, 11, 27)   # fixed for repeatable output; use date.today() in real use
RETIRES = {"claude-sonnet-4-5-20250929": date(2026, 11, 30),
           "claude-opus-4-5-20251101": date(2027, 1, 22),
           "claude-sonnet-5-5": None}      # None: no retirement date listed on the page that day
REPLACEMENT = {"claude-sonnet-4-5-20250929": "claude-sonnet-5-5",
               "claude-opus-4-5-20251101": "claude-opus-5-5"}
FAIL_DAYS, WARN_DAYS = 7, 60               # our own thresholds, ASSUMED


def release_id(record):
    blob = json.dumps(record, sort_keys=True).encode("utf-8")
    return hashlib.sha256(blob).hexdigest()[:12]


def check_model(model, today=TODAY):
    if model not in RETIRES:
        return f"{model}: FAIL not in the release table; add its dates"
    retires = RETIRES[model]
    if retires is None:
        return f"{model}: OK no retirement date listed on {today.isoformat()}"
    left = (retires - today).days
    if left < 0:
        return f"{model}: FAIL retired on {retires}; requests return 404 not_found_error"
    level = "FAIL" if left <= FAIL_DAYS else "WARN" if left <= WARN_DAYS else "OK"
    return f"{model}: {level} retires {retires}, {left} day(s) left; migrate to {REPLACEMENT[model]}"


def split_check(split):
    total = sum(split.values())
    label = ",".join(f"{rev}={pct}" for rev, pct in split.items())
    return f"split {label} total {total}: " + ("ok" if total == 100 else "bad (must total 100)")


record = {"model": "claude-sonnet-5-5", "prompt": "prompts/claims_v7.txt",
          "tools": "schemas v3", "config": {"max_rounds": 8}}
a = release_id(record)
b = release_id({**record, "prompt": "prompts/claims_v8.txt"})
print("release id has", len(a), "hex characters; changing one part changes it:", a != b)
for m in ("claude-sonnet-4-5-20250929", "claude-opus-4-5-20251101", "claude-sonnet-5-5"):
    print(check_model(m))
print(split_check({"rev-1": 95, "rev-2": 5}))
print(split_check({"rev-1": 90, "rev-2": 5}))
```

Run it: `python3 release_check.py`

**You should see:**

```
release id has 12 hex characters; changing one part changes it: True
claude-sonnet-4-5-20250929: FAIL retires 2026-11-30, 3 day(s) left; migrate to claude-sonnet-5-5
claude-opus-4-5-20251101: WARN retires 2027-01-22, 56 day(s) left; migrate to claude-opus-5-5
claude-sonnet-5-5: OK no retirement date listed on 2026-11-27
split rev-1=95,rev-2=5 total 100: ok
split rev-1=90,rev-2=5 total 95: bad (must total 100)
```

**Why:**
- The release record holds the four things that change behaviour: model, prompt, tool schemas, configuration. The single id means "what is running" has one answer. (The record as one unit is our suggestion; the pieces are sourced.) The demo hashes a file name; a real system hashes the file content.
- The model dates come from the Claude deprecations page. A pinned model with a date three days away is a failing check (mistake 14). Anthropic gives at least 60 days' notice for publicly released models, which is why 60 is used as the WARN line here, but the 7 and 60 are our own thresholds.
- The split check mirrors the Cloud Run rule that split percentages must total 100. The real commands are in lesson Sample 4. Remember that rollback `--to-revisions REVISION=100` "takes effect immediately" with no health re-check, so check the target before you re-point.
- Edit `TODAY` to `date(2026, 12, 1)` and re-run: the first model now shows `retired on 2026-11-30`.

### Step 18. Three more requirements and three more records

Append three rows to `qr.md` (they use `ASSUMED` because the Part F programs are demos, not measurements):

```markdown
| QR-6 | Security    | No tool accepts a tenant id argument.                                                      | ASSUMED (tenant.py demo)     | ADR-004 |
| QR-7 | Reliability | When a tool's error rate exceeds 5% over a 1-minute window, its cutoff opens within 3 seconds and a probe runs every 30 seconds. | ASSUMED (vendor example values) | ADR-006 |
| QR-8 | Reliability | A repeated request with the same idempotency key creates 0 new work items.                 | ASSUMED (async_api.py demo)  | ADR-005 |
```

Create `adr/ADR-004-shared-deployment-tenant-id-in-code.md` exactly:

```markdown
# ADR-004: Share one deployment across business units and set the tenant id in code

Status: Accepted
Confidence: Low

Y-statement: In the context of a claims FAQ agent used by several business units, facing a need to keep each unit's documents apart, we decided for a shared deployment where deterministic code sets the tenant id from the validated identity to achieve low running cost, accepting that the application layer must enforce all isolation.

## Context and Problem Statement
Three business units will use the agent. Documents must not cross units.
How strongly do we isolate them?

## Decision Drivers
- QR-6: no tool accepts a tenant id argument.
- QR-3: average cost per answered question stays under the QR-3 target.

## Considered Options
1. Dedicated resource per tenant, in separate subscriptions
2. Shared resource, dedicated project and deployment per tenant
3. Shared resource and shared deployment, isolation enforced by the application

## Decision Outcome
Chosen: option 3 for now (ASSUMED: three units, low document sensitivity, not
yet reviewed against the 15.3 data-handling review). Confidence is Low for
that reason. Option 1 is the strongest isolation and was not costed.

### Consequences
- Bad: this is the weakest isolation level; the application must enforce everything.
- Bad: a shared cache or shared conversation state would leak across units unless partitioned by tenant.
- Good: lowest running cost and one deployment to operate.

### Confirmation
Run the tenant test on each release. Reopen if the 15.3 review requires
stronger separation or a unit with higher sensitivity joins.
```

Now write **ADR-005** and **ADR-006** yourself, same headings, each with at least two options and one `- Bad:` line:

**File names (the threat checker in Step 19 needs them).** Save the records as `adr/ADR-005-idempotent-tool-retries.md` and `adr/ADR-006-per-tool-cutoff.md`. The rule is `ADR-nnn-<name>.md`: the file name must start with `ADR-006-`, not `ADR-006.md`, or `threat_check.py` prints a BROKEN line.

- **ADR-005** (drives QR-8): how tool retries and replays avoid doing the work twice. Suggested options: (1) retry with no key; (2) idempotency key derived from task id and step number, handlers return the first result for a duplicate key; (3) a managed durable-execution service. Cite the Step 15 demo as ASSUMED evidence. Write down what you give up (a key store to run and expire). Note that at-least-once plus idempotent handlers is the verified approach; "exactly-once" is not.
- **ADR-006** (drives QR-7): how a failing tool is cut off. Suggested options: (1) no cutoff, rely on retries; (2) global retry limit; (3) per-tool cutoff with a recovery probe (Step 14). Say that the thresholds are vendor examples, not measured for your tools.

Run `python3 check_adr.py`.

**You should see:** `PASS` for ADR-001 to ADR-006 (six lines) and `All checks passed.` If ADR-004 fails with `QR-6 is cited but not in qr.md`, the new rows were not saved with the `| QR-n` start at the beginning of the line.
**Why:** the Y-statement is the one-line summary at the top (lesson 3.17); the longer record under it stays. The three records are items 4 and 5 of the standard set in lesson 3.15, and the reliability decision behind QR-7. The tenancy record is honest about being Low confidence, as the lesson's preview and beta advice asks of decisions with thin evidence.

Now append these rules to `architecture.md`, under the right layers (add the lines, do not delete the old ones):

```markdown
- Rule: the tenant id is set by code from the validated identity and never read from model output. (ADR-004)      <- layer 1
- Rule: each tool has its own timeout, retry policy and cutoff with a recovery probe. (ADR-006)                  <- layer 3
- Rule: tool handlers are idempotent; a retry reuses the same key. (ADR-005)                                      <- layer 3
- Rule: one release record holds model ID, prompt, tool schemas and config, with each model's retirement date. (ASSUMED, no evidence in this lab)  <- layer 9
```

(Do not type the `<- layer` notes; they only say where each line goes.) Re-run the two `grep -c` commands from Step 9.

**You should see:** the first still prints `9`; the second prints at least `13`.

### Step 19. A threat table with honest open risks

Create `threats.md`. Layer numbers are the nine layers of this lab.

```markdown
# Threat table (OWASP Top 10 for Agentic Applications, names only)

| ID    | Risk                                  | Layer | Mitigation |
|-------|---------------------------------------|-------|------------|
| ASI01 | Agent Goal Hijack                     | 5     | OPEN       |
| ASI02 | Tool Misuse                           | 3     | ADR-003    |
| ASI03 | Identity and Privilege Abuse          | 1     | ADR-004    |
| ASI04 | Agentic Supply Chain Vulnerabilities  | none  | OPEN       |
| ASI05 | Unexpected Code Execution             | none  | OPEN       |
| ASI06 | Memory and Context Poisoning          | 4     | OPEN       |
| ASI07 | Insecure Inter-Agent Communication    | 2     | OPEN       |
| ASI08 | Cascading Failures                    | 3     | ADR-006    |
| ASI09 | Human-Agent Trust Exploitation        | none  | OPEN       |
| ASI10 | Rogue Agents                          | 7     | OPEN       |
```

Create `threat_check.py`:

```python
"""threat_check.py - list mitigated and open threat rows. Learning prototype."""
from pathlib import Path

mitigated, open_risks = 0, 0
adr_files = [p.name for p in Path("adr").glob("ADR-*.md")]
for line in Path("threats.md").read_text(encoding="utf-8").splitlines():
    if not line.startswith("| ASI"):
        continue
    asi, risk, layer, adr = [c.strip() for c in line.strip().strip("|").split("|")]
    if adr == "OPEN":
        open_risks += 1
        print(f"RISK {asi} {risk}: no ADR (list in arc42 section 11)")
    elif any(name.startswith(adr + "-") for name in adr_files):
        mitigated += 1
        print(f"{asi} {risk}: layer {layer}, {adr} ok")
    else:
        print(f"BROKEN {asi} {risk}: {adr} has no file in adr/")
print(f"{mitigated} mitigated, {open_risks} open risks")
```

Run it: `python3 threat_check.py`

**You should see:**

```
RISK ASI01 Agent Goal Hijack: no ADR (list in arc42 section 11)
ASI02 Tool Misuse: layer 3, ADR-003 ok
ASI03 Identity and Privilege Abuse: layer 1, ADR-004 ok
RISK ASI04 Agentic Supply Chain Vulnerabilities: no ADR (list in arc42 section 11)
RISK ASI05 Unexpected Code Execution: no ADR (list in arc42 section 11)
RISK ASI06 Memory and Context Poisoning: no ADR (list in arc42 section 11)
RISK ASI07 Insecure Inter-Agent Communication: no ADR (list in arc42 section 11)
ASI08 Cascading Failures: layer 3, ADR-006 ok
RISK ASI09 Human-Agent Trust Exploitation: no ADR (list in arc42 section 11)
RISK ASI10 Rogue Agents: no ADR (list in arc42 section 11)
3 mitigated, 7 open risks
```

**Why:** the lesson's method is one row per ASI id, each pointing to the layer and the ADR that mitigates it, with unmitigated rows left visible as risks. Seven open rows is the honest state of this small lab. ASI07 stays OPEN on purpose: ADR-003 is the record that introduces the lead agent and its workers, so it creates the agent-to-agent channel. It does not secure that channel. A row may point at a record only if that record really addresses the risk. ASI02 points to ADR-003 only because ADR-003 cites QR-2 (the allow list) as a driver; if your ADR-003 does not deal with the allow list for the workers, set ASI02 to OPEN as well and expect `2 mitigated, 8 open risks`. The OWASP page gives names and example incidents, not formal definitions, so the table holds names only. Change `ADR-006` to `ADR-099` in one row and re-run: the line starts with `BROKEN`. A mitigation that points at a missing record is worse than an open row.

### Step 20. One quality scenario in six elements

Create `scenario.md` for QR-7, using lesson Sample 5 as the shape and your own placeholder values filled in (use 5%, 1 minute, 3 seconds and 30 seconds from QR-7; mark the load as assumed):

```markdown
# QS-1 (drives QR-7)
Source:      <who or what triggers it>
Stimulus:    <the event>
Artifact:    <the part of the system affected>
Environment: <the conditions>
Response:    <what the system does>
Measure:     <the objective pass or fail check, with a number and a unit>
```

Check it:

```bash
grep -c -E "^(Source|Stimulus|Artifact|Environment|Response|Measure):" scenario.md
```

**You should see:** `6`.
**Why:** the six elements are the SEI template as summarised on quality.arc42.org. The Measure line is the pass or fail line: if you cannot put a number and unit there, it is not yet a requirement. Check your Response also names the manual escalation, the last step of the fallback chain, and that it matches Step 14's probe. The lesson does not teach ATAM steps; "ATAM style" here means only this template.

### Step 21. Extra review questions

Append to `review-notes.md`, one line each:

6. Which threat rows are open, and which layer would you extend first? Which of the seven open rows would an auditor ask about first?
7. Which numbers in Steps 12 to 17 are vendor examples and not targets for your system? (Expected: the burn rates, the 5% and 3-second and 30-second cutoff values, the tier limits, the 7 and 60 day thresholds.)
8. ADR-004 is Low confidence. What single piece of evidence would move it to Medium?

---

## Clean-up and what you have

Nothing runs in the background. You may keep or delete `~/arch-lab`. You now have: an evidence file, a requirements table, three linked records (one superseded), a nine-layer file and a glossary. The exercise asks you to do the same from your own projects and to write a stricter checker yourself.

Part F (added 2026-11, deepening) adds these files: `sre_calc.py`, `errors_triage.py`, `cutoff.py`, `async_api.py`, `tenant.py`, `release_check.py`, `ADR-004` to `ADR-006`, `threats.md`, `threat_check.py` and `scenario.md`. They are demos, not measurements, so the QRs they support stay ASSUMED.
