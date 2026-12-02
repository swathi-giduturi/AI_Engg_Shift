Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.3 Solutions — worked reference answers

This is engineering guidance, not legal advice. Your answers will differ in wording. Compare decisions, not sentences.

---

## Part 1 — Exercise

### 1.1 Reference `review.md` for the fallback system (Larch Health Plan)

It is a reference for the fallback description only. If you reviewed your own Project 3, your facts differ. The structure and the honesty rules do not.

````markdown
# Data-handling review: Larch Health Plan, Enterprise Knowledge Agent (Project 3)

Author: engineering. Written 2026-11-26. Engineering input, not legal advice. Legal points are marked "to be confirmed by" an owner.

## 1. System description and data flow

The agent answers staff questions from company documents: claims policies, member support tickets and HR leave policies. Each user can only retrieve documents allowed by their role (claims, support, hr). The agent sends the question and the retrieved chunks to a model vendor, keeps per-staff notes in memory, and sends traces to a hosted tracing tool.

```mermaid
flowchart LR
    U[Staff user] -->|question| A[Knowledge agent]
    D[Documents] -->|ingest| V[(Vector index)]
    A -->|search with role| V
    A -->|prompt + chunks| M[Anthropic API]
    A --> ME[(Memory table)]
    A --> T[(TraceCo traces)]
    A --> AL[(Audit log file)]
    A -.-> ER[(Error mailbox)]
    V -.-> B[(Nightly backups)]
    ME -.-> B
    EV[(Evaluation dataset)]
```

## 2. Data inventory

| Field | Personal data? | Source | Purpose | Stored in | Who can read | Retention | Deletion method |
|---|---|---|---|---|---|---|---|
| Ticket text | Yes (member name, email, member ID) | Ticket export | Answer staff questions | Vector index (chunks + embeddings) | OPEN: which roles may read tickets is not described | PROPOSED 12 months after ticket closes, because older tickets are rarely needed; owner to confirm | Delete by doc_id from files and index, then run a search test |
| Claims and HR policy documents | No (company rules, no individuals; to be spot-checked by the privacy officer) | Policy owners | Answer staff questions | Vector index | OPEN: role mapping not described | PROPOSED 12 months after the policy is withdrawn, because older versions may be needed to explain past decisions; owner to confirm | Delete by doc_id |
| Staff note | Yes (staff ID; free text may name a person, OPEN: not described) | Agent memory | Personalise answers | Memory table | OPEN: not described | PROPOSED 90 days, because notes go stale; owner to confirm | Delete by staff ID; no deletion job is described |
| Run trace | Yes (prompt and answer can quote tickets) | Agent | Debugging | Traces (TraceCo, hosted) | OPEN: not described | OPEN: TraceCo retention unknown | OPEN: deletion option unknown |
| Audit record | Pseudonymised ids only; legal to confirm whether they count as personal data | 10.7 logger | Accountability | Audit log (append-only file) | OPEN: not described | OPEN: compliance owner sets it | Not deleted before the period ends |
| Evaluation dataset | Yes (40 ticket excerpts with member names) | Copied from tickets | Measure answer quality | Evaluation dataset (Git repository) | OPEN: repository access not described | OPEN: none set | OPEN: must be replaced by synthetic data |
| Error report | Yes (full request text) | Error handler | Alerting | Error reports (shared engineering mailbox) | OPEN: mailbox membership not described | OPEN: mailbox has no expiry | OPEN: no deletion process described |
| Nightly snapshot | Yes (copy of index and memory) | Backup job | Recovery | Backups (storage location and provider OPEN: not described) | OPEN: not described | PROPOSED keep 35 days as today, owner to confirm | Expires by age; one person cannot be removed from a snapshot |
| Prompt and retrieved chunks sent to the model | Yes | Agent | Generate answers | Model vendor (Anthropic) | per vendor terms | OPEN: depends on the zero-retention decision in section 6 | Not under our control |

## 3. Legal basis and purpose (to be confirmed by legal)

Assumed purpose: answering staff questions from internal documents. No other use. The legal basis for processing member ticket text has not been stated. This is to be confirmed by legal. Whether any output counts as a decision based solely on automated processing is also to be confirmed by legal. Question for the privacy officer: does the agent's answer feed any decision about a member, and is a person involved in that decision? The description does not say, so it is OPEN.

## 4. Processors and sub-processors

| Party | Role | Data it receives | Contract |
|---|---|---|---|
| Anthropic (direct Claude API) | Processor on this route | Prompts and retrieved chunks | OPEN: nobody has seen a signed agreement |
| TraceCo | Processor | Traces that can quote tickets | None signed. Fails the requirement for a binding contract |
| Backup storage (party unknown) | OPEN: the description does not say where backups are kept | Copies of index and memory | OPEN: not described |

Sub-processors of each party: OPEN. Owner: legal.

## 5. Region and residency

Route: direct Claude API. Model: `claude-sonnet-5-5`. Checked: 2026-11-26.

- Inference geo: default `"global"`. Legal asked for EU-only processing. The sources for this review list only `"global"` and `"us"` as `inference_geo` values, so EU-only inference is not available from them. OPEN question to the vendor.
- Workspace geo (where data is stored at rest): not known. Only `"us"` exists in the sources. It is set when the workspace is created and cannot be changed. OPEN.
- TraceCo and backup regions: OPEN.

I do not claim that data stays in any region.

## 6. Retention per store

