# Review — 13.7 Deploying an agent service: configuration, secrets, health checks, rollback

## Current status (blocker fix round, 2026-11-27)

- Status: PASS
- Items closed in this round: 8
- Open items: 0 (Blockers: 0)
- New problems from the fixes: Two Minor inconsistencies. Neither is a Blocker.
(1) /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md section 3.10, 'Streaming and SSE' paragraph (line 279): the reworked paragraph ends 'Test a long streamed call on the real host in the lab.' No lab.md step does this. Searching lab.md for streamed/streaming/SSE finds no such step. Fix: add an optional Part B sub-step that keeps a stream open longer than `--timeout` and records the result, or reword the sentence as a suggestion outside the lab.
(2) Same file, section 4, 'When a deploy fails its startup probe' (line 560): the text still says 'The lab's pinned-traffic steps cannot prove it' and tells the learner to test 'on a scratch service whose traffic is not pinned'. lab.md B6 now has an unpinned sub-step ('Sub-step: a failing deploy on an unpinned service', revision v3c) that does this test and says it 'closes the proof that lesson section 4 asks for'. Fix: point line 560 at lab Step B6, the unpinned sub-step.
How each item was checked:
- Item 1: lab B6c (line 1272) is now marked as unverified inference. B3 (line 984) and fact 109 agree that the base revision is not sourced. I opened the env-vars page and it matches fact 109: it has the 'Subsequent revisions...' sentence and does not say which revision is the base.
- Item 2: B5 'Careful' now cites fact 61, and the unpinned v3c sub-step was added.
- Item 3: the line is now `mcp.run("streamable-http")  # resources.md fact 55`.
- Item 4: the lesson line 616 bullet now cites facts 34-35 and the 421 response.
- Item 5: the old 'not in resources.md' notes are gone; the lab cites facts 55 and 56.
- Item 6: the backoffMode bullet is corrected.
- Item 7: resources.md section 8 is split into two bullets and the pin clause is dropped.
- Item 8: facts 110-111 were added, and section 8 records the pages tried. I opened the WebSockets page and it matches fact 110: the timeout applies to streams, the timeout is up to 60 minutes with a 5-minute default, clients should reconnect, and SSE is not mentioned.
- Audit gap ('traffic when a plain deploy fails its startup probe'): also closed, by the B6 unpinned sub-step.

### Open items

None.


## History

### Deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 1
- Offline code run: 8 run, 8 passed, 0 reported failures before fixes; not run: Nothing in the deepening scope was left unrun. Not run, by design: Part B and Part C cloud steps (Cloud Run, Docker, Compose, GitHub Actions, gcloud, curl, docker commands in lab.md), which are not Python blocks under deepening headings. The lesson.md deepening sections contain no Python blocks. The lab Part B hosted_agent block was not in scope. Port 8000 was busy on this machine, so the debug server was run as a copy on free port 18473. The unchanged file failed with Address already in use, and that is recorded as environment, not as a result.
- Links checked: 1) https://docs.cloud.google.com/run/docs/configuring/healthchecks: matched. The readiness purpose, no termination on failure, period/timeout 1-300 with defaults 10/1, failureThreshold 3, successThreshold 2, traffic before the first readiness probe plus the startup-probe advice, the 2XX/3XX rule, the session-affinity caveat, the startup limits 0/1-600 (1800 GPU) and the liveness limits up to 3600 all match. The page's readiness gcloud example is shown in placeholder form (PATH, CONTAINER_PORT, successThreshold...), which differs slightly from the concrete `/are_you_ready` form in fact 59; that does not change the lesson's claims. 2) https://docs.cloud.google.com/run/docs/authenticating/service-to-service: matched. The X-Serverless-Authorization use case, 'only the X-Serverless-Authorization header is checked' when both are sent, 'removes the signature before passing the token to the user container', the `Bearer ID_TOKEN` value, the metadata identity URL with Metadata-Flavor: Google, and `fetch_id_token(auth_req, audience)` all match. 3) https://docs.cloud.google.com/deploy/docs/automation-rules: matched. The advanceRolloutRule fields (sourcePhases, wait, max 20160m), the repairRolloutRule nesting (repairPhases list with retry attempts/wait/backoffMode, default LINEAR, and rollback destinationPhase, default stable, plus disableRollbackIfRolloutPending), no mention of Cloud Run, and the prose inconsistencies (sourcePhase, toPhase, mode) all match.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Step B6c, step 4, the paragraph after the deploy command (about line 1247): This paragraph says `--update-env-vars` merges with the variables of the most recently created revision, even one with no traffic. It also says v5 would inherit `FORCE_NOT_READY=1` and the `/ready` probe from v4b. resources.md has no fact for either claim. It also contradicts Step B3 (about line 984), which says 'the brief does not say whether a new deploy inherits them' and repeats the probe flags for that reason. The rule treats an unsourced claim as a Blocker. FIX: Either open the gcloud run deploy reference or the Cloud Run deploying page, add a resources.md fact saying a new revision starts from the latest revision's configuration, and change the B3 note to match it. Or reword B6c as content-team inference that has not been verified, keep `--remove-env-vars FORCE_NOT_READY` as a precaution, and tell the learner to check `gcloud run revisions describe notes-agent-v5` for leftover variables and probes.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Step B5, the 'Careful' paragraph (about line 1057); lesson.md section 4, 'When a deploy fails its startup probe', last paragraph (about line 560): The lesson tells the learner to prove in the lab that the previous revision keeps serving when a plain deploy fails its startup probe. But B5 runs while traffic is pinned to v1, so it cannot show this, and B5 says so. B5 also still says 'The brief does not say' what a plain deploy does to traffic. Fact 61 (deploy page) now says the failed revision 'will be marked as unhealthy and the traffic won't be routed to it'. The old lab text contradicts the new material, and the audit's shallow bullet is left without the lab proof the lesson promises. FIX: Rewrite the B5 'Careful' paragraph to cite fact 61. Add a short sub-step after B6's `--to-latest`, when routing is no longer pinned: deploy the failing v3 flavour with no `--no-traffic` and a new `--revision-suffix`, then run `revisions list` and `describe` and call `/ask` through the proxy. Record which revision serves traffic, then roll back to notes-agent-v1. Or change the lesson sentence so it no longer promises a lab proof.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Part B, real_mcp/server.py, last line (about line 613): This item was carried over from the previous review and is still open. The line uses `mcp.run(transport="streamable-http")`. Fact 55 records only the positional form `mcp.run("streamable-http")` and says the keyword form was not seen on the page. FIX: Change the line to `mcp.run("streamable-http")  # resources.md fact 55`.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md — Section 5 Part 1, 'Two things from 5.6 that change here', first bullet (about line 616): The bullet says the TransportSecuritySettings requirement for a non-localhost host is not covered by this topic's brief. Facts 34-35 now cover it. Lesson section 3.13 and mistake 21 also teach it, including the 421 'Invalid Host header' rejection. The old text contradicts the new material. FIX: Rewrite the bullet: without `transport_security=`, the app accepts only localhost Host headers and answers any other Host with 421 (facts 34-35, SDK deploy page). Point to section 3.13.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Part B 'Sources for the code below' (about line 506); the paragraph before server.py (about line 553); the inline comments on `@mcp.tool()` (about line 599) and `mcp.run` (about line 613); the paragraph before hosted_agent.py (about line 663); the `client.list_tools()` comment (about line 709): These notes still say `@mcp.tool()`, `mcp.run(...)` and `client.list_tools()` have no fact in resources.md. Facts 55 and 56 now source them, so the lab contradicts the brief. This was carried over from the previous review. FIX: Replace each note with a citation: fact 55 for `@mcp.tool()` and `mcp.run("streamable-http")`, and fact 56 for `client.list_tools()` and `result.tools`.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md — Section 3.15, third bullet under 'Read this sketch with care' (about line 460): The bullet says 'This lesson wrote `backoffMode`' and in the same sentence says 'the sketch avoids setting it'. The YAML sketch does not set `backoffMode`, so the first half is wrong. The automation-rules page I opened this round confirms that the template field is `backoffMode` and that the prose says `mode`. FIX: Reword it: 'The template and field list use `backoffMode`; the prose says `mode`. Use `backoffMode`. The sketch leaves it unset, so the default `LINEAR` applies.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md — Section 8, MCP SDK bullet (line 330): A missing newline joins two bullets ('...from the authorization page.- google-auth: ...'). The stale clause about the deploy page's 'pin instructions' is also still there. This was carried over from the previous review. FIX: Split the line into two bullets and drop the clause about pin instructions. The pin now comes from fact 41.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md — Section 3.10, 'Streaming and SSE' paragraph (about line 279): The audit bullet on agent runtime limits includes streaming/SSE. The lesson honestly marks Cloud Run streaming behaviour as unverified, but it says no other Cloud Run page was opened. Cloud Run has its own docs on streaming responses and long-lived connections that could close this part. FIX: Open the Cloud Run page on HTTP streaming / server-sent events (search the Cloud Run docs for 'streaming'), add a dated fact to resources.md section 1B, and state what it says about streamed responses and the request timeout. If no such page is found, record the URL you tried in section 8.

