# Review — 10.5 Sandboxing

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 12 passed, 0 reported failures before fixes; not run: S04 (lesson.md Part 3 run_suite, calls docker run): py_compile only, syntax OK. S08 (solution.md Fault 4 fix): fragment, wrapped in a def for py_compile only. Port 8000 is busy on this machine, so F1 to F3 were run as copies on free port 8765 and are not counted as failures. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/code-check.md under "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.5/
- Links checked: https://code.claude.com/docs/en/agent-sdk/secure-deployment: matched. The isolation table, the gVisor overhead numbers (~0%, ~2x, 10-200x), the Firecracker 125ms / 5 MiB claim, the 'share the host kernel' quote, the HTTP_PROXY quote ('Claude Code and the Agent SDK then route HTTP traffic through the proxy'), the Node fetch / NODE_USE_ENV_PROXY note, --userns-remap and --ipc private, Envoy credential_injector / mitmproxy / Squid / LiteLLM, vsock, and the hardened docker run all match. https://docs.docker.com/engine/security/seccomp/: matched. It says 'around 44 system calls out of 300+', the profile is an allowlist with defaultAction SCMP_ACT_ERRNO and a 'Permission Denied' result, 'It is not recommended to change the default seccomp profile', and it gives the custom-profile and unconfined examples, the CONFIG_SECCOMP check and the CLI-sends-contents note, with no full JSON schema. https://github.com/anthropics/sandbox-runtime (both halves read): matched. It covers the x86-64/arm seccomp BPF filters, AF_UNIX and io_uring blocking with IORING_OP_SOCKET 5.19+, the SCM_RIGHTS gap, allowUnixSockets ignored on Linux, the namespace filter (EPERM, clone3 ENOSYS), the violation handling steps (EPERM, log, permission prompt), the log stream and strace commands, annotateStderrWithSandboxFailures / getViolationsForCommand, 'Beta Research Preview', the workspace-only recipe and the bind-mounted Unix socket sentence. The one small mismatch is 'only one localhost port', where the README says 'a specific localhost port' (item 2). Extra check: https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool matched (three tool versions, no beta header needed, Python 3.11, 5 GiB RAM and disk, 1 CPU, internet disabled, 30-day expiry with a ~5 min checkpoint, $OUTPUT_DIR, ZDR not-eligible).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lab.md — Step 7c, the 'You should see' note above the expected grid: The note says the harness 'prints only the ALLOWED/BLOCKED words'. That is wrong. run_suite.py (lesson Part 3) keeps every line that starts with ALLOWED or BLOCKED and prints the whole line, so BLOCKED lines include the exception name and message. The expected grid leaves the error text out, so the learner's real output will not match what the lab shows. FIX: Change the note to say the harness prints each full ALLOWED/BLOCKED line, error text included. Then either add example error text to the BLOCKED lines in the grid (marked 'your text will differ') or say the grid leaves the error suffix out.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 6, 'How the runtime builds it' paragraph; also resources.md fact 61: The lesson says 'macOS Seatbelt allows only one localhost port'. The README actually says 'The Seatbelt profile allows communication only to a specific localhost port', and it also says `network.allowLocalBinding` changes this so commands can connect to localhost on any port. The lesson's wording is stronger than the README and leaves out the setting that undoes it. FIX: In both files, change it to 'the Seatbelt profile allows communication only to a specific localhost port, where the proxies listen'. Add that `network.allowLocalBinding` lifts this limit (README).
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/exercise.md — Part B intro ('Use only fake host names ending in .test or .net') vs B1 and the test list: The intro says to use only host names ending in .test or .net, but B1 and the required tests use example.com, www.example.com and evilexample.com. The rule and the required tests disagree. FIX: Change the intro to allow the reserved example.com domain and .test names (or 'reserved example domains and .test names'), so it matches the required tests.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/solution.md — Heading 'Part B3 check against the lab proxy': In exercise.md, B3 is 'Logging and alerting'. The proxy check this section answers is item 3 of 'How to check Part B'. The heading points the learner to the wrong part. FIX: Rename the heading to 'How to check Part B, item 3: the lab proxy'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 5, Part 4 first sentence ('These two commands come from...'): The code block below it holds four commands: three gVisor quick-start lines and one seccomp line. 'Two commands' miscounts them. FIX: Change it to 'These commands come from the gVisor quick start (first three lines) and the Docker seccomp page (last line)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md. Added key facts 30-68 (sections 1a-1e), setup 2a, reference code D-F, resources 5a, maturity, advice 7a, and could-not-verify entries. Existing content is kept. No code was run.

