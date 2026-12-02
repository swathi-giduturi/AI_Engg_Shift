Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 15 — Fallback starters and synthetic data

Use a starter only after you tried the milestone yourself. Copy it into your working folder. Change names to match your own code.

Everything here is synthetic. No file holds a real secret. Credentials come from environment variables only.

Code quality: learning prototype, not production.

Which starter covers which earlier work:

| Earlier work the lab reuses | Starter |
|---|---|
| 2.2 agent loop | S1, S2 |
| 15.1 "what changed" notes | S8 |
| 15.2 three-route comparison | S5, S9 |
| Project 3 (12.2) stores, for the 15.3 review | S6, S7 |
| 10.7 audit log | S10 |
| Projects 1 to 3 evidence and the 15.4 `refarch/` documents | S11 |
| 15.5 flawed design to review | S12 |

---

## S1 — `company.py`: the tools and synthetic claims (fallback for the 2.2 tools)

```python
CLAIMS = {
    "C-1001": {"status": "awaiting documents", "handler": "adj_07"},
    "C-1002": {"status": "approved", "handler": "adj_03"},
}
NOTES = []

TASK = ('Claim C-1001: tell me its status, then add the note '
        '"Customer called today."')

tools = [
    {
        "name": "get_claim_status",
        "description": (
            "Return the status of one insurance claim. "
            "Use this before adding a note, to check the claim exists. "
            "Do not use it to change a claim. "
            "claim_id looks like C-1001."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"claim_id": {"type": "string"}},
            "required": ["claim_id"],
        },
    },
    {
        "name": "add_claim_note",
        "description": (
            "Add one short note to an existing claim and return whether it was saved. "
            "Use this only after get_claim_status shows the claim exists. "
            "Do not put names, emails or other personal details in the note."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "claim_id": {"type": "string"},
                "note": {"type": "string"},
            },
            "required": ["claim_id", "note"],
        },
    },
]


def run_tool(name, tool_input):
    if name == "get_claim_status":
        claim = CLAIMS.get(tool_input["claim_id"])
        if claim is None:
            raise ValueError("Unknown claim ID")
        return {"claim_id": tool_input["claim_id"], "status": claim["status"]}
    if name == "add_claim_note":
        if tool_input["claim_id"] not in CLAIMS:
            raise ValueError("Unknown claim ID")
        NOTES.append({"claim_id": tool_input["claim_id"], "note": tool_input["note"]})
        return {"saved": True}
    raise ValueError(f"Unknown tool: {name}")
```

---

## S2 — `agent.py`: the loop (fallback for the 2.2 loop)

```python
import json

from company import tools, run_tool

MAX_TURNS = 10


def run_agent(task, client, model):
    messages = [{"role": "user", "content": task}]
    stop_reasons = []
    input_tokens = 0
    output_tokens = 0
    response = None

    for _ in range(MAX_TURNS):
        response = client.messages.create(
            model=model, max_tokens=1024, tools=tools, messages=messages
        )
        stop_reasons.append(response.stop_reason)
        usage = getattr(response, "usage", None)
        input_tokens += getattr(usage, "input_tokens", 0) or 0
        output_tokens += getattr(usage, "output_tokens", 0) or 0

        if response.stop_reason != "tool_use":
            break

        results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    result = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(result)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})

    if response is not None and response.stop_reason == "end_turn":
        answer = next((b.text for b in response.content if b.type == "text"), "")
    else:
        answer = f"[stopped: stop_reason={response.stop_reason if response else None}]"

    return {
        "answer": answer,
        "turns": len(stop_reasons),
        "stop_reasons": stop_reasons,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
    }
```

---

## S3 — `fake_client.py`: the free route

```python
from types import SimpleNamespace as NS


class _Messages:
    def __init__(self):
        self.models_seen = []
        self._script = [
            NS(stop_reason="tool_use",
               usage=NS(input_tokens=100, output_tokens=20),
               content=[NS(type="tool_use", id="toolu_1", name="get_claim_status",
                           input={"claim_id": "C-1001"})]),
            NS(stop_reason="tool_use",
               usage=NS(input_tokens=100, output_tokens=20),
               content=[NS(type="tool_use", id="toolu_2", name="add_claim_note",
                           input={"claim_id": "C-1001", "note": "Customer called today."})]),
            NS(stop_reason="end_turn",
               usage=NS(input_tokens=100, output_tokens=20),
               content=[NS(type="text",
                           text="Claim C-1001 is awaiting documents. The note is saved.")]),
        ]

    def create(self, **kwargs):
        self.models_seen.append(kwargs["model"])
        return self._script.pop(0)


class FakeClient:
    def __init__(self):
        self.messages = _Messages()
```

