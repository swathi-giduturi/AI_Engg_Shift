Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.4 Solutions

Part A is the exercise (document and linter). Part B is the debug task. Your document will differ from mine, because your evidence is your own. Compare **decisions and reasons**, not wording. All numbers in the examples below are **ASSUMED** or synthetic, because the content team has no real project data.

---

# Part A — exercise

## A1. The document: worked examples

### Two evidence rows (shape to copy)

```markdown
| ID | What was measured | Value | Project | Where recorded |
|----|-------------------|-------|---------|----------------|
| E3 | Eval pass count, single agent with search tool vs fixed pipeline | 46/50 vs 38/50 (ASSUMED example) | Project 3 | eval report, DECISIONS.md entry |
| E6 | Most tool calls in one passing run | 5 (ASSUMED example) | Project 2 | trace review |
```

**Reasoning.** Every row says where a reader can check it. A row with no location is a claim, not evidence (mistake 9). The word ASSUMED stays on any number you did not measure.

### A "do not use multi-agent" record (Project 3 style)

```markdown
# ADR-002: Use one agent with a search tool for the knowledge agent, not multi-agent

Status: Accepted
Confidence: Medium

## Context and Problem Statement
The knowledge agent answers staff questions from documents; each user may see
only some documents. One agent, a fixed pipeline, or several agents?

## Decision Drivers
- QR-2: no answer cites a document the asking user may not see.
- QR-4: cost per answered question under the 12.3 target.

## Considered Options
1. Fixed retrieval pipeline and one direct model call
2. Single agent with a search tool
3. Lead agent with retrieval and answer workers

## Decision Outcome
Chosen: option 2. It is the lowest level of complexity that met the pass
criteria: 46/50 against 38/50 for option 1 (E3, ASSUMED example). Option 3
was not built (assumed).

### Consequences
- Good: permission filtering is in one place.
- Bad: one context window carries everything; monitor its size.
- Bad: no specialised workers; reopen if tool count passes 8 or the pass count
  falls below 44/50.

### Confirmation
Re-run the eval set on every release.

## More Information
Data handling: see the 15.3 review.
```

**Reasoning, decision by decision**

- *Title states the decision and the rejected path.* A reader of the log learns the answer without opening the file.
- *Three options, two rejected.* The record exists to preserve the rejected alternatives. The pipeline is the lowest level and was tried first; the multi-agent option is the next level up.
- *Evidence by ID, "assumed" on the unbuilt option.* Honest about what is not known. This is why Confidence is Medium and not High (mistake 5).
- *Bad consequences have teeth.* They give a concrete trigger to reopen, which is the "Confirmation" idea and Google Cloud's trigger (performance falls as tools grow).
- *Data handling is linked, not repeated.* The lesson says to point to the 15.3 review.

### A Low-confidence record and a superseding pair

Write the low-confidence record about something you did not measure, for example a latency target or a framework choice. The text must say why it is Low ("p95 was never measured, QR-5 is ASSUMED"). That is useful to whoever reopens it.

For the supersede pair, say a later project added many tools:

```markdown
# ADR-006: Move to a lead agent with workers once the tool count passes 8

Status: Accepted
Confidence: Low
Supersedes: ADR-002
...
```

and ADR-002 changes only its status line:

```markdown
Status: Superseded by ADR-006
```

**Reasoning.** The old record was right for the old evidence and stays readable. Both directions are linked, so a reader of either finds the other. The new record must say what the move costs (more model calls, coordination overhead, identity trimmed in every agent) and what happens to the cost requirement. Confidence is Low if the evidence is a prototype only.

### qr.md: what a good table looks like

```markdown
| QR-1 | Reliability | Every agent loop stops at 8 tool-call rounds and reports it. | Project 2, trace review | ADR-001 |
| QR-2 | Security    | No answer cites a document the asking user may not see.      | Project 3, eval report | ADR-002, ADR-008 |
| QR-3 | Security    | No tool call outside the agent's allow list.                 | Project 2, security review | ADR-004 |
| QR-4 | Cost        | Average cost per answered question under $0.03 (ASSUMED value). | ASSUMED | ADR-002, ADR-008 |
```

**One numbering.** The ADR-002 and ADR-008 samples in this part use these same numbers: QR-2 is the permission-filtered answers requirement and QR-4 is cost. If you copy the samples together, the links in C3 and C4 agree. The iteration cap is QR-1 and drives ADR-001.

**Reasoning.** Each is a pass or fail statement. Each drives a record. A requirement with `Drives: none yet` is allowed, but it is a question for the review, not a decision.

### architecture.md: two layers as a sample

```markdown
## 2. Orchestration
- Rule: Use the lowest level of complexity that meets the requirements:
  direct call, then single agent with tools, then multi-agent. (ADR-002)
- Rule: Every loop has a maximum number of rounds and an explicit exit
  condition. (ADR-001)
- Rule: Pattern names are in glossary.md. Handoff and group-chat designs need
  an ADR that names the loop risk and the stop rule. (ASSUMED: no project used them)

## 9. Deployment
- Rule: <what your module 13 work did>. Evidence: Lab 13 / Project n. If none: ASSUMED.
```

