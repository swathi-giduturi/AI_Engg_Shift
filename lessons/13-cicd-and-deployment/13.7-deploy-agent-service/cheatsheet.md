# 13.7 Cheat sheet: Deploying an agent service (configuration, secrets, health checks, rollback)

**What it is:** put an agent and a remote MCP server on a host (worked example: Google Cloud Run) so that settings come from the environment, the API key comes from a secret store, health probes gate traffic, and a bad release is undone by moving traffic back.

**Maturity:** Established = container deployment, health probes, secret stores, revision-based rollback. Emerging = hosting a remote MCP server (Google-specific auth guidance, changes with the MCP spec). Both labels are the brief's judgement, not the docs'.
**Code status:** every command below is "Not run by the content team" (copied or assembled from docs; verify in the lab). Learning prototype unless labelled production-ready command form.

## 1. Key terms

| Term | Meaning |
|---|---|
| Service | The thing you deploy on Cloud Run: one image, gets an HTTPS URL |
| Instance | One running copy of the container |
| Revision | One frozen version: one image + one set of settings. Immutable |
| Digest | Exact fingerprint of one image. A tag is resolved to a digest at deploy |
| Configuration | Non-secret settings that differ per environment (env vars) |
| Secret / secret store | Access-granting value / service that hands it only to allowed identities (Secret Manager, versioned) |
| Pin | Name one secret version number instead of `latest` |
| Service identity | The service account the running service acts as (`--service-account`) |
| Startup probe | Is the container ready for traffic? Fail = container shut down |
| Liveness probe | Should the host restart it? Fail = `SIGKILL`. Starts only after startup probe passes |
| Traffic | Requests arriving; routed to one revision or split by percent |
| Rollback | Send 100% of traffic to an earlier good revision (routing change only) |
| Revision tag | Lowercase name (`--tag`) giving a revision its own test URL. Not an image tag |
| Readiness probe | Should this instance get traffic? Fail = no new traffic, not killed (added 2026-11) |
| Workload Identity Federation | CI proves identity with a short-lived OIDC token, no key file (added 2026-11) |

## 2. How it works (life of one release)

1. Record the good revision: `gcloud run revisions list --service SERVICE --region REGION`.
2. `gcloud run deploy` with `--no-traffic --tag candidate`; Cloud Run checks the service account can read every referenced secret.
3. New immutable revision is created; image tag resolved to a digest.
4. Instance starts; env-var secrets resolved now (retrieval fails = instance does not start). Container must listen on `0.0.0.0` at `PORT` within 4 minutes.
5. Startup probe runs (fail = container shut down). Revision gets 0% traffic; test it on the tagged URL. Liveness probes then run.
6. `update-traffic --to-revisions NEW=10`, watch for errors on real calls.
7. Bad? Rollback: `--to-revisions GOOD=100`. Then test it yourself.
8. Old instances get `SIGTERM`, then `SIGKILL` 10 seconds later. Splits persist: use `--to-latest` later.

```text
001 (good) 100% -> deploy --no-traffic --tag candidate -> 002 (0%)
   -> update-traffic 002=10 -> errors -> update-traffic 001=100 (rollback)
   -> 001 100%, 002 0% (still exists, immutable)
```

## 3. Syntax and commands

