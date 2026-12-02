# Review — 10.4 Docker basics: images, containers, files, network

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 5 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md: Section 3.16 Memory bullet and cheatsheet.md 'Limits' line leave out the documented rule (resources.md fact 57) that with -m set and --memory-swap unset, the container can use the same amount of swap again, so memory plus swap can reach twice -m. FIX: Add one sentence to 3.16 and the cheatsheet, citing the resource-constraints page: set --memory-swap equal to -m to make the limit a hard ceiling.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md: Section 7 'More choices' table, Podman row, Maturity column says 'Not assessed'. That is not one of the CLAUDE.md labels (Established / Emerging / Experimental). FIX: Label Podman as the author's judgement from the README only, or say plainly why no label can be given.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/debug.md: The intro says there are 4 faults, but the workflow standard is 3. FIX: Record the 4-fault choice as a decision in review.md, or move fault 4 into a separate 'Debug task B' section.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/quiz.md: Answer 5 says the host:container order of -p is unknown, but the run reference already in resources.md documents -p 127.0.0.1:80:8080/tcp. FIX: Add the host:container order to resources.md fact 19, then state it in quiz answer 5 and in lesson section 10 'Check in the lab'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/review.md: The 'Current status' header and open-items list are stale. They will also need updating now that item 1 (Scout 'on by default') is closed. FIX: The workflow owner updates the status, the open-items list and the links checked after this round.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 6 passed, 0 reported failures before fixes; not run: 2 blocks need Docker and got a py_compile syntax check only: lab.md step 24 hog.py and forks.py. Also not run: all Docker builds and runs (docker stop timing, health, limit flags, restart, run_worker.sh), and dockerlint.py B6 (no Part A Dockerfile in the workspace). Passed blocks: lab.md step 15 cache_sim.py (exact output match), lab.md step 20 slow.py (host SIGTERM check), solution.md dockerlint.py (B1 to B5 match), solution.md worker.py and healthcheck.py (run with heartbeat path redirected to scratch), debug.md tally.py as written (host FileNotFoundError, as debug.md line 106 describes) and a redirected copy (words: 9). Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.4/results.json. The section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/code-check.md.
- Links checked: https://docs.docker.com/build/cache/ — matched. The page has the layer sentence, both cache-invalidation quotes and 'even if they wouldn't build anything differently'. It has no explicit ordering rule, which the lesson correctly labels as the author's conclusion. https://docs.kernel.org/userspace-api/no_new_privs.html — matched. The page has the execve promise, the setuid/setgid sentence, the file-capabilities sentence and the inherited-and-cannot-be-unset sentence, and it says a privileged task can still call setuid(2). It does not mention Docker or a NoNewPrivs line in /proc, as resources.md says. https://docs.docker.com/build/building/multi-stage/ — matched. The page has golang:1.26 AS build, COPY --from=build, COPY --from=nginx:latest, docker build --target build -t hello ., stages numbered from 0 and a FROM scratch final stage; it mentions neither Python nor distroless. Extra check, https://docs.docker.com/scout/explore/analysis/ — partly matched. The quickview and cves descriptions and the Editor/Owner role match. Mismatch: the page says analysis is 'available by default', but lesson 3.18 says it is 'on by default' (item 1).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md — Section 3.18, first bullet ('Analysis is on by default for Docker Hub repositories'); also resources.md section 4 'Setup facts added 2026-11, deepening', Scout bullet ('on by default'): The lesson says analysis is on by default. The Scout analysis page, opened in this review, says 'Docker Scout image analysis is available by default for Docker Hub repositories' and 'You must have the Editor or Owner role in the Docker organization to activate image analysis on a repository.' 'Available' is not the same as 'on', and the lesson's next clause about needing a role to enable it contradicts 'on by default'. Resources.md fact 69 has the correct wording ('Available by default'), but the setup-facts bullet repeats 'on by default'. FIX: In lesson 3.18 and the resources.md setup-facts bullet, replace 'on by default' with the page's wording: 'available by default for Docker Hub repositories; someone with the Editor or Owner role must activate it on a repository'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md — Section 3.16, Memory bullet; cheatsheet.md 'Limits' line: Resources.md fact 57 (fixed 2026-12-01) records the page's rule: 'If --memory-swap is unset, and --memory is set, the container can use as much swap as the --memory setting', so memory plus swap can reach twice --memory. The lesson and cheatsheet leave this out. A learner who sets only -m will think the limit is a hard ceiling. Lab step 24 and exercise Part C quietly depend on this rule. FIX: Add one sentence to 3.16, citing the resource-constraints page: with -m set and --memory-swap unset, the container can also use the same amount of swap, so set --memory-swap equal to -m to make the limit real. Add the same note to the cheatsheet.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md — Section 7, 'More choices' table, Podman row, Maturity column ('Not assessed'): CLAUDE.md section 6 says each approach must be labelled Established, Emerging or Experimental. 'Not assessed' is not one of those labels. FIX: Give Podman one of the three labels and mark it as the author's judgement from the README alone (for example 'Established (author's judgement; only the README was read)'). Or state explicitly that a label could not be given, and why.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/debug.md — Intro paragraph ('There are **4 faults**'): The workflow standard for the debug task is 3 real faults. The deepening added a fourth (COPY . . before pip install), so the task no longer matches the standard. The fault itself is real and is answered in solution.md. FIX: Either accept 4 faults and record that choice as a decision in review.md, or move fault 4 into a separate 'Debug task B' section with its own symptom and keep the original task at 3 faults.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/quiz.md — Answer 5 ('The brief did not record which side of the colon is the host port'): The run reference already in resources.md documents -p 127.0.0.1:80:8080/tcp, so the order of host and container port can be sourced. Leaving it as unknown sends the learner away for a fact the topic already has. This is a gap, not a wrong claim. FIX: Add the run reference's description of host:container order to resources.md fact 19. Then state the order in quiz answer 5 and in lesson section 10 'Check in the lab' instead of deferring it.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/review.md — 'Current status' header and 'Open items' 1 to 8: The header still lists the earlier round-3 items as open. Items 1 to 7 are now fixed in the files: the restart-loop sentence is quoted and attributed to the correct page, lab Step 0 says step 9, the debug symptom hints are softened, and the resources table rows are added. FIX: The workflow owner should update the status, the open-items list and the links checked to match this review.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md. I added key facts 29-71 in sections 1b to 1g, reference code samples D-G, setup facts, 8 resource rows, team advice, and could-not-verify items, each marked "(added 2026-11, deepening)". Existing content is untouched.