**Reasoning.** Layers and rules, not a product diagram (mistake 13). The risk of each pattern is named next to it. Layer 9 cites your own module 13 evidence (or ASSUMED) because a rule needs project evidence. Lesson 3.6 supplies the sourced practices the rule should follow (pinned versions, staged rollout, rollback by re-pointing). See the `release.md` example in Part 3 (A3.1).

---

## A2. `reflint.py`: reference implementation (learning prototype)

Compare structure, not exact code. Yours may split functions differently.

```python
"""reflint.py - check a reference architecture folder. Learning prototype.

Usage: python reflint.py DIR [--lock]
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

REQUIRED = [
    "## Context and Problem Statement",
    # House rule: MADR makes Decision Drivers optional. We require it because
    # it carries the QR links that tie a decision to a requirement.
    "## Decision Drivers",
    "## Considered Options",
    "## Decision Outcome",
    "### Consequences",
]
CONF_OK = {"Low", "Medium", "High"}
VAGUE = ("fast", "secure", "scalable", "reliable", "affordable")
SECRET = re.compile(r"(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{16,}|api[_-]?key\s*[:=]\s*\S{12,}", re.I)
ADR_ID = re.compile(r"ADR-\d{3}")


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


def status_of(text):
    m = re.search(r"^Status: (.+)$", text, re.M)
    return m.group(1).strip() if m else ""


def load_adrs(root, out):
    adrs = {}
    for path in sorted((root / "adr").glob("ADR-*.md")):
        m = ADR_ID.match(path.name)
        if not m:
            out.append(("FAIL", "C1", path.name, "file name must start with ADR-nnn"))
            continue
        try:
            adrs[m.group(0)] = (path, path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError):
            out.append(("FAIL", "C1", path.name, "file cannot be read as UTF-8 text"))
    return adrs


def load_qrs(root, out):
    path = root / "qr.md"
    qrs = {}
    if not path.exists():
        return qrs
    try:
        qr_text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        out.append(("FAIL", "C4", "qr.md", "file cannot be read as UTF-8 text"))
        return qrs
    for line in qr_text.splitlines():
        if line.startswith("| QR-"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            qrs[cells[0]] = cells
    return qrs


def check_adr(adr_id, path, text, qr_ids, out):
    name = path.name
    first = text.splitlines()[0] if text.strip() else ""
    if not first.startswith(f"# {adr_id}: "):
        out.append(("FAIL", "C1", name, "first line must be '# " + adr_id + ": ...'"))
    status = status_of(text)
    if not (status in ("Proposed", "Accepted")
            or re.fullmatch(r"Superseded by ADR-\d{3}", status)):
        out.append(("FAIL", "C1", name, f"bad or missing Status: {status!r}"))
    m = re.search(r"^Confidence: (.+)$", text, re.M)
    if not m or m.group(1).strip() not in CONF_OK:
        out.append(("FAIL", "C1", name, "Confidence must be Low, Medium or High"))
    for heading in REQUIRED:
        if heading not in text:
            out.append(("FAIL", "C1", name, f"missing heading {heading}"))
    options = re.findall(r"^\d+\. \S", section(text, "## Considered Options"), re.M)
    if len(options) < 2:
        out.append(("FAIL", "C2", name, f"{len(options)} option(s); need at least 2"))
    if not re.search(r"^- Bad:", section(text, "### Consequences"), re.M):
        out.append(("FAIL", "C2", name, "no '- Bad:' consequence"))
    cited = re.findall(r"QR-\d+", section(text, "## Decision Drivers"))
    if not cited:
        out.append(("FAIL", "C3", name, "Decision Drivers cites no QR-n"))
    for qid in cited:
        if qid not in qr_ids:
            out.append(("FAIL", "C3", name, f"{qid} is not in qr.md"))


def check_qrs(qrs, adr_ids, out):
    for qid, cells in qrs.items():
        if len(cells) != 5:
            out.append(("FAIL", "C4", qid, "row must have 5 cells"))
            continue
        _, _pillar, req, evidence, drives = cells
        has_digit = bool(re.search(r"\d", req))
        starts_ok = bool(re.match(r"(No|Every|Never)\b", req))
        vague = [w for w in VAGUE if w in req.lower()]
        # Heuristic only: a number or a 'no/every/never' form is not proof
        # that a test exists. It stops the most obvious vague wording.
        if not (has_digit or starts_ok) or (vague and not has_digit):
            out.append(("FAIL", "C4", qid, "requirement is not testable"))
        if not re.search(r"Project [123]|ASSUMED", evidence):
            out.append(("FAIL", "C4", qid, "evidence names no project and is not ASSUMED"))
        if drives.strip().lower() != "none yet":
            ids = ADR_ID.findall(drives)
            if not ids or any(i not in adr_ids for i in ids):
                out.append(("FAIL", "C4", qid, "Drives is empty or names a missing ADR"))


def check_supersession(adrs, out):
    for adr_id, (path, text) in adrs.items():
        m = re.fullmatch(r"Superseded by (ADR-\d{3})", status_of(text))
        if m:
            new = m.group(1)
            if new not in adrs:
                out.append(("FAIL", "C5", path.name, f"{new} does not exist"))
            elif not re.search(rf"^Supersedes: .*{adr_id}", adrs[new][1], re.M):
                out.append(("FAIL", "C5", path.name, f"{new} lacks 'Supersedes: {adr_id}'"))
        for line in re.findall(r"^Supersedes: (.+)$", text, re.M):
            for old in ADR_ID.findall(line):
                if old not in adrs:
                    out.append(("FAIL", "C5", path.name, f"{old} does not exist"))
                elif status_of(adrs[old][1]) != f"Superseded by {adr_id}":
                    out.append(("FAIL", "C5", path.name,
                                f"{old} does not say 'Superseded by {adr_id}'"))


def body_hash(text):
    # The Status line is excluded: it is the only line allowed to change.
    stripped = re.sub(r"^Status: .*\n?", "", text, count=1, flags=re.M)
    return hashlib.sha256(stripped.encode("utf-8")).hexdigest()


def check_lock(root, adrs, out, write):
    lock_path = root / "adr.lock"
    lock = {}
    if lock_path.exists():
        try:
            lock = json.loads(lock_path.read_text(encoding="utf-8"))
        except ValueError:
            out.append(("FAIL", "C6", "adr.lock", "lock file is not valid JSON"))
            return
    for adr_id, (path, text) in adrs.items():
        if status_of(text) == "Proposed":
            continue
        digest = body_hash(text)
        if adr_id in lock:
            if lock[adr_id] != digest:
                out.append(("FAIL", "C6", path.name, "accepted record was edited"))
        elif write:
            lock[adr_id] = digest
        else:
            out.append(("WARN", "C6", path.name, "not locked yet; run --lock"))
    for adr_id in lock:
        if adr_id not in adrs:
            out.append(("FAIL", "C6", adr_id, "locked record file is missing"))
    if write:
        lock_path.write_text(json.dumps(lock, indent=2, sort_keys=True), encoding="utf-8")


def check_architecture(path, adr_ids, out):
    if not path.exists():
        out.append(("FAIL", "C7", "architecture.md", "file is missing"))
        return ""
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        out.append(("FAIL", "C7", "architecture.md", "file cannot be read as UTF-8 text"))
        return ""
    layers = re.findall(r"^## ([1-9])\. ", text, re.M)
    if layers != list("123456789"):
        out.append(("FAIL", "C7", path.name, "need headings '## 1.' to '## 9.' in order"))
    current, rules = None, {}
    for line in text.splitlines():
        m = re.match(r"## ([1-9])\. ", line)
        if m:
            current = m.group(1)
            rules[current] = []
        elif current and line.startswith("- Rule:"):
            rules[current].append(line)
    for num, lines in rules.items():
        if not lines:
            out.append(("FAIL", "C7", path.name, f"layer {num} has no '- Rule:' line"))
        for line in lines:
            ids = ADR_ID.findall(line)
            if any(i not in adr_ids for i in ids):
                out.append(("FAIL", "C7", path.name, f"layer {num} cites a missing ADR"))
            elif not ids and "ASSUMED" not in line:
                out.append(("FAIL", "C7", path.name, f"layer {num} rule has no ADR and no ASSUMED"))
    return text


def check_orphans(adrs, qrs, arch_text, out):
    cited = set(ADR_ID.findall(arch_text))
    for cells in qrs.values():
        if len(cells) == 5:
            cited.update(ADR_ID.findall(cells[4]))
    for adr_id, (path, _text) in adrs.items():
        if adr_id not in cited:
            out.append(("WARN", "C8", path.name, "no requirement or rule depends on this record"))


def check_secrets(root, out):
    for path in sorted(root.rglob("*.md")):
        try:
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if SECRET.search(text):
            # Never print the match itself.
            out.append(("FAIL", "C9", str(path.relative_to(root)), "text looks like a secret"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root")
    parser.add_argument("--lock", action="store_true")
    args = parser.parse_args()
    root = Path(args.root)
    out = []
    adrs = load_adrs(root, out)
    qrs = load_qrs(root, out)
    for adr_id, (path, text) in adrs.items():
        check_adr(adr_id, path, text, set(qrs), out)
    check_qrs(qrs, set(adrs), out)
    check_supersession(adrs, out)
    check_lock(root, adrs, out, args.lock)
    arch_text = check_architecture(root / "architecture.md", set(adrs), out)
    check_orphans(adrs, qrs, arch_text, out)
    check_secrets(root, out)
    fails = 0
    for level, code, where, msg in out:
        print(f"{level} {code} {where}: {msg}")
        if level == "FAIL":
            fails += 1
    print("PASS all checks" if not fails else f"{fails} FAIL line(s)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning, decision by decision**

- *Load once, check many.* ADRs and requirements go into dicts so that cross-file checks (C3, C4, C5, C8) are plain lookups.
- *One function per check.* Each can be tested alone, and the plant-a-fault table maps one row to one function.
- *Unreadable files become FAIL lines.* An empty file hits C1 through the first-line and heading checks and never raises. Test 13 proves it. (Empty text gives `first = ""`, so `splitlines()[0]` is never evaluated.)
- *The lock hashes the body minus the Status line.* This is how the tool allows exactly the edit the lesson allows. Test 9 passes and test 8 fails for that reason.
- *`--lock` never overwrites a stored hash.* If it did, anyone could "fix" an edited record by running `--lock`, and the append-only rule would be decoration.
- *C9 never prints the match.* A linter that echoes a secret copies it into the log.
- *The `sk-` pattern has a left boundary.* `(?<![A-Za-z0-9])` stops ordinary prose such as `risk-based-approval-gate` from matching, so an honest document does not get a false FAIL C9. The check is still a heuristic and can miss a secret in another format.
- *The vague-word check is a heuristic.* "No unauthorised access" passes it and is still not testable. The comment says so. A linter checks structure. A person checks meaning, which is what `rubric.md` is for.
- *C8 is a WARN.* Orphan decisions may be valid. The lesson says only that they need a second look.

**Limits to say out loud.** The lock lives in the same folder, so anyone can delete it. In a real company the log sits in version control, where history is the real append-only guarantee. The linter checks structure, not truth: it cannot tell if your evidence ID is real.

---

## A3. Part 3 reference answers (added 2026-11, deepening)

All values are ASSUMED or synthetic. Python 3.8 or newer, standard library only. Not run by the content team. The expected values for `throttle.py` were checked by hand against the T1 to T6 table in `exercise.md`.

### A3.1 Records, scenarios, threats, release: shapes to compare

A tenancy record (Low confidence because it rests on assumptions, and it links 15.3):

```markdown
# ADR-008: Share one deployment across business units and set the tenant id in code

