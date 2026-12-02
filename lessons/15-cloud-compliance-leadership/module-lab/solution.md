Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 15 — Reference design and key code

This is one good answer, not the only one. Where the lab allows several defensible choices, the reasoning matters more than the choice. Every number below that depends on your account or your run is an example.

Sources for facts: the `resources.md` and `lesson.md` files of topics 15.1 to 15.5 under `lessons/15-cloud-compliance-leadership/`. Code quality: learning prototype, not production.

## 1. The design in one picture

```text
company.py  (tools + synthetic claims)
    |
agent.py  run_agent(task, client, model)  <- the loop never knows the route
    ^
routes.py make_client_and_model(route) -> (client, model)
    |  "direct"  anthropic.Anthropic(),                claude-sonnet-5-5
    |  "bedrock" AnthropicBedrockMantle(aws_region),   anthropic.claude-sonnet-5
    |  "vertex"  AnthropicVertex(project_id, region),  claude-sonnet-5-5
    |  "fake"    FakeClient()                          fake-model
    |
run_routes.py -> route_evidence.json -> what-changed.md, comparison table
features.py + route_check.py (+ tests) -> redesign.md
stores.py + scan.py -> deletion test -> review.md -> review_check.py
evidence.md + qr.md -> adr/ADR-001-route-choice.md -> supersede.md
starter S12 -> proposal-review.md ; teaching-log.md
```

**Why this shape.**

- **The client is passed in.** The loop only calls `client.messages.create(...)`. Anything with that method works. So the route is one decision, made in one function. This is the 15.1 step 8 idea and the 15.2 Part 1 idea. (`15.1-claude-on-bedrock/lesson.md` section 5; `15.2-claude-on-vertex-ai/lesson.md` section 5.)
- **One config function.** Then a route change is a configuration change and the loop is not touched. (15.2 lesson section 6.)
- **Imports inside branches.** A missing extra (`anthropic[vertex]`) only breaks the Vertex route.
- **Evidence is produced by code, then written up.** The documents point to files, not to memory. That is the accountability idea in 15.3: a claim is not evidence; a file, a number or a test is.

## 2. Milestone 1 and 2

`company.py`, `agent.py`, `fake_client.py` and `routes.py` are in `starter.md` (S1 to S4). They are the reference version. The one missing file is `run_routes.py`.

```python
import json
import sys

from agent import run_agent
from company import TASK
from routes import make_client_and_model


def run_one(route):
    record = {"route": route}
    try:
        client, model = make_client_and_model(route)
        record["client_class"] = type(client).__name__
        record["model"] = model
        record.update(run_agent(TASK, client, model))
        record["ok"] = True
    except Exception as exc:
        record["ok"] = False
        record["error_type"] = type(exc).__name__
        record["error_status"] = getattr(exc, "status_code", None)
        record["error_message"] = str(exc)[:300]
    return record


if __name__ == "__main__":
    routes = sys.argv[1:] or ["fake"]
    records = [run_one(r) for r in routes]
    with open("route_evidence.json", "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)
    for r in records:
        if r["ok"]:
            print(f'{r["route"]}: ok, turns={r["turns"]}, stops={r["stop_reasons"]}, '
                  f'in={r["input_tokens"]}, out={r["output_tokens"]}')
        else:
            print(f'{r["route"]}: FAILED {r["error_type"]} {r["error_message"]}')
```

**Reasoning**

- A failed route becomes a record, not a crash. A failure is evidence too (the lab asks for real error texts).
- The error message is cut to 300 characters. You still read it for secrets before you paste it anywhere.
- The file is in `.gitignore`. It holds model IDs and error texts, which you may not want to publish.
- It records tokens, not money. No price was verified in the topics.

**Expected on the fake route**

```text
fake: ok, turns=3, stops=['tool_use', 'tool_use', 'end_turn'], in=300, out=60
```

**What had to change, per route (the 15.1 and 15.2 list in short)**