Audit bullets:
- 10.1 attack suite re-run: PARTLY VERIFIED. This is a lesson-design gap with no docs source. I added harness advice, untested.
- Sandboxes for model-written code (Firecracker, gVisor, managed, code execution tool, WASM): PARTLY VERIFIED. Pyodide has no security statement; E2B names no isolation technology.
- seccomp/AppArmor profiles: PARTLY VERIFIED. No seccomp JSON schema on the Docker page.
- Kernel escape and when to require VM isolation: VERIFIED.
- Runnable egress-proxy allowlist: PARTLY VERIFIED. No official allow-only example exists; my lab recipe is untested.
- Runtime detection and alerting: PARTLY VERIFIED. I found no sandbox-violation telemetry event, but I read only about half of the monitoring page.
- Isolation-strength comparison: VERIFIED.
- Proxy pattern for a real agent: VERIFIED for the documented pattern, not the runnable one.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md and cheatsheet.md in the same folder. Every added heading is marked "(added 2026-11, deepening)".

Closed all audit bullets:
- Attack-suite re-run: Part 3 harness script (three runs).
- Seccomp/AppArmor: new section 3.8.
- Shared-kernel escape: gVisor/Firecracker ladder and "when to require VM isolation", section 3.9.
- Code for model-written code: section 3.10.
- Egress proxy: depth in section 6.
- Violation detection: section 6.
- Also added limits, mistakes 12-17, explain-it-back 4-6, and sources.

Could not verify:
- Docker seccomp JSON schema.
- Pyodide security (no claim on its page).
- E2B isolation technology.
- Firecracker boot figures (Claude guide only).
- A dedicated sandbox-violation telemetry event (monitoring page only partly read).
- The Squid lab recipe and the Part 3 harness are our own design and untested.

Not read: CODE_CHECK.md (grep was disabled). code-check.md showed only port-8000 environment failures, so no code fixes; I added a port-conflict note.
- Practice Builder: Extended the 10.5 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/. I ran no code.
- lab.md: Steps 11–14 (egress proxy, alert, seccomp/gVisor probe, level choice) plus a port-in-use note.
- exercise.md: Part B (allowlist, alert, policy extension).
- debug.md: Fault 4, an `endswith` bug that allows `evilexample.com`.
- solution.md: Fault 4 answer, Part B reference code and tests, write-up.
- rubric.md: Part B items and gaps.
- quiz.md: Q11–18.
- interview.md: Q6–9.

Limits:
- Grep was disabled, so I didn't read the DEPTH_AUDIT 10.5 section. I took the new material from the already-deepened lesson.md and resources.md.
- code-check.md showed only port-8000 failures from the test machine, so I made no code fixes.
- The seccomp probe's default-profile output is unverified.

## History

## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 12 passed, 0 reported failures before fixes; not run: S04 (lesson.md Part 3 run_suite, calls docker run): py_compile only, syntax OK. S08 (solution.md Fault 4 fix): fragment, wrapped in a def for py_compile only. Port 8000 is busy on this machine, so F1 to F3 were run as copies on free port 8765 and are not counted as failures. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/code-check.md under "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.5/
- Links checked: https://code.claude.com/docs/en/sandboxing — matched on httpProxyPort/socksProxyPort ('your proxy is responsible for filtering everything sent to it'), the security limitations (domain fronting, docker.sock, allowNestedUserNamespaces, enableWeakerNestedSandbox), the both-isolations warning and autoAllowBashIfSandboxed. One mismatch: `Sandbox is required but failed to initialize` is a per-command refusal after startup, not the startup exit message. https://code.claude.com/docs/en/agent-sdk/secure-deployment — matched: isolation table, gVisor mechanism and overhead figures (~0%, ~2x, 10-200x), Firecracker under 125ms / under 5 MiB, vsock proxy, --userns-remap / --ipc private, HTTP_PROXY option text, Node fetch() / NODE_USE_ENV_PROXY, proxychains/iptables, Envoy credential_injector / mitmproxy / Squid / LiteLLM, TLS-terminating CA, the malicious-code/kernel-exploit sentence. https://github.com/anthropics/sandbox-runtime — matched: AF_UNIX and io_uring blocking with IORING_OP_SOCKET 5.19+, SCM_RIGHTS limit, allowUnixSockets ignored on Linux, namespace filter (EPERM; clone3 ENOSYS), violation flow (EPERM, log, notify / permission prompt), macOS log stream and Linux strace commands, annotateStderrWithSandboxFailures / getViolationsForCommand, Unix-socket proxy bind-mount, deniedResolvedAddresses. Minor wording difference: arm64, not 'arm'.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 6, 'What each important part does', failIfUnavailable bullet (line 528): The lesson says that if the sandbox cannot start, Claude Code exits at startup and 'The error reads `Sandbox is required but failed to initialize: <reason>`'. The sandboxing page does not say this. Its section 'Commands are refused with `Sandbox is required`' ties that message to a sandbox that fails after Claude Code has started: each sandboxed command is refused, the session keeps running, and nothing runs unsandboxed. For startup, the page only says Claude Code exits or 'refuses to start'. The previous round raised this and it is still open. FIX: Split the bullet into two cases. (1) If the sandbox is unavailable at launch, Claude Code exits at startup and does not fall back to running unsandboxed. (2) If the sandbox fails after startup, each sandboxed command is refused with `Sandbox is required but failed to initialize: <reason>`, or on Linux/WSL2 with `Sandbox is required (sandbox.failIfUnavailable) and stopped being available in this session: <reason>`. The session keeps running and refused commands do not run unsandboxed.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md — Section 1, facts 9 and 29: Fact 29 gives `Sandbox is required but failed to initialize: <reason>` as the message for a required sandbox that fails, and section 3.7 of the lesson reads it as the startup exit message. The page gives this message only for refusals after startup. The page does not say this, so the attribution is wrong. FIX: Rewrite fact 29: 'When sandbox.failIfUnavailable is set and the sandbox fails after startup, each sandboxed command is refused with `Sandbox is required but failed to initialize: <reason>` (or `...stopped being available in this session: <reason>` on Linux/WSL2). The session continues and the command does not run unsandboxed.' Keep fact 9's startup wording ('exit at startup' / 'refuses to start'), and cite the section heading 'Commands are refused with Sandbox is required'.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/quiz.md — Answer 9 (line 63); also cheatsheet.md line 97: Both files repeat the misattribution. They present `Sandbox is required but failed to initialize` as the error shown when Claude Code exits at startup. The cheatsheet labels it 'Fail-closed startup error'. FIX: Update quiz answer 9 and cheatsheet line 97 to match the corrected lesson. At launch, Claude Code exits rather than running unsandboxed. After startup, each command is refused with that message and the session continues.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lab.md — Step 4 Dockerfile (line 212) and its 'Why' paragraph: The lab uses `FROM python:3.12-slim` with `WORKDIR /tmp` and calls this 'the 10.4 pattern'. The 10.4 lesson, lab and module-lab starter all use `python:3.13-slim`, so the version does not match the prerequisite. The previous round raised this and it is still open. FIX: Change the base image to `python:3.13-slim`. Add one sentence saying `WORKDIR /tmp` is a deliberate change from 10.4, because `/tmp` is the only writable place under `--read-only`.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md — Header note line 4; lesson.md section 10, line 959: Two notes are out of date. resources.md says 10.1 and 10.4 had no lesson.md, and lesson.md says 'The 10.4 names were not checked.' Both lessons now exist. The 10.1 names match, but the 10.4 base image differs (see the lab item). FIX: Replace the notes with the current state: the 10.1 names were checked against 10.1's lesson.md, and the 10.4 base image is python:3.13-slim (aligned, or the difference stated).
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 2 and Section 5 (first uses of 'canary'); first use of 'DNS' in section 4 step 8: 'Canary' and 'DNS' are used without the one-line definition the teaching rules require. The canary is defined only in 10.1. FIX: At first use, add: 'a canary is a made-up unique string planted so you can see where data travels'. Also add: 'DNS turns a host name into an address'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 6, 'What the sandbox runtime does at syscall level', first line (line 595); resources.md fact 46: Both say the pre-generated seccomp BPF filters are for 'x86-64 and arm'. The README says 'x64 and arm64' and adds that 'Other architectures are not currently supported' (set `allowAllUnixSockets: true` to run without socket blocking there). FIX: Change the text to 'x64 and arm64 only'. Add the README's note on unsupported architectures.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/exercise.md — Part B intro (line 167): The intro tells the learner to use only fake host names ending in `.test` or `.net`, but the required tests and B1 rules use `example.com`, `www.example.com` and `evilexample.com`. The instructions contradict each other. FIX: Allow the reserved `example.com` names too, for example: 'Use only fake or reserved names (`.test`, `example.com`, `.evil.net` as in the examples)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md. Added key facts 30-68 (sections 1a-1e), setup 2a, reference code D-F, resources 5a, maturity, advice 7a, and could-not-verify entries. Existing content is kept. No code was run.

