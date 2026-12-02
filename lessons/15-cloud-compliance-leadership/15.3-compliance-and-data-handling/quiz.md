# 15.3 Quiz — compliance and data handling for an agent

10 questions, from easy to hard, plus 3 added in 2026-11 (questions 11 to 13) and 7 added in 2026-11, deepening (questions 14 to 20). Write your answers down before you look at the answer section at the end. No code needs to be run. This is engineering guidance, not legal advice.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** A support ticket in the vector index says "Mira Okafor reported a billing error". Is this personal data? Is storing it, and later deleting it, "processing"?

**2. (easy)** Project 3 calls Claude. Who is the data processor if the agent uses the first-party Claude API? Who is it if the agent uses Amazon Bedrock?

**3. (easy)** A review says "data is deleted after 90 days". Is that a claim or evidence? Give one example of something that would turn it into evidence.

**4. (easy)** Name four places other than the prompt where Project 3 may keep personal data.

**5. (medium)** A request to a Covered Model fails with `400 invalid_request_error`. What is the likely cause, and what is the retention consequence of using such a model? Also: can a team with a "zero retention" policy use a Covered Model?

**6. (medium)** The design uses prompt caching, the client-side memory tool, batch processing and structured outputs. Company policy is "legacy zero data retention". Which of these are a problem, and what must you say about structured outputs?

**7. (medium)** Your review says "all data stays in the US" and the only evidence is `inference_geo="us"` in the code and `usage.inference_geo` showing `us`. What is missing from the claim? Why is it not enough?

**8. (medium)** On Bedrock the project mode is `inherit`, the account mode is `default` and the model requires at least `aws_review` (its `allowed_modes` start at `aws_review`). What is the effective mode? Using the order from least to most retention, what happens when the model needs more retention than that mode allows?

**9. (hard)** For each line below, choose PASS, FAIL or OPEN for a sign-off checklist, and say why.

- a) A test shows a user is refused a document outside their role. The test passed today.
- b) The deletion test removed the person from the index but traces at a hosted tracing tool still show the name.
- c) The row says "processor contract with the cloud provider is signed". You have never seen the contract.

**10. (hard)** A user asks to be erased. Your audit log must keep records for its retention period. Describe the conflict, what you write in the review, and who decides. Then say how the way the log was designed in 10.7 helps.

**Added 2026-11 (questions 11 to 13).** The pass mark above still refers to questions 1 to 10. Treat 11 to 13 as extra practice.

**11. (easy, added 2026-11)** Name the four functions of the NIST AI Risk Management Framework. Is the framework a law? Why check its version before you cite it?

**12. (medium, added 2026-11)** Name the four EU AI Act risk tiers. Your document question-answering agent answers staff questions and makes no hiring decision. Which tier do you assume, and how should the review word that?

**13. (hard, added 2026-11)** Your manager says: "We are a deployer, so the AI Act duties are small, and the EC dates mean nothing applies until 2028." Give three things wrong or unsupported in this statement, using only what the lesson teaches.

**Added 2026-11, deepening (questions 14 to 20).** Extra practice. The pass mark still refers to questions 1 to 10.

**14. (easy, added 2026-11, deepening)** An engineer finds at 02:00 on Friday that a trace store was open to all staff. When does the 72-hour clock start, who must be told by whom, and what happens if the notice is late?

**15. (medium, added 2026-11, deepening)** A customer sends a subject access request on 2026-11-27. By when must you reply, can it be extended, and what makes the traces the hard part of the search? What must you check before the reply goes out?

**16. (medium, added 2026-11, deepening)** Your review says "PII is redacted with Presidio". Give two reasons that sentence is not evidence. Then say which Presidio operators can be reversed, and why hashing emails with a shared salt is still risky.

**17. (medium, added 2026-11, deepening)** A teammate says: "To erase a member from the vendor workspace we will just disable the customer-managed key." Give three facts that show why this fails as an erasure plan, and one thing to approve before attaching a key.

**18. (hard, added 2026-11, deepening)** Your company has total worldwide annual turnover of EUR 1,000,000,000 and fails the Art. 50 transparency duty. What is the ceiling under Art. 99 as the lesson reports it? What changes for an SME? What caveats go next to the figure?

**19. (hard, added 2026-11, deepening)** The agent calls a vendor that runs outside the EU. A colleague writes "transfer basis: inference_geo is set". What is wrong, which three Chapter V routes exist, and what do you write in the review?

**20. (medium, added 2026-11, deepening)** A review says "we use Enterprise Frontier Safeguards, so Anthropic holds nothing". List what you would ask for as evidence and name at least two kinds of data it does not cover.

---

## Answers

