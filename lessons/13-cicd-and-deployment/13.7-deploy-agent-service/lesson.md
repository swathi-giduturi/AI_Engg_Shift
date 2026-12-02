# 13.7 Deploying an agent service: configuration, secrets, health checks, rollback

**Outcome:** you can deploy an agent and a remote MCP server to a hosted environment and roll back a bad release.

**Maturity:** two labels apply, as the brief states.

- **Established:** container deployment, health probes, secret stores and revision-based rollback. These are long-standing platform features with stable docs.
- **Emerging:** hosting a remote MCP server. The Cloud Run page supports streamable HTTP, not stdio, and lists SSE and streamable HTTP as remote transports. Its authentication guidance is specific to Google and changes with the MCP spec.

Both labels are the brief's own judgement. The docs do not state a maturity level.

**Host used:** Google Cloud Run. The curriculum names no cloud provider. The brief chose Cloud Run because its docs cover every part this topic needs. The ideas transfer to any host: settings from the environment, a secret store, readiness and liveness checks, immutable releases, and rollback by moving traffic. Cloud Run is the worked example. Section 7 (added 2026-11, deepening) adds a short look at Amazon ECS, Kubernetes and AWS App Runner, read from their own docs.

**A mismatch you should know about:** topic 13.6 taught cloud identity on AWS. This lesson uses Google Cloud. The ideas are the same (a narrow identity for the service, a spending alert), but the names and commands differ. Section 3.5 maps the names.

**Cost and account note:** the hosted route needs a Google Cloud project and may cost money. The agent also calls a model, which costs money. You approve every deploy, every public exposure and anything that costs money before it happens. There is a no-account route: Docker Compose on your own machine (section 5, Part 5). It simulates a hosted rollback. It does not equal one.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." The "D" in CI/CD is deployment. A pipeline ends by releasing something. This lesson teaches what a safe release is, and how to undo one.
- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." You cannot monitor an agent that is not in production. And the first response to many production failures is a rollback. Topics 13.8 and 13.9 build on the service you deploy here.
- **P1** — "Experience building or deploying MCP servers." In 5.6 you ran your MCP server over the network on your own machine. Here you deploy it to a host.

**In real systems**

Until now your agent ran on your laptop. You started it, you watched it, and you stopped it. A deployed service runs without you. Four questions then need an answer.

1. Where do its settings come from? (configuration)
2. Where does its API key live? (secrets)
3. How does the host know it is working? (health checks)
4. What do you do when a new version is bad? (rollback)

This lesson answers each one.

---

## 2. Prerequisites

You need three earlier topics.

- **13.3 Packaging agent services with Docker.** You must be able to package an agent and its MCP server as containers that start with one command and take their settings from the environment. You must know what an image, an image tag and a container are, and how to use Docker Compose.
- **13.6 Cloud basics for agent engineers.** You must know what a cloud account, a least-privilege identity for a service, a region and a spending alert are. You must know that a budget alert is a warning, not a cap.
- **5.6 Remote servers and authentication.** You must be able to run your MCP server over streamable HTTP, require a bearer token, and show an unauthenticated call refused with `401`.

Through those topics you also know environment variables and secrets (1.6) and HTTP status codes (1.5).

**Setup for the hosted route** (details are in the lab)

