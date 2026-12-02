# 13.7 Interview questions — deploying an agent service

Nine questions (five original, four senior-level added 2026-11, deepening) an interviewer may ask for an agent engineering role. They map to JD lines R4 (CI/CD), R8 (monitor agents in production) and P1 (deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise: "in my release simulator I ..." is stronger than a general statement.

---

## Question 1 — A new release of your agent is bad. Walk me through what you do.

**A strong answer contains**

- Stop the damage first: roll back by sending all traffic to the last known-good revision. On Cloud Run it is one command, `update-traffic SERVICE --to-revisions GOOD_REVISION=100`.
- The good revision name was recorded before the deploy, so there is no guessing.
- Then verify yourself: rollback changes routing only. It does not re-run health checks or verify external dependencies, and in-flight requests may reach either revision.
- Rollback does not undo effects, such as data a tool call already wrote.
- Diagnose afterwards (revision `describe`, logs). Mention that deploying the fix needs care, because splits persist.
- Ideally: it was released with `--no-traffic` and a small percentage, so the damage was limited.

**A common weak answer**

"I'd redeploy the old code." That rebuilds and redeploys under pressure, when the old revision already exists and is immutable. It also skips verification afterwards.

---

## Question 2 — How do you handle secrets and configuration for a deployed agent?

**A strong answer contains**

- Configuration comes from environment variables. Secrets come from a secret store, never the image, the repository, a command line flag or a log.
- On Cloud Run: `--update-secrets=ENV_VAR=SECRET:VERSION`, with the version pinned, not `latest`.
- The service runs as its own service account with `roles/secretmanager.secretAccessor`, and nothing broader.
- Two identities are kept apart: the deployer and the running service.
- Rotation is a new secret version plus a new revision, because env-var secrets are resolved at instance start.
- A settings change is a release (new revision). Use `--update-env-vars`, not `--set-env-vars`, which deletes unlisted variables.
- A leaked key is rotated, not just removed.

**A common weak answer**

"I put the key in an environment variable on the service." It names a mechanism but not the secret store, the pinning, the identity, or how rotation works. It may mean the key sits in a command in shell history.

---

## Question 3 — What should a health check for an agent service test, and what can it not tell you?

**A strong answer contains**

- The host decides whether to route traffic from it, so it must be able to say no.
- It checks something meaningful: required settings are present, and the tool server is reachable. A bare "port is open" check passes a broken release. Cloud Run's default startup probe is only TCP.
- It does not call the model. Probes run every few seconds and model calls cost money.
- Startup probe (ready for traffic; failure shuts the container down) against liveness probe (restart; failure means `SIGKILL`).
- Timing: `timeoutSeconds` not above `periodSeconds`, and failure threshold x period at most 600 seconds. A too-strict liveness probe can kill a healthy container.
- It cannot find a fault in one tool call, or answers that are wrong. That needs a gradual rollout with real traffic, and monitoring (13.8).

**A common weak answer**

"A `/health` endpoint that returns 200." It does not say what the endpoint checks, so it will approve broken releases. It also leaves out the probe types and limits.

---

## Question 4 — You must deploy an MCP server for your agent to use. What decisions do you make?

**A strong answer contains**

- Transport: Cloud Run supports streamable HTTP, not stdio. The docs page lists SSE and streamable HTTP as remote transports, but does not explicitly say Cloud Run supports SSE. A strong answer also notes the page's examples use `/sse` while a 5.6-style server serves `/mcp`, so the path is checked, not assumed.
- Container contract: listen on `0.0.0.0`, read `PORT` (or set `--port`).
- Access: keep it private (`--no-allow-unauthenticated`), prove an unauthenticated call is refused, and get approval before any public exposure.
- How the agent reaches it: a sidecar (localhost, no extra auth, only that agent) or a separate service (shared, released and rolled back on its own, needs service-to-service authentication).
- Honest limits: the host's authentication guidance is specific to Google and changes with the MCP spec, so the topic is emerging. Say what you would check in the current docs.
- A second layer from 5.6 (bearer token validation in the server itself), and the header split: the host's ID token goes in `X-Serverless-Authorization` and the app token stays in `Authorization`. When both are sent, only `X-Serverless-Authorization` is checked by the host. Whether the container then receives `Authorization` is tested, not assumed.

**A common weak answer**

"Deploy it and make it public so the agent can call it." That opens the door to everyone to solve a connection problem, and shows no awareness of private services or service-to-service authentication.

---

## Question 5 — Why release with `--no-traffic` and a small percentage? What does it cost you?

**A strong answer contains**

- It creates the revision without sending requests, so the revision can be tested on its tagged URL first.
- A passing health check proves only what it tests. Faults in a single tool call only show under real requests, so 10% limits the harm.
- Compare it with deploying straight to live traffic: one command, but everyone meets a bad release.
- The costs: more steps; splits persist until you act (a fix deployed after a rollback gets nothing until you use `--to-latest` or move traffic); tagged revisions can add cost when revision-level minimum instances are set (the rollouts page says tags do not allocate minimum instances when they are set at service level), so remove old tags.
- Also: a share of traffic needs something to watch. Without error-rate monitoring (13.8) you do not know when to roll back.
- A concrete example from your own lab, such as the v2 release that passed its health check and returned `502`.

**A common weak answer**

"It's safer." That is true but gives no mechanism, no cost, and no mention of what you watch during the 10%.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior role. Expect follow-ups such as "what would you measure?" and "what does the documentation not tell you?". Saying plainly what you could not verify is part of a strong answer.

---

## Question 6 — Design the pipeline that deploys your agent service. Where is the human, and how does it roll back?

**A strong answer contains**

- Build and push the image in an earlier step. The deploy action does not build it.
- Authentication without a stored key: Workload Identity Federation. The job needs `id-token: 'write'` and `contents: 'read'`. The pool has an attribute condition ("Always add an Attribute Condition to restrict entry into the Workload Identity Pool"), with claims mapped to attributes first. The deploy identity needs `roles/run.admin` and permission to act as the runtime service account.
- Gated release: deploy with `no_traffic: true`, smoke-test the tag URL, then move traffic in a second job behind a manual approval. The record of the previous revision name is a job output, so rollback is one command.
- Canary-style steps use `REVISION=PERCENTAGE`. The decision to advance or roll back needs a metric and a minimum request count.
- Honest limits: Cloud Run itself has no automatic rollback and says its steps are manual. Cloud Deploy can drive canary phases (`canary-25`, `canary-50`, `canary-75`, `stable`). Advancing is manual unless an `advanceRolloutRule` automation is set, and a `repairRolloutRule` automation retries a failed rollout and then creates a rollout that rolls back to the most recent successful release on the target. That rollback re-deploys the last release and does not undo side effects. A script of your own is the alternative, and it is team-built. You did not read the GitHub environment protection page, so you say "approval gate" and check the current docs for how.
- Terraform: if it owns the service, change traffic through it, or the next apply may revert a manual rollback.

**A common weak answer**

"GitHub Actions runs `gcloud run deploy` with a service account key in secrets." A stored long-lived key, no gate, traffic at once, and no plan to roll back. It also gives the deploy step build duties it does not have.

---

## Question 7 — Your MCP server keeps per-session state and Cloud Run autoscales it. What breaks, and what do you do?

**A strong answer contains**

- The mechanism: the spec lets the server assign a session id in `MCP-Session-Id`. The client must send it on every request. After a session ends the server must answer that id with 404, and the client must then re-initialize. The spec never mentions load balancers or instances.
- On several instances, a follow-up can land on an instance that does not hold the session, so the client gets a 404. The SDK page says the legacy-era session lives in one worker's memory and a follow-up on another worker gets a 404. It describes no shared session store and ships no `EventStore`.
- Cloud Run session affinity is a cookie (30-day TTL), best effort, and breaks when the instance terminates or hits max concurrency or max CPU. So it cannot be the design.
- Preferred designs: stateless (under the 2026-07-28 protocol era a request is self-contained and can go to any worker), or an external store keyed by session id, with the client's re-initialize on 404 as a safety net.
- `stateless_http` is a legacy-era knob. Setting it to True costs the server-to-client back-channel (sampling, push elicitation, `roots/list`) and resumability.
- Related: `uvicorn --workers 4` gives four processes on one socket, so the same problem exists inside one instance. Multi-round-trip calls need the same `RequestStateSecurity` keys and the same server name everywhere.
- Say what you would test: a long streamed call on the real host. The timeout page is silent on streaming and SSE.

**A common weak answer**

"Turn on session affinity." Best effort only, and it breaks on termination or saturation. It also ignores that the client must handle a 404.

---

## Question 8 — An incident: every instance of your agent restarted at once during a downstream outage. How could your probes have caused it, and how do you redesign them?

**A strong answer contains**

- Liveness failure kills the container with `SIGKILL`. If the liveness endpoint calls the MCP server or any dependency, a downstream outage fails liveness on every instance together, and they all die. That turns a partial outage into a total one.
- Readiness is the probe for dependencies: past the failure threshold Cloud Run stops sending new traffic and does not terminate the instance. `successThreshold` defaults to 2, so instances rejoin after two good checks in a row.
- Design: liveness proves only that the process is alive. Readiness checks cheap things (secret loaded, MCP server answers). Startup does the same checks with enough window. Never call the model on a probe: it costs money and can hit rate limits.
- Limits you know: readiness is not a hard gate (Cloud Run can route to a new instance before the first readiness probe completes); with session affinity requests keep going to an instance even if readiness fails; probes are billed for CPU and memory and CPU is always allocated while they run, so a very short period costs money.
- Timing rules: `timeoutSeconds` not above `periodSeconds`; startup window (`failureThreshold` x `periodSeconds`) at most 600 s; the default `timeoutSeconds` of 1 may be too tight for a check that makes a network call.
- Afterwards: alerts on error rate and latency (13.8) and diagnosis (13.9).

**A common weak answer**

"Use `/health` for everything." One endpoint that calls a dependency drives startup, liveness and readiness together, which is exactly how the outage spread.

---

## Question 9 — A release changed the model ID and a prompt, and answers got worse. Walk me through what a rollback does and does not restore.

**A strong answer contains**

- Any configuration change makes a new revision, and env vars are bound to a revision. A model ID set by env var comes back with a traffic rollback (`update-traffic --to-revisions OLD=100`). Putting the exact ID in the revision pins the model too, because every Claude model ID is a pinned snapshot.
- A pinned secret version is part of the revision, so it comes back. This is a deduction from two documented facts, and the env-var page does not discuss rolling back secrets. A revoked old version means the old revision cannot start new instances, and rollback does not verify external dependencies.
- A prompt read from a database or other store outside the revision does not come back. No documented way to roll back prompt text or tool schemas was found. So ship the prompt in the image or env.
- Tool schema changes: expand, migrate, contract. Add the new field and keep the old one. Contract only after all clients have moved. Then an old revision brought back by a rollback still works with clients and stored data.
- Feature toggles: an ops toggle or kill switch lets operators disable a feature fast, but toggles are inventory with a carrying cost, so remove them.
- Rollback does not undo effects (tool calls that wrote data) and does not prove health. Test after.

**A common weak answer**

"I roll back and everything is back to how it was." It ignores state outside the revision, effects already done, and the secret and dependency caveats.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
