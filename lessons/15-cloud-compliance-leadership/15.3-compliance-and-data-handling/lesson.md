# 15.3 Compliance and data handling in regulated industries

**Outcome:** you can write a data-handling review for Project 3 that a compliance reviewer could sign off or reject.

**Maturity:** this lesson has three layers, and each has its own label.

- **Established** — the data-handling principles: collect only what you need, set retention limits, keep access records, put a contract around every processor, and assess impact before risky processing. The GDPR has been in force for years, and the logging guidance is older than agents.
- **Emerging** — the vendor-specific controls: zero data retention scope, Covered Models, Bedrock retention modes. The vendor pages carry beta labels and model-specific rules, and they change often. Check them each time.
- **Experimental** — how regulators treat agent decisions and agent audit trails. No source in this topic's brief gives agent-specific guidance.

- **Emerging (added 2026-11)** — the NIST AI Risk Management Framework with its Generative AI Profile, and the EU AI Act. Both are real documents, but NIST says the framework is being revised, and the EU dates have already moved once. Neither source read for this lesson gives agent-specific guidance. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework), [EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))

- **Deepening layer (added 2026-11, deepening)** — GDPR breach, subject-rights and transfer rules: **Established**. PII redaction with Presidio: **Established** as a pattern, but the tool itself says it cannot guarantee it finds everything. Customer-managed keys and Enterprise Frontier Safeguards: **Emerging** (beta labels). Banking model-risk rules: **Emerging**, because the old guidance was replaced in April 2026. Agent-specific privacy controls (memory, trace and embedding stores): **Experimental**, because only OWASP lists describe them and no regulator text was read.

**This is engineering guidance, not legal advice.** Your review must state its assumptions and name who has to confirm each legal point, for example the legal team or the privacy officer. (Content team's advice, not from the docs.)

**Cost note:** the written review costs nothing and needs no account. One optional code check in section 5 calls a model, which has a small cost.

---

## 1. Why this matters

**In the job description**

- **R10** — "Partner with security, legal, and compliance teams to ensure agents meet data-handling and regulatory requirements." Those teams do not read your code. They read a document. This lesson teaches you to write that document.
- **P6** — "Experience in a regulated industry (healthcare, finance, life sciences) where data privacy, auditability, and compliance are critical." A data-handling review of a real system you built is direct evidence for this line.

**In real systems**

An agent like Project 3 reads company documents, remembers things about users and sends text to a model vendor. Each of those steps handles data about people. The law puts a duty on the organisation to be "able to demonstrate" that it follows the rules. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/)) That phrase is the reason a reviewer asks for evidence and does not accept claims.

So the engineer's job has two halves. Build the system so the data is handled properly. Then write down what the system does, with proof, so that someone else can approve it or refuse it.

---

## 2. Prerequisites

You need two earlier pieces of work.

- **10.7 Audit logging.** You must have an audit log that answers "who approved what, when, and what did the agent do", and that keeps secrets and personal data out of it. Your review points to that log as evidence.
- **12.2 Project 3 — Build.** You must have the Enterprise Knowledge Agent: retrieval, memory, per-user document permissions and tracing. The review is about this system.

Through 12.2 you already know embeddings, vector stores, memory and traces. This lesson does not re-teach them.

This lesson mentions Amazon Bedrock, which topic 15.1 teaches. 15.1 is not a prerequisite. For this lesson you only need to know that Bedrock is a route for calling Claude through Amazon's cloud instead of calling Anthropic directly. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The vocabulary a reviewer uses

The examples in this lesson use the **GDPR**, the EU regulation numbered 2016/679. It gives clear definitions that reviewers in many industries use. Your own company may fall under other rules as well. Section 7 says what this lesson does not cover.