- A Google Cloud project. A project is "the fundamental operating unit in the Google Cloud resource hierarchy". It has a project ID (a unique string) and a project number (generated for you). ([projects](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects)) You will also meet the term **service account** (an identity for a running program). It is defined in section 3.5. The free tier listed for request-based billing is 2 million requests per month, 360,000 GB-seconds of memory and 180,000 vCPU-seconds. Secret Manager lists 6 active secret versions and 10,000 access operations per month. ([free tier](https://docs.cloud.google.com/free/docs/free-cloud-features)) Check current pricing before you start. The brief could not confirm whether a billing account is required.
- The `gcloud` command-line program (Google Cloud CLI). Every command in this lesson uses it. The brief did not open its install page.
- Your container images from 13.3, stored in an existing **Artifact Registry** repository. Artifact Registry is Google's storage for container images (content team's gloss). The repository must exist before you deploy. ([deploying](https://docs.cloud.google.com/run/docs/deploying))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Deploying, services and the container contract

To **deploy** means to put a version of your program onto a host so that it runs there and serves requests. A **hosted environment** is a platform that runs your containers for you.

On Cloud Run, the thing you deploy is called a **service**. You give it a container image. A deployed service gets an HTTPS URL. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

The host and your container agree on a few rules. Cloud Run calls this the container contract. ([contract](https://docs.cloud.google.com/run/docs/container-contract))

- Requests are sent to port 8080 by default.
- Cloud Run injects an environment variable named `PORT`. Your program reads it.
- The container must listen on `0.0.0.0`, not `127.0.0.1`.
- An instance must start listening within 4 minutes.

An **instance** is one running copy of your container (content team's gloss).

### 3.2 Revisions: every release is frozen

A **revision** is one frozen version of a service: one image plus one set of settings.

- Deploying a new service creates its first revision. ([deploying](https://docs.cloud.google.com/run/docs/deploying))
- Changing any configuration setting creates a new revision, even if the image is unchanged. ([deploying](https://docs.cloud.google.com/run/docs/deploying))
- "Each revision created is immutable." ([deploying](https://docs.cloud.google.com/run/docs/deploying)) **Immutable** means it cannot be changed after it is made.

An image tag such as `v2` is a label that can be moved. A **digest** is the exact fingerprint of one image (content team's gloss). When you deploy from a tag, Cloud Run resolves it to a digest. So the revision always serves that exact image. ([deploying](https://docs.cloud.google.com/run/docs/deploying))

This is why rollback is possible. The old release still exists, unchanged.

Each revision has a name with a suffix. The suffix is assigned automatically, or you set your own with `--revision-suffix`. ([deploying](https://docs.cloud.google.com/run/docs/deploying))

### 3.3 Configuration: settings that are not secret

**Configuration** means the settings a program needs that differ between places it runs. Examples are a log level or the URL of the MCP server. You learned in 13.3 to read these from environment variables.

On Cloud Run you set them with flags. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))

| Flag | What it does |
|---|---|
| `--set-env-vars` | Sets the list. It is destructive: it deletes previously set variables that are not in the new list. |
| `--update-env-vars` | Adds or changes variables without removing the others. |
| `--remove-env-vars KEY1,KEY2` | Removes the named variables. |
| `--clear-env-vars` | Removes all of them. |
| `--env-vars-file` | Reads them from a file. |

Rules for names: a key cannot be empty, cannot contain `=`, and cannot start with `X_GOOGLE_`. Do not set `PORT`. Cloud Run injects it. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))

"Any configuration change leads to the creation of a new revision." ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables)) So a settings change is a release. It can break things, and it can be rolled back.

### 3.4 Secrets: settings that must stay hidden

A **secret** is a value that gives access, such as `ANTHROPIC_API_KEY` (topic 1.6). A **secret store** is a service that keeps secrets and hands them only to identities that are allowed to read them. Google's is called **Secret Manager**. Each secret has numbered **versions**.

Cloud Run can give a secret to your container in two ways. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

| Way | Flag form | Behaviour |
|---|---|---|
| As an environment variable | `--update-secrets=ENV_VAR_NAME=SECRET_NAME:VERSION` | "Resolved at instance startup time". If retrieval fails at startup, "the instance doesn't start." |
| As a file (a volume mount) | `--update-secrets=PATH=SECRET_NAME:VERSION` | PATH "must start with a leading slash". Always fetches the latest version by default. No startup check. |

Related flags: `--set-secrets` replaces all, `--remove-secrets` removes some, `--clear-secrets` removes all. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

To **pin** a secret means to name one version number instead of `latest`. Google "recommends that you pin the secret to a particular version instead of using `latest`". ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

Three caveats: you cannot mount several secrets at one path; `/dev`, `/proc` and `/sys` are not allowed as mount paths; and "Cloud Run does not support regional secrets." ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

**Team advice (from the brief, not from the docs):** never put the API key in the image, in `--set-env-vars`, in shell history or in logs. Use the secret store and pin the version. Rotating a secret then means a new secret version plus a new revision.

### 3.5 The service identity

The **service identity** is the identity your running service acts as. On Google Cloud it is a **service account**, named by an email address. You set it with `--service-account SERVICE_ACCOUNT`. ([identity](https://docs.cloud.google.com/run/docs/configuring/services/service-identity))

This is the same idea as the service role in 13.6. The names differ. The mapping below is the content team's, not from the docs.

| 13.6 (AWS) | This lesson (Google Cloud) |
|---|---|
| IAM role used by a service | Service account (the service identity) |
| Permissions policy on the role | Roles granted to the service account, such as `roles/secretmanager.secretAccessor` |
| Region | Region, chosen with `--region REGION` |

Two identities are involved. Keep them apart.

| Who | Needs | Source |
|---|---|---|
| **You, the deployer** | `roles/run.admin`, `roles/iam.serviceAccountUser` on the service identity, and `roles/artifactregistry.reader` on the image repository | [deploying](https://docs.cloud.google.com/run/docs/deploying), [host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers) |
| **The service, while it runs** | `roles/secretmanager.secretAccessor`, to read its secrets | [secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets) |

At deploy time Cloud Run checks that the service account can access every referenced secret. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

If the service calls no other Google services, the project's default service account can be used. The page recommends a dedicated account with minimal permissions. ([identity](https://docs.cloud.google.com/run/docs/configuring/services/service-identity)) That is least privilege from 13.6.

### 3.6 Health checks

A **health check** is a small test the host runs against your container to decide whether it is working. Cloud Run calls each one a **probe**. The page documents three kinds: startup, liveness and readiness. The table below shows startup and liveness. The readiness probe is covered in section 3.9. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

| Probe | Question | Supports | On failure |
|---|---|---|---|
| **Startup probe** | Has the container "started and is ready to accept traffic"? | TCP, HTTP, gRPC | The container is shut down. |
| **Liveness probe** | Should the host "restart a container"? | HTTP and gRPC only | The container is killed with `SIGKILL`. |

Liveness probes begin only after a startup probe succeeds. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

A **TCP probe** only checks that a port is open. An **HTTP probe** sends a request to a path, such as `/health`, on your service (content team's gloss; gRPC is not used in this lesson).

Four timing settings control a probe. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

| Setting | Meaning (content team's wording) | Default |
|---|---|---|
| `initialDelaySeconds` | Wait this long before the first check. | 0 |
| `periodSeconds` | Time between checks. | 10 |
| `failureThreshold` | Failed checks in a row before the probe counts as failed. | 3 |
| `timeoutSeconds` | How long one check may take. | 1 |

Two limits: `timeoutSeconds` cannot exceed `periodSeconds`. And the startup window, `failureThreshold` x `periodSeconds`, cannot exceed 600 seconds (1800 for GPU). ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

**What counts as a failed HTTP probe (added 2026-11-27, deepening).** The page states the rule: "Any `2XX` or `3XX` response is a success, everything else indicates failure." It applies to HTTP probes (startup, liveness and readiness). So:

- A `503` from `/ready` fails the probe. Your lab uses this on purpose.
- A `404` or `500` fails it too.
- A `/health` endpoint that answers with a redirect (`3XX`) counts as passing. A redirect to a broken page would still pass, so make the endpoint answer directly.

([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

If you configure no startup probe on a new service, Cloud Run sets a default TCP startup probe with `timeoutSeconds: 240`, `periodSeconds: 240` and `failureThreshold: 1`. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks)) That default only proves a port opened. It says nothing about whether your agent can do its job.

**Team advice (from the brief):** a health endpoint must check something meaningful, not just return `200`.

### 3.7 Traffic and rollback

**Traffic** is the stream of requests arriving at the service. Cloud Run decides which revision receives it. You can send all of it to one revision, or split it by percentage.

A **rollback** sends all traffic back to an earlier, known-good revision. It is one command. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

```bash
gcloud run services update-traffic SERVICE --to-revisions REVISION=100
```

Copied from the docs. Source: [rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration). Label: production-ready command form.

Not run by the content team — you will run and verify it in the lab.

A rollback does not rebuild or redeploy anything. It only changes routing. That has two consequences the page states. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

- A rollback changes routing immediately. It does not re-run deployment health checks, and it does not verify external dependencies.
- The traffic shift is not instantaneous. In-flight requests finish, and may reach either revision.

A **gradual rollout** is the careful way forward. You deploy the new revision with `--no-traffic`, so it receives no requests. Then you move a small percentage to it and watch. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

A **revision tag** is a lowercase name you attach to a revision with `--tag TAG_NAME`. It gives that revision its own test URL. The page shows one example, `https://green---myservice-abcdef.a.run.app` (the tag name followed by `---`). ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)) The general pattern `TAG---SERVICE-HASH` is the content team's inference from that one example. The page does not state it. Do not confuse it with an image tag from 13.3. An image tag names an image. A revision tag names a revision and gives it a URL.

### 3.8 The MCP server on a host

Cloud Run supports MCP servers that use streamable HTTP, not stdio. The page lists SSE and streamable HTTP as remote transports, but it has no explicit statement that Cloud Run supports SSE. A stdio-based MCP server cannot run on Cloud Run. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers)) So the server you deploy is the HTTP version from 5.6, not the stdio version from 5.3.

**Path difference:** the page's client examples use `http://localhost:3000/sse`. It never mentions `/mcp`. The 5.6 server serves `/mcp`. Use the path your own server serves, and expect the page's examples to differ. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

By default, a Cloud Run service can only be called by an identity that holds the **Cloud Run Invoker** role. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers)) This is a second door in front of your server, operated by the host.

- `--no-allow-unauthenticated` keeps that door shut to the public.
- `--allow-unauthenticated` opens the service to everyone.
- If you give neither flag, the deploy prompts you to confirm. ([deploying](https://docs.cloud.google.com/run/docs/deploying))

### 3.9 The readiness probe (added 2026-11, deepening)

Earlier you met two probes. Cloud Run has a third: the **readiness probe**. It is set with `--readiness-probe` (gcloud), `readinessProbe` (YAML) or `readiness_probe` (Terraform). Its purpose: "determine when an instance in your Cloud Run service should serve traffic." Readiness checks "begin after the container's startup probe successfully passes." ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

The key difference is what a failure does.

| Probe | On failure | Source |
|---|---|---|
| Startup | The container is shut down. | [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks) |
| Liveness | The container is killed with `SIGKILL`. | same page |
| **Readiness** | Past the failure threshold, "Cloud Run stops sending new traffic to it." "Cloud Run doesn't terminate the instance." | same page |

So a readiness failure takes an instance out of rotation without killing it. This suits a short outage of something the instance depends on.

Limits and defaults from the page's parameter descriptions (the page has no separate readiness defaults table):

| Setting | Range | Default |
|---|---|---|
| `periodSeconds` | 1 to 300 | 10 |
| `timeoutSeconds` | 1 to 300 | 1 |
| `failureThreshold` | | 3 |
| `successThreshold` (readiness only) | | 2 |

The `successThreshold` default of 2 means an instance needs two good checks in a row before it takes traffic again. The page's example command is: `gcloud run deploy SERVICE --image=IMAGE_URL --readiness-probe httpGet.path=/are_you_ready,httpGet.port=8080,periodSeconds=10`. In YAML the keys are `httpGet.path`, `httpGet.port`, `periodSeconds`, `timeoutSeconds`, `successThreshold` and `failureThreshold`. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

Other limits the page gives for the three probes: startup initial delay 0 to 600 s, period 1 to 600 s, timeout 1 to 600 s (1800 s for GPU); liveness period and timeout up to 3600 s. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

**Four failure modes the page warns about or implies**

1. "Cloud Run can route traffic to a new instance before the first readiness probe completes." Readiness is not a hard gate on the very first request. The page's advice: "make sure that passing the startup probe also ensures readiness to safely serve traffic immediately." So have the startup probe check the same readiness conditions (settings present, the MCP server answers). Then an instance that passes startup is already ready, even if traffic reaches it before the first readiness probe runs.
2. With session affinity, "Cloud Run continues to send requests to the same instance, even if its readiness check fails."
3. "CPU is always allocated when probes run", and probes are billed for CPU and memory. Frequent probes cost money.
4. A service that had a v1 Admin API readiness probe before November 2025 needs two new revisions (remove it, then add it again) before readiness takes effect.

(All four: [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks).)

**How to design the three endpoints (content team's advice, not from the docs).**

- Liveness: prove only that the process is alive. Do not make it depend on a downstream service. If it did, an outage downstream would make every instance fail liveness and be killed.
- Readiness: check cheap things. For example, the secret is loaded and the MCP server answers. Never call the model API on every probe. That costs money and may hit rate limits.
- Startup: the same cheap checks, with enough window for a slow start.

### 3.10 Agent runtime limits: timeout, concurrency, instances, CPU, affinity (added 2026-11, deepening)

An agent request is slow. It waits on model calls and tool calls. Five Cloud Run settings decide whether it survives.

**Request timeout.** The default is 5 minutes (300 s). You can extend it to 60 minutes (3600 s). Flag: `--timeout=TIMEOUT` on `gcloud run deploy` and `gcloud run services update`. It takes integer seconds or a duration such as `1m20s`, and "must be less than 60 minutes". In YAML the key is `timeoutSeconds` under `spec.template.spec`. When it fires, Cloud Run closes the connection and returns "an HTTP 504 error". The instance keeps running and may keep processing the aborted request. For timeouts over 15 minutes, the page advises retries and clients that tolerate reconnecting, possibly to a different instance. The page says nothing about streaming, WebSockets or SSE. ([request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout))

**Concurrency.** This is how many requests one instance handles at once. For services created with gcloud or Terraform, the maximum is "80 times the number of vCPUs". That applies only at creation; the console starts at 80. You can raise it "to a maximum of 1,000". It is "a maximum limit", not a target. High CPU makes Cloud Run send fewer requests to an instance, and sustained high CPU scales out. The autoscaler "measures average CPU utilization across all vCPUs", so one saturated vCPU can be hidden. Concurrency 1 suits requests that use most of the CPU or memory, or code that cannot share global state. But it "is likely to negatively affect scaling performance". ([concurrency](https://docs.cloud.google.com/run/docs/about-concurrency)) The `--concurrency` flag wording is not on that page, so it is not verified here. Terraform names it `max_instance_request_concurrency` (default 80 when requested CPU is at least 1; read from a v6.2.0 provider-docs mirror). ([Terraform mirror](https://third-party-mirror.googlesource.com/terraform-provider-google-beta/+/b9c4dd45f637f009e6ebbee053c562b25e63e4f7/v6.2.0/website/docs/r/cloud_run_v2_service.html.markdown))

**Minimum instances and cold starts.** A **cold start** is the delay while a new instance starts (content team's gloss). The page says to "set a minimum number of instances to avoid slow container start times and reduce service latency." The default is 0. Command: `gcloud run services update SERVICE --min-instances MIN-VALUE` (revision level; the service-level form uses `--min`, and `default` clears it). Request-based billing charges a lower idle rate. Instance-based billing charges the full rate for the whole lifecycle. "Google recommends that you apply minimum instances at the service level." Revision-level minimums take effect on deploy and keep tagged or split revisions warm, at extra cost. If both are set, the larger wins. The default maximum is 100 at revision level, and "Maximum limits always cap minimum limits". The `--max-instances` wording is not on the page. ([min instances](https://docs.cloud.google.com/run/docs/configuring/min-instances))

**CPU allocation.** With request-based billing (the default), CPU is allocated "only ... during request processing". Background work after the response gets no CPU. Instance-based billing uses `--no-cpu-throttling` (undo with `--cpu-throttling`). The YAML annotation is `run.googleapis.com/cpu-throttling: 'false'`. It needs at least 512 MiB of memory. Idle instances can be shut down at any time, so trap `SIGTERM` (10 s grace). For reliable async work the page suggests Cloud Tasks (retries, up to 30 minutes). ([CPU allocation](https://docs.cloud.google.com/run/docs/configuring/cpu-allocation))

**Session affinity.** `gcloud run services update SERVICE --session-affinity` (off: `--no-session-affinity`). It uses a cookie "with a TTL of 30 days" and is set per revision. It is "best effort". It breaks if the instance terminates or hits max concurrency or max CPU. Then requests go to a different instance. ([session affinity](https://docs.cloud.google.com/run/docs/configuring/session-affinity))

**Streaming and SSE.** The Cloud Run timeout page is silent on them. Two other pages say a little. The WebSockets page says streams "are HTTP requests, which are still subject to the request timeout configured for your Cloud Run service". It says the timeout is "currently up to 60 minutes and defaults to 5 minutes". It advises clients to reconnect when the server disconnects or the request times out. ([WebSockets](https://docs.cloud.google.com/run/docs/triggering/websockets)) A 2020 Cloud Run blog post says services can respond with server-sent events (SSE). It says nothing about timeouts and is dated. ([blog](https://cloud.google.com/blog/products/serverless/cloud-run-now-supports-http-grpc-server-streaming)) No current Cloud Run page covers SSE together with the timeout. So applying the WebSockets timeout rule to SSE is not verified. The protocol side is known. Under the MCP spec (2025-11-25), a POST with a JSON-RPC request may be answered with `Content-Type: text/event-stream` or `application/json`. The server MAY close the connection after sending an event ID. The client SHOULD then reconnect with an HTTP GET carrying `Last-Event-ID`. The server SHOULD send a `retry` field first. ([MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)) Test a long streamed call on the real host in the lab.

**Sizing advice (content team's judgement, not from the docs).** Agent work is slow and I/O bound, so a higher concurrency than a CPU-bound web app is plausible. But memory per in-flight conversation sets the real limit, so measure. Set `--timeout` above your longest expected run. Make very long jobs async instead of raising the timeout to 60 minutes.

**Failure modes**

- Timeout shorter than the longest agent run: the caller gets a 504, but the instance may still be working and spending money.
- Work after the response with request-based CPU: it stalls or never finishes.
- High concurrency with a memory-heavy agent: instances run out of memory.
- Scale-to-zero with a big image or slow secret fetch: the first caller waits through a cold start.

### 3.11 Stateful MCP sessions across instances (added 2026-11, deepening)

Cloud Run may run many instances of your MCP server. A **session** is state the server keeps about one client between calls. Where does it live?

**What the MCP spec says (2025-11-25).** The server MAY assign a session id in the `MCP-Session-Id` header of the `InitializeResult` response. The id uses visible ASCII (0x21 to 0x7E) and SHOULD be globally unique and cryptographically secure. The client MUST send it on every later request. A server that requires it SHOULD answer a missing header with 400. After the server ends a session it MUST answer that id with 404. On a 404 the client MUST start a new session with a fresh `InitializeRequest`. The client SHOULD send HTTP DELETE with the header to end a session (the server MAY answer 405). For resumability, SSE event `id` values MUST be globally unique within a session, and the server MUST NOT replay messages that belonged to a different stream. The spec never mentions load balancers or instances. ([MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports))

**What the Python SDK page says.** There are two protocol eras. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/index.md))

- Under 2026-07-28: "A modern request is one self-contained POST ... Route it to any worker." There is no session, so there is nothing to configure.
- For legacy clients (2025-11-25 and earlier), the session lives in "one worker's memory". The page's table says the legacy default needs "Sticky sessions", and "A follow-up that reaches a different worker gets a 404."
- `stateless_http` "is a knob for the legacy leg only". Setting it True costs "the server-to-client back-channel" (sampling, push elicitation, `roots/list`) and resumability.
- `uvicorn server:app --workers 4` gives "Four processes, one socket". The SDK has no `workers=` option. It ships no `EventStore` and describes no shared session store.
- A retried multi-round-trip call that lands on a sibling worker can fail with `-32602` "Invalid or expired requestState". The fix is the same `RequestStateSecurity(keys=[...])` keys and the same server name on every instance: "Same keys, same name."

**Putting it together with Cloud Run (content team's inference).** Session affinity is best-effort only (section 3.10). The spec requires clients to re-initialize on 404. So a design that holds sessions in instance memory must tolerate losing them. The simplest safe design is a stateless server: any instance can serve any request. If you need state, keep it in an external store keyed by the session id, and handle 404 by re-initializing.

### 3.12 Rolling back non-code changes (added 2026-11, deepening)

An agent release is more than code. It also holds a model ID, a prompt, tool schemas and flags. What rolls back with a revision?

- **Settings in env vars.** "Any configuration change leads to the creation of a new revision", and env vars "are bound to a specific service revision". So a model ID or prompt-file path set by env var is part of the revision. A traffic rollback restores it. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))
- **Pinned secret versions.** Env-var secrets resolve at instance start and Google recommends pinning a version instead of `latest`. So a pinned version is part of the revision, and a traffic rollback restores the old pinned version. This is a deduction from two facts; the env-var page does not discuss rolling back secret changes. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets), [env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))
- **Model IDs.** "Every Claude model ID is a pinned snapshot, including the dateless IDs used from the 4.6 generation on." Current IDs on the page: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. The page also lists a retirement date per model (for example, not sooner than September 28, 2027 for Sonnet 5.5). So putting the exact ID in the revision pins the model too. ([models](https://platform.claude.com/docs/en/models/overview))
- **Prompts and tool schemas.** No documented way to roll these back was found on any page opened. Only the revision mechanism covers them, if they ship in the image or env. Anything fetched from outside the revision (a prompt in a database, for instance) is not covered.

**Feature toggles.** Fowler and Hodgson name four categories: Release, Experiment, Ops and Permissioning. Ops toggles let operators "quickly disable or degrade a feature if it causes trouble", and some stay as long-lived "Kill Switches". But "Savvy teams view their Feature Toggles as inventory which comes with a carrying cost", so remove them proactively. ([feature toggles](https://martinfowler.com/articles/feature-toggles.html))

**Expand, migrate, contract** (Parallel Change). "In the expand phase you augment the interface to support both the old and the new versions." Migrate moves clients over. Contract removes the old version only after all usages have migrated. Skipping contract risks "a worse state than you started". The page does not use the word rollback or discuss databases. ([parallel change](https://martinfowler.com/bliki/ParallelChange.html)) Applied to a tool schema (content team's reasoning): add the new field first and keep the old one. Then an old revision, brought back by rollback, still works with clients and stored data.

### 3.13 Ingress, custom domains, VPC egress and IAM versus bearer (added 2026-11, deepening)

**Ingress** controls who can reach the service. Flag: `gcloud run deploy SERVICE --image IMAGE_URL --ingress INGRESS`, or `gcloud run services update SERVICE --ingress INGRESS`. ([ingress](https://docs.cloud.google.com/run/docs/securing/ingress))

| Value | Meaning |
|---|---|
| `all` | Least restrictive. Includes direct internet requests to the `run.app` URL. |
| `internal` | Most restrictive. Internal Application Load Balancers, same-project VPC, Shared VPC, VPC Service Controls perimeters. Blocks the internet. |
| `internal-and-cloud-load-balancing` | `internal` plus the external Application Load Balancer. Direct `run.app` from the internet is blocked. |

The page names no default. It does say: "The default ingress paths and ingress setting allow any resource on the internet to reach your Cloud Run resource."

**Disable the default URL:** `gcloud run services update SERVICE_NAME --no-default-url` (restore with `--default-url`). Warning: Cloud Scheduler, Cloud Tasks, Eventarc and Pub/Sub use the `run.app` URL to invoke. Custom URL mappings stay active. ([ingress](https://docs.cloud.google.com/run/docs/securing/ingress))

**Custom domains.** A global external Application Load Balancer is listed as recommended (your own TLS certificate, URL path routing). Cloud Run domain mappings "are in the preview launch stage ... not recommended for production services". Their commands are `gcloud beta run domain-mappings create --service SERVICE --domain DOMAIN` and `gcloud beta run domain-mappings describe --domain [DOMAIN]` (DNS records appear under `resourceRecords`). The CAA record must allow `pki.goog` and `letsencrypt.org`. A certificate usually takes about 15 minutes and up to 24 hours. Regions are limited. Firebase Hosting is under Firebase's own terms. ([custom domains](https://docs.cloud.google.com/run/docs/mapping-custom-domains)) Pricing of a load balancer was not read. Hostname matters for your MCP server: a server behind a real hostname needs `TransportSecuritySettings` with `allowed_hosts` (next paragraph).

**Host check on the MCP server (from 5.6).** `allowed_hosts` entries "are exact strings", so list both the bare host and the `:*` form, for example `["mcp.example.com", "mcp.example.com:*"]`. Without `transport_security=`, the app accepts a request only if its `Host` header is `127.0.0.1:<port>`, `localhost:<port>` or `[::1]:<port>`. Behind a real hostname the default rejects every request with `421 Misdirected Request` and the body "Invalid Host header". The client sees only a generic transport error, and the hostname appears only in the server log. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/index.md))

**VPC egress (reaching private tools).** Use Direct VPC egress. Flags on `gcloud run deploy`: `--network=NETWORK`, `--subnet=SUBNET` (give a network, a subnet or both), `--network-tags=NETWORK_TAG_NAMES` (per revision) and `--vpc-egress`. `--vpc-egress` takes `all-traffic` ("Sends all outbound traffic through the VPC network") or `private-ranges-only` ("Sends only traffic to internal addresses through the VPC network"). The page states no default. `roles/run.serviceAgent` includes what is needed, otherwise `roles/compute.networkUser` for the Cloud Run service agent. The org policy `run.allowedVPCEgress` can restrict the choices. ([Direct VPC](https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc)) The overview calls Direct VPC egress the recommended option ("brings enhanced infrastructure and simpler VPC egress configuration"). Serverless VPC Access connectors need more maintenance and cost and give lower performance. Both reach internal IPs such as Compute Engine VMs and Memorystore. ([connecting to VPC](https://docs.cloud.google.com/run/docs/configuring/connecting-vpc))

**Cloud Run IAM versus the 5.6 bearer check.** The auth overview says that by default "each request must include a Google-signed ID token or access token that identifies the caller", and "Cloud Run then uses Identity and Access Management (IAM) to check that the caller can invoke the resource". The invoker check can be disabled (organisation policy permitting). ([auth overview](https://docs.cloud.google.com/run/docs/authenticating/overview)) The end-users page describes the opposite pattern. You deploy publicly and the service itself must "verify ID tokens" from `Authorization: Bearer ID_TOKEN`. ([end users](https://docs.cloud.google.com/run/docs/authenticating/end-users)) Those two pages do not say how a custom app token and the IAM check live together. The service-to-service page does (added 2026-11-27, deepening). It names a second header, `X-Serverless-Authorization`. Of it, the page says: "You can use this header if your application already uses the `Authorization` header for custom authorization." And: "If you provide both headers, only the `X-Serverless-Authorization` header is checked." It adds: "This removes the signature before passing the token to the user container." (The summary read does not detail what else is removed.) ([service-to-service](https://docs.cloud.google.com/run/docs/authenticating/service-to-service))

**The mechanism.** Use two headers, one for each door.

| Header | Carries | Checked by |
|---|---|---|
| `X-Serverless-Authorization` | The Google ID token (the host's door) | Cloud Run IAM. When both headers are present, this is the only one Cloud Run checks. |
| `Authorization` | Your 5.6 app token | Your server's `TokenVerifier` |

A header pair (learning prototype):

```text
X-Serverless-Authorization: Bearer <google_id_token>
Authorization: Bearer <5.6_app_token>
```

Not run by the content team — you will run and verify it in the lab.

The service-to-service page gives the value as `Bearer ID_TOKEN`. ([service-to-service](https://docs.cloud.google.com/run/docs/authenticating/service-to-service)) In the Python client from 5.6, the two headers go on the `httpx2` client (resources.md fact 38; `headers=` does not go on `streamable_http_client`):

```python
http_client = httpx2.AsyncClient(
    headers={
        "X-Serverless-Authorization": f"Bearer {id_token}",
        "Authorization": f"Bearer {app_token}",
    },
    timeout=httpx2.Timeout(30.0, read=300.0),
)
transport = streamable_http_client(url, http_client=http_client)
```

Not run by the content team — you will run and verify it in the lab. (Learning prototype. Header names added to the SDK page's custom-header pattern; `id_token` comes from `fetch_id_token` as in the lab, `app_token` is your 5.6 token read from a secret.)

**Failure modes.**

- **Both tokens in `Authorization`.** A header holds one value, so you cannot send two tokens there. Put the app token there and the host's door expects a Google-signed token instead (the auth overview says each request "must include a Google-signed ID token or access token"). Expect the host to refuse the call before your code runs. Put the Google token there and your 5.6 verifier sees a token it does not know and answers `401`. (Both outcomes are the content team's reasoning from the quoted sentences; the exact status codes are not stated. Record what you see.)
- **A bad value in `X-Serverless-Authorization`.** Because only that header is checked when both are present, a wrong or expired ID token there fails the host's door even if `Authorization` is right.
- **Trusting the door alone.** If your server accepts any non-empty bearer because the host "already checked" (the lab's `TRUST_HOST_AUTH`), then turning off the invoker check or opening the service removes all protection. Keeping the 5.6 check behind the IAM door gives two independent checks. Optional lab step B6c does this.
- **Not stated by the page:** what the container receives in `Authorization` when you send only `X-Serverless-Authorization`, and which status code a refusal returns. Test both.

The MCP SDK gives you the app-level side. A verifier subclasses `TokenVerifier` with one async method `verify_token` that returns `AccessToken` or `None`. You build the server as `MCPServer(..., token_verifier=..., auth=AuthSettings(...))`. Passing only one of the two makes the constructor raise `ValueError`. `AuthSettings(... validate_token_resource=True ...)` makes the server reject tokens whose `resource` does not match `resource_server_url`. Leave it unset only if you check `aud` in your own verifier. ([SDK authorization](https://py.sdk.modelcontextprotocol.io/run/authorization/index.md))

### 3.14 Automated deploys from CI (added 2026-11, deepening)

So far you ran `gcloud` by hand. A pipeline does the same thing from GitHub Actions. Two actions do the work. ([deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun), [auth](https://github.com/google-github-actions/auth))

**Authentication without a stored key.** **Workload Identity Federation** (WIF) lets a GitHub job prove who it is with a short-lived OIDC token, instead of a long-lived key file. (Gloss: content team's. This is the Google twin of the AWS OIDC idea that 13.6 left for later.) `google-github-actions/auth@v3` needs the job to have `permissions: contents: 'read'` and `id-token: 'write'`. Changing `permissions` drops the other defaults. Its inputs:

- `workload_identity_provider` (required), in the form `projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider`.
- `service_account` (optional): the email to impersonate. Without it, direct WIF is used.
- `audience` (optional): defaults to the provider.

Setup commands from the page: `gcloud iam workload-identity-pools create "github" --project="${PROJECT_ID}" --location="global" --display-name="GitHub Actions Pool"`, then `gcloud iam workload-identity-pools providers create-oidc "my-repo" ... --attribute-mapping="google.subject=assertion.sub,attribute.actor=assertion.actor,attribute.repository=assertion.repository,attribute.repository_owner=assertion.repository_owner" --attribute-condition="assertion.repository_owner == '${GITHUB_ORG}'" --issuer-uri="https://token.actions.githubusercontent.com"`. The page's warning: "Always add an Attribute Condition to restrict entry into the Workload Identity Pool." Claims must be mapped to attributes before you use them in a CEL condition or an IAM policy. ([auth](https://github.com/google-github-actions/auth))

**The deploy step.** `google-github-actions/deploy-cloudrun@v3` (it runs on Node 24). Inputs: `service`, `image`, `source`, `metadata` (a YAML file; all other inputs are then ignored), `region` (default `us-central1`), `project_id`, `env_vars` and `secrets` (`KEY=VALUE`; secret keys starting with `/` are mount paths), `env_vars_update_strategy` and `secrets_update_strategy` (default `merge`, alternative `overwrite`), `suffix` (revision name suffix), `tag`, `timeout`, `flags` (extra `gcloud run deploy` flags), `no_traffic` (default false), `revision_traffic` and `tag_traffic` (mutually exclusive, for example `my-revision=10`) and `update_traffic_flags`. Output: `url`. The deploy identity needs Cloud Run Admin (`roles/run.admin`) and permission to act as the Compute Engine default service account (the page says Service Account User). Other auth routes: a key JSON through the auth action, or ADC on a self-hosted runner hosted on GCP. ([deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun))

Note the `merge` default for `env_vars`. It is like `--update-env-vars`, not like the destructive `--set-env-vars`.

**Gating.** The documented pieces are `no_traffic` plus a later traffic step. The Cloud Run rollouts page says all steps are manual, and that Terraform changes need a manual `terraform apply` each time. It describes no automated rollout. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

**Gating design (content team's advice).** Deploy with `no_traffic: true`. Run smoke tests against the tag URL. Shift traffic in a second job that needs a manual approval. GitHub environment protection rules do this. Their page is now read: a job that references an environment "must follow any protection rules for the environment" before it runs, and required reviewers are the approval gate. Part 7A shows the whole pipeline. Record the previous revision name as a job output, so the rollback job is one command.

### 3.15 Blue/green, canary and automated rollback (added 2026-11, deepening)

On Cloud Run, "blue" and "green" appear only as example revision or tag names. The rollouts page never defines blue/green or canary. The labels below are the content team's reading of the mechanics. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

| Style | Cloud Run mechanics | Trade-off (content team's judgement) |
|---|---|---|
| Blue/green-style | `--no-traffic --tag` to get a test URL, then switch 100% | Instant switch. Both revisions are deployed for a while. Little real-traffic signal before the switch. |
| Canary-style | `--to-revisions REVISION=PERCENTAGE` in steps | A fraction of users meets a problem that shows only under real traffic. You need a metric to judge. |

For a low-traffic lab, tag-URL smoke tests plus one 100% switch are enough.

**Cloud Deploy automated canary.** Google Cloud Deploy can drive the steps. Set `strategy.canary.runtimeConfig.cloudRun.automaticTrafficControl: true`. Then "Cloud Deploy automatically instructs Cloud Run to split traffic between the last stable revision and the new revision". Set `canaryDeployment.percentages: [25, 50, 75]` (omit 100, because the `stable` phase does it). `verify`, `predeploy` and `postdeploy` each take `tasks`. Phases are named `canary-25`, `canary-50`, `canary-75` and `stable`. The custom form is `customCanaryDeployment.phaseConfigs` with `phaseId`, `percentage`, `profiles` and `verify`. ([Cloud Deploy canary for Cloud Run](https://docs.cloud.google.com/deploy/docs/deployment-strategies/canary/cloud-run))

Advancing is manual: `gcloud deploy rollouts advance`, or "Advance rollout" in the console. That page describes **no automatic rollback**. The general canary page adds that an `analysis` stanza on a phase plus an `advanceRolloutRule` automation lets a rollout advance automatically. It says a 100% canary entry is "not allowed for GKE service-based canary, GKE attached clusters, or Cloud Run". ([canary](https://docs.cloud.google.com/deploy/docs/deployment-strategies/canary)) The content team did not read the Cloud Deploy `skaffold.yaml` details from a page.

**Cloud Deploy automation: automatic promotion and rollback (added 2026-11-27, deepening).** Cloud Run itself has no automatic rollback in the pages read. Cloud Deploy automation does. The automation page documents four rule types. ([automation](https://docs.cloud.google.com/deploy/docs/automation))

| Rule type | What it does |
|---|---|
| `promoteReleaseRule` | Promotes a release after a successful rollout to a source target, optionally after a wait, to the next target or a named target. |
| `timedPromoteReleaseRule` | Promotes on a cron schedule. |
| `advanceRolloutRule` | Advances a rollout to the next phase after the previous phase succeeds. Only for targets that use a canary strategy. |
| `repairRolloutRule` | Retries a failed rollout (optional attempt count and wait, can be limited to phases or jobs), and rolls back if the retries fail. |

On rollback the page says "a new rollout is created to rollback to the most recent successful release on the target." If every attempt fails and the attempts are exhausted, the rollout fails. ([automation](https://docs.cloud.google.com/deploy/docs/automation))

An `Automation` is a resource with these top-level keys: `apiVersion: deploy.cloud.google.com/v1`, `kind: Automation`, `metadata` (`name`, `labels`, `annotations`), optional `description`, `suspended` (true or false), `serviceAccount` (required; Cloud Deploy "doesn't use the default service account for automations"), `selector.targets` (a list of `id`, `*` for all targets, or `labels`) and `rules`. Each rule entry is keyed by its type and has an `id`. The same type may appear more than once. ([config files](https://docs.cloud.google.com/deploy/docs/config-files)) The rule keys come from the automation-rules page. `advanceRolloutRule`: `id`, `sourcePhases` (optional; omitted means all phases; case sensitive), `wait` (for example `1m`; the `m` is required; default 0; maximum `20160m`). `repairRolloutRule`: `id`, `phases` and `jobs` (optional, default all), and `repairPhases` holding `retry` (`attempts`, `wait`, `backoffMode` of `LINEAR`, the default, or `EXPONENTIAL`) and/or `rollback` (`destinationPhase`, default `stable`; `disableRollbackIfRolloutPending`, which aborts the rollback if a rollout is pending). At least one of retry or rollback is needed. ([automation rules](https://docs.cloud.google.com/deploy/docs/automation-rules))

A sketch for a Cloud Run canary target (learning prototype):

```yaml
apiVersion: deploy.cloud.google.com/v1
kind: Automation
metadata:
  name: notes-agent-automation
serviceAccount: automation-sa@my-project.iam.gserviceaccount.com
selector:
  targets:
  - id: prod-run
rules:
- advanceRolloutRule:
    id: advance-canary
    wait: 10m
- repairRolloutRule:
    id: repair-or-rollback
    repairPhases:
    - retry:
        attempts: 2
        wait: 5m
    - rollback:
        destinationPhase: stable
```

Not run by the content team — you will run and verify it in the lab.

Read this sketch with care:

- The nesting matches the page's templates: `repairPhases` is a list holding `- retry:` and `- rollback:`, and `sourcePhases` is a list. `my-project` and `prod-run` are placeholders of the content team. ([automation rules](https://docs.cloud.google.com/deploy/docs/automation-rules))
- The automation-rules page never mentions Cloud Run. It says `advanceRolloutRule` "is useful for canary deployments". That the same rules drive a Cloud Run canary target was not read on a page. The pipeline and canary setup (`automaticTrafficControl`, `percentages`) come from the Cloud Run canary page above.
- The page names `sourcePhase` and `toPhase` in prose, but its YAML templates use `sourcePhases` and `destinationPhase`. The sketch uses the template names. The page is also inconsistent about the backoff key: it is called `mode` in one place and `backoffMode` in another. The template and field list use `backoffMode`; the prose says `mode`. Use `backoffMode`. The sketch leaves it unset, so the default `LINEAR` applies.
- Automatic promotion also needs the `analysis` stanza on a phase, as the general canary page says. This lesson did not read the `analysis` keys.

Failure modes:

- **A rollback re-deploys the last release.** It is a new rollout of the most recent successful release. It does not undo side effects. Data a bad release already wrote stays written (content team's reasoning; the page was not read for side-effect handling).
- **A rollback only helps if "last successful" is good.** If a bad release once succeeded its checks, the rollback target can be that one.
- **Retries delay the rollback.** `attempts` times `wait` is time the bad release stays live. Keep both small.
- **No traffic, no signal.** A rule reacts to a failed rollout, not to errors that only appear on one tool call after the rollout succeeded. That still needs your own metric and a minimum request count.

**Automated rollback criteria.** On Cloud Run itself, no metric-based rollback exists in the pages read. A script that checks the error rate over a window and then runs `update-traffic --to-revisions PREV=100` is team-built, not documented. If you build one, require a minimum request count before judging. A quiet service looks healthy when it is only quiet. (Content team's advice.) For a documented example of automated criteria, see the ECS circuit breaker in section 7.

### 3.16 Infrastructure as code (added 2026-11, deepening)

**Infrastructure as code** means you describe the service in files and a tool applies them (gloss: content team's). The Cloud Run rollouts page says Terraform supports gradual rollout and rollback by changing traffic percentages and running `terraform apply` each time. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

The Terraform resource is `google_cloud_run_v2_service`. The brief read it only through a mirror of the v6.2.0 provider docs. The live registry page returned nothing, and no official Cloud Run Terraform page was found (one candidate URL returned 404). Argument names may have moved, so check the live registry. What the mirror showed:

- `traffic { type = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST" percent = 100 }` at the top level. `revision` and `tag` also sit inside `traffic`.
- `template { scaling { max_instance_count = 2 } }`, with `min_instance_count` for the minimum.
- `timeout` as a duration such as `"3.5s"`, and `max_instance_request_concurrency`.
- `startup_probe { initial_delay_seconds = 0 timeout_seconds = 1 period_seconds = 3 failure_threshold = 1 tcp_socket { port = 8080 } }`.
- Secret env: `value_source { secret_key_ref { secret = ... version = "1" } }`. `version` can be `latest` or an integer.
- `ingress = "INGRESS_TRAFFIC_ALL"` and `deletion_protection = false`.

([Terraform mirror](https://third-party-mirror.googlesource.com/terraform-provider-google-beta/+/b9c4dd45f637f009e6ebbee053c562b25e63e4f7/v6.2.0/website/docs/r/cloud_run_v2_service.html.markdown))

**One warning (content team's common-sense advice, not read on a page).** If Terraform owns the service, do not also change traffic by hand with `gcloud`. The next `terraform apply` may revert it.

---

## 4. Architecture and execution flow

### Diagram 1 — the deployed system

```mermaid
flowchart LR
    You["You (deployer): gcloud"] -->|"gcloud run deploy"| CR["Cloud Run"]
    AR["Artifact Registry: images"] --> CR
    SM["Secret Manager: ANTHROPIC_API_KEY, version 1"] -->|"read at instance startup"| A
    subgraph CR2["Cloud Run services"]
        A["agent service (revisions: 001, 002)"]
        M["MCP server service (streamable HTTP)"]
    end
    CR --> CR2
    User["Caller"] -->|"HTTPS"| A
    A -->|"MCP over HTTP, authenticated"| M
    A -->|"model calls"| API["Claude API"]
```

### Diagram 2 — the life of one bad release

```text
revision 001 (good)  100% traffic
        |
        |  deploy --no-traffic --tag candidate
        v
revision 002 created --> instance starts --> secrets resolved --> startup probe
        |                                                            |
        |                                         fails: container shut down
        |                                         passes: revision is ready, 0% traffic
        v
test revision 002 on its tagged URL
        |
        |  update-traffic --to-revisions 002=10
        v
001: 90%   002: 10%   --> errors appear on tool calls
        |
        |  update-traffic --to-revisions 001=100      <-- the rollback
        v
001: 100%  002: 0% (still exists, immutable)
```

### Step by step

1. **You record the current good revision.** List revisions with `gcloud run revisions list --service SERVICE --region REGION` and write down the name of the one serving traffic. ([revisions](https://docs.cloud.google.com/run/docs/managing/revisions)) This is team advice from the brief: record it before each deploy, so that rollback is one command.
2. **You deploy.** `gcloud run deploy SERVICE --image IMAGE_URL` with your flags. ([deploying](https://docs.cloud.google.com/run/docs/deploying))
3. **Cloud Run checks access.** It checks that the service account can access every referenced secret. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))
4. **Cloud Run creates a new revision.** It is immutable. The image tag is resolved to a digest. ([deploying](https://docs.cloud.google.com/run/docs/deploying))
5. **An instance starts.** Secrets exposed as environment variables are resolved now. If one cannot be retrieved, the instance does not start. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))
6. **Your container starts listening** on `0.0.0.0` at the port in `PORT`. It has 4 minutes. ([contract](https://docs.cloud.google.com/run/docs/container-contract))
7. **The startup probe runs.** If it fails, the container is shut down. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks)) If you set a readiness probe, it starts after the startup probe passes. A readiness failure stops new traffic to that instance but does not kill it (section 3.9).
8. **Traffic arrives, according to the routing.** With `--no-traffic`, the new revision receives none until you say so. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
9. **Liveness probes run from now on.** A failed liveness probe kills the container with `SIGKILL`. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))
10. **You move traffic.** `update-traffic --to-revisions REVISION=PERCENTAGE`. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
11. **If the release is bad, you roll back.** `update-traffic --to-revisions GOOD_REVISION=100`. Routing changes immediately. In-flight requests finish and may reach either revision. No health check is re-run. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
12. **Old instances are shut down.** Cloud Run sends `SIGTERM` to all containers, then `SIGKILL` 10 seconds later. ([contract](https://docs.cloud.google.com/run/docs/container-contract)) `SIGTERM` is a polite "please stop" signal your program can catch. `SIGKILL` cannot be caught (content team's gloss). The page recommends installing a `SIGTERM` handler in second-generation environments.

### When a deploy fails its startup probe (added 2026-11, deepening)

What the docs say, and no more:

- The deploy page: "If the health check fails, the revision will be marked as unhealthy and the traffic won't be routed to it." The deployment health check is on by default. It starts an instance and waits for the startup probe. It "can be disabled" to speed deployment. The page names the controls ([deploying](https://docs.cloud.google.com/run/docs/deploying)):
  - gcloud: `--no-deploy-health-check`. To turn it back on, use `--deploy-health-check` ("to re-enable the deployment health check if it was previous disabled").
  - YAML: the annotation `run.googleapis.com/health-check-disabled` with the value `'true'`, under `spec.template.metadata.annotations`.
  - Terraform: `health_check_disabled` set to `true` in the `template` block.
  - **Failure mode:** with the check disabled, a broken revision is not stopped at deploy time. The page does not say what happens to traffic in that case. Do not assume the old revision keeps serving. Test it in a scratch service, and leave the check on for real releases.
- The health checks page: a startup probe that does not succeed within `failureThreshold` x `periodSeconds` means "the container is shut down". It says nothing about traffic. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))
- Cloud Run does not re-check at rollback. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

What the docs do **not** say: that the previous revision keeps serving. That follows from "traffic won't be routed to it", but it is the content team's inference and is unverified. Treat it as a hypothesis to test on a scratch service whose traffic is not pinned. Deploy a revision that fails its probe. Then run `gcloud run revisions list` and call the service URL. The lab's pinned-traffic steps cannot prove it, so record the result as your own observation, not as a documented guarantee.

### One rule about splits that surprises people

Traffic splits persist. Later deployments keep the existing split. After a rollback pins 100% to an old revision, your next deploy will not receive traffic by itself. Use `--to-latest` to return to latest-only routing. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

### How the agent reaches the MCP server

The Cloud Run page gives two shapes. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

| Shape | How the agent connects | Authentication |
|---|---|---|
| **Sidecar**: the MCP server runs as a second container in the same instance as the agent | `http://localhost:PORT` | No extra authentication |
| **Separate services** | The MCP server's HTTPS URL | Service-to-service authentication |

For a client on your own machine, the page recommends one of two routes. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

- IAM invoker permission plus a local proxy: `gcloud run services proxy MCP_SERVER_NAME --region REGION --port=3000`.
- An OIDC ID token sent as `Authorization: Bearer <token>`. The token's audience must match the receiving service's `*.run.app` URL, unless you use custom audiences. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

The brief sources the service-to-service steps in facts 30-31: grant `roles/run.invoker` to the caller, then send an ID token as `Authorization: Bearer <token>`. ([service-to-service](https://docs.cloud.google.com/run/docs/authenticating/service-to-service)) The lab uses them. The brief gives no command for a sidecar deploy.

---

## 5. Small working example

The example deploys two services: `notes-mcp` (your 5.6 server) and `notes-agent` (your agent from 13.3). The service names, the variable `MCP_SERVER_URL` and the secret name are ours. Upper-case words are placeholders. Replace them.

Read every command before you run it. Each deploy needs your approval.

### Part 1 — deploy the MCP server, closed to the public (learning prototype)

```bash
gcloud run deploy notes-mcp \
    --image MCP_IMAGE_URL \
    --port 8000 \
    --region REGION \
    --service-account MCP_SERVICE_ACCOUNT \
    --no-allow-unauthenticated
```

Not run by the content team — you will run and verify it in the lab.

Based on the docs command `gcloud run deploy --image IMAGE_URL --port PORT`. We added the service name and three more flags. Each flag is documented, but the docs do not show them together. Sources: [host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers), [deploying](https://docs.cloud.google.com/run/docs/deploying), [identity](https://docs.cloud.google.com/run/docs/configuring/services/service-identity)

**What each important part does**

- `--image` names the image to run. The tag is resolved to a digest, so this revision always serves that exact image.
- `--port 8000` tells Cloud Run which port to send requests to. The image must listen for HTTP on that port. 8000 is the default port of the 5.6 server.
- `--region` chooses where it runs (13.6).
- `--service-account` sets a dedicated, minimal identity instead of the project default.
- `--no-allow-unauthenticated` keeps the service private. Only an identity with the Cloud Run Invoker role may call it. This is team advice in the brief: default to it for the MCP server.
- The command prints an HTTPS URL. Call it with no credentials and confirm that the call is refused. This links to the refusal you showed in 5.6. The brief does not state the status code Cloud Run returns. Record what you see.

**Two things from 5.6 that change here**

- The 5.6 server listens on `127.0.0.1` by default. Cloud Run requires `0.0.0.0`. ([contract](https://docs.cloud.google.com/run/docs/container-contract)) Without `transport_security=` (a `TransportSecuritySettings` with your allowed host names), the app assumes localhost. It accepts only localhost Host headers and answers any other Host with 421 "Invalid Host header". Behind a real Cloud Run hostname it would reject every request. ([SDK deploy page](https://py.sdk.modelcontextprotocol.io/run/deploy/index.md); resources.md facts 34-35.) See section 3.13.
- The 5.6 server also checks its own bearer token in the `Authorization` header. Cloud Run's OIDC route uses the same header by default. The service-to-service page gives a way out: send the Google ID token in `X-Serverless-Authorization` and keep the 5.6 token in `Authorization`. When both are present, only the former is checked by Cloud Run (section 3.13). The page gives the header value as `Bearer ID_TOKEN`. It does not say what the container receives in `Authorization`, so test that in the lab (optional step B6c).

### Part 2 — deploy the agent with configuration and a pinned secret (learning prototype)

```bash
gcloud run revisions list --service notes-agent --region REGION

gcloud run deploy notes-agent \
    --image AGENT_IMAGE_URL \
    --region REGION \
    --service-account AGENT_SERVICE_ACCOUNT \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL \
    --update-secrets=ANTHROPIC_API_KEY=SECRET_NAME:1 \
    --no-traffic \
    --tag candidate
```

Not run by the content team — you will run and verify it in the lab.

Assembled by the content team from documented flags. The secrets flag is the docs form `--update-secrets=ENV_VAR_NAME=SECRET_NAME:VERSION`. The `KEY=VALUE` form after `--update-env-vars` is our assumption; the brief names the flag but shows no value. Sources: [secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets), [env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables), [rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration), [revisions](https://docs.cloud.google.com/run/docs/managing/revisions)

**What each important part does**

- `revisions list` shows the revisions that exist. Write down the good one first. On a first deploy there is none yet.
- `--update-env-vars` adds one non-secret setting without deleting the others. We do not use `--set-env-vars`, because it is destructive.
- `--update-secrets=ANTHROPIC_API_KEY=SECRET_NAME:1` exposes version `1` of the secret as the environment variable the Anthropic SDK reads. The key never appears in the command, the image or the shell history. The `:1` pins the version.
- `AGENT_SERVICE_ACCOUNT` must hold `roles/secretmanager.secretAccessor`. Cloud Run checks this at deploy time.
- `--no-traffic` creates the revision but sends it no requests.
- `--tag candidate` gives the new revision its own URL for testing. The tag must be lowercase.
- There is no `PORT` setting. Cloud Run injects it, and the agent must read it.

The very first deploy of a service has no earlier revision to keep traffic on. Use `--no-traffic` and `--tag` from the second release onward.

**Where the setup commands come from.** The commands to create the secret, add a version, grant secret access, create a service account and push an image are sourced in resources.md facts 45-50. The lab uses them. Do not guess them.

### Part 3 — add a meaningful health check (design first)

The brief gives the probe flags, their keys and the value-string form (fact 53). The health-checks page gives a full deploy example for the readiness probe only: `gcloud run deploy SERVICE --image=IMAGE_URL --readiness-probe ...` (fact 59). It gives no full command that combines all the probes. So this part is a design. Part 6 turns this design into a command, and the lab runs it.

| Choice | Value | Why |
|---|---|---|
| Flag | `--startup-probe` | Decides whether the container is ready for traffic. |
| Key `httpGet.path` | `/health` | An HTTP check of a path your service answers. |
| Key `periodSeconds` | 10 | Check every 10 seconds. |
| Key `timeoutSeconds` | 5 | Must not exceed `periodSeconds`. |
| Key `failureThreshold` | 6 | Startup window is 6 x 10 = 60 seconds, well under the 600 limit. |
| Flag | `--liveness-probe` | Same `httpGet` keys. Restarts a container that has stopped working. |

Flag and key names from [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks). The values are ours. The other documented keys are `tcpSocket.port`, `httpGet.port`, `grpc.port`, `grpc.service` and `initialDelaySeconds`. The YAML form uses `startupProbe` and `livenessProbe` blocks.

On the command line the keys are joined with commas and no spaces, for example `httpGet.path=/health,httpGet.port=8080,periodSeconds=10` (fact 53, [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks)). Your service must also answer on the path you choose. The brief has no code for a health endpoint, so the lab covers writing one.

What should `/health` check? Something that fails when the service cannot do its job. For example: required settings are present, and the MCP server can be reached. Do not call the model in a health check. A probe runs every few seconds, and model calls cost money. (Content team's advice.)

### Part 4 — release gradually, then roll back (production-ready command forms)

```bash
gcloud run services update-traffic notes-agent --to-revisions NEW_REVISION=10

# rollback:
gcloud run services update-traffic notes-agent --to-revisions GOOD_REVISION=100

# later, when a fixed release is ready and you want latest-only routing again:
gcloud run services update-traffic notes-agent --to-latest
```

Not run by the content team — you will run and verify it in the lab.

The first two commands are the docs forms `update-traffic SERVICE --to-revisions REVISION=PERCENTAGE` and `REVISION=100`, with our service name. `--to-latest` is a documented flag; the full third line is ours. Source: [rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)

**What each important part does**

- The first command sends 10% of requests to the new revision. The rest stay on the old one.
- The rollback command sends everything to the good revision. It takes effect immediately, but in-flight requests finish and may reach either revision.
- After the rollback, the split stays pinned. `--to-latest` unpins it.
- Clean up the test tag with `--remove-tags candidate`. Tagged revisions can add cost through revision-level minimum instances.
- Inspect the bad revision with `gcloud run revisions describe REVISION --region REGION` to see what it was running. ([revisions](https://docs.cloud.google.com/run/docs/managing/revisions))

**Making the bad release concrete and safe (team advice in the brief).** In the lab you will build two bad versions on purpose.

1. One that fails the health check at startup. It should never receive traffic.
2. One that starts and passes the check but returns errors on a tool call. Only real requests expose it. That is why you send 10% first.

### Part 5 — the no-account route: Docker Compose (learning prototype)

```yaml
services:
  mcp:
    image: notes-mcp:v1
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 20s
  agent:
    image: notes-agent:v2
    depends_on:
      mcp:
        condition: service_healthy
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. It is not copied from a docs page: the brief has no full Compose example. The key names and the `test` form come from the docs. The time values, their `10s` format, the `/health` path and the image names are ours and unverified. Start from your own 13.3 Compose file and add only the `healthcheck` and `depends_on` parts. Sources: [compose spec](https://docs.docker.com/reference/compose-file/workload-spec/), [startup order](https://docs.docker.com/compose/how-tos/startup-order/)

**What each important part does**

- `healthcheck.test` is the command run inside the container. It is a string, or a list that starts with `NONE`, `CMD` or `CMD-SHELL`. The docs example is `["CMD", "curl", "-f", "http://localhost"]`. The command must exist inside the image. Check that yours has it.
- `interval`, `timeout` and `retries` control timing, like the probe settings in 3.6.
- `start_period` gives the container time to start. Failures during it do not count toward `retries`. Once a check succeeds, later consecutive failures count.
- `depends_on` with `condition: service_healthy` makes the agent wait until the MCP server passes its health check. The other conditions are `service_started` (running, not necessarily ready) and `service_completed_successfully` (ran to completion and exited successfully).
- **Rollback here** means changing `notes-agent:v2` back to `notes-agent:v1` and starting again with the command from 13.3. (Team advice in the brief.)

**What this route does not show:** immutable revisions, traffic splitting, a secret store, or a host-side identity check. It simulates a hosted rollback. It does not equal one.

### Part 6 — turn the Part 3 design into a command, with all three probes (added 2026-11, deepening) (learning prototype)

```bash
gcloud run deploy notes-agent \
    --image AGENT_IMAGE_URL \
    --region REGION \
    --startup-probe httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=5,failureThreshold=6 \
    --liveness-probe httpGet.path=/live,httpGet.port=8080,periodSeconds=10 \
    --readiness-probe httpGet.path=/ready,httpGet.port=8080,periodSeconds=10 \
    --timeout=600 \
    --no-traffic \
    --tag candidate
```

Not run by the content team — you will run and verify it in the lab.

Assembled by the content team. Each probe flag and its comma-joined value form is documented separately (resources.md facts 53 and 59). The page shows no deploy that uses all three together. The values, the paths `/live` and `/ready`, and port 8080 are ours. If you pass `--port`, make `httpGet.port` match it. Sources: [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks), [request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout)

**What each important part does**

- The startup window is 6 x 10 = 60 seconds. The check must pass inside it, or the container is shut down.
- `/live` should prove only that the process is alive. `/ready` checks cheap dependencies and never calls the model (section 3.9).
- `--timeout=600` sets a 10-minute request limit. Pick a value above your longest agent run.
- To watch readiness in the lab, make `/ready` return a failure status on purpose. The instance should stop getting new traffic but not be killed. Check that in the logs. Any `2XX` or `3XX` response is a success, and everything else is a failure ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks)). So the `503` from `/ready` counts as a failure. Record what you see in the logs. A readiness endpoint that redirected would pass.

### Part 7 — deploy from GitHub Actions (added 2026-11, deepening) (learning prototype)

```yaml
jobs:
  job_id:
    runs-on: ubuntu-latest
    permissions:
      contents: 'read'
      id-token: 'write'
    steps:
    - uses: 'actions/checkout@v7'
    - uses: 'google-github-actions/auth@v3'
      with:
        workload_identity_provider: 'projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider'
        service_account: 'my-service-account@my-project.iam.gserviceaccount.com'
    - id: 'deploy'
      uses: 'google-github-actions/deploy-cloudrun@v3'
      with:
        service: 'hello-cloud-run'
        image: 'us-docker.pkg.dev/cloudrun/container/hello:latest'
        no_traffic: true
```

Not run by the content team — you will run and verify it in the lab.

Merged from the `auth` README skeleton and the `deploy-cloudrun` README lines. The brief says it merged them, since the deploy page was read as a summary. The `no_traffic: true` line is a documented input added by us. Sources: [auth](https://github.com/google-github-actions/auth), [deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun). Replace the sample project number, pool, provider, service account, service name and image with yours.

**What each important part does**

- `id-token: 'write'` lets the job request an OIDC token. Without it, WIF cannot work.
- `workload_identity_provider` names the pool and provider you created. Its attribute condition limits which repositories may enter.
- `service_account` is the account to impersonate. It needs `roles/run.admin` and permission to act as the runtime service account.
- `no_traffic: true` creates the revision with no traffic. A later job, after smoke tests on the tag URL and an approval, moves traffic. The `url` output gives the address.
- The action runs a deploy. Your image must be built and pushed before it. Part 7A shows that step and the approval gate.

### Part 7A — build and push, then gate and promote (added 2026-11-27, deepening) (learning prototype)

A pipeline has four jobs in a row: build and push the image, deploy with no traffic, wait for a human, move traffic. Each later job uses `needs:` ("identify any jobs that must complete successfully before this job will run"). If a needed job fails or is skipped, the jobs after it are skipped. ([workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**Job 1: build and push.** It runs after `google-github-actions/auth@v3`. The push commands are from Artifact Registry: `gcloud auth configure-docker LOCATION-docker.pkg.dev`, then `docker tag` and `docker push` to `LOCATION-docker.pkg.dev/PROJECT-ID/REPOSITORY/IMAGE:TAG`. ([push and pull](https://docs.cloud.google.com/artifact-registry/docs/docker/pushing-and-pulling)) Tag the image with the commit SHA, so every image names the code it came from.

```yaml
jobs:
  build_push:
    runs-on: ubuntu-latest
    permissions:
      contents: 'read'
      id-token: 'write'
    env:
      IMAGE: us-central1-docker.pkg.dev/my-project/notes-repo/notes-agent:${{ github.sha }}
    steps:
    - uses: 'actions/checkout@v7'
    - uses: 'google-github-actions/auth@v3'
      with:
        workload_identity_provider: 'projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider'
        service_account: 'my-service-account@my-project.iam.gserviceaccount.com'
    - run: gcloud auth configure-docker us-central1-docker.pkg.dev
    - run: docker build -t "$IMAGE" .
    - run: docker push "$IMAGE"
```

Not run by the content team — you will run and verify it in the lab.

What to know:

- `docker build -t NAME .` is from topic 13.3. `docker build -t "$IMAGE"` already carries the full registry path, so a separate `docker tag` is not needed. The page shows `docker tag` because it starts from a local image name.
- **Role for the push.** The deployer needs the Artifact Registry Writer role, `roles/artifactregistry.writer`, described as "Read and write artifacts." The Reader role, `roles/artifactregistry.reader`, "View and get artifacts" and cannot push. The access-control page, as summarised, never uses the word "push", so Writer for CI is an inference from "write". Verify it on the page. ([access control](https://docs.cloud.google.com/artifact-registry/docs/access-control))
- **Not read on any page in the brief:** the `run:` step key, the `env:` block, the `${{ github.sha }}` context name, and whether the runner already has `gcloud` installed. Check GitHub's workflow syntax and contexts pages and the `auth` README before you rely on them. The values `us-central1`, `my-project` and `notes-repo` are placeholders. The repository must already exist (fact 45).
- This job needs a way to hand the image name to the next job. The brief does not cover job outputs. In a first version, rebuild the same name from `${{ github.sha }}` in each job.

**Jobs 2 and 3: deploy with no traffic, then promote behind an approval.** The gate is a GitHub **environment** with **required reviewers**. A job opts in with `environment:`. It takes a name (`environment: production`) or an object with `name` and `url`. ([workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)) On the environment's settings page you can add required reviewers: "Enter up to 6 people or teams. Only one of the required reviewers needs to approve the job for it to proceed." You can also turn on "Prevent self-review", add a wait timer, and restrict deployment branches and tags. Environment secrets "are only available to workflow jobs that use the environment", and only after the rules pass. ([environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment))

```yaml
  deploy_no_traffic:
    needs: build_push
    runs-on: ubuntu-latest
    permissions: { contents: 'read', id-token: 'write' }
    steps:
    - uses: 'google-github-actions/auth@v3'
      with:
        workload_identity_provider: 'projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider'
        service_account: 'my-service-account@my-project.iam.gserviceaccount.com'
    - uses: 'google-github-actions/deploy-cloudrun@v3'
      with:
        service: 'notes-agent'
        image: 'us-central1-docker.pkg.dev/my-project/notes-repo/notes-agent:${{ github.sha }}'
        no_traffic: true
        tag: 'candidate'
  promote:
    needs: deploy_no_traffic
    environment: production
    runs-on: ubuntu-latest
    permissions: { contents: 'read', id-token: 'write' }
    steps:
    - uses: 'google-github-actions/auth@v3'
      with:
        workload_identity_provider: 'projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider'
        service_account: 'my-service-account@my-project.iam.gserviceaccount.com'
    - uses: 'google-github-actions/deploy-cloudrun@v3'
      with:
        service: 'notes-agent'
        tag_traffic: 'candidate=100'
```

Not run by the content team — you will run and verify it in the lab.

What happens: `deploy_no_traffic` creates the revision with no traffic and the tag `candidate` (inputs `no_traffic` and `tag`, resources.md fact 73). Smoke-test the tag URL. `promote` waits for the first job, then waits for a reviewer to approve `production`, then moves traffic. ([deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun))

**What could not be verified here:**

- `tag_traffic` and `revision_traffic` are documented inputs and are mutually exclusive. The page's example value is `my-revision=10`. The value `candidate=100` follows the `--to-tags TAG_NAME=TRAFFIC_PERCENT` form (fact 22) by analogy.
- Whether the action accepts a traffic-only call with no `image`, `source` or `metadata`. The brief did not read that. If it refuses, the documented fallback is one command in a `run:` step: `gcloud run services update-traffic notes-agent --to-tags candidate=100` (fact 22), or `--to-revisions REVISION=100` (fact 19).
- A complete build, push, deploy and promote workflow was not found in one official page. This one is assembled from facts 45, 46, 73 to 75, 106 and 107.

**Failure modes of the gate.**

- A workflow that names an environment that does not exist creates one with that name. It then has no protection rules (inference from the page). A typo in `environment:` skips the approval. Check that the approval prompt really appears on the first run.
- The page says GitHub Free supports environments only for public repositories. Private repositories need GitHub Team or Pro (or an organisation on Team). Without a plan that allows it, the gate is not available.
- If `deploy_no_traffic` fails or is skipped, `promote` is skipped, unless `always()` is used in its `if`. Do not add `always()` to the promote job.
- Approval proves a human clicked. It does not prove the tag URL was tested. Make the smoke test a step in `deploy_no_traffic`, so the reviewer sees its result.

### Part 8 — rolling back a non-code change (added 2026-11, deepening) (design only)

Say the model ID is set by an env var, and a change to it makes answers worse.

1. The change was a deploy with a changed env var, so it created a new revision (section 3.12).
2. `gcloud run revisions list --service notes-agent --region REGION` shows the revision before it.
3. `update-traffic --to-revisions OLD_REVISION=100` restores the old model ID and, if pinned, the old secret version. No rebuild is needed.

If the prompt was fetched from a store outside the revision, this does nothing for it. That is why section 3.12 says to put the prompt in the image or the env.

### Clean up

Delete the services after the lab to avoid charges, and keep your spending alert from 13.6 on. (Team advice in the brief.) The delete command is `gcloud run services delete SERVICE --region REGION` (fact 51, [managing services](https://docs.cloud.google.com/run/docs/managing/services)).

---

## 6. Real-world use

A production deployment keeps the same parts. The differences are in discipline.

**Releases**

- Every release goes out with `--no-traffic`, gets tested on a tagged URL, and then receives traffic in steps. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
- The name of the last good revision is recorded before each deploy. (Team advice in the brief.)
- A settings change is treated as a release, because it creates a new revision. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))
- Old revisions are kept. A service can hold up to 1000. Past that, the oldest are deleted automatically. You cannot delete a revision that is receiving traffic, the service's only revision, or its latest revision. Deletion cannot be undone. ([revisions](https://docs.cloud.google.com/run/docs/managing/revisions))

**Secrets**

- Each secret is pinned to a version. Rotation is a new version plus a new revision. (Team advice in the brief.)
- A rolled-back revision still points at its old secret version. If that version was revoked, the old revision cannot start new instances. Rollback does not verify external dependencies. (Content team's reasoning from the [secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets) and [rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration) facts.)
- Each service has its own service account, holding only the roles it needs. ([identity](https://docs.cloud.google.com/run/docs/configuring/services/service-identity))

**Health**

- Both probes are set explicitly, with an HTTP path that tests something real. The default TCP startup probe only shows that a port is open. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))
- The service handles `SIGTERM`, because it has 10 seconds before `SIGKILL`. ([contract](https://docs.cloud.google.com/run/docs/container-contract)) For an agent this matters: a long agent loop may be cut off mid-task. (Content team's observation.)

**Access**

- The MCP server stays private (`--no-allow-unauthenticated`). The agent reaches it as a sidecar or through service-to-service authentication. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))
- A person approves public exposure. (Team advice in the brief.)

**Production additions (added 2026-11, deepening)**

- The pipeline deploys with `no_traffic: true`, tests the tag URL, and shifts traffic in a gated second job. The CI identity uses Workload Identity Federation with an attribute condition, not a stored key (section 3.14).
- Probes are split: liveness proves the process is alive, readiness checks cheap dependencies, neither calls the model (section 3.9).
- `--timeout`, concurrency and minimum instances are set from measured agent runs, not left at defaults. Long jobs go async (section 3.10).
- The MCP server is stateless where possible, so any instance can serve any request. Clients re-initialize on a 404 (section 3.11).
- Model ID, prompt file and secret version ship inside the revision, so one traffic switch reverts them together (section 3.12). Risky behaviours get a kill-switch flag.
- Ingress is set on purpose. The `run.app` URL is disabled only after checking that no scheduler or queue depends on it (section 3.13).
- If Terraform owns the service, traffic changes go through Terraform too (section 3.16).

**What comes next**

A health check tells the host whether to route traffic. It does not tell you that answers are good. Topic 13.8 adds alerts on error rate, latency and cost. Topic 13.9 covers diagnosing the failure after you have rolled back.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Rollback does not undo effects.** It changes routing only. Anything the bad release already did, such as tool calls that wrote data, stays done. (Content team's reasoning. The page says only that rollback changes routing.)
- **Rollback is not instant and not verified.** In-flight requests may reach either revision. Health checks are not re-run. External dependencies are not checked. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
- **A passing health check proves little.** It proves what the check tests and nothing more. A release that fails only on one tool call passes it. (Team advice in the brief.)
- **Liveness probes can cause harm.** A failed liveness probe kills the container. A check that is too strict or too slow can kill a healthy one. `timeoutSeconds` defaults to 1 second. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))
- **Env-var secrets are read once.** They are resolved at instance startup. A new secret version needs a new revision. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))
- **No stdio.** A stdio MCP server cannot run on Cloud Run. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))
- **Fixed windows.** 4 minutes to start listening, 600 seconds (1800 for GPU) for the startup probe window, 10 seconds between `SIGTERM` and `SIGKILL`. ([contract](https://docs.cloud.google.com/run/docs/container-contract), [health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))
- **Cloud Run is the worked example.** The Cloud Run material is verified against Cloud Run pages. Other hosts get a short, separate treatment below. Azure, Fly.io and Railway were not researched.
- **Cloud Run itself has no automatic rollback in the pages read; Cloud Deploy automation does** (`repairRolloutRule`, section 3.15). On Cloud Run alone, rollback is a manual command or a script you build. A Cloud Deploy rollback re-deploys the last release and does not undo side effects.
- **SSE together with the request timeout is not verified** on Cloud Run. Only the WebSockets page says streams are subject to the timeout (section 3.10).
- **Terraform names come from a v6.2.0 mirror**, not the live registry (section 3.16).
- **Custom bearer plus IAM coexistence is documented** through `X-Serverless-Authorization` (section 3.13). The value form is documented as `Bearer ID_TOKEN`. Not documented: what the container receives in `Authorization`, and the refusal status code. Test both in the lab.

**Alternatives**

| Choice | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Secret as environment variable, pinned ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)) | Checked at startup. The instance does not start if the secret is missing. | Rotation needs a new revision. | Established |
| Secret as mounted file ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)) | Always fetches the latest version by default. | No startup check. A bad new version reaches the service without a release. | Established |
| Deploy straight to live traffic | One command. | Every user meets a bad release at once. | Established |
| `--no-traffic`, then a percentage ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)) | Few users meet a bad release. | More steps. Splits persist until you use `--to-latest`. | Established |
| MCP server as a sidecar ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers)) | `localhost`, no extra authentication. | Only that one agent can use the server. | Emerging |
| MCP server as a separate service ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers)) | Several clients can share it. It is released and rolled back separately. | Needs service-to-service authentication. | Emerging |
| Docker Compose on your machine ([startup order](https://docs.docker.com/compose/how-tos/startup-order/)) | No account and no hosting cost. | Simulates rollback only. | Learning route |

**Other hosts (added 2026-11, deepening)**

The same four ideas (config, secrets, health, rollback) appear elsewhere with different names. Established.

| Host | What the docs say | Source |
|---|---|---|
| **Amazon ECS blue/green** | Two production environments. You validate with test traffic before production traffic. "Bake time" is "the duration when both blue and green service revisions are running simultaneously after the production traffic has shifted". Lifecycle hooks are a Lambda function or a pause point (`ContinueServiceDeployment` resumes). It may double resource usage. Blue is kept running until bake time expires, which eases rollback. Headless services are replaced, but traffic is not managed. | [ECS blue/green](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-type-blue-green.html) |
| **Amazon ECS rolling update with circuit breaker** | Automated rollback criteria (below). | [circuit breaker](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html) |
| **Kubernetes Deployment** | Rollback commands, strategy defaults (below). | [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) |
| **AWS App Runner** | Its page banner says it "is no longer open to new customers". AWS recommends Amazon ECS Express Mode (that page was not opened). Health check defaults: protocol TCP, path `/`, interval 5, timeout 2, healthy threshold 1, unhealthy threshold 5 (API parameter `HealthCheckConfiguration`). | [App Runner health check](https://docs.aws.amazon.com/apprunner/latest/dg/manage-configure-healthcheck.html) |

**ECS circuit breaker (a documented automated rollback).** Config: `--deployment-configuration "deploymentCircuitBreaker={enable=true,rollback=true}"` with `--deployment-controller type=ECS`. It rolls back to the most recent `COMPLETED` deployment. Stage 1 counts tasks that fail to reach `RUNNING`. Stage 2 counts failed health checks (load balancer, Cloud Map, container). `thresholdConfiguration` has type `BOUNDED_PERCENT` (the default; default value 50, result clamped to 3 to 200, rounded up), `UNBOUNDED_PERCENT` or `COUNT`. `resetOnHealthyTask` defaults to true, so only consecutive failures count. `rolloutState` is `IN_PROGRESS`, `COMPLETED` or `FAILED` in `DescribeServices`. It works only with the rolling-update (`ECS`) deployment controller. The page recommends an EventBridge rule on `SERVICE_DEPLOYMENT_FAILED`. ([circuit breaker](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html))

```
aws ecs create-service \
     --service-name MyService \
     --deployment-controller type=ECS \
     --desired-count 3 \
     --deployment-configuration "deploymentCircuitBreaker={enable=true,rollback=true}" \
     --task-definition sample-fargate:1 \
     --launch-type FARGATE
```

Not run by the content team — you will run and verify it in the lab. (Learning prototype; reading only, no AWS account is required. Adapted from the ECS page: placeholder markers and the platform and network lines were dropped, so a real run also needs a network configuration.)

**Kubernetes.** Commands: `kubectl rollout history deployment/NAME` (add `--revision=N` for one revision), `kubectl rollout undo deployment/NAME` and `kubectl rollout undo deployment/NAME --to-revision=N`. Defaults: `.spec.strategy.rollingUpdate.maxUnavailable` 25%, `maxSurge` 25%, `.spec.progressDeadlineSeconds` 600, `.spec.revisionHistoryLimit` 10. Setting `revisionHistoryLimit` to 0 means the Deployment "will not be able to roll back". The page says rollback is for when a Deployment "is not stable, such as crash looping". It does not say Kubernetes rolls back automatically. ([Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/))

```shell
kubectl rollout history deployment/nginx-deployment
kubectl rollout undo deployment/nginx-deployment --to-revision=2
```

Not run by the content team — you will run and verify it in the lab. (Learning prototype; copied from the Kubernetes page.)

**Concept map (content team's mapping, not from one page).** A Cloud Run revision plays the role of an ECS task definition revision or a Kubernetes ReplicaSet. A Cloud Run traffic split plays the role of ALB weights or a Deployment surge. Do not treat it as exact.

**When not to deploy to a host**

- When only you use the agent, on your own machine. Topic 5.6 made the same point for remote MCP servers: stdio is simpler and has no network door to guard.
- When you have not set a spending alert (13.6), or cannot keep the MCP server private. (Content team's advice.)

**When not to rely on rollback**

- When the release changed something outside the service, such as stored data or a secret that has since been revoked. The old code may not work with the new state. Rollback does not verify external dependencies. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

---

## 8. Common mistakes

**1. Listening on `127.0.0.1` or a hardcoded port**

- *How to spot it:* the deploy fails or the revision never becomes ready, although the container runs fine on your laptop.
- *How to fix it:* listen on `0.0.0.0` and read the port from `PORT`, or pass `--port` to match your server. ([contract](https://docs.cloud.google.com/run/docs/container-contract), [host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

**2. Setting `PORT` yourself**

- *How to spot it:* `PORT` appears in your env-var flags or file.
- *How to fix it:* remove it. Cloud Run injects it. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))

**3. Using `--set-env-vars` to change one value**

- *How to spot it:* after a small settings change, other variables are gone and the service misbehaves.
- *How to fix it:* use `--update-env-vars`. `--set-env-vars` deletes variables not in the new list. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables))

**4. Putting the API key in an environment variable flag, the image or a log**

- *How to spot it:* `ANTHROPIC_API_KEY=sk-...` appears in a command, a Dockerfile, shell history or log output.
- *How to fix it:* store it in the secret store and pass it with `--update-secrets`. If it leaked, rotate it: a new version and a new revision. (Team advice in the brief; flag form from [secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets).)

**5. Using `latest` for an env-var secret**

- *How to spot it:* the flag ends in `:latest`. Google recommends pinning, not `latest`. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)) Content team's inference, not stated on the page: because env-var secrets are "resolved at instance startup time", two instances of one revision that start at different times could resolve `latest` to different versions.
- *How to fix it:* pin a version number. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)) (The "bad version arrives without a release" effect belongs to volume-mounted secrets, which fetch the latest version by default. See the alternatives table in section 7.)

**6. The service account cannot read the secret**

- *How to spot it:* the deploy is rejected at the access check, or the instance does not start.
- *How to fix it:* grant `roles/secretmanager.secretAccessor` to the service identity, not to yourself. ([secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets))

**7. Deploying a stdio MCP server**

- *How to spot it:* the server code ends in `mcp.run(transport="stdio")`, and the service never answers HTTP.
- *How to fix it:* use the streamable HTTP version from 5.6. ([host-mcp](https://docs.cloud.google.com/run/docs/host-mcp-servers))

**8. Opening the MCP server to the public by accident**

- *How to spot it:* `--allow-unauthenticated` in the command, or you answered the deploy prompt without reading it. A call with no credentials succeeds.
- *How to fix it:* deploy with `--no-allow-unauthenticated` and prove that an unauthenticated call is refused. ([deploying](https://docs.cloud.google.com/run/docs/deploying))

**9. No health check, or one that always says yes**

- *How to spot it:* no probe flags, so only the default TCP startup probe runs. Or `/health` returns `200` without testing anything, and a broken release receives traffic.
- *How to fix it:* set an HTTP startup probe on a path that checks something meaningful. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks); team advice in the brief.)

**10. Probe timing that cannot work**

- *How to spot it:* the configuration is rejected, or healthy containers are killed.
- *How to fix it:* keep `timeoutSeconds` at or below `periodSeconds`, keep `failureThreshold` x `periodSeconds` at or below 600, and give slow starts enough room. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

**11. Not knowing which revision was good**

- *How to spot it:* during an incident you are reading the revision list and guessing.
- *How to fix it:* record the good revision name before every deploy. Use `--revision-suffix` to give revisions names you recognise. (Team advice in the brief; [deploying](https://docs.cloud.google.com/run/docs/deploying).)

**12. Believing rollback proved the service is healthy**

- *How to spot it:* you rolled back and stopped looking, but errors continue.
- *How to fix it:* test the service after the rollback yourself. Rollback does not re-run health checks or verify external dependencies, and in-flight requests may still reach the bad revision. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

**13. The fixed release gets no traffic after a rollback**

- *How to spot it:* you deploy the fix, and the old revision still serves 100%.
- *How to fix it:* splits persist. Run `update-traffic` with `--to-latest`, or move traffic to the new revision explicitly. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

**14. Leaving tags and services behind**

- *How to spot it:* old tagged revisions and lab services still exist, and charges appear. Tags allocate minimum instances only when minimum instances are set at the revision level, not at the service level.
- *How to fix it:* remove unused tags with `--remove-tags`, and delete the lab services. ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration); team advice in the brief.)

**15. In Compose, using `depends_on` without a health condition**

- *How to spot it:* the agent starts, fails to reach the MCP server, and works if restarted a moment later.
- *How to fix it:* `service_started` only means the container is running. Use `condition: service_healthy` and give the MCP server a `healthcheck`. ([startup order](https://docs.docker.com/compose/how-tos/startup-order/))

**Added 2026-11, deepening: mistakes 16 to 25**

**16. Making liveness depend on a downstream service**

- *How to spot it:* when the MCP server or another dependency goes down, every agent instance restarts, and the outage gets worse.
- *How to fix it:* liveness proves only that the process is alive. Put dependency checks in readiness. A readiness failure stops new traffic and does not kill the instance. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks); design advice is the content team's.)

**17. Expecting readiness to be a hard gate or to restart things**

- *How to spot it:* a failing instance still receives a request, or you expect it to be replaced.
- *How to fix it:* readiness only stops new traffic past the threshold. Cloud Run can route to a new instance before the first readiness probe completes. With session affinity, requests keep going to the same instance even if readiness fails. ([health checks](https://docs.cloud.google.com/run/docs/configuring/healthchecks))

**18. Request timeout shorter than the longest agent run**

- *How to spot it:* callers get HTTP 504 on long runs, yet the instance logs show work continuing.
- *How to fix it:* raise `--timeout` (up to 60 minutes) or make long jobs async. Cloud Run returns the 504 and the instance may keep processing. ([request timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout))

**19. Background work after the response**

- *How to spot it:* work started after replying stalls or never finishes.
- *How to fix it:* request-based billing gives CPU only during request processing. Use `--no-cpu-throttling`, or move the work to Cloud Tasks. ([CPU allocation](https://docs.cloud.google.com/run/docs/configuring/cpu-allocation))

**20. Keeping MCP session state only in instance memory**

- *How to spot it:* a follow-up call fails with 404 or loses its state, only sometimes.
- *How to fix it:* make the server stateless, or keep state in an external store keyed by the session id. Clients must re-initialize on a 404. Session affinity is best effort. ([MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [session affinity](https://docs.cloud.google.com/run/docs/configuring/session-affinity))

**21. Putting the MCP server behind a hostname without `transport_security`**

- *How to spot it:* every request fails with a generic transport error. The server log shows `421 Misdirected Request` and "Invalid Host header".
- *How to fix it:* pass `transport_security=` with `allowed_hosts` listing both the bare host and the `:*` form. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/index.md))

**22. Changing traffic by hand while Terraform owns the service**

- *How to spot it:* a rollback you made with `gcloud` disappears after the next `terraform apply`.
- *How to fix it:* change the `traffic` block and apply, or leave the service to one tool. (Content team's advice; the rollouts page says Terraform needs an apply each time.) ([rollouts](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))

**23. A CI pipeline with a long-lived key, or a pool with no attribute condition**

- *How to spot it:* a key JSON is stored in repository secrets, or the provider was created without `--attribute-condition`.
- *How to fix it:* use Workload Identity Federation with `id-token: 'write'` and an attribute condition. The page says: "Always add an Attribute Condition to restrict entry into the Workload Identity Pool." ([auth](https://github.com/google-github-actions/auth))

**24. Rolling back code but not what the code reads**

- *How to spot it:* after a rollback, answers are still wrong. The prompt or schema lives outside the revision.
- *How to fix it:* ship model ID, prompt file and tool-schema version inside the revision (image or env). Use expand/migrate/contract for schema changes, and a kill-switch flag for risky behaviour. No documented way to roll back prompts was found. ([env vars](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables), [parallel change](https://martinfowler.com/bliki/ParallelChange.html))

**25. Disabling the default URL, then losing scheduled calls**

- *How to spot it:* Cloud Scheduler, Cloud Tasks, Eventarc or Pub/Sub calls start failing after `--no-default-url`.
- *How to fix it:* those services use the `run.app` URL. Restore it with `--default-url`, or move them to a custom URL first. ([ingress](https://docs.cloud.google.com/run/docs/securing/ingress))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You run `gcloud run deploy` for the agent with a pinned secret and `--no-traffic`. Describe everything that happens from that command until the new revision serves 10% of requests. Include the access check, the revision, the secret, the port, the startup probe and the traffic command. Say at which points the release can fail, and what the user sees in each case.
2. A new release passes its health check, receives traffic and returns errors on one tool call. Give the exact steps you take, in order. Then name three things the rollback does not do, and explain why your next deploy might receive no traffic.
3. A teammate proposes this setup: the API key passed with `--set-env-vars`, the secret version `latest`, no probe flags, and the MCP server deployed with `--allow-unauthenticated` "so the agent can reach it". Say what is wrong with each of the four choices and what you would use instead.

**Added 2026-11, deepening**

4. Compare the startup, liveness and readiness probes: what each asks, what a failure does, and what each endpoint for an agent should and should not check. Say why a liveness check on the MCP server could turn a small outage into a bigger one.
5. Your agent runs for 12 minutes on some requests, and the MCP server holds per-session state. Say which Cloud Run settings you change and why. Say what the client does when a session returns 404, and what design avoids the problem.
6. Describe a CI job that deploys a new revision without sending it traffic, and a second job that promotes it. Say how the job authenticates without a stored key, and how you would roll back a bad model-ID change. Name one thing Cloud Run does not do automatically, and say how ECS differs.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Cloud Run: host MCP servers — https://docs.cloud.google.com/run/docs/host-mcp-servers
- Cloud Run: deploying container images — https://docs.cloud.google.com/run/docs/deploying
- Cloud Run: container runtime contract — https://docs.cloud.google.com/run/docs/container-contract
- Cloud Run: environment variables — https://docs.cloud.google.com/run/docs/configuring/services/environment-variables
- Cloud Run: configure secrets — https://docs.cloud.google.com/run/docs/configuring/services/secrets
- Cloud Run: service identity — https://docs.cloud.google.com/run/docs/configuring/services/service-identity
- Cloud Run: health checks — https://docs.cloud.google.com/run/docs/configuring/healthchecks
- Cloud Run: rollouts, rollbacks, traffic migration — https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration
- Cloud Run: managing revisions — https://docs.cloud.google.com/run/docs/managing/revisions
- Cloud Run: service-to-service authentication — https://docs.cloud.google.com/run/docs/authenticating/service-to-service
- Cloud Run: managing services — https://docs.cloud.google.com/run/docs/managing/services
- Cloud Run: logging — https://docs.cloud.google.com/run/docs/logging
- Google Cloud projects — https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects
- Google Cloud free features — https://docs.cloud.google.com/free/docs/free-cloud-features
- MCP Python SDK (used in the lab): https://py.sdk.modelcontextprotocol.io/run/deploy/index.md , https://py.sdk.modelcontextprotocol.io/run/authorization/index.md , https://py.sdk.modelcontextprotocol.io/client/transports/ , https://py.sdk.modelcontextprotocol.io/migration/ , https://pypi.org/pypi/mcp/json
- google-auth — https://googleapis.dev/python/google-auth/latest/reference/google.oauth2.id_token.html , https://googleapis.dev/python/google-auth/latest/user-guide.html
- Artifact Registry, Secret Manager and IAM setup commands (used in the lab): https://docs.cloud.google.com/artifact-registry/docs/docker/pushing-and-pulling , https://docs.cloud.google.com/artifact-registry/docs/repositories/create-repos , https://docs.cloud.google.com/secret-manager/docs/creating-and-accessing-secrets , https://docs.cloud.google.com/secret-manager/docs/add-secret-version , https://docs.cloud.google.com/secret-manager/docs/manage-access-to-secrets , https://docs.cloud.google.com/iam/docs/service-accounts-create
- Docker Compose file reference: services — https://docs.docker.com/reference/compose-file/workload-spec/
- Docker Compose: control startup order — https://docs.docker.com/compose/how-tos/startup-order/

**Added 2026-11, deepening (read 2026-11-27, same processed-summary tool)**

- Cloud Run: request timeout — https://docs.cloud.google.com/run/docs/configuring/request-timeout
- Cloud Run: concurrency — https://docs.cloud.google.com/run/docs/about-concurrency
- Cloud Run: minimum instances — https://docs.cloud.google.com/run/docs/configuring/min-instances
- Cloud Run: CPU allocation — https://docs.cloud.google.com/run/docs/configuring/cpu-allocation
- Cloud Run: session affinity — https://docs.cloud.google.com/run/docs/configuring/session-affinity
- Cloud Run: WebSockets (streams and request timeout) — https://docs.cloud.google.com/run/docs/triggering/websockets
- Cloud Run blog: HTTP/gRPC server streaming (2020, dated) — https://cloud.google.com/blog/products/serverless/cloud-run-now-supports-http-grpc-server-streaming
- Cloud Run: ingress — https://docs.cloud.google.com/run/docs/securing/ingress
- Cloud Run: Direct VPC egress — https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc
- Cloud Run: connecting to a VPC — https://docs.cloud.google.com/run/docs/configuring/connecting-vpc
- Cloud Run: custom domains — https://docs.cloud.google.com/run/docs/mapping-custom-domains
- Cloud Run: authentication overview and end users — https://docs.cloud.google.com/run/docs/authenticating/overview , https://docs.cloud.google.com/run/docs/authenticating/end-users
- Cloud Run: service-to-service authentication (`X-Serverless-Authorization`) — https://docs.cloud.google.com/run/docs/authenticating/service-to-service
- Cloud Deploy: automation, automation rules, config files — https://docs.cloud.google.com/deploy/docs/automation , https://docs.cloud.google.com/deploy/docs/automation-rules , https://docs.cloud.google.com/deploy/docs/config-files
- Artifact Registry: access control — https://docs.cloud.google.com/artifact-registry/docs/access-control
- GitHub: managing environments; workflow syntax — https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment , https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- MCP specification, Streamable HTTP transport (2025-11-25) — https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
- google-github-actions auth and deploy-cloudrun — https://github.com/google-github-actions/auth , https://github.com/google-github-actions/deploy-cloudrun
- Cloud Deploy: canary to Cloud Run, and canary — https://docs.cloud.google.com/deploy/docs/deployment-strategies/canary/cloud-run , https://docs.cloud.google.com/deploy/docs/deployment-strategies/canary
- Amazon ECS: circuit breaker and blue/green — https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html , https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-type-blue-green.html
- Kubernetes Deployments — https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
- AWS App Runner health checks — https://docs.aws.amazon.com/apprunner/latest/dg/manage-configure-healthcheck.html
- Claude models overview — https://platform.claude.com/docs/en/models/overview
- Fowler: feature toggles; parallel change — https://martinfowler.com/articles/feature-toggles.html , https://martinfowler.com/bliki/ParallelChange.html
- Terraform `google_cloud_run_v2_service` (v6.2.0 mirror, not the live registry) — https://third-party-mirror.googlesource.com/terraform-provider-google-beta/+/b9c4dd45f637f009e6ebbee053c562b25e63e4f7/v6.2.0/website/docs/r/cloud_run_v2_service.html.markdown

**Added 2026-11, deepening: could not be verified**

- Cloud Run streaming, WebSocket and SSE behaviour and limits. The timeout page is silent.
- The `--concurrency` and `--max-instances` flag wording.
- Resolved 2026-11-27: a custom bearer check and the IAM invoker check coexist through `X-Serverless-Authorization` (section 3.13). The header value form `Bearer ID_TOKEN` is on the service-to-service page. Still not verified: what the container receives in `Authorization`, and the status code of a refusal.
- Whether the previous revision keeps serving when a deploy fails its startup probe (the page says only that the revision gets no traffic). Also what traffic does when the deployment health check is disabled.
- Resolved 2026-11-27: Cloud Deploy automation documents `repairRolloutRule` rollback (section 3.15). Still not verified: whether the rules drive a Cloud Run canary target, the `analysis` keys, and what a rollback does to side effects. Cloud Run itself has no automatic rollback in the pages read.
- A documented way to roll back prompt text or tool schemas.
- From the CI part: the `run:` key, the `env:` block, the `${{ github.sha }}` name, whether the runner has `gcloud`, whether `deploy-cloudrun` accepts a traffic-only call, and the exact `tag_traffic` value form (Part 7A). GitHub environment protection rules were read (resources.md facts 106 and 107).
- The live Terraform registry page, Cloud Deploy `skaffold.yaml` details, ECS Express Mode, the Kubernetes probes page, ALB weighted routing, and the pricing of load balancers, minimum instances and Cloud Deploy.

The brief read the original pages on 2026-11-25 through a tool that returns a processed summary, not raw text. Quotes are as that tool returned them.

**Not verified in the brief — check in the lab before relying on it**

- No code or command in this lesson has been run.
- Whether a billing account is required for Cloud Run, and current pricing. The pricing page could not be read.
- `gcloud` install steps and its current version.
- Which Google APIs must be enabled before a deploy. The deploy may prompt you to enable them.
- Now sourced, so not in this list: secret, service account, image push and delete commands (facts 45-51), probe value strings (fact 53), and service-to-service auth and ID tokens (facts 30-31).
- Any code for a `SIGTERM` handler, and how to deploy a sidecar.
- The value form after `--update-env-vars`. The `KEY=VALUE` form in Part 2 is an assumption.
- What Cloud Run returns to an unauthenticated call on a private service, and the header pass-through to the 5.6 server (see 3.13: the mechanism and the `Bearer ID_TOKEN` value form are documented, those details are not).
- What happens to traffic when a plain deploy fails its startup probe: partly answered in section 4 (the revision gets no traffic); that the old revision keeps serving is an inference.
- Docker Compose `healthcheck` defaults and a full official YAML example. The `retries` default of 3 comes from a search summary only. `start_interval` (Compose 2.20.2+, Docker Engine 25.0+ per a search summary) is not used here.
- The glosses for instance, digest, Artifact Registry, TCP and HTTP probes, `SIGTERM` and `SIGKILL`, the meanings of the four probe timing settings, and the AWS-to-Google name mapping are the content team's wording.
- Names and examples could not be aligned with topic 13.3, which had no lesson when this was written. Topic 13.6 uses AWS; this lesson uses Google Cloud.
- Hosts other than Cloud Run, ECS, Kubernetes and App Runner, and the Anthropic SDK version, were not researched for this topic. The MCP SDK version and APIs used in the lab are sourced in resources.md facts 34-41.