Audit bullets (Missing subtopics, then Shallow sections):
- Image layers and build cache: VERIFIED. The docs never state "put rarely-changing steps first", so the requirements.txt-first reason is labelled a derivation.
- Multi-stage builds and minimal bases: PARTLY VERIFIED. Multi-stage syntax is verified. The best-practices page does not mention distroless, Docker Hardened Images or Python-specific multi-stage builds.
- Build-time secrets and layer leaks: VERIFIED.
- Lifecycle/debug commands, SIGTERM and PID 1: VERIFIED. I did not open docker ps, inspect or stats.
- Namespaces and cgroups, Desktop VM: PARTLY VERIFIED. The security page has namespaces and cgroups, the VMM page covers the Desktop VM, and no Desktop internals page was opened.
- Image scanning and SBOM: VERIFIED.
- ARG vs ENV, HEALTHCHECK, restart policies, resource flags: VERIFIED. HEALTHCHECK came from a condensed summary, not verbatim.
- Rootless, userns-remap, no-new-privileges: PARTLY VERIFIED. The rootless limitations section and the default capability list were not captured.
- Capabilities and -m one line each: VERIFIED.
- Section 6 author advice: NOT VERIFIED. It is team advice, not documentation.
- Podman comparison: PARTLY VERIFIED. Only the GitHub README was used, with no comparison page.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md and cheatsheet.md. Every audit bullet is now covered.

Added: sections 3.10-3.18 (layers/cache, ARG vs ENV and secret leaks, --secret, multi-stage, SIGTERM/PID 1/logs/exec, HEALTHCHECK/restart, resource flags, namespaces/cgroups/capabilities/rootless/userns-remap, Scout/SBOM). Also added internals diagrams, examples Parts 5-7, a production checklist, Podman, mistakes 16-26, prompts 4-6, sources. Fixed stale "not covered" text.

The CODE_CHECK.md file was not read (Grep was disabled). code-check.md showed no lesson defects. Its one failure was in debug.md, which I left alone.
- Practice Builder: Extended the practice set for 10.4 in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/. Nothing was run. All additions are marked "(added 2026-11, deepening)".

lesson.md already covered every audit bullet (3.10-3.18), so I left it and resources.md alone. Grep was disabled, so I read the audit section by hand.