### Audit gaps still open

1. Shallow bullet 'Traffic behaviour when a plain deploy fails its startup probe': the lesson now cites the deploy page (a failed revision gets no traffic) and marks 'old revision keeps serving' as inference. But it tells the learner to prove this in the lab, and lab Step B5 runs only while traffic is pinned to v1, so it cannot prove it. B5 also still says the brief does not say. A test on an unpinned service is still missing (see the Should fix item on lab B5).

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md. Added key facts 57-98 in sections 1A-1H, plus 2A, 3A (3 samples), 4A, 5A (7 rows), 6A, 7A and more in section 8. Every added heading is marked "(added 2026-11-27, deepening)". Corrected fact 15: Cloud Run also has a readiness probe. Code was not run.

Audit bullets:
Missing subtopics
- CI automated deploy (WIF, gated deploy, canary promotion/rollback): PARTLY VERIFIED. Actions and WIF are verified. Cloud Deploy canary is verified, but its promotion is manual. No automatic rollback is documented.
- Readiness probe: VERIFIED.
- Runtime limits (timeout, concurrency, min instances, CPU, session affinity): VERIFIED. The docs never mention streaming/SSE, and the `--concurrency` and `--max-instances` flag wording was not on the pages opened.
- Stateful MCP sessions across instances: VERIFIED. Sources are the MCP spec and the Python SDK deploy page.
- Rollback of non-code changes: PARTLY VERIFIED. Revisions, pinned model IDs, feature toggles and expand/contract are sourced. No doc covers rolling back prompts or tool schemas.
- Blue/green vs canary, rollback criteria: PARTLY VERIFIED. ECS blue/green, the ECS circuit breaker and Cloud Deploy are sourced. Cloud Run docs never define blue/green or canary.
- Infrastructure as code: PARTLY VERIFIED. The live Terraform registry page and the Cloud Run Terraform page could not be read. I used a v6.2.0 mirror.
- Custom domains, ingress, VPC egress: VERIFIED. Default `--vpc-egress` and default ingress value are not stated.
- Other hosts: PARTLY VERIFIED. ECS and Kubernetes are sourced. App Runner is closed to new customers. ECS Express Mode was not opened.

Shallow sections
- Health check "design only": VERIFIED (readiness facts and probe design advice added).
- Traffic when a startup probe fails: PARTLY VERIFIED. The deploy page says the revision is marked unhealthy and gets no traffic. It does not say the old revision keeps serving.
- Cloud Run IAM vs the 5.6 bearer check: NOT VERIFIED. No page says whether the two can coexist.
- Lesson Builder: 13.7 deepening is finished. I edited `lesson.md` and `cheatsheet.md` in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/. Nothing was run, and every new code sample carries the "Not run" line.

**Audit bullets closed, new subsections 3.9 to 3.16:**
- Readiness probe, runtime limits (timeout, concurrency, min instances, CPU, affinity), stateful MCP sessions, and non-code rollback.
- Ingress, domains, VPC egress and IAM vs bearer, CI with workload identity federation, blue/green vs canary and rollback criteria, and Terraform.

