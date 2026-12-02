# Review — 15.1 Claude on Amazon Bedrock: access, identity, what differs from the direct API

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 9 passed, 0 reported failures before fixes; not run: 3 blocks not run: lesson.md sample 5 (lesson_L576, needs boto3, which is not installed in the venv; py_compile OK) and lesson.md samples 6 and 7 (lesson_L600, lesson_L623; live Bedrock calls, py_compile OK). The debug task's broken bedrock_agent.py fails A, B, C and D as designed, which counts as a PASS, so it is in the passed count and not in failures. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/code-check.md under "## Deepening run (2026-11-27)". Scratch copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.1/.
- Links checked: https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html - matched (no RPM quota; input + max_tokens admission check with HTTP 429; unused reservation returned; cached reads excluded; increases via AWS Support case, not the Service Quotas console; output quota stops generation with a finish reason). https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html - matched (disabled by default; bedrock-runtime only, mantle not captured; stored until the configuration is deleted; bucket and KMS key policy for bedrock.amazonaws.com with aws:SourceAccount and aws:SourceArn; ACLs disabled; 100 KB threshold; record fields; identity.arn query). https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html - matched (eventSource bedrock-mantle.amazonaws.com; CreateInference and CountTokens are data events, not logged by default, extra charges; resource type AWS::BedrockMantle::Project; metadata logged verbatim; Messages route params model, stream, max_tokens; project ARN example; AwsApiCall does not mean management event).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/cheatsheet.md — line 111 (Quotas bullet): The bullet says 'RPM set by AWS Support.' with no caveat. Line 141 of the same cheatsheet, lesson 3.13 and the AWS mantle quotas page (opened today) all say the mantle endpoint does not enforce RPM quotas, and the lesson treats this as a source conflict. A learner who reads only line 111 gets the one-sided Anthropic claim. FIX: Change it to: 'RPM: Anthropic page says AWS enforces it (change via AWS Support); AWS mantle quotas page says mantle enforces no RPM quota. Check Service Quotas.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/cheatsheet.md — line 141 (Mantle quota bullet): The round-2 fix to the lesson (3.13 and mistake 16: on mantle, input tokens plus max_tokens, or the model maximum if unset, are checked against input TPM at admission, and the unused part is returned afterwards) is missing here. The bullet only says '429 over input quota', which suggests max_tokens does not matter on mantle. FIX: Add: 'Admission checks input + max_tokens (or the model max if unset) against input TPM; the unused reservation is returned after the response. No burndown multiplier.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/lesson.md — Section 4, step 8: The sentence 'The default on the mantle endpoint is 2 million input tokens per minute, per the Anthropic page' is followed by an AWS mantle quotas page citation. The AWS page gives no 2M default; it says values vary by model, account and Region. The citation sits where it seems to support the Anthropic figure. FIX: Put a [MANTLE page] citation right after the 2M sentence, and keep the AWS citation only on the 'values vary... Service Quotas' sentence.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/lesson.md — Section 1, third 'When you go through Bedrock' bullet (line 27): 'Calls are logged to AWS's own logging services, CloudWatch and CloudTrail' is stated flatly. Section 3.11 later shows that mantle calls are not captured by invocation logging and reach CloudTrail only after a data-event selector is added. Steps 11 and section 6 carry a refinement note, but this first statement does not point to it. FIX: Add a short pointer: '(on the mantle route this needs setup; see section 3.11)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/lesson.md — Section 3.11, 'S3 destination setup' bullet: The page (opened today) also says the bucket policy is attached automatically when logging is configured with s3:GetBucketPolicy and s3:PutBucketPolicy, and that bodies over 100 KB go to S3 only if an S3 location is given for a CloudWatch destination. The lesson omits both, so a learner may write the bucket policy by hand when it is not needed, or expect large bodies to appear with a CloudWatch-only setup. FIX: Add one sentence on the auto-attached bucket policy. Add that a CloudWatch-only destination needs an S3 location for bodies over 100 KB.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/resources.md. I appended sections 9-16, each headed "(added 2026-11-27, deepening)". They hold about 60 new facts, 6 reference samples (IAM policies, an endpoint policy, a caching call, a boto3 retry config), setup facts, resources and advice. None of the code was run.

