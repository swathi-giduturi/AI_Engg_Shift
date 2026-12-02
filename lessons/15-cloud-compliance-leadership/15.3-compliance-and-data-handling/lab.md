Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.3 Guided lab — find where the personal data went, then prove it is gone

**What you build:** a tiny synthetic stand-in for Project 3 with the same kinds of store (documents, vector index, memory, traces, audit log). You scan it for one fake person, run a deletion test that fails, fix it, and turn what you saw into inventory rows and sign-off checklist lines with evidence.

**Time:** about 60 to 90 minutes for steps 0 to 13, plus about 60 minutes for steps 14 to 20 (added 2026-11, deepening).

**Code quality:** learning prototype, not production. The stand-in is deliberately crude.

**This is engineering guidance, not legal advice.** Every legal point in your notes gets an owner (legal or the privacy officer).

**Cost.** Steps 0 to 8 and steps 10 to 13 are free: no account, no API key, no network (steps 11 and 12, added 2026-11, need you to read two public web pages). Steps 14 to 20 (added 2026-11, deepening) are also free, offline and standard library only; step 20 asks you to open public pages. Step 9 is optional. It makes one short Claude API call, which costs very little (a handful of tokens). The content team did not check current prices. US-only inference costs 1.1 times the normal price. If you skip step 9, nothing else in this lab changes.

**Real Project 3 or the stand-in?** The lab uses a stand-in on purpose. It works whether or not your 12.2 build is in a usable state. At the end you repeat the idea on your own Project 3 (see "Finish").

**Synthetic data only.** Every name and email below is made up. The email domain `example.test` is reserved for examples. Never paste real personal data into this lab.

---

## Step 0 — Setup

**Do this**

1. Check Python (3.10 or later is fine).

   ```bash
   python3 --version
   ```

2. Make a working folder in your own practice or projects directory, not inside the lessons folder. Keep your code and notes apart from the lesson files.

   ```bash
   mkdir -p ~/practice/15.3-lab && cd ~/practice/15.3-lab
   ```

   Any folder outside the curriculum is fine. Use a different path if you prefer.

   A virtual environment is not needed for steps 1 to 8, because they use only the standard library. Step 9 needs one install, described there.

3. Create an empty file called `review_fragment.md`. You fill it in as you go.

**You should see:** a Python version, and an empty folder with one empty file.

**Why:** the review is a document. The code in this lab only produces evidence that goes into it.

---

## Step 1 — Type the stand-in system

**Do this.** Create `mock_p3.py`.

```python
"""A tiny synthetic stand-in for Project 3. Learning prototype. Synthetic data only."""
import json
import re
from datetime import datetime, timezone

ROLES = {"u_ana": ["support"], "u_ben": ["hr"]}

DOCUMENTS = {}   # doc_id -> {"text": ..., "roles": [...]}
INDEX = []       # one entry per chunk (stands in for chunks + embeddings)
MEMORY = {}      # user_id -> list of notes
TRACES = []      # one entry per agent run
AUDIT = []       # one entry per action, pseudonymised ids only


def reset():
    DOCUMENTS.clear()
    INDEX.clear()
    MEMORY.clear()
    TRACES.clear()
    AUDIT.clear()


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def ingest(doc_id, text, roles):
    DOCUMENTS[doc_id] = {"text": text, "roles": roles}
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for i, line in enumerate(lines):
        INDEX.append({"chunk_id": f"{doc_id}#{i}", "doc_id": doc_id,
                      "text": line, "roles": roles})


def _words(text):
    return {w for w in re.findall(r"\w+", text.lower()) if len(w) > 3}


def search(user_id, question):
    allowed = set(ROLES.get(user_id, []))
    wanted = _words(question)
    return [c for c in INDEX
            if allowed & set(c["roles"]) and wanted & _words(c["text"])]


def ask(user_id, question):
    hits = search(user_id, question)
    answer = " | ".join(c["text"] for c in hits) or "No permitted document matches."
    TRACES.append({"ts": _now(), "user_id": user_id, "question": question,
                   "chunk_ids": [c["chunk_id"] for c in hits], "answer": answer})
    MEMORY.setdefault(user_id, []).append({"note": f"last question: {question}"})
    AUDIT.append({"ts": _now(), "actor": user_id, "action": "ask",
                  "doc_ids": sorted({c["doc_id"] for c in hits})})
    return answer


def erase_document(doc_id):
    DOCUMENTS.pop(doc_id, None)
    INDEX[:] = [c for c in INDEX if c["doc_id"] != doc_id]
    AUDIT.append({"ts": _now(), "actor": "system", "action": "erase_document",
                  "doc_ids": [doc_id]})


def stores():
    return {"DOCUMENTS": DOCUMENTS, "INDEX": INDEX, "MEMORY": MEMORY,
            "TRACES": TRACES, "AUDIT": AUDIT}


def find_text(terms):
    """Names of the stores whose content contains any of the terms."""
    found = []
    for name, store in stores().items():
        blob = json.dumps(store).lower()
        if any(t.lower() in blob for t in terms):
            found.append(name)
    return found
```

Create `seed.py`.

```python
import mock_p3 as p3

QUESTION = "What happened with Mira Okafor?"
TERMS = ["Mira Okafor", "mira.okafor@example.test"]


def seed():
    p3.reset()
    p3.ingest(
        "t118",
        "Ticket 118 was opened by Mira Okafor.\n"
        "Her email is mira.okafor@example.test.\n"
        "The refund was approved on Monday.",
        ["support"],
    )
    p3.ingest("hr7", "Staff receive 25 days of leave per year.", ["hr"])
    p3.ask("u_ana", QUESTION)   # a support user asks: allowed
    p3.ask("u_ben", QUESTION)   # an HR user asks: refused by role
```

**You should see:** nothing yet. You only created files.

**Note:** the mock's audit fields (`ts`, `actor`, `action`, `doc_ids`) are simplified from the 10.7 lesson, which uses event, tool name, args summary and approver fields with a hash chain. The point here is only that the log holds ids, not names.

**Why:** the stand-in has the same stores as Diagram 1 in the lesson, except backups, evaluation data, error reports and the vendor's side. You will add those as inventory rows by hand in step 3, because the mock has no code for them.