Totals for a full fake run: 3 turns, 300 input tokens, 60 output tokens.

---

## S4 — `routes.py`: one function for the route

```python
import os


def _need(name):
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"Environment variable {name} is not set")
    return value


def make_client_and_model(route):
    if route == "direct":
        import anthropic
        # reads ANTHROPIC_API_KEY from the environment (topic 2.2)
        return anthropic.Anthropic(), "claude-sonnet-5-5"

    if route == "bedrock":
        region = _need("AWS_REGION")  # check the variable before the import
        from anthropic import AnthropicBedrockMantle
        # anthropic.claude-sonnet-5 is listed as open to all Bedrock customers.
        # anthropic.claude-sonnet-5-5 is "See Access". Follow your own console.
        model = os.environ.get("NORTHGATE_BEDROCK_MODEL", "anthropic.claude-sonnet-5")
        return AnthropicBedrockMantle(aws_region=region), model

    if route == "vertex":
        project_id = _need("NORTHGATE_GCP_PROJECT")  # check the variable before the import
        from anthropic import AnthropicVertex
        region = os.environ.get("NORTHGATE_VERTEX_REGION", "global")
        return AnthropicVertex(project_id=project_id, region=region), "claude-sonnet-5-5"

    if route == "fake":
        from fake_client import FakeClient
        return FakeClient(), "fake-model"

    raise ValueError(f"Unknown route: {route!r}")
```

`NORTHGATE_GCP_PROJECT` and `NORTHGATE_VERTEX_REGION` are this lab's own names. The Vertex lesson did not record which variables the Vertex client reads.

Model IDs: direct and Vertex use the plain ID for Claude 4.6 and later. Bedrock (mantle) adds the `anthropic.` prefix. Check that the model is enabled for your account or project before you run.

---

## S5 — `features.py`: unsupported features per route (fallback data for milestone 3)

Sources: 15.1 lesson section 3.9 (Bedrock) and 15.2 lesson section 3.8 (Vertex). The direct set is empty because the two cloud pages list what is missing compared with the Claude API. That is an inference, not a statement from a direct-API page.

```python
# Features both clouds lack (names are this lab's own labels).
_CLOUD_COMMON = {
    "url_sources",
    "files_api",
    "code_execution",
    "web_fetch",
    "advisor",
    "agent_skills",
    "mcp_connector",
    "programmatic_tool_calling",
    "message_batches",
    "models_api",
    "admin_api",
    "compliance_api",
    "usage_and_cost_api",
    "managed_agents",
    "fallbacks_parameter",
}

UNSUPPORTED = {
    "direct": set(),                              # inferred, see note above
    "bedrock": _CLOUD_COMMON | {"web_search"},    # web search is not supported on Bedrock
    "vertex": set(_CLOUD_COMMON),                 # web search is supported on Vertex
}

# The features the final design uses: the three must-haves only.
FINAL_FEATURES = ["tool_use", "prompt_caching", "structured_outputs"]

# Supported on both clouds.
SUPPORTED = {
    "messages_api",
    "prompt_caching",
    "thinking",
    "tool_use",
    "citations",
    "structured_outputs",
}

# The company's wanted features (the lab's six).
WANTED = [
    "tool_use",
    "prompt_caching",
    "structured_outputs",
    "files_api",
    "web_search",
    "message_batches",
]
```

---

## S6 — `stores.py`: synthetic stand-in for the Project 3 stores (fallback for 12.2)

A claims-notes knowledge assistant. It has the same kinds of store as 15.3 Diagram 1, plus an evaluation set and error reports. Roles: `u_ana` has `claims`, `u_ben` has `underwriting`.