I made three small edits to existing text:
- **Fact 22:** I noted a conflict. The AWS quotas page says `bedrock-mantle` enforces no RPM quota, while Anthropic's page says AWS enforces RPM limits.
- **Fact 20:** I noted a conflict. The AWS page lists automatic prompt caching as supported on several Claude models on Bedrock. Anthropic's runtime page says it is not supported.
- **Section 8:** I updated the pages-not-opened list, since two of those pages were opened this run.

Audit bullets:
- VPC endpoints (PrivateLink) and endpoint policies: VERIFIED
- Invocation logging vs CloudTrail, and Section 6 logging detail: VERIFIED (no fixed retention figure on the AWS pages)
- KMS customer-managed keys: PARTLY VERIFIED (on-demand inference has no KMS option; keys apply to log destinations, and the CloudWatch encryption page was not opened)
- Throttling, SDK retries, Service Quotas increases: VERIFIED
- Provisioned Throughput vs on-demand vs cross-region inference: VERIFIED (no current Claude model is on the Provisioned Throughput table; Reserved Tier page not opened)
- IAM policy JSON with model and inference-profile ARNs: PARTLY VERIFIED (runtime and cross-region JSON confirmed; mantle model ARN format not found)
- Cross-account access and workload roles: NOT VERIFIED (workload roles are covered only through Anthropic's assumed-role and PassRole text)
- Streaming on each route: PARTLY VERIFIED (mantle uses SSE, runtime uses event-stream; no runtime code sample)
- Bedrock Guardrails beyond one mention: PARTLY VERIFIED (no Converse/InvokeModel parameter names, no streaming behaviour)
- Prompt caching specifics: VERIFIED
- Error mapping and request-id: PARTLY VERIFIED (AWS error table and boto3 `RequestId` confirmed; mantle `request-id` header not shown)
- SigV4 (3.5, skipped in the lesson): VERIFIED
- Exact error texts (Section 8): PARTLY VERIFIED (the AccessDenied message text is missing)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/.

Added to lesson.md:
- Sections 3.5.1 and 3.10–3.18, each marked "(added 2026-11, deepening)": SigV4 mechanics, PrivateLink, logging vs CloudTrail, KMS and retention, quotas/retries/capacity, IAM ARNs, streaming, Guardrails, caching, error mapping.
- Samples 4–7 (IAM policy JSON, boto3 retries/keep-alive, Converse caching, ClientError handling).
- A production checklist, extra limits text, mistakes 14–20, three more explain-back prompts, and new sources.
- Edits where old text would have contradicted the additions: RPM, logging, automatic caching, and the not-verified lists.

Cheatsheet: new deepening block and links.

code-check.md had no real defects, so I made no code fixes. I did not read CODE_CHECK.md; the tools had no Grep.

Still unverified, as stated in the lesson: mantle model-ARN format, cross-account access, Guardrails parameter names, `request-id` header, error message texts. No deepening code was run.
- Practice Builder: Extended the 15.1 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/, all marked "(added 2026-11, deepening)":
- lab.md: offline steps 12-16 (quota arithmetic, log coverage, error triage, IAM policy gaps, change list), with expected output.
- exercise.md: Part B (`bedrock_ops.py`, R7-R12) with a `check_ops.py` script.
- solution.md: Part 1B, plus debug Fault 4.
- debug.md: fourth fault (retry decided from error text) and check D.
- rubric.md: M11-M13, Q11-Q14, gaps.
- quiz.md: Q11-16.
- interview.md: Q6-9.

Not done:
- I did not edit lesson.md or resources.md. They were already deepened.
- Grep was disabled, so I did not find the audit's "#### 15.1" bullets. I worked from what lesson.md and resources.md already cover.
- code-check.md showed no real defects.
- Nothing was run. I checked the expected outputs by hand.

## History

## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 10 (Blockers: 0)
- Audit gaps still open: 2
- Offline code run: 12 run, 9 passed, 0 reported failures before fixes; not run: 3 blocks not run: lesson.md sample 5 (lesson_L576, needs boto3, which is not installed in the venv; py_compile OK) and lesson.md samples 6 and 7 (lesson_L600, lesson_L623; live Bedrock calls, py_compile OK). The debug task's broken bedrock_agent.py fails A, B, C and D as designed, which counts as a PASS, so it is in the passed count and not in failures. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/code-check.md under "## Deepening run (2026-11-27)". Scratch copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.1/.
- Links checked: https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html — MATCHED. Separate input and output tokens-per-minute quotas per model and Region; no RPM quota; input tokens plus max_tokens (or the model maximum) checked against input TPM at admission, HTTP 429, unused part replenished; cached reads do not count; increases through an AWS Support case, not the Service Quotas console; 'doesn't grant additional account-level access'; internal rate limiting not exposed. https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html — MATCHED. Disabled by default; stored until the configuration is deleted; same account and Region; only bedrock-runtime calls, mantle 'not currently captured'; record fields; 100 KB; kms:GenerateDataKey key policy; the identity.arn Logs Insights query. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html — MATCHED. eventSource bedrock-mantle.amazonaws.com; CreateInference on POST /anthropic/v1/messages is a data event (not logged by default, extra charges) with model, stream and max_tokens; CountTokens; AWS::BedrockMantle::Project selector; metadata logged verbatim; example event shows AwsApiCall, eventCategory Data, managementEvent false and project ARN proj_abc123. Also tried https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazonbedrockmantle.html: it returned only the title, as the lesson says, so the mantle ARN format is still unverified.

### Open items

1. [Should fix] lesson.md — Section 3.5 and 3.5.1 (SigV4): The audit bullet '3.5 SigV4 explicitly skipped' is only partly closed. 3.5.1 adds the signing scope, the cURL flags and the AWS error names, but the signing mechanism itself is still skipped, and the reason given is only that the AWS Signature Version 4 page 'was not opened'. That page is an official AWS page that can be opened, so this is not honestly unverifiable. The task asks for the mechanism. FIX: Open the AWS IAM 'Signature Version 4' reference, add it to resources.md, and add a short sub-section with the four steps: canonical request, string to sign, derived signing key (date, Region, service, aws4_request), and the Authorization header with the credential scope plus X-Amz-Date and X-Amz-Security-Token. Tie X-Amz-Date to the RequestExpired clock-skew failure that is already in 3.5.1.
2. [Should fix] lesson.md — Section 1 'In real systems', third bullet ('Calls are logged to AWS's own logging services, CloudWatch and CloudTrail'); also the section 4 diagram arrow 'E->>L: log entries': The original statement is still unqualified, and it now contradicts the added section 3.11. On the mantle route, which this lesson uses, invocation logging captures nothing, and CloudTrail records inference only after a data-event selector has been added. The opening section does not point to 3.11, so a learner reading from the top takes away the wrong idea. FIX: Add a one-line refinement after the bullet, of the kind already added in section 4 step 11 and section 6: 'On bedrock-mantle, inference reaches CloudTrail only with a data-event selector for AWS::BedrockMantle::Project, and model invocation logging does not capture it (section 3.11).' Add a note to the diagram, or change the label to 'log entries (if enabled, see 3.11)'.
3. [Should fix] cheatsheet.md — 'How it works' step 8; 'Numbers and limits' line 'RPM set by AWS Support'; 'Quotas and retries' runtime line: The cheat sheet repeats the old headline facts that the deepening contradicts or refines. Step 8 says 'Logs go to CloudWatch and CloudTrail' with no mantle caveat. 'RPM set by AWS Support' states one side of a source conflict as fact, although the AWS quotas-mantle page I opened says the mantle endpoint 'does not enforce requests-per-minute (RPM) quotas'. The runtime start-deduction line leaves out cache-write tokens, while the lesson and the lab include them. FIX: Step 8: add '(mantle: CloudTrail data-event selector needed; no invocation logging)'. Change the RPM line to 'RPM: sources conflict (Anthropic: AWS enforces; AWS quotas-mantle page: none) — check Service Quotas'. Make the runtime start line 'input + cache write + max_tokens (per AWS worked example)'.
4. [Should fix] exercise.md — Part B, R7 to R9: R7 (quota_charge), R8 (count_invocations) and R9 (triage_error) restate the lab's Step 12 to 14 functions almost exactly. The lab prints triage() in full, with the same RETRY, WAIT and FIX sets. Part B can therefore be passed by copying, despite the line 'Do not copy the lab's step 12 to 14 scripts'. The check asks for an exercise that differs from the lab. FIX: Change R7 to R9 so they go beyond the lab. Examples: make quota_charge also return how many requests fit in a given per-minute quota and switch to the mantle admission rule (input + max_tokens against input TPM, no burndown) when given an endpoint argument; make count_invocations group by identity ARN or by data versus management event using eventCategory/managementEvent; make triage_error return a backoff delay and log RequestId. Update check_ops.py and solution Part 1B to match.
5. [Should fix] lesson.md — Section 3.16 Bedrock Guardrails, 'Not verified' bullet; resources.md section 10: Guardrails is now covered well beyond one mention, but there is no example of attaching a guardrail to a Converse or InvokeModel call. The exact parameter names are marked 'not verified' only because the AWS guardrails-use pages were not opened, not because they cannot be found. The task asks for exact names and a small example. FIX: Open the AWS Guardrails usage page for Converse and InvokeModel, record the parameter names in resources.md, and add a small labelled learning-prototype sample (not run) to 3.16. If the page cannot be fetched, say that in resources.md section 10 with the date.
6. [Minor] lesson.md — Section 3.11, definitions paragraph ('Management events are control-plane operations ... Data events are high-volume operations on resources'): The definitions are not in resources.md, and the first one conflicts with the next bullet: runtime inference (InvokeModel, Converse) is a data-plane call, yet it is logged as a management event. A learner given 'management = control plane' will be confused by this. FIX: Define the terms by how CloudTrail treats them, which is what the AWS mantle CloudTrail page says: management events are 'logged by default to your CloudTrail Event history at no additional cost'; data events are 'not logged by default and incur additional CloudTrail charges'. Add that on bedrock-runtime, inference is logged as a management event even though it is not a control-plane call.
7. [Minor] lab.md — 'Finish', item 3: The item says 'Answer the three "Explain it back" questions in lesson.md section 9', but section 9 now has six questions (4 to 6 were added in the deepening). FIX: Change it to 'the six questions', or 'questions 1 to 3, and 4 to 6 if you did Steps 12 to 16'.
8. [Minor] lesson.md — Section 3.10 Private networking: There is no cost warning for interface VPC endpoints, although resources.md section 12 notes that interface endpoints cost extra. Section 3.11 does warn about the cost of CloudTrail data events, so the cost warnings are uneven. FIX: Add one line: 'Interface endpoints are billed by AWS (no figure was verified for this lesson); check AWS PrivateLink pricing before you create one per service name.'
9. [Minor] lesson.md — Section 3.15 Streaming on each route: Streaming is explained as a mechanism, but there is no code sample for either route (for example client.messages.stream(...) on the mantle route). The audit asks for a small example. FIX: Add a short learning-prototype sample (not run) of mantle streaming with AnthropicBedrockMantle, taken from the SDK page's streaming example with only the client and the model changed, and cite the SDK page.
10. [Minor] lesson.md — Section 3.14 'Cross-account access': The cross-account part is honestly marked as not documented on any Bedrock page. However, 'workload roles' and cross-account AssumeRole are documented in the official IAM docs, so the learner gets no mechanism at all. FIX: Optionally open the AWS IAM cross-account role tutorial, add it to resources.md, and give the generic pattern (a trust policy in the Bedrock account naming the workload account's role, then sts:AssumeRole), labelled as not Bedrock-specific.

### Audit gaps still open

1. Audit 'Shallow: 3.5 SigV4 explicitly skipped' — only partly closed. 3.5.1 gives the scope, headers and error names, but the signing mechanism (canonical request, string to sign, signing key, Authorization header) is still skipped. The reason given is 'page not opened', which does not make it unverifiable. Should fix.
2. Audit 'Bedrock Guardrails beyond one mention' — the concept is covered in depth, but there are no exact parameter names and no example for attaching a guardrail in Converse or InvokeModel. These are marked 'not opened' rather than unverifiable. Should fix.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/resources.md. I appended sections 9-16, each headed "(added 2026-11-27, deepening)". They hold about 60 new facts, 6 reference samples (IAM policies, an endpoint policy, a caching call, a boto3 retry config), setup facts, resources and advice. None of the code was run.

I made three small edits to existing text:
- **Fact 22:** I noted a conflict. The AWS quotas page says `bedrock-mantle` enforces no RPM quota, while Anthropic's page says AWS enforces RPM limits.
- **Fact 20:** I noted a conflict. The AWS page lists automatic prompt caching as supported on several Claude models on Bedrock. Anthropic's runtime page says it is not supported.
- **Section 8:** I updated the pages-not-opened list, since two of those pages were opened this run.

Audit bullets:
- VPC endpoints (PrivateLink) and endpoint policies: VERIFIED
- Invocation logging vs CloudTrail, and Section 6 logging detail: VERIFIED (no fixed retention figure on the AWS pages)
- KMS customer-managed keys: PARTLY VERIFIED (on-demand inference has no KMS option; keys apply to log destinations, and the CloudWatch encryption page was not opened)
- Throttling, SDK retries, Service Quotas increases: VERIFIED
- Provisioned Throughput vs on-demand vs cross-region inference: VERIFIED (no current Claude model is on the Provisioned Throughput table; Reserved Tier page not opened)
- IAM policy JSON with model and inference-profile ARNs: PARTLY VERIFIED (runtime and cross-region JSON confirmed; mantle model ARN format not found)
- Cross-account access and workload roles: NOT VERIFIED (workload roles are covered only through Anthropic's assumed-role and PassRole text)
- Streaming on each route: PARTLY VERIFIED (mantle uses SSE, runtime uses event-stream; no runtime code sample)
- Bedrock Guardrails beyond one mention: PARTLY VERIFIED (no Converse/InvokeModel parameter names, no streaming behaviour)
- Prompt caching specifics: VERIFIED
- Error mapping and request-id: PARTLY VERIFIED (AWS error table and boto3 `RequestId` confirmed; mantle `request-id` header not shown)
- SigV4 (3.5, skipped in the lesson): VERIFIED
- Exact error texts (Section 8): PARTLY VERIFIED (the AccessDenied message text is missing)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/.

Added to lesson.md:
- Sections 3.5.1 and 3.10–3.18, each marked "(added 2026-11, deepening)": SigV4 mechanics, PrivateLink, logging vs CloudTrail, KMS and retention, quotas/retries/capacity, IAM ARNs, streaming, Guardrails, caching, error mapping.
- Samples 4–7 (IAM policy JSON, boto3 retries/keep-alive, Converse caching, ClientError handling).
- A production checklist, extra limits text, mistakes 14–20, three more explain-back prompts, and new sources.
- Edits where old text would have contradicted the additions: RPM, logging, automatic caching, and the not-verified lists.

Cheatsheet: new deepening block and links.

code-check.md had no real defects, so I made no code fixes. I did not read CODE_CHECK.md; the tools had no Grep.

Still unverified, as stated in the lesson: mantle model-ARN format, cross-account access, Guardrails parameter names, `request-id` header, error message texts. No deepening code was run.
- Practice Builder: Extended the 15.1 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/, all marked "(added 2026-11, deepening)":
- lab.md: offline steps 12-16 (quota arithmetic, log coverage, error triage, IAM policy gaps, change list), with expected output.
- exercise.md: Part B (`bedrock_ops.py`, R7-R12) with a `check_ops.py` script.
- solution.md: Part 1B, plus debug Fault 4.
- debug.md: fourth fault (retry decided from error text) and check D.
- rubric.md: M11-M13, Q11-Q14, gaps.
- quiz.md: Q11-16.
- interview.md: Q6-9.

Not done:
- I did not edit lesson.md or resources.md. They were already deepened.
- Grep was disabled, so I did not find the audit's "#### 15.1" bullets. I worked from what lesson.md and resources.md already cover.
- code-check.md showed no real defects.
- Nothing was run. I checked the expected outputs by hand.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock (matched: auth paths, model access table, unsupported features, 27 regions, 10 percent regional premium, quotas, 30-day logs, region and credential lookup all confirmed); https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html (matched: two endpoints, same engine, identical pricing, runtime recommended for new apps, IAM actions, Guardrails and cross-region inference on runtime only, authentication does not grant access); https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy (matched: on-demand 400 text and prefixes, 2026-10-21 warning for 4.6-or-lower models, ValueError on no region, automatic prompt caching unsupported, 10 percent premium, AWS CLI 2.13.23). I also opened https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (matched: client classes, Python 3.10, 2.0.0 first uses 2026-10-21) and https://pypi.org/project/anthropic/ (matched: 2.14.0, 24 Nov 2026, bedrock extra).

## Open items

1. [Should fix] lab.md — Step 7 and Step 8 (also lesson.md Sample 2): The 2.2 lab script is a top-level script with the client built at module level and no run_agent function. Only the 2.2 exercise (triage_agent.py) exposes run_agent(task, client). Step 7 tells a learner who copied the lab script to move the client and 'pass the client into run_agent', but gives no example of how to wrap the loop. Step 8's offline_check.py then fails for that learner. The stated outcome is 'run your 2.2 agent', and the lab lets the learner choose either file. FIX: Add a short worked example of wrapping the 2.2 lab loop in run_agent(task, client). Or say plainly that Steps 7 and 8 assume triage_agent.py or the fallback file, and point lab-script users to the fallback file.
2. [Should fix] lesson.md — Section 7, 'Alternative 1: the bedrock-runtime route', first sentence: 'This is the older route.': None of the sources says runtime is older. 'Legacy' appears only in the Anthropic URL slug. The AWS endpoints page says to use bedrock-runtime 'for most new applications' and marks it (recommended). Calling it 'older' contradicts the lesson's own section 3.2, which presents AWS's recommendation. FIX: Replace with a sourced statement: this is the endpoint for InvokeModel and Converse, documented by Anthropic at a URL containing 'legacy', and AWS recommends it for most new applications. Drop 'older'.
3. [Should fix] lesson.md — Section 3.4 table row (a), and the sentence 'Paths (a) and (b) use the roles and temporary credentials you learned in 13.6': `iam:PassRole` and 'identity-federated' are used without definition. The 13.6 lesson covers service roles, assume-role, trust policy and ARN, but a grep finds no PassRole. The claim that 13.6 taught path (a) is therefore only partly true. The lesson text and the lab also never show path (a) being used. FIX: Add one plain-English line: iam:PassRole is the permission that lets a developer hand a named role to a service. Say that 13.6 did not cover it. Say that path (a) is described by the docs but not exercised in this lab.
4. [Minor] lesson.md — Section 1, first bullet: 'Data handling is governed by Amazon Bedrock, not by your Anthropic account terms.': The MANTLE page says only 'Amazon Bedrock governs data handling for Claude in Amazon Bedrock'. The clause 'not by your Anthropic account terms' goes beyond the page. FIX: Cut the clause to match the source, or label it as the team's inference.
5. [Minor] resources.md — Key fact 9 (and lesson.md section 3.7): Fact 9 gives the MANTLE page as the source for 'The direct API uses claude-sonnet-5-5 with no prefix.' That page lists only the prefixed IDs and does not say what the direct API ID is. The direct-API ID comes from the 2.2 lesson. The SDK page's own examples use claude-opus-5-5. FIX: Split the claim. Attribute the prefix rule to the MANTLE page. Attribute the direct ID claude-sonnet-5-5 to the 2.2 lab, or drop the attribution.
6. [Minor] lesson.md — Section 7, runtime route SSE sentence; section 3.2 table: 'SSE' is used without definition. The table terms 'Responses' and 'Chat Completions' APIs are also never explained, although the lesson never uses them. FIX: Define SSE in one clause (server-sent events, the streaming format from 2.5). Add a note that the Responses and Chat Completions APIs are listed for completeness only.
7. [Minor] lab.md — Step 0 cost note: 'about 15 to 25 short requests': The figure is the team's estimate, not from a source. The steps as written come to roughly 10 to 15 calls, plus the optional ones. The cost-warning rule says not to state unsourced results. FIX: Say 'roughly a dozen short requests (our estimate)'. Or give the number per step.
8. [Minor] lab.md — Step 6 'You should see: an authentication failure': The docs support only the priority order (the bearer token variable beats the credential chain). They do not say what a bad token returns, and the lab states the failure as expected. Step 5 handles the same uncertainty honestly. FIX: Reword as 'you should see a failure, probably an authentication or permission error; the exact text is not verified, so paste it into your notes'.
9. [Minor] lesson.md — Section 7, 'A version trap', and section 5 Setup: The lab installs the latest SDK. The runtime page's install command pins anthropic[bedrock]<2 for 4.6-or-lower models. Whether a <2 SDK still has AnthropicBedrockMantle is unverified. The lesson does not warn that following the runtime pin could remove the mantle client the lab needs. FIX: Add one line saying that the <2 pin is for runtime-route 4.6-or-lower models only. Say that whether it provides AnthropicBedrockMantle was not checked, and suggest a separate virtual environment.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/resources.md. It has all 8 sections and 28 key facts.

Could not verify:
- No code sample was run, and no AWS account was used.
- Bedrock model prices (the AWS pricing page was not opened).
- Whether Sonnet 5.5 is callable from a new account (the page says "See Access").
- Exact error text for model access not enabled, wrong region, or missing IAM permission.
- The AWS IAM-policy, API-keys and data-protection pages were not opened.
- Inference profile IDs for the 5.x models on the runtime route.
- Whether the 2.2 loop needs any change beyond client and model ID.

I did not find a no-account fallback route; the brief says so.

- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/lesson.md

Missing from the brief (lesson says so, nothing filled from memory):
- A full IAM policy JSON and the model ARN format for mantle; described in words only.
- Exact error text for access, Region, token and permission failures.
- How SigV4 works; Bedrock prices.

Unsure:
- AWS and Anthropic pages conflict on server-side tools and inference profiles on mantle (facts 19/21 vs 27); flagged in section 7, not resolved.
- Whether the "4.6 or lower" API-version warning applies to Haiku 4.5 on mantle.
- Sample 2 uses `anthropic.claude-sonnet-5` (Open), not Sonnet 5.5 ("See Access").
- 13.6 lesson.md does not exist yet; I relied on its resources.md.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.1-claude-on-bedrock/. Nothing was run.

- **Lab:** needs an AWS account and costs a little. It has a fallback agent file and an offline step for learners without an account.
- **Exercise and debug:** offline, with synthetic data and check scripts.
- **Not available from the inputs:** a full IAM policy and the model ARN format. The lab's least-privilege step (Step 10) defers to the AWS docs, and the exercise's `is_allowed` is a labelled simplified model, not real IAM.
- **Wording not from the sources:** some action texts in solution.md (for example for `files_api`) are my wording, not facts from the sources. solution.md says so.