---

## Step 2 — Run it and look at every store

**Do this.** Create `demo.py`.

```python
import mock_p3 as p3
from seed import seed, QUESTION

seed()
for name, store in p3.stores().items():
    print(name, len(store))

print("support user:", p3.search("u_ana", QUESTION) and "got chunks")
print("hr user:", p3.ask("u_ben", QUESTION))
```

Run `python demo.py`.

**You should see:**

```text
DOCUMENTS 2
INDEX 4
MEMORY 2
TRACES 2
AUDIT 2
support user: got chunks
hr user: No permitted document matches.
```

**Why:** the HR user is refused by the role check, so the permission control works. That is evidence for checklist line 1 later. But look at the counts: two runs wrote to `MEMORY`, `TRACES` and `AUDIT`, even for the HR user who got nothing. Every question leaves a record in more than one place.

---

## Step 3 — Write the data inventory rows

**Do this.** In `review_fragment.md`, write a table with these columns: Field, Personal data?, Source, Purpose, Stored in, Who can read, Retention, Deletion method. Add one row for each of the five stores, as a data type (for example "Ticket text", "Run trace"), not as a system name. Then add four rows for places the stand-in does not show but a real Project 3 would have: backups, evaluation datasets, error reports, and what the model vendor keeps.

Rules for your rows:

- "Personal data?" says Yes or No and gives a reason in brackets.
- Retention starts with `PROPOSED` plus a number, or with `OPEN` if you cannot know.
- You cannot know the vendor's retention for an unnamed route. Write `OPEN`.

**You should see (check yourself):** the ticket text row says Yes (name and email) and lives in two stores, `DOCUMENTS` and `INDEX`. The memory note row says Yes (it repeats the question, which names a person). The trace row says Yes. The audit row says "pseudonymised ids only" and, because pseudonymised data can still be attributed with extra information, asks legal to confirm. The four rows you added all have `OPEN` retention.

**Why:** a reviewer thinks in data types, because the record of processing is organised by categories of personal data. The stand-in's memory store is the one people miss: the personal data got in through a question, not through a document.

---

## Step 4 — Scan every store for one person

**Do this.** Create `deletion_test.py`.

```python
import mock_p3 as p3
from seed import seed, QUESTION, TERMS

seed()
print("before erasure, text found in:", p3.find_text(TERMS))

p3.erase_document("t118")

after = p3.find_text(TERMS)
print("after erasure, text found in:", after)
print("search after erasure returns", len(p3.search("u_ana", QUESTION)), "chunks")
print("RESULT:", "PASS" if not after else "FAIL")
```

Run `python deletion_test.py`.

**You should see:**

```text
before erasure, text found in: ['DOCUMENTS', 'INDEX', 'MEMORY', 'TRACES']
after erasure, text found in: ['MEMORY', 'TRACES']
search after erasure returns 0 chunks
RESULT: FAIL
```

**Why:** `AUDIT` is not on the list, because the audit record holds only ids. That is the 10.7 design paying off. But erasing the document and its chunks left the name in `MEMORY` and `TRACES`. The search returns nothing, so a naive test that only asks the agent would say "gone". The scan of the stores is the honest test. This is common mistake 3 and common mistake 2 from the lesson in one run.

---

## Step 5 — Fix the erasure

**Do this.** Add this function to the end of `mock_p3.py`.

```python
def erase_subject(doc_id, terms):
    """Erase a document and every record that quotes the person."""
    erase_document(doc_id)
    lowered = [t.lower() for t in terms]
    TRACES[:] = [t for t in TRACES
                 if not any(x in json.dumps(t).lower() for x in lowered)]
    for notes in MEMORY.values():
        notes[:] = [n for n in notes
                    if not any(x in json.dumps(n).lower() for x in lowered)]
```

In `deletion_test.py`, change the line `p3.erase_document("t118")` to `p3.erase_subject("t118", TERMS)`. Run it again.

**You should see:**

```text
before erasure, text found in: ['DOCUMENTS', 'INDEX', 'MEMORY', 'TRACES']
after erasure, text found in: []
search after erasure returns 0 chunks
RESULT: PASS
```

**Why:** now every store the stand-in has is clean. Two limits to write down. First, the fix drops whole trace entries, including the HR user's trace, which only quoted the name in a question. A real system must decide whether to drop or redact. Second, the stand-in has no backups, no evaluation data and no vendor storage. A PASS here says nothing about those. Do not let a PASS on five stores turn into the claim "erasure works everywhere".

---

## Step 6 — Look at the audit log and the conflict

**Do this.** Add these lines to the end of `deletion_test.py` and run it.

```python
import json
print(json.dumps(p3.AUDIT, indent=1))
```

**You should see:** audit records for the two `ask` actions and one `erase_document` action. Each has a timestamp, an actor (`u_ana`, `u_ben` or `system`), an action and a list of document ids. No names, no email, no question text.

**Why:** this is what "keeps personal data out of the log" looks like. Notice two things. The erasure itself is recorded, so you can show that it happened. And the id `t118` could point back to a person through the ticket system, so it is pseudonymous, not anonymous.

**Now write, in `review_fragment.md`, a short "Conflict" paragraph** (3 to 5 sentences) that covers: the erasure request pulls toward deleting records; the audit-log guidance from topic 10.7 says logs must not be destroyed before the retention period ends and must not be kept beyond it; what the stand-in does today (it keeps ids only, and logs the erasure); and the question you ask the compliance owner to decide. Do not decide it yourself.

**You should see (check yourself):** your paragraph names an owner, does not claim the law forces a particular period, and does not promise both "we erase everything" and "audit logs are never deleted".

---

## Step 7 — Turn evidence into checklist lines

**Do this.** In `review_fragment.md`, add a table with columns `#`, `Criterion`, `Status`, `Evidence`. Write these four rows. Use only PASS, FAIL or OPEN.

1. A user cannot retrieve a document outside their role.
2. The audit log contains no names or emails.
3. Erasing a person removes them from every store.
4. The model vendor's retention matches company policy.

Then add a line starting `Reject if:`.

**You should see (check yourself):**

