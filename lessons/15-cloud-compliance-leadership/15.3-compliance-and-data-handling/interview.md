# 15.3 Interview questions — compliance and data handling

Five questions (plus two added 2026-11, questions 6 and 7, and four senior-level questions added 2026-11, deepening, questions 8 to 11) an interviewer may ask for an agent engineering role in a regulated industry. They map to JD lines R10 (partner with security, legal and compliance teams so agents meet data-handling and regulatory requirements) and P6 (experience in a regulated industry where data privacy, auditability and compliance are critical).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own review of Project 3 as the example: "in my review of the knowledge agent I ..." is stronger than a general statement. Be honest about what you did not verify. Interviewers in this area listen for that. This is engineering guidance, not legal advice, and a strong answer says so where legal questions come up.

---

## Question 1 — You built an agent that reads company documents. How would you prepare it for a compliance review?

**A strong answer contains**

- The review is a document the reviewer can sign or reject, because compliance teams do not read code.
- A data-flow diagram that shows every place data lands: vector index and embeddings, memory, traces, audit logs, evaluation datasets, error reports, backups and the vendor's side. Not only the prompt.
- A data inventory with one row per data type: personal data or not (with a reason), source, purpose, where stored, who can read it, retention, deletion method.
- Processors and contracts, region, retention per store, access control, audit evidence, a deletion walk-through.
- A sign-off checklist where each line points to evidence, unknowns are OPEN with an owner, and the document says when to reject.
- The review is kept up to date when a source, vendor, model or feature changes.

**A common weak answer**

"I would write a README that says the system is secure and follows GDPR." There is no inventory, no evidence and no way to reject. The law asks the controller to demonstrate compliance, and a claim is not a demonstration.

---

## Question 2 — The vendor says it offers zero data retention. Your colleague writes "the vendor keeps nothing". What do you do?

**A strong answer contains**

- Ask which route and which processor: Anthropic on the first-party API, the cloud provider on Bedrock.
- Ask which model: Covered Models require 30-day retention and are not available under Legacy ZDR unless expressly authorised.
- Ask which arrangement and whether it is contracted: Legacy ZDR is requested through sales and enabled per organization. It is not just a setting.
- List every API feature the agent uses and check each against the eligibility table. Files API, Batch, code execution, Agent Skills, MCP connector and Managed Agents are not eligible. Structured outputs cache the schema for up to 24 hours.
- For health data: PHI is "any individually identifiable health information" on the retention page. HIPAA readiness is the arrangement to use for PHI and is an alternative to ZDR (you do not also need ZDR), with a different eligible-feature set. It needs a signed BAA. A standard BAA can be accepted in the Console by an authorised admin, a negotiated one goes through sales. Under Legacy ZDR alone a non-eligible feature is not blocked, so an accepted request proves nothing. Whether PHI is present is a question for the privacy officer.
- Write the exceptions: a flagged session may be kept for up to 2 years, and data may be kept where the law requires it.
- Put the date you checked next to each vendor fact, because these controls change often.

**A common weak answer**

"Zero retention means zero, so it is fine." That ignores the route, the model, the feature list, the contract and the stated exceptions. It is the sentence that makes a reviewer stop trusting the rest.

---

## Question 3 — A user asks to be erased from your agent. What do you check and what do you tell the compliance team?

**A strong answer contains**

- Every store, not only the source document: the index chunks and embeddings, memory, traces (including at a third-party tool), evaluation data, error reports, backups, and what the vendor keeps.
- Prove it: a deletion test with one fake user, then a scan of each store for the name, then a search that no longer returns them. Say that testing only by asking the agent can pass while other stores still hold the data.
- Say what you cannot do: for example, backups that cannot remove one person, or a tracing vendor with no deletion option, are findings.
- Raise the conflict with audit-log retention, say what the system does today, and ask the compliance owner to decide. Exceptions to erasure exist, but applying them is a legal decision.
- Mention that keeping personal data out of the audit log (as topic 10.7 does) leaves little to erase.

