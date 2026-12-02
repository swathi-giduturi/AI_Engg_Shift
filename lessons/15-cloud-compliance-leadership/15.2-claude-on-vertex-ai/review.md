# Review — 15.2 Claude on Google Cloud Vertex AI

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 7 (Blockers: 0)
- New problems from the fixes: 1. [Minor] The lab and lesson now disagree. In lab.md, step 19's 'Why this step exists' says the lesson's count-tokens, Data Access audit log, inference metadata logging and caching snippets say 'you will run and verify it in the lab'. But lesson.md labels those same snippets 'not exercised in the lab': section 3.15 at line 349, Part 5 count tokens at line 697, Part 8 at line 758 and Part 7 at line 773. Part 8 is the clearest case: lab 19c sends exactly that per-model body. Section 3.15 (lab 19b) and Part 5 (lab 19a) are also exercised in a near form. A learner reading the lesson is never pointed to step 19. Fix: for Part 8, section 3.15 and Part 5, change the line to 'Not run by the content team — you will run and verify it in lab step 19 (19c / 19b / 19a)'. Keep 'not exercised' only for Part 7's top-level/1h/thinking body, which 19d does not send, or point Part 7 to 19d for the usage fields. Also reword the step 19 intro so it matches the lesson.

2. [Minor] In resources.md section 5, the fix for item 3 asked for the audit pages to be marked Essential. The new 'Enable Data Access audit logs' row (configure-data-access) is marked Optional, even though lab 19b depends on it. Fix: change that row's Level to Essential.

