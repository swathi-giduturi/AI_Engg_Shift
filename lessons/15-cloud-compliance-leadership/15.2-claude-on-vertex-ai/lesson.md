# 15.2 Claude on Google Cloud Vertex AI

**Outcome:** you can run the same agent (your 2.2 loop, as in 15.1) through Vertex AI and write a one-page comparison of the three routes.

**Maturity:** running Claude through a cloud provider with a supported SDK client is **Established**. The details are **Emerging**: the docs show recent renames (Vertex AI is now called Agent Platform on Google's pages, and Google now has two Claude offerings), and model lists and feature gaps change often. Re-check the pages each time you use this. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

**Cost and account note:** this topic needs a Google Cloud project with billing switched on. Each call costs money on the Google Cloud bill. The source notes (resources.md) found no local or mock route in the docs. If you have no Google Cloud account, you can still do the comparison part on paper (content team's advice).

**Short link names used below:**
[google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed) ·
[overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview) ·
[google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude) ·
[bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock) ·
[pypi](https://pypi.org/project/anthropic/)

---

## 1. Why this matters

**In the job description**

- **P5** — "Experience with Claude via Amazon Bedrock or Google Cloud Vertex AI." Topic 15.1 covered Bedrock. This topic covers Vertex AI, and then puts the three routes side by side.

**In real systems**

A company that already runs on Google Cloud often wants Claude to sit inside that same cloud. On this route there is no Anthropic organization. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)) The setup asks for Google Cloud credentials and an IAM role, so we infer that no Anthropic API key is needed (team inference). Access is controlled by Google Cloud identity, the bill is a Google Cloud invoice, and data handling is governed by Google Cloud. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

The engineer's job is twofold. First, move a working agent to the new route with as little change as possible. Second, explain to the team what was gained and what was lost. The one-page comparison is that explanation. Lab 15 reuses it when you pick a route for a made-up regulated company.

**Production questions (added 2026-11, deepening).** Real teams on Google Cloud ask more than "does it run?". Which identity does the service use, with no key file? Which limit caused this 429? Can we see who called the model? Can traffic stay off the public internet? Can we cap which models a project may call? Sections 3.10 to 3.16 answer each from Google's and Anthropic's pages, and say plainly where the pages stop.

---

## 2. Prerequisites

You need one earlier topic.

- **15.1 Claude on Amazon Bedrock.** You must have run your 2.2 agent through Bedrock and listed what changed. This lesson repeats that move for a second cloud, and compares against your 15.1 notes.

15.1 itself rests on two topics, which this lesson also uses:

- **2.2** — the hand-written agent loop, with its `client`, `MODEL`, `tools` and `run_tool`.
- **13.6** — cloud basics: accounts, identity and access, regions, spending alerts.

Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a "route" is

A **route** is the path a request takes to reach a Claude model. This lesson compares three.

1. **The direct Claude API.** Your 2.1 and 2.2 code uses this.
2. **Amazon Bedrock.** Topic 15.1.
3. **Google Cloud Vertex AI.** This topic.

The model family is the same on each route. What differs is who checks your identity, who bills you, who sets your limits, and which features are available.

### 3.2 Two names for one product

Google's own page now calls the product **Agent Platform** (full name "Gemini Enterprise Agent Platform"). That page never says "Vertex AI". The older name **Vertex AI** still appears in Anthropic's SDK names (`AnthropicVertex`, `anthropic[vertex]`, `@anthropic-ai/vertex-sdk`) and in Google URLs such as `cloud.google.com/vertex-ai/...`. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude), [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

In this lesson, "Vertex" and "Agent Platform" mean the same route. The job description says "Vertex AI", so expect both names at work.

### 3.3 Two Google offerings — do not mix them up

Anthropic's docs describe two ways to use Claude through a Google Cloud project. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

| | Google managed (this topic) | Anthropic managed (not this topic) |
|---|---|---|
| Who operates it | Google operates the Claude models as part of Agent Platform | Anthropic operates the Claude API |
| Python client | `AnthropicVertex` | `AnthropicGoogleCloud` |
| Host | an Agent Platform host such as `aiplatform.googleapis.com` | `claude.googleapis.com` |
| Anthropic organization | none | a new Anthropic organization |
| Rate limits | managed by Google Cloud | managed by Anthropic |
| Version string | `anthropic_version` in the request body | `anthropic-version` header |

Source for the table: [overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview) and [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed).

The quick test: look at the client name. If it contains `Vertex`, you are on the Google-managed route. If it contains `GoogleCloud`, you are on the other one. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

### 3.4 The four things a call needs

A **Google Cloud project** is the container that holds your resources, permissions and billing on Google Cloud. Four things must be true of the project and the caller before a call works.

1. **The API is enabled.** The project must have the Agent Platform API (`aiplatform.googleapis.com`) switched on. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))
2. **The model is enabled.** Claude models are enabled per project. This happens in **Model Garden**, Google's catalogue of models, through a **Google Cloud Marketplace entitlement** (a record that the project is allowed to use that model). On the model's card, an enabled model shows "View code" or "Open notebook". A model that is not enabled shows "Enable" or "Request access". ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))
3. **The caller has permission.** **IAM** (identity and access management, from 13.6) decides who may do what. A **permission** is one allowed action. A **role** is a named bundle of permissions. The caller needs a role that includes the `aiplatform.endpoints.predict` permission. One example is Agent Platform User, `roles/aiplatform.user`. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
4. **The caller has credentials.** **Application Default Credentials (ADC)** is the Google login that the SDK uses on your machine. The docs say you might need to run `gcloud auth application-default login` to set it up. `gcloud` is Google Cloud's command-line tool. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

Notice what is missing: an Anthropic organization. The overview page lists "Anthropic organization: None" for this route. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)) Also missing is `ANTHROPIC_API_KEY`. That is the team's inference, not a line on the overview page: the "Before making API calls" section of the google-managed page asks only for a Google Cloud project, the gcloud CLI, an IAM role with `aiplatform.endpoints.predict`, and Google Cloud credentials. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

Update (added 2026-11, deepening): the SDK source backs this up. The list of environment variables that `AnthropicVertex` reads does not include `ANTHROPIC_API_KEY` (section 3.10). ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

### 3.5 The client

The Python client is `AnthropicVertex`. You give it two values: `project_id` and `region`. After that you call `client.messages.create(...)` as usual. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### 3.6 The `region` value picks an endpoint type

An **endpoint** is the network address your request is sent to. On this route, the `region` value you pass chooses one of three endpoint types. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

| Type | `region` value | Host | Where the request may run |
|---|---|---|---|
| Global | `"global"` | `aiplatform.googleapis.com` | Any region with capacity. Recommended. |
| Multi-region | `"us"` or `"eu"` | `aiplatform.us.rep.googleapis.com`, `aiplatform.eu.rep.googleapis.com` | Stays in that geography. |
| Regional | a region such as `"us-east5"` | `{region}-aiplatform.googleapis.com` | One region only. |

Three rules come with this choice. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

- **Price.** Multi-region and regional endpoints cost 10 percent more than global. The premium applies only to Claude 4.5 and later models.
- **Model reach.** Regional endpoints serve Claude Sonnet 4.6 and earlier models only. For newer models, use a global or multi-region endpoint.
- **Provisioned throughput** needs a regional endpoint. Google's page describes provisioned throughput as the fixed-fee pricing option; the other option is pay as you go. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))

Which models each region offers also differs. Check by searching "Claude" in Model Garden or on Google's partner-models page. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### 3.7 Model IDs

The form of the model ID depends on the model's age. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