Status: Accepted
Confidence: Low

Y-statement: In the context of a knowledge agent used by three business units, facing a need to keep each unit's documents apart, we decided for a shared deployment where deterministic code sets the tenant id from the validated identity to achieve low running cost, accepting that the application layer must enforce all isolation.

## Context and Problem Statement
Documents must not cross units. How strongly do we isolate them? Data handling: see the 15.3 review.

## Decision Drivers
- QR-2: no answer cites a document the asking user may not see.
- QR-4: cost per answered question under the target.

## Considered Options
1. Dedicated resource per tenant, separate subscriptions
2. Shared resource, dedicated project and deployment per tenant
3. Shared resource and shared deployment, isolation enforced by the application

## Decision Outcome
Chosen: option 3 for now (ASSUMED: three units, low sensitivity, 15.3 review not final). Option 1 is the strongest and was not costed.

### Consequences
- Bad: weakest isolation level; the application enforces everything.
- Bad: any cache or conversation state not partitioned by tenant leaks across units.
- Good: lowest running cost, one deployment.

### Confirmation
Run the tenant test (no tool accepts a tenant id) on every release. Reopen if 15.3 requires stronger separation.
```

**Reasoning.** The record is honest about its weakest point (Bad consequences first), carries the Y-statement as a one-line summary, links 15.3 instead of repeating it, and names the isolation level from the Azure list. A second record should be about something that depends on a preview or beta product (for example Managed Agents, Sample 6 in the lesson) with Confidence Low and the reason stated.

A failure-path scenario (`scenarios.md`):

```markdown
## QS-2
Source:      a tool dependency (the search service)
Stimulus:    error rate above 5% over a 1-minute window
Artifact:    the search tool in the agent loop
Environment: normal load, 300 requests per minute (ASSUMED)
Response:    the cutoff opens; the agent says search is unavailable and escalates to a person; a probe re-checks every 30 seconds
Measure:     no tool call is made while open; cutoff opens within 3 seconds
Requirement: QR-7
```

**Reasoning.** The Response names the manual escalation (the last step of the fallback chain) and the probe (without it the cutoff never closes, mistake 17). The Measure has a number and a unit. The `Requirement:` line is a house rule, so that C11 can link scenario to requirement.

`threats.md` follows lab Step 19. Keep `OPEN` rows as they are: an honest OPEN is better than a mitigation that points at a record that does not exist (C10 catches the second).

`release.md`:

```markdown
model: claude-sonnet-5-5
prompt: prompts/knowledge_v4.txt
tools: schemas v2
config: max_rounds 8
retires: none listed on 2026-11-27
checked: 2026-11-27
```

**Reasoning.** The four things that change behaviour are in one record. `retires:` is a date from the deprecations page or an explicit "none listed" with the date you looked. Never guess a date (the page changes).

### A3.2 `throttle.py` reference

```python
"""throttle.py - token bucket, ramp, bounded queue. Learning prototype.
The clock is passed in, so the tests never sleep."""
from collections import deque


