# 15.2 Interview questions — Claude on Google Cloud Vertex AI

Nine questions for an agent engineering role (questions 6 to 9 added 2026-11, deepening, at senior level). They map to JD line P5 ("Experience with Claude via Amazon Bedrock or Google Cloud Vertex AI").

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before reading the notes. Use your own lab and exercise as the example: "in my route kit I ..." beats a general statement.

---

## Question 1 — You have an agent running on the direct Claude API. What do you change to run it on Vertex?

**A strong answer contains**

- Three places only: client construction (`AnthropicVertex(project_id=..., region=...)` instead of `anthropic.Anthropic()`), the model string, and any feature on the unsupported list. This is the lesson's inference (3.9), not a doc statement about a direct-API loop: the docs sentence that Messages API calls stay as they are, except model IDs and features, is about moving from the Anthropic-managed Google route to Vertex. A strong answer says this and says you tested it.
- What the SDK changes underneath: the model moves into the URL, the URL ends in `:rawPredict`, and `anthropic_version` goes in the body.
- Auth: no Anthropic organization (overview page), and no Anthropic key needed (an inference from the setup steps), a Google login (ADC) and an IAM role with `aiplatform.endpoints.predict`.
- Setup outside the code: API enabled, model enabled per project in Model Garden.
- A single configuration function so the route is chosen in one place. A figure from your own run, such as "I changed two lines".
- Test with a tool-using request, not just a greeting.

**A common weak answer**

"Just swap the client." It skips the model ID form, the project-side enablement and IAM, and the feature audit, which is where real migrations fail.

---

## Question 2 — Compare the direct API, Bedrock and Vertex. How do you choose?

**A strong answer contains**

- The model family is the same. What differs: who checks identity, who bills, who owns quotas, which features exist, where data may go, where logs go.
- Concrete rows: client class, auth, model ID form (`anthropic.` prefix on Bedrock; plain or `@date` on Vertex), billing (AWS or Google Cloud invoice), quota owner (Google Cloud on Vertex), logging (CloudWatch and CloudTrail vs request-response logging).
- The gap lists are nearly the same for the two clouds; web search is the listed difference (supported on Vertex, not on Bedrock).
- A decision rule: choose the cloud the organisation already runs on when identity, billing, logging or residency must stay there; choose direct when a feature on the gap list is needed. Say this is judgement, not a doc rule.
- Honest about what you did not check (for example direct-route quotas or price).

**A common weak answer**

"They are all the same, just different logos." Or choosing on price with no source. Either shows the candidate never compared the lists.

---

## Question 3 — A customer needs their data to stay in the EU. What do you do on Vertex?

**A strong answer contains**

- The `region` value chooses the endpoint type: `"global"` may run anywhere with capacity; `"eu"` is multi-region and stays in that geography; a region name is one region only.
- Costs: multi-region and regional are 10 percent more on Claude 4.5 and later. Global is the recommended endpoint otherwise.
- Limit: regional endpoints serve Sonnet 4.6 and earlier only, so a newer model needs global or multi-region.
- Which models each region offers differs: check Model Garden or Google's page.
- Residency is more than the endpoint: logging, who can read logs, and compliance claims need checking. The lesson says FedRAMP High is stated on Google's page and leaves the rest to 15.3.
- Mention checking the current docs, because the details change often.

**A common weak answer**

"Pick an EU region." It ignores the model limit on regional endpoints, the premium, and that "eu" is a geography, not a single region.

---

## Question 4 — Before moving an agent to a cloud route, how do you find out it will not break?

**A strong answer contains**

- Audit every feature the agent uses against the unsupported list: URL sources and the Files API; code execution, web fetch and advisor; Agent Skills, the MCP connector, programmatic tool calling; Batches and the Models, Admin, Compliance and Usage APIs; Managed Agents; the `fallbacks` parameter (use a client-side pattern instead).
- Do it as code: a preflight check with separate lists per route, run for free before any paid call, failing on unknown names.
- Compare Bedrock and Vertex line by line rather than copying one list.
- Run a tool-using request as a smoke test.
- Note what cannot be checked from code: enabled models cannot be listed, so a manual Model Garden check.
- Say what you would do if a feature is missing: redesign, a client-side replacement, or stay on the direct API.