| | direct | Bedrock (mantle) | Vertex (Google managed) |
|---|---|---|---|
| Client | `Anthropic()` | `AnthropicBedrockMantle(aws_region=...)` | `AnthropicVertex(project_id=..., region=...)` |
| Secret or login | `ANTHROPIC_API_KEY` | AWS credentials or `AWS_BEARER_TOKEN_BEDROCK` | Google login (ADC), no Anthropic key (team inference) |
| Region | none | required | `region` also picks the endpoint type |
| Model ID | plain | `anthropic.` prefix | plain for 4.6 and later |
| Before the first call | key exists | model access on, IAM permission | API on, model enabled, role with `aiplatform.endpoints.predict` |
| Loop, tools, stop reasons | unchanged | unchanged (a claim to test, and you tested it) | unchanged (inference, tested) |

**Deliberate break: why it is useful.** A direct-API model ID on Bedrock, a missing Region, or a leftover `AWS_BEARER_TOKEN_BEDROCK` (it takes priority over the AWS credential chain) are the most likely mistakes when moving an agent. Seeing the real text once means you recognise it in a live incident. The lessons did not verify the error wording, so your pasted text is the first record.

**Paper route.** If you could not reach a route, the paper record is still valid. Mark every cell "paper". The cost is that nothing proves access works. Say so in the ADR confidence line.

## 3. Milestone 3 — feature check

`features.py` is in `starter.md` (S5). The checker:

```python
from features import SUPPORTED, UNSUPPORTED

KNOWN = SUPPORTED | set().union(*UNSUPPORTED.values())


def gaps(wanted, route):
    if route not in UNSUPPORTED:
        raise ValueError(f"Unknown route: {route!r}")
    unknown = [f for f in wanted if f not in KNOWN]
    if unknown:
        raise ValueError(f"Unknown feature names: {unknown}")
    return sorted(f for f in wanted if f in UNSUPPORTED[route])
```

```python
import pytest

from features import FINAL_FEATURES, WANTED
from route_check import gaps


def test_bedrock_flags_files_and_web_search():
    assert gaps(["tool_use", "files_api", "web_search"], "bedrock") == ["files_api", "web_search"]


def test_vertex_flags_files_but_allows_web_search():
    assert gaps(["tool_use", "files_api", "web_search"], "vertex") == ["files_api"]


def test_direct_has_no_gaps():
    assert gaps(WANTED, "direct") == []


def test_final_design_has_no_bedrock_gaps():
    # Evidence for checklist row 6 and QR-2.
    assert gaps(FINAL_FEATURES, "bedrock") == []


def test_typo_is_rejected():
    with pytest.raises(ValueError):
        gaps(["files_apii"], "bedrock")


def test_unknown_route_is_rejected():
    with pytest.raises(ValueError):
        gaps(["tool_use"], "azure")
```

**Reasoning**

- A typo that quietly counts as "supported" is the worst failure of this tool. It would pass a feature the route lacks. So unknown names raise.
- The direct set is empty by inference. The comment in `features.py` says so. A reader should not mistake an inference for a direct-API statement.
- The lists are checked line by line because they differ: web search is the one listed difference between the two clouds. (15.2 lesson mistake 11.)

**Result for the six wanted features**

| Route | Gaps |
|---|---|
| direct | none |
| Bedrock | `files_api`, `message_batches`, `web_search` |
| Vertex | `files_api`, `message_batches` |

**`redesign.md` (Bedrock case)**

| Gap | Nice-to-have? | Redesign |
|---|---|---|
| Files API | yes | Drop for now. If PDFs matter, read them in your own code and send text. That is a client-side change and keeps the data path in your control. |
| Web search | yes | Drop, or rebuild as a client tool your code runs against a source the company approves. Check the retention and processor effect of any new outside service. |
| Message Batches | yes | Run the overnight job as a loop of normal calls. Cost and rate limits then need watching. |

The three must-haves (tool use, prompt caching, structured outputs) are on the supported list for both clouds. So the gaps do not block the must-haves. They change the nice-to-haves.

## 4. Milestone 4 — the review

### 4.1 Code: scan and erase