**1.** Yes. Personal data is any information relating to an identified or identifiable natural person, and a name in a ticket is one. Collecting, storing and deleting all count as processing. (Lesson 3.1)

**2.** Anthropic on the first-party API. The cloud provider (Amazon) on Bedrock. The reviewer cares because the processor is the party you need a contract with and the party whose retention you must describe. (Lesson 3.4)

**3.** A claim. It becomes evidence with a pointer such as a config file path and value for the expiry, a scheduled job, or a test output that shows an old record was removed. The controller must be able to demonstrate compliance. (Lesson 3.2)

**4.** Any four of: the vector index and embeddings, chat memory, traces, audit logs, evaluation datasets, error reports, backups, and the model vendor's storage. (Lesson 4, Diagram 1)

**5.** The organization or workspace has no data retention enabled, and the model is a Covered Model. The message is "In order to access this model, your organization or workspace must have data retention enabled." Covered Models require 30-day retention, so choosing the model is also a retention choice. The retention page shows this error for requests to Claude Fable 5, so check the page for each model you use. Covered Models are not available under Legacy ZDR unless Anthropic expressly authorises it, so a zero-retention policy and a Covered Model conflict unless that authorisation exists. (An organisation with Legacy ZDR can enable 30-day retention for one non-default workspace.) (Lesson 3.4)

**6.** Batch processing is the problem: it is not eligible for Legacy ZDR and has 29-day retention. Prompt caching and the client-side memory tool are eligible. Structured outputs are eligible only in the sense that just the JSON schema is cached, up to 24 hours since last use. So keep personal data out of the schema. Say also that even with ZDR a flagged session may be kept for up to 2 years, and that Legacy ZDR is requested through Anthropic sales. Also note that under Legacy ZDR alone the API does not block a "Not eligible" feature, so an accepted request is not evidence of ZDR. (Lesson 3.4)

**7.** It covers only where the model ran. Where data is stored at rest is workspace geo, which is a separate setting fixed when the workspace is created, and the evidence given says nothing about it. Other stores (tracing tool, backups, vector store) are also not covered. Report inference geo and workspace geo as two lines, and say what you do not know. (Lesson 3.5, mistake 7)

**8.** The effective mode is the first value that is not `inherit`, looking at project, then account, then model default. The project is `inherit`, so the account's `default` applies. The model's own default is never reached, because it is used only when project and account are both `inherit`, and the account value is not `inherit`. The model requires `aws_review`, which is more than `default` in the order `none < default < aws_review < provider_data_share`. Your mode only sets the most retention you allow. So the model shows `status: "unavailable"`, and a request on bedrock-runtime fails with a `ValidationException`. (Lesson 3.4)

**9.**
- a) PASS. Evidence is the test name and the run date.
- b) FAIL. You have evidence that the criterion "erasure removes a person from every store" is not met. Name the traces as the cause.
- c) OPEN. You do not know. Add an owner and a date. Never mark unknowns as pass. (Lesson 8, mistake 10)

**10.** The right to erasure asks for deletion without undue delay, with exceptions such as a legal obligation or legal claims. Logging guidance says logs must not be destroyed before the required retention period and must not be kept beyond it. These pull in opposite directions. In the review: describe the conflict, say what the system does today, and ask the compliance owner (with legal) to decide, naming an owner and a date. You do not settle it yourself, and you do not promise both "we erase everything" and "audit logs are never deleted". The 10.7 design kept personal data out of the log (pseudonymised ids), so there is little to erase. Ask legal whether pseudonymised ids still count as personal data, because pseudonymised data can be attributed with additional information. (Lesson 3.6, mistake 14)

**11. (added 2026-11)** Govern, Map, Measure and Manage. No. NIST says the framework is intended for voluntary use. The AI RMF 1.0 page says it is being revised as part of the White House AI Action Plan, so a newer version may exist, and your review should say which version you read and when. (Lesson 3.8, mistakes 16 and 18)

**12. (added 2026-11)** Unacceptable risk (banned), high risk (strict obligations before market entry), transparency risk (disclosure duties) and minimal or no risk (no rules). For this agent, assume minimal or transparency risk, with reasons (it answers staff questions and makes no hiring, credit or similar decision). Word it as an assumption "to be confirmed by legal", with a named owner and a date, and note that a new use case such as ranking job applicants would change the tier. If it is transparency risk, say how users are told they deal with a machine. (Lesson 3.9, mistake 15)

**13. (added 2026-11)** Any three of these. First, the role (provider or deployer) is not something the engineer asserts. It depends on the facts, and legal decides. Second, the lesson does not list deployer duties, so "small" is unsupported. Third, the dates are as the EC page showed them on 2026-11-26 and have already moved once, so they must be re-checked. Fourth, the dates differ by rule: the prohibitions have applied since 2 February 2025 and the transparency rules start in August 2026, both earlier than 2028, while 2 December 2027 and 2 August 2028 are for the high-risk rules. So "nothing applies until 2028" misreads the table. Fifth, the AI Act is separate from the GDPR, so the GDPR duties in the rest of the review do not wait for any AI Act date. (Lesson 3.9, mistakes 15, 16 and 18)

