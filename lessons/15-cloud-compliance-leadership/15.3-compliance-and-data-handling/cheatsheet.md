# 15.3 Cheat sheet: Compliance and data handling in regulated industries

**What it is:** how to write a data-handling review for Project 3 that a compliance reviewer can sign or reject, using evidence and not claims. This is engineering guidance, not legal advice; legal confirms every legal point.

Labels: **Established** = data-handling principles. **Emerging** = vendor controls (ZDR scope, Covered Models, Bedrock modes), NIST AI RMF + Generative AI Profile, EU AI Act (added 2026-11). **Experimental** = how regulators treat agent decisions and agent audit trails (no agent-specific guidance in the sources).

## 1. Key terms

| Term | Meaning |
|---|---|
| Personal data | Info relating to an identified or identifiable person (the data subject) (Art. 4) |
| Processing | Any operation on personal data; storing and deleting both count |
| Controller / Processor | Controller decides purposes and means; processor acts on its behalf. Your company is usually the controller |
| Pseudonymisation | Not attributable without separately kept extra info. Still attributable, so ask legal |
| Legal basis (Art. 6) / Special category (Art. 9) | Legal picks the ground / health, biometric etc. prohibited unless an exception applies |
| Accountability (Art. 5) | Controller "must be able to demonstrate" compliance. Claim = "deleted after 90 days"; evidence = config path, log line, test |
| Record of processing (Art. 30) | Purposes, data categories, recipients, transfers, erasure time limits, security description |
| DPIA (Art. 35) | Impact assessment before high-risk processing. Privacy officer decides if needed |
| Covered Models | Claude models that "require 30-day retention" |
| Legacy ZDR / HIPAA readiness | No storage at rest after the response / the arrangement for PHI; not an add-on to ZDR |
| BAA / PHI | Business Associate Agreement / protected health information |
| `inference_geo` vs workspace geo | Where the model runs (per request) vs where data sits at rest (set at workspace creation, `"us"` only) |
| Bedrock retention mode | `none < default < aws_review < provider_data_share`; `inherit` defers to the broader scope |
| AI RMF functions | Govern, Map, Measure, Manage |
| EU AI Act tiers | Unacceptable (banned), High, Transparency (graphic says "limited"), Minimal |
| Provider / Deployer | Provider carries most high-risk duties; deployer uses the system professionally. Legal decides your role |

## 2. How it works (the review process)

1. Describe the system and draw the data flow: every store and outside company (vector index + embeddings, memory, traces, audit log, eval datasets, error reports, backups, vendor storage).
2. Fill the data inventory, one row per data type: field, personal data (with reason), source, purpose, stored in, who can read, retention, deletion method.
3. State legal basis and purpose as an assumption, "to be confirmed by legal". List processors and sub-processors and whether a contract exists (Art. 28).
4. State route, region and residency, with a "Checked:" date.
5. State retention per store, vendor side included; check each API feature against the eligibility table.
6. Show access control (a test where a user is refused) and audit evidence (10.7 log sample).
7. Walk through a deletion with one fake user across documents, memory, traces.
8. List risks and open items, including the erasure vs audit-log retention conflict.
9. End with a sign-off checklist: PASS / FAIL / OPEN, each with evidence, plus reject conditions.
10. Added 2026-11: classify under the AI Act (assumption), add the AI RMF map, record dates checked.

```text
You (facts, evidence) -> Compliance reviewer (checks each item)
  -> Legal / privacy officer (basis, retention, DPIA) -> sign off or reject
  -> you fix, re-test, resubmit
```