```python
import json
from datetime import datetime, timezone

import stores


def all_stores():
    return {
        "DOCUMENTS": stores.DOCUMENTS,
        "INDEX": stores.INDEX,
        "MEMORY": stores.MEMORY,
        "TRACES": stores.TRACES,
        "AUDIT": stores.AUDIT,
        "EVAL_SET": stores.EVAL_SET,
        "ERROR_REPORTS": stores.ERROR_REPORTS,
    }


def find_text(terms):
    lowered = [t.lower() for t in terms]
    found = []
    for name, store in all_stores().items():
        blob = json.dumps(store).lower()
        if any(t in blob for t in lowered):
            found.append(name)
    return found


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def erase_document(doc_id):
    """The naive delete: the document and its chunks only."""
    stores.DOCUMENTS.pop(doc_id, None)
    stores.INDEX[:] = [c for c in stores.INDEX if c["doc_id"] != doc_id]


def erase_subject(doc_ids, terms):
    """Erase the documents and every record that quotes the person."""
    for doc_id in doc_ids:
        erase_document(doc_id)
    lowered = [t.lower() for t in terms]

    def quotes(item):
        blob = json.dumps(item).lower()
        return any(t in blob for t in lowered)

    stores.TRACES[:] = [t for t in stores.TRACES if not quotes(t)]
    for notes in stores.MEMORY.values():
        notes[:] = [n for n in notes if not quotes(n)]
    stores.EVAL_SET[:] = [e for e in stores.EVAL_SET if not quotes(e)]
    stores.ERROR_REPORTS[:] = [e for e in stores.ERROR_REPORTS if not quotes(e)]
    # The audit record holds ids only, and records that the erasure happened.
    stores.AUDIT.append({"ts": _now(), "actor": "system", "action": "erase_subject",
                         "doc_ids": list(doc_ids)})
```

```python
import scan
import stores

print("before:", scan.find_text(stores.TERMS))
scan.erase_document("d-claim-77")
print("after document delete:", scan.find_text(stores.TERMS))
scan.erase_subject(["d-claim-77"], stores.TERMS)
after = scan.find_text(stores.TERMS)
print("after full erasure:", after)
print("RESULT:", "PASS (7 stores scanned)" if not after else "FAIL")
```

**Expected output**

```text
before: ['DOCUMENTS', 'INDEX', 'MEMORY', 'TRACES', 'EVAL_SET', 'ERROR_REPORTS']
after document delete: ['MEMORY', 'TRACES', 'EVAL_SET', 'ERROR_REPORTS']
after full erasure: []
RESULT: PASS (7 stores scanned)
```

**Reasoning, and the limits you must write down**

- The scan reads the stores, not the agent. A search after the naive delete would return nothing, so a test that only asks the agent says "gone" while four stores still hold the name. (15.3 lab step 4.)
- `AUDIT` is clean because it holds ids only. The id `d-claim-77` could point back to a person, so it is pseudonymous, not anonymous. Ask legal. (15.3 lesson section 3.1 and Example 1.)
- The fix drops whole evaluation entries. That loses a test case. A real system may redact instead of drop. That is a choice for the owner. Write it as an open item.
- The scan covers 7 stores. Backups and the vendor side are not in the code. A PASS here says nothing about them, so checklist row 3 stays OPEN.
- `json.dumps` escapes non-ASCII text. The synthetic names are ASCII. A real scan must handle other spellings. That is a limit to write down.

Access check:

```python
import re

import stores


def _words(text):
    return {w for w in re.findall(r"\w+", text.lower()) if len(w) > 3}


def search(user_id, question):
    allowed = set(stores.ROLES.get(user_id, []))
    wanted = _words(question)
    return [c for c in stores.INDEX
            if allowed & set(c["roles"]) and wanted & _words(c["text"])]


def test_underwriting_user_is_refused_claim_text():
    q = "What is the status of the claim from Tomas Varga?"
    assert search("u_ben", q) == []
    assert search("u_ana", q) != []
```

### 4.2 Checker for the review