**14. (added 2026-11, deepening)** The clock starts when the controller became aware, so at 02:00 on Friday if that is when the team knew. The controller notifies the supervisory authority "without undue delay and, where feasible, not later than 72 hours after having become aware", so the deadline is 02:00 on Monday. If the breach is unlikely to risk individuals' rights and freedoms the notice is not needed, but whether that applies is legal's call. Inside your company the engineer tells the privacy officer, who decides reportability. If a processor found it, the processor tells the controller without undue delay (Art. 33(2)). A late notice "shall be accompanied by reasons for the delay". Whatever is decided, the breach is documented (Art. 33(5)). (Lesson 3.10, mistake 19)

**15. (added 2026-11, deepening)** Within one month of receipt, so by 2026-12-27 on the lesson's counting (legal confirms how the month is counted). It can be extended by two further months for complexity or volume, if you give notice of the extension and the reasons within the first month (Art. 12(3)). Traces and memory are free text: personal data appears inside prompts and answers, so a search by user ID misses them, and a scan of the text is needed. Art. 15(4) says a reply must not adversely affect the rights of others, so a reply that includes a chat quoting a colleague needs a human check before it goes out. (Lesson 3.11, mistake 21)

**16. (added 2026-11, deepening)** Presidio says "there is no guarantee that Presidio will find all sensitive information", so the claim needs a recall number from a labelled synthetic set, per entity type. A hard-coded example proves only itself. Redaction must also be placed at several stages (prompt, embedding, trace export). `encrypt` can be reversed with `decrypt` and the same key. `redact` and `replace` cannot restore the original (the lesson states nothing about `mask` and `hash` reversibility beyond the parameters, so do not claim it), but a hash of an email or ID can be recovered by hashing guesses when the salt is known or shared (the lab's step 17 does exactly this). Whether a salted hash counts as anonymous is a legal question. (Lesson 3.15, mistake 22)

**17. (added 2026-11, deepening)** Three facts: revoking a key does not delete data (it stays stored), disabling the key stops Anthropic decrypting everything the key protects in that workspace (so other people's data is cut off too, within about an hour), and the page does not describe it as an erasure method. Also an unreachable key service gives a 503 `cmek_key_unreachable`. Before attaching a key: attaching is permanent. You cannot detach or swap it (rotate key material inside the same key), so approve it as a one-way change. The first key also turns on Access Transparency for the whole organization, and the organization can no longer call the API directly from a browser. Plan deletion separately. (Lesson 3.16, mistake 23)

**18. (added 2026-11, deepening)** Art. 50 transparency sits under "other operator obligations": up to EUR 15 million or 3% of total worldwide annual turnover, whichever is higher. 3% of EUR 1,000,000,000 is EUR 30,000,000, which is higher than EUR 15 million, so the ceiling is EUR 30,000,000. For SMEs including start-ups, each fine is capped at the amount or percentage "whichever thereof is lower". Caveats: it is a ceiling and not a prediction, it was read on a community copy of the Act and not on EUR-Lex, the omnibus may have amended the text, and the EC page itself gives no fine amounts. (Lesson 3.19)

**19. (added 2026-11, deepening)** `inference_geo` says where the model runs. It is a residency control, not a legal transfer mechanism. The Chapter V routes are an adequacy decision (Art. 45), appropriate safeguards such as standard data protection clauses or binding corporate rules (Art. 46), and the derogations for specific situations such as explicit consent after being warned of the risks (Art. 49). Which route applies is legal's decision. In the review write the route (for example the first-party API), the region facts you can show with their "Checked:" dates, and "transfer basis: OPEN, owner Legal" with a date. (Lesson 3.12)

**20. (added 2026-11, deepening)** Ask for: the bucket name (EFS needs your own storage, and a workspace on Anthropic-managed storage is not on EFS); proof that the workspace is the one running the agent (EFS applies to a whole workspace); the Console Programs page acceptance by an Organization Admin; who reviews flagged Safety Cases (Anthropic Human Review is always off); and the cloud bill line for storage. Not covered: data that platform features store for their own use, such as code execution containers, Files API uploads, Batch API results and Managed Agents sessions. EFS also covers Messages API requests only, and it is in beta, so write the date you checked. "Anthropic holds nothing" is again too absolute: sealed safety data sits in your bucket, and you carry its retention, access and deletion. (Lesson 3.4, mistake 4)