Vendor side. Route: direct Claude API. Model: `claude-sonnet-5-5`. Checked: 2026-11-26. Policy: zero data retention for ticket text.

| Feature used | Under Legacy ZDR |
|---|---|
| Prompt caching | Eligible |
| Memory tool (client-side) | Eligible |
| Structured outputs | Only the JSON schema is cached, up to 24 hours since last use. Keep personal data out of the schema |
| Files API | Not eligible. Files are kept until deleted or expired |

Legacy ZDR has not been requested. It is requested through Anthropic sales. Under Legacy ZDR alone the API would not block the Files API, but that data would not be zero-retention. Even with ZDR, a flagged session may be kept for up to 2 years, and data may be kept where the law requires it. With the Files API in use, the design cannot meet the policy.

Our stores: see the Retention column of section 2. Every number there is a proposal for the compliance owner to set.

## 7. Access control

Per-user document permissions are in place. Evidence: `tests/test_permissions.py::test_denied`, passed 2026-11-20. A user without the role is refused the chunk.

## 8. Audit evidence

Sample: `evidence/audit-sample.jsonl`. Test: `tests/test_audit_redaction.py` passes and checks that no email address is present. The log holds pseudonymised actor ids, action names and document ids.

## 9. Deletion walk-through

Fake person: Mira Okafor, mira.okafor@example.test (synthetic).

1. Delete her ticket by doc_id from files and index. Evidence: `tests/test_delete_doc.py` passes.
2. Delete her from memory, traces, evaluation data, error mailbox and backups. NOT DONE. Not tested.
3. Run a search for her name and email and show nothing is returned. Planned, after step 2 exists.

Result so far: erasure is incomplete. Backups cannot remove one person, TraceCo deletion is unknown, and the evaluation dataset and error mailbox hold real names.

## 10. Risks and open items

- Conflict: an erasure request pulls toward deleting records, while audit-log guidance says logs must not be destroyed before the required retention period and must not be kept beyond it. Today the log holds ids only, so there is little personal data to erase. Question for the compliance owner: what period applies, and whether pseudonymised ids must be removed on erasure.
- The Files API prevents a zero-retention claim.
- No contract with TraceCo.
- Real personal data in the evaluation dataset and the error mailbox.
- Nightly backups cannot support per-person erasure.
- Whether a DPIA is needed: privacy officer decides. Facts known: the system is an agent and uses a new technology. Questions for the privacy officer: do tickets, claims text or notes contain health information (special-category data, and possibly PHI)? If so, is a BAA needed, and does the scale make a DPIA necessary? The description does not say, so these are OPEN. Owner: privacy officer.

## 11. Sign-off checklist

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | A user cannot retrieve a document outside their role | PASS | `tests/test_permissions.py::test_denied`, run 2026-11-20 |
| 2 | The audit log contains no email addresses | PASS | `tests/test_audit_redaction.py`, `evidence/audit-sample.jsonl` |
| 3 | Deleting a document removes its chunks and embeddings | PASS | `tests/test_delete_doc.py` |
| 4 | Erasure removes a person from every store | FAIL | Backups cannot remove one person; memory, traces, evaluation data and error mailbox not covered (sections 2 and 9) |
| 5 | Vendor retention matches the zero-retention policy | FAIL | Files API is used and is not eligible (section 6) |
| 6 | Processor contract with Anthropic is signed | OPEN | Owner: legal; 2026-12-10 |
| 7 | Processor contract with TraceCo is signed | FAIL | None signed (section 4) |
| 8 | The evaluation dataset holds only synthetic data | FAIL | 40 real ticket excerpts with names |
| 9 | Error reports hold no personal data and have a retention limit | FAIL | Full request text emailed to a mailbox with no expiry |
| 10 | Processing stays in the region legal asked for | OPEN | Owner: vendor manager; 2026-12-10 |
| 11 | Legal basis confirmed | OPEN | Owner: legal; 2026-12-10 |
| 12 | DPIA decision recorded | OPEN | Owner: privacy officer; 2026-12-10 |
| 13 | Erasure versus audit-log retention decided | OPEN | Owner: compliance owner; 2026-12-10 |
| 14 | TraceCo retention and deletion option confirmed | OPEN | Owner: platform lead; 2026-12-10 |

Reject if: any FAIL remains, or any OPEN item has no owner and date.

Current outcome: REJECT, because rows 4, 5, 7, 8 and 9 are FAIL.
````

**Why these decisions**

- **The verdict is REJECT, and the review says so.** The fallback description contains real failures: a feature that breaks the zero-retention policy, a processor with no contract, real names in an evaluation set, and a mailbox with no expiry. A review that turned these into PASS would be easy to sign and wrong. The lesson's example 1 makes the same point with its honest FAIL.
- **Rows 1 to 3 are PASS because the description gives evidence.** Rows 6 to 14 are OPEN or FAIL because the description gives none. The rule: no evidence in hand means not PASS.
- **Retention cells start with PROPOSED or OPEN.** You propose a number with a reason. You never write "the law requires". The brief states no retention period for any industry.
- **The vendor section lists the route, the model and each feature, with a date.** This answers mistakes 4 and 5. The flagged-session exception is written in, so the review never says the vendor keeps nothing.
- **Region has two lines.** Inference geo and workspace geo are separate (mistake 7). The review does not claim EU processing because the sources list only `"global"` and `"us"`.
- **The deletion walk-through says "NOT DONE".** On the fallback system you cannot run the test, so you write the plan and mark the result incomplete. Mistake 3: chunks and embeddings are deleted too. Mistake 2: memory, traces, evaluation data, errors and backups are all listed.
- **The conflict is written as a question to an owner** (mistake 14). The review states what the system does now (ids only) and does not decide the period itself.
- **Every OPEN has an owner and a date.** Without them the reject rule has no force.