```python
"""Synthetic stores for the Northgate assistant. Learning prototype. Synthetic data only."""

ROLES = {"u_ana": ["claims"], "u_ben": ["underwriting"]}

TERMS = ["Tomas Varga", "tomas.varga@example.test"]

DOCUMENTS = {
    "d-claim-77": {
        "text": ("Claim C-1001 was filed by Tomas Varga.\n"
                 "His email is tomas.varga@example.test.\n"
                 "The documents are still awaiting upload."),
        "roles": ["claims"],
    },
    "d-policy-9": {
        "text": "Policy wording: water damage is covered up to the stated limit.",
        "roles": ["claims", "underwriting"],
    },
}

INDEX = [
    {"chunk_id": "d-claim-77#0", "doc_id": "d-claim-77",
     "text": "Claim C-1001 was filed by Tomas Varga.", "roles": ["claims"]},
    {"chunk_id": "d-claim-77#1", "doc_id": "d-claim-77",
     "text": "His email is tomas.varga@example.test.", "roles": ["claims"]},
    {"chunk_id": "d-claim-77#2", "doc_id": "d-claim-77",
     "text": "The documents are still awaiting upload.", "roles": ["claims"]},
    {"chunk_id": "d-policy-9#0", "doc_id": "d-policy-9",
     "text": "Policy wording: water damage is covered up to the stated limit.",
     "roles": ["claims", "underwriting"]},
]

MEMORY = {
    "u_ana": [{"note": "last question: status of the claim from Tomas Varga"}],
    "u_ben": [],
}

TRACES = [
    {"run_id": "r1", "user_id": "u_ana",
     "question": "What is the status of the claim from Tomas Varga?",
     "chunk_ids": ["d-claim-77#0", "d-claim-77#2"],
     "answer": "Claim C-1001 was filed by Tomas Varga. The documents are still awaiting upload."},
    {"run_id": "r2", "user_id": "u_ben",
     "question": "What is the status of the claim from Tomas Varga?",
     "chunk_ids": [],
     "answer": "No permitted document matches."},
]

AUDIT = [
    {"ts": "2026-11-26T09:00:00+00:00", "actor": "u_ana", "action": "ask",
     "doc_ids": ["d-claim-77"]},
    {"ts": "2026-11-26T09:01:00+00:00", "actor": "u_ben", "action": "ask",
     "doc_ids": []},
]

EVAL_SET = [
    {"task_id": "e1",
     "question": "What is the status of the claim from Tomas Varga?",
     "expected": "awaiting documents"},
    {"task_id": "e2",
     "question": "Is water damage covered?",
     "expected": "covered up to the stated limit"},
]

ERROR_REPORTS = [
    {"ts": "2026-11-26T09:05:00+00:00",
     "error": "ValueError: could not parse note for tomas.varga@example.test"},
]
```

What you should see when you scan it for `TERMS`: the person appears in `DOCUMENTS`, `INDEX`, `MEMORY`, `TRACES`, `EVAL_SET` and `ERROR_REPORTS`. `AUDIT` holds ids only, so it is clean.

The stores that are not in the file but belong in your inventory: backups, and what the model vendor keeps.

---

## S7 — `review.md` skeleton (fallback for the 15.3 review)

Section order follows milestone 4. Fill each part with your own evidence. A heading with no evidence is OPEN, not PASS.

```markdown
# Data-handling review: Northgate claims assistant

Engineering guidance, not legal advice. Legal and the privacy officer confirm every legal point.
Date written: YYYY-MM-DD

## 0. Frameworks

| Question | Answer | Status | Owner |
|---|---|---|---|
| EU AI Act tier (assumed) | | | |
| Our role (assumed) | | | |
| Users told they talk to a machine? | | | |
| Activity logging | | | |
| Versions and dates checked | | | |

| AI RMF function | Where it lands in this review |
|---|---|
| Govern | |
| Map | |
| Measure | |
| Manage | |

## 1. System and data flow
## 2. Data inventory

| Field | Personal data? | Source | Purpose | Stored in | Who can read | Retention | Deletion method |
|---|---|---|---|---|---|---|---|

## 3. Legal basis and purpose (assumption, owner: legal)
## 4. Processors
## 5. Route lines (retention and residency per route)
## 6. Access control
## 7. Audit evidence
## 8. Deletion test
## 9. Conflicts and open items
## 10. Sign-off checklist

| # | Criterion | Status | Evidence | Owner and date |
|---|---|---|---|---|

Reject if:
```

---

## S8 — `what-changed.md` starter (fallback for the 15.1 notes)

Use only if your own 15.1 notes are missing. Every row is from 15.1 lesson section 4 and 15.2 lesson sections 3 and 6. Add your own findings and the real error texts.