AI RMF map (content team's suggestion, not NIST text): Govern = owners, sign-off, reject conditions. Map = system description, data flow, inventory. Measure = permission test, audit sample, deletion test, evals. Manage = risks, open items, retention conflicts, deletion handling.

## 3. Syntax and commands

Inference geo evidence (learning prototype, not run by the content team):
```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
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
Source: data-residency page; the only change is the added `import anthropic` line.
Workspace controls: `allowed_inference_geos`, `default_inference_geo` (Console Data residency page, or `data_residency` object in the Admin API).

Bedrock retention checks (not run by the content team):
```
curl https://bedrock-mantle.us-east-1.api.aws/v1/data_retention \
  -H "x-api-key: $BEDROCK_API_KEY"
curl https://bedrock.us-east-1.amazonaws.com/data-retention \
  -H "Authorization: Bearer $AWS_BEARER_TOKEN_BEDROCK"
aws bedrock get-project --project-identifier {{proj_abcdefghijklmnopqrst}}
```

Deny any mode except `none` (statement A; statement B uses the `bedrock:` prefix and `bedrock:DataRetentionMode`; untested until used on a real account):
```json
{ "Effect": "Deny",
  "Action": ["bedrock-mantle:PutAccountDataRetention",
             "bedrock-mantle:CreateProject", "bedrock-mantle:UpdateProject"],
  "Resource": "*",
  "Condition": {"StringNotEquals": {"bedrock-mantle:DataRetentionMode": "none"}} }
```

Errors: Covered Model without retention -> `400 invalid_request_error` ("...must have data retention enabled", shown for Fable 5). HIPAA org + non-eligible feature -> `400 invalid_request_error`. Bedrock model needing more retention -> `status: "unavailable"` / `ValidationException`.

## 4. Decision rules

- Legacy ZDR is requested through Anthropic sales and enabled per organization; Files API, Batch, code execution, Agent Skills, MCP connector and Managed Agents are not eligible, so check every feature against the table.
- Use HIPAA readiness (signed BAA) when PHI is present; not on top of ZDR, and it does not cover Bedrock or Google-managed Claude.
- Use a separate organization for non-regulated work; HIPAA readiness cannot be disabled once on.
- Use `inference_geo` to say where the model ran; not as proof data stays in the US (workspace geo is separate).
- Use PROPOSED for retention numbers you suggest; the compliance owner sets them.
- Use OPEN (owner + date) for unknowns; not PASS.
- Deny `CreateProject` and `UpdateProject` as well as the account action, because a project's mode overrides the account's.
- Prefer the EC page over the community summary when AI Act dates differ.

## 5. Common mistakes

- Claims with no evidence -> add file, config, test or log pointer, or mark OPEN.
- Reviewing only the prompt -> map every store the system writes to.
- Deleting only the source doc -> delete chunks and embeddings by doc ID, then prove with a search.
- "Vendor keeps nothing" -> state route, model, features; note flagged sessions (up to 2 years) and legal retention.
- Assuming ZDR covers every feature -> check the table; under Legacy ZDR alone the API does not block non-eligible features.
- Wrong processor -> Bedrock and Google-managed Claude: cloud provider; first-party API: Anthropic.
- Only one Bedrock deny statement -> add both; per-prefix coverage is the content team's reading.
- Inventing legal requirements -> PROPOSED + named owner.
- No reject conditions -> add pass/fail criteria.
- Real personal data in screenshots, tags, schema `enum` -> synthetic data, neutral IDs.
- AI Act tier or role stated as fact -> assumption, reasons, legal owner.
- Stale dates, or citing AI 600-1 risks unread -> add "checked on" date; open https://doi.org/10.6028/NIST.AI.600-1.
- "NIST requires", or Act treated as optional -> AI RMF is voluntary; the AI Act is law.

## 6. Numbers and limits (source: lesson.md, from retention, residency, Bedrock, NIST, EC pages)

- Covered Models: 30-day retention. Batch: 29-day. Code execution containers: up to 30 days. Structured outputs schema cache: up to 24 hours since last use.
- Flagged chat or session: may be retained up to 2 years even with ZDR or HIPAA readiness.
- US-only inference: 1.1x price; needs Claude 4.6 or later (older -> 400). Values: `"global"` (default), `"us"`.
- Bedrock `aws_review` models (Fable 5, 5.1, 5.2): up to 30 days inside the AWS boundary. TLS 1.2 or later, 1.3 recommended.
- AI RMF released 26 Jan 2023 (under revision); Generative AI Profile NIST-AI-600-1 dated 26 Jul 2024.
- AI Act (EC page, read 2026-11-26; re-check, dates have moved): in force 1 Aug 2024; prohibitions 1-8 + AI literacy 2 Feb 2025; GPAI 2 Aug 2025; transparency Aug 2026; Prohibition 9 Dec 2026; Annex III high-risk 2 Dec 2027; embedded-products high-risk 2 Aug 2028. GPAI systemic risk: training compute above 10^25 FLOPs (community summary). No fine amounts stated.

## 6b. Deepening quick facts (added 2026-11-27)

Not legal advice. GDPR, AI Act and CFR text read on community copies (gdpr-info.eu, artificialintelligenceact.eu, Cornell LII).

- **Breach:** controller tells the authority "without undue delay and, where feasible, not later than 72 hours after having become aware" (Art. 33(1)); late = give reasons. Processor tells controller without undue delay. Notice: nature (categories, approx. numbers), contact, consequences, measures; phases allowed; document every breach. High risk: tell data subjects (Art. 34); exception if data is unintelligible (e.g. encrypted).
- **Requests:** reply within one month, extendable by two months with notice in month one (Art. 12(3)). Access (Art. 15): purposes, categories, recipients, storage period, rights, source, automated decisions; a copy. Portability (Art. 20): data they "provided", machine-readable, only consent or contract basis + automated means.
- **Transfers (Ch. V):** adequacy decision (Art. 45) > safeguards (Art. 46(2): BCRs, standard clauses, codes, certification...) > derogations (Art. 49, e.g. explicit consent). `inference_geo` is not a transfer basis. Transfer basis = open, owner Legal.
- **Sector (all legal-owned):** HIPAA minimum necessary (164.502(b)(1)); Security Rule Required vs Addressable (164.306); de-identification two routes: expert finds "very small" risk, or 18 listed identifiers removed (164.514). SEC 17a-4: audit trail or non-rewriteable format; 6 years (first 2 easily accessible); communications 3 years; are agent prompts "records"? Legal. 21 CFR 11.10: validation, access limits, time-stamped audit trails. SR 26-2 (17 Apr 2026) replaced SR 11-7; summary says generative/agentic AI outside scope.
- **Vendor evidence:** Trust Center lists SOC 2 Type II, ISO 27001:2022, ISO/IEC 42001:2023 (by request). Ask the report period and scope. Questionnaire answer = link + date.
- **Presidio operators:** `replace` (`new_value`), `redact`, `hash` (`hash_type` sha256/sha512, `salt`; same salt keeps linkage), `mask` (`chars_to_mask`, `masking_char`, `from_end`), `encrypt`/`decrypt` (`key`, reversible), `custom` (`lambda`), `keep`. Default is `replace`. "No guarantee" of finding all PII: redact at prompt, embedding and trace export; measure recall.
- **Keys:** CMEK (beta): per workspace; disabled key = Anthropic cannot decrypt within ~1 hour; attaching is permanent; first key turns on Access Transparency and blocks direct browser calls; unreachable = 503 `cmek_key_unreachable`; revoke does not delete data. EFS ZDR (beta): your own bucket, whole workspace, Messages API only, human review off.
- **Agent privacy (Experimental):** OWASP LLM08: cross-context leaks, embedding inversion; treat the vector index as personal data. Memory (client-side), OTel exports, local transcripts have their own retention.
- **NIST AI 600-1 risks (names from secondary sources, unconfirmed):** CBRN; Confabulation; Dangerous/violent/hateful content; Data privacy; Environmental impacts; Harmful bias/homogenization; Human-AI configuration; Information integrity; Information security; Intellectual property; Obscene/degrading/abusive content; Value chain and component integration.
- **AI Act:** Art. 50(1) tell people they deal with AI; 50(2) mark generated output machine-readable; 50(5) at first interaction. Art. 26 deployers: oversight, monitor, keep logs at least six months, inform affected people. Art. 99 ceilings: EUR 35m/7% prohibited practices; EUR 15m/3% other duties (incl. Art. 50); EUR 7.5m/1% wrong information; SMEs take the lower. Annex III areas: biometrics, critical infrastructure, education, employment, essential services, law enforcement, migration, justice/democracy.
- **Google-managed Claude:** Google governs data handling; endpoints Global, Multi-region (`us`/`eu`), Regional; +10% vs global; regional serves Sonnet 4.6 and earlier only; 30 MB payload; no Files API, code execution, Batch, Compliance API, Managed Agents. Whether Google's abuse-monitoring rules apply to Claude: not stated, mark open.

## 7. Interview one-liners

- **How do you prepare an agent for compliance review?** A signable document: data-flow diagram of every store, inventory, per-store retention, evidence-linked checklist, reject conditions.
- **Vendor says zero retention. Is "vendor keeps nothing" fine?** No. Check route, model (Covered Models), feature eligibility, contract, and the 2-year flagged-session exception.
- **User asks for erasure. What do you do?** Check every store (index, embeddings, memory, traces, evals, backups, vendor), prove it with a deletion test, flag the audit-log conflict for the compliance owner.
- **Where does your job end and legal's begin?** I own facts, evidence, proposed numbers, honest unknowns. Legal owns basis, retention periods, contracts, DPIA, AI Act tier and role.
- **Review rejected. Now what?** Reject conditions are any remaining FAIL, or any OPEN with no named owner and date. Unknowns are marked OPEN, never PASS.

## 8. Links

- Anthropic API and data retention: https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Amazon Bedrock data retention: https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- European Commission AI Act framework: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
- Presidio Anonymizer: https://presidio.dataprivacystack.org/anonymizer/
- Anthropic EFS and customer-managed keys: https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview
- GDPR Art. 33: https://gdpr-info.eu/art-33-gdpr/
- Federal Reserve SR 26-2: https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm

## 9. Not verified (source: resources.md)

- AI 600-1 text was unreadable: the 12 risk names are from secondary sources and no suggested actions are given. Open https://doi.org/10.6028/NIST.AI.600-1.
- Not opened: EUR-Lex AI Act text and AI Omnibus text. Articles 50, 26, 99 and Annex III came from a community copy; the omnibus may have amended them.
- Not opened: Anthropic commercial retention policy/DPA, HHS guidance, PCI DSS, SOX. No industry retention period to adopt is stated.
- Not verified: SOC 2 Type 1 vs Type 2 and minimum period, ISO 42001 / 27001 scope, GxP and life-science retention, Presidio Analyzer languages and NLP model, Google abuse-monitoring rules for Claude, SR 26-2 footnote beyond a summary.
- Not opened: Bedrock `abuse-detection.html`. EFS ZDR and CMEK are beta.
- Code samples were not run by the content team.