### 1.2 Reference `review_lint.py`

```python
"""review_lint.py - check the shape of a data-handling review. Learning prototype."""
import re
import sys

REQUIRED_HEADINGS = [
    "system description", "data inventory", "legal basis", "processors",
    "region", "retention", "access control", "audit evidence",
    "deletion", "risks and open items", "sign-off",
]
INVENTORY_COLUMNS = [
    "field", "personal data", "source", "purpose",
    "stored in", "who can read", "retention", "deletion method",
]
REQUIRED_STORES = [
    "vector index", "memory", "traces", "audit log",
    "evaluation", "error report", "backup", "vendor",
]
FORBIDDEN_PHRASES = [
    "vendor keeps nothing", "nothing is retained", "no data is retained",
    "fully compliant", "gdpr compliant",
]
EMAIL = re.compile(r"[\w.+-]+@(?:[\w-]+\.)+[\w-]+")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def parse_tables(text):
    """Return a list of tables. Each table is a list of rows; each row is a list of cells."""
    tables, current = [], []
    for line in text.splitlines():
        line = line.strip()
        if line.startswith("|") and line.endswith("|") and len(line) > 1:
            cells = [c.strip() for c in line.strip("|").split("|")]
            if all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                continue  # the separator line
            current.append(cells)
        elif current:
            tables.append(current)
            current = []
    if current:
        tables.append(current)
    return tables


def column(headers, name):
    for i, header in enumerate(headers):
        if name in header.lower():
            return i
    return None


def find_table(tables, wanted):
    for table in tables:
        if all(column(table[0], w) is not None for w in wanted):
            return table
    return None


def checklist_rows(text):
    """Return (status, evidence, label) for each checklist row. Empty list if no table."""
    table = find_table(parse_tables(text), ["criterion", "status", "evidence"])
    if table is None:
        return []
    s = column(table[0], "status")
    e = column(table[0], "evidence")
    c = column(table[0], "criterion")
    rows = []
    for row in table[1:]:
        if len(row) <= max(s, e, c):
            rows.append(("", "", row[0] if row else "?"))
        else:
            rows.append((row[s].strip().upper(), row[e].strip(), row[c]))
    return rows


def lint(text):
    problems = []
    lower = text.lower()
    tables = parse_tables(text)

    # C1
    headings = [l.lstrip("#").strip().lower()
                for l in text.splitlines() if l.startswith("#")]
    for words in REQUIRED_HEADINGS:
        if not any(words in h for h in headings):
            problems.append(f"C1 missing section: {words}")

    # C2, C3, C4
    inventory = find_table(tables, INVENTORY_COLUMNS)
    if inventory is None:
        problems.append("C2 no table with the eight inventory columns")
        body = ""
    else:
        body = " ".join(" ".join(r) for r in inventory[1:]).lower()
    for store in REQUIRED_STORES:
        if store not in body:
            problems.append(f"C3 inventory never mentions: {store}")
    if inventory is not None:
        r = column(inventory[0], "retention")
        for row in inventory[1:]:
            cell = row[r] if len(row) > r else ""
            if not cell.upper().startswith(("PROPOSED", "OPEN")):
                problems.append(f"C4 retention must start with PROPOSED or OPEN: row '{row[0]}'")

    # C5, C6, C7
    if find_table(tables, ["criterion", "status", "evidence"]) is None:
        problems.append("C5 no checklist table with Criterion, Status and Evidence")
    for status, evidence, label in checklist_rows(text):
        if status not in ("PASS", "FAIL", "OPEN"):
            problems.append(f"C5 status must be PASS, FAIL or OPEN: row '{label}'")
        elif status == "PASS" and (len(evidence) < 5
                                   or evidence.lower() in ("n/a", "tbd", "none")):
            problems.append(f"C6 PASS row has no real evidence: row '{label}'")
        elif status == "OPEN" and not ("owner:" in evidence.lower() and DATE.search(evidence)):
            problems.append(f"C7 OPEN row needs 'Owner:' and a YYYY-MM-DD date: row '{label}'")

    # C8
    if "reject if" not in lower:
        problems.append("C8 no 'Reject if' line")

    # C9
    for match in EMAIL.finditer(text):
        if not match.group(0).lower().endswith("@example.test"):
            problems.append(f"C9 email that is not @example.test: {match.group(0)}")

    # C10
    for phrase in FORBIDDEN_PHRASES:
        if phrase in lower:
            problems.append(f"C10 absolute claim: '{phrase}'")

    # C11
    if "to be confirmed by" not in lower:
        problems.append("C11 no 'to be confirmed by'")
    if not re.search(r"checked:?\s*\d{4}-\d{2}-\d{2}", lower):
        problems.append("C11 no 'Checked:' date")
    for word in ("route", "model"):
        if not re.search(rf"\b{word}\b", lower):
            problems.append(f"C11 the word '{word}' never appears")

    # C12
    if "inference_geo" in lower and "workspace geo" not in lower:
        problems.append("C12 inference_geo mentioned without workspace geo")
    if "conflict" not in lower:
        problems.append("C12 the erasure-versus-audit-log conflict is not discussed")

    return problems


def verdict(text):
    statuses = [s for s, _, _ in checklist_rows(text)]
    if not statuses or "FAIL" in statuses:
        return "REJECT"
    if any(s != "PASS" for s in statuses):
        return "CONDITIONAL"
    return "READY"


def main(argv):
    if len(argv) != 2:
        print("usage: python review_lint.py review.md")
        return 2
    with open(argv[1], encoding="utf-8") as f:
        text = f.read()
    problems = lint(text)
    for problem in problems:
        print("PROBLEM", problem)
    print("verdict:", verdict(text))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

**Why it is built this way**

- **One function per job.** `parse_tables` only splits Markdown. `lint` only collects problems. `verdict` only reads the checklist. `main` only handles the command line. You can test each without the others.
- **Columns are matched by substring, not by position.** A header such as `Personal data?` still matches `personal data`. A reviewer who reorders columns does not break the check.
- **The linter collects every problem and keeps going.** It never stops at the first one, and a missing table gives a problem line, not a crash. That is what the "delete the whole inventory" test checks. C3 is checked against an empty body, so it reports all eight stores as missing.
- **An empty checklist gives REJECT.** The exercise only says what to do for rows. A review with no checklist cannot be signed, so rejecting it is the safe choice. Note this as your own decision.
- **Anything that is not PASS makes the verdict at best CONDITIONAL.** A status such as `Maybe` is not a pass.
- **The linter checks shape, not truth.** It cannot tell if "PASS" is deserved. That is why the rubric exists and why a human grades the content.

**Expected results of the seeded-fault checks** (traced by hand, not run): deleting the `Reject if:` line gives C8; `tbd` as PASS evidence gives C6; an OPEN row with no `Owner:` gives C7; `90 days` as retention gives C4; the gmail address gives C9; the phrase "The vendor keeps nothing." gives C10 (the phrase is lowercased before matching); removing the section 9 heading gives C1 for `deletion`; deleting the inventory gives C2 and eight C3 lines with no crash.

One trap: C10 matches inside any sentence. If your review wrote "we do not claim the vendor keeps nothing", the linter flags it. Rewrite the sentence rather than loosen the check.

### 1.3 Part C (added 2026-11): reference Frameworks section for Larch Health Plan

Add this to the reference `review.md` as section 0, above section 1. It is a reference for the fallback description only.

````markdown
## 0. Frameworks (added 2026-11)

| Question | Answer | Status | Owner |
|---|---|---|---|
| EU AI Act tier (assumed) | Minimal or transparency risk. The agent answers staff questions from documents. The description shows no hiring, credit or similar decision about a member. To be confirmed by legal. | OPEN | Legal, 2026-12-10 |
| Our role (assumed) | Deployer of a vendor model. Depends on the facts. To be confirmed by legal. | OPEN | Legal, 2026-12-10 |
| Users told they talk to a machine? | Not described. No user-interface facts are given. | OPEN | Engineering, 2026-12-10 |
| Activity logging | The 10.7 audit log: `evidence/audit-sample.jsonl`, `tests/test_audit_redaction.py` | PASS | Security |
| Versions and dates checked | AI RMF 1.0 (under revision per NIST). NIST page read: 2026-11-26. EC page read: 2026-11-26. | PASS | Engineering |

| AI RMF function | Where it lands in this review |
|---|---|
| Govern | Owners and dates in sections 0 and 11, the `Reject if:` line |
| Map | Sections 1 and 2: system description, data flow, inventory |
| Measure | Sections 7 to 9: permission test, audit sample, deletion walk-through |
| Manage | Section 10 and the FAIL and OPEN rows: risks, the erasure conflict, open items |

The AI RMF is voluntary. The AI Act is a law. This table is the content team's mapping, not NIST text. The tier answer does not settle the GDPR questions in sections 3 and 10: legal basis, DPIA need, and whether any store holds health data.

What if the agent is later used to rank job applicants? Employment is an EC high-risk example, so the tier would change to high risk and the review must be redone. The EC lists these obligations: risk assessment and mitigation, high-quality datasets, activity logging, detailed documentation, clear information for deployers, human oversight, robustness, cybersecurity and accuracy. Only activity logging has evidence today (the audit log). Every other obligation would be OPEN. Human oversight also echoes the GDPR Art. 22 safeguard. Re-check the EC page before any such change, because the dates have moved once.
````

**Why these decisions**

- **Tier and role are OPEN with legal as owner.** The EC page says tiers depend on the use, and the provider or deployer role depends on the facts. The review states an assumption, a reason and an owner. This is common mistake 15.
- **The banner row is OPEN, not PASS.** The fallback description has no user-interface facts. Marking PASS with no evidence repeats mistake 10.
- **Activity logging is PASS.** The 10.7 log has a sample and a redaction test as evidence. The row does not claim the system is high risk. It only says the log exists and can be reused.
- **Two read-dates.** NIST says the framework is under revision and EU dates have moved once, so each source gets its own "read" date (mistake 16).
- **No AI 600-1 risk names and no fine figures in the Frameworks section.** The risk names come from secondary sources and the fine ceilings from a community copy of the Act. Written without a label and a link, the review would present them as NIST or EUR-Lex text (mistake 17). Part D shows where they may appear and how to label them.
- **The map is a navigation aid.** It does not claim NIST compliance. It says the mapping is ours, and that NIST is voluntary (mistake 18).
- **The what-if names one obligation with evidence and leaves the rest OPEN.** That is honest about what the system can show today.

### 1.4 Part C reference code: extend `review_lint.py`

Add this function to the file, then add `problems += lint_frameworks(text)` just before `return problems` in `lint`.

```python
FUNCTIONS = ("govern", "map", "measure", "manage")
FRAMEWORK_FORBIDDEN = [
    "nist requires", "ai act is voluntary", "we are a deployer", "we are a provider",
]