```markdown
# What changed when the agent moved off the direct API

Checked: YYYY-MM-DD

## Code
| Route | Client | Model ID | Region |
|---|---|---|---|
| direct | anthropic.Anthropic() | claude-sonnet-5-5 | none |
| bedrock | AnthropicBedrockMantle(aws_region=...) | anthropic.claude-sonnet-5 (open) or anthropic.claude-sonnet-5-5 (see access) | required |
| vertex | AnthropicVertex(project_id=..., region=...) | claude-sonnet-5-5 (4.6 and later: plain ID) | "global", "us", "eu" or a single region |

## Environment
- direct: ANTHROPIC_API_KEY
- bedrock: install "anthropic[bedrock]"; AWS_REGION; AWS credentials or AWS_BEARER_TOKEN_BEDROCK; ANTHROPIC_API_KEY not used
- vertex: install "anthropic[vertex]"; Google login (ADC); no Anthropic key (team inference)

## Console and IAM
- bedrock: model access enabled for the model; permission for bedrock-mantle:CreateInference
- vertex: Agent Platform API on; model enabled in Model Garden; role with aiplatform.endpoints.predict

## Did not change
- (fill from your run: tools list, run_tool, loop, stop_reason handling, or the exact change you needed)

## Real error messages
- (paste yours)
```

---

## S9 — three-route comparison skeleton (fallback for the 15.2 table)

The filled version is in `15.2-claude-on-vertex-ai/lesson.md` section 6. Copy its rows if yours is missing. Then add a "Checked:" date to every cell.

```markdown
| | Direct | Bedrock | Vertex |
|---|---|---|---|
| Client | | | |
| Install | | | |
| Auth | | | |
| Model ID form | | | |
| Region and residency | | | |
| Billing | | | |
| Who sets quotas | | | |
| Web search | | | |
| Other unsupported features | | | |
| Logging | | | |
```

---

## S10 — audit sample (fallback for the 10.7 log)

Your 10.7 log has more fields than this (it uses a hash chain). This shows only the fields the review needs: ids and actions, no names.

```json
{"ts": "2026-11-26T09:00:00+00:00", "event": "tool_call", "tool_name": "get_claim_status", "args_summary": "claim_id=C-1001", "approver": null}
{"ts": "2026-11-26T09:00:02+00:00", "event": "tool_call", "tool_name": "add_claim_note", "args_summary": "claim_id=C-1001, note_length=22", "approver": "adj_07"}
{"ts": "2026-11-26T09:10:00+00:00", "event": "erase_subject", "tool_name": null, "args_summary": "doc_ids=d-claim-77", "approver": "privacy_owner"}
```

Notice the second line records the length of the note, not its text.

---

## S11 — `evidence.md` and `qr.md` skeletons (fallback for Projects 1 to 3 and `refarch/`)

If your three projects or your 15.4 documents are not usable, use evidence from this lab, and label anything you did not measure as ASSUMED.

```markdown
# evidence.md

| ID | Fact | Value | Where recorded |
|---|---|---|---|
| E1 | Turns per run on the fake route | 3 | route_evidence.json |
| E2 | Wanted features not supported on Bedrock | {your list} | route_check.py test output |
| E3 | Wanted features not supported on Vertex | {your list} | route_check.py test output |
| E4 | Stores holding the test person after a document delete | {your list} | scan.py output |
| E5 | Real error text from the deliberate break | {text} | what-changed.md |
| E6 | Cost per run | ASSUMED, not measured | none |
```

```markdown
# qr.md

| ID | Pillar | Requirement (testable) | Evidence | Drives |
|---|---|---|---|---|
| QR-1 | Reliability | Every agent run stops after at most 10 turns and reports the stop reason. | E1, agent.py | ADR-001 |
| QR-2 | Security | The chosen route has no wanted feature on its unsupported list. | E2 or E3 | ADR-001 |
| QR-3 | Security | After an erasure, a scan of every store finds the test person nowhere. | E4 | ADR-001 |
| QR-4 | Operations | Every run record shows route, model, turns and tokens. | route_evidence.json | ADR-001 |
```

---

## S12 — Route proposal: claims assistant to Bedrock (for milestone 6)

Made up for this lab. Review it. The key shown is a placeholder, not a real secret.

```text
Proposal: move the claims assistant to Amazon Bedrock

Why: Bedrock uses the same API as the direct route, so we only change the
model ID and we are done.

Design:
- A lead agent starts three subagents for every claim. Their steps are always
  the same: look up the claim, add the note, write the reply.
- Subagents read claim PDFs with the Files API. One subagent checks garage
  details with the web search tool. An overnight job uses Message Batches.
- To avoid role setup we will use a long-term bearer token. It is in the
  repository file .env: AWS_BEARER_TOKEN_BEDROCK=example-not-a-real-token
- Data handling: we use zero data retention, so the vendor keeps nothing.
- We will ship when the demo looks good.
```

The flaws are not marked here. Find them yourself. The list is in `solution.md`, which you read after the lab.