- lab.md: steps 15-27 (cache simulator in Python with expected output, real cache, history, leaked build arg vs `--secret`, multi-stage, SIGTERM timing, exit codes, restart, HEALTHCHECK, memory/pids limits, capabilities, SBOM, cleanup).
- exercise.md: Part B (`dockerlint.py`, offline, expected output) and Part C (worker container).
- solution.md: matching answers plus the new debug fault.
- debug.md: fault 4 (`COPY . .` before `pip install`), plus a note to run it in Docker. This answers the code-check host failure.
- rubric.md: M15-M19, Q11-Q14, new gap bullets under all four headings.
- quiz.md: questions 11-16.
- interview.md: questions 6-9.

Could not verify: `docker inspect` health field names, `docker ps` health display, the shell-form stop timing, and the default capability list. The lab says to record what you see for these.


## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 6 passed, 0 reported failures before fixes; not run: 2 blocks need Docker and got a py_compile syntax check only: lab.md step 24 hog.py and forks.py. Also not run: all Docker builds and runs (docker stop timing, health, limit flags, restart, run_worker.sh), and dockerlint.py B6 (no Part A Dockerfile in the workspace). Passed blocks: lab.md step 15 cache_sim.py (exact output match), lab.md step 20 slow.py (host SIGTERM check), solution.md dockerlint.py (B1 to B5 match), solution.md worker.py and healthcheck.py (run with heartbeat path redirected to scratch), debug.md tally.py as written (host FileNotFoundError, as debug.md line 106 describes) and a redirected copy (words: 9). Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.4/results.json. The section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/code-check.md.
- Links checked: https://docs.docker.com/engine/containers/start-containers-automatically/: partly matched. The four policies, the 10-second 'starts successfully' rule, the Swarm exclusion and the redis example match. Mismatch: the page also says the rule 'prevents a container which doesn't start at all from going into a restart loop', but the lesson, lab, quiz, rubric, interview and solution say it does not describe fast exits, and lesson section 7 attributes the quote to the Running containers guide. https://docs.docker.com/build/building/secrets/: matched. The build args/env vars quote, both --secret examples (src= and env=), the RUN --mount=type=secret example, the default /run/secrets/<id> path and the env= option on the mount are all there. https://docs.docker.com/engine/containers/run/: matched. Exit codes 125/126/127, the 14 default capabilities, CAP_ prefix and ALL support, '--privileged gives all capabilities', --cap-add=NET_ADMIN instead of --privileged, foreground by default, -d and docker attach. Extra check, https://docs.docker.com/engine/containers/resource_constraints/: matched. No constraints by default, 6m minimum, the --oom-kill-disable warning, --cpus=1.5 equivalence and --cpu-shares default 1024.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md — Section 7, 'More limits (added 2026-11, deepening)', second bullet (line 805); also section 10 'Check in the lab' (line 1033): The bullet says 'The Running containers guide says a restart policy "only takes effect after a container starts successfully"'. That quote is on the Start containers automatically page (https://docs.docker.com/engine/containers/start-containers-automatically/), not the Running containers guide. Both lines also say the page 'does not describe' what happens to a container that exits in under 10 seconds. I opened the page: right after the 10-second definition it says this rule 'prevents a container which doesn't start at all from going into a restart loop.' So the lesson says the page lacks a statement that the page does make. FIX: Name the source as the 'Start containers automatically' page. Quote its sentence 'prevents a container which doesn't start at all from going into a restart loop' and say this is the documented intent. Then say the page gives no restart count, back-off or timing for a fast exit, so lab step 22 is where the learner observes the real behaviour.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lab.md — Step 22, 'You should see' and 'Why' paragraphs: Both paragraphs say 'The guide does not describe what happens then' about r2, which exits at once. This has the same accuracy fault as the lesson: the Start containers automatically page says the 10-second rule 'prevents a container which doesn't start at all from going into a restart loop.' The paragraphs also call the source 'the guide', which in this topic means the Running containers guide. FIX: Refer to the 'Start containers automatically' page. Add the restart-loop sentence as the documented expectation for r2. Keep 'count how many times start appears and record it' as the observation, because the page gives no exact count or back-off.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/quiz.md — Answer 14: The answer says 'The page does not describe what happens to a container that exits that fast'. The page does: it says the rule prevents a container that doesn't start from going into a restart loop. Rubric Architecture gap bullet 6, interview Q7 (strong-answer bullet 2 and the weak-answer note) and solution.md Part 1c (the last-but-one Decisions bullet) repeat the same claim. FIX: In all four files, replace 'does not describe fast exits' with the page's restart-loop sentence. Add that the exact behaviour (count and back-off) is not given, so it should be checked in lab step 22.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md — Section 1f, fact 56: Fact 56 gives the 10-second rule but leaves out the page's next sentence ('prevents a container which doesn't start at all from going into a restart loop'). It also leaves out the manual-stop sentence ('the restart policy is ignored until the Docker daemon restarts or the container is manually restarted'). Leaving out the first sentence is what led to the 'page does not describe it' claims in the lesson, lab, quiz, rubric, interview and solution. FIX: Add both verbatim sentences to fact 56 with the page URL, so the downstream files can cite them.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lab.md — Step 0, item 5: The item says the fake DEMO_KEY is set 'in step 10'. The export is in Step 9, and Step 10 only reruns without --tmpfs. This was open in round 2 and is still there. FIX: Change 'step 10' to 'step 9'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/debug.md — Symptoms 2, 3 and 4: The symptoms point at the answers. Symptom 2 asks the learner to 'say which flag is missing'. Symptom 3 says 'The program worked before the flags were added'. Symptom 4 says dockerlint.py 'should flag this file too', which names rule L1, i.e. the fault. This was open in round 2 and the added symptom 4 makes it slightly worse. FIX: Change symptom 2 to 'say what you would change'. Drop the symptom 3 sentence. Drop or soften the dockerlint pointer in symptom 4, for example 'run your Part B checker if you wrote it, and explain its output'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md — Section 5 Resources table: The table has no row for several pages the lesson cites: the python image page, Get Docker, the Mac install page, the Running containers guide, docker stop, docker exec, docker logs, docker image history, the What is a container page, the Desktop VMM page, the Engine API schema pages, pid_namespaces(7) and the Podman README. Each needs a link, what it covers, time and Essential/Optional, as CLAUDE.md section 3 requires. FIX: Add one row for each, or group related pages into rows, with Covers, Prerequisites, Time and Level filled in.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/review.md — Header: The header still shows 'Review rounds: 2' and the round-2 open items. It does not reflect the deepening or this round-3 review. FIX: After this verdict, the workflow owner should update the status, round count, open items and links checked.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md. I added key facts 29-71 in sections 1b to 1g, reference code samples D-G, setup facts, 8 resource rows, team advice, and could-not-verify items, each marked "(added 2026-11, deepening)". Existing content is untouched.

