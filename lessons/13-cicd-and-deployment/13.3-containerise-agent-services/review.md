# Review — 13.3 Packaging agent services with Docker: an agent and its MCP server as containers that start together

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 1 run, 1 passed, 0 reported failures before fixes; not run: Only one Python block sits under a "(added 2026-11, deepening)" heading: lab.md Step 13 (tools/dockerlint.py, line 476). It was copied to /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.3/lab-step13-dockerlint/tools/dockerlint.py, compiled, and run offline on bad.Dockerfile (exit code 1, output matched the lab's expected block). Not run: the lab's second command on mcp/Dockerfile and agent/Dockerfile, because those real files are not in this run's folder. No code-check.md existed, so there were no named failure blocks. The Dockerfile, YAML, bash and console blocks under deepening headings are not Python and were not run. Results were appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: 1) https://docs.docker.com/reference/dockerfile/ matched. HEALTHCHECK defaults are interval 30s, timeout 30s, start-period 0s, start-interval 5s (needs Engine 25.0+) and retries 3. Exit codes are 0 healthy, 1 unhealthy, 2 reserved. STOPSIGNAL defaults to SIGTERM. Exec form is 'the preferred form'. In shell form the program is not PID 1 and 'will not receive Unix signals'. A user with no primary group runs under the root group. 2) https://docs.docker.com/reference/compose-file/container-spec/ matched. The page has read_only, cap_drop, security_opt (no-new-privileges, =true and :true are equivalent, and the value may be omitted), user, tmpfs (example /data:mode=755,uid=1009,gid=1009), mem_limit, cpus (0.000 means no limit), pids_limit (-1 unlimited), init (forwards signals and reaps processes), stop_grace_period (10 s then SIGKILL), stop_signal (SIGTERM) and the logging driver/options syntax. 3) https://docs.docker.com/engine/logging/configure/ matched. json-file is the default and 'By default, no log-rotation is performed'. The local driver is recommended because it rotates. log-opts values must be strings (max-size 10m, max-file 3). Changes apply only to newly created containers. The page gives `docker info --format '{{.LoggingDriver}}'`. Delivery is blocking by default, and non-blocking uses max-buffer-size with a 1m default. I also checked https://docs.docker.com/reference/compose-file/workload-spec/. It matched on the 2.20.2 note covering durations, the Dockerfile defaults, NONE/CMD/CMD-SHELL and disable: true, and on no default depends_on condition being stated. The exception is '/bin/sh', which the page does not state (item 1).

### Open items

1. [Minor] lesson.md (with resources.md fact 51 and cheatsheet.md) — Section 3.17, Compose paragraph: 'A plain string means CMD-SHELL plus that string, run under /bin/sh on Linux': I opened the workload-spec page. It says a string is 'equivalent to specifying CMD-SHELL followed by that string' and that CMD-SHELL runs 'using the container's default shell'. It does not name /bin/sh. So the page is cited for a detail it does not state. FIX: In resources.md fact 51 and lesson 3.17, replace 'run under /bin/sh on Linux' with the page's wording, 'run with the container's default shell'. Or mark /bin/sh as the team's inference.
2. [Minor] lesson.md / lab.md — Lesson Part 7 (compose.hardened.yaml, user: "1000:1000") with Part 3 Dockerfile (groupadd -r / useradd -r); lab Step 17: Part 7 says user 1000:1000 matches the image user, but that is only true for the Part 6 multi-stage Dockerfile. Lab Step 17 applies the override to the Part 3 Dockerfile, where `useradd -r` creates a system user with an unspecified UID. The process then runs as a UID that matches no user in the image. It probably still works, but the lesson's claim that the IDs match is wrong for this path. FIX: Add one sentence to lesson Part 7 and lab Step 17: with the Part 3 Dockerfile, UID 1000 does not match the `app` user, so switch to the Part 6 Dockerfile (explicit --uid 1000) first. Or note that the mismatch is expected and harmless for a server that writes nothing.
3. [Minor] resources.md — Section 7 team advice, last bullet ('Exercise starter ... docker compose config and docker compose exec (those two commands were not opened in this run)'): This is now stale. Fact 52 and section 8 record `docker compose config` as confirmed by the merge page, so the old line contradicts the deepened facts. FIX: Edit the bullet to say only `docker compose exec` remains unopened, and point to fact 52 for `config`.
4. [Minor] resources.md — Section 1e, fact numbering ('56b' placed after fact 57): Fact 56b comes after 57, and the lesson does not cite facts by number. Readers who cross-reference by number will find the order confusing. FIX: Move 56b directly after fact 56, or renumber it as 57a.
5. [Minor] review.md — Header block 'Current status (deepening pass, 2026-11-27)': The record is stale for round 3. It shows 'Status: NOT REVIEWED', 'Review rounds: 1' and 'Links checked: none'. FIX: The orchestrator should update the header with this round's verdict, the round count and the links checked.

### Audit gaps still open

None.

### Notes

- Researcher: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/resources.md (added 2026-11 headings). Added key facts 34-63, setup facts, reference code E-G, 7 resource rows, team advice and could-not-verify items. Two stale lines about unopened Compose key names were corrected.

Audit bullets:
- Multi-stage, layer-cache ordering, digest pinning, image size, hashed lock files: VERIFIED
- Hardening attribute names (read_only, cap_drop, no-new-privileges, user, tmpfs): VERIFIED
- Resource limits in Compose: PARTLY VERIFIED (whether plain Compose enforces `deploy.resources` is unconfirmed)
- Tagging/pushing/CI build: VERIFIED
- Scanning and SBOM: PARTLY VERIFIED (`docker scout sbom` syntax unconfirmed)
- Graceful shutdown and exec-form PID 1: VERIFIED
- Override files, profiles, watch: VERIFIED
- Logging drivers and rotation: PARTLY VERIFIED (no Compose `max-size` example)
- SDK key from a Compose secret file: PARTLY VERIFIED (docs say `apiKeyHelper` applies to the SDK; the settings-reference entry and an end-to-end test are missing)
- Hardening "look them up" shallow section: VERIFIED
- Healthcheck exit-code semantics: VERIFIED (Dockerfile reference)
- Non-root agent image: PARTLY VERIFIED (generic guidance only; SDK-specific read-only and config-dir behaviour is inference)
- Lesson Builder: 13.3 deepened. Edited lesson.md (new sections 3.11-3.22, build/shutdown flow in section 4, Parts 6-8 in section 5, plus additions to sections 6-10) and cheatsheet.md (new quick-reference block). Each added heading is marked "(added 2026-11, deepening)". Every audit bullet is covered from resources.md.

Stated plainly as unverified:
- Key from a secret file: no `*_FILE` variable is documented. `apiKeyHelper` is untested, and no code is given for it.
- Whether plain Compose enforces `deploy.resources`.
- pip hash generation, `docker push`/tag policy, and secret file mode.
- The Part 6 venv copy and `context: ./mcp` in Part 8.

Corrected the healthcheck and `docker compose config` wording. There is no code-check.md and no 13.3 rows in CODE_CHECK.md, so no code fixes were needed. Grep was disabled, so I used Read.
- Practice Builder: Practice set for 13.3 extended; nothing was run. Only practice files changed; lesson.md and resources.md were untouched.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/:
- lab.md: Part B, Steps 12-23 (cache, offline `tools/dockerlint.py`, multi-stage, secret leak, exec vs shell stop, hardening, merge, profiles, log rotation, SBOM). Expected output is shown.
- exercise.md: Part B (multi-stage Dockerfile, `ticker` SIGTERM service, hardening override, `sbomcheck.py`, CI workflow).
- debug.md: fault 4 (`COPY . .` before the install).
- solution.md, rubric.md: matching answers and items.
- quiz.md: questions 11-17 (7 new).
- interview.md: questions 6-9 (4 new, senior).

Not done:
- The `13.3` section of DEPTH_AUDIT.md had no bullets the lesson didn't already cover. I could not re-check them against official docs.
- Grep was unavailable, so I read CODE_CHECK.md only in its first 60 lines, which cover the summary and the failures table. It lists no 13.3 failures, and there is no code-check.md for this folder.
- Several commands, `inspect` field names and predicted outputs rest on our own reasoning. They are marked in the files as predictions or unverified.

## History

## Current status (deepening pass, 2026-11-27)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 1 run, 1 passed, 0 reported failures before fixes; not run: Only one Python block sits under a "(added 2026-11, deepening)" heading: lab.md Step 13 (tools/dockerlint.py, line 476). It was copied to /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.3/lab-step13-dockerlint/tools/dockerlint.py, compiled, and run offline on bad.Dockerfile (exit code 1, output matched the lab's expected block). Not run: the lab's second command on mcp/Dockerfile and agent/Dockerfile, because those real files are not in this run's folder. No code-check.md existed, so there were no named failure blocks. The Dockerfile, YAML, bash and console blocks under deepening headings are not Python and were not run. Results were appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: none

### Open items

None.

### Audit gaps still open

None.

### Notes

- Researcher: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/resources.md (added 2026-11 headings). Added key facts 34-63, setup facts, reference code E-G, 7 resource rows, team advice and could-not-verify items. Two stale lines about unopened Compose key names were corrected.

Audit bullets:
- Multi-stage, layer-cache ordering, digest pinning, image size, hashed lock files: VERIFIED
- Hardening attribute names (read_only, cap_drop, no-new-privileges, user, tmpfs): VERIFIED
- Resource limits in Compose: PARTLY VERIFIED (whether plain Compose enforces `deploy.resources` is unconfirmed)
- Tagging/pushing/CI build: VERIFIED
- Scanning and SBOM: PARTLY VERIFIED (`docker scout sbom` syntax unconfirmed)
- Graceful shutdown and exec-form PID 1: VERIFIED
- Override files, profiles, watch: VERIFIED
- Logging drivers and rotation: PARTLY VERIFIED (no Compose `max-size` example)
- SDK key from a Compose secret file: PARTLY VERIFIED (docs say `apiKeyHelper` applies to the SDK; the settings-reference entry and an end-to-end test are missing)
- Hardening "look them up" shallow section: VERIFIED
- Healthcheck exit-code semantics: VERIFIED (Dockerfile reference)
- Non-root agent image: PARTLY VERIFIED (generic guidance only; SDK-specific read-only and config-dir behaviour is inference)
- Lesson Builder: 13.3 deepened. Edited lesson.md (new sections 3.11-3.22, build/shutdown flow in section 4, Parts 6-8 in section 5, plus additions to sections 6-10) and cheatsheet.md (new quick-reference block). Each added heading is marked "(added 2026-11, deepening)". Every audit bullet is covered from resources.md.

Stated plainly as unverified:
- Key from a secret file: no `*_FILE` variable is documented. `apiKeyHelper` is untested, and no code is given for it.
- Whether plain Compose enforces `deploy.resources`.
- pip hash generation, `docker push`/tag policy, and secret file mode.
- The Part 6 venv copy and `context: ./mcp` in Part 8.

Corrected the healthcheck and `docker compose config` wording. There is no code-check.md and no 13.3 rows in CODE_CHECK.md, so no code fixes were needed. Grep was disabled, so I used Read.
- Practice Builder: Practice set for 13.3 extended; nothing was run. Only practice files changed; lesson.md and resources.md were untouched.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/:
- lab.md: Part B, Steps 12-23 (cache, offline `tools/dockerlint.py`, multi-stage, secret leak, exec vs shell stop, hardening, merge, profiles, log rotation, SBOM). Expected output is shown.
- exercise.md: Part B (multi-stage Dockerfile, `ticker` SIGTERM service, hardening override, `sbomcheck.py`, CI workflow).
- debug.md: fault 4 (`COPY . .` before the install).
- solution.md, rubric.md: matching answers and items.
- quiz.md: questions 11-17 (7 new).
- interview.md: questions 6-9 (4 new, senior).

Not done:
- The `13.3` section of DEPTH_AUDIT.md had no bullets the lesson didn't already cover. I could not re-check them against official docs.
- Grep was unavailable, so I read CODE_CHECK.md only in its first 60 lines, which cover the summary and the failures table. It lists no 13.3 failures, and there is no code-check.md for this folder.
- Several commands, `inspect` field names and predicted outputs rest on our own reasoning. They are marked in the files as predictions or unverified.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Links checked by reviewer: Opened 5 URLs. 1) https://code.claude.com/docs/en/agent-sdk/hosting matched: subprocess/stdio, the subprocess not listening on the network, Python 3.10+, outbound HTTPS, ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL, $0.05 per hour, 1 GiB/5 GiB/1 CPU, TASK_PROMPT one-shot, error_max_turns, state lost on restart. 2) https://code.claude.com/docs/en/agent-sdk/mcp matched: init status values, pending not a failure, 30 s default timeout and MCP_TIMEOUT, type http, mcp__name__* allowed_tools. 3) https://py.sdk.modelcontextprotocol.io/run/deploy/ partly matched: allowed_hosts exact strings, 421, host= not allowlisting and transport_security= as the fix all match, but the page does not state /mcp as the endpoint (see item 1). Also checked https://modelcontextprotocol.io/specification/2025-06-18/basic/transports (matched: stdio subprocess, Streamable HTTP independent process, single endpoint path, Origin MUST, localhost SHOULD, auth SHOULD, replaces HTTP+SSE) and https://docs.docker.com/compose/how-tos/startup-order/ (matched except the unexplained $$ rationale and the undefined service_started, items 2 and 3).