def lint_frameworks(text):
    problems = []
    lower = text.lower()
    tables = parse_tables(text)

    # C13
    headings = [l.lstrip("#").strip().lower()
                for l in text.splitlines() if l.startswith("#")]
    if not any("frameworks" in h for h in headings):
        problems.append("C13 no Frameworks section")

    # C14, C15
    fw = find_table(tables, ["question", "answer", "status", "owner"])
    if fw is None:
        problems.append("C14 no table with Question, Answer, Status and Owner")
    else:
        q, s, o = (column(fw[0], n) for n in ("question", "status", "owner"))
        for word in ("tier", "role"):
            rows = [r for r in fw[1:] if len(r) > max(q, s, o) and word in r[q].lower()]
            if not rows:
                problems.append(f"C14 no row about the {word}")
            for r in rows:
                if r[s].strip().upper() != "OPEN":
                    problems.append(f"C15 the {word} row must be OPEN: '{r[q]}'")
                elif not r[o].strip() or not DATE.search(r[o]):
                    problems.append(f"C15 the {word} row needs an owner and a YYYY-MM-DD date")

    # C16
    has_map = False
    for t in tables:
        first = " ".join(r[0].lower() for r in t[1:] if r)
        if all(re.search(rf"\b{f}\b", first) for f in FUNCTIONS):
            has_map = True
    if not has_map:
        problems.append("C16 no table naming Govern, Map, Measure and Manage in its first column")

    # C17
    for label in ("ec page read", "nist page read"):
        if not re.search(label + r":?\s*\d{4}-\d{2}-\d{2}", lower):
            problems.append(f"C17 missing '{label}:' with a date")

    # C18
    for phrase in FRAMEWORK_FORBIDDEN:
        if phrase in lower:
            problems.append(f"C18 absolute or unsupported claim: '{phrase}'")

    return problems