class TokenBucket:
    def __init__(self, capacity, refill_per_second, clock):
        self.capacity = capacity
        self.rate = refill_per_second
        self.clock = clock
        self.tokens = float(capacity)      # starts full
        self.last = clock()

    def try_take(self, n=1):
        now = self.clock()
        # replenished continuously, never above capacity
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if n > self.capacity or n > self.tokens:
            return False
        self.tokens -= n
        return True


class Ramp:
    def __init__(self, start, step, ceiling):
        self.start, self.step, self.ceiling = start, step, ceiling
        self.rate = start
        self.last_change = 0

    def tick(self, now):
        if now - self.last_change >= 60 and self.rate < self.ceiling:
            self.rate = min(self.ceiling, self.rate + self.step)
            self.last_change = now          # at most one step per 60 seconds
        return self.rate

    def on_429(self, now):
        self.rate = max(self.start, self.rate - self.step)
        self.last_change = now              # restart the 60-second wait
        return self.rate


class BoundedQueue:
    def __init__(self, max_depth):
        self.max_depth = max_depth
        self.items = deque()

    def offer(self, job):
        if len(self.items) >= self.max_depth:
            return False                    # shed at the producer
        self.items.append(job)
        return True

    def take(self):
        return self.items.popleft()


if __name__ == "__main__":
    t = [0.0]
    b = TokenBucket(1, 1.0, lambda: t[0])
    got = []
    for when in (0, 0, 0.5, 1.0):
        t[0] = when
        got.append(b.try_take())
    assert got == [True, False, False, True], got                      # T1

    t[0] = 0.0
    b = TokenBucket(1, 1.0, lambda: t[0])
    b.try_take()
    t[0] = 100
    assert [b.try_take(2), b.try_take(1), b.try_take(1)] == [False, True, False]  # T2

    r = Ramp(20, 20, 100)
    assert [r.tick(0), r.tick(59), r.tick(60), r.tick(120)] == [20, 20, 40, 60]   # T3
    assert [r.on_429(130), r.tick(189), r.tick(190)] == [40, 40, 60]              # T4
    assert [r.tick(1000), r.tick(1060), r.tick(1120)] == [80, 100, 100]           # T5

    q = BoundedQueue(2)
    assert [q.offer("a"), q.offer("b"), q.offer("c"), q.take(), q.offer("d")] == [
        True, True, False, "a", True]                                             # T6
    print("all throttle tests passed")