**A common weak answer**

"I delete the row from the database." This misses the embeddings, memory, traces, backups and vendor side, and it says nothing about proof or about the audit conflict.

---

## Question 4 — Where does your job end and legal's begin? How do you work with security and legal on a new agent?

**A strong answer contains**

- A clear split: engineering owns the facts about the system, the evidence, proposed numbers and honest unknowns. Security judges whether controls are strong enough. Legal or the privacy officer owns the legal basis, retention periods, contracts and whether a DPIA is needed. The compliance reviewer signs or rejects.
- The engineer proposes a retention period with a reason and never invents a legal requirement.
- Legal questions are written as open items with a named owner and a date, so they do not get lost.
- Assumptions are stated ("legal basis assumed to be answering staff questions, to be confirmed by legal").
- Early contact: bring the data flow before the build is finished, since changing a route or a feature late is costly.
- Translate: explain technical choices (route, features, region settings) in terms the other team can check.

**A common weak answer**

"I make the call on what the law requires, because I know the system best", or the opposite, "I leave it to legal and send them the code". Both fail. The first overreaches. The second gives them something they cannot read.

---

## Question 5 — Your review was rejected. How do you respond, and how do you keep it from going stale?

**A strong answer contains**

- Read the rejection against the reject conditions. Each FAIL or ownerless OPEN item is a work item. Fix the system, re-test, update the evidence with new dates, then resubmit. Do not argue the wording down.
- Treat a rejection as the review working. A review with a real FAIL is more useful than one with only passes.
- Do not change a FAIL to OPEN, or an OPEN to PASS, to get a signature.
- Prefer controls that are enforced, not remembered: for example a policy that denies setting any retention mode other than `none`, including the project actions and not only the account action, and with a statement for each action prefix (`bedrock-mantle:` and `bedrock:`, the content team's reading of the AWS page's two statements), named in the review.
- Re-test regularly: the regulation's examples include regularly testing and evaluating security measures. Keep the deletion test and the audit sample as repeatable checks, and re-run them when a data source, vendor, model or API feature changes.
- Keep a dated "Checked" line next to every vendor fact.

**A common weak answer**

"I would add more detail and resubmit", with no change to the system, or "I would set the status to pass once I am fairly sure". Neither addresses why the review failed, and the second damages trust.

---

## Question 6 (added 2026-11) — How would you tell a compliance team which EU AI Act tier your agent falls in?

**A strong answer contains**

- The four tiers in plain words: unacceptable risk is banned, high risk faces strict obligations before market entry, transparency risk means disclosure duties, minimal risk has no rules.
- The tier depends on the use. A document question-answering agent that makes no hiring or credit decision is likely minimal or transparency risk. Ranking job applicants would be employment, an EC high-risk example, so a new use case means a new classification.
- The answer is written as an assumption with reasons, an owner (legal) and a date. The provider or deployer role is also left to legal, because it depends on the facts.
- If transparency applies: users are told they are dealing with a machine, and AI-generated content is identifiable.
- If it were high risk: activity logging is on the EC's list, so the 10.7 audit log is evidence, and human oversight and the other listed obligations need their own evidence.
- The dates have moved once, so say which date you read the EC page, and re-check at each release.
- The AI Act classification does not settle GDPR questions such as legal basis or DPIA. They stay separate.

**A common weak answer**

"It is a chatbot so it is minimal risk and we are compliant." It states the tier and role as fact, gives no reasons, owner or date, and treats one answer as covering the GDPR as well.

---

## Question 7 (added 2026-11) — What is the NIST AI Risk Management Framework, and how would you use it in a review without overclaiming?

**A strong answer contains**