## Open items

1. [Should fix] lesson.md — Section 4 step 9; Section 5 Part 4 bullet on MCP_URL: The lesson says '/mcp is the endpoint of the Python MCP SDK's Streamable HTTP server' and cites mcp-deploy. The deploy page never states /mcp as an endpoint. It only mentions /mcp in a redirect note and a test description, which resources.md fact 19 itself admits. The README gives http://localhost:8000/mcp, but only for the `mcp run ... --transport streamable-http` route. No source says that `mcp.streamable_http_app()` run under `uvicorn server:app` serves at /mcp. The lab, probe and every MCP_URL depend on that path. FIX: Cite the README, not mcp-deploy, for /mcp. Add a hedge in section 5 and the 'Not confirmed' list: the path for the `streamable_http_app` + uvicorn route is inferred from the README and the deploy page's redirect note, so the learner confirms it in lab Step 5 (a non-404 probe status). Add a pointer to check the path mounted by `streamable_http_app` if the probe returns 404.
2. [Should fix] resources.md — Fact 14: It states that a shell `$` meant for the container is written `$${VAR}`, with the startup-order page as source. The page only shows `$${POSTGRES_USER}` in a CMD-SHELL example. It does not explain why, and its prose uses single `$`. The reason (stopping Compose interpolation) is not on the page. lesson.md section 3.9 repeats it as sourced. FIX: Split fact 14 into what the page shows (the doubled `$$` appears in the example) and the explanation, which is the team's inference. In lesson.md 3.9 add '(the reason is our inference; the page shows the form without explaining it)'.
3. [Minor] lesson.md — Section 3.9 condition table, row `service_started`: The table defines `service_started` as 'the dependency has started' and cites startup-order. I opened the page: it lists the value but does not define it. resources.md fact 13 says so, but the lesson does not carry that caveat. FIX: Mark the `service_started` row as '(listed on the page, not defined there; this wording is ours)'.
4. [Minor] lesson.md — Section 0 Maturity paragraph: It says the `mcp` package 'is at 2.x with a migration guide from v1'. resources.md fact 33 and section 4 only record that the README links to 'What's new in v2'. A migration guide is not shown as seen. FIX: Reword to 'the README links to a "What's new in v2" page', or cite the page actually opened.
5. [Minor] lesson.md — Sections 3.6 and 6 (MCP spec citations): The spec citations are accurate; I checked the 2025-06-18 transports page. They are all pinned to the 2025-06-18 revision, and the lesson never says whether a later revision exists, although today is 2026-11-26. FIX: Add one line saying the pinned spec revision is the one that was read and later revisions were not checked.
6. [Minor] exercise.md and debug.md — Top of each file: lesson.md, lab.md and solution.md carry the 'not run by the content team' line. exercise.md and debug.md do not, although both contain code and expected outputs that were never run (the debug symptoms 421, KeyError and NO CONNECTION are inferred). FIX: Add the 'Not run by the content team' line to the top of both files. In debug.md, say the symptoms are inferred from the cited defaults and not observed.
7. [Minor] solution.md — runner.py, `return 1` inside the `async for` over query(): The reasoning says the loop 'does not return early ... so the SDK can clean up'. The init check then returns 1 from inside the loop, which leaves the async generator early. This contradicts that reasoning, and the effect on the CLI subprocess is not sourced. FIX: Either set a flag and `break`, or add a sentence that returning early on a bad init status is deliberate and its cleanup behaviour is unverified.
8. [Minor] review.md — Header block: The record is stale for round 3: 'Status: NOT REVIEWED', 'Review rounds: 1', 'Links checked: none', and 'Practice Builder: no reply' although the practice files now exist. FIX: The orchestrator updates the review record with this round's result.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/resources.md with 30 key facts, all 8 sections. No content-team note names 13.3.