**Other lesson additions:**
- Failed-startup-probe behaviour.
- Example Parts 6 to 8, including a three-probe command and a GitHub Actions deploy.
- ECS, Kubernetes and App Runner coverage in section 7.
- Mistakes 16 to 25, explain-back prompts 4 to 6, and new sources.

I replaced the old "not covered" statements. Section 10 lists what could not be verified:
- Streaming/SSE limits on Cloud Run.
- The `--concurrency` and `--max-instances` flag wording.
- Whether a custom bearer token and the IAM invoker check can coexist.
- Whether the old revision keeps serving after a failed probe (an inference).
- Any automated Cloud Run rollback.
- Prompt and tool-schema rollback.
- Terraform names, which come from a v6.2.0 mirror.

**Code check:** the only failure (row 1) is the planted debug fault plus port 8000 in use, so I made no code fixes.
- Practice Builder: 13.7 practice files extended in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/. I did not touch lesson.md or resources.md.

Changes:
- lab.md: Step B6b (readiness probe, `--timeout`, `--min-instances`, may cost money) and offline Part C with five scripts and expected output. Checklist and time updated.
- exercise.md: Part 2, a `deploy_planner.py` task with its own checker.
- solution.md: Part A2 reference, Fault 4, and answers to the Part C "Try" prompts. The stale "not confirmed by a run" note now cites the code check (`ALL PASS`, 49/49).
- debug.md: new `long_runs.sh` with Fault 4 (`--timeout=600` against 720 s runs). Fault count updated to four.
- rubric.md: new section 5, with must-haves, quality items and gaps under four headings.
- quiz.md: questions 11-16 (6 new). Pass mark now 13/16.
- interview.md: senior questions 6-9 (4 new).

Not done:
- Grep was disabled, so I read DEPTH_AUDIT.md by line ranges and found the 13.7 section at lines 519-534. The lesson already covered its bullets.
- code-check.md showed no real defects. The only failure was port 8000 in use on the test machine.
- No new code was run. The expected outputs were worked out by hand.


- Status: PASS with minor items
- Review rounds: 2 (final review 2026-11; the earlier record reached round 3, see History)
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: Not listed in the final review (2026-11); its item 1 says the deploy page https://py.sdk.modelcontextprotocol.io/run/deploy/index.md was opened that round. The round-3 list is under History.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md: Part B, real_mcp/server.py, last line: the code uses `mcp.run(transport="streamable-http")`. Resources.md fact 55 and the deploy page (opened this round) only show the positional form `mcp.run("streamable-http")`, and fact 55 says the keyword form was not seen. This line never runs in Part B because the Dockerfile starts `uvicorn server:app`, but a learner who copies it has no source for the keyword form. FIX: Change the line to `mcp.run("streamable-http")` and cite fact 55. Or keep the keyword form and add a note that only the positional form is sourced.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md: Part B 'Sources for the code below' (line ~506), the paragraph before server.py (~553), the server.py inline comments (`# from your 5.6 file, not in resources.md facts`), the paragraph before hosted_agent.py (~663) and the `client.list_tools()` comment all still say `@mcp.tool()`, `mcp.run(...)` and `client.list_tools()` have no fact in resources.md. Facts 55 and 56 now source them, so the lab contradicts the brief. FIX: Replace those notes and comments with citations: fact 55 for `@mcp.tool()` and `mcp.run("streamable-http")`, and fact 56 for `client.list_tools()` and `result.tools`.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md: Section 5 Part 1, 'Two things from 5.6 that change here', first bullet: it says the TransportSecuritySettings requirement for a non-localhost host is not covered by this topic's brief. Resources.md facts 34 and 35 now cover it, including the 421 rejection of every request without it. FIX: Rewrite the bullet to cite facts 34 and 35 (deploy page): without `transport_security=`, the app accepts only localhost Host headers and answers others with 421.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/review.md: Header: the status still says NEEDS FIX with 2 Blockers. Both are now fixed: the checker uses `write_env()`, which raises TypeError, and facts 55 and 56 were added. Items 2, 4, 5 and 7 are also fixed in the current files. The team notes still say '29 key facts', but resources.md now has 56. FIX: Update the record to the current round: list the fixed items as closed, carry over only the items above, and correct the fact count to 56.
   (Records note, 2026-11-26: the header part of this item is done. The header now shows the final review's result, PASS with minor items, and the earlier items are kept under History. Still open: the researcher note under History still says '29 key facts'; resources.md now has 56. History is kept as written, so this needs a separate dated correction line, not an edit of the old note.)
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md: Section 8, MCP SDK bullet: a missing newline joins two bullets ('...from the authorization page.- google-auth: ...'). The same bullet still says the deploy page 'did not contain ... pin instructions'. That remark is no longer needed now that the pin comes from PyPI (fact 41). FIX: Split the line into two bullets and drop the stale clause about the deploy page.


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 7 (Blockers: 2)
- Links checked by reviewer: 1) https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration: matched (rollback command, no re-run of health checks or dependency checks, in-flight requests, --no-traffic/--tag, green---myservice URL, split persistence and --to-latest, and tag min-instances all confirmed). 2) https://docs.cloud.google.com/run/docs/configuring/healthchecks: matched (defaults 0/10/3/1, 600 s window, default TCP startup probe 240/240/1, liveness HTTP and gRPC only, SIGKILL on liveness failure). 3) https://docs.cloud.google.com/run/docs/configuring/services/secrets: matched (pin versions instead of latest, resolved at instance startup, volume reads fetch latest, no regional secrets, deploy-time check, secretAccessor). Extra check: https://py.sdk.modelcontextprotocol.io/run/deploy/index.md did NOT match resources.md fact 35. The page says that without transport_security the app assumes localhost and rejects other Hosts with 421.

#### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/exercise.md — check_release.py, section 2: expect_error("revision env is read-only", lambda: s.revision(a).env.__setitem__("X", "1"), TypeError): types.MappingProxyType defines no __setitem__ method. Calling .env.__setitem__(...) explicitly raises AttributeError, not TypeError. expect_error catches TypeError only, so this check prints FAIL even for the correct reference solution in solution.md. The exercise says every line must start with PASS, so a correct learner solution can never reach ALL PASS. M1 in rubric.md cannot be met. FIX: Replace the lambda with a function that does the item assignment, so Python raises TypeError. For example define `def write_env(): s.revision(a).env["X"] = "1"` and pass `write_env`. Alternatively use `operator.setitem(s.revision(a).env, "X", "1")`. Keep the expected exception as TypeError.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md — Fact 35 (and Section 8, line about 'no transport_security still starts'): Fact 35 says that, per a search summary, omitting transport_security still starts the app but is not locked down. The deploy page (https://py.sdk.modelcontextprotocol.io/run/deploy/index.md, opened this round) says the opposite. Without transport_security, streamable_http_app() assumes localhost and turns on DNS-rebinding protection. Any other Host header gets 421 and a mismatched Origin gets 403. Behind a real hostname it rejects every request, and the reason appears only in the server log. The lab (B1, 'Without it, the Host check rejects every request') already relies on the page's behaviour, so resources.md is wrong and contradicts the lab. FIX: Rewrite fact 35 and the matching Section 8 line to the page's statement: the default assumes localhost, with 421 for other Host headers and 403 for mismatched Origin. Remove the 'search summary ... not locked down' wording.
3. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Part B, 'Sources for the code below'; real_mcp/server.py last lines; hosted_agent.py _list_tools: Three code elements have no fact in resources.md, and the lab says so itself: `mcp.run(transport="streamable-http")`, `@mcp.tool()` and `client.list_tools()`. `client.list_tools()` carries the core agent-to-MCP path and the health check. The deploy page does show `@mcp.tool()`, and mentions `mcp.run("streamable-http")` in positional form, but resources.md records neither. `client.list_tools()` is not on that page at all. These come from the 5.6 lesson. The rule treats an unsourced claim as a Blocker. FIX: Add resources.md facts for these. `@mcp.tool()` and `mcp.run("streamable-http")` come from the deploy page. For `Client.list_tools()`, cite a page you opened (the client transports/client docs), or cite the 5.6 lesson as the source. Then drop the 'not in resources.md facts' comments from the lab. Note the page shows `mcp.run("streamable-http")` positionally, so either match that form or confirm the keyword form on a page.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Part B, hosted_agent.py: liveness probe on /health (steps B2, B3, B5, B6): /health makes a live MCP call (ID token fetch plus list_tools, up to about 6 s). The same path is used for the liveness probe, which kills the container with SIGKILL on failure. A brief MCP server outage or slow call would restart every agent instance. The lesson warns that liveness probes can cause harm, but the lab applies one that depends on an external service and never says why this is risky. FIX: Add a short note in B2 that using a dependency-checking endpoint for liveness is a trade-off. Either point liveness at a cheap endpoint such as `/live` that checks only the process, or state that the lab accepts the risk for learning.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lab.md — Top of file ('Part B optional') and Lab checklist: The topic outcome ('deploy an agent and a remote MCP server to a hosted environment and roll back') is met only by optional Part B. The lab states this honestly, but the checklist lets a learner tick the Part A items and move to the exercise without having met the outcome. The exercise and debug task are a simulator and read-only, so no required practice covers the outcome. FIX: Make the final checklist line a hard gate: 'Do not mark 13.7 complete until Part B is done or a recorded gap exists'. Alternatively, tell the learner to open lab Part B in the progress file as a pending exercise, not only as a gap.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/review.md — Header: Review record is stale: Status NOT REVIEWED, Review rounds: 1, Links checked: none. Its Practice Builder line says 'no reply', although exercise, debug, rubric and quiz exist. The researcher note says '29 key facts' but resources.md now has 54. FIX: Update the record to round 3 and the current status. Update the fact count and the notes after the fixes above.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md — Section 8 last bullets and fact 33: Stale 'could not verify' lines contradict later content: the --command/--args note ('fix-list item 2') refers to a fix list that is not in the folder, and fact 33 says 'not verified'. The Section 8 line about the deploy page not containing AuthSettings is accurate, but the deploy-page claim in fact 35 is not (see the item above). FIX: Remove or reword the stale bullets so Section 8 lists only what is still unverified.

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md with all 8 sections and 29 key facts. The brief uses Google Cloud Run as the example host, because TOPICS.md names no provider. Docker Compose is the local no-account route.

