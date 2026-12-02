Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.3 Debug task — six scripts that look fine and are not (Scripts 5 and 6 added 2026-11, deepening)

**Time:** 45 to 60 minutes.

**Cost:** none. Standard library only. No key, no account.

Each script below belongs to a review of a made-up system. Each looks reasonable and runs without an error. Each has one planted fault. The faults match six of the lesson's common mistakes. All names are fictional.

**Rules**

- Run each script as shown. Compare the output with the symptom.
- Find the cause yourself, fix it, and run it again. The "fixed" output is described under each script.
- Do not open `solution.md` until you have tried all six (Scripts 1 to 4, then 5 and 6).
- For each, write one sentence: what was wrong, and which review sentence it would have made false.

---

## Script 1 — `erase_demo.py`

A member asks to be erased. The script erases their document and then checks that the agent cannot find them.

```python
DOCS = {
    "d1": "Claim note for Jonas Weber, member 5521",
    "d2": "Office opening hours policy",
}

INDEX = [  # one entry per chunk of each document
    {"chunk_id": "d1#0", "doc_id": "d1", "text": "Claim note for Jonas Weber"},
    {"chunk_id": "d1#1", "doc_id": "d1", "text": "member 5521"},
    {"chunk_id": "d2#0", "doc_id": "d2", "text": "Office opening hours policy"},
]


def erase_document(doc_id):
    DOCS.pop(doc_id, None)
    print("erased", doc_id)


def search(term):
    return [c["chunk_id"] for c in INDEX if term.lower() in c["text"].lower()]


print("before:", search("weber"))
erase_document("d1")
print("documents left:", sorted(DOCS))
print("after:", search("weber"))
```

Run: `python erase_demo.py`

**Symptom**

```text
before: ['d1#0']
erased d1
documents left: ['d2']
after: ['d1#0']
```

The review says "erasure removes the member from the system". The `after:` line should be an empty list. The document is gone, yet the agent can still find the person.

**Fixed output you are aiming for:** `after: []`, and a search for `member` also returns nothing from `d1`.

---

## Script 2 — `signoff.py`

This script prints the verdict at the bottom of a review. A reviewer says: "I have never seen a signed contract. Why does the review say it is ready?"

```python
CHECKLIST = [
    {"id": 1, "criterion": "A user cannot retrieve a document outside their role",
     "status": "PASS", "evidence": "tests/test_permissions.py::test_denied"},
    {"id": 2, "criterion": "Audit log contains no email addresses",
     "status": "PASS", "evidence": "tests/test_audit_redaction.py"},
    {"id": 3, "criterion": "A processor contract with the model vendor is signed",
     "evidence": ""},
    {"id": 4, "criterion": "Erasure removes a person from the index",
     "status": "PASS", "evidence": "tests/test_delete_doc.py"},
]


def verdict(rows):
    statuses = [row.get("status", "PASS") for row in rows]
    if "FAIL" in statuses:
        return "REJECTED"
    return "READY FOR SIGN-OFF"


print(verdict(CHECKLIST))
```

Run: `python signoff.py`

**Symptom**

```text
READY FOR SIGN-OFF
```

**Fixed behaviour you are aiming for**

- With the list as written: a verdict that says the review is **not** ready, and which row is the reason.
- If you change row 4 to `"status": "FAIL"`: `REJECTED`.
- If you give row 3 `"status": "OPEN"` and no owner: still not ready.
- Only a list where every row is PASS with some evidence may print `READY FOR SIGN-OFF`.

---

## Script 3 — `policy_check.py` with `policy.json`

The company wants nobody to set a Bedrock retention mode other than `none`. The policy was written and the script simulates one Deny statement (a simplification of a real access policy). The review says: "A policy forces retention mode `none` for the whole organisation." A reviewer asks: "Does this policy really stop every other mode from being set? Show me."

`policy.json`

```json
{
    "Effect": "Deny",
    "Action": [
        "bedrock-mantle:PutAccountDataRetention"
    ],
    "Resource": "*",
    "Condition": {
        "StringNotEquals": {
            "bedrock-mantle:DataRetentionMode": "none"
        }
    }
}
```

`policy_check.py`

```python
import json
import sys


def denied(statement, action, mode):
    if statement["Effect"] != "Deny":
        return False
    if action not in statement["Action"]:
        return False
    required = statement["Condition"]["StringNotEquals"]["bedrock-mantle:DataRetentionMode"]
    return mode != required


REQUESTS = [
    ("bedrock-mantle:PutAccountDataRetention", "aws_review"),
    ("bedrock-mantle:PutAccountDataRetention", "none"),
    ("bedrock-mantle:CreateProject", "aws_review"),
    ("bedrock-mantle:UpdateProject", "default"),
]

with open(sys.argv[1], encoding="utf-8") as f:
    statement = json.load(f)

for action, mode in REQUESTS:
    print("DENIED " if denied(statement, action, mode) else "ALLOWED", action, "mode =", mode)
```

