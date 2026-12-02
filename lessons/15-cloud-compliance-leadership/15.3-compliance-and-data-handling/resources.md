# Resource brief: 15.3 Compliance and data handling in regulated industries

Outcome: write a data-handling review for Project 3 that a compliance reviewer could sign off or reject. Prerequisites: 10.7 (audit logging), 12.2 (Project 3 build). JD: R10, P6. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. GDPR articles were read on gdpr-info.eu (a community copy of the regulation), not on EUR-Lex (EUR-Lex returned no text). The Anthropic and AWS pages were returned in full. This topic is mostly writing, not code. The 10.7 lesson.md now exists (lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md; its audit fields are event/tool_name/args_summary/approver with a hash chain, and the lab's mock audit record is a simplified version); the 12.2 lesson.md still does not exist. Only 10.7's resources.md was read in the original brief run.

## 1. Key facts

### A. Personal data and GDPR vocabulary (legal text)

1. "Personal data" (Art. 4(1)) is "any information relating to an identified or identifiable natural person ('data subject')". https://gdpr-info.eu/art-4-gdpr/
2. "Processing" (Art. 4(2)) is "any operation or set of operations which is performed on personal data", which includes collecting, storing and deleting. https://gdpr-info.eu/art-4-gdpr/
3. Controller (Art. 4(7)) "determines the purposes and means of the processing". Processor (Art. 4(8)) "processes personal data on behalf of the controller". Pseudonymisation (Art. 4(5)): data "can no longer be attributed to a specific data subject without the use of additional information", which is kept separately. https://gdpr-info.eu/art-4-gdpr/
4. Art. 5(1) principles, one line each: (a) lawfulness, fairness and transparency (legal, fair, open); (b) purpose limitation (defined purposes, no conflicting later use); (c) data minimisation (only what the purpose needs); (d) accuracy (correct, erase or fix inaccurate data); (e) storage limitation (identifiable only as long as needed); (f) integrity and confidentiality (secured against unauthorised processing, loss, damage). https://gdpr-info.eu/art-5-gdpr/
5. Art. 5(2) accountability: the controller is responsible for Art. 5(1) and "must be able to demonstrate" compliance. This is the legal reason a reviewer wants evidence, not claims. https://gdpr-info.eu/art-5-gdpr/
6. Art. 28(3): processing by a processor must be governed by a binding contract. The contract must require the processor to process only on documented controller instructions (a), bind staff to confidentiality (b), apply Art. 32 security (c), follow sub-processor conditions (d), help with data subject requests (e), delete or return all personal data when the service ends (g), and allow audits and inspections (h). Art. 28(2): no other processor without the controller's prior written authorisation. https://gdpr-info.eu/art-28-gdpr/
7. Art. 30(1) record of processing: controller identity and contact; purposes; categories of data subjects and of personal data; categories of recipients; transfers to third countries; "where possible" expected erasure time limits per category; "where possible" a general description of Art. 32 security measures. Art. 30(3): must be in writing (electronic is allowed). Art. 30(4): must be made available to the supervisory authority on request. https://gdpr-info.eu/art-30-gdpr/
8. Art. 32(1) security examples: pseudonymising and encrypting personal data; keeping systems confidential, intact, available and resilient; restoring access quickly after an incident; "regularly testing, assessing and evaluating" measure effectiveness. Art. 32(2): consider accidental or unlawful destruction, loss, alteration, unauthorised disclosure or access. https://gdpr-info.eu/art-32-gdpr/
9. Art. 35(1): a DPIA (data protection impact assessment) is needed before processing that is "likely to result in a high risk to the rights and freedoms of natural persons", especially with new technologies. Art. 35(3) lists cases: automated evaluation or profiling with legal or similarly significant effects; large-scale special-category or criminal-offence data; large-scale public monitoring. https://gdpr-info.eu/art-35-gdpr/
10. Art. 35(7) minimum DPIA content: a description of the processing and its aims; necessity and proportionality; risks to individuals; measures to address the risks, including safeguards, security and ways to show compliance. https://gdpr-info.eu/art-35-gdpr/
11. Art. 17(1) erasure: the controller must erase "without undue delay" when, for example, data is no longer needed for its purpose, consent is withdrawn with no other legal ground, the data subject objects, or the data was processed unlawfully. Art. 17(3) exceptions include legal obligation and establishing, exercising or defending legal claims. https://gdpr-info.eu/art-17-gdpr/
12. Art. 22(1): the right "not to be subject to a decision based solely on automated processing" with legal or similarly significant effect. Art. 22(3): where an exception applies, safeguards include "the right to obtain human intervention", stating one's view and contesting the decision. https://gdpr-info.eu/art-22-gdpr/

### B. What the model vendors retain (check per route)

13. On the first-party Claude API, Claude Platform on AWS, Anthropic-managed Claude on Google Cloud and Claude in Microsoft Foundry, Anthropic is the data processor. On Amazon Bedrock and Google-managed Claude on Google Cloud, the cloud provider is the data processor. The page's feature eligibility table has three values: "Yes", "Yes (qualified)" (prompts and outputs not stored, but a bounded technical artifact is retained briefly) and "No". Any table in the lesson is a subset: the full table also marks Message threads, User profiles and MCP tunnels "No" for both Legacy ZDR and HIPAA. Check every feature you use against the full table on the page. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
14. Anthropic's stated commitments: retained data is never used for model training without express permission; conversation content (prompts and outputs) "is not retained by default", except Covered Models, which "require 30-day retention". https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
15. Three data handling arrangements on the Claude API: legacy zero data retention (Legacy ZDR), HIPAA readiness, and Enterprise Frontier Safeguards (EFS ZDR, in beta). Legacy ZDR: Anthropic "does not store customer prompts or responses at rest after the API response is returned". It is requested through Anthropic sales and enabled per organization. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
16. Features not eligible for Legacy ZDR include the Files API (kept until deleted or expired), Batch processing (29-day retention), code execution (container data up to 30 days), Agent Skills, MCP connector, and Claude Managed Agents (transcripts persist until deleted). Structured outputs: only the JSON schema is cached, up to 24 hours since last use. Prompt caching and the memory tool (client-side) are eligible. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
17. Even with ZDR or HIPAA, "if a chat or session is flagged, Anthropic may retain inputs and outputs for up to 2 years", and data may be retained where required by law. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
18. HIPAA readiness: needs a signed BAA (the page's setup step says "Business Associate Agreement") and a HIPAA-enabled organization. The page defines PHI: "Protected health information (PHI) includes any individually identifiable health information." HIPAA readiness is an alternative to ZDR, not an add-on: the page says "If your organization handles PHI, HIPAA readiness is the arrangement to use; you do not also need ZDR", and its FAQ says HIPAA-ready access "is designed as an alternative to ZDR". The two arrangements cover different feature sets (separate "Legacy ZDR eligible" and "HIPAA eligible" columns), so check features against the HIPAA eligible column for PHI systems. The "without Zero Data Retention" wording in the 400 error is "the API's own wording and does not change the resolution", so it does not mean ZDR is required. (ZDR itself is requested through Anthropic sales; see fact 15.) A standard BAA can be reviewed and executed in the Claude Console by an organization admin ("an authorized legal representative of your organization" accepts it); a negotiated or custom BAA goes through Anthropic sales. Related: under Legacy ZDR the API does not block a "No" feature (using one steps outside ZDR for that data, and the feature's own retention policy applies); the `400` below applies under HIPAA readiness, except client-side tools whose Details column says they are not blocked. The page also says the Activity Feed retains data for 6 years and that Compliance API data follows its own retention model. HIPAA readiness details: it is enforced at organization level (use separate organizations for non-HIPAA work); once enabled it cannot be disabled by an administrator. A non-eligible feature gets a `400` `invalid_request_error` with a message starting "The requested features are not available for HIPAA-regulated organizations without Zero Data Retention:". Do not put PHI in JSON schema definitions (property names, `enum`, `const`, `pattern`). HIPAA readiness is not available on Claude Platform on AWS, and does not cover Amazon Bedrock or Google-managed Claude. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
19. Covered Models (the page names Claude Fable 5, 5.1, 5.2 and Mythos 5, 5.1, 5.2) need 30-day retention. Legacy ZDR is not available for them "unless expressly authorized by Anthropic" (with Enterprise Frontier Safeguards, eligible organizations can use them under EFS ZDR). The page shows the 400 for requests to Claude Fable 5 from an organization whose retention configuration does not meet the requirement (`400 invalid_request_error`): "In order to access this model, your organization or workspace must have data retention enabled." The page shows this example for Claude Fable 5 only; applying it to the other Covered Models is not stated there. An organization with a Legacy ZDR arrangement can enable 30-day retention for a specific workspace only (Console > Data retention, "Standard data retention"); other workspaces keep Legacy ZDR, and the Default Workspace always follows the organization's setting. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
20. Data residency on the Claude API: `inference_geo` set on each request or as a default for the workspace, values `"global"` (default, any geography) and `"us"` (US-only infrastructure). `usage.inference_geo` in the response shows where inference ran. Workspace settings also restrict geos: `allowed_inference_geos` restricts which geos a workspace can use (a request with an `inference_geo` not in the list returns a 400), and `default_inference_geo` is the fallback when a request omits `inference_geo` (it must be one of the allowed geos). Both are set in the Console Data residency page or in the `data_residency` object of the Admin API Create/Update Workspace requests. Workspace geo ("where data is stored at rest and where endpoint processing (such as image transcoding and code execution) occurs") is set at workspace creation, only `"us"` exists, and it cannot be changed. US-only inference costs 1.1x. `inference_geo` is not applicable on Bedrock or Google-managed Claude (region comes from the endpoint URL or inference profile). https://platform.claude.com/docs/en/manage-claude/data-residency
21. Bedrock retention is a per-Region, per-account or per-project mode with values: `none` (zero data retention, nothing written to durable storage or shared with the provider), `default` (the model's own retention policy; AWS may retain for safety and abuse prevention), `aws_review` (retained and may be reviewed by AWS, not shared with the provider), `provider_data_share` (legacy, same handling as `aws_review`), `inherit` (no opinion, defer to broader scope). Order: `none < default < aws_review < provider_data_share`. https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
22. Bedrock: effective mode is the first non-`inherit` value of project, then account, then model default. Set account mode with `PUT /v1/data_retention` (body `{ "mode": "aws_review" }`). A model that requires more than your mode shows `status: "unavailable"`; on bedrock-runtime the request fails with a `ValidationException`. For models that require `aws_review` (currently Claude Fable 5, 5.1 and 5.2), prompts and completions are retained within the AWS boundary for up to 30 days. Setting `aws_review` does not make other models retain data: the page says "Your mode sets the most retention that you allow", and each model's `allowed_modes` decides what happens (a model whose `allowed_modes` includes `none` persists nothing). The model default is used only when project and account are both `inherit`. https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
23. Bedrock: the page says IAM policies or Service Control Policies (SCPs) can enforce a retention policy "across your organization", and that the write actions publish a `bedrock-mantle:DataRetentionMode` condition key "that lets you restrict which modes can be set". It prints two labelled statements: an "Example SCP — require zero data retention across the organization" (actions `bedrock-mantle:PutAccountDataRetention`, `bedrock-mantle:CreateProject`, `bedrock-mantle:UpdateProject`, key `bedrock-mantle:DataRetentionMode`) and one headed "Bedrock Control Plane" with no explanatory text (actions `bedrock:PutAccountDataRetention`, `bedrock:CreateProject`, `bedrock:UpdateProject`, key `bedrock:DataRetentionMode`). The page also says the keys "control which mode can be set, not where Amazon Bedrock stores retained inputs and outputs", and "Include the project actions in your policies, because a project's mode takes precedence over your account mode." The page does not say which statement covers which endpoint family; that reading is team inference, see section 7. Section 3B shows both statements. https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
24. Bedrock: model providers have no access to the Model Deployment Accounts, so "they don't have access to Amazon Bedrock logs or to customer prompts and completions". AWS recommends CloudTrail for API and user activity logging, MFA, TLS 1.2 or later (1.3 recommended), and never putting sensitive information such as customer emails into tags or free-form name fields, since they "may be used for billing or diagnostic logs". https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
25. NIST AI Risk Management Framework: voluntary, released January 26, 2023; four functions Govern, Map, Measure, Manage (named only in a graphic alt text on the page). The Generative AI Profile NIST-AI-600-1 was released July 26, 2024. https://www.nist.gov/itl/ai-risk-management-framework
26. From the 10.7 brief (OWASP Logging Cheat Sheet, already read in that run): "Never log data unless it is legally sanctioned"; logs "must not be destroyed before the duration of the required data retention period" and "must not be kept beyond this time". Cited from the 10.7 brief at lessons/10-guardrails-and-security/10.7-audit-logging/resources.md, not re-opened here: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html

### C. NIST AI RMF and the EU AI Act basics (added 2026-11)

Read 2026-11-26. The fact count now exceeds 30 because this is an extension; facts 1-26 are unchanged. Pages were read through WebFetch summaries. The EU Act text itself (EUR-Lex) was not opened; see section 8.

27. NIST AI RMF is intended for voluntary use. It was released January 26, 2023. The page says AI RMF 1.0 "is being revised as part of the White House AI Action Plan", so check for a newer version before teaching. https://www.nist.gov/itl/ai-risk-management-framework
28. The four core functions, one line each (quotes from the AI RMF Core page): GOVERN is "govern is a cross-cutting function that is infused throughout AI risk management and enables the other functions"; MAP "establishes the context to frame risks related to an AI system"; MEASURE "employs quantitative, qualitative, or mixed-method tools, techniques, and methodologies" "to analyze, assess, benchmark, and monitor AI risk and related impacts" (re-opened 2026-11-26; the fetch tool returned the sentence in two parts, which is why the quote is joined with an ellipsis; keep this remark here, not in the learner-facing table); MANAGE "entails allocating risk resources to mapped and measured risks … on a regular basis and as defined by the govern function". Full opening sentences on the page: "The map function establishes the context to frame risks related to an AI system." "The measure function employs quantitative, qualitative, or mixed-method tools, techniques, and methodologies … to analyze, assess, benchmark, and monitor AI risk and related impacts." "The manage function entails allocating risk resources to mapped and measured risks … on a regular basis and as defined by the govern function." Quote with the full opening or a leading ellipsis. https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
29. The Generative AI Profile is titled "NIST-AI-600-1, Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile", dated July 26, 2024. NIST's publication page calls it "a cross-sectoral profile of and companion resource for the AI Risk Management Framework" and says it is for voluntary use. A companion NIST AI RMF Playbook is also published. https://www.nist.gov/itl/ai-risk-management-framework and https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
30. The full AI 600-1 text (the list of GAI risks and the suggested actions) could not be read: the PDF returned only binary data. No risk list is stated as a fact here. See section 8. Publication page links to https://doi.org/10.6028/NIST.AI.600-1.
31. EU AI Act risk tiers (EC page): unacceptable risk is banned ("All AI systems considered a clear threat to the safety, livelihoods and rights of people are banned"; nine prohibited practices, including social scoring and emotion recognition in workplaces and education); high risk (for example critical infrastructure, education, employment, law enforcement) faces strict obligations before market entry; transparency risk means disclosure duties (the EC page's graphic labels this tier "limited risk"; the text calls it "transparency risk"; the graphic alt text combines it with minimal risk as "limited risk, minimal or no risk"); minimal or no risk has no rules. https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
32. EU AI Act high-risk obligations listed by the EC: risk assessment and mitigation, high-quality datasets, activity logging, detailed documentation, clear information for deployers, human oversight, robustness, cybersecurity and accuracy. The logging item links directly to the 10.7 audit-log work. https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
33. EU AI Act transparency: "providers of generative AI have to ensure that AI-generated content is identifiable"; chatbot users should be told they are dealing with a machine; deepfakes and certain public-interest text must be clearly labelled. https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
34. EU AI Act dates (EC page): in force 1 August 2024; prohibitions 1-8 and AI literacy 2 February 2025; governance and general-purpose AI (GPAI) obligations 2 August 2025; 2 August 2026: the AI Office and Member State authorities become "responsible for implementing, supervising and enforcing the AI Act" (the page also says the Act became applicable on this date, with some exceptions); transparency rules August 2026; Prohibition 9 (AI systems generating non-consensual sexually explicit content or child sexual abuse material, added through the AI Omnibus) December 2026; Annex III high-risk rules 2 December 2027 (extended by the omnibus); high-risk rules for systems embedded in regulated products 2 August 2028 (extended). The "AI Omnibus" was adopted 19 November 2025, reached political agreement 7 May 2026 and entered into force 27 July 2026 (per the page). https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
35. Provider vs deployer (community summary page, not official): providers carry most high-risk duties (risk management system, data governance, technical documentation, logging, instructions for use, human oversight, quality management system, conformity assessment, CE marking, EU database registration). Deployers are entities using an AI system "in a professional capacity"; they have fewer duties, which that page does not list. The Act applies to EU deployers and to third-country deployers whose system output is used in the EU. https://artificialintelligenceact.eu/high-level-summary/
36. GPAI model providers (same community page): must prepare technical documentation, inform downstream providers, follow a copyright policy and publish a training-content summary. Systemic-risk models (page: cumulative training compute above 10^25 FLOPs) have extra duties: evaluations including adversarial testing, risk mitigation, serious-incident reporting, cybersecurity. A voluntary Code of Practice was published 10 July 2025. An agent builder who only calls a vendor model is usually a downstream user, not the GPAI provider (this is a team conclusion, see section 7). https://artificialintelligenceact.eu/high-level-summary/
37. The EC page gives no fine amounts; it says the AI Office can "issue fines for non-compliance" for GPAI models. The community page says nothing on penalties. No penalty figure is stated from the EC page; Act fine ceilings were added in fact 79 (2026-11-27). https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai

### D. Breach notification, data subject rights and international transfers (added 2026-11, deepening)

Read 2026-11-27 on gdpr-info.eu (community copy, via a summarising tool; quoted phrases are short excerpts as returned). Not legal advice.

38. Art. 33(1) breach notification to the supervisory authority: "without undue delay and, where feasible, not later than 72 hours after having become aware of it", unless the breach is unlikely to risk individuals' rights and freedoms. A later notice "shall be accompanied by reasons for the delay". https://gdpr-info.eu/art-33-gdpr/
39. Art. 33(2): the processor "shall notify the controller without undue delay after becoming aware of a personal data breach". Art. 33(3) minimum content: nature of the breach (categories and approximate numbers of data subjects and records); DPO or other contact point; likely consequences; measures taken or proposed. Art. 33(4): information may be given in phases. Art. 33(5): the controller must document every breach (facts, effects, remedial action) so the authority can verify compliance. https://gdpr-info.eu/art-33-gdpr/
40. Art. 34(1): where a breach is "likely to result in a high risk", the controller must tell the data subject "without undue delay", in clear and plain language (Art. 34(2)). Art. 34(3) exceptions: (a) protection measures such as encryption applied to the affected data that render it "unintelligible to any person who is not authorised to access it"; (b) later measures mean the high risk is no longer likely; (c) disproportionate effort, then a public communication instead. Art. 34(4): the authority may require notice. https://gdpr-info.eu/art-34-gdpr/
41. Art. 15 right of access: confirmation whether data is processed and access to it, plus (a) purposes, (b) categories of data, (c) recipients, "in particular recipients in third countries", (d) storage period or criteria, (e) rights to rectification, erasure, restriction, objection, (f) right to complain, (g) source if not collected from the subject, (h) existence of automated decision-making (Art. 22) with "meaningful information about the logic involved". Art. 15(3): a copy is provided, in a commonly used electronic form for electronic requests; Art. 15(4): must not adversely affect the rights of others. https://gdpr-info.eu/art-15-gdpr/
42. Art. 20 portability: the subject can receive data they "provided" in "a structured, commonly used and machine-readable format" and transmit it to another controller, only where processing is based on consent or contract and "carried out by automated means" (Art. 20(1)); direct controller-to-controller transfer "where technically feasible" (Art. 20(2)). https://gdpr-info.eu/art-20-gdpr/
43. Art. 12(3) response time for subject requests: "without undue delay and in any event within one month of receipt", extendable by two further months for complexity or volume, with notice of the extension and reasons within the first month. https://gdpr-info.eu/art-12-gdpr/
44. Chapter V transfers: Art. 44 allows a transfer to a third country only if the Chapter V conditions are met. Art. 45(1): allowed where the Commission has decided the country "ensures an adequate level of protection" (an adequacy decision), with no specific authorisation. Art. 46(2) safeguards without an adequacy decision: (a) legally binding instrument between public bodies, (b) binding corporate rules (Art. 47), (c) Commission standard data protection clauses, (d) supervisory-authority clauses approved by the Commission, (e) approved code of conduct plus binding commitments, (f) approved certification plus binding commitments. Art. 49(1) derogations when neither applies include explicit consent after being warned of the risks (a), contract need (b, c), public interest (d), legal claims (e), vital interests (f), public register (g). https://gdpr-info.eu/art-44-gdpr/ , https://gdpr-info.eu/art-45-gdpr/ , https://gdpr-info.eu/art-46-gdpr/ , https://gdpr-info.eu/art-49-gdpr/
45. Residency of the model call is only one transfer input. Anthropic's pages give the controls: `inference_geo` (fact 20), Google Cloud endpoint choice, and the retention facts (13-19). Google-managed Claude endpoint types: Global (`"global"`, any region with capacity), Multi-region (`"us"` or `"eu"`), Regional (a named region such as `"us-east5"`). Multi-region and regional endpoints cost 10 percent more than global; regional endpoints serve Claude Sonnet 4.6 and earlier models only. https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed (page reached at https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai, 2026-11-27)

### E. Sector rules: HIPAA, finance, life sciences (added 2026-11, deepening)

Read 2026-11-27 via Cornell LII (a community copy of the US eCFR) and Federal Reserve pages. The HHS pages (hhs.gov) returned HTTP 403 and eCFR redirected, so no HHS guidance text was read.

46. HIPAA minimum necessary (45 CFR 164.502(b)(1)): a covered entity or business associate must "make reasonable efforts to limit protected health information to the minimum necessary" for the purpose. Not applied to: disclosures to a provider for treatment; to the individual; under a valid authorization; to the HHS Secretary for compliance; required by law; required for HIPAA Administrative Simplification compliance. https://www.law.cornell.edu/cfr/text/45/164.502
47. HIPAA Security Rule general requirements (164.306(a)): ensure "the confidentiality, integrity, and availability of all electronic protected health information", protect against reasonably anticipated threats and impermissible uses or disclosures, and ensure workforce compliance. Implementation specifications are "Required" (must implement) or "Addressable" (assess whether reasonable and appropriate; if not, document why and, where reasonable, implement an equivalent alternative) (164.306(d)). https://www.law.cornell.edu/cfr/text/45/164.306
48. HIPAA de-identification (164.514): health information is de-identified when it does not identify an individual and there is no reasonable basis to believe it can. Two routes: (b)(1) a qualified expert finds the risk "very small" and documents the analysis; (b)(2) removal of listed identifiers, 18 categories lettered (A) to (R), with no actual knowledge that the remainder could identify someone. The page does not use the names "Expert Determination" or "Safe Harbor" (the fetch summary said it mapped them by structure). https://www.law.cornell.edu/cfr/text/45/164.514
49. Anthropic's HIPAA statement for the API is in fact 18; the Anthropic Trust Center lists a "HIPAA-Ready Offering Implementation Guide" and a "Business Associate Addendum" among its documents (names as returned, access by request). https://trust.anthropic.com/
50. Model risk management in banking: SR 11-7 (April 2011) was superseded. The Federal Reserve's SR 26-2 letter, dated April 17, 2026, transmits "Revised Guidance on Model Risk Management" issued jointly by the Board, OCC and FDIC, and says it "supersedes and replaces SR letter 11-7" and SR letter 21-8. The letter says the guidance is expected to be most relevant to banking organizations with over $30 billion in total assets that the Federal Reserve regulates. Any lesson text citing SR 11-7 as current is outdated. https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm
51. The revised guidance page defines "model risk" as "the potential for adverse financial consequences associated with models" and "effective challenge" as "the critical analysis conducted by objective experts who evaluate model risk" (as returned by the summarising tool); its core sections are Model Development and Model Use, Model Validation and Monitoring, Governance and Controls; it says an effective model inventory "includes sufficient information to understand model risks". Its footnote 3 states "Generative AI and agentic AI models are novel and rapidly evolving" and, per the summary, places them outside the guidance's scope. The footnote was read only through the summary; the PDF (SR2602a1.pdf) returned unreadable binary. https://www.federalreserve.gov/frrs/guidance/supervisory-guidance-on-model-risk-management.htm
52. SEC Rule 17a-4 (broker-dealers), electronic records: 17a-4(f)(2)(i)(A) a system that "maintains a complete time-stamped audit trail", or (B) preserve records "exclusively in a non-rewriteable, non-erasable format" (alternatives); (a) records kept "not less than 6 years, the first two years in an easily accessible place"; (b) including communications (b)(4), "not less than three years". Read on Cornell LII. Whether an agent's prompts and outputs count as records is a legal question, see section 7. https://www.law.cornell.edu/cfr/text/17/240.17a-4
53. 21 CFR 11.10 (FDA electronic records, closed systems) includes (a) validation of systems "to ensure accuracy, reliability, consistent intended performance", (d) "limiting system access to authorized individuals", (e) "secure, computer-generated, time-stamped audit trails" that must not obscure previously recorded information. https://www.law.cornell.edu/cfr/text/21/11.10
54. FDA's Part 11 scope guidance says FDA "will narrowly interpret the scope of part 11" and is nonbinding; it describes enforcement discretion for the Part 11 validation, audit-trail and record-protection requirements, with decisions to be based on "a justified and documented risk assessment", but predicate rules (the underlying FDA record-keeping rules; the term GxP was not defined by a page read) still apply. The page text was read through a summary. https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application
55. The term "GxP" and any life-science retention period were not defined by a page opened in this run; see section 8.

### F. Assurance reports and vendor due diligence (added 2026-11, deepening)

56. SOC 2: AICPA's SOC suite page calls SOC "a suite of service offerings CPAs may provide in connection with system-level controls of a service organization", used to "assess and address the risks associated with outsourcing services". A linked publication title names the Trust Services Criteria areas: "Security, Availability, Processing Integrity, Confidentiality, or Privacy". The AICPA pages opened do not define Type 1 or Type 2. https://www.aicpa-cima.com/resources/landing/system-and-organization-controls-soc-suite-of-services
57. SOC 2 Type 1 vs Type 2 (vendor and search summaries only, not AICPA): Type 1 tests control design at one date; Type 2 also tests operation over an observation period, "typically 3-12 months" per one source. Sources disagreed on any minimum period. Do not state a minimum. Source: web search results 2026-11-27, no single page opened (see section 8).
58. Anthropic's Trust Center lists "SOC 2 Type II", "ISO 27001:2022" and "ISO/IEC 42001:2023", with certificates and reports downloadable after clicking "request access". https://trust.anthropic.com/
59. ISO/IEC 42001:2023 (AI management system), from search-result summaries only (iso.org returned 403): requirements for establishing, implementing, maintaining and continually improving an AI management system; certification is voluntary and covers an organisation's management system, not products; BSI says the 2026 European edition (BS EN ISO/IEC 42001:2026) supersedes the 2023 version with no technical differences. Source: web search summary 2026-11-27 only; no ISO, BSI or ANAB page was opened (iso.org and blog.ansi.org returned 403), so treat as unverified, see section 8.
60. A vendor questionnaire answer is evidence only if it points at a document or setting. The documentable Anthropic items opened in this run: retention arrangement and feature table (facts 13-19), BAA path (fact 18), residency controls (fact 20), Trust Center reports (fact 58), customer-managed keys (fact 66). https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

### G. Technical controls: PII redaction and encryption (added 2026-11, deepening)

61. Presidio has two parts: the Analyzer identifies PII in text; the Anonymizer de-identifies the entities the Analyzer found using operators. The page warns "there is no guarantee that Presidio will find all sensitive information", so extra protections are needed. https://presidio.dataprivacystack.org/ (the old microsoft.github.io/presidio address now redirects here)
62. Presidio Anonymizer operators (name: effect, parameters): `replace` (new value; if empty, the entity type such as `<PHONE_NUMBER>`); `redact` (removes it); `hash` (salted; `hash_type` `sha256` default or `sha512`; `salt` optional, random per entity if omitted, so give a consistent salt to keep referential integrity; re-read 2026-12-01: the salt must be at least 128 bits (16 bytes) and the operator enforces this, so a short salt such as "salt-1" is rejected; random salt is the default since version 2.2.361; the page says "The salt should be discarded once all data is anonymized to prevent re-identification if leaked", should never appear in the anonymized output, and Presidio does not store salts, so you manage them securely); `mask` (`chars_to_mask`, `masking_char`, `from_end`); `encrypt` (`key`); `custom` (`lambda` returning a string); `keep` (leaves unmodified); `surrogate_ahds` (medical surrogates via Azure Health Data Services, needs `pip install presidio-anonymizer[ahds]`). Deanonymize operator: `decrypt` (same `key`). If no operators or no `DEFAULT` key are given, `replace` is used for all entities. https://presidio.dataprivacystack.org/anonymizer/
63. Reversible vs irreversible: `encrypt` with `decrypt` can restore the original text (a pseudonymisation-style choice, Art. 4(5), fact 3); `redact` and `replace` do not. Whether a salted hash counts as anonymous is a legal question; the Art. 4(5) text says additional information must be "kept separately" (fact 3). https://presidio.dataprivacystack.org/anonymizer/ and https://gdpr-info.eu/art-4-gdpr/
64. OWASP LLM02:2025 Sensitive Information Disclosure, mitigations named on the page: "Sanitization" (scrub or mask sensitive data, strict input validation), "Access Controls" (least privilege, restrict external data sources), "Federated Learning and Privacy Techniques" (differential privacy), "User Education and Transparency" (publish retention, usage and deletion policies), "Secure System Configuration", "Advanced Techniques" (homomorphic encryption, tokenization and pattern-based redaction). The page also says system-prompt restrictions on data types may be bypassed by prompt injection, so they should not be the only safeguard. https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/
65. Bedrock encryption: in transit, TLS 1.2 supported inside AWS; keys managed with AWS KMS. Resources that can use a KMS key include model customization jobs (`customModelKmsKeyId`), agents (`customerEncryptionKeyArn`), knowledge-base data-source ingestion jobs (`kmsKeyArn`), vector stores in Amazon OpenSearch Service (set at creation), model evaluation jobs (`customerEncryptionKeyId`), S3 data via SSE-KMS, and vector stores for third-party databases via AWS Secrets Manager. https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html
66. Anthropic customer-managed keys (CMEK, EFS and Enterprise Data Controls, beta): the key is held in AWS KMS, Google Cloud KMS or Azure Key Vault; attached per workspace in Console > Data retention > "Encryption key"; within about an hour of disabling the key Anthropic can no longer decrypt data it protects; attaching a key is permanent (cannot detach or swap; rotate key material inside the same key instead); attaching the first key turns on Access Transparency for the whole organization and the organization can no longer call the API directly from a browser; an unreachable key service returns a 503 with code `cmek_key_unreachable` after up to an hour; revoking does not delete data. Re-read 2026-12-01, additional page statements: (a) restore: after a disable, Anthropic cannot decrypt "until you re-enable your key or restore Anthropic's access to the key"; the "What to do" column says "Re-enable your key, or restore Anthropic's access to it"; requests that failed in the meantime "aren't retried, and retention periods keep running"; "You can't undo deleting your key." (so disabling is recoverable, deleting is not). The error code a disabled key returns is not stated (requests "fail"); only the unreachable-KMS case names a code. (b) Timing: "Attach your key before the workspace serves traffic, because the key can take up to a day to take effect on a workspace that already does." (c) Permanence: on Claude Platform the workspace "can't switch to Legacy ZDR", and "you create a new workspace to use a different key". (d) Outage behaviour: if the key service cannot be reached, on the Messages API requests return a 503 with code `cmek_key_unreachable` and you can retry them; "The Message Batches API retries them for you until your key is available or the batch expires"; "Records Anthropic can't encrypt during the outage aren't kept." https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys
67. Enterprise Frontier Safeguards (EFS ZDR, beta): "Anthropic doesn't retain your prompts and responses"; "Sealed Safety Data" (prompts, responses and reasoning, encrypted in Anthropic's format) is written to storage you own, and EFS requires your own bucket; a workspace on Anthropic-managed storage is not on EFS. Anthropic Human Review is always off, so your own team reviews flagged "Safety Cases". No Anthropic charge; your cloud provider bills storage. EFS applies to a whole workspace (every model in it) and covers Messages API requests, not data stored by platform features for their own use (code execution containers, Files API uploads, Batch API results, Managed Agents sessions). Access is requested through the account team or the EFS request form, then an Organization Admin accepts terms on the Console Programs page. On Bedrock, access is through AWS. https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview
68. Relationship to fact 15 and 19: Legacy ZDR ("does not store customer prompts or responses at rest after the API response is returned") is per organization and excludes Covered Models unless expressly authorized; EFS ZDR is the route the retention page names for using Covered Models without retaining content. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

### H. Agent-specific privacy threats (added 2026-11, deepening)

69. OWASP LLM08:2025 Vector and Embedding Weaknesses, risks named on the page: "Unauthorized Access & Data Leakage"; "Cross-Context Information Leaks and Federation Knowledge Conflict" (shared multi-tenant vector databases can leak context between users); "Embedding Inversion Attacks" (attackers may recover much of the original source information from embeddings); "Data Poisoning Attacks"; "Behavior Alteration". Mitigations: "Permission and access control" (permission-aware vector stores, logical partitioning), "Data validation & source authentication", "Data review for combination & classification", "Monitoring and Logging" (detailed, immutable retrieval logs). https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/
70. OWASP LLM02 example scenarios usable in a review: "Unintentional Data Exposure" (a user receives another user's personal data due to weak sanitization) and "Targeted Prompt Injection" (an attacker bypasses input filters to extract sensitive information). https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/
71. Where agent data lands outside the prompt, per Anthropic: client-side memory tool storage is where "you control data retention" (eligible for Legacy ZDR and HIPAA); OpenTelemetry export data, after delivery, "is held by the service that you chose, outside Anthropic, under that service's retention and access controls"; Claude Code with metrics logging on has productivity data exempt from Legacy ZDR; Compliance API data and local session transcripts follow their own retention (local transcripts 6 years by default). https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
72. The same page says Message threads contents are "held in memory, encrypted under a server-managed key, never written to durable storage, and deleted no more than 1 hour after the thread's last use", yet marks the feature "No" for Legacy ZDR and HIPAA. A feature's eligibility column, not its description, decides. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention

### I. NIST AI 600-1 risk list (added 2026-11, deepening)

73. The 12 GAI risks, names as printed on a law-firm summary (DLA Piper) and matching a second community summary (Modulos); NIST's own PDF and page could not be read, so names are not confirmed against NIST text: CBRN information or capabilities; Confabulation; Dangerous, violent, or hateful content; Data privacy; Environmental impacts; Harmful bias or homogenization; Human-AI configuration; Information integrity; Information security; Intellectual property; Obscene, degrading, and/or abusive content; Value chain and component integration. https://www.dlapiper.com/en-ca/insights/publications/ai-outlook/2024/nist-releases-its-generative-artificial-intelligence-profile and https://docs.modulos.ai/frameworks/nist-ai-rmf/generative-ai-profile
74. One-line meanings for the review-relevant risks (Modulos paraphrase, not NIST text): Data privacy = leakage, unauthorized use, disclosure or de-anonymization of biometric, health, location or other personal data; Information security = lower barriers to cyberattacks and a larger attack surface affecting training data, code or model weights; Confabulation = confidently stated false content; Value chain and component integration = non-transparent third-party components, improper supplier vetting, reduced downstream accountability; Intellectual property = easier reproduction of copyrighted or licensed content and exposure of trade secrets. https://docs.modulos.ai/frameworks/nist-ai-rmf/generative-ai-profile
75. NIST's publication page confirms only that AI 600-1 is "a cross-sectoral profile of and companion resource for the AI Risk Management Framework (AI RMF 1.0) for Generative AI" and carries no risk list. https://www.nist.gov/node/1855536

### J. EU AI Act: Art. 50, Art. 26, fines, Annex III (added 2026-11, deepening)

Read 2026-11-27 on artificialintelligenceact.eu (a community copy of the Act, via a summarising tool). EUR-Lex was not opened. Dates for Art. 50 and Annex III are in fact 34 (EC page); that page may have changed since the omnibus.

76. Art. 50(1) providers: AI systems that interact directly with people must be designed so people know they are dealing with AI, unless obvious to a reasonably observant person (narrow law-enforcement exceptions). Art. 50(2) providers of systems generating audio, image, video or text: outputs "marked in a machine-readable format and detectable as artificially generated or manipulated" (minor-editing tools excluded). https://artificialintelligenceact.eu/article/50/
77. Art. 50(3) deployers of emotion recognition or biometric categorisation must "inform the natural persons exposed thereto of the operation of the system". Art. 50(4) deployers must disclose deepfakes and AI-generated text published to inform the public on matters of public interest (exception where a human editor with editorial responsibility reviewed it). Art. 50(5): information is given "in a clear and distinguishable manner at the latest at the time of the first interaction or exposure". https://artificialintelligenceact.eu/article/50/
78. Art. 26 deployers of high-risk systems (one line each): use per the provider's instructions with "appropriate technical and organisational measures" (1); assign human oversight to people with "necessary competence, training and authority" (2); where the deployer controls input data, keep it relevant and representative (4); monitor operation, report risks to the provider and suspend use on risk or serious incident (5); keep automatically generated logs under their control for at least six months unless other law says otherwise (6); tell workers' representatives and affected workers before workplace use (7); public-sector deployers register in the EU database (8); use the provider's Art. 13 information for a data protection impact assessment where required (9); inform natural persons that an Annex III system is making or assisting decisions about them (11); cooperate with authorities (12). Paragraph 10 (post-remote biometric identification, 48-hour authorisation) not relevant to Project 3. https://artificialintelligenceact.eu/article/26/
79. Art. 99 fine ceilings: prohibited practices (Art. 5) up to EUR 35 million or 7% of total worldwide annual turnover, whichever is higher; other operator obligations, including Art. 50 transparency, up to EUR 15 million or 3%, whichever is higher (re-read 2026-12-01: paragraph 4, whose item 99(4)(g) lists "transparency obligations for providers and deployers pursuant to Article 50"); incorrect, incomplete or misleading information to authorities up to EUR 7.5 million or 1%, whichever is higher (paragraph 5). Paragraphs 3, 4 and 5 each say "whichever is higher" for undertakings. The fetch tool noted garbled duplicated text inside paragraphs 3 to 5, so check the official text before relying on exact wording. For SMEs including start-ups, each fine is capped at the amount or percentage "whichever thereof is lower". This replaces fact 37's "no penalty figure" statement for the Act text; the EC page itself still gives none. https://artificialintelligenceact.eu/article/99/
80. Annex III high-risk areas (eight): (1) biometrics (remote identification, categorisation by sensitive attributes, emotion recognition; verification of claimed identity excluded); (2) critical infrastructure safety components; (3) education and vocational training (admission, evaluating outcomes, assessing level, monitoring test behaviour); (4) employment and workers' management (recruitment, selection, promotion, termination, task allocation, performance monitoring); (5) essential services and benefits (public-assistance eligibility, creditworthiness excluding fraud detection, life and health insurance pricing, emergency-call triage); (6) law enforcement; (7) migration, asylum and border control; (8) administration of justice and democratic processes. https://artificialintelligenceact.eu/annex/3/
81. Applying 78-80 to Project 3 is a team classification exercise (section 7), not a documented conclusion.

### K. Google Cloud (Vertex AI / Agent Platform) retention (added 2026-11, deepening)

Read 2026-11-27. Google's pages now call the product "Agent Platform" and the data page title is "Agent Platform and zero data retention". The Google data-governance page was read through a summarising tool and, per that summary, does not mention Claude.

82. Anthropic's page for Google-managed Claude says "Google Cloud governs data handling" for it and points to Google's data-governance page; the Anthropic retention page says Google is the data processor for Google-managed Claude, while Anthropic-managed Claude on Google Cloud follows the first-party Claude API retention policy with ZDR available on request (facts 13, 15). https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai and https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
83. Google page, general settings (summary): Google "won't use your data to train or fine-tune any AI/ML models without your prior permission or instruction"; request-response logging is off by default and per model per project, so for ZDR do not enable it; for the Interactions API `store` "defaults to `true` for all models" and must be set `store = false` for ZDR; implicit caching for Google's Gemini models has in-memory and durable tiers (up to 24 hours), controlled by `retentionType` (`DURABLE` or `EPHEMERAL`) and `disableCache`, changing which needs `roles/aiplatform.admin`; "Customer-managed encryption keys (CMEK) aren't supported for durable caching". https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance
84. Google page, abuse monitoring (summary): for Google models, prompt logging for abuse monitoring applies to customers governed by the Google Cloud Platform Terms; "Zero data retention may not be possible when using some Advanced AI features"; Grounding with Google Search stores logs up to three days with no way to disable. The partner-model section covers OpenAI flagship models only (30-day default logging; ZDR needs per-project approval). Whether any of this applies to Google-managed Claude was not stated on any page opened; do not assert it. https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance and https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention
85. Residency on Google-managed Claude: see fact 45 (endpoint types and 10 percent premium). Agent Platform limits request payloads to 30 MB. Features not supported on Google-managed Claude include Files API, code execution, web fetch, Agent Skills, MCP connector, Message Batches API, Compliance API and Claude Managed Agents. https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai

### L. NIST AI RMF Core categories (added 2026-12-01, deepening)

86. The AI RMF Core page lists 19 categories: GOVERN 1-6, MAP 1-5, MEASURE 1-4, MANAGE 1-4. Statements below are quoted from the page; the fetch tool cut longer ones at about 125 characters (shown with an ellipsis), so those are opening text only, not the full statement. Subcategories exist under each category and were not read. https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
    - GOVERN 1: "Policies, processes, procedures, and practices across the organization related to the mapping, measuring, and managing…"
    - GOVERN 2: "Accountability structures are in place so that the appropriate teams and individuals are empowered…"
    - GOVERN 3: "Workforce diversity, equity, inclusion, and accessibility processes are prioritized in the mapping, measuring…"
    - GOVERN 4: "Organizational teams are committed to a culture that considers and communicates AI risk."
    - GOVERN 5: "Processes are in place for robust engagement with relevant AI actors."
    - GOVERN 6: "Policies and procedures are in place to address AI risks and benefits arising from third-party software and data…"
    - MAP 1: "Context is established and understood."
    - MAP 2: "Categorization of the AI system is performed."
    - MAP 3: "AI capabilities, targeted usage, goals, and expected benefits and costs compared with appropriate benchmarks…"
    - MAP 4: "Risks and benefits are mapped for all components of the AI system including third-party software and data."
    - MAP 5: "Impacts to individuals, groups, communities, organizations, and society are characterized."
    - MEASURE 1: "Appropriate methods and metrics are identified and applied."
    - MEASURE 2: "AI systems are evaluated for trustworthy characteristics."
    - MEASURE 3: "Mechanisms for tracking identified AI risks over time are in place."
    - MEASURE 4: "Feedback about efficacy of measurement is gathered and assessed."
    - MANAGE 1: "AI risks based on assessments and other analytical output from the MAP and MEASURE functions are prioritized…"
    - MANAGE 2: "Strategies to maximize AI benefits and minimize negative impacts are planned, prepared, implemented…"
    - MANAGE 3: "AI risks and benefits from third-party entities are managed."
    - MANAGE 4: "Risk treatments, including response and recovery, and communication plans for the identified and measured AI risks…"
    The page does not say which category fits a Project 3 review row; that mapping (for example GOVERN 2 accountability, GOVERN 6 and MANAGE 3 and MAP 4 for vendors and third-party components, MEASURE 3 for tracking risk over time, MANAGE 4 for response and communication plans) is the content team's, see section 7.

## 2. Setup facts

- No code is required. The deliverable is a written document (Markdown) about the learner's own Project 3 (12.2). Source of that requirement: TOPICS.md row 15.3 and the "Notes for the content team" (15.3 is mostly writing; give a fallback starter if the learner's 12.2 work is not usable).
- No install, no key, no cost for the written review. Reading the pages above needs no account.
- Optional runnable check: calling the Claude API with `inference_geo="us"` needs `pip install anthropic`, an `ANTHROPIC_API_KEY` environment variable and an Anthropic Console account; model calls cost money. Model ID shown on the data-residency page: `claude-opus-5-5`; the page's supported list also includes `claude-sonnet-5-5` and `claude-haiku-5-5`. https://platform.claude.com/docs/en/manage-claude/data-residency (the Python snippet there does not show the install line; `pip install anthropic` is a team assumption, see section 7).
- Cloud routes (Bedrock) need an AWS account; Anthropic-managed routes need Anthropic sales contact for ZDR. Not needed for the written review.
- ZDR is requested through Anthropic sales. A standard BAA can be accepted in the Console by an authorised admin; a negotiated BAA goes through sales. If the system handles PHI, HIPAA readiness (BAA) is the arrangement to use and replaces ZDR; the page says "you do not also need ZDR". https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Plain definitions for the review (legal-team-owned, confirm with legal): "legal basis" = Art. 6(1) says processing is lawful only if at least one of six grounds applies, for example consent (a), contract (b), legal obligation (c), legitimate interests (f). https://gdpr-info.eu/art-6-gdpr/ "Special-category data" = Art. 9(1) list: racial or ethnic origin, political opinions, religious or philosophical beliefs, trade union membership, genetic data, biometric data for unique identification, data concerning health, data concerning sex life or sexual orientation; processing is prohibited unless an exception applies. https://gdpr-info.eu/art-9-gdpr/ (Both pages opened 2026-11-26; Art. 9 exceptions not read.)

- (added 2026-11) NIST AI RMF and EU AI Act extension: no code, install, key or cost. All sources are free web pages; NIST and the European Commission need no account. Reference code: none added.

- (added 2026-11, deepening) Presidio sample (section 3D): the Presidio pages name `presidio-anonymizer` and `presidio-analyzer` and link to an Installation page ("Using pip", "Using Docker") that was not opened. Install line `pip install presidio-analyzer presidio-anonymizer` is a team assumption from the package names the pages use; confirm on https://presidio.dataprivacystack.org/ before the lesson. The Analyzer also needs an NLP model (not verified, section 8). Free, no account.
- (added 2026-11, deepening) Google-managed Claude on Google Cloud: `pip install -U "anthropic[vertex]"`, Python class `AnthropicVertex(project_id=..., region=...)`, IAM role including `aiplatform.endpoints.predict` (for example `roles/aiplatform.user`), credentials via `gcloud auth application-default login`. Requests go to `...:rawPredict` (`:streamRawPredict` for streaming). Needs a Google Cloud project; model calls cost money. https://platform.claude.com/docs/build-with-claude/claude-on-vertex-ai
- (added 2026-11, deepening) Request-response logging on Google-managed Claude uses Agent Platform's "request-response logging service"; Anthropic "recommends that you keep at least the last 30 days of logs"; turning it on "doesn't give Google or Anthropic any access to your content". Same page. Data handling there is governed by Google Cloud ("Agent Platform and zero data retention").
- (added 2026-11, deepening) All sector-rule and framework pages in facts 38-81 are free web pages, no account. hhs.gov, iso.org, blog.ansi.org returned HTTP 403 to the fetch tool; a learner's browser may open them.

## 3. Reference code

### A. Request US-only inference and read back where it ran

Source: https://platform.claude.com/docs/en/manage-claude/data-residency (Python tab, "API usage").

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

Changed: added `import anthropic` (the page's snippet omits it). Everything else unchanged.

### B. Bedrock: require zero data retention organisation-wide (SCP)

Source: https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html ("Enforcing retention policy with IAM").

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

Unchanged. This statement covers the bedrock-mantle endpoint family only. The page gives a second, separate statement for the Bedrock control plane (bedrock-runtime route); both must be present to claim the organisation is locked to `none`:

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

Second statement: unchanged from the page (heading "Bedrock Control Plane", no explanatory text on the page). The page prints both statements and says the keys control which mode can be set. Which statement covers which endpoint family, and the review rule that follows from it, are team inference (section 7). Neither statement was run by the content team.

### C. Bedrock: check the effective retention mode of an account

Source: same page ("Check your current configuration").

```
curl https://bedrock-mantle.us-east-1.api.aws/v1/data_retention \
  -H "x-api-key: $BEDROCK_API_KEY"
```

Unchanged (the page's "Account level" curl line, without the comment).

Other checks from the same page ("Check your current configuration"). Not run by the content team; the page does not show response bodies for the control-plane account check or for `aws bedrock get-project` (it only says the `dataRetention` field in the get-project response shows the project's mode), and those response bodies were not read.

Project level, bedrock-mantle (unchanged from the page):

```
curl https://bedrock-mantle.us-east-1.api.aws/v1/organization/projects/proj_abc123 \
  -H "x-api-key: $BEDROCK_API_KEY"
```

Account level, bedrock-runtime endpoint, via the Bedrock Control Plane API (unchanged from the page):

```
curl https://bedrock.us-east-1.amazonaws.com/data-retention \
  -H "Authorization: Bearer $AWS_BEARER_TOKEN_BEDROCK"
```

Project used with the bedrock-runtime endpoint (unchanged from the page; the page's placeholder is `{{proj_abcdefghijklmnopqrst}}`):

```bash
aws bedrock get-project --project-identifier {{proj_abcdefghijklmnopqrst}}
```

### D. Presidio: replace detected PII with a placeholder (added 2026-11, deepening)

Source: https://presidio.dataprivacystack.org/anonymizer/ (Python example).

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

Unchanged. Not run by the content team. It hard-codes the Analyzer results; in a pipeline they come from `presidio-analyzer` (the page's own comment). The output format of `print(result)` was not shown on the page.

## 4. Versions

Checked 2026-11-25.
- Claude API version header shown in the data-residency page example: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/manage-claude/data-residency
- Model IDs in that page's supported list: `claude-fable-5-2`, `claude-mythos-5-2`, `claude-fable-5-1`, `claude-mythos-5-1`, `claude-fable-5`, `claude-mythos-5`, `claude-opus-5-5`, `claude-opus-5`, `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`, `claude-opus-4-8`, `claude-opus-4-7`, `claude-opus-4-6`, `claude-sonnet-4-6`. `inference_geo` needs Claude 4.6 or later; older models return 400.
- Bedrock model ID form shown: `anthropic.claude-fable-5`. https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- EFS ZDR is labelled beta on the retention page. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- GDPR (Regulation (EU) 2016/679) article text read on gdpr-info.eu; no version number shown.
- `anthropic` SDK package version was not checked in this run.
- (added 2026-11, checked 2026-11-26) NIST AI RMF 1.0 (Jan 26, 2023), flagged as under revision; NIST AI 600-1 dated July 26, 2024; EU AI Act dates as in fact 34, reflecting the AI Omnibus in force 27 July 2026. EU dates have moved once already, so re-check before teaching.

- (added 2026-11-27, deepening) Anthropic retention page shows Covered Models as Claude Fable 5, 5.1, 5.2 and Mythos 5, 5.1, 5.2 (unchanged from fact 19). Google-managed Claude page shows `anthropic_version` `vertex-2023-10-16` or `2026-10-21`, model IDs such as `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`; Java SDK artifacts at 3.14.0 (other SDK package versions not shown). Presidio versions not shown on the pages opened. The Presidio docs host moved: old microsoft.github.io/presidio redirects through data-privacy-stack.github.io to https://presidio.dataprivacystack.org/. Federal Reserve: SR 11-7 superseded by SR 26-2 (17 April 2026). AI Act article text read on artificialintelligenceact.eu; no consolidated-version number shown.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Anthropic: API and data retention | https://platform.claude.com/docs/en/manage-claude/api-and-data-retention | ZDR, HIPAA readiness, Covered Models, feature eligibility table, retention exceptions | 2.1 | 40 min | Essential |
| Amazon Bedrock: Data retention | https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html | Retention modes, scope order, SCP enforcement, 30-day review | 15.1 | 30 min | Essential |
| GDPR Art. 5, 28, 30, 32, 35 (gdpr-info.eu) | https://gdpr-info.eu/art-5-gdpr/ (swap number for the others) | Principles, processor contract, record of processing, security, DPIA | none | 45 min | Essential |
| Anthropic: Data residency | https://platform.claude.com/docs/en/manage-claude/data-residency | `inference_geo`, workspace geo, cost multiplier | 2.1 | 15 min | Optional |
| Amazon Bedrock: Data protection | https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html | Shared responsibility, CloudTrail, free-text fields, provider access | 15.1 | 10 min | Optional |
| NIST AI Risk Management Framework | https://www.nist.gov/itl/ai-risk-management-framework | Govern, Map, Measure, Manage; Generative AI Profile | none | 15 min | Optional |

### NIST AI RMF and EU AI Act resources (added 2026-11)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| NIST AI RMF Core (Govern, Map, Measure, Manage) | https://airc.nist.gov/airmf-resources/airmf/5-sec-core/ | One-line meaning of each function | none | 20 min | Essential |
| NIST AI RMF: Generative AI Profile (publication page) | https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence | Profile abstract, date, link to full PDF (full PDF not readable in this run) | none | 10 min | Optional |
| European Commission: AI Act regulatory framework | https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai | Risk tiers, dates, omnibus delay, high-risk and transparency duties | none | 20 min | Essential |
| AI Act high-level summary (artificialintelligenceact.eu, community) | https://artificialintelligenceact.eu/high-level-summary/ | Provider vs deployer, GPAI duties; not official | none | 20 min | Optional |

### Deepening resources (added 2026-11-27)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| GDPR Art. 33, 34, 15, 20, 12, 44-49 (gdpr-info.eu) | https://gdpr-info.eu/art-33-gdpr/ (swap number) | Breach notice, subject rights, transfers | none | 40 min | Essential |
| Presidio Anonymizer | https://presidio.dataprivacystack.org/anonymizer/ | Operators and parameters, Python example | 1.2 | 20 min | Essential |
| OWASP LLM02 and LLM08 (2025) | https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/ and https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/ | Privacy threats in LLM apps and RAG stores | 8.4 | 20 min | Essential |
| Anthropic: Enterprise Frontier Safeguards and customer-managed keys | https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/overview and .../customer-managed-keys | EFS ZDR, keys, revocation behaviour (beta) | 15.3 retention page | 25 min | Optional |
| Cornell LII: 45 CFR 164.502, 164.306, 164.514; 21 CFR 11.10; 17 CFR 240.17a-4 | https://www.law.cornell.edu/cfr/text/45/164.502 (swap path) | HIPAA minimum necessary, Security Rule, de-identification; Part 11; broker-dealer records | none | 40 min | Optional |
| Federal Reserve SR 26-2 | https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm | Model risk guidance replacing SR 11-7 | none | 10 min | Optional |
| AI Act articles 26, 50, 99, Annex III (artificialintelligenceact.eu, community) | https://artificialintelligenceact.eu/article/50/ (swap path) | Deployer duties, transparency, fines, high-risk areas | none | 40 min | Optional |
| Anthropic Trust Center | https://trust.anthropic.com/ | SOC 2 Type II, ISO 27001, ISO 42001 reports, HIPAA documents (by request) | none | 10 min | Optional |

## 6. Maturity

Established for the data-handling principles (minimisation, retention limits, access records, processor contracts, impact assessment): GDPR has been in force for years and the logging guidance predates agents. Emerging for vendor-specific controls (ZDR scope, Covered Models, Bedrock retention modes, EFS): the pages carry beta labels and new model-specific rules, and change often. Experimental for how regulators treat agent decisions and agent audit trails: no source read here gives agent-specific guidance.

(Added 2026-11) NIST AI RMF and its Generative AI Profile: Emerging (voluntary, under revision per NIST). EU AI Act: law, but Emerging in practice: phased dates, already delayed once by the omnibus, and no agent-specific guidance read.

(Added 2026-11-27, deepening) GDPR breach, subject-rights and transfer rules: Established. PII redaction with Presidio: Established as a pattern, but detection is explicitly not guaranteed. CMEK and EFS: Emerging (beta labels). Banking model-risk rules: Emerging, since SR 11-7 was replaced in April 2026 and the revised guidance is reported to place generative and agentic AI outside its scope. Agent-specific privacy controls (memory, trace and embedding stores): Experimental; only OWASP lists describe them, no regulator text read.

## 7. Team advice, not from the docs

- Bedrock SCP coverage (team inference, not stated on the AWS page): the action prefixes (`bedrock-mantle:` vs `bedrock:`) and the page's remark that bedrock-runtime projects use `CreateProject`/`UpdateProject` through the Control Plane suggest that each statement covers its own endpoint family, and that the "Bedrock Control Plane" statement is the one for the bedrock-runtime route. A review should therefore name which family each statement covers and whether both are present before claiming the organisation is locked to `none`. Treat this as a reviewer's reading to confirm with the cloud team.
- Residency evidence: in a review, record the workspace's `allowed_inference_geos` and `default_inference_geo` as a config-level control, with a "Checked:" date, alongside the per-request `inference_geo`.

(Added 2026-11)
- Teach AI RMF as a vocabulary for structuring the Project 3 review: map review sections to Govern (owners, sign-off), Map (system context, data flows, users), Measure (evals, logs, tests), Manage (incident handling, deletion, open risks). This mapping is our suggestion, not NIST text.
- Teach the EU Act as a classification exercise: decide the tier for Project 3 (for example, a document Q&A agent is likely minimal or transparency risk; a hiring or credit-scoring use would be Annex III high risk), and state that legal must confirm. Whether the learner is provider or deployer depends on the facts; do not let the lesson assert it.
- Keep the added lesson to about 1 hour as GAP_ANALYSIS.md budgets; not a legal course.
- Date-stamp every EU date in the lesson and tell the learner to re-check the EC page.

- This is engineering guidance, not legal advice. The review should state its assumptions and name who must confirm the legal points (legal or privacy officer).
- Suggested review structure: system description and data-flow diagram; data inventory table (field, personal data yes/no, source, purpose, where stored, who can read, retention, deletion method); legal basis and purpose (to be confirmed by legal); processors and sub-processors (model vendor, cloud, vector store, tracing tool); region and residency; retention per store (documents, embeddings, memory, traces, audit log, vendor side); access control (per-user document permissions from 12.2); audit evidence (link to 10.7 log sample); deletion walk-through; risks and open items; a sign-off block with reject conditions.
- Make it signable or rejectable: end with a checklist of pass/fail criteria, each with a pointer to evidence (file, config, log line). Mark unknowns as "open", never as "pass".
- Cover every place data lands, not only the prompt: vector index and embeddings, chat memory, traces, audit logs, evaluation datasets, error reports, backups. Personal data in an embedding is still personal data to be erased.
- Retention conflicts to reason through: erasure requests against audit-log retention; vendor 30-day or 2-year retention against a "none" policy; a retention period must be set by the compliance owner, the learner should propose a number and justify it, not invent a legal requirement.
- Making ZDR or a BAA real needs a signed arrangement with the vendor (sales for ZDR; Console or sales for a BAA, see fact 18). That framing is our summary of the page.
- Ask for a ZDR or BAA decision by listing which features Project 3 uses and checking each against the eligibility table (for example, avoid Files API or Batch if ZDR is required).
- Plan a deletion test: pick one fake user, remove their documents, memory and traces, and show the agent can no longer return them.
- Use synthetic personal data in all demos and screenshots.
- `pip install anthropic` as the install line for reference code A is a team assumption; confirm against the SDK quickstart before the lesson.
- Fallback starter if 12.2 is unusable: give a short fictional Project 3 description (documents, users, roles, vector store, model route, trace tool) so the learner can still write the review.

(Added 2026-11-27, deepening; engineering advice, not legal advice)
- Breach runbook for Project 3: record "time aware" for each incident, because Art. 33 counts from awareness; keep a breach log with the Art. 33(3) fields; if the agent is a processor for someone, tell the controller fast. Whether a vendor-side breach starts the controller's clock at the vendor's notice is a legal question; ask legal.
- Subject access test: pick a fake user and show you can list every store (documents, embeddings, memory, traces, audit log) holding their data, as Art. 15(1) requires purposes, recipients, storage period. Plan to find data in traces, which are free text.
- Redaction placement: redact before the prompt is built, before embedding, and before traces are exported, not only at one point; test with a labelled synthetic set and report recall, since Presidio gives no guarantee. Decide per stage whether redaction must be reversible (`encrypt` with a key kept elsewhere) or irreversible (`redact`/`replace`). A plain unsalted or shared-salt hash of an email or ID can be reversed by guessing (this is advice; the Presidio page says only that a consistent salt keeps referential integrity).
- Embeddings: LLM08 says inversion can recover source information, so treat a vector index as holding personal data: same access control, encryption, retention and deletion as the source documents.
- Encryption review rows: for each store name the key owner, rotation, and what happens when the key is disabled (use the Anthropic CMEK table as a model: disabled key leads to failing requests, not deleted data).
- Vendor questionnaire: answer each line with a document (retention table page, BAA, Trust Center report) and its date; never answer "yes" from memory. Ask which SOC 2 period a Type 2 report covers and whether the report scope includes the API route used.
- Sector rules: HIPAA (minimum necessary, Security Rule, de-identification), SEC 17a-4, 21 CFR Part 11 and banking model risk are legal-owned. The lesson should teach how to ask the right question and mark the row "open: legal", not state a retention period. Whether agent prompts and outputs are "records" under 17a-4 or Part 11 is not answered by any page read.
- Frameworks as reading aids only: SR 26-2 says generative and agentic AI are outside its scope, so a bank's model-risk team may still apply its principles by policy; ask them.
- AI Act classification for a document Q&A agent: say which Art. 50 duty applies (chatbot disclosure) and whether any Annex III area is touched; legal confirms provider or deployer role.
- Map review sections to the NIST GAI risks: Data privacy, Information security, Value chain and component integration, Confabulation are the four most relevant to Project 3; the mapping is our suggestion.

## 8. Could not verify

(Added 2026-11)
- The twelve GAI risks and the suggested actions in NIST AI 600-1: both the nvlpubs.nist.gov and tsapps.nist.gov PDFs returned unreadable binary and the NIST publication page has no list. (Superseded 2026-11-27: the 12 names are now in fact 73 from secondary sources; the NIST PDF is still unread.)
- EU AI Act text on EUR-Lex, Art. 50 wording, deployer duties (Art. 26) and fine amounts: not opened.
- The AI Omnibus dates come from the EC page summary only; the omnibus text was not opened.
- Article 50 transparency date: the community page (2 August 2026) and the EC page (August 2026) agree, so there is no conflict. Other date details on the community page may differ from the EC page; the EC page is preferred.

- EUR-Lex official text returned nothing; GDPR articles were read on gdpr-info.eu only (via a summarising tool; quoted phrases are short excerpts as returned).
- (Updated 2026-11-27) The Google data-governance page is now covered in section K (summary only, no Claude content); see the deepening notes below.
- Anthropic's commercial data retention policy page (privacy.claude.com) and the Commercial Terms and DPA were not opened. A search result mentioned 30-day deletion and 90-day AUP retention from an older policy document of unclear date; it is not used as a fact.
- Sector rules: (updated 2026-11-27) HIPAA, 17a-4, Part 11 and SR 26-2 are now partly covered in section E. PCI DSS, SOX and other regulators' retention periods were still not opened.
- `abuse-detection.html` and the EFS/EDC page on Bedrock were not opened.
- Current `anthropic` Python SDK version and install instructions were not checked.
- (Added 2026-11-27, deepening) NIST AI 600-1 text: the PDF again returned unreadable binary and the NIST page has no list. The 12 risk names (fact 73) come from a law-firm summary and a community page. This updates the earlier line that no risk names were available; lesson writers may name them but must say they are from secondary sources.
- hhs.gov pages (minimum necessary, de-identification, Security Rule) returned HTTP 403; HIPAA facts come from Cornell LII copies of the CFR, not the eCFR itself. HHS guidance (for example the two named de-identification methods) not read.
- GxP definition, life-sciences retention periods and ICH guidance: no page opened. Part 11 facts come from Cornell LII (11.10) and an FDA guidance summary.
- SOC 2 Type 1 vs Type 2 definitions and any minimum observation period: AICPA pages opened did not define them; vendor-blog search results only, and they disagreed. ISO/IEC 42001 and 27001: iso.org and ANSI returned 403; only search summaries and the Anthropic Trust Center listing were available. ISO 27001 scope text not read.
- SR 26-2 PDF (SR2602a1.pdf) unreadable, so the generative and agentic AI scope footnote (fact 51) and the asset-threshold wording are from page summaries only. The SR 26-2 letter itself says nothing about generative AI.
- Claude-specific retention on Google Cloud: Google's data-governance and ZDR pages (via summary) do not mention Claude; Google's own "Anthropic Claude models on Agent Platform" page and request-response-logging page were not opened.
- Presidio Analyzer docs, supported languages and NLP engine install were not opened (only the home and anonymizer pages).
- Art. 50, 26, 99 and Annex III were read on artificialintelligenceact.eu via a summary tool, not EUR-Lex; the fine ceilings and paragraph numbering should be re-checked against the Official Journal text before teaching, and the omnibus may have amended them.
- Article 50 application date: EC page says August 2026 (fact 34); this run did not re-open it.
- SEC 17a-4 text read via Cornell LII; amendments since the copy's date unknown.
- The 12.2 lesson.md does not exist yet; names used for Project 3 come only from TOPICS.md. The 10.7 lesson.md now exists.
- Response bodies for the Bedrock control-plane account check and `aws bedrock get-project` were not shown on the AWS page and were not read.
- OWASP quotes in fact 26 come from the 10.7 brief, not re-opened in this run.