```python
import re
import sys

STATUSES = {"PASS", "FAIL", "OPEN"}
DATE = r"\d{4}-\d{2}-\d{2}"


def check(text):
    problems = []
    rows = []
    for line in text.splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 5 and cells[0].isdigit():
            rows.append(cells)
    if not rows:
        problems.append("no checklist rows found")
    for num, _criterion, status, evidence, owner in rows:
        if status not in STATUSES:
            problems.append(f"row {num}: status must be PASS, FAIL or OPEN, got {status!r}")
        if status == "PASS" and not evidence:
            problems.append(f"row {num}: PASS with no evidence")
        if status == "OPEN":
            has_date = re.search(DATE, owner) is not None
            has_owner = re.search(r"[A-Za-z]", re.sub(DATE, "", owner)) is not None
            if not (has_date and has_owner):
                problems.append(f"row {num}: OPEN needs an owner and a date YYYY-MM-DD")
    if "reject if:" not in text.lower():
        problems.append("no 'Reject if:' line")
    return problems


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        found = check(f.read())
    for p in found:
        print("PROBLEM:", p)
    sys.exit(1 if found else 0)
```

**Reasoning.** It checks shape, not truth. It cannot tell whether your tier assumption is sensible. That is for legal and for the rubric. But it makes the two cheapest lies impossible: a PASS with nothing behind it, and an unknown with no owner. The checklist table is the only 5-column table whose first cell is a number, so inventory and frameworks tables are skipped.

### 4.3 The review, in reference form (fragments)

Dates and owners are examples. Use your own.

**0. Frameworks**

| Question | Answer | Status | Owner |
|---|---|---|---|
| EU AI Act tier (assumed) | Minimal or transparency risk. It answers staff questions and adds notes. It makes no payout decision. | OPEN | Legal, 2026-12-03 |
| Our role (assumed) | Deployer of a vendor model. | OPEN | Legal, 2026-12-03 |
| Users told they talk to a machine? | No user interface in this lab, so no banner. | OPEN | Engineering, 2026-12-10 |
| Activity logging | Audit sample, ids only. | PASS | Security |
| Versions and dates checked | AI RMF 1.0, under revision per NIST. EC page read 2026-11-26 (use your real date). | PASS | Engineering |

| AI RMF function | Where it lands |
|---|---|
| Govern | Owners, dates and the Reject-if line (sections 0 and 10) |
| Map | System, data flow, inventory (sections 1 and 2) |
| Measure | Access test, audit sample, deletion scan, feature check (sections 6 to 8) |
| Manage | Conflicts, open items, retention and residency lines (sections 5 and 9) |

Reasoning: the tier and role are assumptions with an owner, because the EC page says the tier depends on the use and which role a company holds depends on the facts. The AI RMF is voluntary and the AI Act is a law, so the table never says "NIST requires". No NIST AI 600-1 risk is listed, because the 15.3 lesson could not read it. (15.3 lesson sections 3.8 and 3.9.)

**2. Data inventory (fragment)**

| Field | Personal data? | Source | Purpose | Stored in | Who can read | Retention | Deletion method |
|---|---|---|---|---|---|---|---|
| Claim text | Yes (name, email, claim facts) | Claim export | Answer staff questions | `DOCUMENTS`, `INDEX` (chunk + embedding) | `claims` role | PROPOSED 12 months after claim closes, owner to confirm | Delete by `doc_id` in both, then scan |
| Note text | Yes if staff type names. Possibly health data (legal to decide) | `add_claim_note` | Case history | Claim system, traces | Claims staff | OPEN: owner to set | OPEN |
| Memory entry | Yes (it repeats the question) | Agent memory | Personalise | `MEMORY` | The user | PROPOSED 90 days | Delete by `user_id` |
| Run trace | Yes (prompt quotes claim text) | Tracing | Debugging | `TRACES` | Engineers | OPEN: tracing tool default unknown | Drop or redact entry |
| Audit record | No by design (ids only); legal to confirm pseudonymised ids | Audit logger | Accountability | `AUDIT` | Security | OPEN: owner to set | Not deleted before the period ends |
| Evaluation set | Yes if built from real questions (here synthetic) | `EVAL_SET` | Testing | Repo | Engineers | PROPOSED: use synthetic only | Remove entry or redact |
| Error reports | Yes (an email in an error) | Error handler | Debugging | `ERROR_REPORTS` | Engineers | OPEN | Remove entry |
| Backups | Yes, a copy of the above | Backup job | Recovery | Unknown | Admins | OPEN | OPEN |
| Vendor side | Yes (prompts and outputs) | Model call | Inference | Per route (section 5) | Per route | OPEN per route | Per route |