- Row 1: PASS. Evidence: "step 2 output, `hr user: No permitted document matches.`, run on today's date".
- Row 2: PASS for the stand-in. Evidence: the step 6 output. Add "legal to confirm whether pseudonymised ids count as personal data".
- Row 3: OPEN. Evidence: "deletion test passes on 5 stores; others not tested (backups, evaluation data, error reports, vendor side)", plus an owner and a date. A bare PASS would claim more than you tested. If you wrote PASS, change it.
- Row 4: OPEN. You have not chosen a route, a model or a feature list for the stand-in, so you cannot know. Put an owner (compliance) and a date.
- A reject line such as: "Reject if: any FAIL remains, or any OPEN item has no owner and date."

**Why:** accountability means you can demonstrate compliance, so a PASS needs a pointer to evidence. Unknowns are OPEN with an owner. A checklist that cannot say FAIL or OPEN cannot be signed off, because it cannot be rejected either.

---

## Step 8 — Check the vendor side against the eligibility table

**Do this.** Imagine the stand-in runs on the first-party Claude API, and company policy says "zero data retention for ticket text". The design uses these features: prompt caching, the client-side memory tool, the Files API (to upload ticket exports) and structured outputs. Using the eligibility table in the lesson (section 3.4), write one line per feature: eligible under Legacy ZDR, not eligible, or eligible with a caveat.

**You should see (check yourself):**

- Prompt caching: eligible.
- Memory tool (client-side): eligible.
- Structured outputs: only the JSON schema is cached, up to 24 hours since last use. Eligible with a caveat. Keep personal data out of the schema.
- Files API: not eligible. Files are kept until deleted or expired.

So the design cannot claim zero retention while it uses the Files API. Write this as a FAIL line in your checklist, with the feature list as evidence. Note that under Legacy ZDR alone the API does not block a "Not eligible" feature. The call would be accepted, but that data would not be zero-retention. So "the API accepted the request" is not evidence of ZDR. Also write one more sentence: even with ZDR, a flagged session may be kept for up to 2 years, and the law may require retention. ZDR is requested through Anthropic sales, so add a separate OPEN row, owned by whoever manages the vendor. Also note that Covered Models are not available under Legacy ZDR unless Anthropic expressly authorises it, so a zero-retention policy and a Covered Model need a check together.