Run: `python policy_check.py policy.json`

**Symptom**

```text
DENIED  bedrock-mantle:PutAccountDataRetention mode = aws_review
ALLOWED bedrock-mantle:PutAccountDataRetention mode = none
ALLOWED bedrock-mantle:CreateProject mode = aws_review
ALLOWED bedrock-mantle:UpdateProject mode = default
```

**Fixed output you are aiming for:** the first line unchanged, the second `ALLOWED`, the third and fourth `DENIED`.
---

## Script 4 (added 2026-11) — `frameworks_check.py`

This is a fourth, separate script. It prints the status of the Frameworks table from a review. It has one planted fault, which matches a common mistake from the added AI Act material. A reviewer says: "The Frameworks rows look wrong compared with the lesson's rules."

```python
ROWS = [
    {"q": "EU AI Act tier (assumed)", "answer": "Minimal risk", "owner": "Legal",
     "needs_legal": True, "confirmed": False, "needs_date": False},
    {"q": "Our role (assumed)", "answer": "Deployer", "owner": "Legal",
     "needs_legal": True, "confirmed": False, "needs_date": False},
    {"q": "Activity logging", "answer": "evidence/audit-sample.jsonl", "owner": "Security",
     "needs_legal": False, "confirmed": True, "needs_date": False},
    {"q": "Versions and dates checked", "answer": "AI RMF 1.0, EC page", "owner": "Engineering",
     "needs_legal": False, "confirmed": True, "needs_date": True, "checked": None},
]


def status(row):
    return "PASS" if row["answer"] else "OPEN"


results = []
for row in ROWS:
    s = status(row)
    results.append(s)
    note = "" if s == "PASS" else f" (owner: {row['owner']})"
    print(f"{row['q']}: {s}{note}")

print("verdict:", "READY" if all(s == "PASS" for s in results) else "NOT READY")
```

Run: `python frameworks_check.py`

**Symptom**

```text
EU AI Act tier (assumed): PASS
Our role (assumed): PASS
Activity logging: PASS
Versions and dates checked: PASS
verdict: READY
```

**Fixed output you are aiming for:** the tier and role rows `OPEN (owner: Legal)`, the activity logging row `PASS`, the versions row `OPEN (owner: Engineering)` because its `checked` key is `None` (no read date), and `verdict: NOT READY`.

---

## Script 5 (added 2026-11, deepening) — `breach_deadline.py`

This script checks whether a regulator was told in time. A privacy officer says: "The regulator's letter counts from when we found out. Your tool says we were on time. Which of us is wrong?" The script runs without an error.

```python
from datetime import datetime, timedelta

LOG = [
    {"id": "INC-1",
     "aware_at": datetime(2026, 11, 27, 2, 0),
     "logged_at": datetime(2026, 11, 28, 9, 30),
     "authority_notified_at": datetime(2026, 12, 1, 8, 0)},
]


def deadline(rec):
    return rec["logged_at"] + timedelta(hours=72)


for rec in LOG:
    due = deadline(rec)
    late = rec["authority_notified_at"] > due
    print(rec["id"], "due", due.isoformat(sep=" "), "-", "LATE" if late else "ON TIME")
```

Run: `python breach_deadline.py`

**Symptom**

```text
INC-1 due 2026-12-01 09:30:00 - ON TIME
```

**Fixed output you are aiming for:** a due time that is exactly 72 hours after the moment the team first knew, and a verdict that agrees with the privacy officer.

---

## Script 6 (added 2026-11, deepening) — `erase_by_key.py`

A review says: "Erasure of a member is done by disabling the encryption key, so the data is gone." A security reviewer with access to the store says: "I can still see her note, and nobody else's note can be read any more." The script runs without an error.

```python
STORE = {
    "key_enabled": True,
    "items": [
        "note: Mira Okafor asked about refunds",
        "note: Ben Ng asked about leave",
    ],
}


def read_all():
    if not STORE["key_enabled"]:
        raise RuntimeError("key disabled")
    return list(STORE["items"])


def erase_member(name):
    STORE["key_enabled"] = False
    print("erased", name)


erase_member("Mira Okafor")
try:
    read_all()
except RuntimeError as e:
    print("read fails:", e)
print("items mentioning Mira Okafor:",
      sum("mira okafor" in i.lower() for i in STORE["items"]))
```

Run: `python erase_by_key.py`

**Symptom**

```text
erased Mira Okafor
read fails: key disabled
items mentioning Mira Okafor: 1
```

**Fixed output you are aiming for:** the count of items mentioning Mira Okafor is `0`, and the other member's note can still be read.

---

## When you are done

For each script (including Scripts 4 to 6, added 2026-11 and 2026-11 deepening) write:

1. The cause, in one sentence.
2. The change you made.
3. The review sentence it would have made false, and what evidence you would now attach instead.
4. A test or check that would catch the same fault next time.