Reasoning: one row per data type, not per system. A reason sits next to every "Yes". Retention is PROPOSED with a number, or OPEN. The review never says "the law requires". The note text row raises Art. 9(1): data concerning health is special-category data, and its exceptions were not read in 15.3, so legal decides. (15.3 resources section 2.)

**4 and 5. Processors, retention and residency by route**

| | Direct | Bedrock | Vertex (Google managed) |
|---|---|---|---|
| Processor | Anthropic | AWS | Google Cloud |
| Retention for claim text | Conversation content is not retained by default, except Covered Models (30-day). Legacy ZDR is requested through Anthropic sales and enabled per organization. A flagged session may be kept up to 2 years even with ZDR. Files API and Batch are not eligible for ZDR. OPEN: no arrangement known. | A retention mode per Region, per account or project: `none`, `default`, `aws_review`, `provider_data_share` (legacy) and `inherit`. Effective mode is the first non-`inherit` of project, account, model default. The model's `allowed_modes` decide. OPEN until the effective mode is read for the Region and project in use. | The lessons give no Vertex retention figures. Request-response logging is something you turn on to log prompts. Inference metadata logging holds counts, latency and errors only. OPEN: owner cloud team. |
| Model choice effect | `claude-sonnet-5-5` is not on the Covered Models list in the retention page. | Covered Models are Claude Fable 5, 5.1 and 5.2 on Bedrock. Not our model. | Not stated. OPEN. |
| Inference geography | `inference_geo` is `"global"` or `"us"` only. No EU value is listed, so EU cannot be evidenced. Ask the vendor. OPEN. | Global (any region) or Regional (one region, 10% premium). An inference profile routes across a geography (US, EU, JP, AU). The AWS page lists cross-region profiles as a runtime feature. Verify with the cloud team. OPEN. | `"eu"` multi-region stays in that geography, 10% premium on 4.5 and later. Multi-region supports Claude 4.7 and later. Whether our model is offered there is not checked. OPEN. |
| Storage geography | Workspace geo is `"us"` only and cannot be changed. | Not shown in the topics. OPEN. | Not shown in the topics. OPEN. |

Reasoning:

- The processor line changes with the route. Writing "Anthropic is the processor" for a Bedrock run is a wrong claim. (15.3 mistake 6.)
- Inference geography and storage geography are two lines. The per-request `inference_geo` does not say where data is stored at rest. (15.3 mistake 7.)
- Under Legacy ZDR the API does not block a "Not eligible" feature. So "the API accepted it" is not evidence of zero retention.
- Control evidence for Bedrock: both printed Deny statements (`bedrock-mantle:` and `bedrock:`), with their `DataRetentionMode` conditions, are needed before you claim the organisation is locked to `none`. That each covers its own endpoint family is team inference to confirm with the cloud team. (15.3 lesson Example 4.)
- Everything vendor-side is OPEN, with an owner and a date. That is correct. The topics did not check any contract, account setting or Vertex retention page.

**9. Conflict paragraph (example)**

An erasure request pulls toward deleting every record about a person. The audit-log guidance from 10.7 says logs must not be destroyed before their retention period ends and must not be kept beyond it. Today the audit record holds ids only and records that an erasure happened, so it holds no name to erase. Whether pseudonymised ids count as personal data, and whether any exception to erasure applies, are legal decisions. Question for the compliance owner: what retention period applies to the audit record, and does it override an erasure request for the ids it holds?

**10. Checklist (reference)**