```

Expected output: `all throttle tests passed`.

**Reasoning.**

- *Time is a parameter.* No test sleeps, so the suite is fast and repeatable. This is also why the Ramp takes `now` in each call.
- *Store tokens and the last refill time, then add `elapsed x rate` on each call.* That is "replenished continuously, not reset at fixed intervals". T1's last step works because 0.5 + 0.5 reaches exactly 1.0.
- *`n > capacity` is a separate test.* A request larger than the bucket can never succeed, so it must not wait forever. In T2 the bucket is full after 100 idle seconds, but `try_take(2)` still returns `False`, and the failed call does not drain tokens.
- *Ramp changes only when 60 seconds have passed since the last change, and only by one step.* If `tick` jumped two steps in one call (the planted break), the T3 assert fails first: `tick(60)` gives 60 instead of 40. The asserts run in order, so T5 is never reached. `on_429` restarts the wait, so T4 stays at 40 until 190.
- *The queue refuses instead of growing.* The lesson's caution: if producers outrun consumers the queue grows and latency rises, so shed at the producer.

### A3.3 `platform_check.py` reference

```python
"""platform_check.py - checks C10 to C13 for the refarch folder. Learning prototype.
Usage: python platform_check.py DIR [--today YYYY-MM-DD]"""
import argparse
import re
import sys
from datetime import date
from pathlib import Path

ASI_IDS = [f"ASI{n:02d}" for n in range(1, 11)]
LABELS = ["Source", "Stimulus", "Artifact", "Environment", "Response", "Measure"]
RELEASE_FIELDS = ["model", "prompt", "tools", "config", "retires", "checked"]
# ASSUMED thresholds: our own, not from any source. The vendor gives at least 60 days'
# notice for public models, but 7 and 60 here are team choices.
FAIL_DAYS, WARN_DAYS = 7, 60
ADR_ID = re.compile(r"ADR-\d{3}")
Y_PARTS = ["In the context of", "facing", "we decided for", "to achieve", "accepting"]