Checked against the live pages:
- audit-logging (https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging): matched. Six RawPredict methods, including directRawPredict and streamDirectRawPredict, and off by default.
- configure-data-access (https://docs.cloud.google.com/logging/docs/audit/configure-data-access): matched. Console steps, roles/logging.privateLogViewer with roles/editor not enough, setIamPolicy replaces the whole policy, and possible charges.
- inference-metadata-logging (https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/inference-metadata-logging): matched. Per-model v1beta1 body with updateMask, the replace-without-mask behaviour, the inference_request log name, 12 seconds to 5 minutes for entries, the irreversible _Default bucket upgrade, and countTokens not logged.

No new Blocker found.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md: Section 5: Part 8 (inference metadata logging, line ~750) still comes before Part 7 (caching and thinking, line ~762), so the parts are out of order. FIX: Swap Parts 7 and 8, or renumber them to match their position, and update the cross-references in sections 3.11 and 3.15.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md: Section 5 Part 6 (request-response logging, BigQuery storage) and Part 8 (inference metadata logging, Cloud Logging charges, console path permanently upgrades the _Default bucket) still have no cost note next to the commands. Lab 19c now has one, but the lesson does not. FIX: Add a one-line cost note above each block. For Part 8, add that the console path upgrades the _Default bucket and this cannot be undone.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md: Section 5 Part 1, line 528, still imports AnthropicBedrockMantle and AnthropicVertex at module top level. Lab step 4 and the exercise import inside each branch. FIX: Move each import into its own branch, as lab step 4 does.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/solution.md: Part 3, Fault 2, 'Output after the fix' block shows 'model: claude-sonnet-5-5'. With Fault 1 still unfixed, the line would read 'anthropic.claude-sonnet-5-5', and the Fault 3 web-search line would also still print. FIX: Show the real interim output, or remove the block and rely on 'Expected output after all three fixes'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/debug.md: Part 1 names the exact lesson sections (3.6, 3.7, 3.8). Symptom 3 adds that a teammate was told to give up on web search. Together these nearly give away the diagnosis. FIX: Point to 'lesson sections 3 and 8' without sub-numbers, and cut Symptom 3 down to the observation alone.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md: Section 6 three-route table: the Bedrock 'Who sets quotas' cell does not say who sets quotas, and the Bedrock 'Billing' cell has no page source. The note under the table still calls the direct route's features 'inferred'. Same issue in solution.md Part 2. FIX: Rewrite the quota cell as 'AWS enforces limits; default 2M input TPM (bedrock page)' and cite the bedrock page for billing. Record the API overview's list of direct-route APIs as a fact, and replace 'inferred' with a sourced statement for those features.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/quiz.md: A16 tells the learner to 'use a regional endpoint' for batch. Fact 48 says only that the global endpoint is not supported. FIX: Change it to 'use a non-global endpoint (the global endpoint is not supported for partner-model batch), with the job and its BigQuery table in the same region'.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 10 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 12 passed, 0 reported failures before fixes; not run: Found 15 Python blocks under deepening headings. 11 ran directly, 1 assembled fixed copy ran (from 2 solution fragments), 2 LIVE blocks were compile-only (lesson.md Part 3; lab.md Step 18, which is paid), and 2 solution fragments (Fault 4 and Fault 5) were compile-only and folded into the assembled run. No block was named as a failure in code-check.md (its Failures section says None). Nothing needed a package install. Real Vertex behaviour, the SDK error status_code and forced tool_choice were not verified. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging: matched (Data Access audit logs are off by default and the page gives no enable steps; DATA_READ lists six RawPredict methods, including directRawPredict and streamDirectRawPredict, which the lesson states but resources.md fact 51 omits). https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas: matched (the 'Input tokens' and 'Uncached input tokens' definitions; the '[uncached and cache write]' label; Sonnet 5.5 global 2,500/25M/2.5M, US multi-region 1,250/12.5M/1.25M, Haiku 4.5 global 2,500/2.5M/250k; the lineage-quota sentence for models launched after May 26, 2026; the 'might be inaccurate' warning). https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/inference-metadata-logging: matched (v1beta1 setPublisherModelConfig with inferenceEventLoggingConfig ENABLED and updateMask; updateMask required per model and optional project-wide; the inference_request log name; 30-day default retention; countTokens, predict and batch not logged; Claude rawPredict and streamRawPredict supported). The fetch did not show 'cancelled requests' in the not-logged list.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 3.10 (GKE grant command), section 3.15 (auditConfigs YAML), section 5 Parts 3, 5, 6, 7 and 8: Each of these snippets ends with 'Not run by the content team — you will run and verify it in the lab.' The lab has no step for any of them. lab.md has no GKE principal grant, no auditConfigs or Data Access step, no Terraform, no count-tokens curl, no setPublisherModelConfig call for request-response or inference metadata logging, and no caching or thinking body. Lab steps 12 to 17 are offline simulations and step 18 tests only status_code and forced tool_choice. A learner working alone is promised verification that does not exist. FIX: Add an optional paid lab step (step 19 or later) with a cost warning. It should cover: (a) count tokens with the global host form, (b) enable Data Access logs for aiplatform.googleapis.com and find a rawPredict entry in Logs Explorer, (c) fetchPublisherModelConfig before and after enabling inference metadata logging with updateMask, (d) one caching request that prints cache_creation_input_tokens and cache_read_input_tokens. For snippets the lab will not cover (the GKE grant, Terraform), change the line to 'Not run by the content team; not exercised in the lab — test in your own project before relying on it.'
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md — Fact 51 (Cloud Audit Logs), compared with lesson.md section 3.15, first paragraph: The lesson says the DATA_READ category 'also' includes endpoints.directRawPredict and endpoints.streamDirectRawPredict. Fact 51 lists only endpoints.rawPredict, endpoints.streamRawPredict, publishers.models.rawPredict and publishers.models.streamRawPredict, so the lesson claim has no recorded source in resources.md. The audit-logging page, opened in this review, does list all six methods, so the claim is true but the fact record was never updated. FIX: Add endpoints.directRawPredict and endpoints.streamDirectRawPredict to fact 51, with the re-read date. Keep the lesson text as it is.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md — Section 5 Resources table: The deepening and fix passes added about 20 sources that the lesson cites but the resources table does not list: GKE Workload Identity concepts, configure-data-access, inference-metadata-logging, Google and Anthropic prompt caching, thinking, Anthropic token counting, error-code-429, retry-strategy, netsec-overview, vpc-service-controls, cmek, data-governance, the SDK source and the Terraform provider docs. CLAUDE.md section 3 asks for link, coverage, prerequisites, time and Essential or Optional for each resource. FIX: Add one row per added source with Covers, Prerequisites, Time and Essential/Optional. Mark the identity, quota, 429 and audit pages Essential and the rest Optional.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 5, part order: Part 8 (inference metadata logging) comes before Part 7 (caching and thinking bodies). Section 3.15 sends the learner to 'section 5, Part 8' and section 3.11 implies Part 7, so a learner reading in order meets the parts out of sequence. FIX: Swap the two parts so Part 7 comes before Part 8, or renumber them to match their position, and update the cross-references in section 3.15.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 5 Part 6 (request-response logging) and Part 8 (inference metadata logging): Neither part warns about cost at the point of use. Request-response logging writes to BigQuery (storage cost), and inference metadata logging adds Cloud Logging ingestion and storage charges and irreversibly upgrades the _Default bucket. The cost is mentioned in section 3.15 and resources.md setup facts, but not next to the commands. FIX: Add a one-line cost note above each of the two curl or body blocks. For Part 8, also note that the console path permanently upgrades the _Default bucket.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 5 Part 1, line 'from anthropic import AnthropicBedrockMantle, AnthropicVertex': This is open item 1 from the earlier review, now mostly addressed: the setup now tells the learner to install anthropic[bedrock]. The prototype still imports both cloud classes at module top level, while lab step 4 and the exercise import inside each branch. This is inconsistent with the lab. FIX: Move each import into its own branch, as lab step 4 does.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/solution.md — Part 3, Fault 2, 'Output after the fix' block: This is still open from the earlier review. The block shows 'model: claude-sonnet-5-5', but with Fault 1 unfixed the model line would still be 'anthropic.claude-sonnet-5-5', and the web-search problem from Fault 3 would still be printed. FIX: Show the real interim output, or remove the block and rely on 'Expected output after all three fixes'.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/debug.md — Part 1, Symptom 3 and the 'Compare each observation with the lesson (section 3.6, 3.7, 3.8 ...)' line: This is still open from the earlier review. The task names the exact lesson sections, and Symptom 3 adds that 'a teammate who wants web search on Vertex has been told to give up'. Together these come close to giving away the diagnosis. FIX: Point to 'lesson sections 3 and 8' without sub-numbers, and cut Symptom 3 down to the observation alone.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 6, three-route table: Bedrock 'Who sets quotas' and 'Billing' cells; note under the table; solution.md Part 2: This is still open from the earlier review. The Bedrock quota cell gives only a default TPM and does not say who sets quotas. The Bedrock billing cell is 'AWS (15.1)' with no page source. The note under the table still calls the direct route's features 'inferred', although the API overview page in fact 25 lists the direct-route APIs. FIX: Rewrite the Bedrock cell as 'AWS enforces limits; default 2M input TPM (bedrock page)'. Cite the bedrock page for billing. Record the API overview's list of direct-route APIs as a fact and change 'inferred' to a sourced statement for those features.
10. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/quiz.md — A16: A16 tells the learner to 'use a regional endpoint' for batch. The batch fact (resources.md fact 48) says only that the global endpoint is not supported. It does not say that multi-region endpoints are excluded, so 'regional' goes further than the source. FIX: Change it to 'use a non-global endpoint (the page says the global endpoint is not supported for partner-model batch), with the job and its BigQuery table in the same region'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md. It now has key facts 31-54 in subsections 1b-1e, setup facts, reference code D-F, versions, 7 resources, team advice 7b and a longer "Could not verify" list. Three existing items were corrected: the env-var gap, the quotas-page note and the batch clarification on fact 16. Each audit bullet is rated below.

Missing subtopics:
- Service accounts, production identity: PARTLY VERIFIED. The ADC order, attached service account, impersonation and Workload Identity Federation file are verified. Cloud Run/GKE for `AnthropicVertex` is inferred only, and GKE federation setup is not covered.
- Environment variables the client reads: VERIFIED, from the SDK source (`CLOUD_ML_REGION`, `ANTHROPIC_VERTEX_PROJECT_ID`, `ANTHROPIC_VERTEX_BASE_URL`).
- VPC Service Controls and Private Service Connect: PARTLY VERIFIED. The network table and the PSC codelab are verified. Claude calls inside a perimeter are not confirmed.
- CMEK and data governance: PARTLY VERIFIED. Google's pages do not mention Claude, so Claude retention and Claude CMEK on Vertex are unconfirmed.
- Cloud Audit Logs: VERIFIED. This covers the `aiplatform.googleapis.com` service, the rawPredict methods and Data Access logs being off by default. Whether prompt text appears in entries is not stated.
- Quota mechanics, 429, retries, increases: PARTLY VERIFIED. The quota names, values and increase path are verified, and so are the 429 text and Google's retry advice. The quotas page has no 429 text, and `RESOURCE_EXHAUSTED` appears only in forums.
- Token counting and batch prediction: VERIFIED. Sample D (token counting curl) is reconstructed, not copied.
- Prompt caching and thinking: VERIFIED. Anthropic's "organization only" cache wording conflicts with Google's "project" wording, and I did not reconcile them.
- Anthropic-managed contents: VERIFIED, page read in full.
- Terraform: PARTLY VERIFIED. `google_project_service` and `google_project_iam_member` are verified from provider source. Terraform for Marketplace enablement was not found.

Shallow sections:
- Identity covering only "no API key": VERIFIED.
- Logging destination, enabling, retention: PARTLY VERIFIED. Retention is not stated on any page.
- "Not verified" list: PARTLY VERIFIED. Env vars and the quotas page are now resolved. Forced `tool_choice` is still unconfirmed on Vertex, and pricing was not opened.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/. I could not run any code.

**Added (headings marked "added 2026-11, deepening"):**
- Concept sections 3.10–3.16: identity and ADC, caching and thinking, token counting and batch, quotas and 429, networking/org policy/CMEK/retention, audit logs and request-response logging, the Anthropic-managed offering.
- Internals: base URL by region, and a token-resolution flowchart.
- Examples: Parts 3–7 (env-var client, gcloud and Terraform setup, retry, count tokens and a batch record, logging setup, caching and thinking request body).
- Also: a production checklist, extra comparison rows, trade-offs, mistakes 14–27, prompts 4–7, and sources.

**Corrected:** the "env vars not named" statements, the Anthropic-managed row ("read only part"), and the not-verified list. The Message Batches wording now notes Google's separate batch job.

**Code-check:** no real defects in my files.

**Unverified (stated in the lesson):**
- VPC-SC with `rawPredict`.
- CMEK for Claude online prediction.
- Claude retention on Vertex.
- GKE Workload Identity Federation.
- Forced `tool_choice` on Vertex.
- Terraform for Marketplace enablement.
- Pricing.
- The count-tokens request body.
- The cache-isolation wording conflict.

**Also unsourced:** whether the SDK error object has `status_code` (Part 4, flagged as an assumption).
- Practice Builder: 15.2 practice set extended; nothing was run. Edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/.

- **lab.md:** steps 12-18. Steps 12-17 are offline stdlib scripts with exact expected output. Step 18 is optional and paid.
- **exercise.md:** Part D, `ops_kit.py` plus `check_ops.py`.
- **debug.md:** faults 4 and 5 in a new `ops_check.py`.
- **solution.md:** solutions for Part D and faults 4-5.
- **rubric.md:** items M12-M18 and Q11-Q14, plus new gap bullets.
- **quiz.md:** Q11-Q16.
- **interview.md:** Q6-Q9.

I made no change to lesson.md or resources.md. They were already deepened.

Gaps:
- `Grep` was disabled, so I read DEPTH_AUDIT.md in full but not the CODE_CHECK.md rows. code-check.md reported no failures.
- Lab steps 12-17 were referenced in lab.md but missing, so I added them.
- Unverified in the new text: the SDK error's `status_code` attribute and forced `tool_choice`. Lab step 18 tests both.



- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed (matched: endpoint types, 10% premium, model IDs, :rawPredict, anthropic_version, feature lists, 30 MB, logging, migration sentence); https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude (matched: FedRAMP High, metadata logging, pay-as-you-go/provisioned, Model Garden buttons, no enabled-model listing, Marketplace entitlements, no mention of 'Vertex AI'); https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview (matched: comparison table, client names, Anthropic organization None, rate limits owner, model ID statement). Also opened and matched: Bedrock page, Google use-partner-models page (facts 29 and 30), rate-limits, API overview, PyPI (2.14.0, extras).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lab.md — Step 0 item 2 (installs only anthropic[vertex]) and Step 4 code (top-level `from anthropic import AnthropicBedrockMantle, AnthropicVertex`); same import in lesson.md section 5 Part 1: The lab installs only the vertex extra but imports AnthropicBedrockMantle at the top of the file. No source in resources.md says that import works without the bedrock extra (the PyPI page does not mention either class). The learner may hit an ImportError before the Vertex route runs. The exercise avoids this by importing inside the function, so the lab and exercise are inconsistent. FIX: In Step 4, import AnthropicBedrockMantle inside the `bedrock` branch, as the exercise does. Or add `pip install -U "anthropic[bedrock]"` to Step 0 and say it is needed only for the bedrock branch. Do the same in lesson.md Part 1.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 3.8, the paragraph beginning 'The one-line meanings above' and the bullets after it: The glosses for server-side tools, advisor, Agent Skills, MCP connector, programmatic tool calling and Files API are technical claims with no source in resources.md. The lesson labels them as plain-English glosses. The advisor gloss is the weakest. Also, the explanatory paragraph sits in the middle of the bullet list, so the last three bullets (Batches/Models/Admin APIs, Managed Agents, fallbacks) are cut off from the list they belong to. FIX: Either add sourced one-line definitions to resources.md, or cut the glosses to the ones the learner needs for the 2.2 loop (the gloss on advisor first). Move the 'not taken from the docs' note to after the full list so the bullets stay together.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md — Facts 25 and 28, section 8, and the matching 'inferred' wording in lesson.md section 6 (note under the comparison table), section 7 alternatives, exercise.md Part B and solution.md Part 2: resources.md says the direct route having the features the clouds lack is only an inference. The API overview page (already cited in fact 25) lists the Message Batches API, Models API, Files API and Skills API as part of the direct Claude API. It also says Bedrock limits requests to 20 MB and Google (Google managed) to 30 MB. So the 'inferred, not read from a direct-API page' wording is out of date, and the 20 MB / 30 MB limits are not recorded in resources.md. FIX: Add a fact to resources.md for the API overview's list of direct-route APIs and the 20 MB / 30 MB partner limits. Then change the 'inferred' wording in the lesson, exercise and solution to a sourced statement for those features. Keep 'inferred' for the rest.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md — Section 6 three-route table, row 'Who sets quotas', Bedrock cell; row 'Billing', Bedrock cell: The Bedrock quota cell gives only 'Default 2 million input tokens per minute', which does not say who sets quotas. The Bedrock page says AWS enforces RPM limits and that up to 5M input TPM / 500k output TPM can be requested without extra Anthropic approval. The Bedrock billing cell is 'AWS (15.1)' with no page source, although the Bedrock page description says AWS-native billing. FIX: Rewrite the Bedrock quota cell as 'AWS enforces RPM; default 2M input TPM (bedrock page)'. Cite the bedrock page in the billing cell. Update solution.md Part 2 to match.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/debug.md — Intro ('Each one matches a common mistake from the lesson'), Symptom 3 and the paragraph 'Compare each observation with the lesson (section 3.6, 3.7, 3.8 ...)': The task points the learner at the exact lesson sections for the three faults, and Symptom 3 says in effect that web search was wrongly reported as unsupported on Vertex. This takes some of the diagnosis away. No file contains the full answer, and the three faults are real (the Bedrock prefix fall-through, 'region' vs 'regional', and the shared gap set). FIX: Say 'compare with lesson sections 3 and 8' without naming 3.6/3.7/3.8. Reword Symptom 3 to state only the observation, without the sentence about the teammate being told to give up.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/solution.md — Part 3, Fault 2, 'Output after the fix' block: The block is labelled as the output after Fault 2 is fixed. It shows `model: claude-sonnet-5-5`, but with Fault 1 still unfixed the model line would still be `anthropic.claude-sonnet-5-5`. It omits the web-search line that Fault 3 still produces. The parenthetical only partly explains this. FIX: Show the real interim output (with the `anthropic.` model line and the web-search problem line). Or drop the block and rely on the 'Expected output after all three fixes' section.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/resources.md with all 8 sections and 24 key facts.

Could not verify:
- No live run on Google Cloud.
- The Vertex client's environment-variable names for project and region.
- Google's IAM-roles, pricing and quotas pages (not opened).
- Whether forced `tool_choice` fails on Sonnet 5.5 on Vertex.
- The Anthropic-managed page (only partly read).
- The direct-API route facts (taken from the 2.2 brief, not re-opened).

Google's docs now call Vertex "Agent Platform"; the SDK names still say "Vertex".
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/lesson.md

Missing from the brief (left as gaps, not filled from memory):
- Direct-API billing, quotas, logging, endpoint and install: comparison cells marked "not in the brief".
- Vertex client environment variable names.
- Exact error text for the common mistakes.
- A definition of FedRAMP High.

Unsure:
- Whether forced `tool_choice` fails on Vertex, and whether the tool check returns `tool_use` there (nothing was run).
- The direct route having the "unsupported" features is inferred from the cloud pages and labelled so.
- I also read curriculum/JD.md to quote P5.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.2-claude-on-vertex-ai/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. I did not read the TOPICS.md "Notes for the content team" section, so no note for 15.2 was applied. Nothing was run.

Design: the lab needs a paid Google Cloud project, so it includes a paper-only route. The exercise is offline: a tested `route_kit.py` plus a one-page comparison, checked by a provided `check_routes.py`. The debug task is a dry-run planner with 3 faults.

Gaps, all from the brief:
- Vertex client env var names unknown, so the labs use their own (GCP_PROJECT_ID, GCP_REGION).
- Exact error text for failures is not captured.
- Direct-route billing, quotas and logging are marked "not in the brief".