- It is a voluntary framework, released in January 2023, with four functions: Govern, Map, Measure, Manage. It has a Generative AI Profile (NIST AI 600-1, July 2024), which is also voluntary.
- NIST says AI RMF 1.0 is being revised, so you state the version and the date you read it.
- You can use the function names as a vocabulary to organise a review: Govern for owners and sign-off, Map for context and data flows, Measure for evals, logs and tests, Manage for incidents, deletion and open risks. Say that this mapping is your own suggestion, not NIST text.
- Be honest about limits: if you have not read the AI 600-1 text, you do not list its risks or actions. You open it first or leave them out.
- Do not say "NIST requires" or "we comply with NIST". It is a voluntary framework an organisation chooses to adopt, unlike the AI Act, which is a law.

**A common weak answer**

"We follow NIST, so the agent is safe and compliant." It treats a voluntary framework as a certificate, names no function, version or evidence, and cannot be checked.

---

## Question 8 (senior, added 2026-11, deepening) — At 02:00 you find that the agent's trace store has been readable by all staff for a week. Walk me through the next 72 hours.

**A strong answer contains**

- Contain first: close the access, preserve evidence, and write down the time you became aware. The clock for the notice to the supervisory authority starts at awareness: "without undue delay and, where feasible, not later than 72 hours" (Art. 33(1)). The 72 hours is a ceiling.
- Escalate to the privacy officer, who decides reportability. If your team is a processor for another company, you tell that controller without undue delay (Art. 33(2)). You supply facts. Legal decides.
- Fill the Art. 33(3) fields from the system: nature, categories and approximate numbers of subjects and records, contact point, likely consequences, measures taken or proposed. Say that free-text stores make the numbers hard unless the data inventory already exists. Information may be given in phases (Art. 33(4)).
- Log every incident with facts, effects and remedial action (Art. 33(5)), including ones you decide not to report.
- Telling the people (Art. 34) applies where the breach is "likely to result in a high risk", in clear and plain language. The encryption exception, Art. 34(3)(a), needs data "unintelligible to any person who is not authorised to access it". You ask for the key and store evidence and do not claim it from memory. Staff who could read the store through the tool would have seen plaintext.
- Afterwards: a drill, a test that the access control holds, and an update to the review. Say honestly that the GDPR text was read on a community copy and legal confirms the wording.

**A common weak answer**

"I would fix the permission, then tell my manager on Monday and let legal decide whether it matters." There is no record of the awareness time, no containment evidence, no Art. 33(3) fields and no named owner. The clock was running all weekend.

---

## Question 9 (senior, added 2026-11, deepening) — Design the PII controls for an agent that reads tickets, embeds them, remembers users and exports traces. How do you prove they work, and what do you tell the reviewer you cannot guarantee?

**A strong answer contains**

- Redact at several points: before the prompt is built, before embedding, and before trace export. One point is not enough, because the data lands in more places than the prompt.
- Presidio-style split: an Analyzer finds PII and an Anonymizer applies operators (`replace`, `redact`, `hash` with `salt`, `mask`, `encrypt` with `decrypt`). Choose reversibility per stage: `encrypt` (key held elsewhere) where you must restore text, `redact` or `replace` where you must not. A shared-salt or unsalted hash of an email can be recovered by guessing candidates. Whether a hash is anonymous is a legal question.
- Proof is a recall number per entity type from a labelled synthetic set, not a demo. The tool itself says there is no guarantee it finds everything, so keep access control, retention and deletion as further layers. System-prompt restrictions alone can be bypassed by prompt injection (OWASP LLM02).
- Treat the vector index as personal data: embedding inversion can recover source information (OWASP LLM08), so it gets the same access control, encryption, retention and deletion as the source documents, with per-user permission-aware retrieval.
- Encryption and keys: name a key owner, rotation and the behaviour when the key is disabled for each store. Customer-managed keys are in beta. Attaching one is permanent, an unreachable key service returns a 503 `cmek_key_unreachable`, and revoking a key does not delete data. So a key revocation is not an erasure plan.
- Honest limits: label the area Experimental (only OWASP lists describe agent-specific privacy threats, no regulator text was read), and say the Analyzer's languages and NLP model need checking.