| Term | Meaning | Source |
|---|---|---|
| **Personal data** | "any information relating to an identified or identifiable natural person". That person is called the **data subject**. | [Art. 4](https://gdpr-info.eu/art-4-gdpr/) |
| **Processing** | "any operation or set of operations which is performed on personal data". Collecting, storing and deleting all count. | [Art. 4](https://gdpr-info.eu/art-4-gdpr/) |
| **Controller** | The party that "determines the purposes and means of the processing". | [Art. 4](https://gdpr-info.eu/art-4-gdpr/) |
| **Processor** | A party that "processes personal data on behalf of the controller". | [Art. 4](https://gdpr-info.eu/art-4-gdpr/) |
| **Pseudonymisation** | Changing data so that it "can no longer be attributed to a specific data subject without the use of additional information". That additional information is kept separately. | [Art. 4](https://gdpr-info.eu/art-4-gdpr/) |

Two more terms appear later. Both belong to the legal team. Use them to ask questions, not to decide.

| Term | Plain meaning | Source |
|---|---|---|
| **Legal basis** | Art. 6(1) says processing is lawful only if at least one of six grounds applies, for example consent, contract, legal obligation or legitimate interests. Legal picks the ground. | [Art. 6](https://gdpr-info.eu/art-6-gdpr/) |
| **Special-category data** | The Art. 9(1) list: racial or ethnic origin, political opinions, religious or philosophical beliefs, trade union membership, genetic data, biometric data for unique identification, data concerning health, and data concerning sex life or sexual orientation. Processing it is prohibited unless an exception applies. The brief did not read the exceptions. | [Art. 9](https://gdpr-info.eu/art-9-gdpr/) |

Two things follow for an agent.

- "Processing" is very wide. Storing a document chunk is processing. Deleting it is processing too.
- Your company is usually the controller, because it decides why and how the agent uses the data. The companies whose services the agent sends data to act for you. Section 3.4 says which vendor is the processor on which route.

### 3.2 The six principles and the one that demands proof

The GDPR lists six principles for personal data. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/))

| Principle | One-line meaning | Question for Project 3 |
|---|---|---|
| Lawfulness, fairness and transparency | Legal, fair, open. | Does legal agree there is a legal ground for this processing? |
| Purpose limitation | Defined purposes, no conflicting later use. | Is the data used only to answer staff questions? |
| Data minimisation | Only what the purpose needs. | Does the agent index fields it never uses? |
| Accuracy | Correct; erase or fix inaccurate data. | Can a wrong memory entry be corrected? |
| Storage limitation | Identifiable only as long as needed. | How long is each store kept? |
| Integrity and confidentiality | Secured against unauthorised processing, loss and damage. | Who can read each store? |

The right-hand column is the content team's mapping, not text from the regulation.

Then comes **accountability**: the controller is responsible for the six principles and "must be able to demonstrate" compliance. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/)) Keep this in mind for the rest of the lesson. A sentence such as "data is deleted after 90 days" is a claim. A config file path, a log line or a test result is evidence.

### 3.3 The documents a compliance team keeps

Your review is not one of these legal documents. It is the engineering input that the compliance team needs to write or update them. (Content team's framing.) Know what each one asks for, so that your review supplies it.

**The record of processing.** The controller's record must contain: the controller's identity and contact details; the purposes; the categories of data subjects and of personal data; the categories of recipients; transfers to third countries; "where possible" the expected time limits for erasure per category; and "where possible" a general description of the security measures. It must be in writing, electronic form is allowed, and it must be made available to the supervisory authority (the regulator) on request. ([Art. 30](https://gdpr-info.eu/art-30-gdpr/))

**The processor contract.** Processing by a processor must be governed by a binding contract. The contract must require the processor to: process only on the controller's documented instructions; bind its staff to confidentiality; apply security measures; follow the conditions for sub-processors; help with data subject requests; delete or return all personal data when the service ends; and allow audits and inspections. A processor may not bring in another processor without the controller's prior written authorisation. ([Art. 28](https://gdpr-info.eu/art-28-gdpr/)) A **sub-processor** is that "other processor": a company your processor uses in turn.

**The DPIA.** A **data protection impact assessment** is needed before processing that is "likely to result in a high risk to the rights and freedoms of natural persons", especially with new technologies. The listed cases include automated evaluation or profiling with legal or similarly significant effects, large-scale processing of special-category or criminal-offence data, and large-scale public monitoring. ([Art. 35](https://gdpr-info.eu/art-35-gdpr/)) At minimum a DPIA contains: a description of the processing and its aims; its necessity and proportionality; the risks to individuals; and the measures to address those risks, including safeguards, security and ways to show compliance. ([Art. 35](https://gdpr-info.eu/art-35-gdpr/))

Whether Project 3 needs a DPIA is a decision for the privacy officer, not for you. Your review gives them the facts to decide.

**Security measures.** The examples in the regulation are: pseudonymising and encrypting personal data; keeping systems confidential, intact, available and resilient; restoring access quickly after an incident; and "regularly testing, assessing and evaluating" how well the measures work. The risks to consider are accidental or unlawful destruction, loss, alteration, and unauthorised disclosure or access. ([Art. 32](https://gdpr-info.eu/art-32-gdpr/))

### 3.4 What the model vendor keeps

**Retention** means how long a party keeps data before deleting it. Your review must state retention for your own stores and for the vendor's side. The answer depends on the **route**, meaning the way your agent reaches the model.

**Who is the processor.** On the first-party Claude API, on Claude Platform on AWS, on Anthropic-managed Claude on Google Cloud and on Claude in Microsoft Foundry, Anthropic is the data processor. On Amazon Bedrock and on Google-managed Claude on Google Cloud, the cloud provider is the data processor. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Anthropic's stated commitments.** Retained data is never used for model training without express permission. Conversation content, meaning prompts and outputs, "is not retained by default". The exception is a group called **Covered Models**, which "require 30-day retention". ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Covered Models.** The page names Claude Fable 5, 5.1 and 5.2 and Claude Mythos 5, 5.1 and 5.2. If the organization or workspace has no retention enabled, a request to one of these models fails with `400 invalid_request_error` and the message "In order to access this model, your organization or workspace must have data retention enabled." ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) The page shows this error for requests to Claude Fable 5. It does not state that the other Covered Models return the same message. Legacy ZDR is not available for Covered Models "unless expressly authorized by Anthropic". An organization with Legacy ZDR can enable 30-day retention for one specific workspace only (Console, Data retention, "Standard data retention"). Other workspaces keep Legacy ZDR, and the Default Workspace always follows the organization's setting. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) So model choice is also a retention choice. A "zero retention" policy plus a Covered Model is a conflict to flag in your review.

**Three data handling arrangements on the Claude API.** ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

- **Legacy zero data retention (Legacy ZDR).** Anthropic "does not store customer prompts or responses at rest after the API response is returned". You request it through Anthropic sales, and it is enabled per organization.
- **HIPAA readiness.** It is an alternative to ZDR, not an add-on. The page says: "If your organization handles PHI, HIPAA readiness is the arrangement to use; you do not also need ZDR". The two have different eligible-feature columns, so for PHI check features against the HIPAA eligible column, not the Legacy ZDR column. It needs a signed BAA and a HIPAA-enabled organization. A **BAA** is a Business Associate Agreement. The retention page names it as a setup step: a standard BAA can be reviewed and executed in the Claude Console by an organization admin, and "an authorized legal representative of your organization" accepts it. A negotiated or custom BAA goes through Anthropic sales. **PHI** is protected health information. The page says it "includes any individually identifiable health information". **HIPAA** is the health-privacy rules these terms come from. Section 3.13 reports parts of the HIPAA rules. Ask your compliance team which duties apply. HIPAA readiness is enforced at organization level, so use a separate organization for other work. Once enabled, an administrator cannot disable it. Do not put PHI in JSON schema definitions: property names, `enum`, `const` or `pattern`. It is not available on Claude Platform on AWS, and it does not cover Amazon Bedrock or Google-managed Claude. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))
- **Enterprise Frontier Safeguards (EFS ZDR).** In beta. (Detail added 2026-11, deepening.) The Anthropic EFS page says "Anthropic doesn't retain your prompts and responses". Instead, "Sealed Safety Data" (prompts, responses and reasoning, encrypted in Anthropic's format) is written to storage that you own. EFS requires your own bucket: a workspace on Anthropic-managed storage is not on EFS. Anthropic Human Review is always off, so your own team reviews flagged "Safety Cases". There is no Anthropic charge; your cloud provider bills the storage. EFS applies to a whole workspace (every model in it). It covers Messages API requests. It does not cover data that platform features store for their own use: code execution containers, Files API uploads, Batch API results and Managed Agents sessions. Access is requested through the account team or the EFS request form, and then an Organization Admin accepts terms on the Console Programs page. On Bedrock, access is through AWS. ([EFS overview](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview)) EFS ZDR is also the route the retention page names for using Covered Models without retaining content. Legacy ZDR, by contrast, is per organization and excludes Covered Models unless Anthropic expressly authorizes them. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) **Failure mode to check:** a review that says "EFS" but whose workspace still points at Anthropic-managed storage. Ask for the bucket name as evidence.

**Not every feature is eligible for Legacy ZDR.** ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

| Feature | Under Legacy ZDR |
|---|---|
| Files API | Not eligible. Files are kept until deleted or expired. |
| Batch processing | Not eligible. 29-day retention. |
| Code execution | Not eligible. Container data is kept up to 30 days. |
| Agent Skills, MCP connector | Not eligible. |
| Claude Managed Agents | Not eligible. Transcripts persist until deleted. |
| Structured outputs | Only the JSON schema is cached, up to 24 hours since last use. |
| Prompt caching, memory tool (client-side) | Eligible. |

This table is a subset. The full table on the page also marks Message threads, User profiles and MCP tunnels "No", and has a "Yes (qualified)" value. Check every feature you use against the full eligibility table. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

In a HIPAA-enabled organization, a request that uses a non-eligible feature gets a `400` `invalid_request_error`. The message starts "The requested features are not available for HIPAA-regulated organizations without Zero Data Retention:". That wording is the API's own and does not mean ZDR is required. Client-side tools whose Details column says they are not blocked are an exception. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

Under Legacy ZDR alone, a "Not eligible" feature is not blocked. The API does not return an error. The request simply is not zero-retention for that data, and the feature's own retention policy applies. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) So "the API accepted it" is not evidence of ZDR.

**Zero is not always zero.** Even with ZDR or HIPAA readiness, "if a chat or session is flagged, Anthropic may retain inputs and outputs for up to 2 years". Data may also be retained where the law requires it. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) Write this exception into your review. Do not write "the vendor keeps nothing".

**Bedrock has retention modes.** On Bedrock, retention is a mode set per Region and per account or per project. ([bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

| Mode | Meaning |
|---|---|
| `none` | Zero data retention. Nothing is written to durable storage or shared with the provider. |
| `default` | The model's own retention policy. AWS may retain for safety and abuse prevention. |
| `aws_review` | Retained and may be reviewed by AWS. Not shared with the provider. For models that require `aws_review` (currently Claude Fable 5, 5.1 and 5.2), prompts and completions are kept within the AWS boundary for up to 30 days. Setting `aws_review` does not make other models retain data. Your mode "sets the most retention that you allow"; each model's `allowed_modes` decides what happens. |
| `provider_data_share` | Legacy. Handled the same as `aws_review`. |
| `inherit` | No opinion. Defer to the broader scope. |

The order from least to most retention is `none < default < aws_review < provider_data_share`. The effective mode is the first value that is not `inherit`, looking at the project, then the account, then the model's default. If a model requires more retention than your mode allows, the model shows `status: "unavailable"`, and a request on bedrock-runtime fails with a `ValidationException`. ([bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

On Bedrock, model providers have no access to the accounts where models are deployed, so "they don't have access to Amazon Bedrock logs or to customer prompts and completions". ([bedrock-protection](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html))

Google Cloud is covered in section 3.20 (added 2026-11, deepening).

### 3.5 Where the data is processed and stored

**Data residency** means the geography where data is processed or stored. The Claude API has two separate controls. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))

- **`inference_geo`** is set on each request, or as a default for the workspace. It says where the model may run. Two workspace settings restrict it: `allowed_inference_geos` lists the geos the workspace may use (a request outside the list returns a 400), and `default_inference_geo` is the fallback when a request omits the field (it must be one of the allowed geos). Both are set in the Console Data residency page or in the `data_residency` object of the Admin API workspace requests. The values are `"global"` (the default, any geography) and `"us"` (US-only infrastructure). The response field `usage.inference_geo` shows where inference actually ran. US-only inference costs 1.1 times the normal price. It needs Claude 4.6 or later; older models return a 400 error.
- **Workspace geo** says where data is stored at rest and where endpoint processing (such as image transcoding and code execution) occurs. A workspace is a unit inside your Anthropic organization. The geo is set when the workspace is created, only `"us"` exists, and it cannot be changed.

`inference_geo` does not apply on Bedrock or on Google-managed Claude. There the region comes from the endpoint URL or the inference profile. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))

The brief lists no value other than `"global"` and `"us"`. If your reviewer needs another geography, record that as an open item and ask the vendor. Do not guess.

### 3.6 Erasure and the retention conflict

A data subject can ask for erasure. The controller must erase "without undue delay" when, for example, the data is no longer needed for its purpose, consent is withdrawn and no other legal ground exists, the data subject objects, or the data was processed unlawfully. There are exceptions, which include a legal obligation to keep the data and the establishment, exercise or defence of legal claims. ([Art. 17](https://gdpr-info.eu/art-17-gdpr/))

Logs pull the other way. The OWASP logging guidance from topic 10.7 says logs "must not be destroyed before the duration of the required data retention period" and "must not be kept beyond this time". It also says "Never log data unless it is legally sanctioned". ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), cited from the 10.7 brief)

So there is a conflict to reason through: an erasure request against audit-log retention. You do not settle it yourself. In the review you describe the conflict, say what the system does today, and ask the compliance owner to decide. This is one reason topic 10.7 kept personal data out of the audit log: a log with no personal data in it has little to erase. (Content team's advice.)

The same advice applies to the retention period itself. The compliance owner sets it. You propose a number and justify it. You never invent a legal requirement. Section 3.13 (added 2026-11, deepening) reports what a few sector rules say. It still gives you no industry retention period to adopt. The compliance owner sets it.

### 3.7 Decisions made by an agent

A data subject has the right "not to be subject to a decision based solely on automated processing" that has a legal or similarly significant effect. Where an exception applies, the safeguards include "the right to obtain human intervention", the right to state one's view, and the right to contest the decision. ([Art. 22](https://gdpr-info.eu/art-22-gdpr/))

Project 3 answers questions from documents. Whether any of its outputs count as such a decision is for legal to judge. Your review should say plainly what the agent decides on its own and where a person is involved. How regulators apply this to agents is the **Experimental** part of this topic: the brief found no agent-specific guidance.

### 3.8 NIST AI Risk Management Framework and its Generative AI Profile (added 2026-11)

The **NIST AI Risk Management Framework** (AI RMF) is intended for voluntary use. It was released on January 26, 2023. NIST's page says AI RMF 1.0 "is being revised as part of the White House AI Action Plan", so check for a newer version before you rely on this lesson. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework))

It has four **functions**, meaning four groups of risk work. ([NIST Core](https://airc.nist.gov/airmf-resources/airmf/5-sec-core/))

| Function | What NIST says it is |
|---|---|
| Govern | "govern is a cross-cutting function that is infused throughout AI risk management and enables the other functions" |
| Map | "The map function establishes the context to frame risks related to an AI system." |
| Measure | "The measure function employs quantitative, qualitative, or mixed-method tools, techniques, and methodologies … to analyze, assess, benchmark, and monitor AI risk and related impacts." |
| Manage | "The manage function entails allocating risk resources to mapped and measured risks … on a regular basis and as defined by the govern function." |

The **Generative AI Profile** is titled "NIST-AI-600-1, Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile" and is dated July 26, 2024. NIST calls it "a cross-sectoral profile of and companion resource for the AI Risk Management Framework" and says it is for voluntary use. A companion AI RMF Playbook is also published. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework), [publication page](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence))

**What this lesson cannot tell you.** The full AI 600-1 text could not be read when this lesson was prepared: the PDF returned only binary data. So the lesson gives none of its suggested actions. The names of its 12 risks come from secondary sources and are in section 3.18. Open the document at https://doi.org/10.6028/NIST.AI.600-1 before you cite it. ([publication page](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence))

**How to use it in your review.** The content team suggests using the four function names as a vocabulary to organise your Project 3 review: Govern for owners and sign-off, Map for system context, data flows and users, Measure for evals, logs and tests, Manage for incident handling, deletion and open risks. This mapping is our suggestion, not NIST text. Section 4 shows where each review part lands.

#### The 19 Core categories (added 2026-11, deepening)

Each function is split into **categories**, and each category has **subcategories**. The Core page lists 19 categories: GOVERN 1-6, MAP 1-5, MEASURE 1-4 and MANAGE 1-4. The statements below are quoted from that page. The fetch tool cut the longer ones at about 125 characters, so a statement that ends in "…" shows only its opening, not the full text. The subcategories were not read. ([NIST Core](https://airc.nist.gov/airmf-resources/airmf/5-sec-core/))

| ID | Category statement (opening text from the page) |
|---|---|
| GOVERN 1 | "Policies, processes, procedures, and practices across the organization related to the mapping, measuring, and managing…" |
| GOVERN 2 | "Accountability structures are in place so that the appropriate teams and individuals are empowered…" |
| GOVERN 3 | "Workforce diversity, equity, inclusion, and accessibility processes are prioritized in the mapping, measuring…" |
| GOVERN 4 | "Organizational teams are committed to a culture that considers and communicates AI risk." |
| GOVERN 5 | "Processes are in place for robust engagement with relevant AI actors." |
| GOVERN 6 | "Policies and procedures are in place to address AI risks and benefits arising from third-party software and data…" |
| MAP 1 | "Context is established and understood." |
| MAP 2 | "Categorization of the AI system is performed." |
| MAP 3 | "AI capabilities, targeted usage, goals, and expected benefits and costs compared with appropriate benchmarks…" |
| MAP 4 | "Risks and benefits are mapped for all components of the AI system including third-party software and data." |
| MAP 5 | "Impacts to individuals, groups, communities, organizations, and society are characterized." |
| MEASURE 1 | "Appropriate methods and metrics are identified and applied." |
| MEASURE 2 | "AI systems are evaluated for trustworthy characteristics." |
| MEASURE 3 | "Mechanisms for tracking identified AI risks over time are in place." |
| MEASURE 4 | "Feedback about efficacy of measurement is gathered and assessed." |
| MANAGE 1 | "AI risks based on assessments and other analytical output from the MAP and MEASURE functions are prioritized…" |
| MANAGE 2 | "Strategies to maximize AI benefits and minimize negative impacts are planned, prepared, implemented…" |
| MANAGE 3 | "AI risks and benefits from third-party entities are managed." |
| MANAGE 4 | "Risk treatments, including response and recovery, and communication plans for the identified and measured AI risks…" |

**Where the main categories land in the Project 3 review.** The "where it lands" column is the content team's mapping. The page does not say which category fits which review row, and the subcategories were not read, so a reviewer may map differently.

| ID | Where it lands in the Project 3 review (content team's mapping) |
|---|---|
| GOVERN 2 (accountability) | The owner column on every open item, and the sign-off block with its reject conditions (step 11). |
| GOVERN 6 (third-party software and data) | The processor and sub-processor list (step 4) and the vendor evidence rows (section 3.14): retention arrangement, BAA path, Trust Center reports. |
| MAP 4 (all components, including third-party) | The data-flow diagram and inventory (steps 1-2): model vendor, cloud, vector store, tracing tool, each shown as a component. |
| MEASURE 3 (tracking risks over time) | The "Checked:" dates, the re-check on every release, the breach log and the recall figure for redaction that you re-measure (steps 14, 15, 18). |
| MANAGE 3 (third-party risks managed) | What happens when a vendor setting or term changes: the feature check against the eligibility table, and the CMEK and key rows (section 3.16). |
| MANAGE 4 (response, recovery and communication plans) | The incident row: time aware, who calls the privacy officer, the Art. 33 and 34 notices (step 15). |

Use the IDs in the review's AI RMF table (step 13) as a second column next to the function name, so a reader who works in AI RMF terms can jump straight to the row. Because GOVERN 6, MAP 4 and MANAGE 3 all mention third parties, a vendor row in your review can honestly cite all three: the first for the policy, the second for the component list, the third for managing the risk.

### 3.9 The EU AI Act in five minutes (added 2026-11)

The **EU AI Act** is a law, and it is separate from the GDPR. The GDPR is about personal data. The AI Act sorts AI systems by risk. The facts below come from the European Commission (EC) page. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))

**The four tiers.**

| Tier | What the EC page says |
|---|---|
| Unacceptable risk | Banned: "All AI systems considered a clear threat to the safety, livelihoods and rights of people are banned." The page lists nine prohibited practices, including social scoring and emotion recognition in workplaces and education. |
| High risk | Examples: critical infrastructure, education, employment, law enforcement. Strict obligations apply before market entry. |
| Transparency risk | Disclosure duties. |
| Minimal or no risk | No rules. |

The EC page's graphic labels the transparency tier "limited risk"; the text calls it "transparency risk". It is the same tier.

**High-risk obligations** listed by the EC: risk assessment and mitigation, high-quality datasets, activity logging, detailed documentation, clear information for deployers, human oversight, robustness, cybersecurity and accuracy. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)) "Activity logging" links straight to your 10.7 audit log. Human oversight echoes the GDPR Art. 22 safeguards in section 3.7. That second link is the content team's observation.

**Transparency duties.** "Providers of generative AI have to ensure that AI-generated content is identifiable". Chatbot users should be told they are dealing with a machine. Deepfakes and certain public-interest text must be clearly labelled. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))

**Provider and deployer.** A community summary (not official) says providers carry most high-risk duties: risk management system, data governance, technical documentation, logging, instructions for use, human oversight, quality management system, conformity assessment, CE marking and EU database registration. **Deployers** use an AI system "in a professional capacity" and have fewer duties, which that page does not list. The Act applies to EU deployers and to third-country deployers whose system output is used in the EU. ([summary](https://artificialintelligenceact.eu/high-level-summary/)) Which role your company holds depends on the facts. Legal decides. This lesson does not assert it.

**General-purpose AI (GPAI) models.** The same community summary says GPAI model providers must prepare technical documentation, inform downstream providers, follow a copyright policy and publish a training-content summary. Models with systemic risk (that page: training compute above 10^25 FLOPs) have extra duties. A voluntary Code of Practice was published on 10 July 2025. ([summary](https://artificialintelligenceact.eu/high-level-summary/)) The content team's conclusion is that an agent builder who only calls a vendor model is usually a downstream user, not the GPAI provider. Legal confirms.

**Dates, as the EC page showed them on 2026-11-26. Re-check the page, because they have moved once already.** ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))

| Date | What starts |
|---|---|
| 1 August 2024 | In force |
| 2 February 2025 | Prohibitions 1-8 and AI literacy (Prohibition 9 follows in December 2026) |
| 2 August 2025 | Governance and GPAI obligations |
| 2 August 2026 | The AI Office and Member State authorities become "responsible for implementing, supervising and enforcing the AI Act". The page also says the Act became applicable on this date, with some exceptions. |
| August 2026 | Transparency rules (the duties most likely to touch Project 3) |
| December 2026 | Prohibition 9: AI systems generating non-consensual sexually explicit content or child sexual abuse material (added through the AI Omnibus) |
| 2 December 2027 | Annex III high-risk rules (extended by the omnibus) |
| 2 August 2028 | High-risk rules for systems embedded in regulated products (extended) |

The EC page says the "AI Omnibus" was adopted 19 November 2025, reached political agreement on 7 May 2026 and entered into force on 27 July 2026. The community page and the EC page agree that Article 50 transparency starts in August 2026, so there is no conflict on that date. Other date details on the community page may differ from the EC page. Prefer the EC page. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai), [summary](https://artificialintelligenceact.eu/high-level-summary/))

**Penalties.** The EC page gives no fine amounts. It says only that the AI Office can "issue fines for non-compliance" for GPAI models. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)) The fine ceilings in the Act's Article 99 are in section 3.19 (added 2026-11, deepening).

**What was not read.** The Act text on EUR-Lex and the omnibus text were not opened. Articles 50, 26 and 99 and Annex III were read on a community copy (section 3.19). Treat this section as orientation only.

**Use it as a classification exercise.** The content team suggests you decide which tier Project 3 falls in, and write the answer as an assumption for legal to confirm. A document question-and-answer agent is likely minimal or transparency risk. A hiring or credit-scoring use would be Annex III high risk. (Content team's advice, not from the docs.)

### 3.10 Breach notification: the 72-hour clock (added 2026-11, deepening)

In this lesson a **breach** means an incident that exposes personal data, for example a trace store opened to the wrong people. (Plain meaning from the content team, not the legal definition.) The GDPR gives hard deadlines. GDPR articles were read on a community copy, so confirm wording with legal.

**Art. 33, telling the regulator.** ([Art. 33](https://gdpr-info.eu/art-33-gdpr/))

- The controller notifies the supervisory authority "without undue delay and, where feasible, not later than 72 hours after having become aware of it". The exception: the breach is unlikely to risk individuals' rights and freedoms. A later notice "shall be accompanied by reasons for the delay".
- A processor "shall notify the controller without undue delay after becoming aware of a personal data breach" (Art. 33(2)).
- The notice must at least describe: the nature of the breach (categories and approximate numbers of data subjects and records); the DPO (data protection officer) or other contact point; the likely consequences; and the measures taken or proposed (Art. 33(3)).
- Information may be given in phases (Art. 33(4)).
- The controller must document every breach, with facts, effects and remedial action, so the authority can verify compliance (Art. 33(5)).

**Art. 34, telling the people.** Where a breach is "likely to result in a high risk", the controller must tell the data subject "without undue delay", in clear and plain language. Three exceptions exist: (a) protection measures such as encryption were applied to the affected data and render it "unintelligible to any person who is not authorised to access it"; (b) later measures mean the high risk is no longer likely; (c) it would take disproportionate effort, and then a public communication is used instead. The authority may also require the notice. ([Art. 34](https://gdpr-info.eu/art-34-gdpr/))

**What this means for Project 3 (content team's advice).**

- The clock starts at awareness, so record the time you became aware for each incident.
- Keep a breach log with the Art. 33(3) fields, even for incidents you decide not to report. Art. 33(5) asks for all of them.
- If your team acts as a processor for another company, tell that controller fast.
- Whether a vendor-side breach starts your clock at the vendor's notice is a legal question. Ask legal.
- Failure mode: free-text stores (traces, memory) are where personal data hides, so the "categories and approximate numbers" in Art. 33(3) cannot be answered unless you already have the inventory from section 4. The Art. 34(3)(a) encryption exception only helps if the data was really encrypted, so link it to the key evidence in section 3.16.

### 3.11 Data subject requests: access and portability (added 2026-11, deepening)

Erasure (Art. 17) is in section 3.6. Two more rights matter for an agent that stores data about people.

- **Art. 12(3), the response time.** Reply "without undue delay and in any event within one month of receipt". It may be extended by two further months for complexity or volume, with notice of the extension and reasons within the first month. ([Art. 12](https://gdpr-info.eu/art-12-gdpr/))
- **Art. 15, access.** The subject can ask for confirmation whether their data is processed and for access to it. The reply also covers: (a) the purposes; (b) the categories of data; (c) the recipients, "in particular recipients in third countries"; (d) the storage period or criteria; (e) the rights to rectification, erasure, restriction and objection; (f) the right to complain; (g) the source if the data was not collected from the subject; (h) the existence of automated decision-making (Art. 22) with "meaningful information about the logic involved". A copy is given, in a commonly used electronic form for electronic requests (15(3)). It must not adversely affect the rights of others (15(4)). ([Art. 15](https://gdpr-info.eu/art-15-gdpr/))
- **Art. 20, portability.** The subject can receive the data they "provided" in "a structured, commonly used and machine-readable format" and transmit it to another controller. It applies only where processing is based on consent or contract and is "carried out by automated means". Direct controller-to-controller transfer is required "where technically feasible". ([Art. 20](https://gdpr-info.eu/art-20-gdpr/))

**Why this matters for the data inventory.** Art. 15 asks for purposes, recipients and storage periods. Those are the columns of your inventory. If the inventory is complete, an access request becomes a query. If not, it becomes a hunt. (Content team's observation.)

**Subject access test (content team's advice).** Pick a fake user. Show that you can list every store holding their data: documents, embeddings, memory, traces, audit log. Plan to find data in traces, because they are free text. Art. 15(4) means a reply that includes other people's data (a chat quoting a colleague) needs a human check before it goes out.

### 3.12 International transfers (added 2026-11, deepening)

A **transfer** sends personal data to a **third country**, meaning a country outside the EU. A model call to a vendor that runs outside the EU can be a transfer. Chapter V of the GDPR sets the conditions. ([Art. 44](https://gdpr-info.eu/art-44-gdpr/))

1. **Adequacy decision (Art. 45(1)).** Allowed where the European Commission has decided the country "ensures an adequate level of protection". No specific authorisation is needed. ([Art. 45](https://gdpr-info.eu/art-45-gdpr/))
2. **Appropriate safeguards (Art. 46(2)),** when there is no adequacy decision: (a) a legally binding instrument between public bodies; (b) binding corporate rules (Art. 47); (c) Commission standard data protection clauses; (d) supervisory-authority clauses approved by the Commission; (e) an approved code of conduct plus binding commitments; (f) an approved certification plus binding commitments. ([Art. 46](https://gdpr-info.eu/art-46-gdpr/))
3. **Derogations (Art. 49(1)),** when neither applies. Examples: explicit consent after being warned of the risks; need for a contract; public interest; legal claims; vital interests; a public register. ([Art. 49](https://gdpr-info.eu/art-49-gdpr/))

**Residency of the model call is one input only.** Your controls for it: `inference_geo` and workspace geo (section 3.5), the cloud endpoint you pick (section 3.20), and the retention facts (section 3.4). None of them is a legal transfer mechanism. Which of the three routes above applies is legal's decision. In the review, write the route, the region and "transfer basis: OPEN, owner Legal". (The last sentence is content team's advice.)

### 3.13 Sector rules: HIPAA, finance, life sciences (added 2026-11, deepening)

These rules were read on Cornell LII, a community copy of the US federal regulations, and on Federal Reserve pages. The HHS pages returned HTTP 403, so no HHS guidance was read. Every row below is legal-owned. The skill here is asking the right question and marking the row "open: legal". It is not stating a retention period. (Content team's advice.)

| Rule | What the text read says | Question for Project 3 |
|---|---|---|
| HIPAA minimum necessary, [45 CFR 164.502(b)(1)](https://www.law.cornell.edu/cfr/text/45/164.502) | A covered entity or business associate must "make reasonable efforts to limit protected health information to the minimum necessary". Not applied to: disclosures to a provider for treatment; to the individual; under a valid authorization; to the HHS Secretary for compliance; required by law; required for HIPAA Administrative Simplification compliance. | Does the agent index or send PHI fields it never uses? |
| HIPAA Security Rule, [164.306](https://www.law.cornell.edu/cfr/text/45/164.306) | Ensure "the confidentiality, integrity, and availability of all electronic protected health information"; protect against reasonably anticipated threats and impermissible uses or disclosures; ensure workforce compliance. Implementation specifications are "Required" (must implement) or "Addressable" (assess whether reasonable and appropriate; if not, document why and, where reasonable, implement an equivalent alternative). | For each control, is it Required or Addressable? If Addressable and skipped, where is the written reason? |
| HIPAA de-identification, [164.514](https://www.law.cornell.edu/cfr/text/45/164.514) | Health information is de-identified when it does not identify an individual and there is no reasonable basis to believe it can. Two routes: (b)(1) a qualified expert finds the risk "very small" and documents the analysis; (b)(2) removal of listed identifiers, 18 categories lettered (A) to (R), with no actual knowledge that the remainder could identify someone. | Is a "de-identified" claim backed by one of the two routes, or only by a regex? |
| SEC Rule 17a-4(f), [17 CFR 240.17a-4](https://www.law.cornell.edu/cfr/text/17/240.17a-4) | Electronic records: a system that "maintains a complete time-stamped audit trail", or preserve records "exclusively in a non-rewriteable, non-erasable format" (alternatives). Records kept "not less than 6 years, the first two years in an easily accessible place"; communications (b)(4) "not less than three years". | Are the agent's prompts and outputs "records"? The page does not answer this. Legal decides. |
| FDA 21 CFR 11.10, [Part 11](https://www.law.cornell.edu/cfr/text/21/11.10) | Closed systems: (a) validation of systems "to ensure accuracy, reliability, consistent intended performance"; (d) "limiting system access to authorized individuals"; (e) "secure, computer-generated, time-stamped audit trails" that must not obscure previously recorded information. | Does the 10.7 audit log meet (e), and does an edit leave the old value visible? |
| FDA Part 11 scope guidance, [FDA](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application) | FDA "will narrowly interpret the scope of part 11". The guidance is nonbinding. It describes enforcement discretion for validation, audit-trail and record-protection requirements, based on "a justified and documented risk assessment". Predicate rules (the underlying FDA record-keeping rules; the term GxP was not defined by a page read) still apply. | Who owns the documented risk assessment? |
| Bank model risk, [SR 26-2](https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm) | Dated 17 April 2026. It transmits "Revised Guidance on Model Risk Management" from the Board, OCC and FDIC and "supersedes and replaces SR letter 11-7" and SR letter 21-8. It is expected to be most relevant to banking organizations with over $30 billion in total assets that the Federal Reserve regulates. | Does the review cite SR 11-7 as current? That is out of date. |

More facts on SR 26-2 ([guidance page](https://www.federalreserve.gov/frrs/guidance/supervisory-guidance-on-model-risk-management.htm), read through a summary): it defines "model risk" as "the potential for adverse financial consequences associated with models" and "effective challenge" as "the critical analysis conducted by objective experts who evaluate model risk". Its core sections are Model Development and Model Use, Model Validation and Monitoring, and Governance and Controls. An effective model inventory "includes sufficient information to understand model risks". Footnote 3 states "Generative AI and agentic AI models are novel and rapidly evolving" and, per the summary, places them outside the guidance's scope. The footnote was read only through the summary, because the PDF was unreadable. (Content team's advice: a bank's model-risk team may still apply the principles to an agent by policy. Ask them.)

**What could not be verified.** The term "GxP" and any life-science retention period were not defined by a page opened for this lesson. The HHS guidance was not read. Whether 17a-4 or Part 11 treat agent prompts and outputs as records is not answered by any page read. PCI DSS, SOX and other regulators' rules were not opened.

### 3.14 Assurance reports and vendor due diligence (added 2026-11, deepening)

A **vendor questionnaire** is a list of security and privacy questions your customer or your own security team sends a vendor. A **SOC 2** report is an audit report by a CPA (certified public accountant) about a service organisation's controls. The **AICPA** is the US accounting body that publishes the SOC suite.

- **SOC.** The AICPA calls SOC "a suite of service offerings CPAs may provide in connection with system-level controls of a service organization", used to "assess and address the risks associated with outsourcing services". A linked publication title names the Trust Services Criteria areas: Security, Availability, Processing Integrity, Confidentiality, or Privacy. ([AICPA](https://www.aicpa-cima.com/resources/landing/system-and-organization-controls-soc-suite-of-services))
- **Type 1 and Type 2: not verified.** The AICPA pages opened do not define them. Vendor and search summaries say Type 1 tests control design at one date and Type 2 also tests operation over a period, but those sources disagreed on any minimum period. This lesson states no minimum and does not rely on the split. The practical question stays the same: ask which period the report covers and whether its scope includes the API route you use. (Last sentence is content team's advice.)
- **Anthropic's Trust Center** lists "SOC 2 Type II", "ISO 27001:2022" and "ISO/IEC 42001:2023", with certificates and reports downloadable after clicking "request access". It also lists a "HIPAA-Ready Offering Implementation Guide" and a "Business Associate Addendum" (names as returned; access by request). ([Trust Center](https://trust.anthropic.com/))
- **ISO/IEC 42001: not verified.** iso.org returned 403. Only search-result summaries were available: an AI management system standard, voluntary certification of an organisation's management system and not of products. Treat this as unconfirmed until you open the standard's page.

**The rule for questionnaires.** An answer is evidence only if it points at a document or a setting. The documentable Anthropic items opened for this lesson are: the retention arrangement and feature table (section 3.4), the BAA path (section 3.4), residency controls (section 3.5), Trust Center reports and customer-managed keys (section 3.16). ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) Date every answer. Never answer "yes" from memory. (Last two sentences: content team's advice.)

### 3.15 Technical control: PII redaction (added 2026-11, deepening)

**Redaction** means removing or replacing personal data before it travels on. **Presidio** is an open-source toolkit with two parts: the **Analyzer** identifies PII in text, and the **Anonymizer** de-identifies the entities the Analyzer found, using **operators**. The page warns "there is no guarantee that Presidio will find all sensitive information", so extra protections are needed. ([Presidio](https://presidio.dataprivacystack.org/))

**Anonymizer operators** ([Presidio Anonymizer](https://presidio.dataprivacystack.org/anonymizer/)):

| Operator | Effect | Parameters |
|---|---|---|
| `replace` | Substitutes a new value. If empty, the entity type such as `<PHONE_NUMBER>` is used. | `new_value` |
| `redact` | Removes the entity. | none listed |
| `hash` | Salted hash. | `hash_type` (`sha256` default or `sha512`); `salt` optional, random per entity if omitted (random is the default since version 2.2.361), so give a consistent salt to keep referential integrity. A salt must be at least 128 bits (16 bytes); the operator enforces this, so a short salt such as "salt-1" is rejected. The page says the salt should be discarded once all data is anonymized, should never appear in the output, and Presidio does not store salts, so you manage them securely. |
| `mask` | Masks characters. | `chars_to_mask`, `masking_char`, `from_end` |
| `encrypt` | Encrypts; reversible with `decrypt`. | `key` |
| `custom` | Your function. | `lambda` returning a string |
| `keep` | Leaves unmodified. | none |
| `surrogate_ahds` | Medical surrogates via Azure Health Data Services. | needs `pip install presidio-anonymizer[ahds]` |

If you give no operators, or no `DEFAULT` key, `replace` is used for all entities. The deanonymize operator is `decrypt`, with the same `key`.

**Reversible or not.** `encrypt` with `decrypt` can restore the original text. That is a pseudonymisation-style choice (Art. 4(5), section 3.1). `redact` and `replace` cannot restore it. Whether a salted hash counts as anonymous is a legal question, because Art. 4(5) says the additional information must be kept separately. ([Presidio Anonymizer](https://presidio.dataprivacystack.org/anonymizer/), [Art. 4](https://gdpr-info.eu/art-4-gdpr/))

**OWASP LLM02:2025 (Sensitive Information Disclosure)** names these mitigations: "Sanitization" (scrub or mask sensitive data, strict input validation); "Access Controls" (least privilege, restrict external data sources); "Federated Learning and Privacy Techniques" (differential privacy); "User Education and Transparency" (publish retention, usage and deletion policies); "Secure System Configuration"; "Advanced Techniques" (homomorphic encryption, tokenization and pattern-based redaction). It also says system-prompt restrictions on data types may be bypassed by prompt injection, so they should not be the only safeguard. ([OWASP LLM02](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/))

**Placement (content team's advice).**

- Redact before the prompt is built, before embedding, and before traces are exported. One point is not enough.
- Test with a labelled synthetic set and report recall, because Presidio gives no guarantee.
- Decide per stage whether redaction must be reversible (`encrypt`, key kept elsewhere) or irreversible (`redact` or `replace`).
- A plain unsalted or shared-salt hash of an email or ID can be reversed by guessing the input. This is advice. The Presidio page says only that a consistent salt keeps referential integrity.
- Not verified: the Analyzer's supported languages and the NLP model it needs were not opened. Check them before you promise coverage.

### 3.16 Technical control: encryption and key management (added 2026-11, deepening)

**Bedrock.** In transit, TLS 1.2 is supported inside AWS. Keys are managed with AWS KMS (Key Management Service). Resources that can use a KMS key include: model customization jobs (`customModelKmsKeyId`); agents (`customerEncryptionKeyArn`); knowledge-base data-source ingestion jobs (`kmsKeyArn`); vector stores in Amazon OpenSearch Service (set at creation); model evaluation jobs (`customerEncryptionKeyId`); S3 data via SSE-KMS (S3 server-side encryption with a KMS key); and vector stores for third-party databases via AWS Secrets Manager. ([Bedrock encryption](https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html))

**Anthropic customer-managed keys (CMEK).** Beta, together with EFS and Enterprise Data Controls. ([CMEK](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys))

- The key is held in AWS KMS, Google Cloud KMS or Azure Key Vault, and is attached per workspace in Console > Data retention > "Encryption key".
- Within about an hour of disabling the key, Anthropic can no longer decrypt the data it protects.
- **Attaching a key is permanent.** You cannot detach or swap it. Rotate key material inside the same key instead.
- Attaching the first key turns on Access Transparency for the whole organization. (No page read for this lesson defines Access Transparency, so ask Anthropic or read its page before you describe what it does.) The organization can then no longer call the API directly from a browser.
- An unreachable key service returns a 503 with code `cmek_key_unreachable`, after up to an hour.
- Revoking a key does not delete data.

More failure modes from the same page (added 2026-12, deepening; re-read 2026-12-01). ([CMEK](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys))

- **Disable is recoverable. Delete is not.** After a disable, Anthropic cannot decrypt "until you re-enable your key or restore Anthropic's access to the key". The page's "What to do" column says "Re-enable your key, or restore Anthropic's access to it". Requests that failed in the meantime "aren't retried, and retention periods keep running". "You can't undo deleting your key." So write disable and delete as two different rows in your review.
- **Attach before traffic.** "Attach your key before the workspace serves traffic, because the key can take up to a day to take effect on a workspace that already does."
- **No way back to Legacy ZDR.** On Claude Platform the workspace "can't switch to Legacy ZDR", and "you create a new workspace to use a different key".
- **Outage behaviour differs by API.** If the key service cannot be reached, the Messages API returns a 503 with code `cmek_key_unreachable` and you can retry. "The Message Batches API retries them for you until your key is available or the batch expires." "Records Anthropic can't encrypt during the outage aren't kept."
- **Not stated.** The error code a disabled key returns is not named on the page (requests "fail"). Mark it OPEN in your review. Only the unreachable-KMS case names a code.

**Review rows (content team's advice).** For each store, name the key owner, the rotation, and what happens when the key is disabled. Use the CMEK behaviour as the model: a disabled key leads to failing requests, not deleted data. So a key revocation is not an erasure method.

### 3.17 Agent-specific privacy threats (added 2026-11, deepening) (Experimental)

No regulator text read for this lesson covers these. The sources are OWASP lists and Anthropic pages, so label the whole subsection **Experimental**.

**Vector stores.** OWASP LLM08:2025 (Vector and Embedding Weaknesses) names these risks: "Unauthorized Access & Data Leakage"; "Cross-Context Information Leaks and Federation Knowledge Conflict" (shared multi-tenant vector databases can leak context between users); "Embedding Inversion Attacks" (attackers may recover much of the original source information from embeddings); "Data Poisoning Attacks"; "Behavior Alteration". Its mitigations: "Permission and access control" (permission-aware vector stores, logical partitioning); "Data validation & source authentication"; "Data review for combination & classification"; "Monitoring and Logging" (detailed, immutable retrieval logs). ([OWASP LLM08](https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/)) Content team's advice: because inversion can recover source information, treat the vector index as holding personal data, with the same access control, encryption, retention and deletion as the source documents.

**Two scenarios you can reuse in a review** (from LLM02): "Unintentional Data Exposure" (a user receives another user's personal data due to weak sanitization) and "Targeted Prompt Injection" (an attacker bypasses input filters to extract sensitive information). ([OWASP LLM02](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/))

**Where agent data lands outside the prompt** (Anthropic's retention page). ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

- Client-side memory tool storage is where "you control data retention" (eligible for Legacy ZDR and HIPAA).
- OpenTelemetry export data, after delivery, "is held by the service that you chose, outside Anthropic, under that service's retention and access controls".
- Claude Code with metrics logging on has productivity data exempt from Legacy ZDR.
- Compliance API data and local session transcripts follow their own retention (local transcripts 6 years by default).
- Message threads contents are "held in memory, encrypted under a server-managed key, never written to durable storage, and deleted no more than 1 hour after the thread's last use", yet the feature is marked "No" for Legacy ZDR and HIPAA. The eligibility column decides, not the description.

### 3.18 NIST AI 600-1: the 12 generative AI risks (added 2026-11, deepening)

NIST's own PDF and page could not be read. The 12 names below come from a law-firm summary (DLA Piper) and match a second community summary (Modulos), so **they are not confirmed against NIST text**. NIST's publication page confirms only that AI 600-1 is "a cross-sectoral profile of and companion resource for the AI Risk Management Framework (AI RMF 1.0) for Generative AI". ([DLA Piper](https://www.dlapiper.com/en-ca/insights/publications/ai-outlook/2024/nist-releases-its-generative-artificial-intelligence-profile), [Modulos](https://docs.modulos.ai/frameworks/nist-ai-rmf/generative-ai-profile), [NIST](https://www.nist.gov/node/1855536))

The 12 risks: CBRN information or capabilities; Confabulation; Dangerous, violent, or hateful content; Data privacy; Environmental impacts; Harmful bias or homogenization; Human-AI configuration; Information integrity; Information security; Intellectual property; Obscene, degrading, and/or abusive content; Value chain and component integration.

One-line meanings for the five that matter most here (Modulos paraphrase, not NIST text):

| Risk | Meaning |
|---|---|
| Data privacy | Leakage, unauthorized use, disclosure or de-anonymization of biometric, health, location or other personal data. |
| Information security | Lower barriers to cyberattacks and a larger attack surface affecting training data, code or model weights. |
| Confabulation | Confidently stated false content. |
| Value chain and component integration | Non-transparent third-party components, improper supplier vetting, reduced downstream accountability. |
| Intellectual property | Easier reproduction of copyrighted or licensed content and exposure of trade secrets. |

**Use in the review (content team's suggestion).** Data privacy, Information security, Value chain and component integration, and Confabulation are the four most relevant to Project 3. Add a short table that maps each to the section of your review that handles it. Say "names from secondary sources" next to it, and link https://doi.org/10.6028/NIST.AI.600-1 for the reader to confirm.

### 3.19 EU AI Act: Articles 50, 26, 99 and Annex III (added 2026-11, deepening)

Read on artificialintelligenceact.eu, a community copy, through a summarising tool. EUR-Lex was not opened. The omnibus may have amended these texts, so re-check the Official Journal text before you quote it. Dates are in the table in section 3.9.

**Article 50, transparency.** ([Art. 50](https://artificialintelligenceact.eu/article/50/))

- (1) Providers: AI systems that interact directly with people must be designed so people know they are dealing with AI, unless that is obvious to a reasonably observant person (narrow law-enforcement exceptions).
- (2) Providers of systems generating audio, image, video or text: outputs must be "marked in a machine-readable format and detectable as artificially generated or manipulated" (minor-editing tools excluded).
- (3) Deployers of emotion recognition or biometric categorisation must "inform the natural persons exposed thereto of the operation of the system".
- (4) Deployers must disclose deepfakes and AI-generated text published to inform the public on matters of public interest (exception where a human editor with editorial responsibility reviewed it).
- (5) Information is given "in a clear and distinguishable manner at the latest at the time of the first interaction or exposure".

**Article 26, deployers of high-risk systems.** ([Art. 26](https://artificialintelligenceact.eu/article/26/))

| Para. | Duty |
|---|---|
| 1 | Use per the provider's instructions with "appropriate technical and organisational measures". |
| 2 | Assign human oversight to people with "necessary competence, training and authority". |
| 4 | Where the deployer controls input data, keep it relevant and representative. |
| 5 | Monitor operation, report risks to the provider, and suspend use on risk or serious incident. |
| 6 | Keep automatically generated logs under your control for at least six months, unless other law says otherwise. |
| 7 | Tell workers' representatives and affected workers before workplace use. |
| 8 | Public-sector deployers register in the EU database. |
| 9 | Use the provider's Art. 13 information for a data protection impact assessment where required. |
| 11 | Inform natural persons that an Annex III system is making or assisting decisions about them. |
| 12 | Cooperate with authorities. |

Paragraph 10 (post-remote biometric identification, 48-hour authorisation) is not relevant to Project 3. Note the link to your 10.7 work: paragraph 6 is the log-retention duty.

**Article 99, fine ceilings.** ([Art. 99](https://artificialintelligenceact.eu/article/99/))

| Breach | Ceiling |
|---|---|
| Prohibited practices (Art. 5) | Up to EUR 35 million or 7% of total worldwide annual turnover, whichever is higher |
| Other operator obligations, including Art. 50 transparency (paragraph 99(4); item 99(4)(g) lists "transparency obligations for providers and deployers pursuant to Article 50") | Up to EUR 15 million or 3%, whichever is higher |
| Incorrect, incomplete or misleading information to authorities (paragraph 99(5)) | Up to EUR 7.5 million or 1%, whichever is higher |

Paragraphs 3, 4 and 5 each say "whichever is higher" for undertakings. The fetch tool noted garbled duplicated text inside these paragraphs, so check the official text before relying on exact wording. For SMEs including start-ups, each fine is capped at the amount or percentage "whichever thereof is lower".

**Annex III, the eight high-risk areas.** ([Annex III](https://artificialintelligenceact.eu/annex/3/))

1. Biometrics (remote identification, categorisation by sensitive attributes, emotion recognition; verification of claimed identity excluded).
2. Critical infrastructure safety components.
3. Education and vocational training (admission, evaluating outcomes, assessing level, monitoring test behaviour).
4. Employment and workers' management (recruitment, selection, promotion, termination, task allocation, performance monitoring).
5. Essential services and benefits (public-assistance eligibility, creditworthiness excluding fraud detection, life and health insurance pricing, emergency-call triage).
6. Law enforcement.
7. Migration, asylum and border control.
8. Administration of justice and democratic processes.

**Applying this to Project 3 is a classification exercise, not a documented conclusion.** For a document question-and-answer agent, state which Art. 50 duty applies (the chatbot disclosure in 50(1)) and whether any Annex III area is touched. Legal confirms the provider or deployer role. (Content team's advice.)

### 3.20 Google Cloud retention (added 2026-11, deepening)

Google's pages now call the product "Agent Platform"; the data page is titled "Agent Platform and zero data retention". Google's data-governance page was read through a summarising tool and, per that summary, does not mention Claude.

- **Who governs data.** Anthropic's page for Google-managed Claude says "Google Cloud governs data handling" for it and points to Google's data-governance page. Anthropic-managed Claude on Google Cloud follows the first-party Claude API retention policy, with ZDR available on request. ([Google-managed Claude](https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai), [retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))
- **Endpoint types and residency.** Global (`"global"`, any region with capacity); Multi-region (`"us"` or `"eu"`); Regional (a named region such as `"us-east5"`). Multi-region and regional endpoints cost 10 percent more than global. Regional endpoints serve Claude Sonnet 4.6 and earlier models only. ([Google-managed Claude](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **Limits.** Agent Platform limits request payloads to 30 MB. Features not supported on Google-managed Claude include the Files API, code execution, web fetch, Agent Skills, the MCP connector, the Message Batches API, the Compliance API and Claude Managed Agents. ([Google-managed Claude](https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai))
- **Logging.** Request-response logging uses Agent Platform's "request-response logging service". Anthropic "recommends that you keep at least the last 30 days of logs". Turning it on "doesn't give Google or Anthropic any access to your content". Same page.
- **Google's general settings (summary, for Google's own models).** Google "won't use your data to train or fine-tune any AI/ML models without your prior permission or instruction". Request-response logging is off by default, per model per project, so for ZDR do not enable it. For the Interactions API, `store` "defaults to `true` for all models" and must be set `store = false` for ZDR. Implicit caching for Gemini models has in-memory and durable tiers (up to 24 hours), controlled by `retentionType` (`DURABLE` or `EPHEMERAL`) and `disableCache`; changing it needs `roles/aiplatform.admin`. "Customer-managed encryption keys (CMEK) aren't supported for durable caching". ([Google data governance](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance))
- **Abuse monitoring (summary).** For Google models, prompt logging for abuse monitoring applies to customers governed by the Google Cloud Platform Terms. "Zero data retention may not be possible when using some Advanced AI features"; Grounding with Google Search stores logs up to three days with no way to disable. ([Google data governance](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance), [Google ZDR](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention))

**What could not be verified.** Whether Google's abuse-monitoring and caching rules apply to Google-managed Claude was not stated on any page opened. Do not assert it. Mark it "open: ask Google or the cloud team". Google's own Claude page and request-response-logging page were not opened beyond what is quoted above.

---

## 4. Architecture and execution flow

### Diagram 1 — every place Project 3 puts data

The diagram uses a fictional version of Project 3. Replace each box with what your own build really uses.

```mermaid
flowchart LR
    U[Staff user] -->|question| A[Knowledge agent]
    D[Company documents] -->|ingest| V[(Vector index: chunks + embeddings)]
    A -->|search with user's permissions| V
    A -->|prompt + retrieved chunks| M[Model vendor]
    M -->|answer| A
    A --> ME[(Memory store)]
    A --> T[(Traces)]
    A --> AL[(Audit log)]
    A -.-> E[(Evaluation datasets)]
    A -.-> ER[(Error reports)]
    V -.-> B[(Backups)]
    ME -.-> B
    M -.->|vendor-side retention| MR[(Vendor storage)]
```

Solid lines are the path a question takes. Dotted lines are the places people forget. The list of stores comes from the content team's advice: cover every place data lands, not only the prompt. That means the vector index and embeddings, chat memory, traces, audit logs, evaluation datasets, error reports and backups. Personal data inside an embedding is still personal data that may have to be erased. (Content team's advice, not from the docs.)

### Diagram 2 — how the review moves between people

```text
You (engineer)                      Compliance reviewer            Legal / privacy officer
--------------                      -------------------            -----------------------
1. Draw the data flow
2. Fill the data inventory
3. Check vendor retention per route
4. Collect evidence, run deletion test
5. Write checklist: pass / fail / open
        |
        +----- review document ----->  6. Checks each item
                                          against its evidence
                                               |
                                               +---- legal questions ---->  7. Confirms legal basis,
                                                                               retention periods,
                                                                               DPIA need
                                       8. Signs off, or rejects
        <----- open items and reject reasons --+
9. Fix, re-test, resubmit
```

### Step by step

1. **Describe the system and draw the data flow.** One paragraph and one diagram like Diagram 1. Name every store and every outside company.
2. **Fill the data inventory.** One row per field or data type. Columns: field, personal data yes or no, source, purpose, where stored, who can read, retention, deletion method. (Content team's structure.) This table supplies most of what the record of processing asks for: purposes, categories of data, recipients and erasure time limits. ([Art. 30](https://gdpr-info.eu/art-30-gdpr/))
3. **State the legal basis and purpose as an assumption.** Mark it "to be confirmed by legal". You are not the one who decides it.
4. **List processors and sub-processors.** The model vendor, the cloud, the vector store and the tracing tool. For each, say whether a contract exists. The contract terms to look for are in [Art. 28](https://gdpr-info.eu/art-28-gdpr/).
5. **State region and residency.** Which route, which region, and how you know. Section 5 shows one way to get evidence. Also record the workspace's `allowed_inference_geos` and `default_inference_geo` as a config-level control, with a "Checked:" date. (Content team's advice.)
6. **State retention per store.** Documents, embeddings, memory, traces, audit log, and the vendor side. For the vendor side, list each API feature Project 3 uses and check it against the eligibility table in section 3.4.
7. **Describe access control.** Point to the per-user document permissions from 12.2 and show a test where a user is refused a document.
8. **Give audit evidence.** Link a sample of your 10.7 audit log.
9. **Walk through a deletion.** Pick one fake user. Remove their documents, memory and traces. Show that the agent can no longer return them. (Content team's advice.)
10. **List risks and open items.** Include the retention conflicts from section 3.6.
11. **End with a sign-off block.** A checklist of pass or fail criteria. Each line points to evidence: a file, a config value or a log line. Anything you do not know is marked "open", never "pass". Add the conditions under which the reviewer should reject.

Steps 1 and 10 to 11 line up with the minimum content of a DPIA: a description of the processing, the risks, and the measures that address them. ([Art. 35](https://gdpr-info.eu/art-35-gdpr/))

### Added steps: classify and map (added 2026-11)

12. **Classify Project 3 under the EU AI Act.** Pick a tier from section 3.9. Give your reasons in two or three sentences. Mark it "to be confirmed by legal". Say which role you assume, provider or deployer, and that legal decides. If the tier is transparency risk, note how users are told they are talking to a machine and whether AI-generated content is identifiable. If the tier is high risk, list the EC's obligations and point to evidence for each, starting with activity logging (your 10.7 log).
13. **Add an AI RMF map.** Put one table at the front of the review that says where each function is covered. This is the content team's suggested mapping, not NIST text. (added 2026-12, deepening) You may add a column with category IDs; section 3.8 lists the 19 categories and a mapping for GOVERN 2, GOVERN 6, MAP 4, MEASURE 3, MANAGE 3 and MANAGE 4.

| AI RMF function | Where it lands in the Project 3 review |
|---|---|
| Govern | Owners per question, sign-off block, reject conditions (step 11) |
| Map | System description, data-flow diagram, users, inventory (steps 1-2) |
| Measure | Permission test, audit sample, deletion test, evals (steps 7-9) |
| Manage | Risks and open items, retention conflicts, deletion handling (step 10) |

14. **Record the dates you checked.** Write the date you read the EC page and the NIST page next to the tier and the framework version.

### Added steps: incidents, requests, controls and sector rules (added 2026-11, deepening)

15. **Add an incident row.** State how you record "time aware", where the breach log lives, who tells the privacy officer, and what makes a breach reportable (owner: legal). Source of the fields: [Art. 33](https://gdpr-info.eu/art-33-gdpr/), section 3.10.
16. **Add a subject-request row.** Show the access test from section 3.11 (list every store for a fake user) and the one-month clock from Art. 12(3). Mark portability as "open: legal" unless legal says it applies.
17. **State the transfer position.** Route, region, and "transfer basis: OPEN, owner Legal" (section 3.12).
18. **Add a redaction row per stage.** Prompt, embedding, trace export. For each: tool, operator, reversible or not, and the recall you measured on a synthetic set (section 3.15).
19. **Add an encryption row per store.** Key owner, rotation, and behaviour when the key is disabled (section 3.16). Add the vector index to the list of stores that hold personal data (section 3.17).
20. **Add sector rows only if legal says a sector rule applies.** Use the questions in section 3.13. Mark each "open: legal" until answered.
21. **Answer vendor questions with documents.** For each vendor line, link a page, report or setting and write the date (section 3.14).

---

## 5. Small working example

This topic is mostly writing. The main example is a piece of the review. Three short code samples follow, because some review lines need a config value or a response field as evidence.

All names and data below are synthetic. Use synthetic personal data in every demo and screenshot. (Content team's advice.)

### Example 1 — a fragment of the review (document sample)

The system is fictional: an agent that answers staff questions from HR policy documents and support tickets.

```markdown
## 2. Data inventory (fragment)

| Field | Personal data? | Source | Purpose | Stored in | Who can read | Retention | Deletion method |
|---|---|---|---|---|---|---|---|
| Ticket text | Yes (customer name, email) | Ticket export | Answer staff questions | Vector index (chunk + embedding) | Support role only | PROPOSED 12 months, owner to confirm | Delete by `doc_id`, re-run search test |
| User preference note | Yes (staff ID) | Agent memory | Personalise answers | Memory store | The user, admins | PROPOSED 90 days | Delete by `user_id` |
| Trace of each run | Yes (prompt may quote ticket) | Tracing tool | Debugging | Tracing vendor | Engineers | OPEN: vendor default unknown | OPEN |
| Audit record | No (pseudonymised IDs only) | 10.7 logger | Accountability | Append-only file | Security team | OPEN: owner to set | Not deleted before period ends |

## 9. Sign-off checklist (fragment)

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | A user cannot retrieve a document outside their role | PASS | `tests/test_permissions.py::test_denied`, run 2026-11-20 |
| 2 | Audit log contains no email addresses | PASS | `tests/test_audit_redaction.py`, sample `evidence/audit-sample.jsonl` |
| 3 | Vendor retention matches company policy | OPEN | Route uses a Covered Model (30-day retention). Needs compliance decision. |
| 4 | Erasure removes a person from all stores | FAIL | Deletion test: chunks removed, traces still hold the name |

Reject if: any FAIL remains, or any OPEN item has no named owner and date.
Assumption to confirm (legal): the legal basis for processing ticket text.
```

This is a document, not code. There is nothing to run. The structure is the content team's suggestion, not a legal template.

**What each important part does**

- **One row per field, not per system.** "The vector store" is not a data type. "Ticket text" is. The reviewer thinks in data types, because the record of processing is organised by categories of personal data. ([Art. 30](https://gdpr-info.eu/art-30-gdpr/))
- **"Personal data?" has a reason in brackets.** A bare "Yes" does not let the reviewer check your judgement.
- **PROPOSED retention.** You propose a number. The compliance owner sets it. The word PROPOSED keeps that visible.
- **OPEN cells.** The trace row admits two unknowns. That is correct. An unknown written as a fact is the fastest way to lose a reviewer's trust.
- **The audit row says "No" and says why.** Pseudonymised IDs are used, as topic 10.7 advised. Remember the definition: pseudonymised data can still be attributed with the additional information. ([Art. 4](https://gdpr-info.eu/art-4-gdpr/)) So ask legal whether your audit log counts as personal data. Do not assume it does not.
- **Every checklist line has evidence.** A test name, a file, a date. This is accountability made practical. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/))
- **Item 3 is OPEN because of a model choice.** Covered Models require 30-day retention. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))
- **Item 4 is an honest FAIL.** The deletion test found the name still in traces. A review with a real FAIL is more useful than one with only passes.
- **Reject conditions.** They let the reviewer say no for a stated reason. Without them the document cannot be rejected, so it cannot really be signed off either.

### Example 1b — AI Act tier and AI RMF map fragment (added 2026-11)

Same fictional HR and support agent. This is a document sample.

```markdown
## 0. Frameworks (fragment)

| Question | Answer | Status | Owner |
|---|---|---|---|
| EU AI Act tier (assumed) | Minimal or transparency risk. Answers staff questions; makes no hiring or credit decision. | OPEN: legal to confirm | Legal, date TBD |
| Our role (assumed) | Deployer of a vendor model. | OPEN: legal to confirm | Legal, date TBD |
| Users told they talk to a machine? | Yes. Banner in chat UI. `evidence/ui-banner.png` (synthetic data) | PASS | Engineering |
| Activity logging | 10.7 audit log. `evidence/audit-sample.jsonl` | PASS | Security |
| AI RMF version / EC page checked | AI RMF 1.0 (under revision per NIST). EC page read 2026-11-26. | PASS | Engineering |

Re-check on: every release, and before any new use case (for example, ranking job applicants would change the tier).
```

This is a document, not code. There is nothing to run. The structure is the content team's suggestion.

- **The tier is an assumption with an owner.** The EC page says tiers depend on the use, such as employment or education. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)) A new use case can change the tier, so the fragment says so.
- **Role is OPEN.** Provider or deployer depends on the facts, and the duties differ. ([summary](https://artificialintelligenceact.eu/high-level-summary/))
- **The banner line addresses the transparency duty** that chatbot users should be told they deal with a machine. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))
- **The version and date line** exists because NIST says the framework is under revision and EU dates have moved. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework))

### Example 2 — evidence of where inference ran (learning prototype)

Optional. It needs `ANTHROPIC_API_KEY` set in the environment and an Anthropic Console account, and the call costs a little.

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

Not run by the content team — you will run and verify it in the lab.

From the data-residency page. The only change is the added `import anthropic` line, which the page's snippet leaves out. Source: [residency](https://platform.claude.com/docs/en/manage-claude/data-residency)

For a cheaper throwaway call you can try `claude-haiku-5-5`. It is on the same page's supported-model list. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))

**What each important part does**

- `inference_geo="us"` asks for US-only infrastructure for this one request. Without it the value is `"global"`. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))
- `response.usage.inference_geo` reports where inference ran. This printed line is your evidence. A setting in your code is a claim; the value the API returns is closer to proof.
- `model="claude-opus-5-5"` is the model the page's example uses. `inference_geo` needs Claude 4.6 or later.
- This controls where the model runs. It does not control where data is stored at rest. That is workspace geo. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))
- Expect a higher bill: US-only inference costs 1.1 times the normal price.

### Example 3 — Bedrock: read the current retention mode (learning prototype)

```
curl https://bedrock-mantle.us-east-1.api.aws/v1/data_retention \
  -H "x-api-key: $BEDROCK_API_KEY"
```

Not run by the content team. The lab does not run this command. It stays untested until you use it on a real AWS account.

Unchanged from the AWS page's account-level example. Source: [bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)

- It asks the account's retention configuration in one Region, here `us-east-1`. The mode is per Region, so check every Region you use.
- The account mode can be overridden by a project's mode. The effective mode is the first non-`inherit` value of project, then account, then model default. Check the project too.
- It needs an AWS account and a Bedrock API key. The brief does not show the response body, so do not quote any response field in a review until you have seen a real response yourself.

The AWS page gives three more checks. Cover both endpoint families in your evidence.

Project level, bedrock-mantle:

```
curl https://bedrock-mantle.us-east-1.api.aws/v1/organization/projects/proj_abc123 \
  -H "x-api-key: $BEDROCK_API_KEY"
```

Account level, bedrock-runtime route, through the Bedrock Control Plane API:

```
curl https://bedrock.us-east-1.amazonaws.com/data-retention \
  -H "Authorization: Bearer $AWS_BEARER_TOKEN_BEDROCK"
```

Project on the bedrock-runtime route (replace the placeholder with your project ID):

```bash
aws bedrock get-project --project-identifier {{proj_abcdefghijklmnopqrst}}
```

Not run by the content team — you will run and verify it in the lab. The AWS page does not show the response bodies for the control-plane account check or for `aws bedrock get-project` (it only says the `dataRetention` field in the get-project response shows the project's mode). The content team did not read those response bodies. Source: [bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)

### Example 4 — Bedrock: forbid any mode except `none` (learning prototype)

The AWS page prints two separate, labelled statements. An **IAM policy** is an AWS rule that allows or denies actions. A **Service Control Policy (SCP)** is the same kind of rule applied across an organisation's accounts. The page says either can be used to enforce a retention policy "across your organization". Statement A is labelled "Example SCP — require zero data retention across the organization" and uses the `bedrock-mantle:` action prefix.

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

Not run by the content team. The lab runs only an offline simulator of one Deny statement, not the AWS policy. The statements stay untested until used on a real account.

Statement B is headed "Bedrock Control Plane" on the page, with no explanatory text, and uses the `bedrock:` action prefix.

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

Not run by the content team. Untested until used on a real account.

Both are unchanged from the AWS page. Source: [bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)

- Each block is one policy statement, used in an SCP or an IAM policy. The brief shows only the statements, not a complete policy file.
- `"Effect": "Deny"` with `StringNotEquals ... "none"` reads as: refuse these actions unless the retention mode being set is `none`.
- The three actions matter. `PutAccountDataRetention` sets the account mode. `CreateProject` and `UpdateProject` are included because a project's mode overrides the account's. Leave them out and someone can get around the rule through a project.
- The condition key in A is `bedrock-mantle:DataRetentionMode`. In B it is `bedrock:DataRetentionMode`.
- The page says these keys control which mode can be set, not where retained data is stored. It does not say which statement covers which endpoint family.
- Reading of coverage (content team's reading of the action prefixes, not stated on the AWS page): each statement covers its own endpoint family, and the "Bedrock Control Plane" statement is the one for the bedrock-runtime route. On that reading, a review should name which family each statement covers and whether both are present. If only A is present, do not claim the whole organisation is locked to `none`, because bedrock-runtime users may be uncovered. If only B is present, mantle may be uncovered. Confirm this reading with the cloud team.
- For a review, this is strong evidence. "We set the mode to `none`" can be changed tomorrow. "Policies deny any other mode" is a control, but only for the families whose statement is present.

### Example 5 — redact PII before it travels (learning prototype) (added 2026-11, deepening)

This is the Presidio Anonymizer example. It hard-codes the Analyzer results. In a pipeline they come from `presidio-analyzer`, as the page's own comment says. Install line `pip install presidio-analyzer presidio-anonymizer` is a content-team assumption from the package names the pages use. Confirm it on https://presidio.dataprivacystack.org/ first. The text is synthetic.

```python
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import RecognizerResult, OperatorConfig

# Initialize the engine:
engine = AnonymizerEngine()

# Invoke the anonymize function with the text,
# analyzer results (potentially coming from presidio-analyzer) and
# Operators to get the anonymization output:
result = engine.anonymize(
    text="My name is Bond, James Bond",
    analyzer_results=[
        RecognizerResult(entity_type="PERSON", start=11, end=15, score=0.8),
        RecognizerResult(entity_type="PERSON", start=17, end=27, score=0.8),
    ],
    operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})},
)

print(result)
```

Not run by the content team — you will run and verify it in the lab.

Source: [Presidio Anonymizer](https://presidio.dataprivacystack.org/anonymizer/). Unchanged from the page.

**What each important part does**

- `RecognizerResult(entity_type, start, end, score)` is one finding. The numbers are character positions in the text: `"My name is "` is 11 characters, so "Bond" is 11 to 15. In real use the Analyzer produces these.
- `operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})}` says: for every `PERSON` finding, use the `replace` operator with `new_value` "BIP". Other operators and their parameters are in the table in section 3.15.
- If you left `operators` out, `replace` would be used for all entities, and the entity type (such as `<PERSON>`) would be the new value. The page's text says an empty `new_value` gives the entity type.
- The page did not show the output of `print(result)`. Run it and read it yourself. Do not quote an output in a review that you have not seen.
- The sample hard-codes what the Analyzer should find. Detection is the weak part: the page says there is no guarantee that all sensitive information is found. So evidence for a review is a recall number from a labelled test set, not this snippet.
- To keep the same person recognisable across records, the `hash` operator needs the same `salt` each time. With no salt, a random one is used per entity, and the same value will hash differently. Whether a hash is anonymous is a legal question.

### Example 6 — review rows for breach, requests, transfers, redaction and keys (document sample) (added 2026-11, deepening)

Same fictional HR and support agent. This is a document sample.

```markdown
## 11. Incidents, requests, transfers, controls (fragment)

| Question | Answer | Status | Owner |
|---|---|---|---|
| Breach log records "time aware"? | Yes. `ops/breach-log.md`, fields per Art. 33(3). | PASS | Security |
| Who decides if a breach is reportable? | Privacy officer. Name and phone in `ops/contacts.md`. | OPEN: confirm | Legal |
| Access request for a fake user returns all stores? | Documents, memory, audit log found. Traces: NOT searchable by user. | FAIL | Engineering |
| Transfer basis for model calls | Route: first-party API, `inference_geo="us"`. Basis not stated. | OPEN | Legal |
| PII redaction before prompt, embedding, trace export | Prompt: yes. Embedding: yes. Trace export: NO. Recall on synthetic set: 0.xx (measured, see `evidence/redaction.csv`) | FAIL | Engineering |
| Key owner for vector index, memory, traces | Index: cloud team. Memory: none. Traces: vendor. | OPEN | Security |
| Vendor evidence | Retention page read 2026-11-27. Trust Center report requested, not yet received. | OPEN | Procurement |

Reject if: any FAIL remains, or any OPEN item has no named owner and date.
```

This is a document, not code. There is nothing to run. The structure is the content team's suggestion. "0.xx" is a placeholder: write the real number you measure.

- The access-request row is an honest FAIL, as in the deletion test in Example 1. Traces are free text, so a search by user ID misses names inside prompts.
- The redaction row lists three stages, because redacting at one point does not protect the others (section 3.15).
- The vendor row says what was read and when, and what is still outstanding. That is the "documents, not memory" rule from section 3.14.

---

## 6. Real-world use

**The review is part of the release process.** In a regulated company the review is written before launch and updated when the system changes: a new data source, a new vendor, a new model, a new API feature. Each of those can change the answers in sections 3.4 and 3.5. (Content team's advice.)

**Model and feature choices go through the eligibility table.** To ask for a ZDR or BAA decision, list every feature Project 3 uses and check each against the table. For example, avoid the Files API or Batch processing if ZDR is required. (Content team's advice; table facts from [retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention).) ZDR is requested through Anthropic sales. If PHI is present, HIPAA readiness replaces ZDR; the page says you do not also need ZDR. A standard BAA can be accepted in the Console by an authorised admin; a negotiated BAA goes through sales. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Regulated and unregulated work are separated.** HIPAA readiness is enforced at organization level, and once enabled it cannot be disabled by an administrator. So teams use separate organizations. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Controls are enforced by policy, not by habit.** Example 4 is the pattern: rules that deny the wrong setting across the organisation. The page prints both a mantle statement and a "Bedrock Control Plane" statement. Content team's reading, not stated on the page: you need both to cover both endpoint families. ([bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

**Platform activity is logged.** For Bedrock, AWS recommends CloudTrail (the AWS activity log; the page describes it as "API and user activity logging"), multi-factor authentication (MFA, a second proof of identity at login), and TLS 1.2 or later (TLS is the encryption used on network connections), with 1.3 recommended. ([bedrock-protection](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html)) This is a second audit trail next to your 10.7 log. Yours records what the agent did. The platform's records who changed the platform.

**Personal data stays out of labels.** AWS says never to put sensitive information such as customer emails into tags or free-form name fields, because they "may be used for billing or diagnostic logs". ([bedrock-protection](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html)) The same thinking applies to JSON schema definitions under HIPAA readiness. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Deletion is tested, not assumed.** Teams keep a deletion test: one fake user, removed from documents, memory and traces, followed by a query that shows the agent can no longer return their data. The test output goes into the review as evidence. (Content team's advice.)

**Security measures are re-tested.** The regulation's examples include "regularly testing, assessing and evaluating" the measures. ([Art. 32](https://gdpr-info.eu/art-32-gdpr/)) A review written once and never revisited does not meet that idea.

**Frameworks as a shared vocabulary (added 2026-11).** Some organisations ask for the review in AI RMF terms, or ask which AI Act tier a system sits in. The AI RMF is voluntary, so an organisation chooses to adopt it. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework)) A Govern, Map, Measure, Manage table at the top of your review lets such a reader find what they need quickly. Activity logging is an EC-listed high-risk obligation, so the 10.7 log you already keep may be reused as evidence if a system is ever classed as high risk. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)) Because dates and versions move, teams re-check the framework and EC pages at each release. (Content team's advice.)

**Incidents have a runbook (added 2026-11, deepening).** Art. 33 counts 72 hours from awareness, and Art. 33(5) asks for documentation of every breach. So teams keep a breach log, record "time aware", and agree in advance who calls the privacy officer. ([Art. 33](https://gdpr-info.eu/art-33-gdpr/)) (Runbook shape: content team's advice.)

**Subject requests are drills (added 2026-11, deepening).** With a one-month reply window ([Art. 12](https://gdpr-info.eu/art-12-gdpr/)), teams rehearse an access request and an erasure request on a fake user, and store the output as evidence. Traces and memory are the usual surprises. (Content team's advice.)

**Redaction is layered, and measured (added 2026-11, deepening).** Presidio says it cannot guarantee it finds all sensitive information. ([Presidio](https://presidio.dataprivacystack.org/)) So teams redact at several points, keep a labelled synthetic test set, and report recall in the review. Stricter setups keep raw text only where the key is held elsewhere (`encrypt` with `decrypt`). (Content team's advice.)

**Keys and storage ownership (added 2026-11, deepening).** Some organisations attach customer-managed keys per workspace and own the bucket for EFS. The permanence of attaching a key and the 503 `cmek_key_unreachable` failure mode go into the change-control notes, because they cannot be undone or are felt in production. ([CMEK](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys)) (Change-control framing: content team's advice.)

**Vendor due diligence is a document trail (added 2026-11, deepening).** Security teams ask for the Trust Center reports and the retention-page feature table, with dates. A questionnaire answer without a link is treated as a claim. ([Trust Center](https://trust.anthropic.com/)) (Practice: content team's advice.)

**Sector reviewers ask sector questions (added 2026-11, deepening).** A bank's model-risk team will ask about SR 26-2 and may apply its principles to agents by policy, even though a page summary says generative and agentic AI are outside its scope. ([SR 26-2](https://www.federalreserve.gov/frrs/guidance/supervisory-guidance-on-model-risk-management.htm)) A health or life-science reviewer will ask about minimum necessary, audit trails and validation. ([45 CFR 164.502](https://www.law.cornell.edu/cfr/text/45/164.502), [21 CFR 11.10](https://www.law.cornell.edu/cfr/text/21/11.10)) You supply facts. Legal answers.

**Working with the other teams.** A split that works in practice (content team's advice):

| Who | Owns |
|---|---|
| You | Facts about the system, evidence, proposed numbers, honest unknowns |
| Security | Whether the controls are strong enough |
| Legal or privacy officer | Legal basis, retention periods, contracts, whether a DPIA is needed, AI Act tier and provider or deployer role |
| Compliance reviewer | The sign-off or the rejection |

---

## 7. Limits, alternatives and trade-offs

**Limits of this lesson**

- **It is not legal advice.** It gives you vocabulary and a document structure. Legal confirms every legal point.
- **It covers GDPR vocabulary, orientation to the NIST AI RMF and the EU AI Act (added 2026-11), and a short look at a few sector rules (added 2026-11, deepening).** Section 3.13 covers parts of HIPAA, SEC 17a-4, 21 CFR Part 11 and SR 26-2. It does not cover PCI DSS, SOX or other regulators' retention rules, and it did not read any HHS guidance. This lesson gives no retention period for you to adopt. Ask your compliance team which rules apply.
- **AI RMF and AI Act limits (added 2026-11, deepening).** The full NIST AI 600-1 text could not be read. The 12 risk names are from secondary sources, and no suggested actions are given. Articles 50, 26 and 99 and Annex III were read on a community copy through a summarising tool, and the EUR-Lex text was not opened. The omnibus may have amended them. The provider and deployer facts come from a community summary, not an official page. EU dates have moved once and the sources may differ in some details. No source read gives agent-specific guidance. This is not a legal course.
- **Not verified (added 2026-11, deepening).** SOC 2 Type 1 versus Type 2 definitions and any minimum observation period; ISO/IEC 42001 and ISO 27001 scope text; GxP and any life-science retention period; the Presidio Analyzer's languages and NLP model; whether Google's abuse-monitoring and caching rules apply to Google-managed Claude. Each is marked where it appears.
- **The GDPR text was read on gdpr-info.eu**, a community copy, through a tool that summarises. The official EUR-Lex text returned nothing. Check exact wording against the official text before you quote it to a lawyer.
- **Google Cloud facts are partial.** Section 3.20 uses Anthropic's page and a summary of Google's pages. That summary does not mention Claude.
- **Vendor terms were not read.** Anthropic's commercial retention policy page, Commercial Terms and data processing agreement were not opened. The retention facts here come from the API documentation page only.

**Limits of the review itself**

- **A document can be wrong.** It describes the system on the day you wrote it. Evidence with dates, and re-testing, reduce this risk. They do not remove it.
- **Vendor facts go stale.** The vendor controls are Emerging. Put the date you checked next to each vendor fact.
- **Zero retention has exceptions.** Flagged sessions may be kept for up to 2 years, and the law may require retention. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**Trade-offs you will have to explain**

| Choice | You gain | You give up |
|---|---|---|
| Legacy ZDR | Prompts and responses are not stored at rest after the response returns. | Files API, Batch, code execution, Agent Skills, MCP connector and Managed Agents are not eligible. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) |
| A Covered Model | Access to those models. | 30-day retention is required. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) |
| `inference_geo="us"` | US-only inference. | 1.1 times the price, and only `"us"` and `"global"` exist. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency)) |
| Bedrock mode `none` | Nothing written to durable storage or shared with the provider. | Models that require more retention show as unavailable. ([bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)) |
| Long audit-log retention | Evidence stays available for longer. | More tension with erasure and with "must not be kept beyond this time". ([Art. 17](https://gdpr-info.eu/art-17-gdpr/), [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) |
| EFS ZDR (added 2026-11, deepening) | Anthropic does not retain prompts and responses; your team reviews flagged cases. | You own and run the bucket; whole workspace; platform-feature data is not covered. ([EFS overview](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview)) |
| Customer-managed key (added 2026-11, deepening) | You can cut off Anthropic's ability to decrypt, within about an hour. | Attaching is permanent; the workspace cannot switch to Legacy ZDR and a different key needs a new workspace; a key attached to a workspace already serving traffic can take up to a day to take effect; the browser can no longer call the API; an unreachable key gives a 503. Revoking does not delete data, and deleting a key cannot be undone. ([CMEK](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys)) |
| PII redaction (added 2026-11, deepening) | Less personal data in prompts, embeddings and traces. | No guarantee of finding everything; `encrypt` is reversible, `redact` and `replace` are not. ([Presidio](https://presidio.dataprivacystack.org/anonymizer/)) |
| Regional or multi-region Google endpoint (added 2026-11, deepening) | Data processing in a chosen geography. | 10 percent more than global; regional endpoints serve Claude Sonnet 4.6 and earlier only. ([Google-managed Claude](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |

**Alternatives**

- **A different route.** The processor changes with the route: Anthropic on some, the cloud provider on others. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) If your company already has a contract with a cloud provider, that route may be easier to approve. That last sentence is the content team's observation, not a documented fact.
- **Keep the personal data away from the model.** Minimise what is indexed, or pseudonymise it before it is sent. Data minimisation and pseudonymisation are both named in the regulation. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/), [Art. 32](https://gdpr-info.eu/art-32-gdpr/)) The trade-off is answer quality, which you would have to measure with your evaluation set.
- **A framework mapping.** Some organisations ask for a mapping to the NIST AI Risk Management Framework instead of, or as well as, a review like this one. It is voluntary. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework)) Section 3.8 and step 13 show a light mapping. A full mapping needs the AI 600-1 text, which this lesson could not read. (added 2026-11)
- **Trade-off of the AI Act tier exercise (added 2026-11).** Writing a tier assumption costs little and surfaces questions early. It cannot replace legal's decision, and the answer can change when the use case changes or the dates move.

**When not to use this**

- **Do not use your review as the legal document.** It is not the record of processing, the processor contract or the DPIA. It feeds them.
- **Do not write a full review for a system that handles no personal data and no regulated data.** Write one paragraph that says so and how you checked. But check first: personal data is defined very widely. ([Art. 4](https://gdpr-info.eu/art-4-gdpr/))
- **Do not use the review to settle a legal question yourself.** If the answer depends on interpreting the law, it is an open item with an owner.

---

## 8. Common mistakes

**1. Claims with no evidence**

- *How to spot it:* sentences such as "data is encrypted" or "we delete after 90 days" with no file, config value, test or log line next to them.
- *How to fix it:* add a pointer to evidence for each claim, or mark it OPEN. The controller "must be able to demonstrate" compliance. ([Art. 5](https://gdpr-info.eu/art-5-gdpr/))

**2. Reviewing only the prompt**

- *How to spot it:* the data-flow diagram has three boxes: user, agent, model. No embeddings, memory, traces, evaluation datasets, error reports or backups.
- *How to fix it:* walk every write the system makes and add each destination to the inventory. (Content team's advice.)

**3. Treating embeddings as "not data"**

- *How to spot it:* the deletion method removes the source document but not its chunks and vectors.
- *How to fix it:* delete from the vector index by document ID as well, then run a search that proves the content is gone. Personal data in an embedding is still personal data to be erased. (Content team's advice.)

**4. Writing "the vendor keeps nothing"**

- *How to spot it:* a single line about the vendor with no route, no model and no feature list.
- *How to fix it:* state the route, the model and each feature used. Check Covered Models, the eligibility table and the flagged-session exception. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**5. Assuming ZDR covers every feature**

- *How to spot it:* the design uses the Files API, Batch or code execution and also claims zero data retention.
- *How to fix it:* remove the feature or change the claim. Those features are not eligible. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**6. Naming the wrong processor**

- *How to spot it:* the review says Anthropic is the processor, but the agent runs through Amazon Bedrock.
- *How to fix it:* on Bedrock and Google-managed Claude the cloud provider is the processor. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**7. Confusing where the model runs with where data is stored**

- *How to spot it:* the review says "all data stays in the US" and the only evidence is `inference_geo="us"`.
- *How to fix it:* report inference geo and workspace geo as two separate lines. Also record the workspace's `allowed_inference_geos` and `default_inference_geo` as a config-level control, with a "Checked:" date, next to the per-request value. ([residency](https://platform.claude.com/docs/en/manage-claude/data-residency))

**8. Setting the Bedrock account mode and forgetting projects**

- *How to spot it:* the policy denies `PutAccountDataRetention` only, or only one of the two printed statements is present.
- *How to fix it:* include `CreateProject` and `UpdateProject`, because a project's mode overrides the account's, and add both printed statements (mantle and "Bedrock Control Plane"). That each one covers its own endpoint family is the content team's reading of the action prefixes, not stated on the AWS page. ([bedrock-retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

**9. Inventing a legal requirement**

- *How to spot it:* "the law requires 7 years" with no source and no named owner.
- *How to fix it:* write "PROPOSED" with your reasoning, and name the compliance owner who must set the period. (Content team's advice.)

**10. Marking unknowns as pass**

- *How to spot it:* every checklist line is PASS, including lines about vendor contracts you have never seen.
- *How to fix it:* use OPEN with an owner and a date. (Content team's advice.)

**11. No way to reject**

- *How to spot it:* the document ends with a summary and no checklist or reject conditions.
- *How to fix it:* add pass or fail criteria and state what makes the review fail. (Content team's advice.)

**12. Personal data in names, tags or schemas**

- *How to spot it:* a customer email in a resource tag or a project name, or a patient identifier as a JSON schema `enum` value.
- *How to fix it:* use neutral identifiers. ([bedrock-protection](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html), [retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**13. Real personal data in the evidence**

- *How to spot it:* a screenshot or log sample in the review shows a real name or email.
- *How to fix it:* use synthetic data in all demos and screenshots. (Content team's advice.)

**14. Ignoring the erasure and audit-log conflict**

- *How to spot it:* the review promises both "we erase everything on request" and "audit logs are never deleted".
- *How to fix it:* describe the conflict, say what the system does now, and ask the compliance owner to decide. Exceptions to erasure exist, but applying them is a legal decision. ([Art. 17](https://gdpr-info.eu/art-17-gdpr/))

**15. Stating the AI Act tier or role as fact (added 2026-11)**

- *How to spot it:* the review says "we are a deployer, minimal risk" with no reasoning, no owner and no date.
- *How to fix it:* write the tier and role as assumptions, give your reasons, and name legal as the owner. Provider or deployer depends on the facts. ([summary](https://artificialintelligenceact.eu/high-level-summary/))

**16. Quoting stale EU dates or framework versions (added 2026-11)**

- *How to spot it:* a date in the review has no "checked on" stamp, or it matches an older source.
- *How to fix it:* re-read the EC page, write the date you read it, and prefer the EC page when sources differ. NIST also says AI RMF 1.0 is being revised. ([EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai), [NIST](https://www.nist.gov/itl/ai-risk-management-framework))

**17. Citing NIST AI 600-1 risks you have not read (added 2026-11)**

- *How to spot it:* the review lists generative-AI risks or suggested actions with no link to the document text.
- *How to fix it:* open https://doi.org/10.6028/NIST.AI.600-1 and cite it directly, or leave the risk list out. This lesson could not read the full text. Its 12 risk names (section 3.18) come from secondary sources, so say so if you use them. ([publication page](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence))

**18. Treating the voluntary framework as a legal duty, or the Act as optional (added 2026-11)**

- *How to spot it:* the review says "NIST requires" something, or treats the AI Act like a voluntary guide.
- *How to fix it:* the AI RMF is intended for voluntary use. The AI Act is a law with tiers and dates. Say which one you are citing. ([NIST](https://www.nist.gov/itl/ai-risk-management-framework), [EC](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai))

**19. No record of when you became aware of a breach (added 2026-11, deepening)**

- *How to spot it:* an incident note with no "time aware" field, or a breach log that only holds the reported ones.
- *How to fix it:* add the field and log every incident with the Art. 33(3) content. Art. 33(5) asks for every breach to be documented. ([Art. 33](https://gdpr-info.eu/art-33-gdpr/))

**20. Claiming the encryption exception without evidence (added 2026-11, deepening)**

- *How to spot it:* the review says "no need to tell users, the data was encrypted" with no key or store evidence.
- *How to fix it:* Art. 34(3)(a) applies only if the data is "unintelligible to any person who is not authorised to access it". Link the encryption evidence for that store and ask legal. ([Art. 34](https://gdpr-info.eu/art-34-gdpr/))

**21. Access-request test that skips traces and memory (added 2026-11, deepening)**

- *How to spot it:* the test searches the document store by user ID and stops.
- *How to fix it:* list every store, including free-text traces, and report which are not searchable by user. Mark that as a FAIL until fixed. (Content team's advice.)

**22. Trusting redaction because a snippet works (added 2026-11, deepening)**

- *How to spot it:* the review says "PII is redacted" and shows only a hard-coded example like Example 5.
- *How to fix it:* measure recall on a labelled synthetic set, redact at each stage, and state the tool's own warning that there is no guarantee. ([Presidio](https://presidio.dataprivacystack.org/))

**23. Treating key revocation as deletion, or attaching a key casually (added 2026-11, deepening)**

- *How to spot it:* "we can delete everything by disabling the key", or a key attached to a workspace in a test with no review.
- *How to fix it:* revoking a key does not delete data, and attaching a key is permanent. Plan deletion separately and approve attachment as a one-way change. ([CMEK](https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys))

**24. Citing SR 11-7 as current, or inventing an industry retention period (added 2026-11, deepening)**

- *How to spot it:* the review quotes SR 11-7, or states a "6 years" or "3 years" figure with no owner or applicability decision.
- *How to fix it:* SR 26-2 (17 April 2026) supersedes SR 11-7. A figure such as 17a-4's six years applies only if legal says the rule covers your records. Write it as "open: legal". ([SR 26-2](https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm), [17a-4](https://www.law.cornell.edu/cfr/text/17/240.17a-4))

**25. Answering a vendor questionnaire from memory, or assuming Google's rules cover Claude (added 2026-11, deepening)**

- *How to spot it:* "yes" answers with no link or date; or Google ZDR settings quoted for Google-managed Claude.
- *How to fix it:* point to the retention page, BAA, Trust Center report or setting, with a date. For Google-managed Claude, say the Google pages read do not mention Claude and mark it open. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

**26. Using HIPAA, SOC 2 or ISO words loosely (added 2026-11, deepening)**

- *How to spot it:* "we are HIPAA compliant", or "ISO certified" for a whole product.
- *How to fix it:* HIPAA readiness is an arrangement on the retention page, not a compliance state. For ISO/IEC 42001, only search summaries were read, which say certification covers an organisation's management system and not products. Treat that as unconfirmed. Quote the exact report or document name and date. ([retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague says: "Our review is done. It says we use zero data retention, so the vendor keeps nothing." Name at least three things you would ask before you accept that sentence. For each, say what evidence would satisfy you.
2. Explain the difference between a controller and a processor, using Project 3. Who is the processor when the agent calls the Claude API directly, and who is it when the agent runs through Amazon Bedrock? Why does the reviewer care about the difference?
3. A user asks for their data to be erased. List every store in Project 3 you would have to check. Then explain the conflict with audit-log retention, what you would write in the review about it, and who decides.
4. (added 2026-11) Your manager says: "Project 3 is minimal risk under the EU AI Act, and we follow NIST, so we are done." Explain, in your own words, what the four tiers are, why this tier is only an assumption, what role question legal must answer, and why NIST adoption is a different kind of thing from the Act. Then say where Govern, Map, Measure and Manage appear in your review.

5. (added 2026-11, deepening) At 02:00 an engineer finds that a trace store was readable by all staff for a week. Walk through what you do, using the Art. 33 and Art. 34 rules: when the clock started, who is told, what the notice must contain, and what you would need to prove to use the encryption exception. Which parts are yours and which are legal's?
6. (added 2026-11, deepening) A customer sends an access request, and later an erasure request. Say what each must return or do, the time limit, which stores you search, and why the traces are the hard part. Then explain what changes if the same person asks for portability.
7. (added 2026-11, deepening) Your reviewer asks: "Is the PII redacted, is the data encrypted, and does the vendor hold SOC 2?" Answer each in your own words: what evidence you would show, what the tool or report does not guarantee, and one thing you could not verify from the sources in this lesson.

---

## 10. Sources

All taken from this topic's `resources.md`.

- GDPR Art. 4, definitions — https://gdpr-info.eu/art-4-gdpr/
- GDPR Art. 5, principles and accountability — https://gdpr-info.eu/art-5-gdpr/
- GDPR Art. 6, lawfulness — https://gdpr-info.eu/art-6-gdpr/
- GDPR Art. 9, special categories — https://gdpr-info.eu/art-9-gdpr/
- GDPR Art. 17, erasure — https://gdpr-info.eu/art-17-gdpr/
- GDPR Art. 22, automated decisions — https://gdpr-info.eu/art-22-gdpr/
- GDPR Art. 28, processor — https://gdpr-info.eu/art-28-gdpr/
- GDPR Art. 30, record of processing — https://gdpr-info.eu/art-30-gdpr/
- GDPR Art. 32, security — https://gdpr-info.eu/art-32-gdpr/
- GDPR Art. 35, impact assessment — https://gdpr-info.eu/art-35-gdpr/
- Anthropic: API and data retention — https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Anthropic: Data residency — https://platform.claude.com/docs/en/manage-claude/data-residency
- Amazon Bedrock: Data retention — https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- Amazon Bedrock: Data protection — https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
- NIST AI Risk Management Framework — https://www.nist.gov/itl/ai-risk-management-framework
- OWASP Logging Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html (quoted from the 10.7 brief; not re-opened for this topic)
- (added 2026-11) NIST AI RMF Core — https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
- (added 2026-11) NIST Generative AI Profile, publication page — https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
- (added 2026-11) European Commission: AI Act regulatory framework — https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
- (added 2026-11) AI Act high-level summary (community, not official) — https://artificialintelligenceact.eu/high-level-summary/
- (added 2026-11, deepening) GDPR Art. 12, 15, 20, 33, 34, 44, 45, 46, 49 — https://gdpr-info.eu/art-33-gdpr/ (swap the number): https://gdpr-info.eu/art-12-gdpr/ , https://gdpr-info.eu/art-15-gdpr/ , https://gdpr-info.eu/art-20-gdpr/ , https://gdpr-info.eu/art-34-gdpr/ , https://gdpr-info.eu/art-44-gdpr/ , https://gdpr-info.eu/art-45-gdpr/ , https://gdpr-info.eu/art-46-gdpr/ , https://gdpr-info.eu/art-49-gdpr/
- (added 2026-11, deepening) Presidio — https://presidio.dataprivacystack.org/ and https://presidio.dataprivacystack.org/anonymizer/
- (added 2026-11, deepening) OWASP LLM02:2025 — https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/ ; OWASP LLM08:2025 — https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/
- (added 2026-11, deepening) Anthropic: Enterprise Frontier Safeguards — https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview ; customer-managed keys — https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys
- (added 2026-11, deepening) Amazon Bedrock: Data encryption — https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html
- (added 2026-11, deepening) Anthropic Trust Center — https://trust.anthropic.com/ ; AICPA SOC suite — https://www.aicpa-cima.com/resources/landing/system-and-organization-controls-soc-suite-of-services
- (added 2026-11, deepening) Cornell LII (community copies of US regulations): https://www.law.cornell.edu/cfr/text/45/164.502 , https://www.law.cornell.edu/cfr/text/45/164.306 , https://www.law.cornell.edu/cfr/text/45/164.514 , https://www.law.cornell.edu/cfr/text/17/240.17a-4 , https://www.law.cornell.edu/cfr/text/21/11.10
- (added 2026-11, deepening) FDA Part 11 scope guidance — https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application
- (added 2026-11, deepening) Federal Reserve SR 26-2 — https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm and https://www.federalreserve.gov/frrs/guidance/supervisory-guidance-on-model-risk-management.htm
- (added 2026-11, deepening) NIST AI 600-1 risk names (secondary): https://www.dlapiper.com/en-ca/insights/publications/ai-outlook/2024/nist-releases-its-generative-artificial-intelligence-profile , https://docs.modulos.ai/frameworks/nist-ai-rmf/generative-ai-profile ; NIST page https://www.nist.gov/node/1855536
- (added 2026-11, deepening) AI Act articles (community copy): https://artificialintelligenceact.eu/article/50/ , https://artificialintelligenceact.eu/article/26/ , https://artificialintelligenceact.eu/article/99/ , https://artificialintelligenceact.eu/annex/3/
- (added 2026-11, deepening) Google-managed Claude — https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai and https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed ; Google data governance — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance ; Google ZDR — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention

**Not verified in the brief — check before relying on it**

- No code sample here has been run. The lab runs only an offline simulator, not the curl or the AWS policy statements.
- The GDPR articles were read on a community copy through a summarising tool. Quoted phrases are short excerpts. The official EUR-Lex text was not read. The Art. 9 exceptions were not read.
- PHI and BAA are defined as the retention page uses them. Section 3.13 adds parts of the HIPAA rules from Cornell LII, but no HHS guidance was read (HTTP 403). PCI DSS, SOX and other retention periods were not opened.
- (added 2026-11) The full NIST AI 600-1 text (suggested actions) was unreadable and is not summarised; the 12 risk names are from secondary sources (section 3.18). The EU AI Act text on EUR-Lex was not opened; Articles 50, 26, 99 and Annex III came from a community copy (section 3.19). The omnibus dates come from the EC page summary only.
- (added 2026-11, deepening) Not verified: SOC 2 Type 1 versus Type 2 and any minimum period; ISO/IEC 42001 and ISO 27001 scope; GxP and life-science retention periods; Presidio Analyzer languages and NLP model; whether Google's abuse-monitoring rules apply to Google-managed Claude; the SR 26-2 scope footnote beyond a page summary. Whether agent prompts and outputs count as records under 17a-4 or Part 11 is not answered by any source read. The community summary and the EC page may differ in some date details (not on Article 50, where both say August 2026); the EC page is preferred. Provider and deployer facts come from the community page.
- SCP and IAM are explained only as far as the AWS retention page uses them (section 5).
- The response bodies of the Bedrock retention checks (mantle account, control-plane account, `get-project`) are not shown in the brief, and the calls were not run.
- The install command for the `anthropic` package (`pip install anthropic`) is a content-team assumption, and the SDK version was not checked. Confirm against the SDK quickstart.
- Anthropic's commercial terms and data processing agreement, and the Bedrock abuse-detection page, were not opened. Google's retention facts are partial (section 3.20).
- The 10.7 lesson now exists (its fields are event/tool_name/args_summary/approver with a hash chain; the lab's audit record is simplified). The 12.2 lesson still does not exist; Project 3 names come from TOPICS.md.
