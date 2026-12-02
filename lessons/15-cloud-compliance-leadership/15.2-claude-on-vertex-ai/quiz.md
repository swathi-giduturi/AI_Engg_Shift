# 15.2 Quiz — Claude on Google Cloud Vertex AI

16 questions, easy to hard (Q11 to Q16 added 2026-11, deepening, for the production material). Answer on paper first. Answers and short reasons are at the end.

---

**Q1 (easy).** Your code imports `AnthropicGoogleCloud`. Is this the Vertex route (Google managed) or the other Google offering?

**Q2 (easy).** Which of these does the Vertex route use to identify you?
A. `ANTHROPIC_API_KEY`
B. A new Anthropic organization
C. A Google login (Application Default Credentials) plus an IAM role
D. A bearer token named `AWS_BEARER_TOKEN_BEDROCK`

**Q3 (easy).** In a raw cURL request to Vertex, where do the model name and the `anthropic_version` go?

**Q4 (medium).** You must call `claude-haiku-4-5-20251001` (the direct-API ID) on Vertex. What model string do you pass?

**Q5 (medium).** Which `region` value picks each endpoint type: global, multi-region, regional? Which of them cost 10 percent more, and for which models does the premium apply?

**Q6 (medium).** A teammate sets `region="us-east5"` and `model="claude-sonnet-5-5"`. What does the lesson say about this, and what are two valid fixes?

**Q7 (medium).** Name the four things that must be true before a call works on a new project, and say which one you can only check by looking at a model card.

**Q8 (harder).** The raw cURL works but your Python script fails with a credentials problem. Give the most likely cause and the fix.

**Q9 (harder).** An agent uses client-defined tools plus web search. A second agent uses the Files API and the MCP connector. For each, say whether it can move to Vertex as it is, and to Bedrock as it is.

**Q10 (hardest).** A bank says its Claude calls must stay inside one single region, and it wants the newest Sonnet. Using only this lesson, explain the conflict, give the options, and say what each option costs or gives up.

**More questions (added 2026-11, deepening)**

**Q11 (medium).** Your Cloud Run service must call Claude on Vertex with no key file. Put these in the order Google's Application Default Credentials library tries them: (a) the service account attached to the workload, (b) the file written by `gcloud auth application-default login`, (c) the file named by `GOOGLE_APPLICATION_CREDENTIALS`. Which should a production server end on, and which environment variable names does `AnthropicVertex` read?

**Q12 (medium).** A request to Haiku 4.5 carries a 2,000-token shared prefix with a cache breakpoint. Both cache usage fields stay 0 and no error appears. Why, and what would change it?

**Q13 (harder).** At 600 requests a minute, each request has 1,000 uncached input tokens, 8,000 cache write tokens, 30,000 cache read tokens and 500 output tokens. The quota is 2,500 QPM, 2,500,000 input TPM and 250,000 output TPM. Using the rule the quota tables imply (the limit is labelled "uncached and cache write"), which limit is binding, and at what percentage?

**Q14 (harder).** After an admin adds a `vertexai.allowedModels` allowlist containing only the Sonnet 5.5 `predict` entry, your token counting call fails. A web search request also fails with `HTTP 400 FAILED_PRECONDITION`, though the route supports web search. Explain both and give the fix for each.

**Q15 (harder).** A security team wants "every caller recorded, every prompt stored, and nothing leaving the Google network perimeter" using VPC Service Controls. What does the lesson say about each of the three, and what could not be verified?

**Q16 (hardest).** Your batch job input has `"model": "claude-sonnet-5-5"` inside each `request`, `anthropic_version` is missing, and the job is submitted on the global endpoint. List what is wrong, and say how this differs from the Anthropic Message Batches API.

---

## Answers

**A1.** The other one (Anthropic managed). The quick test: a client name containing `Vertex` is the Google-managed route; one containing `GoogleCloud` is not. Host `claude.googleapis.com` is also the other offering.

**A2.** C. The overview page says there is no Anthropic organization on this route. That no Anthropic API key is needed is the team's inference: the google-managed setup asks only for Google Cloud credentials and an IAM role.

**A3.** The model goes in the URL (`.../publishers/anthropic/models/{model}:rawPredict`), and `model` is left out of the body. `anthropic_version` goes in the body (`vertex-2023-10-16` or `2026-10-21`), not in a header. The SDK does both for you.

**A4.** `claude-haiku-4-5@20251001`. Models earlier than 4.6 take an `@` before the snapshot date. (The hyphen form is the direct-API ID.)

**A5.** Global: `"global"`. Multi-region: `"us"` or `"eu"`. Regional: a region name such as `"us-east5"`. Multi-region and regional cost 10 percent more than global, and only for Claude 4.5 and later models.

**A6.** Regional endpoints serve Claude Sonnet 4.6 and earlier only, so a newer model should not work there. Fix 1: use `"global"` (the recommended endpoint, no premium). Fix 2: use `"us"` or `"eu"` if data must stay in that geography (10 percent more). A third fix is an older model on the regional endpoint.

