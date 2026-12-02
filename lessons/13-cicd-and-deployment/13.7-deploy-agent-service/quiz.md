# 13.7 Quiz — deploying an agent service

16 questions, from easy to hard (questions 11 to 16 were added 2026-11, deepening). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 13 out of 16, with questions 6 to 10 and 11 to 16 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** On Cloud Run, which MCP transports are supported and which is not? What does that mean for the MCP server you built in 5.3?

**2. (easy)** A container must listen on which address, and how does it learn which port to use?

**3. (easy)** What is a revision? Name two things that make a new one.

**4. (easy)** Which flag adds or changes one environment variable without removing the others, and which flag deletes any variable not in the new list?

**5. (medium)** Write the flag that exposes version 1 of a secret named `notes-token` to the container as the variable `SERVICE_TOKEN`. Why `:1` and not `:latest`?

**6. (medium)** What is the difference between a startup probe and a liveness probe? What happens when each one fails?

**7. (medium)** You deploy a new revision with `--no-traffic --tag candidate`. What does each flag do? What is the tag's other use besides naming?

**8. (medium)** Which two identities are involved in a deploy with a secret, and which roles does each need for the deploy to succeed, and which one is specific to reading the secret?

**9. (hard)** Your release passed its startup probe, got 10% of traffic and returns errors on one tool call. Give the exact command that rolls back. Then list two things a rollback does not do. Then explain why the next fixed deploy might get no traffic, and what you do about it.

**10. (hard)** A probe is set with `periodSeconds` 10, `timeoutSeconds` 15 and `failureThreshold` 80. Name both problems. What would you change it to if the app needs up to 60 seconds to start?

**Added 2026-11, deepening (questions 11 to 16)**

**11. (medium)** Name the three Cloud Run probes. For each, say what a failure does. Which one takes an instance out of rotation without killing it?

**12. (medium)** Your agent sometimes runs for 12 minutes. What is the default request timeout, what is the maximum, which flag changes it, and what does the caller see when the timeout fires? What may still be happening on the instance?

**13. (hard)** Your MCP server keeps session state in memory and runs on several instances. A client sometimes gets a 404 on a follow-up call. Say why, what the MCP spec requires the client to do on a 404, and two designs that avoid the problem. Why is Cloud Run session affinity not a fix?

**14. (hard)** A release changed three things: the model ID (an env var), the pinned secret version, and a prompt that the code fetches from a database. You roll back with `update-traffic`. Which of the three come back, and which do not? How would you change the design so the third comes back too?

**15. (hard)** Your CI job authenticates to Google Cloud and deploys. Which two GitHub Actions do the work? Which `permissions` does the job need, and what does the page warn you to add to the Workload Identity pool? Why is `no_traffic: true` useful here?

**16. (hard)** Cloud Run itself has no automatic rollback; Cloud Deploy automation does. You write a script that checks the error rate of the new revision and rolls back. Name the one input without which it can promote a broken release. Then name the Cloud Deploy automation rule that retries a failed rollout and then rolls back, say what its rollback actually does, and name one thing it cannot undo. Name one documented automated rollback on another host.

---

## Answers

**1.** Cloud Run supports hosting MCP servers with streamable HTTP, and does not support stdio. The page lists SSE and streamable HTTP as remote transports, but it has no explicit statement that Cloud Run supports SSE. So a stdio server cannot run on Cloud Run. The 5.3 stdio server must be replaced by the HTTP version from 5.6. Note: the page's examples use `/sse`, while the 5.6 server serves `/mcp`. (Lesson 3.8.)

**2.** It must listen on `0.0.0.0`, not `127.0.0.1`. Cloud Run injects the `PORT` environment variable (default 8080), and the program reads it. Alternatively, `--port` is set to match the port the program uses. (Lesson 3.1.)

**3.** A revision is one frozen version of a service: one image plus one set of settings. It is immutable. A new one is made by deploying a new image, and also by changing any configuration setting even if the image is the same. (Lesson 3.2.)

**4.** `--update-env-vars` adds or changes without removing others. `--set-env-vars` is destructive and deletes variables not in the new list. (Lesson 3.3.)

**5.** `--update-secrets=SERVICE_TOKEN=notes-token:1`. Pinning a number is recommended. Env-var secrets are resolved at instance startup. With `latest`, instances that start at different times could resolve different versions. That last step is the content team's inference from "resolved at instance startup"; the secrets page itself only says pinning is recommended. The "reaches you without a release" effect is different: it belongs to volume-mounted secrets, which always fetch the latest version by default and have no startup check (lesson 3.4 table). (Lesson 3.4.)

**6.** A startup probe asks whether the container has started and is ready to accept traffic (TCP, HTTP or gRPC); on failure the container is shut down. A liveness probe asks whether to restart a container (HTTP or gRPC only) and begins only after the startup probe succeeds; on failure the container is killed with `SIGKILL`. (Lesson 3.6.)