- **Claude 4.6 and later:** the plain Claude API ID. Examples: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`.
- **Earlier than 4.6:** an `@` before the snapshot date. Examples: `claude-haiku-4-5@20251001`, `claude-opus-4-5@20251101`. The direct API form of the first would be `claude-haiku-4-5-20251001`.

Compare Bedrock, where every ID carries an `anthropic.` prefix, for example `anthropic.claude-opus-5-5`. ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### 3.8 The feature gap

Not every Claude API feature exists on this route. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Supported:** the Messages API, prompt caching, thinking, tool use (including the bash, browser use, computer use, memory, text editor and web search tools), citations, structured outputs, and fast mode on supported models.

**Not supported:**

- URL sources for images and documents, and the Files API (the Files API lets you upload a file once and refer to it later).
- The server-side tools code execution, web fetch and advisor (server-side tools run on the provider's side, not in your code; code execution runs code, web fetch reads a web page, and advisor lets one model get guidance from another).
- Agent Skills (packaged instructions an agent can load), the MCP connector (lets the API call tools on a remote MCP server for you), and programmatic tool calling (the model calls tools from code it writes, not one call at a time).

- The Message Batches, Models, Admin, Compliance, and Usage and Cost APIs. Clarification: "Message Batches API" means Anthropic's own endpoint. Google offers a separate Vertex batch prediction job for Claude (section 3.12). ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- Claude Managed Agents.
- The `fallbacks` parameter. The docs say to use the client-side fallback pattern instead.

The one-line meanings above are plain-English glosses, not taken from the docs. You do not need these features for the 2.2 loop. They are named here so you can check them against the list.

Your 2.2 loop uses the Messages API with client tools you define yourself. Tool use is on the supported list. So the loop should move across.

### 3.9 The same-code idea (an inference, not a quote about your loop)

The google-managed page has a section on migrating from Claude models on Google Cloud (Anthropic managed) to this route. That is a move from the `AnthropicGoogleCloud` client to `AnthropicVertex`. In its steps it says: "The Messages API calls that you make with the client stay as they are. The exceptions are the model IDs and features in the next step." ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

Be clear about what that sentence covers. It is about the Anthropic-managed to Vertex migration. The page does not say it about a direct-API loop like yours.

Our conclusion is an inference. The same page has a "Check model IDs and features" step and a "Supported" list that includes the Messages API and tool use. From those, it is reasonable to expect that your 2.2 loop changes in three places only. Verify this in the lab. The three-places list below is the content team's reading of the page, not a claim the page makes. In this lesson, "same-code" always means this inference.

The three places are:

1. where the client is built,
2. the model string,
3. any feature on the unsupported list.

### 3.10 Identity, credentials and environment variables (added 2026-11, deepening)

Section 3.4 said the caller needs "a Google login". This section says exactly which login, and how it differs on a laptop and in production.

**Application Default Credentials (ADC) search order.** ADC is a Google library behavior: it looks for credentials in a fixed order and uses the first it finds. ([adc-page](https://docs.cloud.google.com/docs/authentication/application-default-credentials))

1. The `GOOGLE_APPLICATION_CREDENTIALS` environment variable, pointing to a credential JSON file. A Workload Identity Federation credential configuration file is an accepted file type here.
2. The file written by `gcloud auth application-default login`. On Linux and macOS it lives at `$HOME/.config/gcloud/application_default_credentials.json`.
3. The service account attached to the running workload, found through the **metadata server** (an internal address that Google Cloud runs for each workload).

A **service account** is a Google Cloud identity meant for a program rather than a person (plain-English gloss, not a doc quote). Google's page calls the attached service account "the preferred method for finding credentials in a production environment". It also says "Service account keys create a security risk and are not recommended." So: on your laptop use step 2; in production attach a service account and use step 3. ([adc-page](https://docs.cloud.google.com/docs/authentication/application-default-credentials))

**Impersonation.** To act as a service account from your laptop without a key file, pass the service account email to `gcloud auth application-default login` with the `--impersonate-service-account` flag. ([adc-page](https://docs.cloud.google.com/docs/authentication/application-default-credentials))

**Environment variables the Python `AnthropicVertex` client reads.** These come from the SDK source, not from Anthropic's docs page. ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

| Variable | Used for | If missing |
|---|---|---|
| `CLOUD_ML_REGION` | the `region`, if you do not pass one | `ValueError` if the region is still unset, or is an empty string |
| `ANTHROPIC_VERTEX_PROJECT_ID` | the `project_id`, read lazily | `None` |
| `ANTHROPIC_VERTEX_BASE_URL` | overrides the base URL, read only when `base_url` is `None` | the URL is built from the region (section 4) |

`ANTHROPIC_API_KEY` is not read by this client.

**Constructor arguments** (same source): `region`, `project_id`, `access_token` (a bearer token you already hold; it is used directly), `credentials` (a Google credentials object), and `base_url`. ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

**Cloud Run and GKE (inference, not a doc statement).** The SDK falls back to Google's default credential loading when you pass nothing (section 4). So a service on Cloud Run or GKE with an attached service account probably needs no key file. No page opened says this for `AnthropicVertex`. Anthropic's page says it for the other client, `AnthropicGoogleCloud`: "On Google Cloud: The client automatically uses the service account attached to the workload, for example on Compute Engine, GKE, or Cloud Run." Test the Vertex case in a real deployment before you promise it. ([anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed))

**Giving a program its permission.** Grant one role per command. For a service account, the shape (shown by Anthropic for its own role) is `gcloud projects add-iam-policy-binding my-project-id --member="serviceAccount:my-app@my-project-id.iam.gserviceaccount.com" --role="roles/claude.user"`. For the Vertex route the same shape applies with `roles/aiplatform.user`. A human who enables partner models also needs `roles/consumerprocurement.entitlementManager`, and the project must allow the API `cloudcommerceconsumerprocurement.googleapis.com`. ([anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed), [use-partner-models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models))

**Workload Identity Federation for GKE (added 2026-11, fix pass).** This is how a Pod on GKE gets a Google identity with no key file. The mechanism, from Google's concepts page: ([gke-wif](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/workload-identity))

1. Enabling it creates a **workload identity pool** named `PROJECT_ID.svc.id.goog`, and the cluster is registered in it as the identity provider.
2. A GKE metadata server on every node intercepts requests to `metadata.google.internal`.
3. When your code asks for credentials, ADC (step 3 of the search order above) asks that metadata server for a token. The server gets a Kubernetes ServiceAccount token from the API server and swaps it, through Security Token Service, for a short-lived federated access token. No key file is involved.
4. The identity is the Kubernetes ServiceAccount, written as a principal: `principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/SERVICEACCOUNT`. A `principalSet` form targets a whole namespace or cluster.
5. Turning it on grants nothing. The page says it "doesn't grant your workloads any additional IAM permissions". Access exists only after you add an IAM allow policy for that principal.

The grant for Claude is `roles/aiplatform.user` to that principal. This is the team's application of the command shape in section 3.10; the page itself shows no grant command. **Learning prototype:**

```bash
gcloud projects add-iam-policy-binding PROJECT_ID \
  --member="principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/SERVICEACCOUNT" \
  --role="roles/aiplatform.user"
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

Failure modes the page lists:

- Pods with `hostNetwork: true` do not use it. Their requests go to the Compute Engine metadata server instead.
- The metadata server "takes a few seconds to start accepting requests on a newly created Pod". Retry early calls.
- IAM does not tell clusters in the same pool apart. The same namespace and ServiceAccount name get the same access.
- Each node accepts 500 concurrent connections. Queued calls can time out with `HTTP/499`.
- More than 3000 Kubernetes ServiceAccounts can make the kubelet terminate metadata server Pods.
- The Exchange Token API limit is 6,000 requests per minute and gives `QUOTA_EXCEEDED`.
- Node pool service accounts still pull images. A missing grant there shows as `ImagePullBackOff` or `ErrImagePull`.

**Still an inference:** the page does not mention Vertex, Claude or `AnthropicVertex`. That `AnthropicVertex()` finds this identity comes from the SDK falling back to Google default credentials (section 4). The enable and setup how-to commands live on separate Google pages that were not opened. Test one call from a Pod before you rely on it.

**Terraform for the setup (small).** **Terraform** is a tool that creates cloud resources from text files. In the Google provider, `google_project_service` takes `service` (required), `project`, `disable_on_destroy`, `disable_dependent_services` and `deletion_policy` (`DELETE` default, `PREVENT`, `ABANDON`). Unset `disable_on_destroy` behaves as `false`, so the API stays enabled after destroy. The docs say it should generally be `true` only where the configuration manages the `google_project` itself. `google_project_iam_member` is non-authoritative (it adds one member to a role). `google_project_iam_binding` is authoritative for a role. Do not mix them on the same role. Whether Marketplace enablement of a Claude model can be done with Terraform was not found. ([tf-service](https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_service.html.markdown), [tf-iam](https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_iam.html.markdown))

### 3.11 Prompt caching and thinking on Vertex (added 2026-11, deepening)

**Prompt caching.** **Prompt caching** stores the start of a prompt so a later request that repeats it is cheaper.

- Google's page for Claude: caches are "unique to your Google Cloud project". Default lifetime is five minutes. Extend it with `"ttl": "1h"` inside `cache_control`. Each access refreshes the lifetime. The one-hour TTL is not supported on Claude 3.7 Sonnet, 3.5 Sonnet v2, 3.5 Sonnet or 3 Opus. ([google-caching](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/prompt-caching))
- Price against base input: 5-minute writes cost 25 percent more, 1-hour writes 100 percent more, reads 90 percent less. ([google-caching](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/prompt-caching))
- Hashes are computed only for requests with caching on, and Google classes them as "User Metadata" / "Service Data", not "Customer Data". To turn caching off for a project, contact support with the project numbers. Afterwards requests with caching enabled "are rejected." ([google-caching](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/prompt-caching))
- Minimum cacheable prompt length on Google managed, from Anthropic's caching page: 512 tokens for Opus 5.5, Sonnet 5.5, Haiku 5.5; 1,024 for Opus 4.8, Sonnet 5, Sonnet 4.6, Sonnet 4.5; 2,048 for Opus 4.7; 4,096 for Opus 4.6, Opus 4.5, Haiku 4.5. A shorter prompt is not cached and **no error is returned**. ([anthropic-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Usage fields to read: `input_tokens` (after the last breakpoint), `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`, and `cache_creation` with `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. ([anthropic-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Automatic caching (a top-level `"cache_control": {"type": "ephemeral"}`) is "available on every platform except Amazon Bedrock (`bedrock-runtime`)". ([anthropic-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Unreconciled wording.** Anthropic's page says that on Google managed and Bedrock "caches are isolated by organization only". Google's page says "unique to your Google Cloud project". The two pages were not reconciled. Treat project-level isolation as Google's statement and test before relying on either. Also, only the first 100,000 of 155,417 characters of Anthropic's caching page were read.

**Thinking.** **Thinking** lets the model reason before it answers. The thinking page lists Google managed as "stable" and gives no Vertex-specific differences. The behavior depends on the model, so it applies on Vertex. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

| Model | With no `thinking` field | Setting |
|---|---|---|
| Opus 5.5, Sonnet 5.5, Haiku 5.5 | adaptive thinking is used | `thinking: {"type": "enabled", "budget_tokens": ...}` returns a 400 error |
| Opus 4.6, Sonnet 4.6 | thinking is off | send `thinking: {"type": "adaptive"}` to turn it on |
| Haiku 4.5, Opus 4.5, Sonnet 4.5 | extended thinking | `enabled` with `budget_tokens` |

On Claude 5 models `display` defaults to `"omitted"`. To see the text, send `thinking: {"type": "adaptive", "display": "summarized"}`. Thinking tokens are billed as output tokens and count toward `max_tokens`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.12 Token counting and batch prediction on Vertex (added 2026-11, deepening)

**Token counting.** This is a separate Google endpoint, not a method on the Messages client. ([google-count](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/count-tokens))

- `POST https://LOCATION-aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/LOCATION/publishers/anthropic/models/count-tokens:rawPredict`
- The body has a `"model"` field (the model ID to count against) and a `"messages"` array of `{"role": ..., "content": ...}` objects. `role` is `user` or `assistant`, and the first message must be `user`. The response looks like `{ "input_tokens": 14 }`. (Part 5 shows a `request.json`.)
- **The `global` host (added 2026-11, fix pass).** If you set `LOCATION=global` in the URL above, you get the host `global-aiplatform.googleapis.com`. That is wrong. The count-tokens page sends global users to Google's "Specify the global endpoint" section, which says to set the region to `global` and shows the host `https://aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/global/publishers/PUBLISHER_NAME/models/MODEL_NAME`. So for `global`, the host is `aiplatform.googleapis.com` (no prefix) and the path keeps `/locations/global/...`. The count-tokens page itself shows only the prefixed form, so applying the global host to count-tokens is the same pattern, not an example on that page. ([google-count](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/count-tokens), [use-partner-models](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/use-partner-models#global))
- It costs nothing. Default quota is 2000 requests per minute. Listed regions: `global`, `us`, `eu`, `asia-southeast1`.
- If an org-policy allowlist is in force, also allow `publishers/anthropic/models/count-tokens:predict` (section 3.14).

Anthropic's token-counting page marks Google managed as stable. It says the count is an estimate, that server tools, the MCP connector and `url` or `file` sources return `invalid_request_error`, and that Claude 4.7 and later use a newer tokenizer that gives about 30 percent more tokens for the same text. ([anthropic-count](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Batch prediction.** A **batch job** runs many requests together, offline. On Vertex this is Google's own `batchPredictionJobs` resource, not the Anthropic Message Batches API. ([google-batch](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/batch))

- Input: a Cloud Storage JSONL file, or a BigQuery table with columns `custom_id` and `request`. Other columns are ignored. Do not use `response(JSON)` or `status` as input column names.
- The job and the table must be in the same region. Output goes to the `response(JSON)` column of a destination table, or to a JSONL file in an output bucket, chosen independently of the input.
- Each record holds an Anthropic-style body (section 5, Part 5).
- REST: `POST https://LOCATION-aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/LOCATION/batchPredictionJobs` with `"model": "publishers/anthropic/models/MODEL"`, `instancesFormat` set to `jsonl` with `gcsSource`, or to `bigquery` with `bigquerySource`.
- "The global endpoint for partner models isn't supported." Default is 4 concurrent batch requests per project.
- The page names models including Sonnet 5.5, Opus 5.5 and Haiku 5.5. It states no batch price discount. Google's pricing page was opened on 2026-11-27 but its body could not be read (only the title came back), so whether a batch discount exists is **unknown**, not "none". Check the live pricing page before you plan a batch budget.