| # | Criterion | Status | Evidence | Owner and date |
|---|---|---|---|---|
| 1 | A user cannot retrieve a document outside their role | PASS | `test_underwriting_user_is_refused_claim_text`, run 2026-11-26 | Engineering |
| 2 | The audit store holds no names or emails | PASS | scan output: `AUDIT` absent from the found list | Security |
| 3 | Erasing a person removes them from every store | OPEN | Scan of 7 stores passes. Backups and vendor side not tested. | Cloud team, 2026-12-03 |
| 4 | Vendor retention matches company policy on the chosen route | OPEN | Effective mode or arrangement not read | Compliance, 2026-12-03 |
| 5 | Claim data is processed in an EU geography | OPEN | No evidence yet for any route | Cloud team, 2026-12-03 |
| 6 | The chosen route supports every feature the final design uses | PASS | `test_final_design_has_no_bedrock_gaps` (`FINAL_FEATURES` in `features.py`, S5), run 2026-11-26 | Engineering |
| 7 | Pseudonymised audit ids acceptable | OPEN | Legal question | Legal, 2026-12-03 |
| 8 | AI Act tier and role confirmed | OPEN | Assumptions in section 0 | Legal, 2026-12-03 |
| 9 | No secret in the repository | PASS | Folder search saved as `evidence/secret-search.txt` | Engineering |

Reject if: any FAIL remains, or any OPEN item has no owner and date, or any PASS has no evidence.

Reasoning: no row is a bare PASS. Unknowns are OPEN with an owner and a date. If the deletion scan had failed, row 3 would be FAIL. A review with a real FAIL or OPEN is more useful than one with only passes. (15.3 lesson Example 1.)

## 5. Milestone 5 — the decision record

### `qr.md`

| ID | Pillar | Requirement (testable) | Evidence | Drives |
|---|---|---|---|---|
| QR-1 | Reliability | Every agent run stops after at most 10 turns and reports the stop reason. | E1: `MAX_TURNS`, `route_evidence.json` | ADR-001 |
| QR-2 | Security | The chosen route supports every feature in the final design (`gaps(...) == []`). | E2: pytest | ADR-001 |
| QR-3 | Security | After an erasure, a scan of every listed store finds the test person nowhere. | E4: scan output | ADR-001 |
| QR-4 | Operations | Every run record shows route, model, turns and tokens. | E1 | ADR-001 |
| QR-5 | Security | Claim data is processed in an EU geography. | ASSUMED, not evidenced | ADR-001 |
| QR-6 | Cost | Cost per run is measured from cloud billing. | ASSUMED, not measured | ADR-001 |

### `adr/ADR-001-route-choice.md`