def read(path, code, out):
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        out.append(("FAIL", code, path.name, "file is missing"))
    except (OSError, UnicodeDecodeError):
        out.append(("FAIL", code, path.name, "file cannot be read as UTF-8 text"))
    return None


def parse_date(text):
    # fromisoformat accepts other shapes on newer Pythons, so check the shape first
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:                      # for example 2026-02-30
        return None


def check_threats(text, adr_ids, out):
    rows = []
    for line in text.splitlines():
        if line.startswith("| ASI"):
            rows.append([c.strip() for c in line.strip().strip("|").split("|")])
    if [r[0] for r in rows] != ASI_IDS:
        out.append(("FAIL", "C10", "threats.md", "need exactly ASI01 to ASI10, once each, in order"))
    for row in rows:
        if len(row) != 4:
            out.append(("FAIL", "C10", row[0], "row must have 4 cells"))
            continue
        asi, _risk, layer, mitigation = row
        if not (layer == "none" or re.fullmatch(r"[1-9]", layer)):
            out.append(("FAIL", "C10", asi, f"Layer must be 1 to 9 or none, not {layer!r}"))
        if mitigation == "OPEN":
            out.append(("WARN", "C10", asi, "OPEN: list it as an open risk (arc42 section 11)"))
        else:
            ids = ADR_ID.findall(mitigation)
            if not ids or any(i not in adr_ids for i in ids):
                out.append(("FAIL", "C10", asi, "Mitigation must be OPEN or existing ADR ids"))


def check_scenarios(text, out):
    parts = re.split(r"^## (QS-\d+)[ \t]*$", text, flags=re.M)
    blocks = list(zip(parts[1::2], parts[2::2]))
    if len(blocks) < 2:
        out.append(("FAIL", "C11", "scenarios.md", f"{len(blocks)} scenario(s); need at least 2"))
    for qs, body in blocks:
        for label in LABELS:
            if not re.search(rf"^{label}:", body, re.M):
                out.append(("FAIL", "C11", qs, f"missing '{label}:' line"))
        if not re.search(r"^Requirement: QR-\d+", body, re.M):
            out.append(("FAIL", "C11", qs, "missing 'Requirement: QR-n' line"))
        m = re.search(r"^Measure:(.*)$", body, re.M)
        if m and not re.search(r"\d", m.group(1)):
            out.append(("FAIL", "C11", qs, "Measure has no number"))


def check_release(text, today, out):
    fields = {}
    for key in RELEASE_FIELDS:
        m = re.search(rf"^{key}:[ \t]*(.*)$", text, re.M)
        fields[key] = m.group(1).strip() if m else ""
        if not fields[key]:
            out.append(("FAIL", "C12", "release.md", f"'{key}:' is missing or empty"))
    retires = fields["retires"]
    if not retires:
        return
    m = re.fullmatch(r"none listed on (\d{4}-\d{2}-\d{2})", retires)
    if m:
        if parse_date(m.group(1)) is None:
            out.append(("FAIL", "C12", "release.md", "date after 'none listed on' is not a real date"))
        return
    when = parse_date(retires)
    if when is None:
        out.append(("FAIL", "C12", "release.md", "retires must be YYYY-MM-DD or 'none listed on YYYY-MM-DD'"))
        return
    left = (when - today).days
    if left <= FAIL_DAYS:
        out.append(("FAIL", "C12", "release.md", f"model retires in {left} day(s); migrate now"))
    elif left <= WARN_DAYS:
        out.append(("WARN", "C12", "release.md", f"model retires in {left} day(s); plan the migration"))