### 3.13 Quotas, 429 errors and retries (added 2026-11, deepening)

A **quota** is a cap. On this route Google owns the quotas, so you read Google's quota page, not Anthropic's rate-limit page. ([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas))

- **Request quotas** are in QPM (queries per minute). Names include `online_prediction_requests_per_base_model` (regional), `global_online_prediction_requests_per_base_model`, and `us_multi_region_...` and `eu_multi_region_...` variants.
- **Token quotas** are in TPM (tokens per minute). They are either combined (`online_prediction_tokens_per_minute_per_base_model`) or split into `..._input_tokens_per_minute_per_base_model` and `..._output_tokens_per_minute_per_base_model`.
- **What counts toward Input TPM (corrected 2026-11-27).** Read two statements on the quotas page together. The definition says: "Input tokens includes all input tokens, including cache read and cache write tokens." It also says: "Uncached input tokens includes only the input tokens that weren't read from a cache (cache read tokens)." The table cell that labels the limit reads, for example, "Input TPM: 12,500,000 [uncached and cache write]" (Sonnet 5.5, US multi-region row; the same label appears in the other newer-model rows). The tables therefore imply this rule: **Input TPM counts uncached input tokens plus cache write tokens, and cache read tokens are excluded.** In usage fields that is `input_tokens` + `cache_creation_input_tokens`, not `cache_read_input_tokens`. This is read from the table label, not stated as one sentence, and no second Google page was found to confirm it, so treat it as "tables imply". The general definition of "input tokens" is not the rule for the limit. Check your own numbers against the quota page and the `token_count` metrics. ([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas))
- For models launched after May 26, 2026, one limit is shared by all versions in a model lineage in a location, on global and multi-region endpoints only. Older models such as Haiku 4.5, and any direct regional endpoint, keep per-model quotas. Quotas on the global endpoint and on each multi-region endpoint are independent buckets. Filter quotas with `base_model`, for example `anthropic-claude-opus`. Adding a new model version in a lineage "doesn't require a new quota request."
- Fast mode (`"speed": "fast"`) uses separate `*-fast` buckets.
- View usage and request increases on the Google Cloud console "Quotas and system limits" page. The page warns that its token usage "might be inaccurate". Use the token counting API or `token_count` metrics instead.

Example values (QPM / input TPM / output TPM), which can change:

| Model and endpoint | QPM | Input TPM | Output TPM |
|---|---|---|---|
| Sonnet 5.5, global | 2,500 | 25,000,000 | 2,500,000 |
| Sonnet 5.5, US multi-region | 1,250 | 12,500,000 | 1,250,000 |
| Haiku 4.5, global | 2,500 | 2,500,000 | 250,000 |

([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas))

**The 429.** Google's 429 page gives the pay-as-you-go message as "Resource exhausted, please try again later." Listed causes: requests exceed allocated capacity, no Provisioned Throughput subscription, or a sharp usage increase that triggers acceleration limits. Listed fixes: use the global endpoint; retry with truncated exponential backoff (retried requests "aren't counted against your SLA error rate"); submit a Quota Increase Request; smooth traffic and ramp up gradually; subscribe to Provisioned Throughput; enable inference request metadata logs to find which seconds and models returned 429. ([error-429](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/error-code-429))

**What the pages do not say.** The 429 page does not mention Claude. The quotas page gives no 429 text and no retry advice. The status string `RESOURCE_EXHAUSTED` was seen only in forum posts and a search summary, not on an official page opened here, so do not match on it. Google's retry-strategy page lists 408, 429 and 5xx as retryable, with defaults of 5 attempts, 1.0 s initial delay, base 2, 60 s maximum delay and jitter 1. Its examples use the `google-genai` client with Gemini, not `AnthropicVertex`. ([retry-page](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/retry-strategy))

### 3.14 Networking, org policy, encryption and data governance (added 2026-11, deepening)

**Private networking.** Google's network-security overview table has a row "Claude / Anthropic on Agent Platform". It shows Yes under Public internet, Private Service Connect for Google APIs and Private Google Access. The columns for Private services access, Private Service Connect endpoint and Private Service Connect interface are blank, meaning not listed as supported. ([netsec](https://docs.cloud.google.com/vertex-ai/docs/general/netsec-overview))

**Private Service Connect (PSC) for Google APIs** is a way to reach Google APIs through a private IP address inside your network. Google's codelab for Claude uses it like this. ([psc-codelab](https://codelabs.developers.google.com/codelabs/anthropic-on-vertexai-psc))

1. A VM with no external IP.
2. A global internal IP address (`--purpose=PRIVATE_SERVICE_CONNECT`) and a forwarding rule targeting the `all-apis` bundle (`--target-google-apis-bundle=all-apis`).
3. A private DNS zone for `googleapis.com.` with an A record pointing to the PSC IP, and a wildcard CNAME `*.googleapis.com.` pointing to `googleapis.com.`.
4. The client code stays `AnthropicVertex(region=LOCATION, project_id=project_id)` with `LOCATION = "global"`. The codelab sets no base URL override and no environment variables. Private routing comes from DNS alone.

**VPC Service Controls (VPC-SC)** put a security perimeter around Google APIs. Google's page for Agent Platform says: once the API is in a perimeter, "all public internet access to your Agent Platform instance is automatically blocked". The recommended path is the restricted VIP (`199.36.153.4/30`, resolved as 199.36.153.4 to .7) with PSC for Google APIs or Private Google Access. The restricted-services list includes online inference and batch inference. The page does not mention partner models or Claude. It also says "Request and response logging isn't available with VPC Service Controls". **Not confirmed by any page:** whether Claude `rawPredict` calls work inside a perimeter. Test inside the perimeter before you promise it. ([vpc-sc](https://docs.cloud.google.com/vertex-ai/docs/general/vpc-service-controls))

**Org policy to control models.** An **organization policy** is a rule set by an administrator for all projects in an organization. ([control-access](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/control-model-access))

- Constraint `vertexai.allowedModels`. Value format `publishers/PUBLISHER/models/MODEL_NAME:ACTION`, with actions `predict`, `deploy`, `tune`. For Claude token counting with an allowlist, add `publishers/anthropic/models/count-tokens:predict`.
- Constraint `vertexai.allowedPartnerModelFeatures` controls partner features such as `web_search` and `structured_outputs`. For projects in an organization, `web_search` is denied by default until explicitly allowed (example value `publishers/anthropic/models/MODEL_NAME:web_search`). A disallowed feature fails with `HTTP 400 FAILED_PRECONDITION`.
- Limits: at most 500 allowed and denied values. An explicit deny beats an explicit allow. It is "not a per-user policy". The page has no Anthropic-only example and no gcloud command.

So "web search is supported on Vertex" (section 3.8) is true of the route, but your organization may still block it by default.

**CMEK.** **CMEK** means customer-managed encryption keys: you hold the key in Google Cloud KMS. Google's CMEK page lists Endpoint and BatchPredictionJob as supported resources. It does not mention online prediction from partner models or Claude, so support could not be confirmed either way. Setting up CMEK for Agent Platform "does not automatically configure CMEK for other Google Cloud products" (Cloud Storage, Artifact Registry and Cloud Logging need their own). Contrast: the Anthropic-managed route offers CMEK with Google Cloud KMS keys, turned on by contacting your Anthropic account representative. ([cmek](https://docs.cloud.google.com/vertex-ai/docs/general/cmek), [anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed))

**Data retention.** Anthropic's page says only "Google Cloud governs data handling" and links Google's data-governance page. That Google page does not mention Anthropic or Claude, does not cover VPC Service Controls or Access Transparency, and states abuse-monitoring and zero-data-retention rules for Google and OpenAI models. So **Claude-specific retention on Vertex could not be confirmed from either page.** Ask Google, and read your contract. Contrast: on Anthropic-managed, Anthropic is the data processor, the Claude API retention policy applies, and zero data retention is "available on request". ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [data-governance](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance), [anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed))

### 3.15 Audit logs and request-response logging (added 2026-11, deepening)

Two different logs exist. Do not confuse them.

**Cloud Audit Logs** record who called which API. The service name is `aiplatform.googleapis.com`. Admin Activity logs cannot be disabled. Data Access audit logs "are disabled by default and aren't written unless explicitly enabled." The DATA_READ category includes `endpoints.rawPredict`, `endpoints.streamRawPredict`, `publishers.models.rawPredict` and `publishers.models.streamRawPredict`, and also `endpoints.directRawPredict` and `endpoints.streamDirectRawPredict`, so Claude calls fall under Data Access logs. If you build a log filter, match `methodName` containing `RawPredict` instead of listing each name (the filter tip is team advice). The audit page gives no enable steps and does not say whether prompt or response content appears in entries. ([audit](https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging))

