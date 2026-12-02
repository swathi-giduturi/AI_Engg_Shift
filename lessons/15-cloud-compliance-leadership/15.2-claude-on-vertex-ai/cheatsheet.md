# Cheat sheet 15.2 — Claude on Google Cloud Vertex AI

**What it is:** running Claude through a Google Cloud project (Google-managed route, `AnthropicVertex` client) with Google identity, billing and quotas instead of an Anthropic key. Maturity: the route is **Established**; the details (names, model lists, feature gaps) are **Emerging**, so re-check the docs. Code in the lesson was **not run by the content team**; verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Route | Path a request takes to Claude: direct API, Bedrock, or Vertex |
| Vertex AI / Agent Platform | Same product. Google's pages say Agent Platform; SDK names and URLs still say Vertex |
| Google managed | Google operates Claude; `AnthropicVertex`; no Anthropic org; Google sets rate limits |
| Anthropic managed | Anthropic operates the API; `AnthropicGoogleCloud`; `claude.googleapis.com`; new Anthropic org |
| Model Garden | Google's model catalogue; where you enable Claude per project (Marketplace entitlement) |
| IAM role / permission | Role = bundle of permissions; need `aiplatform.endpoints.predict` |
| ADC | Application Default Credentials: the Google login the SDK uses |
| Endpoint type | Chosen by `region`: global, multi-region (`us`/`eu`), regional |
| `:rawPredict` | URL suffix of the raw request (`:streamRawPredict` for streaming) |
| Provisioned throughput | Fixed-fee pricing option; needs a regional endpoint (other option: pay as you go) |

## 2. How it works