```

**Why it is built this way**

- **It reuses `parse_tables`, `column` and `find_table`.** A missing table gives a problem line, not a crash, as in Part B.
- **Rows are found by a word in the Question cell, not by row position.** A reader who reorders rows does not break the check.
- **C15 enforces the honesty rule, not the truth.** The linter cannot know if the tier is right. It can insist that a legal point is OPEN with an owner and a date.
- **C16 reads the first column only,** so a sentence elsewhere that says "manage risk" does not satisfy it. A trap: `\b` stops "mapping" from matching "map".
- **C18 is blunt.** "we are a deployer" is flagged even if you meant it as a question. Reword it, for example "assumed role: deployer, to be confirmed by legal".
- **Expected results of the seeded faults** (traced by hand, not run): renaming the heading gives C13; deleting the tier row gives C14 for the tier; PASS on the tier row gives C15; removing the Manage row gives C16; removing the NIST date gives C17; "NIST requires a risk register." gives C18 after lowercasing.

### 1.5 Part D (added 2026-11, deepening): reference Incidents section for Larch Health Plan

Add this to the reference `review.md` as section 12. It is a reference for the fallback description only. The linter's verdict still reads only the section 11 checklist, so these rows are reported in their own table.

````markdown
## 12. Incidents, requests, transfers and controls (added 2026-11, deepening)

| Control | Evidence | Status | Owner |
|---|---|---|---|
| Breach log records time aware | No breach log is described. Needed: `ops/breach-log.md` with fields time aware, nature, categories and numbers, contact point, likely consequences, measures (Art. 33(3)) | OPEN | Security, 2026-12-10 |
| Access request for a fake user returns all stores | Not tested. Traces (TraceCo) and the error mailbox hold free text, so a search by member ID would miss names. Backups cannot be searched or edited per person | OPEN | Engineering, 2026-12-10 |
| Transfer basis for model calls | Route: direct Claude API, model `claude-sonnet-5-5`, Checked: 2026-11-26. Region of TraceCo and backups unknown. Basis not stated | OPEN | Legal, 2026-12-10 |
| PII redaction before prompt, embedding, trace export | The error path emails full request text to a mailbox, and traces hold prompts. No redaction and no recall measurement are described | FAIL | Engineering |
| Key owner for index, memory, traces | None described. Questions: key owner, rotation, behaviour when disabled. Attaching a key is permanent | OPEN | Security, 2026-12-10 |
| Vendor evidence | Retention page https://platform.claude.com/docs/en/manage-claude/api-and-data-retention read 2026-11-27. No signed agreement seen. Trust Center report not yet requested | OPEN | Procurement, 2026-12-10 |

Sector questions (all open: legal):

- HIPAA minimum necessary: does the agent index or send member fields it never uses, and does any ticket hold health information? Owner: privacy officer.
- 21 CFR 11.10(e) style audit trails: does an edit to an audit entry leave the old value visible? Owner: compliance. (Only if legal says a Part 11 predicate rule applies.)
- If a bank were the customer: cite SR 26-2 (17 April 2026), which supersedes SR 11-7. Whether the principles are applied to agents is the model-risk team's policy.

Breach drill. A trace store was readable by all staff for a week, found by an engineer at 02:00 on 2026-11-27. The clock starts when the controller became aware, so record that time (2026-11-27 02:00) in the breach log. Art. 33(1): notify the supervisory authority without undue delay and, where feasible, within 72 hours of awareness, which is 2026-11-30 02:00 if awareness is that moment. Whether the breach is "unlikely to result in a risk" is to be confirmed by the privacy officer. The privacy officer is told first. If a processor found it, the processor must tell the controller without undue delay (Art. 33(2)). Fields engineering can fill from the system: nature (trace store readable by all staff), categories and approximate numbers (needs the store inventory; the traces hold prompts that can quote tickets, so the count is OPEN until a scan is run), likely consequences and measures taken. The contact point is the privacy officer. Art. 34(3)(a) needs the affected data to be "unintelligible to any person who is not authorised to access it". Evidence needed: the key owner, the store encryption setting and who could read the decrypted view. Staff who could open the store through the tool would see plaintext, so the exception probably does not help, but that is to be confirmed by legal.

Fine ceiling check (ceiling, not a prediction; community copy of the Act, re-check the official text): Art. 50 sits in "other operator obligations", up to EUR 15 million or 3% of total worldwide annual turnover, whichever is higher. For turnover EUR 2,000,000,000: 3% is EUR 60,000,000, which is higher than EUR 15 million, so the ceiling is EUR 60,000,000.
````

**Why these decisions**

- **The access-request row is OPEN, not FAIL.** The description does not say anyone tried a search. It gives reasons to expect failure, but no test result. FAIL needs evidence that the criterion is not met. The lab's version is FAIL because the lab produced that evidence.
- **The redaction row is FAIL.** Here the description is itself the evidence: the error path sends full request text, and traces hold prompts. That is the one place in Part D where the fallback data justifies a FAIL.
- **The transfer row stays with Legal.** The row gives route, model and region facts and leaves the Chapter V basis open. `inference_geo` is a residency control, not a transfer mechanism.
- **Every OPEN has an owner and a date, and the vendor row has a link and a read date.** That is what C21 and C24 check.
- **The drill separates engineering facts from legal decisions.** The clock start and the fields are engineering's. Reportability and the encryption exception are legal's.
- **The fine line carries its label.** It is a ceiling from a community copy, with the arithmetic shown.

### 1.6 Part D reference code: extend `review_lint.py`

Add this function, then add `problems += lint_incidents(text)` just before `return problems` in `lint`.

```python
CONTROL_WORDS = ("breach", "access request", "transfer", "redaction", "key", "vendor")
LOOSE_CLAIMS = ["hipaa compliant", "iso certified",
                "delete everything by disabling the key", "key revocation deletes"]