**How to enable Data Access audit logs (added 2026-11, fix pass).** The Cloud Logging guide explains it. They are off by default for all services except some BigQuery services. ([enable-data-access](https://docs.cloud.google.com/logging/docs/audit/configure-data-access))

*Console path:* IAM & Admin, then Audit Logs. Pick the project (or folder or organization). In the "Data Access audit logs configuration" table, select the service. On the Permission types tab, choose the log types. Save.

*API path:* read the IAM policy, edit only `auditConfigs`, write it back. For example `gcloud projects get-iam-policy PROJECT_ID > /tmp/policy.yaml`, edit the file, then `gcloud projects set-iam-policy PROJECT_ID /tmp/policy.yaml`. The page's YAML shape (its own example uses `cloudsql.googleapis.com`) is:

```yaml
auditConfigs:
- auditLogConfigs:
  - logType: DATA_WRITE
  service: cloudsql.googleapis.com
```

Applying it to Claude is the team's reading of the audit page, not an example on either page. **Learning prototype:**

```yaml
auditConfigs:
- auditLogConfigs:
  - logType: ADMIN_READ
  - logType: DATA_READ
  - logType: DATA_WRITE
  service: aiplatform.googleapis.com
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

What each part means, from the page:

- `service` is a service name or `allServices`.
- `auditLogConfigs` holds up to three entries. A `logType` you omit stays off. The values are `ADMIN_READ`, `DATA_READ` and `DATA_WRITE`. (`ADMIN_WRITE` is always on.) Claude `rawPredict` calls are in `DATA_READ` (above), so that is the one you need for "who called the model".
- `exemptedMembers` lists principals whose access is not logged.
- Changing the config needs `setIamPolicy` on the resource. Reading the entries needs `roles/logging.privateLogViewer`; `roles/editor` is not enough.
- **Where they land and cost.** Entries go to the `_Default` log bucket unless you route them elsewhere. Enabling can add Cloud Logging charges (see Cloud Logging pricing). The audit-logging and configure-data-access pages give no log-name format and no retention period. The inference metadata logging page does say the `_Default` bucket keeps entries "for the bucket's retention period, 30 days by default" (see below). Whether that applies to audit entries is not stated on the Data Access pages, so read your Cloud Logging bucket settings yourself.

To prove it works, make one Claude call and look for a `rawPredict` entry in Logs Explorer (team advice).

**Inference metadata logging (added 2026-11, fix pass).** This is the second, lighter log: token counts, latency and errors, with no prompts or responses. Claude `rawPredict` and `streamRawPredict` are supported. ([inference-metadata](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/inference-metadata-logging))

- *Console:* on the Provisioned Throughput page click "Enable" on the observability banner, or open Metrics settings, choose "Enable detailed metrics" and Save. This turns on every supported model in the project and upgrades the `_Default` log bucket. The upgrade cannot be undone, and earlier entries cannot be queried with SQL afterward.
- *REST only, no gcloud:* `setPublisherModelConfig` in `v1beta1` with `inferenceEventLoggingConfig.state` set to `ENABLED`. Project default: `POST https://aiplatform.googleapis.com/v1beta1/projects/PROJECT_ID:setPublisherModelConfig`. Per model: `.../projects/PROJECT_ID/locations/LOCATION/publishers/anthropic/models/MODEL:setPublisherModelConfig`. On the per-model call, `updateMask` is required: leaving it out replaces the entire publisher model configuration, including any request-response logging config on that model. On the project-wide call the mask is optional. The per-model URL takes the same body. LOCATION must match (`global` for global models). Read with `fetchPublisherModelConfig`. Disable with `DISABLED`. The body is shown in section 5, Part 8.
- *Precedence:* per-model setting, then project default, then off.
- *Where it lands:* Cloud Logging log `projects/PROJECT_NUMBER/logs/aiplatform.googleapis.com%2Finference_request`, also Observability Analytics and a linked BigQuery dataset. Check in Logs Explorer with `logName="projects/PROJECT_ID/logs/aiplatform.googleapis.com%2Finference_request"`. Most entries appear within 12 seconds, some take up to 5 minutes.
- *Fields include:* `method`, `requestStartTime`, `requestDuration`, `rawPredictDetails.usageMetadata`, `error`, `principal`.
- *Permissions:* `aiplatform.endpoints.setPublisherModelConfig` and `aiplatform.endpoints.fetchPublisherModelConfig`, plus `logging.buckets.get/list/update` and `logging.operations.get` for the bucket upgrade.
- *Cost and retention:* Cloud Logging ingestion and storage charges. This page gives 30 days as the default retention for the `_Default` bucket ("for the bucket's retention period, 30 days by default"), and entries are kept even after you disable it. The audit-logging and configure-data-access pages do not repeat a figure.
- *Not logged:* `countTokens`, batch inference, `predict` and cancelled requests. Failed entries lack `trafficType` and `usageMetadata`. Organization-level enablement needs your Google account team.

This is also where you can find which seconds and models returned a 429 (section 3.13).

**Request-response logging** stores the prompts and answers themselves in BigQuery. ([rr-logging](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/request-response-logging))

- Supported for partner models that use `rawPredict` or `streamRawPredict`. For Anthropic models only REST is supported.
- Enable with a POST to `...:setPublisherModelConfig` (section 5, Part 6). Check with a GET to `...:fetchPublisherModelConfig`. A `404 NOT_FOUND` means it was never configured, so logging is off by default. Changes take a few minutes.
- `samplingRate` is 0 to 1. The destination is `bq://PROJECT_ID.DATASET_NAME.TABLE_NAME`. On the global endpoint an existing dataset is required. The default table name is `request_response_logging`.
- Table columns: endpoint, deployed_model_id, logging_time, request_id, request_payload, response_payload, model, model_version, api_method, full_request, full_response, metadata, and otel_log (only with OTel logging).
- Pairs over the BigQuery 10 MB row limit are not recorded.
- The permission `aiplatform.endpoints.setPublisherModelConfig` is the one the page recommends restricting.
- No retention period is stated. It is not available with VPC Service Controls. The config API is `v1beta1`.

Inference metadata logging, the lighter third option, is described above. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))

### 3.16 The Anthropic-managed offering, in detail (added 2026-11, deepening)

Section 3.3 gave a six-row table. Anthropic's page was read in full for this deepening. ([anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed))

- **Setup.** Subscribe in Google Cloud Marketplace. Enable `claude.googleapis.com` and `anthropic-managed-claude.cloudpartnerservices.goog` with `gcloud services enable ... --project=my-project-id`. This creates a new Anthropic organization with one Default Workspace. Workspace IDs start `wrkspc_`.
- **Roles.** `roles/claude.viewer` (read-only). `roles/claude.user` (adds sending messages, counting tokens, batches, files, skills, Managed Agents). `roles/claude.admin` (adds organization-level routes and Claude Console access).
- **Client.** `pip install -U "anthropic[google_cloud]"`. The client is `AnthropicGoogleCloud` and is in beta. Model IDs are the same as the Claude API (for example `claude-haiku-4-5-20251001`, no `@`).
- **Environment variables.** `ANTHROPIC_GOOGLE_CLOUD_PROJECT` (then `GOOGLE_CLOUD_PROJECT`), `ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID`, `ANTHROPIC_GOOGLE_CLOUD_LOCATION` (default `global`), `ANTHROPIC_GOOGLE_CLOUD_BASE_URL`. The client ignores `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL`. No API keys exist for this organization.
- **Supported there but not on Vertex.** Batch processing, Files API, code execution, web fetch, advisor (beta), Agent Skills, MCP connector (beta), programmatic tool calling, Claude Managed Agents, Models API, Rate Limits API, Usage and Cost APIs, server-side fallback (beta). "Forced tool use" and "Token counting" are listed explicitly.
- **Not supported there.** API keys, MCP tunnels, memory stores in self-hosted sandboxes, pre-built self-hosted workers, linked billing.
- **Limits and billing.** Rate limits are managed by Anthropic and the Console badge shows "Custom tier". Billing goes through Marketplace in Claude Consumption Units, where 1 unit is $0.01.
- **Data residency.** Use `inference_geo: "us"` per request, with location left at `global`.
- **Logs.** The service is `claude.googleapis.com`. Data Access logs are off by default (turn on all Data Access types for that service). Admin Activity logs are always on.

**Forced `tool_choice` on Vertex is not confirmed.** The Google-managed page lists "Tool use" as supported and says nothing about forced tool use. The Anthropic-managed page lists "Forced tool use" as supported. Test it in the lab if your agent forces a tool. Per-token prices: Anthropic's page sends readers to Google's pricing page (`https://cloud.google.com/vertex-ai/generative-ai/pricing#claude-models`). It was opened on 2026-11-27 but the fetch returned only the title ("Agent Platform Pricing | Google Cloud") with the body truncated, on two attempts. So **no input, output, cache-write, cache-read or batch price for Sonnet 5.5 is verified here**. Read the live page yourself and write the date next to each figure. The only price facts we have are relative: multi-region and regional cost 10 percent more than global (section 3.6), and cache writes and reads are priced against base input (section 3.11). ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant L as Your 2.2 loop
    participant C as AnthropicVertex client
    participant G as Agent Platform endpoint (Google Cloud)
    participant M as Claude model (operated by Google)

    L->>C: messages.create(model, max_tokens, tools, messages)
    Note over C: uses your Google credentials (ADC)
    Note over C: puts the model in the URL, anthropic_version in the body
    C->>G: POST .../publishers/anthropic/models/{model}:rawPredict
    Note over G: project needs API on, model enabled, caller needs aiplatform.endpoints.predict
    G->>M: run the request
    M-->>G: response
    G-->>C: response
    C-->>L: message with stop_reason and content blocks
    Note over L: loop continues exactly as in 2.2
```

The diagram shows what the request needs. The sources (resources.md) do not say in which order Google makes its checks, so do not read an order into the note.

### What the raw request looks like

The SDK hides the wire format. cURL is a command-line tool for sending web requests. This cURL command from the docs shows it. **Learning prototype.**

```bash
curl https://aiplatform.googleapis.com/v1/projects/MY_PROJECT_ID/locations/global/publishers/anthropic/models/claude-opus-5-5:rawPredict \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d '{
    "anthropic_version": "2026-10-21",
    "messages": [{"role": "user", "content": "Hey Claude!"}],
    "max_tokens": 100
  }'
```

Not run by the content team — you will run and verify it in the lab.

Unchanged from the docs. Source: [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)

### Step by step

1. **Your loop calls `client.messages.create(...)`.** The docs show the Vertex client used with `client.messages.create(...)`, so we expect this line to be the same as in 2.2 (inference, see section 3.9). ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
2. **The request is addressed to an Agent Platform URL.** In the cURL above, the URL holds the project (`MY_PROJECT_ID`), the location (`global`) and the model (`claude-opus-5-5`). It ends in `:rawPredict`. Streaming uses `:streamRawPredict` instead. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
3. **The model is named in the URL, not in the body.** A cURL body leaves `model` out. This is the first difference from the Messages API you know. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
4. **`anthropic_version` goes in the body, not in a header.** It is set to `vertex-2023-10-16` or to the API version `2026-10-21`. This is the second difference. The SDK handles both differences for you, which is why your Python code still passes `model=` as usual. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
5. **The caller proves who it is with a Google login.** The cURL sends an access token in the `Authorization` header. For the SDK, the docs point to Application Default Credentials. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
6. **Google Cloud's requirements apply.** The API must be enabled, the model must be enabled for the project, and the caller needs `aiplatform.endpoints.predict`. Google Cloud also manages the rate limits and quotas. A **quota** is a cap on how much you may use in a period. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview), [google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude), [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
7. **The response comes back to your loop.** By the same-code inference in section 3.9 (verify it in the lab), the loop then checks `stop_reason`, runs tools and appends messages as in 2.2. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
8. **Usage is billed by Google.** It appears on the Google Cloud invoice as Agent Platform usage. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### One trap in step 5

The two login commands are not the same login. `gcloud auth print-access-token` (used by the cURL) uses the gcloud CLI's own login, not ADC. So before the cURL, run `gcloud auth login` or `gcloud init`. Before the SDK, the docs say you might need `gcloud auth application-default login`. Being logged in for one does not mean you are logged in for the other. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### Inside the client: base URL and credentials (added 2026-11, deepening)

Everything here is from the SDK source for `AnthropicVertex`. ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

**How the `region` value becomes a base URL**

| `region` | Base URL |
|---|---|
| `global` | `https://aiplatform.googleapis.com/v1` |
| `us` | `https://aiplatform.us.rep.googleapis.com/v1` |
| `eu` | `https://aiplatform.eu.rep.googleapis.com/v1` |
| anything else | `https://{region}-aiplatform.googleapis.com/v1` |

So a typo such as `"us-east"` is not rejected locally. It becomes a host name, and the failure shows up later as a network or API error. (This consequence is our reading of the table, not a doc statement.)