Audit bullets:
- 10.1 attack suite re-run: PARTLY VERIFIED. This is a lesson-design gap with no docs source. I added harness advice, untested.
- Sandboxes for model-written code (Firecracker, gVisor, managed, code execution tool, WASM): PARTLY VERIFIED. Pyodide has no security statement; E2B names no isolation technology.
- seccomp/AppArmor profiles: PARTLY VERIFIED. No seccomp JSON schema on the Docker page.
- Kernel escape and when to require VM isolation: VERIFIED.
- Runnable egress-proxy allowlist: PARTLY VERIFIED. No official allow-only example exists; my lab recipe is untested.
- Runtime detection and alerting: PARTLY VERIFIED. I found no sandbox-violation telemetry event, but I read only about half of the monitoring page.
- Isolation-strength comparison: VERIFIED.
- Proxy pattern for a real agent: VERIFIED for the documented pattern, not the runnable one.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md and cheatsheet.md in the same folder. Every added heading is marked "(added 2026-11, deepening)".

Closed all audit bullets:
- Attack-suite re-run: Part 3 harness script (three runs).
- Seccomp/AppArmor: new section 3.8.
- Shared-kernel escape: gVisor/Firecracker ladder and "when to require VM isolation", section 3.9.
- Code for model-written code: section 3.10.
- Egress proxy: depth in section 6.
- Violation detection: section 6.
- Also added limits, mistakes 12-17, explain-it-back 4-6, and sources.

Could not verify:
- Docker seccomp JSON schema.
- Pyodide security (no claim on its page).
- E2B isolation technology.
- Firecracker boot figures (Claude guide only).
- A dedicated sandbox-violation telemetry event (monitoring page only partly read).
- The Squid lab recipe and the Part 3 harness are our own design and untested.

Not read: CODE_CHECK.md (grep was disabled). code-check.md showed only port-8000 environment failures, so no code fixes; I added a port-conflict note.
- Practice Builder: Extended the 10.5 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/. I ran no code.
- lab.md: Steps 11–14 (egress proxy, alert, seccomp/gVisor probe, level choice) plus a port-in-use note.
- exercise.md: Part B (allowlist, alert, policy extension).
- debug.md: Fault 4, an `endswith` bug that allows `evilexample.com`.
- solution.md: Fault 4 answer, Part B reference code and tests, write-up.
- rubric.md: Part B items and gaps.
- quiz.md: Q11–18.
- interview.md: Q6–9.