RECALL = re.compile(r"\b(?:0\.\d+|1\.0+)\b")
URL = re.compile(r"https?://\S+")


def lint_incidents(text):
    problems = []
    lower = text.lower()

    # C25 needs no table, so run it first
    for phrase in LOOSE_CLAIMS:
        if phrase in lower:
            problems.append(f"C25 loose claim: '{phrase}'")
    for line in text.splitlines():
        low = line.lower()
        if "sr 11-7" in low and "supersed" not in low:
            problems.append("C25 SR 11-7 cited without saying it is superseded")

    # C19
    headings = [l.lstrip("#").strip().lower()
                for l in text.splitlines() if l.startswith("#")]
    if not any("incidents" in h for h in headings):
        problems.append("C19 no Incidents section")
    table = find_table(parse_tables(text), ["control", "evidence", "status", "owner"])
    if table is None:
        problems.append("C19 no table with Control, Evidence, Status and Owner")
        return problems

    k, e, s, o = (column(table[0], n) for n in ("control", "evidence", "status", "owner"))
    width = max(k, e, s, o)
    rows = [r for r in table[1:] if len(r) > width]

    def row_for(word):
        for r in rows:
            if word in r[k].lower():
                return r
        return None

    # C20
    for word in CONTROL_WORDS:
        if row_for(word) is None:
            problems.append(f"C20 no row about: {word}")

    # C21
    r = row_for("transfer")
    if r is not None and (r[s].strip().upper() != "OPEN"
                          or "legal" not in r[o].lower() or not DATE.search(r[o])):
        problems.append("C21 the transfer row must be OPEN with owner Legal and a YYYY-MM-DD date")

    # C22
    r = row_for("breach")
    if r is not None and "time aware" not in r[e].lower():
        problems.append("C22 the breach row's evidence does not mention 'time aware'")

    # C23
    r = row_for("redaction")
    if r is not None and r[s].strip().upper() == "PASS" and not RECALL.search(r[e]):
        problems.append("C23 redaction PASS without a measured recall number")

    # C24
    r = row_for("vendor")
    if r is not None and not (URL.search(r[e]) and DATE.search(r[e])):
        problems.append("C24 the vendor row needs a link and a YYYY-MM-DD date")

    return problems