**How the client finds a token** (`_ensure_access_token`)

```mermaid
flowchart TD
    A[Call needs a token] --> B{access_token passed?}
    B -- yes --> Z[Use it directly]
    B -- no --> C{credentials object?}
    C -- no --> D["load_auth(project_id): Google default credentials (ADC)<br/>also returns a project ID, saved if none was set"]
    C -- yes --> E{expired or no token?}
    D --> E
    E -- yes --> F[refresh_auth]
    E -- no --> G{token present?}
    F --> G
    G -- yes --> Z
    G -- no --> H[RuntimeError]
```

1. If you passed `access_token`, it is returned as is.
2. Otherwise, if there are no credentials, the client calls `load_auth(project_id=self.project_id)`. This is where the ADC search order (section 3.10) runs. It also returns a project ID, which is saved if you set none.
3. If the credentials are expired or hold no token, the client calls `refresh_auth`.
4. If there is still no token, it raises `RuntimeError`.

The internals of `load_auth`, such as the OAuth scopes, live in a separate file that was not shown.

**Where the other pieces sit on the path**

- The **quota** check (section 3.13), the **org-policy** check (section 3.14) and the **IAM** check all happen on Google's side, after the request leaves the client. The sources do not give their order.
- **Audit logs** and **request-response logging** (section 3.15) are written by Google after the call. They are not SDK features.
- **Private Service Connect** changes only what the host name resolves to (section 3.14). The client and URL are unchanged.

---

## 5. Small working example

### Setup