Deploy MCP server, private (source: lesson Part 1):
```bash
gcloud run deploy notes-mcp --image MCP_IMAGE_URL --port 8000 \
    --region REGION --service-account MCP_SERVICE_ACCOUNT \
    --no-allow-unauthenticated
```
Deploy agent: config + pinned secret + no traffic (Part 2):
```bash
gcloud run deploy notes-agent --image AGENT_IMAGE_URL --region REGION \
    --service-account AGENT_SERVICE_ACCOUNT --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL \
    --update-secrets=ANTHROPIC_API_KEY=SECRET_NAME:1 \
    --no-traffic --tag candidate
```
(`KEY=VALUE` after `--update-env-vars` is the lesson's assumption.)

Traffic and rollback (Part 4):
```bash
gcloud run services update-traffic notes-agent --to-revisions NEW_REVISION=10
gcloud run services update-traffic notes-agent --to-revisions GOOD_REVISION=100   # rollback
gcloud run services update-traffic notes-agent --to-latest
```
Env var flags: `--update-env-vars` (add/change) | `--set-env-vars` (destructive) | `--remove-env-vars K1,K2` | `--clear-env-vars` | `--env-vars-file`.
Secret flags: `--update-secrets=ENV=SECRET:VERSION` (env var) | `--update-secrets=/PATH=SECRET:VERSION` (file mount) | `--set-secrets` | `--remove-secrets` | `--clear-secrets`.
Probe flags: `--startup-probe`, `--liveness-probe`; keys `httpGet.path`, `httpGet.port`, `tcpSocket.port`, `initialDelaySeconds`, `periodSeconds`, `timeoutSeconds`, `failureThreshold`. Value form, no spaces: `httpGet.path=/health,httpGet.port=8080,periodSeconds=10`.
Inspect/clean: `gcloud run revisions describe REVISION --region REGION` | `--remove-tags candidate` | `gcloud run services delete SERVICE --region REGION` | `--revision-suffix`.
Private caller: `gcloud run services proxy MCP_SERVER_NAME --region REGION --port=3000`, or ID token as `Authorization: Bearer <token>` with `roles/run.invoker` granted to the caller.
Compose (local route, Part 5): `healthcheck: {test: ["CMD","curl","-f","http://localhost:8000/health"], interval, timeout, retries, start_period}` plus `depends_on: mcp: condition: service_healthy`. Time values and `/health` path are the lesson's own, unverified.

## 4. Decision rules

- Use `--update-env-vars` to change one value, not `--set-env-vars` (deletes unlisted variables).
- Use the secret store with a pinned version, not `latest`, an image, a flag, shell history or a log.
- Use secret-as-env-var when you want a startup check (instance will not start if missing); it is read once, so rotation = new version + new revision. Use file mount only if you accept latest-by-default and no startup check.
- Use `--no-traffic` then a small percent for every release after the first, not straight to live traffic (deploy-to-live is one command but everyone meets a bad release).
- Use `--no-allow-unauthenticated` for the MCP server; use `--allow-unauthenticated` only with a person's approval.
- Use sidecar (`http://localhost:PORT`, no extra auth, only that agent) when one agent owns the server; separate service (shared, own release/rollback, needs service-to-service auth) when several clients share it.
- Use rollback when routing is the problem; not when the release changed outside state (stored data, a since-revoked secret).
- Health endpoint checks required settings and tool-server reachability; it does not call the model (cost, runs every few seconds).
- Do not deploy to a host if only you use the agent, you have no spending alert (13.6), or you cannot keep the MCP server private.

## 5. Common mistakes (mistake -> fix)

- Listening on `127.0.0.1` or a hardcoded port -> listen `0.0.0.0`, read `PORT` (or pass `--port`).
- Setting `PORT` yourself -> remove it; Cloud Run injects it.
- `--set-env-vars` for one change -> `--update-env-vars`.
- API key in a flag, image or log -> secret store + `--update-secrets`; if leaked, rotate (new version + new revision).
- `:latest` on an env-var secret -> pin a number.
- Service account cannot read secret -> grant `roles/secretmanager.secretAccessor` to the service identity, not yourself.
- Deploying a stdio MCP server -> use the streamable HTTP version from 5.6.
- Public MCP server by accident -> `--no-allow-unauthenticated`, prove an unauthenticated call is refused.
- No health check, or `/health` always 200 -> HTTP startup probe on a path that tests something real.
- `timeoutSeconds` > `periodSeconds`, or window over 600 s -> fix timing.
- Not knowing the good revision -> record it before each deploy; use `--revision-suffix`.
- Thinking rollback proved health -> test after rollback yourself.
- Fix gets no traffic after rollback (splits persist) -> `--to-latest` or move traffic explicitly.
- Leftover tags and lab services -> `--remove-tags`, delete services.
- Compose `depends_on` without a health condition -> `condition: service_healthy` + `healthcheck`.
- Liveness depends on a downstream service -> liveness = process alive; dependencies go in readiness.
- `--timeout` shorter than longest run (504, instance keeps working) -> raise it or go async.
- Background work after response with request-based CPU -> `--no-cpu-throttling` or Cloud Tasks.
- MCP session only in instance memory -> stateless server or external store; re-init on 404.
- Hostname without `transport_security` (421) -> `allowed_hosts` bare + `:*`.
- Manual traffic change under Terraform -> change `traffic` block and apply.
- CI with a key file or no WIF attribute condition -> WIF + attribute condition.
- `--no-default-url` breaking Scheduler/Tasks/Pub/Sub -> `--default-url` or custom URL first.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| Default port 8080; must listen on `0.0.0.0`; 4 minutes to start listening | container-contract page |
| `SIGTERM`, then `SIGKILL` 10 s later | container-contract page |
| Probe defaults: `initialDelaySeconds` 0, `periodSeconds` 10, `failureThreshold` 3, `timeoutSeconds` 1 | healthchecks page |
| `timeoutSeconds` <= `periodSeconds`; `failureThreshold` x `periodSeconds` <= 600 s | healthchecks page |
| Default startup probe (none configured): TCP, timeout 240, period 240, threshold 1 | healthchecks page |
| Max 1000 revisions per service; cannot delete one with traffic, the only one, or the latest | revisions page |
| Env var keys: not empty, no `=`, not `X_GOOGLE_` prefix | environment-variables page |
| Free tier: 2M requests, 360,000 GB-s, 180,000 vCPU-s per month; Secret Manager 6 active versions, 10,000 accesses | free-features page (check current pricing) |

Not verified in the lesson: billing-account requirement, what Cloud Run returns to an unauthenticated call, whether the old revision keeps serving when a deploy fails its probe (docs say only: revision marked unhealthy, gets no traffic), SSE together with the request timeout on Cloud Run (the WebSockets page says streams are subject to the request timeout, default 5 min, up to 60; a 2020 blog says SSE is supported; no current page joins the two), `--concurrency` and `--max-instances` wording, the `X-Serverless-Authorization` value format and what the container sees in `Authorization`, whether Cloud Deploy automation rules drive a Cloud Run canary target (rules page never mentions Cloud Run), rollback of prompts/tool schemas (observe or check in the lab).

## 6A. Added 2026-11 (deepening): quick facts

**Readiness probe** (`--readiness-probe`): starts after startup probe passes. Failure = stop new traffic, instance NOT killed (liveness failure kills). Period 1-300 s (default 10), timeout 1-300 s (default 1), failureThreshold 3, `successThreshold` 2. Can route to a new instance before first readiness probe completes; with session affinity requests still go to a failing instance; probes use and bill CPU. Example: `--readiness-probe httpGet.path=/are_you_ready,httpGet.port=8080,periodSeconds=10`. Team advice: liveness = process alive only; readiness = cheap deps, never the model.
**Failed deploy:** revision "marked as unhealthy and the traffic won't be routed to it"; deployment health check on by default; disable with `--no-deploy-health-check` (re-enable `--deploy-health-check`), YAML annotation `run.googleapis.com/health-check-disabled: 'true'`, Terraform `health_check_disabled = true`. With it disabled a broken revision is not stopped at deploy time and traffic behaviour is undocumented: test it. Old revision keeps serving = inference, prove in lab.
**Probe pass rule:** "Any `2XX` or `3XX` response is a success, everything else indicates failure." A `503` from `/ready` fails; a redirect passes. Make the startup probe check the same readiness conditions (traffic can arrive before the first readiness probe).

**Runtime limits**
| Setting | Fact |
|---|---|
| `--timeout` | default 300 s, max 3600 s; on expiry HTTP 504, instance may keep working; >15 min: expect reconnects |
| Concurrency | gcloud/Terraform default 80 x vCPUs, max 1000; a maximum, not a target; concurrency 1 hurts scaling |
| `--min-instances` | default 0; avoids cold starts; service level recommended; revision level keeps tagged revisions warm (cost) |
| CPU | request-based: CPU only during requests; `--no-cpu-throttling` for background work (>=512 MiB); Cloud Tasks for async |
| `--session-affinity` | cookie, 30-day TTL, best effort, per revision |

**Stateful MCP:** session id in `MCP-Session-Id`; server answers ended session with 404; client MUST re-initialize on 404. Python SDK: legacy sessions live in one worker's memory (sticky sessions needed); `stateless_http` loses back-channel and resumability; same `RequestStateSecurity` keys and server name on every instance. Safest: stateless server.
**Host check:** behind a real hostname, set `transport_security=` with `allowed_hosts` (bare host and `:*`), else `421 Invalid Host header`.

**Non-code rollback:** env vars (model ID, prompt path) and pinned secret versions live in the revision, so traffic rollback restores them. Prompts/tool schemas outside the revision: no documented rollback. Use kill-switch toggles; expand/migrate/contract for schema changes.

**Network:** `--ingress all|internal|internal-and-cloud-load-balancing`; `--no-default-url` (breaks Scheduler, Tasks, Eventarc, Pub/Sub); custom domains: external Application Load Balancer recommended, domain mappings are preview; Direct VPC egress `--network`, `--subnet`, `--vpc-egress all-traffic|private-ranges-only`. Cloud Run IAM invoker vs app bearer: send the Google ID token in `X-Serverless-Authorization` and keep the 5.6 app token in `Authorization`; "If you provide both headers, only the `X-Serverless-Authorization` header is checked." Both tokens in `Authorization` fails (one value per header). `Bearer` prefix on the new header is assumed; verify.

**CI (GitHub Actions):** `google-github-actions/auth@v3` (WIF; `permissions: id-token: write`, `contents: read`; add an attribute condition) then `deploy-cloudrun@v3` with `no_traffic: true`, `tag`, `revision_traffic`. Deploy identity: `roles/run.admin` + act-as. Pipeline: build job (`gcloud auth configure-docker LOCATION-docker.pkg.dev`, `docker build -t IMAGE:SHA`, `docker push`; deployer needs `roles/artifactregistry.writer`, inferred) -> deploy job (`no_traffic: true`, `tag`) -> promote job with `needs:` and `environment: production` (required reviewers = approval gate) using `tag_traffic` / `revision_traffic`. Cloud Run itself has no automatic rollback; Cloud Deploy automation does: `advanceRolloutRule` (canary targets only), `promoteReleaseRule`, `timedPromoteReleaseRule`, `repairRolloutRule` (retry, then "a new rollout is created to rollback to the most recent successful release on the target"; it re-deploys the last release and does not undo side effects). Cloud Run canary via Cloud Deploy (`automaticTrafficControl`, `percentages`) advances manually unless an automation rule does it. Any metric-based rollback script is team-built; require a minimum request count.
**Terraform:** `google_cloud_run_v2_service`, `traffic` block + `terraform apply` per change (names from v6.2.0 mirror). Do not mix manual `gcloud` traffic changes with Terraform.

**Other hosts:** ECS circuit breaker `deploymentCircuitBreaker={enable=true,rollback=true}` (rolling update only; rolls back to last `COMPLETED`; default threshold BOUNDED_PERCENT 50). ECS blue/green has bake time. Kubernetes: `kubectl rollout history|undo deployment/NAME [--to-revision=N]`; `maxUnavailable` 25%, `maxSurge` 25%, `progressDeadlineSeconds` 600, `revisionHistoryLimit` 10 (0 = no rollback). App Runner closed to new customers.

## 7. Interview one-liners

1. **Bad release, what do you do?** Roll back: `update-traffic SERVICE --to-revisions GOOD=100` to the recorded good revision, then verify yourself; diagnose after.
2. **Secrets and config?** Config in env vars, secrets in the secret store via `--update-secrets=ENV=SECRET:VERSION`, pinned, own service account with `secretAccessor`; rotation = new version + new revision.
3. **What does a health check test, and what can't it tell you?** Required settings and tool-server reachability, not the model; it cannot catch a fault in one tool call, which needs gradual rollout plus monitoring (13.8).
4. **Deploying an MCP server?** Streamable HTTP (not stdio), `0.0.0.0` + `PORT`, private by default, sidecar or service-to-service auth; Emerging, so check current docs.
5. **Why `--no-traffic` and a small percent?** Test the revision on its tagged URL first, then limit harm to 10% while real traffic exposes faults; cost is extra steps, persisting splits, and tag cost with revision-level minimum instances.

## 8. Explain it back (self-check from the lesson)

1. Trace `gcloud run deploy` with a pinned secret and `--no-traffic` until the revision serves 10%: access check, revision, secret, port, startup probe, traffic command. Where can it fail, and what does the user see?
2. A release passes its health check, then errors on one tool call. Give the rollback steps in order; name three things rollback does not do; say why the next deploy might get no traffic.
3. Teammate: key via `--set-env-vars`, secret `latest`, no probe flags, MCP server `--allow-unauthenticated`. What is wrong with each, and what do you use instead?

## 9. Links

- Rollouts, rollbacks, traffic migration: https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration
- Health checks: https://docs.cloud.google.com/run/docs/configuring/healthchecks
- Configure secrets: https://docs.cloud.google.com/run/docs/configuring/services/secrets