```

**Why it is built this way**

- **C25 runs first.** It needs no table, so a missing table cannot hide it. This is the rubric gap about early returns.
- **Rows are found by a word in the Control cell,** and only in the table that has the four columns. A sentence elsewhere about "keys" does not satisfy C20.
- **Short rows are dropped, not crashed on** (`len(r) > width`). A row with missing cells then shows up as a missing control through C20.
- **C23 reads a decimal between 0 and 1,** so `90 days` or a year does not count as a recall number. `\b0\.\d+` also accepts `0.60`.
- **C25 is blunt on purpose.** "hipaa compliant" also matches "not hipaa compliant". Reword the sentence ("HIPAA readiness arrangement: ...") rather than loosen the check. The SR 11-7 check works per line, so a line that says it is superseded passes.
- **The key row matches the first row containing "key".** Keep "key" out of other Control cells such as "Hashing keys", or the check reads the wrong row.
- **Expected results of the seeded faults** (traced by hand, not run): renaming the heading gives C19 (heading) and nothing else; deleting the transfer row gives C20 for `transfer`; PASS on the transfer row gives C21; deleting `time aware` from the evidence gives C22; PASS with evidence `done` gives C23; a vendor row with no link gives C24; "We are HIPAA compliant." gives C25 for `hipaa compliant` after lowercasing; "SR 11-7 applies to us." gives C25. Deleting the whole table gives C19 and returns without a crash. Hand-checked on the reference review above: no PROBLEM lines.

---

## Part 2 — Debug task

### Script 1 — `erase_demo.py`: erasing the document but not its chunks

**Cause.** `erase_document` removes the source text from `DOCS` but leaves its chunks in `INDEX`. Search runs on the index, so the person is still found. In a real system the chunk text and the embedding vector sit in the index and both hold the personal data.

**Fix.**

```python
def erase_document(doc_id):
    DOCS.pop(doc_id, None)
    INDEX[:] = [c for c in INDEX if c["doc_id"] != doc_id]
    print("erased", doc_id)
```

Output: `before: ['d1#0']`, `erased d1`, `documents left: ['d2']`, `after: []`. The slice assignment `INDEX[:] = ...` changes the list in place, so any other code holding a reference sees the change.

**Which review sentence it falsifies.** "Erasure removes the member from the system." It is common mistake 3: personal data in an embedding is still personal data to be erased.

**A check that catches it next time.** A deletion test that scans every store for the person's name and email, as in lab step 4, and searches after the delete. Do not test only by asking the agent: the lab showed the search can return nothing while memory and traces still hold the name.

**One more lesson.** Fixing the index does not make the claim true. Memory, traces, evaluation data, error reports and backups need the same scan.

### Script 2 — `signoff.py`: unknown treated as pass

**Cause.** `row.get("status", "PASS")` gives a missing status the value PASS. Row 3 has no status and no evidence, so it was counted as a pass. The function also has no way to say "not ready", only REJECTED or READY.

**Fix.**

```python
def verdict(rows):
    failed = [r["id"] for r in rows if r.get("status") == "FAIL"]
    if failed:
        return f"REJECTED: failing rows {failed}"
    not_ready = [r["id"] for r in rows
                 if r.get("status") != "PASS" or not r.get("evidence", "").strip()]
    if not_ready:
        return f"NOT READY: rows {not_ready} are open or have no evidence"
    return "READY FOR SIGN-OFF"
```

With the list as written: `NOT READY: rows [3] are open or have no evidence`. Row 4 set to FAIL: `REJECTED: failing rows [4]`. Row 3 as OPEN: still `NOT READY: rows [3] ...`.

**Which review sentence it falsifies.** "All checks pass", and the sign-off block that goes with it. It is common mistake 10: marking unknowns as pass. The accountability duty is to demonstrate compliance. A row with no evidence demonstrates nothing.

**A check that catches it next time.** A test that feeds the function a row with no status, and a PASS row with empty evidence, and asserts that neither gives READY. The safe default for anything unknown is OPEN, never PASS.

### Script 3 — `policy.json`: guarding the account but not the projects

**Cause.** `Action` lists only `PutAccountDataRetention`. A project can have its own mode, and the effective mode is the first non-`inherit` value of project, then account, then model default. So a project set to `aws_review` overrides an account set to `none`, and no statement stops it.

**Fix.** Only the data file needs to change. The script logic is correct for this simplified model. Put all three actions in the statement.

```json
{
    "Effect": "Deny",
    "Action": [
        "bedrock-mantle:PutAccountDataRetention",
        "bedrock-mantle:CreateProject",
        "bedrock-mantle:UpdateProject"
    ],
    "Resource": "*",
    "Condition": {
        "StringNotEquals": {
            "bedrock-mantle:DataRetentionMode": "none"
        }
    }
}
```

Output: `DENIED` for the account action with `aws_review`, `ALLOWED` for the account action with `none`, `DENIED` for `CreateProject` with `aws_review`, and `DENIED` for `UpdateProject` with `default`. The script was correct. The data file was incomplete.

**Which review sentence it falsifies.** "A policy forces retention mode `none` for the whole organisation." It is common mistake 8.

**A second gap even after the fix.** This statement uses `bedrock-mantle:` actions, so it covers the bedrock-mantle endpoint family only. The AWS page gives a separate statement labelled "Bedrock Control Plane" (no explanatory text on the page), with the actions `bedrock:PutAccountDataRetention`, `bedrock:CreateProject`, `bedrock:UpdateProject` and the key `bedrock:DataRetentionMode`:

```json
{
    "Effect": "Deny",
    "Action": [
        "bedrock:PutAccountDataRetention",
        "bedrock:CreateProject",
        "bedrock:UpdateProject"
    ],
    "Resource": "*",
    "Condition": {
        "StringNotEquals": {
            "bedrock:DataRetentionMode": "none"
        }
    }
}
```

The sentence "a policy denies any other mode" is true only if both statements are present and attached. Reading each statement as covering its own action prefix is the content team's inference from the prefixes, not stated on the AWS page. A good review names which prefix each statement covers, and says whether both are present. If only the mantle statement exists, write that `bedrock:` actions are not covered by it. (Neither statement was run by the content team. The lab's offline simulator, step 10, shows the logic with both.)

**A check that catches it next time.** A list of simulated requests that includes each action with a forbidden mode, and a test that every one is denied, as the script does. Note the limits: the real access policy is evaluated by AWS, this script handles one statement, and the sources do not show a complete policy file. A reviewer should see the real policy and, where possible, evidence from the platform that a denied request is denied. Also note the control-plane condition key is `bedrock:DataRetentionMode`, not `bedrock-mantle:DataRetentionMode`. This debug script's checker reads the `bedrock-mantle:` key only, so it cannot test the control-plane statement. The lab's step 10 simulator can.

### Script 4 (added 2026-11) — `frameworks_check.py`: an assumption reported as a pass

**Cause.** `status` returns PASS whenever the `answer` field is non-empty. For the tier and role rows, "has an answer" is not the same as "legal has confirmed it". The `confirmed` field is never read, and the `checked` date on the versions row (`None`) is never read either. The planted fault is one thing: `status` ignores the fields that say a row is unconfirmed or undated. The fix reads both.

**Fix.**

```python
def status(row):
    if row["needs_legal"] and not row["confirmed"]:
        return "OPEN"
    if row["needs_date"] and not row.get("checked"):
        return "OPEN"
    return "PASS" if row["answer"] else "OPEN"