```markdown
# ADR-001: Run the claims assistant on Amazon Bedrock (mantle endpoint) and drop web search, the Files API and Message Batches for now

Status: Accepted
Confidence: Medium

## Context and Problem Statement
Northgate's claims assistant looks up claim status and adds notes. It must run
inside a regulated company that already uses AWS for identity, billing and logs.
Which route should it use to reach Claude: direct, Bedrock or Vertex?

## Decision Drivers
- Company: identity, billing and logs stay in AWS (made-up policy).
- QR-5: claim data is processed in an EU geography (not yet evidenced on any route).
- QR-2: the route supports every feature in the final design.
- QR-3 and QR-4: deletion and run records we can test.
- Must-have features: tool use, prompt caching, structured outputs.

## Considered Options
1. Direct Claude API.
2. Amazon Bedrock, mantle endpoint (`AnthropicBedrockMantle`).
3. Google Cloud Vertex AI (`AnthropicVertex`, `region="eu"`).

## Decision Outcome
Chosen: option 2.
- All three must-haves are supported on Bedrock (E2). The gaps (Files API, web
  search, Message Batches) hit only nice-to-haves.
- Identity, billing and logs stay in AWS. No new vendor account is needed.
- Option 1 lists only `"global"` and `"us"` as inference geographies, so an EU
  requirement cannot be evidenced there. Its processor is also Anthropic, outside
  the company's AWS contracts.
- Option 3 keeps web search and offers an `"eu"` multi-region endpoint. It needs a
  second cloud for a small analytics team's project (assumed). It still lacks the
  Files API and Message Batches (E3), so its one advantage is web search.

### Consequences
- Good: all must-haves covered; one cloud for identity, billing and logs.
- Bad: web search must be rebuilt as a client tool or dropped. Effort: ASSUMED.
- Bad: no Files API or Message Batches. Overnight work runs as normal calls.
- Bad: the Anthropic Usage and Cost endpoints are not available. Cost comes from
  AWS billing. Cost per run is not measured yet (QR-6, ASSUMED).
- Bad: EU geography and the effective retention mode are OPEN (review rows 4, 5).
- Note: AWS recommends the bedrock-runtime endpoint for most new applications.
  We chose mantle for the smallest change from the 2.2 loop. Guardrails exist on
  runtime only. This part is worth revisiting.

### Confirmation
Re-run the QR-2 tests on every release. Reopen this decision if: web search or the
Files API becomes a must-have; the cloud team cannot confirm an EU path for the
chosen model; or compliance sets a retention rule the effective Bedrock mode
cannot meet.

## Pros and Cons of the Options
### Direct (option 1)
- Good: every feature, fastest setup, no region to choose.
- Bad: no EU inference value is listed; identity and billing outside AWS.
### Vertex (option 3)
- Good: web search supported; `"eu"` endpoint stays in that geography.
- Bad: second cloud; 10% premium on `"eu"` for 4.5 and later; model availability
  in `"eu"` not checked.

## More Information
route_evidence.json, route_check tests, review.md, qr.md, evidence.md.
```

**Reasoning**

- **The title is the decision, and what was given up.** A reader of the log learns both without opening the file.
- **Three real options, with the reason each lost.** A record with one option is a justification, not a decision.
- **Medium confidence.** The EU path, the retention mode and the cost were not checked. Low confidence is allowed and useful. High would be false certainty.
- **The bad consequences are sourced.** They come from the feature gap, the unavailable Usage and Cost endpoints, and the two-endpoint disagreement. (15.1 lesson sections 3.9, 6 and 7.)
- **Confirmation gives triggers.** They are concrete events, not "if things change".
- **Another route is defensible.** If the company had no AWS presence and web search were a must-have, Vertex could win. The test of a good answer is that the options, the evidence and the reopen trigger line up with the lab's files.

### `supersede.md` (example)

Event: the business makes web search a must-have, and the Bedrock gap is still listed. The team writes ADR-004 (the next free number; numbers are not reused). Its status is Accepted. It says "Supersedes ADR-001". The only change to ADR-001 is its status line, which becomes "Superseded by ADR-004". The decision text of ADR-001 is not edited, so the log still shows why it was made.

## 6. Milestone 6 — the proposal review and teaching

### The six planted flaws in the proposal

| # | Flaw | Why it is a flaw | Where the lab shows it |
|---|---|---|---|
| 1 | "Same API, so we only change the model ID" | The client class, the Region, the credentials, the `anthropic.` prefix and the console model access and IAM permission all change. "Same shape" is a claim to test. | M2, what-changed.md |
| 2 | A lead agent and three subagents for fixed steps | The steps never change, so a fixed chain fits. Multi-agent adds cost and coordination. Use the simplest design that works. | M5 options, 15.4 and 15.5 |
| 3 | Files API, web search and Message Batches on Bedrock | All three are unsupported on Bedrock. The design cannot run. | M3 |
| 4 | A long-term bearer token in `.env` in the repository | Long-term tokens are for exploration only. A token in a repo file is a secret in a file. A role with temporary credentials is the preferred path. A set bearer token also overrides role credentials. | M0, M2 |
| 5 | "Zero data retention, so the vendor keeps nothing" | On Bedrock the processor is AWS. Retention is a mode per Region and account or project, and the model's `allowed_modes` decide. Zero retention has exceptions. Nothing was checked. | M4 |
| 6 | "Ship when the demo looks good" | One demo is one run. There is no evaluation plan. | M5 QRs |

### Reference review