- A Google Cloud project with billing, the Agent Platform API enabled, and a Claude model enabled in Model Garden. Setup steps are on Google's page. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))
- The gcloud CLI, for local development. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- A role with `aiplatform.endpoints.predict`, for example `roles/aiplatform.user`. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- Credentials: `gcloud auth application-default login`. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- Python 3.10 or later, and the SDK with the Vertex extra: `pip install -U "anthropic[vertex]"`. An **extra** is an optional set of dependencies named in square brackets. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [pypi](https://pypi.org/project/anthropic/))
- For the Bedrock branch below you also need `pip install -U "anthropic[bedrock]"`, as in 15.1. ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Content team's advice: set a billing budget alert on the project before you run anything (13.6), and delete or disable the project after the lab.

### Part 1 — one function that picks the route (learning prototype)

In your 2.2 script, the client and the model are two lines near the top: `client = anthropic.Anthropic()` and `MODEL = "claude-sonnet-5-5"`. Replace those two lines with this.

```python
import anthropic
from anthropic import AnthropicBedrockMantle, AnthropicVertex

ROUTE = "vertex"  # "direct", "bedrock" or "vertex"

def make_client_and_model(route):
    if route == "direct":
        # reads ANTHROPIC_API_KEY from the environment (topic 2.2)
        return anthropic.Anthropic(), "claude-sonnet-5-5"
    if route == "bedrock":
        # topic 15.1: AWS region, "anthropic." prefix on the model ID
        client = AnthropicBedrockMantle(aws_region="us-east-1")
        return client, "anthropic.claude-sonnet-5-5"
    if route == "vertex":
        # no API key: project, endpoint type, and your Google login
        client = AnthropicVertex(project_id="MY_PROJECT_ID", region="global")
        return client, "claude-sonnet-5-5"
    raise ValueError(f"Unknown route: {route}")

client, MODEL = make_client_and_model(ROUTE)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. The two client constructions are the docs' own lines. What we changed: we wrapped them in one function, added the direct client from 2.2, and used the Sonnet 5.5 model ID on each route where the docs samples use Opus 5.5. Sources: [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock). The one-function design is the content team's advice, not a pattern from the docs.

**What each important part does**

- `from anthropic import AnthropicVertex` — the Vertex client lives in the same `anthropic` package as the client you already use. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- `ROUTE` — one setting that chooses the route. Because the client and the model string come from one function, the three routes differ in one place.
- The `"direct"` branch is your 2.2 code, unchanged.
- The `"bedrock"` branch is your 15.1 change: `AnthropicBedrockMantle(aws_region=...)` and a model ID with the `anthropic.` prefix. ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- `AnthropicVertex(project_id=..., region=...)` — the two values this client needs. Replace `MY_PROJECT_ID` with your own project ID. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- `region="global"` — picks the global endpoint. The docs recommend it and use it in their examples. It has no 10 percent premium. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- `"claude-sonnet-5-5"` on Vertex — the plain Claude API ID, because this model is later than 4.6. It happens to be the same string as on the direct route. An older model would need the `@` form. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- `raise ValueError` — a mistyped route fails at once with a clear message, instead of silently using the wrong cloud.
- **Known simplification:** the project ID and regions are written in the code. A real service reads them from configuration (topic 1.6). The Vertex client reads `CLOUD_ML_REGION` and `ANTHROPIC_VERTEX_PROJECT_ID` (section 3.10), so Part 3 below shows a version with no values in the code. ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

### Part 2 — a check that uses a tool (learning prototype)

Keep `tools` and `run_tool` from 2.2 Part 1 as they are. Before you run the whole loop, send one request that needs a tool.

```python
TASK = ("Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow "
        "unless I have a clash.")

response = client.messages.create(
    model=MODEL,
    max_tokens=1024,
    tools=tools,  # the two tool definitions from 2.2 Part 1
    messages=[{"role": "user", "content": TASK}],
)

print("route:", ROUTE)
print("stop_reason:", response.stop_reason)
for block in response.content:
    if block.type == "tool_use":
        print("tool asked for:", block.name, block.input)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' first-request sample. What we changed: we added `tools`, used the 2.2 task text, and print the stop reason and tool calls instead of the whole message. Source: [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)

**What each important part does**

- `client.messages.create(...)` — the same call on all three routes. Only `client` and `MODEL` differ, and both came from Part 1. This is the same-code inference (section 3.9) in practice. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- `tools=tools` — the reason for this check. A plain "Hey Claude!" proves only that you can log in. It does not exercise the features an agent depends on. (Content team's advice.)
- `print("stop_reason:", ...)` — in 2.2, a response that wants a tool has `stop_reason` equal to `"tool_use"`. Write down what you actually see on Vertex. The content team did not run this, so treat the result as something to verify, not something promised.
- The `for` loop prints each `tool_use` block's `name` and `input`, as your 2.2 loop reads them.

**Then run the full loop.** Your 2.2 Part 2 loop needs no edit. It uses `client` and `MODEL`, and both now come from Part 1. Run it once per route and record what you had to change, as you did in 15.1.

**What this prototype does not do**

- It does not handle errors, retries or rate limits (topic 2.4).
- It does not prove that every feature of a larger agent works here. Check each feature against the unsupported list in section 3.8.

### Part 3 — configuration from the environment, and one-time setup (added 2026-11, deepening) (learning prototype)

Set the two variables in your shell, then build the client with no arguments.

```python
# shell first:
#   export CLOUD_ML_REGION=global
#   export ANTHROPIC_VERTEX_PROJECT_ID=MY_PROJECT_ID
#   gcloud auth application-default login
from anthropic import AnthropicVertex

client = AnthropicVertex()   # region and project come from the environment
msg = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=100,
    messages=[{"role": "user", "content": "Hey Claude!"}],
)
print(msg.stop_reason)
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

Adapted from reference code A (the docs' first request) and the SDK source. What we changed: removed the two constructor values so the client reads the environment. If `CLOUD_ML_REGION` is unset, the SDK raises `ValueError`. Sources: [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py)

One-time setup, as commands and a Terraform fragment (learning prototype). Use your own project and service account names.

```bash
gcloud services enable aiplatform.googleapis.com --project=MY_PROJECT_ID
gcloud projects add-iam-policy-binding MY_PROJECT_ID \
  --member="serviceAccount:my-app@MY_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"
```

```hcl
resource "google_project_service" "aiplatform" {
  service            = "aiplatform.googleapis.com"
  disable_on_destroy = false   # teardown must not break other workloads
}
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

The `gcloud services enable` form is the shape Anthropic shows for its own services; the `add-iam-policy-binding` shape is Google's, with `roles/aiplatform.user`. The Terraform arguments `service` and `disable_on_destroy` are from the provider docs. The IAM grant in Terraform (`google_project_iam_member`) is not shown because its argument names were not in the brief; read the provider page. Enabling the Claude model in Model Garden is a manual step. Sources: [anthropic-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed), [use-partner-models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models), [tf-service](https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_service.html.markdown)

**What each part does**

- `AnthropicVertex()` with no arguments — region from `CLOUD_ML_REGION`, project from `ANTHROPIC_VERTEX_PROJECT_ID`, token from ADC.
- `disable_on_destroy = false` — the API stays enabled after `terraform destroy`. This is also the default when unset.
- A service account gets only `roles/aiplatform.user`, on one project (content team's advice).

### Part 4 — retry with backoff for 429 and 5xx (added 2026-11, deepening) (learning prototype)

Google's defaults (5 attempts, 1 s start, base 2, 60 s cap, jitter) are for the `google-genai` client. This wrapper borrows the numbers for the Anthropic client. That choice is the content team's advice, not a doc statement.

```python
import random
import time

RETRYABLE = {408, 429, 500, 502, 503, 504}

def call_with_retry(make_call, attempts=5, first=1.0, cap=60.0):
    for i in range(attempts):
        try:
            return make_call()
        except Exception as exc:
            status = getattr(exc, "status_code", None)  # verify in the lab
            if status not in RETRYABLE or i == attempts - 1:
                raise
            delay = min(cap, first * 2 ** i) * random.uniform(0.5, 1.0)
            time.sleep(delay)

reply = call_with_retry(lambda: client.messages.create(
    model=MODEL, max_tokens=100,
    messages=[{"role": "user", "content": "Hey Claude!"}]))
```

Not run by the content team — you will run and verify it in the lab.

New code, not from the docs. Two items are unverified: that the SDK's error object carries `status_code`, and which exact 5xx codes your errors use. Google's retry page names 408, 429 and "5xx" only. Print one real error in the lab and fix the check. Print one real 429 and check whether the body names the quota; no page opened confirms it does (section 3.13). Smooth the load too: retries alone do not fix a quota that is too small (section 3.13). Source for the status list and defaults: [retry-page](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/retry-strategy)

### Part 5 — count tokens and one batch record (added 2026-11, deepening) (learning prototype)

Count tokens before a big call (reference code D; the curl block came through a processed fetch, so treat exact header text as approximately copied and test it):

```bash
curl -X POST \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d @request.json \
  "https://LOCATION-aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/LOCATION/publishers/anthropic/models/count-tokens:rawPredict"
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

`request.json` is the body shown on the page: a `model` field and a `messages` array.

```json
{
  "model": "MODEL",
  "messages": [
    {"role": "user", "content": "how many tokens are in this request?"}
  ]
}
```

Replace `MODEL` with a model ID. The page says the response is `{ "input_tokens": 14 }`.

**Global caveat.** The URL above shows the `LOCATION-aiplatform.googleapis.com` form. For `global`, use the host `aiplatform.googleapis.com` (no prefix) and keep `/locations/global/` in the path, as Google's "Specify the global endpoint" section describes (section 3.12). For example: `https://aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/global/publishers/anthropic/models/count-tokens:rawPredict`. The count-tokens page does not show this exact URL, so test it.

Sources: [google-count](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/count-tokens), [use-partner-models](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/use-partner-models#global)

One line of a batch input file (reference code F). A JSONL file holds one such object per line, with no line breaks inside the object:

```json
{"custom_id": "request-1", "request": {"messages": [{"role": "user", "content": "Hello!"}], "anthropic_version": "vertex-2023-10-16", "max_tokens": 50}}
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

Source: [google-batch](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/batch). The same-line layout is the usual JSONL convention, not stated on the page. Note that `anthropic_version` is in the body, as on the live route, and `model` is not in it. The model goes in the job's `"model": "publishers/anthropic/models/MODEL"` field.

### Part 6 — turn on request-response logging (added 2026-11, deepening) (learning prototype)

```bash
curl -X POST \
     -H "Authorization: Bearer $(gcloud auth print-access-token)" \
     -H "Content-Type: application/json; charset=utf-8" \
     -d @request.json \
     "https://ENDPOINT_PREFIXaiplatform.googleapis.com/v1beta1/projects/PROJECT_ID/locations/LOCATION/publishers/anthropic/models/MODEL:setPublisherModelConfig"
```

with `request.json`:

```json
{"publisherModelConfig": {"loggingConfig": {
  "enabled": true,
  "samplingRate": 0.1,
  "bigqueryDestination": {"outputUri": "bq://PROJECT_ID.DATASET_NAME.TABLE_NAME"},
  "enableOtelLogging": true}}}
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

Adapted from the page's own sample. We replaced `SAMPLING_RATE` with 0.1 (any value from 0 to 1 is allowed) and wrote the destination in the page's `bq://PROJECT_ID.DATASET_NAME.TABLE_NAME` form. `ENDPOINT_PREFIX` is the region plus a hyphen, blank for global. On the global endpoint the dataset must already exist. The table stores full prompts and responses, so decide who may read it first. Check the setting with a GET to `...:fetchPublisherModelConfig`; `404 NOT_FOUND` means never configured. It is not available with VPC Service Controls. Source: [rr-logging](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/request-response-logging)

### Part 8 — turn on inference metadata logging (added 2026-11, deepening) (learning prototype)

Reference code G. Send this body with a POST to the project-wide URL `https://aiplatform.googleapis.com/v1beta1/projects/PROJECT_ID:setPublisherModelConfig`, or to the per-model URL `https://aiplatform.googleapis.com/v1beta1/projects/PROJECT_ID/locations/LOCATION/publishers/anthropic/models/MODEL:setPublisherModelConfig`.

```json
{"publisherModelConfig": {"inferenceEventLoggingConfig": {"state": "ENABLED"}}, "updateMask": "inferenceEventLoggingConfig"}
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

The per-model URL takes the same body, and there `updateMask` is required. Without it the whole model config is replaced, including any request-response logging config (Part 6). The project-wide call does not require `updateMask`. Use `"state": "DISABLED"` to turn it off. The body was assembled from fragments quoted by a processed fetch of the page, so compare it with the live page. Add the `Authorization` and `Content-Type` headers as in Part 6. Source: [inference-metadata](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/inference-metadata-logging)

### Part 7 — caching and thinking request bodies (added 2026-11, deepening) (learning prototype)

Two raw body fragments for the Vertex route, with `anthropic_version` and `max_tokens` as in section 4. Automatic caching with a one-hour TTL, and adaptive thinking with visible summaries:

```json
{"anthropic_version": "2026-10-21", "max_tokens": 2048,
 "cache_control": {"type": "ephemeral", "ttl": "1h"},
 "thinking": {"type": "adaptive", "display": "summarized"},
 "messages": [{"role": "user", "content": "LONG_SHARED_PREFIX ... question"}]}
```

Not run by the content team; not exercised in the lab — test in your own project before relying on it.

Combination, not copied. The top-level `cache_control` form and `ttl` inside it come from the caching pages; whether the one-hour TTL combines with the top-level form in one body is not stated, so test it. After the call, read `cache_creation_input_tokens` and `cache_read_input_tokens`. If both are zero, check the minimum length for your model (section 3.11): there is no error for a prompt that is too short. Sources: [google-caching](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/prompt-caching), [anthropic-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)

---

## 6. Real-world use

**One place for the route.** Production code keeps the client and model string behind one configuration function, as in Part 1. Then a route change is a configuration change, and the loop is not touched. (Content team's advice.)

**Identity instead of keys.** There is no Anthropic organization on this route. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)) We infer there is no Anthropic API key to store or rotate, because the setup asks only for Google Cloud credentials and an IAM role that includes `aiplatform.endpoints.predict` (team inference). ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Endpoint choice is a data-residency decision.** **Data residency** means a rule about which geography data may be processed in. The global endpoint may run the request in any region with capacity. A multi-region endpoint (`"us"` or `"eu"`) stays in that geography. A regional endpoint stays in one region. The stricter choices cost 10 percent more on Claude 4.5 and later models, and regional endpoints do not serve models newer than Sonnet 4.6. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Logging.** To log prompts and completions, use Agent Platform's request-response logging service. Anthropic recommends keeping at least the last 30 days of logs. Turning it on gives neither Google nor Anthropic access to your content. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) Google's page also offers inference metadata logging: token counts, latency and errors, with no prompts or responses. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))

**Compliance.** FedRAMP High is a US government security authorization level. We only note that Google's page says Claude on Agent Platform meets FedRAMP High requirements and runs within the Google Cloud FedRAMP High authorization boundary. We make no other claim about it. Topic 15.3 covers compliance work. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))

**Limits and sizes.** Rate limits and quotas are managed by Google Cloud, not Anthropic. Agent Platform limits request payloads to 30 MB. The context window is 1M tokens for the listed newer models (including Sonnet 5.5, Opus 5.5 and Haiku 5.5) and 200k for other models. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Model lifecycle.** Google sets the model lifecycle dates on this route. They can differ from the Claude API schedule. A team on Vertex tracks Google's dates. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**No model listing.** You cannot list the models enabled for your project with gcloud or the API. `gcloud ai model-garden models list` shows the public catalogue only. The Models API is also on the unsupported list. So the check is manual: the Model Garden model card. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude), [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Pricing models.** Pay as you go, or fixed-fee provisioned throughput. Provisioned throughput needs a regional endpoint. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude), [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### A production checklist for the Vertex route (added 2026-11, deepening)

Each line points to the section with the facts. Items marked "team advice" are not doc statements.

1. **Identity.** Attach a service account to the workload and give it only `roles/aiplatform.user` on one project. No key files (section 3.10; the last part is team advice). Test that `AnthropicVertex()` finds it on your host, because no page confirms this for this client.
2. **Config.** Region and project from `CLOUD_ML_REGION` and `ANTHROPIC_VERTEX_PROJECT_ID`, model string from one function (Parts 1 and 3).
3. **Setup as code.** `google_project_service` with `disable_on_destroy = false` and one IAM member grant. Model enablement stays manual (section 3.10).
4. **Capacity.** Know your quota names and values on the quotas page. Retry 429 and 5xx with capped backoff and jitter, smooth traffic, request increases early (section 3.13, Part 4). Use the global endpoint unless a rule forbids it.
5. **Cost.** Count tokens with the free endpoint. Use caching for long shared prefixes and remember the minimum lengths (sections 3.11 and 3.12). A billing budget alert on the project (team advice).
6. **Audit.** Turn on Data Access audit logs if you must see who called the model: Audit Logs page or an `auditConfigs` entry for `aiplatform.googleapis.com` with `DATA_READ`, then check Logs Explorer for a `rawPredict` entry (section 3.15). Expect Cloud Logging charges and read the `_Default` bucket retention yourself. Inference metadata logging (token counts, latency, errors, no prompts) is the lighter option. Turn on request-response logging only after deciding who may read the BigQuery table (sections 3.15; the second half is team advice).
7. **Network.** If traffic must stay private, use PSC for Google APIs plus private DNS. Do not promise VPC Service Controls for Claude until you have tested it inside a perimeter (section 3.14).
8. **Governance.** Use `vertexai.allowedModels` to limit models, and know that `web_search` is denied by default in an organization until allowed (section 3.14).
9. **Data terms.** Claude retention on Vertex and CMEK for online prediction could not be confirmed from the pages. Get written answers before a regulated launch (section 3.14; topic 15.3).

### The three-route comparison

This table is the skeleton of your one-page comparison. Every cell names its source. Direct-route cells are sourced from Anthropic's API overview and rate-limits pages. Where a fact is not in resources.md, the cell says so and you check the docs in the lab. Short names: [api-overview](https://platform.claude.com/docs/en/api/overview), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits).

| | Direct Claude API | Amazon Bedrock (15.1) | Google Cloud Vertex AI |
|---|---|---|---|
| Python client | `anthropic.Anthropic()` (2.2 lesson) | `AnthropicBedrockMantle(aws_region="us-east-1")` ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | `AnthropicVertex(project_id=..., region=...)` ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Install | `pip install anthropic` (team note; the API overview page does not show the install command, so confirm it on [pypi](https://pypi.org/project/anthropic/)) | `pip install -U "anthropic[bedrock]"` ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | `pip install -U "anthropic[vertex]"` ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Auth | A Claude Console account and an API key (or a Workload Identity Federation rule); `ANTHROPIC_API_KEY` is the 2.2 setup ([api-overview](https://platform.claude.com/docs/en/api/overview)) | Bedrock service role, IAM assumed role, or bearer token `AWS_BEARER_TOKEN_BEDROCK` ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Google login (ADC) plus a role with `aiplatform.endpoints.predict`; no Anthropic key ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Endpoint | `https://api.anthropic.com`, `POST /v1/messages` ([api-overview](https://platform.claude.com/docs/en/api/overview)) | `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages` ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Agent Platform URL ending in `:rawPredict` ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Model ID form | `claude-sonnet-5-5` (2.2 lesson) | `anthropic.` prefix, e.g. `anthropic.claude-opus-5-5` ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Plain ID for 4.6 and later; `@date` for earlier, e.g. `claude-haiku-4-5@20251001` ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Region and residency | Available in many countries and regions; the supported-regions page was not opened, so check it. `inference_geo` values `"us"` and `"global"` share one rate-limit pool ([api-overview](https://platform.claude.com/docs/en/api/overview), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) | Regional endpoints cost 10 percent more than global ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Global, multi-region (`us`, `eu`) or regional; the last two cost 10 percent more on 4.5 and later ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Billing | Anthropic billing and support ([api-overview](https://platform.claude.com/docs/en/api/overview)) | AWS (15.1) | Google Cloud invoice, as Agent Platform usage ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Who sets quotas | Anthropic, per organization by usage tier, with requests-per-minute and token limits per model; workspaces can set lower limits ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) | Default 2 million input tokens per minute ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Google Cloud, not Anthropic ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Web search tool | see note below | Not supported ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Supported ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Other unsupported features | see note below | The same list as Vertex (section 3.8), plus web search ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | The list in section 3.8 ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Logging | `request-id` and `anthropic-organization-id` response headers; Console Usage page shows token and request charts ([api-overview](https://platform.claude.com/docs/en/api/overview), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) | CloudWatch and CloudTrail ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Agent Platform request-response logging ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |

**Note on the direct column.** The two cloud pages list what is "not supported" compared with the Claude API. That implies those features exist on the direct route. This is a reading of the cloud pages, not a statement taken from a direct-API page. The direct-route cells for client, model ID and `ANTHROPIC_API_KEY` come from the 2.2 lesson. The other direct cells come from the two Anthropic pages named above. Direct pricing and the supported-regions page were not opened.

**More rows for the one-page comparison (added 2026-11, deepening).** Bedrock cells are left "see 15.1" where this topic's sources did not cover them.

| | Direct Claude API | Amazon Bedrock (15.1) | Google Cloud Vertex AI |
|---|---|---|---|
| Organization model | Claude Console organization with workspaces ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) | AWS account (15.1) | No Anthropic organization ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)) |
| Quota unit and where to see it | RPM, ITPM, OTPM per model; `platform.claude.com/usage/limits` ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) | see 15.1 | QPM and TPM per base model; console "Quotas and system limits" page ([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas)) |
| Batch option | Message Batches API (the cloud pages list it as unsupported on both clouds) | not supported in the mantle route ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Google's own batch prediction job; no global endpoint ([google-batch](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/batch)) |
| Audit log | `request-id` header, Console Usage page | CloudTrail ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | Cloud Audit Logs, service `aiplatform.googleapis.com`; Data Access logs off by default ([audit](https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging)) |
| Forced `tool_choice` | not checked for these pages | see 15.1 | not confirmed ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |
| Request size limit | 128 MB for Messages ([api-overview](https://platform.claude.com/docs/en/api/overview)) | see 15.1 | 30 MB ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed)) |

---

## 7. Limits, alternatives and trade-offs

**Limits of the Vertex route**

- **A feature gap.** An agent that depends on the Files API, web fetch, code execution, the MCP connector, Agent Skills, Message Batches or the `fallbacks` parameter cannot simply be re-pointed. It must be redesigned. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **Newer models and regional endpoints do not mix.** Regional endpoints serve Sonnet 4.6 and earlier only. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **Residency costs more.** Multi-region and regional endpoints carry a 10 percent premium on Claude 4.5 and later. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **No Usage and Cost API, no Admin API, no Models API.** Usage shows up on the Google Cloud invoice instead. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **You cannot list enabled models from code.** ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))
- **A 30 MB request payload limit.** ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- **Different dates.** Google's model lifecycle dates can differ from the Claude API schedule. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Direct Claude API | The features that both cloud pages list as missing (see the note under the table in section 6). | Needs an Anthropic API key (2.2 lesson). Identity and billing sit outside your cloud account. |
| Amazon Bedrock (15.1) | Identity, billing and logs inside AWS. ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) | The same feature gap as Vertex, and web search is also unsupported. ([bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) |
| Google's Anthropic-managed offering | Still a Google Cloud project and Google Cloud Marketplace billing, but Anthropic operates the Claude API and manages the rate limits. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)) | Needs a new Anthropic organization and different IAM roles (`roles/claude.admin`, `roles/claude.user`, `roles/claude.viewer`). Its feature list is in section 3.16: it adds Files API, code execution, web fetch, batch and Managed Agents, but has no API keys, no MCP tunnels and no linked billing, and its client is in beta. |

**More limits and trade-offs (added 2026-11, deepening)**

- **Quota is yours to manage.** Defaults are per model and location (section 3.13). The quota page's own token usage "might be inaccurate". Growth needs a Quota Increase Request or Provisioned Throughput, and Provisioned Throughput is not supported on global or multi-region endpoints, so firm capacity conflicts with the recommended endpoint. ([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas), [use-partner-models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models))
- **The SDK defaults to regional.** The Agent Platform SDK defaults to regional, so set location to `global` yourself. The `constraints/gcp.restrictEndpointUsage` org policy can block global endpoint requests. Multi-region endpoints support Claude 4.7 and later. ([use-partner-models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models))
- **A prohibited reseller blocks the terms.** A reseller that Anthropic prohibits blocks accepting Terms of Service. ([use-partner-models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models))
- **Batch has its own limits.** No global endpoint, 4 concurrent requests per project by default, no confirmed discount (section 3.12).
- **Private networking is partly unproven.** PSC for Google APIs has a codelab. VPC Service Controls, CMEK for online prediction and Claude-specific retention are not confirmed by any page opened (section 3.14).
- **Cache isolation wording differs between two vendors' pages** (section 3.11).
- **Logging has trade-offs.** Request-response logging stores full prompts, drops pairs over the BigQuery 10 MB row limit, and does not work under VPC Service Controls (section 3.15).
- **Org policy is blunt.** It is "not a per-user policy" and can fail a call with `HTTP 400 FAILED_PRECONDITION` (section 3.14).
- **When the Anthropic-managed route is better.** You want Files API, batch, code execution or web fetch while keeping Marketplace billing and a Google Cloud project, and you accept a new Anthropic organization, a beta client, Anthropic-managed rate limits and Anthropic as data processor (section 3.16).

**A decision rule (content team's judgement, not from the docs)**

- Choose a cloud route when identity, billing, logging or data residency must stay inside that cloud.
- Choose the cloud your organisation already runs on. Between Bedrock and Vertex the sources show near-identical feature gaps; web search is the one listed difference.
- Choose the direct API when you need a feature on the unsupported list.

**When not to use the Vertex route**

- Your agent needs a feature on the unsupported list and there is no client-side replacement. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- You must keep data in one single region and you need a model newer than Sonnet 4.6. Regional endpoints do not serve it. A multi-region endpoint keeps data in a geography, not in one region. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))
- Your organisation has no Google Cloud presence. Adding a second cloud just for this adds accounts, identities and bills to manage. (Content team's judgement.)

---

## 8. Common mistakes

The content team did not verify the exact error text for any of these. When you hit one in the lab, paste the real message into your notes.

**1. Leaving the Bedrock model ID in place**

- *How to spot it:* the model string on the Vertex route starts with `anthropic.`.
- *How to fix it:* on Vertex, use the plain ID for Claude 4.6 and later, for example `claude-sonnet-5-5`. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**2. Using the direct-API ID for an older model**

- *How to spot it:* an ID such as `claude-haiku-4-5-20251001`, with a hyphen before the date, on the Vertex route.
- *How to fix it:* models earlier than 4.6 take an `@` before the snapshot date: `claude-haiku-4-5@20251001`. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**3. A new model on a regional endpoint**

- *How to spot it:* `region` is a single region such as `"us-east5"` and the model is newer than Sonnet 4.6.
- *How to fix it:* use `"global"`, `"us"` or `"eu"`. Regional endpoints serve Sonnet 4.6 and earlier only. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**4. The model is not enabled for the project**

- *How to spot it:* the call fails although login and permissions are fine. In Model Garden, the model card shows "Enable" or "Request access".
- *How to fix it:* enable the model for the project in Model Garden. An enabled model shows "View code" or "Open notebook". Do not look for a command to list enabled models; there is none. ([google-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude))

**5. Mixing up the two gcloud logins**

- *How to spot it:* the cURL works and the SDK does not, or the other way round.
- *How to fix it:* the SDK may need `gcloud auth application-default login`. The cURL's `gcloud auth print-access-token` needs `gcloud auth login` or `gcloud init`. Run the one that matches what you are using. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**6. Missing permission or API not enabled**

- *How to spot it:* the caller's role does not include `aiplatform.endpoints.predict`, or the project's API list does not show `aiplatform.googleapis.com` as enabled.
- *How to fix it:* grant a role that includes the permission, for example `roles/aiplatform.user`, and enable the Agent Platform API. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

**7. Looking for an Anthropic API key**

- *How to spot it:* time spent setting `ANTHROPIC_API_KEY`, or creating an Anthropic organization, for the Vertex route.
- *How to fix it:* there is no Anthropic organization on this route ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview)), and we infer no API key is needed either (team inference: the setup asks only for Google Cloud credentials and an IAM role). Fix the Google login and the IAM role instead. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**8. Using the wrong Google client**