Audit bullets (Missing subtopics, then Shallow sections):
- Image layers and build cache: VERIFIED. The docs never state "put rarely-changing steps first", so the requirements.txt-first reason is labelled a derivation.
- Multi-stage builds and minimal bases: PARTLY VERIFIED. Multi-stage syntax is verified. The best-practices page does not mention distroless, Docker Hardened Images or Python-specific multi-stage builds.
- Build-time secrets and layer leaks: VERIFIED.
- Lifecycle/debug commands, SIGTERM and PID 1: VERIFIED. I did not open docker ps, inspect or stats.
- Namespaces and cgroups, Desktop VM: PARTLY VERIFIED. The security page has namespaces and cgroups, the VMM page covers the Desktop VM, and no Desktop internals page was opened.
- Image scanning and SBOM: VERIFIED.
- ARG vs ENV, HEALTHCHECK, restart policies, resource flags: VERIFIED. HEALTHCHECK came from a condensed summary, not verbatim.
- Rootless, userns-remap, no-new-privileges: PARTLY VERIFIED. The rootless limitations section and the default capability list were not captured.
- Capabilities and -m one line each: VERIFIED.
- Section 6 author advice: NOT VERIFIED. It is team advice, not documentation.
- Podman comparison: PARTLY VERIFIED. Only the GitHub README was used, with no comparison page.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md and cheatsheet.md. Every audit bullet is now covered.

Added: sections 3.10-3.18 (layers/cache, ARG vs ENV and secret leaks, --secret, multi-stage, SIGTERM/PID 1/logs/exec, HEALTHCHECK/restart, resource flags, namespaces/cgroups/capabilities/rootless/userns-remap, Scout/SBOM). Also added internals diagrams, examples Parts 5-7, a production checklist, Podman, mistakes 16-26, prompts 4-6, sources. Fixed stale "not covered" text.

The CODE_CHECK.md file was not read (Grep was disabled). code-check.md showed no lesson defects. Its one failure was in debug.md, which I left alone.
- Practice Builder: Extended the practice set for 10.4 in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/. Nothing was run. All additions are marked "(added 2026-11, deepening)".

lesson.md already covered every audit bullet (3.10-3.18), so I left it and resources.md alone. Grep was disabled, so I read the audit section by hand.

