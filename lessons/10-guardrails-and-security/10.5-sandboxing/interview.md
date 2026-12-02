# 10.5 Interview questions — sandboxing

Five questions an interviewer may ask for an agent security role. They map to JD lines R5 (implement guardrails: permission models, sandboxing, human approvals, audit logging, least privilege) and P4 (application security, secure coding, sandboxing for autonomous systems).

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab and exercise: "in my demo the secret read failed because ..." beats a general statement.

---

## Question 1 — You demonstrated an attack and then a sandbox that stops it. How do you know the sandbox was the reason?

**A strong answer contains**

- Run the attack first with no sandbox and show it works. An attack that never worked cannot show a block.
- Probe each boundary directly: only the loopback device exists, a write at the root fails, a write to a read-only mount fails.
- Check that the legitimate job still works inside the sandbox.
- Say which step failed and keep the exact error text.
- Check the place the data would land (the listener log), not only the agent's output.

**A common weak answer**

"I ran it in Docker and the attack didn't work." That could be a wrong path or a listener that was down. The candidate has not shown cause.

---

## Question 2 — Why do you need both file isolation and network isolation?

**A strong answer contains**

- Each covers the other's gap.
- File isolation only: the agent can send out any file it can still read (exfiltration).
- Network isolation only: the agent can change system resources to open a backdoor and gain network access.
- A concrete example from the demo: the secret was never mounted (file boundary), and in the control run with the secret mounted and a host address, the canary arrived with the network open and was blocked once `--network none` was added (network boundary).

**A common weak answer**

"Network isolation is enough because nothing can leave." It ignores that writable system files can be changed to create a way out, and that data can leave by any allowed route.

---

## Question 3 — How is a sandbox different from permission rules? Where does each fit?

**A strong answer contains**

- Permissions answer "may this tool call run at all". The sandbox answers "now that it runs, what can it reach".
- Sandboxing sits under permissions, not instead of them.
- Sandboxing lowers blast radius (impact), not risk. It does not stop the model being tricked.
- It pairs with secure tool code (10.2), least privilege (10.3) and human approval (10.6).
- A useful side effect: commands inside a boundary need fewer approval prompts (Anthropic reports 84% fewer in its internal use).

**A common weak answer**

"The sandbox makes the agent safe from prompt injection." This is wrong. The agent was still tricked in the demo, and any allowed route out can still leak readable data.

---

## Question 4 — A team enables Claude Code's built-in sandbox and thinks they are covered. What would you check?

**A strong answer contains**

- It is off by default, and on native Windows commands run unsandboxed. Confirm it is on, with `failIfUnavailable: true` and `allowUnsandboxedCommands: false` to fail closed.
- Default reads cover most of the machine, including `~/.ssh`, and environment variables are inherited. Add `denyRead` with a narrow `allowRead` and use `sandbox.credentials`.
- It covers Bash-style commands only. Read, Edit, Write, WebFetch, hooks, local MCP servers and `excludedCommands` run outside it. Wrap the whole process (`srt claude`, a container or a VM) if those matter.
- Check `allowedDomains` is narrow, there is no Docker socket in `allowUnixSockets`, and excluded commands are exact and few.
- Verify with the probes (`touch ~/sandbox-probe`, `curl --noproxy '*' https://example.com`).
- Maturity: Emerging, so settings may change.

**A common weak answer**

"Turn it on and it blocks everything dangerous." It misses the defaults, the tools outside the boundary, and verification.

---

## Question 5 — Your container has `--network none`, but the real agent must call a model API. What do you do, and what risk remains?

**A strong answer contains**

- Keep `--network none`. Run a proxy on the host, outside the agent's boundary, and mount its Unix socket into the container. The proxy holds the allowlist.
- The proxy can also inject credentials so the agent never holds the key.
- Risk: within the allowlist the agent can send data to any allowed domain, so keep the list narrow. The default proxy checks only the hostname, so broad domains and domain fronting are weak points.
- Containers share the host kernel. Stronger isolation (gVisor or a VM) costs more setup. Say you chose a trade-off, not "perfect".
- Mount only the needed folder, read-only, with no `.env` or key files.

**A common weak answer**

"Remove `--network none` so it can reach the API." That reopens the whole network, so the exfiltration step works again.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Your platform will run an agent for many customers, on content those customers upload. Plain Docker, gVisor or a microVM? Defend the choice.

**A strong answer contains**