Could not verify:
- The Cloud Run pricing page came back truncated, so I could not confirm whether a billing account is required. The free-tier numbers come from the free-features page.
- The gcloud install steps and current version.
- Docker Compose healthcheck defaults. The `retries` default of 3 and the `start_interval` default of 5s come from a search summary only.
- The list of Google APIs to enable.
- Other cloud hosts.
- The 13.3 and 13.6 lessons, which don't exist yet.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md

Missing from brief (flagged in lesson, not filled): commands to create secret/service account/grant roles/push image/delete service; probe flag value syntax; health-endpoint and SIGTERM code; service-to-service auth, OIDC token and sidecar steps; official Compose YAML; billing requirement.

Unsure: 13.6 teaches AWS but this brief uses Google Cloud Run (name mapping is mine); `--update-env-vars KEY=VALUE` form assumed; Compose sample is team-written; Cloud Run IAM vs 5.6 bearer token both use the `Authorization` header; 13.3 has no lesson, so names are unaligned.

- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.7-deploy-agent-service/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- **Lab:** Part A is a free local Docker Compose route. Part B is an optional Cloud Run route that may cost money. Part B tells the learner to look up the steps resources.md does not give: pushing images, creating secrets and service accounts, probe flag syntax, deleting services.
- **Exercise:** `release_sim.py`, an offline model of revisions and traffic, graded by a provided `check_release.py`.
- **Debug:** three planted faults.
- **Not done:** none of the code was run. The Compose YAML, timings and `python:3.12-slim` are unverified assumptions, flagged as such in the files. Part B does not cover the agent reaching the private MCP server, because service-to-service auth is not in resources.md. It is left as a stretch task.

---

### Final review — 13.7 (2026-11)

- Status: PASS with minor items
- Rounds: 2
- Open items: 5 (Blockers: 0)

#### Open items

(Items 1, 2, 3, 4, 5 are still open and moved to the Open items list at the top of this file.)