Could not verify:
- How to pass host and port to the Python MCP `run()` call. The brief uses `streamable_http_app` plus uvicorn instead.
- The verbatim cookbook Dockerfile. The fetch tool only summarised it.
- Compose keys for `read_only`, `user`, `config`, `exec` and `run --rm`.
- The `pip install uvicorn` line.
- The error text for an unset `${VAR:?}`.
- The Docker Desktop/Engine details, taken from the 10.4 brief.
- The `.env` and quickstart auth facts, taken from the 6.2 brief.
- No code was run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/lesson.md

Missing from the brief (lesson works around each, listed in its "Not verified" section):
- `mcp` 2.x tool-definition code; Part 1 shows only the lines added to the 5.3 server.
- A healthcheck command for the MCP server; the socket test is my own.
- Compose `--build`, `run --rm`, `config`, `exec`, and `build: ./subfolder`.
- How a Compose secret becomes `ANTHROPIC_API_KEY`.

Unsure: agent image as non-root (left out, flagged); HTTP `mcp_servers` entry without `headers`; the 421 and 127.0.0.1 failures are inferences.

- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.3-containerise-agent-services/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. No TOPICS.md note names 13.3.

Could not do from the inputs:
- The no-model route uses a stdlib HTTP probe, because no MCP client API was in resources.md.
- Tool definitions use `@mcp.tool()` on `MCPServer`, which is unverified for mcp 2.3.0.
- The `init` status entries are assumed to be dicts with a `status` key.
- Neither `docker compose ps` nor the 421 and refused-connection outputs were verified. All are flagged in the files.