**7.** `--no-traffic` creates the revision but sends it no requests. `--tag candidate` gives it its own test URL, so you can test it before real traffic arrives. The rollouts page shows one example URL, `https://green---myservice-abcdef.a.run.app` (tag name followed by `---`); a general pattern is only inferred from that example. The tag must be lowercase. Remove unused tags: tags allocate minimum instances only when minimum instances are set at the revision level, so tags can add cost when revision-level minimum instances are set. (Lesson 3.7.)

**8.** You, the deployer, need `roles/run.admin`, `roles/iam.serviceAccountUser` on the service identity and `roles/artifactregistry.reader`. The service's own identity (the service account) needs `roles/secretmanager.secretAccessor`. That one is the only role specific to reading the secret; the deployer's roles are about deploying. Cloud Run checks at deploy time that the service account can read every referenced secret. (Lesson 3.5.)

**9.** `gcloud run services update-traffic SERVICE --to-revisions GOOD_REVISION=100`. A rollback does not rebuild or redeploy; does not re-run health checks; does not verify external dependencies; does not undo anything the bad release already did; and is not instantaneous, since in-flight requests may reach either revision. Any two of those. The next deploy gets no traffic because splits persist, and later deployments keep the existing split. Use `--to-latest` when ready, or move traffic to the new revision on purpose, after testing it. (Lessons 3.7 and 4.)

**10.** Problem 1: `timeoutSeconds` (15) is above `periodSeconds` (10), which is not allowed. Problem 2: the startup window is 80 x 10 = 800 seconds, over the 600 limit. For a 60-second start, keep the window comfortably above it, for example `periodSeconds` 10, `timeoutSeconds` 5, `failureThreshold` 12 (a 120 s window; the exact numbers are yours to choose within the limits). (Lesson 3.6.)

**Added 2026-11, deepening: answers 11 to 16**

**11.** Startup, liveness and readiness. A failed startup probe shuts the container down. A failed liveness probe kills it with `SIGKILL`. A failed readiness probe, past its failure threshold, makes Cloud Run stop sending new traffic to the instance and "doesn't terminate the instance". So readiness is the one that takes an instance out of rotation without killing it. Its defaults include `failureThreshold` 3 and `successThreshold` 2, so two good checks in a row are needed to rejoin. (Lesson 3.9.)

**12.** The default is 5 minutes (300 s). The maximum is 60 minutes (3600 s). The flag is `--timeout=TIMEOUT` (integer seconds or a duration such as `1m20s`) on `gcloud run deploy` and `gcloud run services update`. When it fires, Cloud Run closes the connection and returns an HTTP 504. The instance keeps running and may keep processing the aborted request, so a 12-minute run needs a timeout above 720 s (for example 900), or an async design. (Lesson 3.10.)

**13.** The session lives in one instance's memory. A follow-up that reaches another instance gets a 404 for an unknown session id. The spec says that after the server ends a session it MUST answer that id with 404, and on a 404 the client MUST start a new session with a fresh `InitializeRequest`. Designs: a stateless server (any instance can serve any request), or state in an external store keyed by the session id. Session affinity is a cookie with a 30-day TTL and "best effort": it breaks when the instance terminates or hits max concurrency or max CPU, so requests then go to a different instance. A re-initialize alone does not restore state that lived on the old instance. (Lesson 3.11; the SDK page says a legacy-era follow-up on a different worker gets a 404.)

**14.** The model ID in an env var and the pinned secret version come back, because env vars are bound to a revision and a pinned version is part of it (the secret point is a deduction from two facts). The prompt in the database does not come back: it lives outside the revision, and no documented way to roll back prompt text was found. Fix: ship the prompt in the image or an env var, so it travels with the revision. A kill-switch flag is another lever for risky behaviour. (Lesson 3.12.)

**15.** `google-github-actions/auth@v3` and `google-github-actions/deploy-cloudrun@v3`. The job needs `permissions: contents: 'read'` and `id-token: 'write'` (setting `permissions` drops the other defaults). The page says: "Always add an Attribute Condition to restrict entry into the Workload Identity Pool." `no_traffic: true` creates the revision without sending it traffic, so you can smoke-test the tag URL and move traffic in a later, approved step. (Lesson 3.14.)

**16.** A minimum request count. Without it, a quiet service looks healthy only because it is quiet, and the canary is promoted on almost no evidence. In Cloud Deploy, the rule is `repairRolloutRule`. It retries a failed rollout, and if the retries fail, "a new rollout is created to rollback to the most recent successful release on the target" (Cloud Deploy automation page). That rollback re-deploys the last release. It does not undo side effects the bad release already caused, such as data a tool call wrote. The same page documents `promoteReleaseRule`, `timedPromoteReleaseRule` and `advanceRolloutRule` (canary targets only). A documented automated rollback on another host: the Amazon ECS deployment circuit breaker (`deploymentCircuitBreaker={enable=true,rollback=true}`, rolling update controller), which rolls back to the most recent `COMPLETED` deployment when failed tasks or failed health checks pass a threshold. (Lessons 3.15 and 7.)