def check_y_statements(root, out):
    for path in sorted((root / "adr").glob("ADR-*.md")):
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError):
            continue                        # reflint.py reports unreadable ADRs (C1)
        for i, line in enumerate(lines):
            if line.startswith("Y-statement:"):
                para = []
                for item in lines[i:]:
                    if not item.strip():
                        break
                    para.append(item)
                flat = " ".join(" ".join(para).split())
                pos = 0
                for phrase in Y_PARTS:
                    found = flat.find(phrase, pos)
                    if found < 0:
                        out.append(("FAIL", "C13", path.name, f"Y-statement lacks '{phrase}' in order"))
                        break
                    pos = found + len(phrase)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root")
    parser.add_argument("--today")
    args = parser.parse_args()
    today = date.today()
    if args.today:
        today = parse_date(args.today)
        if today is None:
            parser.error("--today must be a real date, YYYY-MM-DD")
    root = Path(args.root)
    out = []
    adr_ids = set()
    for p in (root / "adr").glob("ADR-*.md"):
        m = ADR_ID.match(p.name)
        if m:
            adr_ids.add(m.group(0))
    text = read(root / "threats.md", "C10", out)
    if text is not None:
        check_threats(text, adr_ids, out)
    text = read(root / "scenarios.md", "C11", out)
    if text is not None:
        check_scenarios(text, out)
    text = read(root / "release.md", "C12", out)
    if text is not None:
        check_release(text, today, out)
    check_y_statements(root, out)
    fails = 0
    for level, code, where, msg in out:
        print(f"{level} {code} {where}: {msg}")
        if level == "FAIL":
            fails += 1
    print("PASS all checks" if not fails else f"{fails} FAIL line(s)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning, decision by decision**

- *Same shape as `reflint.py`.* A list of `(level, code, where, message)` tuples, one print loop, exit code from the FAIL count. WARN lines (each OPEN threat, a model retiring in 8 to 60 days) never change the exit code.
- *`today` is a parameter.* Tests 19 to 21 use `--today 2026-11-27` and a date 3, 40 or minus 2 days away, so the result never depends on the real date.
- *A date is checked in two steps.* A regular expression for the shape, then `date.fromisoformat` for the calendar. `2026-02-30` passes the first and fails the second (test 25).
- *Empty or missing file gives a FAIL line.* An empty `threats.md` has no rows, so the id list differs from ASI01 to ASI10 (test 24). No path leads to an uncaught exception, and `read` catches `FileNotFoundError` before the wider `OSError`.
- *Y-statement phrases are searched in order, each from the end of the previous match.* A statement with the phrases in the wrong order fails; removing `accepting` fails (test 23).
- *Thresholds 7 and 60 are labelled ASSUMED in a comment.* Anthropic gives at least 60 days' notice before retiring public models; the 7 is a team choice. The check does not know a date is right. It only knows the date is real and not close. Someone must still read the deprecations page.

**Limits to say out loud.** The check cannot tell whether the `retires:` date matches the page, whether an ADR really mitigates a threat, or whether a Measure is a good one. It checks structure; the rubric checks meaning.

---

# Part B — debug task

## Symptom 1: ADR-004 is not useful to the next reader

**Fault.** The record lists one option. There is no single-agent option, no pipeline, no measurement, and Confidence says High with nothing behind it. The context says "robust, scalable", which is vague.

**Mistake.** Mistake 1 (a record with no alternatives). It also shows mistake 10 (multi-agent by default) and mistake 5 (false certainty).

**Why it matters.** The lesson's rule is the lowest level of complexity that reliably meets the requirements. A record that lists only the top level cannot show that lower levels failed. The Microsoft guidance says to record the options ruled out.

**Corrected text (example, numbers ASSUMED).**

```markdown
Confidence: Low

## Context and Problem Statement
Employees ask about leave balance and leave policy. Can one agent with a
search tool and a balance tool answer both within QR-2 and QR-3, or do we
need several agents?

## Considered Options
1. Direct model call after a fixed lookup
2. Single agent with a balance tool and a search tool
3. Lead agent with a balance worker, a policy worker and a form worker

## Decision Outcome
Chosen: option 2 (ASSUMED: not yet measured against option 3). It is the
lowest level of complexity. Option 3 is justified only if a single agent
fails on prompt complexity, tool overload or security separation. None is
shown yet.

### Consequences
- Good: one allow list to maintain.
- Bad: one context window carries all leave questions.
- Bad: option 3 not measured; reopen if tool count passes 8.
```

Another correct answer: keep option 3 as the decision, but only if you can supply evidence that one agent failed. Then Confidence follows the evidence. The point is that alternatives and evidence appear in the record.

Also fix QR-2 and QR-3 references (QR-2 is vague, see Symptom 3).

## Symptom 2: ADR-002 was edited after acceptance

**Fault.** An Accepted record was changed in place: the title and outcome now say 20, the footer note contradicts them, and no new record exists. The decision text, not just the status, changed. QR-1 still says 8.

**Mistake.** Mistake 2 (editing an accepted record). The footer note ("changed from 8 to 20") is a sign that someone knew a change happened and hid it inside the old record instead of writing a new one.

**Why it matters.** Microsoft's guidance: "Don't go back and edit accepted records." Readers lose the history: what was in force on 2026-10-20, and why it changed.

**Fix. Files to create or change:**

1. **Restore `ADR-002`** from version control or from the 2026-10-15 pack. If you cannot get the original, reconstruct the 8-round text from what you can see and mark it ASSUMED. That means: title `Cap agent loops at 8 tool-call rounds`, outcome "cap of 8", and no `Update` footer. Then change only the status line: `Status: Superseded by ADR-007`.
2. **Create `ADR-007-raise-loop-cap-to-20.md`** with `Status: Accepted`, a Confidence line, `Supersedes: ADR-002`, at least two options (keep 8, raise to 20, raise to a different number), the reason (the support team's feedback, as evidence, with a note if it is unmeasured: ASSUMED), and a `- Bad:` consequence (a runaway loop now costs up to 20 rounds before it stops). Cite QR-1.
3. **Update `qr.md` QR-1** to "Every agent loop stops at 20 tool-call rounds." The table is not a record, but the new ADR must mention that it changed QR-1.
4. Check the link both ways: ADR-002 says "Superseded by ADR-007", ADR-007 says "Supersedes: ADR-002".

Note that the evidence in the original (busiest passing run: 5 rounds) shows why 20 is generous. The new record should say whether the extra margin is worth the cost, and set Confidence accordingly.

## Symptom 3: QR-2 is not testable

**Fault.** "The HR assistant must be fast and easy to use." No number, no pass or fail check. Its evidence names a project and a trace review but no figure. It also drives ADR-004, so the decision rests on a requirement nobody can test.

**Mistake.** Mistake 8 (quality requirements that cannot be tested), with mistake 9 (a claim with no usable evidence).

**Corrected text (numbers ASSUMED).**

```markdown
| QR-2 | Performance | p95 latency under 10 seconds for a leave-balance question. | ASSUMED, not measured | none yet |
```

"Easy to use" is not an architecture quality that a test here can check. Either drop it or write a separate testable statement, for example "At least 9 of 10 test users complete a leave request without help", with evidence or ASSUMED.

Note the `Drives` cell: once QR-2 is testable, ask whether it forces ADR-004. A latency target of 10 seconds does not obviously force a multi-agent split, and multi-agent often adds latency. If QR-2 does not drive the decision, remove it from ADR-004's drivers and say which requirement does. This is the "a decision driven by no requirement needs a second look" test from lesson section 5.

---

## Symptom 4: the wrapper retries a spend-cap 429 all night (added 2026-11, deepening)

**Fault.** Every 429 is treated the same: wait `retry-after` (default 1 second) and try again, with no limit on attempts in the real service. The wrapper never reads `error.details.error_code`. A spend-cap 429 (`enforced_spend_limit_reached`) has no `retry-after` header, and retries fail until 00:00 UTC on the first of next month, so the workers spin for hours. Nothing alerts, because the loop looks like normal waiting.

**Mistake.** Mistake 15 (retrying a spend-cap 429 like a normal one). It also touches mistake 18's habit of unbounded work: the loop has no attempt cap, and the SDK already retries up to two times by default, so a wrapper that retries blindly sits on top of those retries.

**Why it matters.** Three 429s need three reactions (lab Step 13): a rate-limit 429 waits `retry-after`; a ramp-limit 429 waits, holds traffic and raises one step per minute; a spend-cap 429 stops and alerts a person. The cost owner's question has a plain answer: the code could not tell "slow down" from "you are not allowed to call until next month".

**Corrected function.**

```python
import time


class SpendCapReached(RuntimeError):
    """Raised so that the caller can alert a person. Retrying cannot help."""


def call_with_retry(call, sleep=time.sleep, max_attempts=5):
    attempt = 0
    while True:
        attempt += 1
        status, body, headers = call(attempt)
        if status == 200:
            return body
        if status == 429:
            code = body.get("error", {}).get("details", {}).get("error_code")
            if code == "enforced_spend_limit_reached":
                raise SpendCapReached("monthly spend cap reached; stop and alert")
            if attempt >= max_attempts:
                raise RuntimeError(f"still rate limited after {attempt} attempts")
            sleep(float(headers.get("retry-after", 1)))
            continue
        raise RuntimeError(f"unexpected status {status}")
```

**One-line test** (add under the stand-in `fake_call` from `debug.md`):

```python
calls = []
try:
    call_with_retry(lambda a: (calls.append(a), fake_call(a))[1], sleep=lambda s: None)
except SpendCapReached:
    pass
assert calls == [1], calls
```

**Why each change.**

- *Read the error code before waiting.* The code is the only field that separates the spend cap from a normal 429; the HTTP status is the same.
- *A distinct exception.* The caller can alert a person and mark the worker unhealthy, which fixes "the dashboard shows the workers as healthy".
- *A real attempt cap.* The original relied on a demo-only line. A cap bounds the damage from any 429 you did not foresee. The ramp-limit case is not handled here; it needs the hold-and-raise logic from `throttle.py`.
- *Your own loop adds decisions, not a second blind retry layer.* The SDK retries a failed request up to two times by default (`max_retries`; 0 turns it off).

---

# Part C — what to compare in your own document

- Did each of your records list a real rejected option, or a straw man?
- Is the "no multi-agent" record backed by a measurement of the simpler design, or by the Azure "lowest level" rule alone? The rule is a fine reason. A measurement is better.
- Did you resist editing a record when evidence changed?
- Is every `ASSUMED` still visible in the final document?
- (added 2026-11, deepening) Does your tenancy or build-vs-buy record say which parts rest on a preview or beta product? Is its Confidence Low for that reason?
- (added 2026-11, deepening) Does every OPEN threat row appear as a WARN line, and did you resist pointing a row at an ADR that does not mitigate it?
- (added 2026-11, deepening) Does your `release.md` date come from the deprecations page on the day you looked, with that day written down?