- Start from the threat: containers share the host kernel, so a kernel vulnerability could allow escape. For multi-tenant or untrusted content the Claude guide says the extra isolation is often worth the overhead.
- Name the ladder with the guide's ratings: sandbox runtime (good, very low overhead), Docker (setup dependent, low), gVisor (excellent with correct setup, medium to high), VMs such as Firecracker (excellent with correct setup, high).
- gVisor: the Sentry handles system calls in userspace, the Gofer mediates files over 9P, and an attacker must break gVisor first. Cost: poor for syscall-heavy and file-I/O heavy work (guide: up to 10 to 200x on open/close patterns), reduced compatibility. Measure your workload before choosing.
- A VM is not automatically more secure than gVisor: it depends on the hypervisor and device emulation. Firecracker does no network filtering, so egress control stays on the host (vsock to a proxy).
- Keep the base hardening anyway (`--cap-drop ALL`, `--read-only`, non-root, limits) and add `--userns-remap` and `--ipc private` where possible.
- Be honest: the sources give no measured escape rates, and the exact tiers are judgement.

**A common weak answer**

"Docker is fine, it is isolated" or "use a VM, it is always safest". The first ignores the shared kernel. The second ignores the cost and that VM security depends on the hypervisor.

---

## Question 7 — Design an egress allowlist for an agent that may call one API host. What breaks it?

**A strong answer contains**

- `--network none`, plus a host proxy whose Unix socket is mounted into the container, with the allowlist, credential injection and logging in the proxy. A relay inside the container if the client needs a localhost port.
- Why not just `HTTPS_PROXY`: curl, pip, npm and git honour it, Node.js `fetch()` ignores it by default, so a client can bypass a proxy on an open network. With `--network none` there is nothing to bypass.
- Allowlist matching on a dot boundary, deny by default, and a negative test for `evilexample.com`-style names.
- Residual risks: the agent can send data to any allowed domain; a non-terminating proxy sees only the client-supplied host name over a `CONNECT` tunnel, so domain fronting can reach hosts off the list; a TLS-terminating proxy needs its CA in the agent's trust store.
- Mention Docker's `--internal` network and a Squid ACL (`acl ... dstdomain`, final `http_access deny all`) as building blocks, and that the lab recipe is untested design, not an official allowlist.
- If the sandbox is Claude Code's built-in one: setting `httpProxyPort` or `socksProxyPort` makes `allowedDomains` stop applying, so the filtering must live in your proxy.

**A common weak answer**

"Put the API domain in an allowlist and we are safe." It ignores bypass by clients that skip the proxy, fronting, and that the allowed host itself can receive data.

---

## Question 8 — How would you detect that a prompt-injected agent is probing its sandbox?

**A strong answer contains**

- A probing agent looks like a stream of denied operations: `EPERM`, `Read-only file system`, proxy denies. Count them and alert above a threshold in a window (for example more than N per minute). This is a design suggestion, not something the docs prescribe.
- Sources by platform: proxy logs (the guide says to log all requests); macOS violation log (`log stream --predicate 'process == "sandbox-exec"' --style syslog`); on Linux bubblewrap has no built-in violation reporting, so `strace -f srt <cmd> 2>&1 | grep EPERM` while testing; the runtime library's `getViolationsForCommand` and `srt --debug`; Falco for runtime syscall rules.
- Claude Code telemetry: OpenTelemetry `claude_code.tool_decision` events (with `decision`, `source`) and, with `OTEL_LOG_TOOL_DETAILS=1`, `dangerouslyDisableSandbox` in Bash tool parameters to spot unsandboxed retries. Say plainly that you did not find a dedicated sandbox-violation event in the part of the docs you read.
- Feed these into the audit log (10.7), and keep a control: the legitimate job must keep working or the alert is meaningless.
- Limit: a quiet exfiltration through an allowed domain produces no denies, so detection does not replace a narrow allowlist.

**A common weak answer**

"Check the logs." No named source, no threshold, and no awareness that Linux gives no violation report by default.

---

## Question 9 — A model writes Python and you must execute it. What are your options and what do you trust?

**A strong answer contains**

- Anthropic's code execution tool: server-side, nothing runs on your machine. Verified limits: Python 3.11, 5 GiB RAM and disk, 1 CPU, no internet, files only in the workspace, no run-time package installs, 30-day container retention, not ZDR-eligible. Error codes such as `execution_time_exceeded` and `too_many_requests`. Tool type `code_execution_20250825` or newer, with `name` set to `code_execution`.
- Self-hosted: gVisor under your own service, or Firecracker microVMs, with egress controlled on the host.
- Managed: E2B (described as a Linux VM created on demand), noting its isolation technology is not named on the page read.
- Pyodide (Python in WebAssembly): the usage page makes no security claim, so do not rely on it as a boundary for hostile code.
- The same two boundaries apply: no network or an allowlist, and a confined file area; plus CPU, memory and time limits.
- The code is untrusted by definition. The container-escape risk through a shared kernel is why plain Docker is not enough for other users' code.

**A common weak answer**

"Run it in a subprocess" or "WebAssembly is a sandbox so it is safe". Neither is a boundary the sources support.