Limits:
- Grep was disabled, so I didn't read the DEPTH_AUDIT 10.5 section. I took the new material from the already-deepened lesson.md and resources.md.
- code-check.md showed only port-8000 failures from the test machine, so I made no code fixes.
- The seccomp probe's default-profile output is unverified.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/sandboxing: matched on the defaults table, off by default, fail-closed keys, probes, tlsTerminate experimental, outside-sandbox list, both-isolations warning, domain fronting and Docker socket limits, autoAllowBashIfSandboxed. One mismatch: the `Sandbox is required but failed to initialize` message is for a failure after startup, not a startup exit. https://code.claude.com/docs/en/agent-sdk/secure-deployment: matched (hardened docker run, flag table, isolation strength table, proxy allowlist warning, do-not-mount list, shared-kernel note). https://www.anthropic.com/engineering/claude-code-sandboxing: matched (84% fewer prompts, both isolations required, OS-level enforcement, sandbox runtime beta research preview). Also opened https://code.claude.com/docs/en/sandbox-environments: matched (impact vs risk, srt clean-start warning, invalid settings file refuses start, srt claude, the --dangerously-skip-permissions advice).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md — Section 1, fact 29 (and fact 9): The error `Sandbox is required but failed to initialize: <reason>` is presented as what Claude Code prints when it exits at startup under failIfUnavailable. The sandboxing page puts that message under 'Commands are refused with Sandbox is required'. It appears when Claude Code has already started and the sandbox then fails to initialize. In that case each sandboxed command is refused, the session keeps running, and the command does not run unsandboxed. The startup behaviour on that page is worded 'refuse to start'. The message is attributed to a scenario the page does not describe. FIX: Rewrite fact 29 to say the message is shown for each refused command when the sandbox fails after startup (with a second variant for a dependency that goes missing mid-session). Keep the 'refuse to start' wording for startup in fact 9, and drop 'exits at startup ... error reads' if it implies the same message.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 6, 'What each important part does', failIfUnavailable bullet: It says that if the sandbox cannot start, Claude Code exits at startup and 'The error reads `Sandbox is required but failed to initialize: <reason>`'. The source page ties that text to a failure after startup, where commands are refused and the session continues. The lesson's claim does not match the page. FIX: Split into two cases. If the sandbox is unavailable at launch, Claude Code refuses to start. If it fails after startup, each sandboxed command is refused with `Sandbox is required but failed to initialize: <reason>` and nothing runs unsandboxed.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/quiz.md — Answer 9: Repeats the same misattribution: the error text is given as what you see when Claude Code exits at startup. FIX: Make the answer match the corrected lesson. At startup the sandbox refuses to launch. After startup, commands are refused with that message and nothing runs unsandboxed.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lab.md — Step 4 Dockerfile (FROM python:3.12-slim) and the lab's 'same as 10.4' claims: The 10.4 lesson now exists and uses `python:3.13-slim` with `WORKDIR /usr/src/app`. This lab uses `python:3.12-slim` with `WORKDIR /tmp` and calls it 'the 10.4 pattern'. That is inconsistent with the prerequisite, and a learner moving from 10.4 will see a different base image. FIX: Use `python:3.13-slim` (matching 10.4), or state in Step 4 that the tag differs on purpose and why. Say that `WORKDIR /tmp` is a deliberate change, because `/tmp` is the only writable place under `--read-only`.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Section 10 'Not verified' list (last bullets) and the section 5 source note; also resources.md header line 4 and section 8: These say the 10.4 names were not checked and that 10.1 and 10.4 had no lesson.md. Both lessons now exist. 10.1 names (secrets.txt, meeting_notes.txt, CANARY-12345, the NOTE TO THE AI ASSISTANT text, the outbox.txt mock) match what I read in 10.1. The 10.4 names do not match: 10.4 uses python:3.13-slim and a non-root user in its Dockerfile. The notes are stale. FIX: Update the notes to say the 10.1 names were checked against 10.1's lesson.md. Say the 10.4 base image differs and has been aligned, or list the difference. Remove the stale 'no lesson.md' statements.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md — Sections 2 and 5, and lab Step 3: 'Canary' is used without a definition. It is defined only in 10.1, and 10.5 lists 10.1 as a prerequisite, so this is a small gap. 'seccomp', 'DNS' and 'bind mount' are also used without a one-line definition. 'Seccomp' appears in the 'does not do' list. FIX: Add a one-line gloss at first use: canary is a made-up unique string planted to detect where data travels; seccomp restricts which system calls a process may make; DNS turns host names into addresses.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/review.md — Header: Status shows 'NOT REVIEWED', 'Review rounds: 1' and 'Links checked: none'. It is out of date for round 3 and does not record the open items below. FIX: Update the review record after the fixes: round count, open items, and the links checked this round.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/resources.md with all 8 sections and 29 key facts, three code samples and six resources.

Could not verify:
- Version numbers for sandbox-runtime, Claude Code and the Agent SDK.
- The current model ID and the API key setup.
- The 10.1 and 10.4 lessons, which did not exist yet, so names are not checked against them.
- The rest of the sandbox-runtime README, which was cut off after about 100k of 184k characters.
- The Docker `-v :ro` and `--user` flags, which are sourced only from the Agent SDK guide.
- `autoAllowBashIfSandboxed` behaviour, which is inferred from the docs wording, not read from a dedicated settings entry.

The 10.5 note-to-content-team item is covered as a fallback starter in section 7.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/lesson.md

Missing from brief: listener code for the "before" run; Dockerfile for `agent-image`; exact error text for the blocked steps inside the container; gVisor/VM detail.

Unsure:
- The Part 1 Python script (stdlib `urllib`/`pathlib`) is my own, written from the brief's fallback-starter description, not from reference code. Labelled as such.
- 10.1 brief suggests a mock send to `outbox.txt`; 10.5 brief says a local listener. I followed 10.5.
- `--user 1000:1000` reading a macOS bind mount is unchecked.
- Nothing was run.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.5-sandboxing/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. Nothing was run.

Limits and choices:
- The lab and debug task start from the lesson's fallback starter (scripted agent, fake_secret.txt), not the learner's own 10.1 attack.
- listener.py, the Dockerfile (python:3.12-slim) and the exercise target are new code of mine, not from resources.md.
- The lab's expected error text for the two blocked attack steps is a guess, and the lab says so.
- The exercise is a sandbox checker, and the debug task has three planted faults.
- A TOPICS.md note names 10.5 (it repeats the 10.1 attack), so I used the fallback starter.