```text
Review of "Move the claims assistant to Amazon Bedrock"

Good: the steps (look up, add note, reply) are stated clearly. That makes the
design easy to reason about, and a move to one cloud has a real business reason.

Required: Please check the claim "we only change the model ID". The client class,
the Region, the credentials, the model ID prefix, model access in the console and
an IAM permission all change. Which of these did you test? Why: the docs say the
request shape is the same, but that is a claim to test, and the access gates are
new.

Required: The Files API, web search and Message Batches are listed as not supported
on Bedrock. How will the design work without them? Why: as written the design
cannot run. Dropping them or rebuilding them as client tools are the options.

Required: Please remove the token from .env in the repository and use a role with
temporary credentials. Why: a secret must not be in a file. Long-term tokens are
meant for exploration only, and a set bearer token takes priority over role
credentials, which hides a correct role.

Required: What does the lead agent decide that code could not? The steps are always
the same. Why: if the answer is nothing, a fixed chain is simpler, cheaper and
easier to test.

Required: Please say which retention mode applies and how you read it. Why: on
Bedrock AWS is the processor and retention is a mode set per Region and account or
project. "The vendor keeps nothing" is the weakest sentence in a data-handling
review. Who owns this question?

Required: Please add an evaluation plan before shipping. Start small, with about
20 real questions, and judge outcomes. Why: "the demo looks good" is one run.

Optional: Consider capping the loop at a set number of turns and saying who
approves a note before it is saved.

FYI: a published figure puts multi-agent token use at about 15 times a chat.
Worth measuring your own number.

Verdict: not ready to build. Top changes: (1) remove the token, (2) design for
the features Bedrock supports, (3) an evaluation plan. Happy to talk through any
of these.
```

**Reasoning**

- "Good:" comes first. People learn from what they do well.
- Each Required comment asks a question and gives a reason. The reason is a fact from the lab or a principle, never a taste.
- No comment names the author. No comment rewrites the design. The author fixes it.
- There are six Required comments for six flaws. In a real review you might drop one to Optional if you found the author had a reason. The point is that the author can tell required changes from suggestions.
- The Optional and FYI comments separate what is not required.
- The verdict puts the three most important changes first.
- The 15x figure is Anthropic's own data on Anthropic's system. It is named as published, not as yours.

### `teaching-log.md` (example, with made-up content)

```text
Pattern taught:  Prompt chaining (is the claims task a chain or an agent?)
Listener:        A colleague who has used chat tools but not built a loop
Diagram:         Three boxes: look up claim -> add note -> write reply, with a
                 check after the first box
Tiny example:    The claims task, in three sentences
Restated:        "A chain is steps in a fixed order that my code runs."
New question:    "Would you use a chain for 'find out why this claim is delayed'?"
Their answer:    "Yes." (Weak: the steps are not known in advance.)
Got wrong:       Thought a chain cannot call tools. Thought an agent is always better.
Revision items:  Add one sentence to the guide: a chain's steps are fixed, but each
                 step may call tools. Add a "when not to use" line to the entry.
Stand-in?:       No (a real person).
```

Reasoning: "what they got wrong" is the most useful line. It points at a weak sentence in your own guide. If you used a stand-in, write that in the log and say it is a weaker substitute.

## 7. Common wrong turns

- **Treating the fake route as proof of access.** It proves the loop is independent of the route. It cannot prove Bedrock or Vertex access works.
- **A feature check with no typo guard.** A misspelled feature name passes as supported.
- **Counting a naive delete as an erasure.** The name stays in memory, traces, the evaluation set and error reports.
- **Writing "the vendor keeps nothing".** Route, model and each feature change the answer. Flagged sessions may be kept, and the law may require retention.
- **Naming the wrong processor.** On Bedrock and Google-managed Claude the cloud provider is the processor.
- **One line for residency.** Inference geography and storage geography are two lines.
- **A decision record that hides the bad consequences or has one option.**
- **Putting a token in a file, even as a placeholder.** The lab's `.env` token is a placeholder. A real one would be a leak.
- **Marking unknowns PASS.**