1. Your loop calls `client.messages.create(...)` (same-code is the lesson's **inference**, section 3.9; verify in the lab).
2. SDK builds an Agent Platform URL: project, location, model, ending `:rawPredict`.
3. Model name goes in the URL, not the body.
4. `anthropic_version` goes in the body, not a header.
5. Caller proves identity with a Google login (ADC for the SDK).
6. Google Cloud requirements apply: API on, model enabled, caller has `aiplatform.endpoints.predict`; Google owns quotas.
7. Response returns; loop checks `stop_reason`, runs tools as in 2.2.
8. Google bills it as Agent Platform usage.

The lesson does not say in what order Google makes its checks.

## 3. Syntax and commands

```bash
pip install -U "anthropic[vertex]"      # Python 3.10+
gcloud auth application-default login   # SDK login (ADC)
gcloud auth login                       # (or gcloud init) for cURL
```

```python
from anthropic import AnthropicBedrockMantle, AnthropicVertex
client = AnthropicVertex(project_id="MY_PROJECT_ID", region="global")
model = "claude-sonnet-5-5"   # plain ID for 4.6 and later
# bedrock: AnthropicBedrockMantle(aws_region="us-east-1"), "anthropic.claude-sonnet-5-5"
# direct:  anthropic.Anthropic()  (reads ANTHROPIC_API_KEY)
```

```bash
curl https://aiplatform.googleapis.com/v1/projects/MY_PROJECT_ID/locations/global/publishers/anthropic/models/claude-opus-5-5:rawPredict \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d '{"anthropic_version": "2026-10-21",
       "messages": [{"role": "user", "content": "Hey Claude!"}],
       "max_tokens": 100}'
```

```text
API:        aiplatform.googleapis.com        role: roles/aiplatform.user
Hosts:      global  aiplatform.googleapis.com
            us/eu   aiplatform.us.rep.googleapis.com / aiplatform.eu.rep.googleapis.com
            region  {region}-aiplatform.googleapis.com
Model IDs:  4.6+ claude-sonnet-5-5   |  older claude-haiku-4-5@20251001
anthropic_version: vertex-2023-10-16  or  2026-10-21
```

```bash
gcloud projects add-iam-policy-binding PROJECT_ID --member=PRINCIPAL --role=ROLE   # once per role
```
(also `roles/consumerprocurement.entitlementManager` to enable partner models; API `cloudcommerceconsumerprocurement.googleapis.com`)

Lesson Part 1 defines one function, `make_client_and_model`, that picks the route (learning prototype, not run by the content team).

### 3b. Identity, config, caching, thinking, tokens, batch, logs (added 2026-11, deepening)

```text
ADC order:  1 GOOGLE_APPLICATION_CREDENTIALS  2 gcloud auth application-default login
            ($HOME/.config/gcloud/application_default_credentials.json)
            3 attached service account via metadata server (preferred in production; keys not recommended)
Impersonate: gcloud auth application-default login --impersonate-service-account=EMAIL
Env vars:   CLOUD_ML_REGION (ValueError if unset/empty)  ANTHROPIC_VERTEX_PROJECT_ID
            ANTHROPIC_VERTEX_BASE_URL     (ANTHROPIC_API_KEY is NOT read)
Ctor args:  region project_id access_token credentials base_url
Token path: access_token -> load_auth (ADC) -> refresh_auth -> RuntimeError if none
Base URL:   global aiplatform.googleapis.com/v1 | us/eu aiplatform.{us,eu}.rep.googleapis.com/v1
            other {region}-aiplatform.googleapis.com/v1
```

```bash
gcloud services enable aiplatform.googleapis.com --project=PROJECT_ID
gcloud projects add-iam-policy-binding PROJECT_ID --member="serviceAccount:SA_EMAIL" --role="roles/aiplatform.user"
```
Terraform: `google_project_service` (`service`, `disable_on_destroy = false`); `iam_member` is additive, `iam_binding` is authoritative per role. Marketplace enablement of Claude by Terraform: not found.

| Topic | Key facts |
|---|---|
| Caching | 5 min default; `"ttl": "1h"`; writes +25% (5m) / +100% (1h); reads -90%; min prompt 512 (5.5 models), 1,024, 2,048 (Opus 4.7), 4,096 (Opus 4.6/4.5, Haiku 4.5); too short = no cache, no error; check `cache_read_input_tokens`. Cache scope: Google says project, Anthropic says organization (unreconciled) |
| Thinking | 5.5 models: adaptive by default, `budget_tokens` gives 400; 4.6: off until `{"type":"adaptive"}`; 4.5: `enabled` + `budget_tokens`; Claude 5 `display` default `"omitted"`, use `"summarized"`; billed as output |
| Count tokens | POST `.../publishers/anthropic/models/count-tokens:rawPredict`; body `{"model": "MODEL", "messages": [{"role": "user", "content": "..."}]}`; for `global` the host is `aiplatform.googleapis.com` (NOT `global-aiplatform...`), path keeps `/locations/global/`; free; 2000 req/min; regions global, us, eu, asia-southeast1; org allowlist needs `publishers/anthropic/models/count-tokens:predict` |
| Batch | Google `batchPredictionJobs`, not Anthropic Batches; JSONL (`custom_id`, `request`) or BigQuery; same region; no global endpoint; 4 concurrent by default; no confirmed discount |
| Quotas | QPM and TPM per base model; Input TPM = uncached input + cache write tokens, cache reads excluded (tables label it "uncached and cache write"; "tables imply", not a stated sentence; use `input_tokens` + `cache_creation_input_tokens`); lineage-shared limits for models launched after May 26, 2026, on global and multi-region endpoints only (Haiku 4.5 and regional endpoints keep per-model quotas); Sonnet 5.5 global 2,500 QPM / 25M in / 2.5M out TPM (example) |
| 429 | "Resource exhausted, please try again later."; fix: global endpoint, truncated exponential backoff with jitter, quota increase, smooth ramp, Provisioned Throughput. Retry defaults (google-genai): 5 tries, 1 s, base 2, 60 s cap. Do not match on `RESOURCE_EXHAUSTED` (unverified) |
| Audit logs | `aiplatform.googleapis.com`; Admin Activity always on; Data Access (includes `rawPredict`, `streamRawPredict`, `directRawPredict`, `streamDirectRawPredict`; filter `methodName` containing `RawPredict`) off by default. Enable: IAM & Admin > Audit Logs, or IAM policy `auditConfigs` (`service: aiplatform.googleapis.com`, `logType: DATA_READ`), via `gcloud projects get-iam-policy` / `set-iam-policy`. Lands in `_Default` bucket; may add Logging charges; read needs `roles/logging.privateLogViewer` |
| Inference metadata logging | Token counts, latency, errors, no prompts. Console "Enable detailed metrics" (upgrades `_Default` bucket, irreversible) or REST `setPublisherModelConfig` v1beta1 `inferenceEventLoggingConfig.state: ENABLED`; body `{"publisherModelConfig": {"inferenceEventLoggingConfig": {"state": "ENABLED"}}, "updateMask": "inferenceEventLoggingConfig"}`; `updateMask` required per model (omitting it replaces the whole model config), optional project-wide. Log `aiplatform.googleapis.com%2Finference_request`; `_Default` bucket 30-day default retention (this page only; audit pages give none) |
| GKE | Workload Identity Federation: pool `PROJECT_ID.svc.id.goog`, metadata server swaps K8s token for federated token, no key file; grants nothing by itself; give `roles/aiplatform.user` to the `principal://...` member. Fails with `hostNetwork: true`. Not shown for `AnthropicVertex` (inference) |
| Pricing | Google pricing page could not be read (2026-11-27); no per-token or batch price verified |
| Request-response logging | REST only for Anthropic; `...:setPublisherModelConfig` (v1beta1), `samplingRate` 0 to 1, BigQuery `bq://PROJECT.DATASET.TABLE`; GET `fetchPublisherModelConfig` (404 = off); rows over 10 MB dropped; not with VPC-SC; restrict `aiplatform.endpoints.setPublisherModelConfig` |
| Org policy | `vertexai.allowedModels` (`publishers/PUBLISHER/models/MODEL:predict`); `vertexai.allowedPartnerModelFeatures` (`web_search` denied by default in an org; failure = 400 FAILED_PRECONDITION); max 500 values; deny beats allow |
| Network | PSC for Google APIs + private DNS works with unchanged `AnthropicVertex` (codelab); VPC-SC + `rawPredict` unconfirmed |
| CMEK / retention | Not confirmed for Claude online prediction / Claude retention on Vertex. Anthropic-managed: CMEK via account rep; ZDR on request |

Anthropic-managed (comparison): `pip install -U "anthropic[google_cloud]"` (beta), `AnthropicGoogleCloud`, roles `roles/claude.viewer|user|admin`, env `ANTHROPIC_GOOGLE_CLOUD_PROJECT|WORKSPACE_ID|LOCATION|BASE_URL`, no API keys, Marketplace billing in units of $0.01, `inference_geo: "us"`; adds Files API, batch, code execution, web fetch, Managed Agents. Forced `tool_choice` on Vertex: not confirmed.

## 4. Decision rules

- Use a cloud route when identity, billing, logging or residency must stay in that cloud; pick the cloud the org already runs on (lesson's judgement, not a doc rule).
- Use `"global"` when no residency rule applies (recommended, no premium). Not when a rule demands one geography or region.
- Use `"us"`/`"eu"` when data must stay in a geography. Not when you need exactly one region.
- Use a regional endpoint only for Sonnet 4.6 and earlier, or for provisioned throughput.
- Use the direct API when you need a feature on the unsupported list. Not when identity/billing must sit in your cloud.
- Vertex is the wrong choice if: a needed feature is unsupported with no client-side replacement; one single region plus a model newer than Sonnet 4.6; no Google Cloud presence.
- Web search: supported on Vertex, not on Bedrock. Otherwise the gap lists match.

Unsupported on Vertex: URL sources, Files API; code execution, web fetch, advisor; Agent Skills, MCP connector, programmatic tool calling; Batches, Models, Admin, Compliance, Usage and Cost APIs; Managed Agents; `fallbacks` (use a client-side pattern). Supported: Messages API, prompt caching, thinking, tool use, citations, structured outputs, fast mode.

## 5. Common mistakes

- `anthropic.` prefix left on Vertex model ID → plain ID (4.6+).
- `claude-haiku-4-5-20251001` on Vertex → `claude-haiku-4-5@20251001`.
- New model on `region="us-east5"` → use `global`, `us` or `eu`.
- Call fails though login and IAM are fine → model not enabled; check Model Garden card ("Enable"/"Request access" = not enabled). No command lists enabled models.
- cURL works, SDK fails (or reverse) → two different logins; run the one that matches.
- Missing `aiplatform.endpoints.predict` or API off → grant `roles/aiplatform.user`, enable the API.
- Hunting for an Anthropic key/org → none on this route (key not needed is an inference).
- `AnthropicGoogleCloud` / `claude.googleapis.com` → wrong offering; use `AnthropicVertex`.
- `model` in cURL body or version in header → model in URL, `anthropic_version` in body.
- Testing only "Hey Claude!" → test with `tools`, audit against the gap list.
- Copying Bedrock's gap list to Vertex → compare line by line (web search differs).
- Paying the 10% premium needlessly → `global` unless a rule requires otherwise.
- Key file on a server → attach a service account; ADC finds it.
- `ValueError` building the client → set `region` or `CLOUD_ML_REGION`.
- No cache hits, no error → prompt under the model's minimum length.
- 400 with `budget_tokens` on a 5.5 model → use adaptive thinking.
- Web search fails 400 FAILED_PRECONDITION → org policy denies it by default; allow in `vertexai.allowedPartnerModelFeatures`.
- Count-tokens blocked → add `count-tokens:predict` to the allowlist.
- "Batches unsupported" read as "no batch" → use Vertex batch prediction (no global endpoint).
- Retrying a 429 at once → backoff with jitter, global endpoint, quota increase.
- No audit entries → Data Access logs are off by default.
- Logging table open to many → restrict dataset and `setPublisherModelConfig`.
- Private design promised without test → VPC-SC + `rawPredict` unconfirmed; request-response logging not available under VPC-SC.
- `terraform destroy` breaks other workloads → `disable_on_destroy = false`.

## 6. Numbers and limits

- Multi-region and regional: +10% vs global, Claude 4.5 and later only (google-managed).
- Regional endpoints: Claude Sonnet 4.6 and earlier only (google-managed).
- Request payload limit: 30 MB (google-managed).
- Context window: 1M tokens for listed newer models (incl. Sonnet 5.5, Opus 5.5, Haiku 5.5); 200k for others (google-managed).
- Keep at least 30 days of request-response logs (Anthropic's recommendation, google-managed).
- Bedrock default quota: 2 million input tokens per minute (bedrock page).
- Multi-region endpoints support Claude 4.7 and later; Provisioned Throughput not on global or multi-region (use-partner-models page, resources.md facts 30).
- FedRAMP High: stated on Google's page only; compliance work is 15.3.

## 7. Interview one-liners

- **Direct to Vertex: what changes?** Client construction, model string, any unsupported feature (lesson inference, tested in lab). SDK moves model to the URL, version to the body.
- **Compare the three routes?** Same models; differ in identity, billing, quota owner, features, residency, logs. Choose the cloud you already run on; direct if you need a gap feature.
- **EU data residency?** `region="eu"` (geography, +10%); regional serves Sonnet 4.6 and earlier only; check logging and compliance too.
- **Will it break before migrating?** Check every feature your agent uses against the route's unsupported list, then smoke test with a tool call; enabled models need a manual Model Garden check.
- **Two Google offerings?** Google managed (`AnthropicVertex`, no Anthropic org, Google quotas) vs Anthropic managed (`AnthropicGoogleCloud`, `claude.googleapis.com`, Anthropic org). Test: client name.

## 8. Links

- Google managed (setup, SDK, endpoints, gaps): https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/google-managed
- Overview (Google vs Anthropic managed): https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview
- Google's page (Model Garden enablement, FedRAMP High, logging): https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/partner-models/claude

## 9. Explain it back

Answer in your own words, without looking at the lesson.

1. Your 2.2 loop now runs on Vertex. Which lines changed and which did not? Where does the model name travel, where does the version string travel, and what does the URL end in? (Client construction and model string change; model in URL, `anthropic_version` in body, URL ends `:rawPredict`.)
2. A call from a new project fails. Name the four things that must be true before any call works and how you check each, including the difference between the two gcloud login commands. (API on, model enabled, `aiplatform.endpoints.predict` for the caller, Google login: `gcloud auth application-default login` for the SDK, `gcloud auth login` or `gcloud init` for cURL.)
3. Correct "Bedrock and Vertex are the same thing with different logos" using at least four rows of the three-route comparison. Give one situation to pick each route and one where Vertex is wrong.
4. (added 2026-11) On Cloud Run, how does `AnthropicVertex()` get a token, and which part is only an inference? (ADC order; attached service account; SDK falls back to default credentials; no page confirms for this client.)
5. (added 2026-11) A 429 at peak: causes, fixes, what the pages do not say. (Capacity, no PT, ramp; backoff, global, quota increase; no Claude-specific 429 text.)
6. (added 2026-11) Private, audited, no web search, own keys: what is possible and what is unconfirmed? (PSC plus DNS; Data Access logs; org policy; CMEK and VPC-SC with Claude unconfirmed.)