**A common weak answer**

"We run Presidio on the prompt, so PII is handled, and everything is encrypted." One stage only, no recall figure, no reversibility decision, no key owner, and encryption claimed with no evidence.

---

## Question 10 (senior, added 2026-11, deepening) — A customer's security team asks: "Are you SOC 2 certified, HIPAA compliant, and ISO 42001 certified? And is the model vendor?" How do you answer?

**A strong answer contains**

- Answers must point at a document or a setting, with a date: a report name and period, a retention-page feature table, a BAA path, a residency setting. "Yes" from memory is a claim.
- Vendor side from the sources: the Anthropic Trust Center lists SOC 2 Type II, ISO 27001:2022 and ISO/IEC 42001:2023, with reports available on request. Ask which period a report covers and whether its scope includes the API route you use. Say plainly that the Type 1 versus Type 2 distinction and any minimum period were not verified from the AICPA pages, so you do not rely on the split. Same for ISO/IEC 42001: only summaries were read, so treat "organisation, not product" as unconfirmed.
- "HIPAA compliant" is the wrong phrase. HIPAA readiness is an arrangement on the retention page: signed BAA, a HIPAA-enabled organization, features checked against the HIPAA eligible column, and it is an alternative to ZDR. It is enforced at organization level and cannot be disabled by an administrator once enabled. It does not cover Bedrock or Google-managed Claude. Whether PHI is present is a question for the privacy officer.
- Own side: separate what the company holds from what the vendor holds. Your own certification claims need your own documents.
- Sector reviewers ask sector questions: HIPAA minimum necessary, Part 11 audit trails, 17a-4 records, and for banks SR 26-2, which supersedes SR 11-7. You supply facts and mark any retention period "open: legal".
- For Google-managed Claude say it is governed by Google Cloud and that the Google pages read did not mention Claude, so abuse-monitoring and caching rules are an open question.

**A common weak answer**

"Yes, the vendor is SOC 2 and HIPAA compliant, so we are covered." It answers from memory, mixes the vendor's reports with the company's own, uses a state ("compliant") where the source describes an arrangement, and attaches no dated document.

---

## Question 11 (senior, added 2026-11, deepening) — Product wants to reuse the knowledge agent to shortlist job applicants. What changes, and how do you handle it with legal?

**A strong answer contains**

- The use case changes the classification. Employment and workers' management (recruitment, selection) is an Annex III high-risk area, so the earlier "minimal or transparency risk" assumption is void. The classification is an assumption written for legal to confirm, and so is the provider or deployer role.
- Which duties follow depends on the role. As a deployer of a high-risk system (Art. 26), the lesson lists: use per the provider's instructions, assign human oversight to people with competence, training and authority, keep input data relevant and representative where you control it, monitor and report risks and suspend use on a serious incident, keep automatically generated logs under your control for at least six months unless other law says otherwise, and tell workers' representatives and affected workers before workplace use. Your 10.7 audit log is the starting point for the logging duty.
- GDPR does not wait on the AI Act. Art. 22 gives a right not to be subject to a decision based solely on automated processing with significant effects, with human intervention as a safeguard. A DPIA is likelier (automated evaluation or profiling with significant effects), and the privacy officer decides. Special-category data may appear in applicant documents.
- Evidence plan: every EC high-risk obligation either has evidence or is OPEN with an owner and a date. Re-check the EC dates, because they have moved once, and the Annex III high-risk rules are dated 2 December 2027 on the EC page read for this lesson.
- Fines are ceilings from a community copy of the Act (other operator obligations up to EUR 15 million or 3%, whichever is higher). Quote them with that label, never as a prediction.
- Process: bring the change to legal and the privacy officer before building, and re-run the review. Do not settle the classification yourself.

**A common weak answer**

"It is the same agent, just a new prompt, so the existing review still applies." It ignores that a new use case changes the tier, the role questions, the Art. 22 and DPIA questions, and the evidence needed.