**A7.** The Agent Platform API is enabled; the Claude model is enabled for the project; the caller has a role with `aiplatform.endpoints.predict`; the caller has credentials (ADC). The model-enabled check is manual, in Model Garden: "View code" or "Open notebook" means enabled, "Enable" or "Request access" means not. There is no command or API that lists enabled models.

**A8.** The two logins differ. The cURL's `gcloud auth print-access-token` uses the gcloud CLI login (`gcloud auth login` or `gcloud init`). The SDK uses Application Default Credentials. Run `gcloud auth application-default login`.

**A9.** Agent 1: client tools work on both (tool use is supported). Web search is supported on Vertex and not on Bedrock, so Agent 1 moves to Vertex as is, but not to Bedrock as is. Agent 2: the Files API and the MCP connector are on both unsupported lists, so it cannot move as is to either; it needs redesign or the direct API.

**A10 (see also A11 to A16 below).** Regional endpoints serve Sonnet 4.6 and earlier only, so one single region and the newest model do not combine on Vertex. Options: (a) an older model on a regional endpoint, giving up the newest model; (b) a multi-region endpoint (`us` or `eu`), which keeps data in a geography but not one region, plus the 10 percent premium; (c) re-check the docs, because model and region lists change often and Google sets its own lifecycle dates; (d) a different route if it fits. The lesson lists "must keep data in one single region and needs a model newer than Sonnet 4.6" as a reason not to use the Vertex route.

**A11.** Order: (c) the file named by `GOOGLE_APPLICATION_CREDENTIALS`, then (b) the gcloud login file, then (a) the attached service account found through the metadata server. A production server should end on (a): Google calls it the preferred production method and says service account keys "create a security risk and are not recommended". `AnthropicVertex` reads `CLOUD_ML_REGION`, `ANTHROPIC_VERTEX_PROJECT_ID` and `ANTHROPIC_VERTEX_BASE_URL` (from the SDK source), and not `ANTHROPIC_API_KEY`. That the Vertex client finds the attached account on Cloud Run is an inference: no page opened says it for this client, so test it.

**A12.** The prefix is below the minimum cacheable length. Haiku 4.5 needs 4,096 tokens, and a shorter prompt is not cached and gives no error. Lengthen the shared prefix to at least 4,096 tokens, or use a model with a smaller minimum (512 for the 5.5 models). Read `cache_creation_input_tokens` and `cache_read_input_tokens` after the call to confirm.

**A13.** The input quota counts uncached input plus cache write tokens, and not cache reads: Google's definition sentence says "Input tokens" include cache read and write tokens, but the limit cells in the quota tables say "uncached and cache write", so the tables imply reads are excluded (resources.md fact 49; read from the label, no second page confirms it). Each request counts 1,000 + 8,000 = 9,000 input tokens; the 30,000 cache reads are left out. Input: 600 x 9,000 = 5,400,000 of 2,500,000 TPM, which is 216 percent. Output: 300,000 of 250,000 TPM is 120 percent. Requests: 600 of 2,500 is 24 percent. The binding limit is input TPM, over 100 percent, so expect 429s. Retrying cannot fix it: reduce traffic, smooth it, use the global endpoint, request a quota increase, or consider Provisioned Throughput (regional endpoints only).

**A14.** The allowlist names only one model, so everything else is blocked, including the token counting endpoint. Add `publishers/anthropic/models/count-tokens:predict`. Web search is controlled by `vertexai.allowedPartnerModelFeatures` and is denied by default for projects in an organization until it is explicitly allowed, for example `publishers/anthropic/models/MODEL_NAME:web_search`. A disallowed feature fails with `HTTP 400 FAILED_PRECONDITION`. An explicit deny would beat the allow, and the policy is not per-user.

**A15.** Every caller recorded: Cloud Audit Logs for `aiplatform.googleapis.com`. Claude calls (`rawPredict`, `streamRawPredict`) fall under Data Access logs, which are off by default, so enable them. The page does not say whether prompt or response content appears in entries. Every prompt stored: request-response logging to BigQuery, enabled with `setPublisherModelConfig`. It is not available with VPC Service Controls, so this requirement conflicts with the perimeter. Perimeter: Google's VPC-SC page says public internet access to the API is blocked once it is in a perimeter, and recommends the restricted VIP with Private Service Connect or Private Google Access, but it does not mention partner models or Claude. Not confirmed by any page: whether Claude `rawPredict` calls work inside a perimeter. Test inside it. The private-routing option with a codelab is PSC for Google APIs plus private DNS.

**A16.** Wrong: `model` does not belong in the request body (the model goes in the job's `"model": "publishers/anthropic/models/MODEL"` field); `anthropic_version` is missing from the body (the page's record uses `vertex-2023-10-16`); and the global endpoint for partner models is not supported for batch, so use a regional endpoint with the job and the BigQuery table in the same region. Difference: this is Google's own `batchPredictionJobs` resource, reading a Cloud Storage JSONL file or a BigQuery table with `custom_id` and `request` columns. The Anthropic Message Batches API is on the unsupported list for this route. The default is 4 concurrent batch requests per project, and no batch price discount was confirmed.