**A common weak answer**

"Run it and see." That finds gaps only after paid calls, and one greeting does not exercise tools.

---

## Question 5 — A new teammate says "we use Claude on Google Cloud" and is confused by the docs. What is going on?

**A strong answer contains**

- There are two Google offerings. Google managed: Google operates Claude as part of Agent Platform; `AnthropicVertex`; an Agent Platform host such as `aiplatform.googleapis.com`; no Anthropic organization; rate limits managed by Google Cloud; `anthropic_version` in the body. Anthropic managed: Anthropic operates the API; `AnthropicGoogleCloud`; `claude.googleapis.com`; a new Anthropic organization; different IAM roles; rate limits managed by Anthropic; `anthropic-version` header.
- The naming drift: Google's pages say "Agent Platform"; SDK names and many URLs still say "Vertex". Same route.
- The quick test: look at the client name.
- Why it matters: roles, billing, quotas and support differ, so mixing them up sends someone to the wrong setup guide.
- Maturity: the route is established, but the naming and details are emerging, so re-check the pages.

**A common weak answer**

"Vertex is Google's version of Bedrock." It misses that there are two Google offerings and the naming change, which is the most common source of wasted setup time.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Your agent service on Cloud Run must call Claude on Vertex. Design the identity, and say what you would not promise yet.

**A strong answer contains**

- No key file. Attach a service account to the workload; ADC finds it through the metadata server (the third step after `GOOGLE_APPLICATION_CREDENTIALS` and the gcloud login file). Google calls this the preferred production method and says keys "create a security risk and are not recommended".
- Least privilege: only `roles/aiplatform.user` (includes `aiplatform.endpoints.predict`) on the one project, granted with `gcloud projects add-iam-policy-binding`. The enabling human also needs the Consumer Procurement Entitlement Manager role. Say the narrow-role point is judgement.
- Local development: `gcloud auth application-default login`, or impersonation with `--impersonate-service-account` so no key is created.
- The client reads `CLOUD_ML_REGION` and `ANTHROPIC_VERTEX_PROJECT_ID`, not `ANTHROPIC_API_KEY`, and the SDK falls back to Google's default credential loading.
- What you would not promise: that `AnthropicVertex` picks up the attached account on Cloud Run or GKE (no page says it for this client; only the `AnthropicGoogleCloud` page does), and Workload Identity Federation for GKE (no page opened). Say you would test in a real deployment.
- Terraform: `google_project_service` with `disable_on_destroy = false`, one `google_project_iam_member` (non-authoritative); never mix binding and member on one role. Marketplace enablement of the model stays manual as far as the sources show.

**A common weak answer**

"Create a service account key and mount it as a secret." It is the pattern Google advises against, and it adds a key to rotate on a route that exists to avoid keys.

## Question 7 — At peak, your Vertex service returns 429s. Walk through diagnosis and fix. Where do the sources stop?

**A strong answer contains**

- Quota is owned by Google Cloud: QPM request quotas and TPM token quotas per base model and per endpoint type (regional, global, `us`/`eu` multi-region), with fast mode in separate buckets. Read the quotas page, not Anthropic's rate-limit page.
- The counting rule: Google's definition says "Input tokens" include cache read and cache write tokens, but the quota table cells label the limit "uncached and cache write", so the tables imply that Input TPM counts uncached input plus cache write tokens and excludes cache reads (say it is read from the label, with no second page to confirm). Work out the binding limit with numbers (for example, 600 requests a minute with 9,000 counted input tokens each, 1,000 uncached plus 8,000 cache write, is 5.4M input tokens, which overruns a 2.5M limit while the request rate looks fine).
- Google's listed causes and fixes: exceeds allocated capacity, no Provisioned Throughput, acceleration limits from a sharp increase; use the global endpoint, retry with truncated exponential backoff, a Quota Increase Request, smooth and ramp traffic, Provisioned Throughput, inference request metadata logs to find the seconds and models that returned 429.
- The tension: Provisioned Throughput needs a regional endpoint and is not supported on global or multi-region, so firm capacity conflicts with the recommended endpoint.
- Retry design: capped backoff with jitter, retry 408, 429 and 5xx, not other 4xx; retries do not fix a quota that is too small. Google's retry defaults (5 attempts, 1 s, base 2, 60 s cap) are for `google-genai`, so borrowing them is judgement.
- Where the sources stop: the 429 page does not mention Claude, the quotas page gives no 429 text, `RESOURCE_EXHAUSTED` was not seen on an official page, and the SDK error's `status_code` is unverified. Print a real error before matching on it. The console's token usage "might be inaccurate", so use the token counting API or `token_count` metrics.