- lab.md: steps 15-27 (cache simulator in Python with expected output, real cache, history, leaked build arg vs `--secret`, multi-stage, SIGTERM timing, exit codes, restart, HEALTHCHECK, memory/pids limits, capabilities, SBOM, cleanup).
- exercise.md: Part B (`dockerlint.py`, offline, expected output) and Part C (worker container).
- solution.md: matching answers plus the new debug fault.
- debug.md: fault 4 (`COPY . .` before `pip install`), plus a note to run it in Docker. This answers the code-check host failure.
- rubric.md: M15-M19, Q11-Q14, new gap bullets under all four headings.
- quiz.md: questions 11-16.
- interview.md: questions 6-9.

Could not verify: `docker inspect` health field names, `docker ps` health display, the shell-form stop timing, and the default capability list. The lab says to record what you see for these.



- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://docs.docker.com/engine/storage/bind-mounts/ matched: the default-writable quote, readonly/ro syntax and docker inspect Mode ro / RW false are all there. https://docs.docker.com/engine/network/drivers/none/ matched: only the loopback device is created, no IPv6 loopback, and the ip link show example lists only lo. https://docs.docker.com/reference/cli/docker/container/run/ matched on --rm with --restart, -p all-interfaces and 127.0.0.1 form, --mount recommended over -v, -v creating the host path, --read-only and --tmpfs examples, -e without =, default capability dropping and -m. Only --cap-drop was thin: the page lists it as 'Drop Linux capabilities' with no further explanation, and the lesson claims no more than that. I could not open the writing-a-dockerfile and best-practices pages because the fetch tool hit its usage limit, so those attributions were not checked this round.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lab.md — Step 0, item 5: Says the fake DEMO_KEY is set 'in step 10', but the export is in Step 9. Step 10 only reruns without --tmpfs. FIX: Change 'step 10' to 'step 9'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md and lab.md — lesson.md section 5 Part 1 versus lab.md Step 1: probe.py differs between the two. The lesson uses write_data() and write_scratch() helper functions. The lab uses lambda: write_file(...). Output is identical, but the 'same names' consistency check is not met exactly. FIX: Use one version in both files, or say in the lab that it is an equivalent form.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md — Section 6, 'Pin the base image to a digest': Uses 'supply-chain integrity' and 'Dependabot' without a plain-English gloss. Section 3.4 uses 'anonymous volumes' in the --rm quote before 'volume' is defined. FIX: Add a one-line gloss for each term, marked as author's wording, or move the volume definition before the --rm bullet.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/debug.md — Symptoms 2 and 3: Symptom 2 asks 'which flag is missing'. Symptom 3 says 'The program worked before the flags were added.' Both nudge towards the answers. FIX: Reword symptom 2 to 'say what you would change'. Drop the symptom 3 hint, or keep it as the only hint.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/review.md — Header: The status still says 'NOT REVIEWED', with round 1 and no links checked. It does not reflect this round-2 review. FIX: The workflow owner should update the status, round count and links checked after this verdict.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md — Section 5 table: The python image page (https://hub.docker.com/_/python) is used for Sample A and fact 16 but is not in the Resources table. The same goes for get-docker and the mac-install page, which are cited in Setup facts. FIX: Add rows for these pages, with covers, time and Essential or Optional.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/resources.md with all 8 sections and 28 key facts. No note in TOPICS.md names 10.4.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/lesson.md

Could not verify:
- The Docker docs Python guides returned 404, so the Dockerfile sample comes from the Docker Hub python image page.
- The current Docker Desktop version.
- Linux Engine install commands.
- The Engine release-notes page was cut off, so only the top entry (29.10.1) was read.
- Whether non-root `--user` works with bind-mount file ownership on macOS.

Missing from the brief (listed in the lesson, not filled from memory):
- Docs definitions of image, container, tag, digest, capability
- Container defaults (network, user, writable files)
- `-p` host/container order; meaning of `-t`
- Rationale for copy-requirements-first and `--no-cache-dir`
- Commands to list/stop/log containers

Unsure:
- `groupadd`/`useradd` on `python:3.13-slim`
- Empty `requirements.txt` with `pip install -r`
- Non-root writes to bind mount/tmpfs on macOS
- `urlopen(timeout=5)`, which is not in the brief

No TOPICS.md note names 10.4.

- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.4-docker-basics/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Limits:
- Nothing was run. Code is unverified.
- Lesson's unverified items are flagged in the files: pip with a comment-only requirements.txt, groupadd/useradd in the image, non-root writes to bind mounts and tmpfs, and which side of `-p` is the host port.
- The lab uses `docker inspect` on a `--rm -d` container that sleeps 60s, since the lesson has no stop or list commands.
- I did not read TOPICS.md Notes (resources.md says none name 10.4).