- *How to spot it:* the code uses `AnthropicGoogleCloud`, or the host is `claude.googleapis.com`.
- *How to fix it:* that is the Anthropic-managed offering. For the Vertex route, the client name contains `Vertex`. ([overview](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview))

**9. Putting `model` in a cURL body, or the version in a header**

- *How to spot it:* a raw request copied from a direct-API example, with `"model"` in the body and an `anthropic-version` header.
- *How to fix it:* on this route the model is in the URL and `anthropic_version` is in the body. The SDK does this for you. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**10. Testing only with "Hey Claude!"**

- *How to spot it:* the route is declared working after one plain text reply. Feature gaps appear later, in production.
- *How to fix it:* test with a call that uses tools, then check every feature your agent uses against the unsupported list. (Content team's advice; the list is from [google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed).)

**11. Assuming Bedrock and Vertex have the same gap**

- *How to spot it:* a comparison that copies one cloud's list into the other column.
- *How to fix it:* compare the two lists line by line. Web search is listed as supported on Vertex and as not supported on Bedrock. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed), [bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**12. Relying on the `fallbacks` parameter**

- *How to spot it:* a request that passes `fallbacks` on this route.
- *How to fix it:* it is not supported here. Use the client-side fallback pattern. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

**13. Paying the premium without needing it**

- *How to spot it:* `region` is `"us"`, `"eu"` or a single region, and no one can name the residency rule that requires it.
- *How to fix it:* use `"global"` unless a residency rule or provisioned throughput requires otherwise. ([google-managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed))

### More mistakes (added 2026-11, deepening)

The error text for these was also not captured by the content team, except where quoted from Google's pages.

**14. A service account key file on a server**

- *How to spot it:* `GOOGLE_APPLICATION_CREDENTIALS` points at a JSON key in a container image or repository.
- *How to fix it:* attach a service account to the workload and let ADC find it through the metadata server. Google says keys "create a security risk and are not recommended". ([adc-page](https://docs.cloud.google.com/docs/authentication/application-default-credentials))

**15. Client built with no region**

- *How to spot it:* `ValueError` when constructing `AnthropicVertex()`, or an empty `CLOUD_ML_REGION`.
- *How to fix it:* pass `region=` or set `CLOUD_ML_REGION` to a non-empty value such as `global`. ([sdk-vertex-source](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py))

**16. Expecting a cache hit on a short prompt**

- *How to spot it:* `cache_creation_input_tokens` and `cache_read_input_tokens` stay 0 and there is no error.
- *How to fix it:* check the minimum length for your model (512 to 4,096 tokens, section 3.11) and lengthen the shared prefix. ([anthropic-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**17. Sending `budget_tokens` to a Claude 5.5 model**

- *How to spot it:* a 400 error on a request with `thinking: {"type": "enabled", "budget_tokens": ...}`.
- *How to fix it:* omit `thinking` (adaptive is the default on these models) or send `{"type": "adaptive"}`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**18. Thinking text missing from a Claude 5 reply**

- *How to spot it:* thinking blocks are present but empty of text.
- *How to fix it:* `display` defaults to `"omitted"` on Claude 5 models. Send `"display": "summarized"`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**19. Token counting blocked by an allowlist**

- *How to spot it:* the count-tokens call fails after an `vertexai.allowedModels` policy was added.
- *How to fix it:* also allow `publishers/anthropic/models/count-tokens:predict`. ([control-access](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/control-model-access))

**20. Web search fails with 400 FAILED_PRECONDITION**

- *How to spot it:* a request that uses the web search tool fails, though the route lists it as supported.
- *How to fix it:* in an organization, `web_search` is denied by default. Allow it in `vertexai.allowedPartnerModelFeatures`, for example `publishers/anthropic/models/MODEL_NAME:web_search`. ([control-access](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/control-model-access))

**21. Treating "Batches not supported" as "no batch"**

- *How to spot it:* a design that drops offline batch work because the unsupported list names the Message Batches API.
- *How to fix it:* use Google's batch prediction job (section 3.12). It does not support the global endpoint, and the job and its table must be in the same region. ([google-batch](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/batch))

**22. Retrying a 429 at full speed**

- *How to spot it:* a loop that retries at once, and the 429 rate grows.
- *How to fix it:* truncated exponential backoff with jitter, smoother traffic, the global endpoint, or a quota increase (section 3.13, Part 4). ([error-429](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/error-code-429))

**23. Believing Data Access audit logs are on**

- *How to spot it:* no `rawPredict` entries in Logs Explorer for `aiplatform.googleapis.com`.
- *How to fix it:* they are disabled by default; enable them. Admin Activity logs are always on. ([audit](https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging)) To enable: IAM & Admin, Audit Logs, select `aiplatform.googleapis.com`, tick Data Read (and others you need), Save. Or add an `auditConfigs` block with `service: aiplatform.googleapis.com` and `logType: DATA_READ` to the project IAM policy (section 3.15). Also check that the reader has `roles/logging.privateLogViewer`; `roles/editor` is not enough. ([enable-data-access](https://docs.cloud.google.com/logging/docs/audit/configure-data-access))

**24. Request-response logging that nobody governs**

- *How to spot it:* the BigQuery table of prompts and responses is readable by a wide group, or `setPublisherModelConfig` permission is broad.
- *How to fix it:* restrict `aiplatform.endpoints.setPublisherModelConfig` and the dataset (the page recommends the first). Decide access before enabling. ([rr-logging](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/request-response-logging))

**25. Promising a private design that was never tested**

- *How to spot it:* a design that puts Claude inside a VPC Service Controls perimeter with request-response logging.
- *How to fix it:* request-response logging is not available with VPC-SC, and no page confirms `rawPredict` works in a perimeter. Test first. ([vpc-sc](https://docs.cloud.google.com/vertex-ai/docs/general/vpc-service-controls))

**26. Terraform destroy that disables a shared API**

- *How to spot it:* other workloads in the project fail after `terraform destroy`.
- *How to fix it:* keep `disable_on_destroy = false` unless the configuration manages the `google_project` itself. ([tf-service](https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_service.html.markdown))

**27. Mixing `google_project_iam_binding` and `google_project_iam_member` on one role**

- *How to spot it:* members added elsewhere are removed on apply (our reading of "authoritative"; confirm in a plan output).
- *How to fix it:* binding is authoritative for the role, member is not. Combine them only if they do not grant the same role. ([tf-iam](https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_iam.html.markdown))

**28. Leaving cache write tokens out of the input TPM estimate, or counting cache reads (corrected 2026-11-27)**

- *How to spot it:* either your estimate of input tokens per minute is under the quota yet 429s appear (with caching on, `cache_creation_input_tokens` is large and you summed only `input_tokens`), or you think you are near the quota because you added `cache_read_input_tokens`.
- *How to fix it:* the quota tables label the limit "uncached and cache write". So compare `input_tokens` + `cache_creation_input_tokens` with the Input TPM quota, and leave `cache_read_input_tokens` out. This is the "tables imply" reading (section 3.13), not a single stated sentence. The page also warns its own token usage "might be inaccurate", so use the token counting API or `token_count` metrics. ([quotas-page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 2.2 loop now runs on Vertex. Which lines of your code changed, and which did not? Then say what the SDK changed for you underneath: where does the model name travel, where does the version string travel, and what does the URL end in?
2. A call from a new Google Cloud project fails. Name the four things that must be true of the project and the caller before any call works, and say how you would check each one. Include the difference between the two gcloud login commands.
3. A teammate says: "Bedrock and Vertex are the same thing with different logos, and both are just the direct API in a cloud." Correct this using at least four rows of the three-route comparison. Then give one situation where you would pick each route, and one situation where the Vertex route is the wrong choice.

**More prompts (added 2026-11, deepening)**

4. Your service runs on Cloud Run. Describe, in order, how `AnthropicVertex()` ends up with a token, naming the ADC search order and the client's own steps. Say which part is documented and which part is only an inference. Why is a key file the wrong answer?
5. A 429 appears at peak. List the causes and fixes Google gives, say what you would read in the error body, and say what the pages do not tell you. Why does retrying alone not fix a quota that is too small?
6. A bank wants Claude on Vertex with no public internet, a record of every caller, a ban on web search, and encryption with its own keys. For each of the four, say what you can do and what the pages confirm. Then name what could not be verified (VPC-SC with `rawPredict`, CMEK for online prediction, Claude retention) and how you would close each gap.
7. Explain the two Google offerings back to a colleague: name five differences (client, host, organization, quota owner, retention, features). Then say when you would pick Anthropic-managed even though it needs a new Anthropic organization.

---

## 10. Sources

All taken from this topic's `resources.md` (the content team's source notes for this topic).

- Claude Models on Google Cloud (Google managed) — https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed
- Claude Models on Google Cloud (overview) — https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview
- Anthropic Claude models on Agent Platform (Google) — https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude
- Claude in Amazon Bedrock — https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- anthropic on PyPI — https://pypi.org/project/anthropic/ (version 2.14.0, Python 3.10 or later, checked 2026-11-25)
- Claude API overview (direct route) — https://platform.claude.com/docs/en/api/overview
- Rate limits (direct route) — https://platform.claude.com/docs/en/api/rate-limits

Added in the 2026-11 deepening pass (all from resources.md):

- Claude Models on Google Cloud (Anthropic managed), read in full — https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed
- Use partner models (Google) — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models
- Application Default Credentials — https://docs.cloud.google.com/docs/authentication/application-default-credentials
- `AnthropicVertex` SDK source — https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/lib/vertex/_client.py
- Terraform `google_project_service` — https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_service.html.markdown
- Terraform `google_project_iam` — https://raw.githubusercontent.com/hashicorp/terraform-provider-google/main/website/docs/r/google_project_iam.html.markdown
- Network security overview — https://docs.cloud.google.com/vertex-ai/docs/general/netsec-overview
- Claude over Private Service Connect codelab — https://codelabs.developers.google.com/codelabs/anthropic-on-vertexai-psc
- VPC Service Controls for Agent Platform — https://docs.cloud.google.com/vertex-ai/docs/general/vpc-service-controls
- Control model access (org policy) — https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/control-model-access
- CMEK — https://docs.cloud.google.com/vertex-ai/docs/general/cmek
- Data governance — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance
- Prompt caching (Google) — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/prompt-caching
- Prompt caching (Anthropic) — https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Thinking — https://platform.claude.com/docs/en/build-with-claude/thinking
- Token counting (Google) — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/count-tokens
- Token counting (Anthropic) — https://platform.claude.com/docs/en/build-with-claude/token-counting
- Batch prediction (Google) — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/batch
- Quotas for Claude (Google) — https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude/quotas
- 429 errors — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/error-code-429
- Retry strategy — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/retry-strategy
- Audit logging — https://docs.cloud.google.com/vertex-ai/docs/general/audit-logging
- Request-response logging — https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/request-response-logging

Added in the 2026-11 fix pass (from resources.md facts 47, 55 to 58):

- Workload Identity Federation for GKE (concepts) — https://docs.cloud.google.com/kubernetes-engine/docs/concepts/workload-identity
- Enable Data Access audit logs (Cloud Logging) — https://docs.cloud.google.com/logging/docs/audit/configure-data-access
- Inference metadata logging — https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/inference-metadata-logging
- Use partner models, global endpoint section — https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/use-partner-models#global

Short names (fix pass additions: gke-wif, enable-data-access, inference-metadata) used in the text: adc-page, sdk-vertex-source, tf-service, tf-iam, netsec, psc-codelab, vpc-sc, control-access, cmek, data-governance, google-caching, anthropic-caching, thinking, google-count, anthropic-count, google-batch, quotas-page, error-429, retry-page, audit, rr-logging, use-partner-models, anthropic-managed map to the URLs above.

**Not verified by the content team — check in the lab before relying on it**

- No code in this lesson was run. The 2.2 loop was not executed on Google Cloud.
- The exact error text for each mistake in section 8 was not captured, apart from quotes from Google's pages.
- Whether forced `tool_choice` (`any` or `tool`) returns a 400 for Sonnet 5.5 on Vertex, as 2.2 notes for the direct API, was not checked, and the docs do not say either way.
- Google's pricing page was opened on 2026-11-27 but its body could not be read (title only, two attempts). No per-token price and no batch discount is verified here.
- Direct-API pricing, the supported-regions page and the `pip install anthropic` command on a docs page were not opened.
- Whether Claude `rawPredict` works inside a VPC Service Controls perimeter, and what the blank PSC columns mean beyond "not listed".
- CMEK for Claude online prediction on Vertex, and Claude-specific data retention on Vertex.
- The GKE how-to commands for enabling Workload Identity Federation (separate Google pages, not opened). Whether `AnthropicVertex` finds the Pod's identity on Cloud Run or GKE is an inference from the SDK source; Google's GKE page does not mention Claude.
- Whether the 30-day `_Default` retention (stated on the inference metadata logging page) also applies to audit entries; the Data Access pages do not state retention for audit entries.
- Whether `RESOURCE_EXHAUSTED` and the quota name appear in Claude 429 bodies, per an official page.
- Terraform for Marketplace enablement of a Claude model. The Terraform registry pages returned empty, so provider GitHub docs were used.
- The last 55,417 characters of Anthropic's prompt-caching page were not read, and the "organization only" vs "unique to your project" cache wording is unreconciled.
- Whether the SDK's error object has a `status_code` attribute (Part 4).
- Confirm that `claude-sonnet-5-5` is enabled in your project and offered on your endpoint before you run.