```

Output: tier `OPEN (owner: Legal)`, role `OPEN (owner: Legal)`, audit log `PASS`, versions `OPEN (owner: Engineering)`, and `verdict: NOT READY`.

**Which review sentence it falsifies.** "Our EU AI Act tier is minimal risk." It is common mistake 15 (and mistake 16 for the missing date). The tier and the role are assumptions that legal must confirm.

**A check that catches it next time.** The linter checks C15 and C17 from the exercise: the tier and role rows must be OPEN with an owner and a date, and both pages need a read date. Also write a test that a row with an answer but `confirmed=False` never returns PASS.

### Script 5 (added 2026-11, deepening) — `breach_deadline.py`: counting from the log time, not from awareness

**Cause.** `deadline` adds 72 hours to `logged_at`, the time someone wrote the entry, and ignores `aware_at`. The log was written 31.5 hours after the team knew, so the deadline moved forward by that much. Art. 33(1) counts from when the controller "became aware". The record already held the right field. The code read the wrong one.

**Fix.**

```python
def deadline(rec):
    return rec["aware_at"] + timedelta(hours=72)
```

Output: `INC-1 due 2026-11-30 02:00:00 - LATE`. The notice went out on 2026-12-01 08:00, which is after 2026-11-30 02:00, so a late notice needs reasons for the delay. Whether the team was "aware" at 02:00 on 27 November, or later, is a fact question to settle with the privacy officer and record. The code should not decide it.

**Which review sentence it falsifies.** "We notified the authority within 72 hours." It is common mistake 19: no reliable record of when you became aware.

**A check that catches it next time.** A test with `aware_at` earlier than `logged_at` that asserts the deadline equals `aware_at` plus 72 hours. Make `aware_at` a required field in the breach log schema, and reject entries without it, like the lab's step 14 does for the Art. 33(3) fields.

### Script 6 (added 2026-11, deepening) — `erase_by_key.py`: key revocation as erasure

**Cause.** `erase_member` flips `key_enabled` and removes nothing. The notes are still stored, so the count for Mira Okafor stays at 1. The switch also locks everyone else out of their own data: Ben's note can no longer be read either. The CMEK page says revoking a key does not delete data. A disabled key cuts off decryption. It is not deletion.

**Fix.**

```python
def erase_member(name):
    STORE["items"][:] = [i for i in STORE["items"] if name.lower() not in i.lower()]
    print("erased", name)


erase_member("Mira Okafor")
print("readable items:", read_all())
print("items mentioning Mira Okafor:",
      sum("mira okafor" in i.lower() for i in STORE["items"]))
```

Output:

```text
erased Mira Okafor
readable items: ['note: Ben Ng asked about leave']
items mentioning Mira Okafor: 0
```

The key stays enabled. Disabling a key remains a separate control for a different job: cutting off a vendor's access to a whole workspace. It is approved on its own, because attaching a key is permanent.

**Which review sentence it falsifies.** "Erasure is done by disabling the key, so the data is gone." It is common mistake 23. Backups, traces and vendor-side copies need their own deletion plan too.

**A check that catches it next time.** A deletion test that scans the stored items for the person's name after "erase", as in lab step 4, with the key enabled so the scan can read them. If the test only checks that reads fail, it passes in the broken version.

---

## If you got stuck

- No clear idea where to begin the review? Do lab steps 1 to 4 on your own Project 3 first. The inventory comes from a list of every write your system makes.
- A linter check never fires? Print the parsed tables. Most bugs are in how a row is split or how a header is matched.
- Unsure whether a row is OPEN or FAIL? FAIL means you have evidence that the criterion is not met. OPEN means you do not know yet. Both need an owner, but only OPEN carries the date format the linter checks.