**If PHI is present** (the retention page's wording: "any individually identifiable health information"), the picture changes. The retention page says HIPAA readiness is the arrangement to use and you do not also need ZDR. HIPAA readiness is an alternative to ZDR with a different eligible-feature set. So the BAA/HIPAA-readiness OPEN row replaces the ZDR row, and you re-check every feature against the HIPAA eligible column, not the Legacy ZDR column. Do not list both. A standard BAA can be accepted in the Console by an authorised admin, and a negotiated one goes through sales. Whether PHI is present and whether a BAA is needed are questions for the privacy officer. The 400 error wording "without Zero Data Retention" is the API's own text and does not mean ZDR is required.

**Why:** "the vendor keeps nothing" is the weakest sentence in a review. The route, the model and each feature all change the answer. Anthropic is the processor on the first-party API. On Amazon Bedrock the cloud provider is the processor, so if you change the route, change the processor line too.

---

## Step 9 (optional, may cost a little) — Evidence of where inference ran

Needs an Anthropic Console account and a key. Skip it if you do not have them. This is a throwaway call, so you may swap the model for `claude-haiku-5-5` (it is on the residency page's list and the content team expects it to cost less; prices not checked). `inference_geo="us"` costs 1.1 times the normal price.

**Do this**

1. Create a virtual environment and install the SDK.

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```

   The content team did not check the install line or the SDK version. If it fails, check the SDK quickstart in the official docs.

2. Set `ANTHROPIC_API_KEY` in your shell, as in topic 1.6. Never write the key into a file.

3. Create `geo_check.py`.

   ```python
   import anthropic

   client = anthropic.Anthropic()

   response = client.messages.create(
       model="claude-opus-5-5",   # cheaper choice: "claude-haiku-5-5", also on the residency page's supported list
       max_tokens=1024,
       inference_geo="us",
       messages=[
           {"role": "user", "content": "Summarize the key points of this document."}
       ],
   )

   for block in response.content:
       if block.type == "text":
           print(block.text)
   # Check where inference actually ran
   print(f"Inference geo: {response.usage.inference_geo}")
   ```

4. Run `python geo_check.py`.

**You should see:** some text (the prompt names a document you did not send, so the model will probably say so) and the line `Inference geo: us`. If you get a 400 error, read the message. `inference_geo` needs Claude 4.6 or later, and the model name may need updating from the current docs.

**Why:** `inference_geo` is a per-request setting for where the model runs. The returned `usage.inference_geo` is your evidence. This does not tell you where data is stored at rest. That is workspace geo, set when the workspace is created (it also covers where endpoint processing such as image transcoding and code execution occurs). In your review these are two separate lines. Add a third line for the workspace's `allowed_inference_geos` and `default_inference_geo` settings, which can restrict which geos requests may use (a disallowed request returns 400). Record them as a config-level control, with "Checked:" and the date, or OPEN if you cannot see them. The lesson's brief lists only `"global"` and `"us"` as values, so if your reviewer wants another geography, that is an OPEN item to put to the vendor, not something to guess.

Write the two lines in `review_fragment.md`, with today's date as "Checked:" next to each. Leave the workspace-geo line as OPEN if you do not know how your workspace was created.

---

## Step 10 (optional, free) — Test a Bedrock-style policy offline

You do not need an AWS account. This step uses a small offline simulator of Deny statements. It is a simplification of how a real access policy is evaluated.

**What this step does and does not test.** Only the offline simulator is run here. The Bedrock `curl` call in lesson Example 3 and the real policy statements in Example 4 are untested until you use them on a real AWS account. The simulator is not AWS. It only shows the logic of why one statement is not enough.

**Do this.** Create `policy.json`. It holds the two separate statements from the AWS retention page, as a list. The first uses `bedrock-mantle:` actions. The second is labelled "Bedrock Control Plane" on the page and uses `bedrock:` actions. The AWS page gives no explanatory text for either, so which route each covers is the content team's reading of the action prefixes, not stated on the AWS page.

```json
[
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
    },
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
]
```

Create `policy_sim.py`.

```python
import json
import sys


def denied(statements, action, mode):
    """True if any Deny statement blocks setting `mode` through `action`."""
    for s in statements:
        if s["Effect"] != "Deny" or action not in s["Action"]:
            continue
        ((_key, required),) = s["Condition"]["StringNotEquals"].items()
        if mode != required:
            return True
    return False


REQUESTS = [
    ("bedrock-mantle:PutAccountDataRetention", "aws_review"),
    ("bedrock-mantle:PutAccountDataRetention", "none"),
    ("bedrock-mantle:CreateProject", "aws_review"),
    ("bedrock-mantle:UpdateProject", "default"),
    ("bedrock:PutAccountDataRetention", "aws_review"),
    ("bedrock:CreateProject", "aws_review"),
    ("bedrock:UpdateProject", "default"),
]

with open(sys.argv[1], encoding="utf-8") as f:
    statements = json.load(f)

for action, mode in REQUESTS:
    verdict = "DENIED " if denied(statements, action, mode) else "ALLOWED"
    print(verdict, action, "mode =", mode)
```

Run `python policy_sim.py policy.json`.

**You should see:**

```text
DENIED  bedrock-mantle:PutAccountDataRetention mode = aws_review
ALLOWED bedrock-mantle:PutAccountDataRetention mode = none
DENIED  bedrock-mantle:CreateProject mode = aws_review
DENIED  bedrock-mantle:UpdateProject mode = default
DENIED  bedrock:PutAccountDataRetention mode = aws_review
DENIED  bedrock:CreateProject mode = aws_review
DENIED  bedrock:UpdateProject mode = default
```

Now make two changes, one at a time, and run it after each.

1. Delete the two project actions (`CreateProject`, `UpdateProject`) from the first statement only. **You should see:** the two `bedrock-mantle` project lines turn to `ALLOWED`. The `bedrock:` lines stay `DENIED`.
2. Restore the first statement, then delete the whole second statement. **You should see:** the three `bedrock:` lines turn to `ALLOWED`. The `bedrock-mantle` lines are `DENIED` again.

**Why:** a project's retention mode overrides the account's, so a policy that guards only the account action can be walked around through a project. This is common mistake 8. The second change shows a further point, which is the content team's inference from the action prefixes (not stated on the AWS page): each statement matches only actions with its own prefix. A review that says "a policy denies any other mode" is only true for the actions whose statement is present. Write in the review which prefix each statement covers (`bedrock-mantle:` or `bedrock:`), and claim the whole organisation is locked to `none` only if both are present and the real policy is attached. As evidence in a review, a policy is a control. "We set the mode to `none`" is only a setting that someone can change tomorrow. Restore the file when you finish.

---

## Step 11 (added 2026-11) — Classify the stand-in under the EU AI Act

Free. No account, no key. You read two public web pages. This is engineering guidance, not legal advice, and the AI Act classification is legal's decision. You write an assumption.

**Do this**

1. Open the European Commission page (https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai). Read the four tiers, the high-risk obligations, the transparency duties and the dates. Note today's date as the date you read it. Dates have moved once already, so never copy one from memory.
2. In `review_fragment.md`, add a heading `## 0. Frameworks (added 2026-11)` and a table with columns `Question`, `Answer`, `Status`, `Owner`. Add these five rows for the stand-in (the HR and support question-answering agent from steps 1 to 2):
   - EU AI Act tier (assumed)
   - Our role (assumed): provider or deployer
   - Users told they talk to a machine?
   - Activity logging
   - Versions and dates checked (EC page, NIST page)
3. Status is PASS, FAIL or OPEN. Owner is a team, and a date for every OPEN row in the form `YYYY-MM-DD`.

**You should see (check yourself)**

- Tier: your answer is minimal or transparency risk, with a reason in two sentences (it answers staff questions and makes no hiring, credit or similar decision). Status is OPEN, owner Legal, with a date. Not PASS, because legal decides.
- Role: OPEN, owner Legal. The lesson says which role your company holds depends on the facts and legal decides.
- Users told they talk to a machine: the stand-in has no user interface, so there is no banner to show. Write OPEN, owner Engineering, with a date. The EC page says chatbot users should be told they are dealing with a machine.
- Activity logging: PASS, evidence "step 6 output, `AUDIT` holds ids, actions and timestamps". The EC page lists activity logging as a high-risk obligation. Your 10.7 audit log may be reused as evidence if a system is ever classed as high risk.
- Versions: PASS only if you wrote the date you read each page. Write "AI RMF 1.0, under revision per NIST" and "EC page read YYYY-MM-DD" with your real date.

**Why:** the tier is an assumption with an owner, because the EC page says tiers depend on the use. A role is not something you may assert. A row with a date and an owner can be checked later. A bare "minimal risk" cannot. This is common mistakes 15 and 16 in the lesson.

## Step 12 (added 2026-11) — AI RMF map and a what-if

Free. The what-if is a writing task only.

**Do this**

1. Read the one-line meaning of Govern, Map, Measure and Manage on the NIST AI RMF Core page (https://airc.nist.gov/airmf-resources/airmf/5-sec-core/).
2. In `review_fragment.md`, add a four-row table with columns `AI RMF function` and `Where it lands in this review`. Put each function against the parts of your fragment from this lab. The mapping is the content team's suggestion, not NIST text.
3. What-if. Suppose someone wants the stand-in to rank job applicants. Under the lesson's tiers, which tier would that use sit in? Write three lines: the tier, which of the EC page's high-risk obligations you would need evidence for, and which of them your lab already gives evidence for. Do not list any NIST AI 600-1 risk here as if it were NIST text: this lesson could not read the document, and its 12 risk names (section 3.18) come from secondary sources. If you want them, open https://doi.org/10.6028/NIST.AI.600-1 yourself. Step 20 uses the names with a label.

**You should see (check yourself)**

- Govern: owners and dates in the Frameworks table, the checklist and the `Reject if:` line (steps 7 and 11). Map: the inventory and the stand-in description (steps 1 to 3). Measure: the permission test, the deletion test and the audit sample (steps 2, 4 and 6). Manage: the conflict paragraph, FAIL and OPEN rows and the fix (steps 5 to 7).
- What-if: employment is an EC high-risk example, so the tier changes to high risk. Activity logging is already evidenced by `AUDIT`. Everything else on the list (risk assessment and mitigation, high-quality datasets, detailed documentation, clear information for deployers, human oversight, robustness, cybersecurity, accuracy) has no evidence in this lab, so each is OPEN. Human oversight also echoes the GDPR Art. 22 safeguard of human intervention, which is the content team's observation.

**Why:** the four function names give a reviewer who thinks in AI RMF terms a quick way to find what they need. NIST says the framework is for voluntary use, and the AI Act is a law. Your table must not say "NIST requires".

## Step 13 (added 2026-11) — Check the shape of your Frameworks section

**Do this.** Create `frameworks_check.py` next to `review_fragment.md`.

```python
import re

text = open("review_fragment.md", encoding="utf-8").read().lower()
for word in ["govern", "map", "measure", "manage"]:
    print(word, "found" if re.search(rf"\b{word}\b", text) else "MISSING")
print("tier row:", "found" if "tier" in text else "MISSING")
print("role row:", "found" if "role" in text else "MISSING")
print("dates:", re.findall(r"\d{4}-\d{2}-\d{2}", text))
```

Run `python frameworks_check.py`.

**You should see:** `found` for all four function names, the tier row and the role row, and a list of dates that includes the date you read each page.

**Why:** this checks shape only. It cannot tell whether your tier assumption is sensible. That is the job of legal and of the rubric. The exercise asks you to write a fuller checker.

---

## Step 14 (added 2026-11, deepening) — Run the 72-hour breach clock

Free, offline, standard library only. This is a learning prototype of a breach log. It is engineering guidance, not legal advice. What counts as a reportable breach is legal's decision (lesson section 3.10).

**Do this.** Create `breach_clock.py` in your working folder.

```python
from datetime import datetime, timedelta, timezone

UTC = timezone.utc
ART_33_3_FIELDS = ["nature", "categories_and_numbers", "contact_point",
                   "likely_consequences", "measures"]


def deadline(aware_at):
    return aware_at + timedelta(hours=72)


def check(record):
    problems = [f"missing field: {f}" for f in ART_33_3_FIELDS if not record.get(f)]
    due = deadline(record["aware_at"])
    sent = record.get("authority_notified_at")
    if sent is None:
        status = f"NOT YET NOTIFIED, due {due.isoformat()}"
    elif sent <= due:
        status = "ON TIME"
    else:
        status = "LATE: the notice must carry reasons for the delay"
        if not record.get("delay_reasons"):
            status += " (none recorded)"
    return status, problems


FULL = {
    "nature": "trace store readable by all staff",
    "categories_and_numbers": "member names and emails, about 300 records",
    "contact_point": "privacy officer",
    "likely_consequences": "staff could read member tickets",
    "measures": "access closed, audit of reads started",
}

LOG = [
    dict(FULL, id="INC-1", aware_at=datetime(2026, 11, 27, 2, 0, tzinfo=UTC),
         authority_notified_at=datetime(2026, 11, 29, 18, 0, tzinfo=UTC)),
    dict(FULL, id="INC-2", aware_at=datetime(2026, 11, 27, 2, 0, tzinfo=UTC),
         authority_notified_at=datetime(2026, 12, 1, 8, 0, tzinfo=UTC),
         contact_point=""),
    dict(FULL, id="INC-3", aware_at=datetime(2026, 11, 27, 2, 0, tzinfo=UTC)),
]

for rec in LOG:
    status, problems = check(rec)
    print(rec["id"], "|", status)
    for p in problems:
        print("   ", p)
```

Run `python breach_clock.py`.

**You should see:**

```text
INC-1 | ON TIME
INC-2 | LATE: the notice must carry reasons for the delay (none recorded)
    missing field: contact_point
INC-3 | NOT YET NOTIFIED, due 2026-11-30T02:00:00+00:00
```

**Why:** the deadline is 72 hours after the controller became aware ("without undue delay and, where feasible, not later than 72 hours after having become aware", Art. 33(1)), so the record needs an `aware_at` field and every incident goes in the log, as Art. 33(5) asks. INC-2 shows two failures in one record: a late notice needs reasons, and a notice must name a contact point (Art. 33(3)). INC-3 shows that the clock runs even before anyone has written the notice. The 72 hours is a ceiling, not a licence to wait: "without undue delay" comes first.

**Now try:** change INC-1's `authority_notified_at` to `datetime(2026, 11, 30, 2, 0, tzinfo=UTC)`. It is still `ON TIME`, because `<=` includes the deadline minute. Whether a team should treat the exact boundary that way is the privacy officer's call. Write that as a question, not a rule.

---

## Step 15 (added 2026-11, deepening) — Subject access: what a user-id lookup misses

Free, offline. This reuses the stand-in from step 1. Lesson section 3.11.

**Do this.** Create `sar_report.py` next to `mock_p3.py` and `seed.py`.

```python
import calendar
import json
from datetime import date

import mock_p3 as p3
from seed import seed, TERMS

seed()


def count_hits(terms):
    """How many records in each store mention any of the terms."""
    lowered = [t.lower() for t in terms]
    out = {}
    for name, store in p3.stores().items():
        items = store.values() if isinstance(store, dict) else store
        out[name] = sum(
            1 for item in items
            if any(x in json.dumps(item).lower() for x in lowered))
    return out


def keyed_lookup(subject_id):
    """What a search by user id finds."""
    found = []
    if subject_id in p3.MEMORY:
        found.append("MEMORY")
    if any(t["user_id"] == subject_id for t in p3.TRACES):
        found.append("TRACES")
    if any(a["actor"] == subject_id for a in p3.AUDIT):
        found.append("AUDIT")
    return found


def add_months(d, months):
    y, m = divmod(d.month - 1 + months, 12)
    year, month = d.year + y, m + 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1]))


print("found by name or email:", count_hits(TERMS))
print("lookup by subject id 'mira':", keyed_lookup("mira"))
print("lookup by staff id 'u_ana':", keyed_lookup("u_ana"))

received = date(2026, 11, 27)
print("reply due:", add_months(received, 1))
print("if extended (two further months):", add_months(received, 3))
print("edge case, received 2026-01-31:", add_months(date(2026, 1, 31), 1))
```

Run `python sar_report.py`.

**You should see:**

```text
found by name or email: {'DOCUMENTS': 1, 'INDEX': 2, 'MEMORY': 2, 'TRACES': 2, 'AUDIT': 0}
lookup by subject id 'mira': []
lookup by staff id 'u_ana': ['MEMORY', 'TRACES', 'AUDIT']
reply due: 2026-12-27
if extended (two further months): 2027-02-27
edge case, received 2026-01-31: 2026-02-28
```

**Why:** Mira Okafor is a data subject, not a user of the agent, so a lookup by id finds nothing, while a scan of the free text finds her in four stores (and not in `AUDIT`, which holds ids only). This is the "access test that skips traces and memory" mistake in miniature (lesson mistake 21). The staff id `u_ana` is found in three stores, but those records are about the staff member, and they also quote Mira's name, so the access reply for Mira needs the free-text scan. Art. 15(4) means a reply that quotes other people (here, the staff users) needs a human check before it goes out.

The dates use Art. 12(3): "without undue delay and in any event within one month of receipt", extendable by two further months with notice and reasons inside the first month. How a month is counted when the day does not exist (31 January) is the content team's choice here (use the last day of the month). Legal confirms the counting rule. The helper treats "one month plus two further months" as three months from receipt. That is also our reading.

**Now try:** run the erasure from step 5 first (call `p3.erase_subject("t118", TERMS)` after `seed()`), then `count_hits`. You should see zeros everywhere. Write one sentence in `review_fragment.md`: the stand-in has no backups, evaluation data, error reports or vendor side, so zeros here do not answer a real access request.

---

## Step 16 (added 2026-11, deepening) — Redaction is a measurement: recall on a labelled set

Free, offline. This is a regex stand-in written for the lab. It is not Presidio. It exists so you can see why a redaction line in a review needs a recall number (lesson section 3.15).

**Do this.** Create `redact_lab.py`.

```python
import re

EMAIL = re.compile(r"[\w.+-]+@(?:[\w-]+\.)+[\w-]+")
PHONE = re.compile(r"\+\d[\d ]{7,}\d")


def redact(text):
    text = EMAIL.sub("<EMAIL>", text)
    return PHONE.sub("<PHONE>", text)


LABELLED = [
    ("Contact Mira Okafor at mira.okafor@example.test",
     [("Mira Okafor", "PERSON"), ("mira.okafor@example.test", "EMAIL")]),
    ("Call +44 20 7946 0000 about ticket 118", [("+44 20 7946 0000", "PHONE")]),
    ("Ben Ng wrote from ben.ng@example.test",
     [("Ben Ng", "PERSON"), ("ben.ng@example.test", "EMAIL")]),
    ("Refund approved on Monday", []),
]

found, total = {}, {}
for text, labels in LABELLED:
    out = redact(text)
    print(out)
    for value, kind in labels:
        total[kind] = total.get(kind, 0) + 1
        if value not in out:
            found[kind] = found.get(kind, 0) + 1

for kind in sorted(total):
    print(f"{kind}: recall {found.get(kind, 0)}/{total[kind]}")
all_found, all_total = sum(found.values()), sum(total.values())
print(f"overall: {all_found}/{all_total} = {all_found / all_total:.2f}")
```

Run `python redact_lab.py`.

**You should see:**

```text
Contact Mira Okafor at <EMAIL>
Call <PHONE> about ticket 118
Ben Ng wrote from <EMAIL>
Refund approved on Monday
EMAIL: recall 2/2
PERSON: recall 0/2
PHONE: recall 1/1
overall: 3/5 = 0.60
```

**Why:** a snippet that redacts one hard-coded example proves nothing. The labelled set shows the real picture: the patterns catch emails and phone numbers and miss both names, so overall recall is 0.60. Presidio's own page warns "there is no guarantee that Presidio will find all sensitive information", so the same measurement is needed with the real tool. The numbers in your review should come from a labelled synthetic set like this, per entity type, because an overall figure hides a type at 0.

**Now try (writing):** add one more labelled line of your own, such as a member ID `5521`, with a new kind `MEMBER_ID`. Predict the recall before you run it. The answer: `MEMBER_ID: recall 0/1`, because nothing in `redact` knows about it.

**Optional, real tool.** Lesson Example 5 runs the real Presidio Anonymizer on hard-coded findings. Its install line is a content-team assumption, so check it on https://presidio.dataprivacystack.org/ first. The page did not show the printed output, so read it yourself and do not quote it in a review until you have. The Analyzer (which finds the PII) needs an NLP model, and its languages and model were not verified for this lesson.

---

## Step 17 (added 2026-11, deepening) — Hashes and masks: reversible, guessable, or neither

Free, offline. These two helpers use the same parameter names as the Presidio operators table in lesson section 3.15 (`salt`, `chars_to_mask`, `masking_char`, `from_end`). They are stand-ins, not Presidio's code. Note: the stand-in salts below (`salt-1`, `salt-2`) are too short for the real Presidio `hash` operator, which per the Presidio Anonymizer page requires a salt of at least 128 bits (it enforces this, so a short salt gives an error). The page also says a random salt is the default since version 2.2.361 and recommends discarding the salt after processing and never putting it in the output.

**Do this.** Create `operators_lab.py`.

```python
import hashlib


def hash_op(value, salt):
    return hashlib.sha256((salt + value).encode("utf-8")).hexdigest()


def mask_op(value, chars_to_mask, masking_char="*", from_end=False):
    if from_end:
        return value[:-chars_to_mask] + masking_char * chars_to_mask
    return masking_char * chars_to_mask + value[chars_to_mask:]


email = "mira.okafor@example.test"
a = hash_op(email, "salt-1")
b = hash_op(email, "salt-1")
c = hash_op(email, "salt-2")
print("same salt, same hash:", a == b)
print("different salt, same hash:", a == c)
print("hash length:", len(a))

guesses = ["ben.ng@example.test", "mira.okafor@example.test", "ana.diaz@example.test"]
print("guessed from hash:", [g for g in guesses if hash_op(g, "salt-1") == a])
print(mask_op("member 5521", 4, "*", from_end=True))
```

Run `python operators_lab.py`.

**You should see:**

```text
same salt, same hash: True
different salt, same hash: False
hash length: 64
guessed from hash: ['mira.okafor@example.test']
member ****
```

**Why:** the same salt keeps the same person recognisable across records (the Presidio page calls this referential integrity: with no salt a random one is used per entity, so the same value hashes differently each time). But anyone who knows the salt and has a list of candidate emails can recover the input, as the guess line shows. So a hash of an email or ID is pseudonymisation at best, and whether a salted hash counts as anonymous is a legal question (Art. 4(5): the additional information must be "kept separately"). `redact` and `replace` cannot be reversed; `encrypt` with `decrypt` can. For each redaction row in your review, write the operator and whether it is reversible.

---

## Step 18 (added 2026-11, deepening) — Disabling a key is not erasing data

Free, offline. A tiny model of the customer-managed key facts in lesson section 3.16. The simulation is simpler than the real service (it fails at once, where the real service takes about an hour).

**Do this.** Create `cmek_sim.py`.

```python
class KeyUnavailable(Exception):
    pass


class Workspace:
    def __init__(self):
        self.key = None
        self.key_enabled = True
        self.items = []

    def attach_key(self, key_id):
        if self.key is not None:
            raise RuntimeError("a key is already attached: no detach, no swap; "
                               "rotate key material inside the same key")
        self.key = key_id

    def write(self, item):
        self.items.append(item)

    def read(self):
        if self.key is not None and not self.key_enabled:
            raise KeyUnavailable("request fails: the provider cannot decrypt")
        return list(self.items)


ws = Workspace()
ws.write("note about Mira Okafor")
ws.write("note about Ben Ng")
ws.attach_key("kms-key-1")
print("read, key enabled:", len(ws.read()), "items")
try:
    ws.attach_key("kms-key-2")
except RuntimeError as e:
    print("second attach:", e)
ws.key_enabled = False
try:
    ws.read()
except KeyUnavailable as e:
    print("read, key disabled:", e)
print("items still stored:", len(ws.items))
ws.key_enabled = True   # re-enable the key (or restore the provider's access to it)
print("read, key re-enabled:", len(ws.read()), "items")
```

Run `python cmek_sim.py`.

**You should see:**

```text
read, key enabled: 2 items
second attach: a key is already attached: no detach, no swap; rotate key material inside the same key
read, key disabled: request fails: the provider cannot decrypt
items still stored: 2
read, key re-enabled: 2 items
```

**Why:** the lesson reports facts from the Anthropic CMEK page: attaching a key is permanent (no detach, no swap; rotate key material inside the same key), disabling the key stops Anthropic decrypting within about an hour, and "revoking a key does not delete data". The page also says decryption comes back when you re-enable the key or restore Anthropic's access to it (the last output line). The data was never gone, only unreadable. Two further points from the page that the sim does not model: requests that failed while the key was disabled are not retried, and retention periods keep running while the key is off. Deleting a key is different from disabling it: the page says that cannot be undone. So a disabled key is a pause, not an erasure, and it also cuts off everyone else's data in the workspace (Ben's note too). The lesson also names a failure mode in production: an unreachable key service returns a 503 with code `cmek_key_unreachable`. The page read does not state what code a disabled key returns, so this sim does not claim one. Put that as an OPEN question for the vendor in your review.

**Write one row** in `review_fragment.md` for the vector index, memory and traces: key owner, rotation, and "behaviour when the key is disabled". Add: "attaching a key is a one-way change: approved by <owner>".

---

## Step 19 (added 2026-11, deepening) — AI Act fine ceilings and use-case classification

Free, offline. The Act text was read on a community copy through a summarising tool (lesson section 3.19). The omnibus may have amended it, so re-check before you quote anything. These are ceilings (maximum amounts), not predictions.

**Do this.** Create `ai_act_calc.py`.

```python
CEILINGS = {
    "prohibited": (35_000_000, 0.07),
    "other": (15_000_000, 0.03),
    "information": (7_500_000, 0.01),
}


def ceiling(kind, turnover, sme=False):
    amount, share = CEILINGS[kind]
    by_share = turnover * share
    return min(amount, by_share) if sme else max(amount, by_share)


print("other, turnover 2,000,000,000:", f"{ceiling('other', 2_000_000_000):,.0f}")
print("other, SME turnover 10,000,000:", f"{ceiling('other', 10_000_000, sme=True):,.0f}")
print("prohibited, turnover 1,000,000,000:", f"{ceiling('prohibited', 1_000_000_000):,.0f}")
print("information, turnover 100,000,000:", f"{ceiling('information', 100_000_000):,.0f}")
```

Run `python ai_act_calc.py`.

**You should see:**

```text
other, turnover 2,000,000,000: 60,000,000
other, SME turnover 10,000,000: 300,000
prohibited, turnover 1,000,000,000: 70,000,000
information, turnover 100,000,000: 7,500,000
```

**Why:** Art. 99 sets "up to" the fixed amount "or" a share of total worldwide annual turnover, "whichever is higher", and for SMEs including start-ups "whichever thereof is lower". "Other operator obligations, including Art. 50 transparency" is the middle row, so a missing chatbot disclosure sits there. The Act does not say what any actual fine will be, and neither does this code.

**Then classify (writing).** In `review_fragment.md`, add one line for each use case: the Annex III area (1 to 8) or "none of the eight", and the Art. 50 duty if any. Do not state a final tier. Mark each "to be confirmed by legal".

1. The stand-in answers staff questions from documents.
2. The stand-in is used to rank job applicants.
3. An agent decides eligibility for public assistance benefits.
4. An agent triages emergency calls.
5. An agent writes text that is published to inform the public on a matter of public interest, with no human editor reviewing it.

**You should see (check yourself):**

1. None of the eight Annex III areas on the lesson's list. Art. 50(1) applies: users must know they deal with AI unless that is obvious to a reasonably observant person.
2. Area 4, employment and workers' management (recruitment, selection). Under Art. 26 a deployer must, among other duties, assign human oversight to people with competence, training and authority, and keep automatically generated logs under its control for at least six months unless other law says otherwise. Your 10.7 audit log is where that duty meets your work.
3. Area 5, essential services and benefits (public-assistance eligibility). Art. 26(11) adds a duty to inform natural persons that the system makes or assists decisions about them. Legal also decides the provider or deployer role.
4. Area 5, emergency-call triage.
5. None of the eight areas. Art. 50(4): a deployer must disclose AI-generated text published to inform the public on matters of public interest, with an exception where a human editor with editorial responsibility reviewed it. With no editor, the disclosure duty stands.

If you answered 2 as "minimal risk", re-read lesson mistake 15: a new use case changes the tier.

---

## Step 20 (added 2026-11, deepening) — Write the review rows for incidents, controls, vendors and sectors

Free. You read some public pages. This is a writing step, with no code. It turns steps 14 to 19 into the document a reviewer reads. Lesson Example 6 shows the shape.

**Do this**

1. In `review_fragment.md`, add a heading `## 12. Incidents, requests, transfers and controls (added 2026-11, deepening)` and a table with the columns `Control`, `Evidence`, `Status`, `Owner`. Add six rows: the breach log, an access request for a fake user, the transfer basis for model calls, PII redaction per stage, keys for the stores, and vendor evidence. Status is PASS, FAIL or OPEN. Give every OPEN an owner and a date `YYYY-MM-DD`.
2. Open the Anthropic retention page (https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) and write the date you read it into the vendor row, with the link. A questionnaire answer without a link and a date is a claim.
3. Add a short "Sector questions" list, each marked `open: legal`. Write one question for each of these: HIPAA minimum necessary (does the agent index or send fields it never uses?), 21 CFR 11.10(e) (does an edit to a log entry leave the old value visible?), and SEC 17a-4 (are the agent's prompts and outputs "records"?). Write no retention period. Add one line: "Bank model risk: cite SR 26-2 (17 April 2026), which supersedes SR 11-7".
4. Add a four-row table mapping NIST AI 600-1 risks to your review: Data privacy, Information security, Value chain and component integration, Confabulation. Next to the table write: "risk names from secondary sources (DLA Piper, Modulos), not read in the NIST text; confirm at https://doi.org/10.6028/NIST.AI.600-1".
5. Add one line for the Google route: "Google-managed Claude: Google governs data handling; Google's abuse-monitoring and caching rules were not stated to apply to it: open, owner cloud team".

**You should see (check yourself):**

- Breach log: OPEN, owner Security. Step 14 shows a prototype, not a process. A PASS needs a real file such as `ops/breach-log.md` with an `aware_at` field.
- Access request: FAIL. A user-id lookup found nothing for a subject whose name is in four stores (step 15), and backups, evaluation data, error reports and the vendor side were never searched.
- Transfer basis: OPEN, owner Legal, with a date. Write the route and the region. Do not write an Art. 45, 46 or 49 route yourself. `inference_geo` is a residency control, not a transfer mechanism.
- Redaction: FAIL. Step 16 gives a recall of 0.60 with PERSON at 0/2, and nothing is placed at the prompt, embedding and trace-export stages.
- Keys: OPEN, owner Security, for the three questions from step 18.
- Vendor evidence: OPEN with the page link and today's date, for example "retention page read 2026-11-27; Trust Center report not yet requested; Owner: Procurement, 2026-12-10".
- Sector list: three questions and no numbers.

**Why:** a reviewer can reject a FAIL with a stated reason and chase an OPEN to its owner. A PASS with no evidence can do neither. Every row here maps to a lesson section: 3.10 (breach), 3.11 (requests), 3.12 (transfers), 3.15 (redaction), 3.16 (keys), 3.14 (vendors), 3.13 (sector rules), 3.18 (NIST risks).

---

## Finish

1. Keep `review_fragment.md`. Check that every claim in it has a pointer to evidence, or is marked OPEN.
2. **Repeat on your real Project 3.** List every place your 12.2 build writes data. Compare your list with the stand-in's stores and the four extra rows. Write down any store you had forgotten. Do not start the exercise until you have this list.
3. Answer the "Explain it back" questions in `lesson.md` section 9, in writing. (Question 4 was added 2026-11. Questions 5 to 7 were added 2026-11, deepening, and match steps 14 to 20.)
4. Leave the virtual environment with `deactivate` if you made one.

**Checklist — you have seen each of these with your own eyes**

- [ ] A role check refusing a document, with a record of the refusal.
- [ ] Personal data in memory and traces even though the user asked only a question.
- [ ] A deletion test that FAILS because a document delete left other stores holding the name.
- [ ] The same test passing after the fix, and a note on what the PASS does not cover.
- [ ] An audit log with ids only, and the erasure-versus-audit conflict written as a question to an owner.
- [ ] A checklist with PASS, FAIL and OPEN, each with evidence or an owner.
- [ ] A vendor feature (Files API) that breaks a zero-retention claim.
- [ ] A simulated policy where each endpoint family needs its own Deny statement.
- [ ] (added 2026-11) An AI Act tier and role written as OPEN assumptions with an owner and a date, and a "checked on" date for the EC and NIST pages.
- [ ] (added 2026-11) A Govern, Map, Measure, Manage table that points at real parts of your fragment.
- [ ] (added 2026-11, deepening) A breach record with a "time aware" field, a deadline computed from it, and a late notice that needs reasons.
- [ ] (added 2026-11, deepening) A lookup by user id that finds nothing for a data subject whose name is in four stores.
- [ ] (added 2026-11, deepening) A redaction recall number per entity type from a labelled set, with one type at zero.
- [ ] (added 2026-11, deepening) A disabled key with the data still stored, and a second key attach refused.
- [ ] (added 2026-11, deepening) Fine ceilings computed with "whichever is higher" and the SME "whichever is lower", and five use cases classified as assumptions.
- [ ] (added 2026-11, deepening) A section 12 table with FAIL and OPEN rows, a dated vendor link, and sector questions marked open: legal.