**A common weak answer**

"Add retries." It ignores the quota arithmetic, the cache-token rule, the endpoint and Provisioned Throughput trade-off, and the risk of making a throttle worse by retrying at full speed.

## Question 8 — A bank wants Claude on Vertex with no public internet, a record of every caller, every prompt stored, a ban on web search, and its own encryption keys. What do you commit to, and what do you refuse to promise?

**A strong answer contains**

- Private networking: PSC for Google APIs, a global internal IP and forwarding rule to `all-apis`, private DNS for `googleapis.com`, a VM with no external IP; the client code is unchanged because only DNS changes (from Google's codelab). The netsec table lists Claude as supported for PSC for Google APIs and Private Google Access, and blank for the other options.
- Caller record: Cloud Audit Logs, Data Access logs for `aiplatform.googleapis.com` (off by default; `rawPredict` and `streamRawPredict` are in DATA_READ). Whether content appears in them is not stated.
- Prompts stored: request-response logging to BigQuery through `setPublisherModelConfig` (REST only for Anthropic models, `v1beta1`, sampling rate, 10 MB row limit, no stated retention). Restrict the permission and the dataset, since it holds full prompts and answers.
- Web search ban: `vertexai.allowedPartnerModelFeatures` (and note it is already denied by default in an organization); `vertexai.allowedModels` for model allowlists and the extra `count-tokens:predict` entry. Explicit deny beats allow; not a per-user policy.
- What you refuse to promise, with the closing action for each: VPC Service Controls with `rawPredict` (not on any page; run a test inside a perimeter), and note request-response logging is unavailable under VPC-SC, which conflicts with "every prompt stored"; CMEK for online prediction (page lists Endpoint and BatchPredictionJob, not Claude; ask Google); Claude-specific retention (Google's page does not mention Claude; get written terms; link to 15.3). Offer the Anthropic-managed route as an option, since it lists CMEK and zero data retention on request, with its own trade-offs (new Anthropic organization, beta client).

**A common weak answer**

"Put it in a VPC Service Controls perimeter and turn on logging." Those two conflict, the perimeter is untested for Claude, and the answer never separates what the pages confirm from what they do not.

## Question 9 — A team wants to cut cost on a long-prompt agent on Vertex. What do you check before they change anything?

**A strong answer contains**

- Caching: caches are per project per Google's page (Anthropic's page says by organization: unreconciled, so test before relying on it). 5-minute default; `ttl: "1h"` extends it; price is +25 percent for a 5-minute write, +100 percent for a 1-hour write, -90 percent for reads, so it pays only if the prefix is re-read inside the lifetime.
- The per-model minimum length (512 to 4,096 tokens) and the silent failure: no error, both cache fields 0. Verify with `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Count tokens first with the free count-tokens endpoint (2000 requests per minute default); remember it is an estimate and newer tokenizers give about 30 percent more tokens for the same text.
- Thinking is billed as output tokens and counts toward `max_tokens`; on Claude 5.5 models `budget_tokens` returns a 400 and adaptive is the default.
- Batch: Google's own job, no global endpoint, same-region table, 4 concurrent requests by default, and no confirmed discount, so do not assume a saving.
- Endpoint choice: global has no premium, while `us`, `eu` and regional cost 10 percent more on 4.5 and later.
- Measure before and after, using usage fields, not impressions.

**A common weak answer**

"Turn on caching and batch, they are cheaper." It misses the write premium, the minimum length, the silent no-op, and that no batch discount was confirmed on this route.

---

## Self-check after answering

- **Strong:** at least four of the listed points without notes, with one example from your own work.
- **Partial:** two or three points, or no example.
- **Weak:** close to the common weak answer.

Redo any partial or weak question tomorrow without notes.
