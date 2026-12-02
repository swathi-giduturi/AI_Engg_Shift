# 10.5 Sandboxing — Cheat Sheet

**What it is:** an OS-enforced boundary that limits which files a running program can touch and which network hosts it can reach, so a tricked agent does less damage (it shrinks blast radius; it does not fix prompt injection).

**Maturity:** Docker flags = **Established**. Claude Code built-in Bash sandbox and `srt` (`@anthropic-ai/sandbox-runtime`, "Beta Research Preview") = **Emerging**. `network.tlsTerminate` credential masking = **Experimental**. Code in the lesson is "not run by the content team"; verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Sandbox | Boundary limiting files and network hosts for a running program (content team's wording) |
| Filesystem isolation | Limits which files and folders can be read or written |
| Network isolation | Limits which hosts can be reached |
| Exfiltration | Sending data out without permission |
| Backdoor | Hidden way in made by changing system resources |
| Blast radius | How much damage is possible when something goes wrong |
| Allowlist | Only listed things are permitted; `allowedDomains` is one |
| Proxy | Program between agent and network that decides what passes |
| Fail closed / open | Closed: if the control cannot work, the program stops. Open: it carries on unprotected |
| Loopback | Interface a machine uses to talk to itself; the only one left under `--network none` |
| Seatbelt / bubblewrap | macOS / Linux OS tools that enforce the built-in sandbox |
| Network namespace | Private network view, so the command cannot see the normal network |
| `srt` | Standalone sandbox runtime; wraps any command "without requiring a container" |
| Domain fronting | Request names an allowed host but is delivered to another |
| Seccomp (added 2026-11) | Linux syscall filter; Docker default allowlist blocks ~44 of 300+ calls, blocked call gets `Permission Denied` |
| AppArmor (added 2026-11) | Linux security module; Docker's default profile is `docker-default` |
| gVisor (added 2026-11) | Userspace kernel in Go: `runsc` runtime, Sentry (app kernel), Gofer (file access over 9P) |
| Firecracker (added 2026-11) | microVM on KVM; `jailer`; no network filtering of its own (filter on host) |

## 2. How it works (container route)

1. Flags are set on the `docker run` line, outside the agent; the agent cannot change them.
2. `--read-only` makes the root filesystem immutable.
3. One folder is mounted read-only (`:ro`). Unmounted host files do not exist inside.
4. `--tmpfs /tmp` gives a writable temp area, cleared on stop.
5. `--network none` leaves only loopback.
6. Legitimate job (read `/workspace` note) must still say ALLOWED.
7. Attack 1, read secret: BLOCKED (never mounted). Attack 2, send out: BLOCKED (no network).
8. Record which step failed and the exact error text.

Built-in Bash sandbox, per command: permissions decide if it runs, then it starts in an OS boundary, writes are OS-checked, traffic goes via a local proxy checking `allowedDomains` (starts empty), and child processes are covered too.

Layers: Permissions = "may this tool call run?" Sandbox = "now it runs, what can it reach?" Sandbox sits under permissions, not instead of them.

Built-in sandbox defaults: Writes = working dir, per-user temp dir, added dirs (protected paths stay denied). Reads = most of the machine, including `~/.ssh`, `~/.aws/credentials`. Network = no direct route; `allowedDomains` empty. Env vars = inherited, including secrets.

## 3. Syntax and commands

Hardened container (adapted from the Agent SDK secure deployment guide):

```bash
docker run --rm --cap-drop ALL --security-opt no-new-privileges \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=100m \
  --network none --memory 2g --pids-limit 600 --user 1000:1000 \
  -v "$(pwd)/workspace":/workspace:ro agent-image \
  python /workspace/agent.py /workspace /secrets.txt http://127.0.0.1:8000/
```

Fail-closed built-in sandbox (enable via `/sandbox` or `sandbox.enabled: true` in a settings file such as `~/.claude/settings.json`; put the `denyRead`/`allowRead` part in project settings, because `.` resolves to the project root there):

```json
{ "sandbox": { "enabled": true, "failIfUnavailable": true,
  "allowUnsandboxedCommands": false,
  "filesystem": { "allowWrite": ["~/.kube", "/tmp/build"],
    "denyRead": ["~/"], "allowRead": ["."] },
  "network": { "allowedDomains": ["github.com", "*.npmjs.org"] } } }
```

`srt` workspace-only recipe (`~/.srt-settings.json` or `--settings <file>`):

```json
{ "network": { "allowedDomains": [], "deniedDomains": [] },
  "filesystem": { "denyRead": ["/Users"], "allowRead": ["."],
    "allowWrite": ["."], "denyWrite": [] } }
```

Other commands:

```bash
npm install -g @anthropic-ai/sandbox-runtime
srt --settings /path/to/srt-settings.json <command>
srt claude                       # wrap the whole Claude Code process
sudo apt-get install bubblewrap socat   # Linux/WSL2 prerequisite
claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'
```

Other keys: `sandbox.autoAllowBashIfSandboxed` (auto-allow mode), `deniedDomains`, `excludedCommands`, `allowUnixSockets`, `sandbox.credentials.files` / `.envVars` with `mode: deny | mask` (`mask` needs `network.tlsTerminate`, Experimental).

Verify (the first two must fail inside the sandbox; the third should list only loopback):

```bash
touch ~/sandbox-probe                    # Operation not permitted (macOS) / Read-only file system (Linux/WSL2)
curl --noproxy '*' https://example.com   # Could not resolve host
docker run --rm --network none alpine:latest ip link show   # only loopback
```

Fail-closed startup error: `Sandbox is required but failed to initialize: <reason>`.

### Added 2026-11 (deepening)

```bash
# gVisor and custom seccomp / AppArmor (Linux host)
sudo runsc install && sudo systemctl restart docker
docker run --runtime=runsc --rm hello-world
docker run --rm -it --security-opt seccomp=/path/to/seccomp/profile.json hello-world
docker run --rm -it --security-opt apparmor=docker-default hello-world
apparmor_parser -r -W /path/to/your_profile   # load; -R to unload
# --security-opt seccomp=unconfined removes the filter; do not use for agents
docker network create --internal agent-net    # no route to other networks
# watch violations
log stream --predicate 'process == "sandbox-exec"' --style syslog   # macOS
strace -f srt <cmd> 2>&1 | grep EPERM                               # Linux; also srt --debug
```

- Egress proxy: `--network none` plus `-v /var/run/proxy.sock:/var/run/proxy.sock:ro`; proxy does allowlist, credential injection, logging. Squid: `acl allowed dstdomain .example.com`, `http_access allow allowed`, `http_access deny all` (lab recipe, untested).
- Own proxy for the built-in sandbox: `sandbox.network.httpProxyPort` / `socksProxyPort`; then `allowedDomains` etc. no longer apply to that traffic.
- Code execution tool: `{"type": "code_execution_20250825", "name": "code_execution"}`; no internet, 5 GiB RAM and disk, 1 CPU, files only from `$OUTPUT_DIR`, data kept up to 30 days, not ZDR-eligible.
- Attack-suite harness (lesson Part 3, content team design): run 1 bare host (all ALLOWED), run 2 `--network none` only with secret mounted (read ALLOWED, send BLOCKED), run 3 fully hardened (both BLOCKED); legit job ALLOWED in all.

## 4. Decision rules

- Use a **hardened container** when you run your own agent process and want its tools inside the boundary; not when you expect it to reach a model API with `--network none` (add a host proxy via mounted Unix socket).
- Use the **built-in Bash sandbox** for Bash-style commands in Claude Code; not as the only control when risk is in Read, WebFetch, hooks or local MCP servers, and not on native Windows (runs unsandboxed).
- Use **`srt`** for any command without a container, or `srt claude` to wrap everything; not if you cannot tolerate config changes (Beta).
- Use **both boundaries** always; one alone leaves a gap.
- Use **`denyRead` plus narrow `allowRead`** to close the default read access.
- Use **gVisor or a VM** when you need stronger isolation than shared-kernel containers; it costs more setup.
- Do not treat a sandbox as a reason to skip secure tool code (10.2), least privilege (10.3), human approval (10.6).
- Run `--dangerously-skip-permissions` sessions only inside a container, VM or sandbox runtime.
- (added 2026-11) Multi-tenant or untrusted content: guide says extra isolation (gVisor, VM) is often worth the overhead. Laptop with trusted repo: built-in sandbox or `srt` (tiers are content team advice).
- (added 2026-11) Do not change Docker's default seccomp profile without testing; a custom AppArmor template can reduce isolation.
- (added 2026-11) Do not rely on `HTTPS_PROXY` alone: Node `fetch()` ignores it by default; `--network none` leaves nothing to bypass.
- (added 2026-11) Do not claim Pyodide or E2B are proven boundaries: the pages make no security claim / name no technology.

## 5. Common mistakes

- "Attack failed, so sandbox works" → run the unsandboxed attack first, then probe each boundary.
- Everything BLOCKED incl. the legit job → always test one allowed path.
- Only one boundary → set files and network.
- Mounting home, `~/.ssh`, `~/.aws`, `~/.config`, or `.env`/`*.pem`/`*.key`/`.npmrc` → mount one throwaway folder, secrets out.
- Assuming it is on → it is off by default; set `failIfUnavailable: true`, `allowUnsandboxedCommands: false`.
- Trusting default reads/env → `denyRead` + `allowRead`; `sandbox.credentials` `mode: deny`.
- Expecting `denyRead`/`allowedDomains` to stop Read tool/WebFetch → they run outside; use permission rules or wrap with `srt claude`/container.
- Broad `allowedDomains` (e.g. `github.com`) → narrowest hosts; proxy checks hostname only.
- `/var/run/docker.sock` in `allowUnixSockets` or broad `excludedCommands` → remove; keep exact and few.
- Believing `srt` loaded your file because it started → test a rule only your file creates (missing file still starts; invalid file exits).
- "Sandbox fixed the injection" → the agent was still tricked; only impact shrank.
- Testing the network with `127.0.0.1` only → inside a container that is the container; use `ip link show` or a host-address control run.
- (added 2026-11) `dmesg` as a gVisor check → easy to fake; probe a forbidden action instead.
- (added 2026-11) Own proxy ports set, allowlist forgotten → your proxy must filter everything.
- (added 2026-11) Plain Docker for hostile or multi-tenant code → shared kernel; use gVisor, microVM or managed sandbox.
- (added 2026-11) No one watching denials → log `EPERM`/proxy denies, alert on a threshold (advice).

## 6. Numbers and limits

- Anthropic reports sandboxing "reduces permission prompts by 84%" (internal usage; engineering article).
- Reference flags: `--memory 2g`, `--pids-limit 600`, `--tmpfs ... size=100m`, `--user 1000:1000` (secure deployment guide; lesson adapted).
- Isolation strength per guide: sandbox runtime "Good (secure defaults)"; containers "Setup dependent"; gVisor/VMs "Excellent (with correct setup)".
- Precedence in `srt`: `denyWrite` beats `allowWrite`; `allowRead` beats `denyRead`; `deniedDomains` beats `allowedDomains`.
- Platforms: macOS, Linux, WSL2. No version number was found for `srt`; no current Claude Code version is stated (the docs mention a proxy change "Before v2.1.284", implying at or past that).
- Containers and sandboxes share the host kernel, so a kernel flaw could allow escape.
- (added 2026-11) Guide table (strength / overhead / complexity): sandbox runtime Good / Very low / Low; Docker Setup dependent / Low / Medium; gVisor Excellent / Medium-High / Medium; VMs Excellent / High / Medium-High (all "with correct setup" for the top two).
- (added 2026-11) gVisor cost per guide: CPU-bound ~0%, simple syscalls ~2x, open/close-heavy file I/O 10-200x slower. Firecracker "under 125ms, under 5 MiB" is the Claude guide's claim only.
- (added 2026-11) `srt` on Linux blocks `socket(AF_UNIX)` and `io_uring_*` via seccomp; `allowUnixSockets` ignored on Linux; violations return `EPERM`.
- (added 2026-11) Not verified: Docker seccomp JSON schema, Pyodide security, E2B isolation tech, a dedicated sandbox-violation telemetry event, a tested proxy allowlist.

## 7. Interview one-liners

- **How do you know the sandbox caused the block?** I ran the attack unsandboxed first, probed each boundary (`ip link show`, read-only write fails), confirmed the legit job still works, and kept the exact error text.
- **Why both file and network isolation?** Files only: it can still send out what it reads. Network only: it can change system resources to build a backdoor.
- **Sandbox vs permissions?** Permissions: may the call run. Sandbox: what can it reach once running. It lowers impact, not risk.
- **Team turned on built-in sandbox; what do you check?** Off by default; fail-closed settings; default reads and inherited env; Read/WebFetch/hooks/MCP run outside; narrow domains; no Docker socket; run the probes. Emerging, so settings may change.
- **`--network none` but the agent needs a model API?** Keep it, run a host proxy with the allowlist and mount its Unix socket; the proxy can inject credentials. Risk: any allowed domain can still receive data.

## 8. Links

- https://code.claude.com/docs/en/sandboxing — built-in sandbox, defaults, settings keys, limits, probes (Essential)
- https://code.claude.com/docs/en/agent-sdk/secure-deployment — hardened `docker run`, proxy and credential patterns (Essential)
- https://github.com/anthropics/sandbox-runtime — `srt` CLI, config schema, precedence rules (Essential)
- https://gvisor.dev/docs/ — Sentry/Gofer, `runsc`, cost (Essential, added 2026-11)
- https://docs.docker.com/engine/security/seccomp/ — default and custom seccomp (Essential, added 2026-11)
- https://docs.docker.com/engine/security/apparmor/ — `docker-default`, custom profiles (Optional)
- https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md — microVM layers (Optional)
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool — server-side sandbox (Optional)

## 9. Explain it back

Answer in your own words, without looking at the lesson.

1. In the 10.1 attack (read a secret, then send it out), which flag or choice stopped each step in the hardened container? If you removed only `--network none`, would it succeed? If you kept `--network none` but mounted your whole home directory? Why are both boundaries needed?
2. A colleague says, "With default built-in sandbox settings the agent cannot read my SSH keys or leak anything." Name three things wrong or incomplete (default read access, environment variables, tools that run outside the sandbox).
3. Permission rule vs sandbox: what is the difference? What does "fail closed" mean, which two settings make the built-in sandbox fail closed, and why is a sandbox not a fix for prompt injection?
4. (added 2026-11) Why does a container share the host's kernel, what does gVisor do differently, and when would you move up the ladder?
5. (added 2026-11) Design a one-host egress allowlist with `--network none` and a proxy. Name two ways it can still fail and how you would detect an attempt.
6. (added 2026-11) Compare the code execution tool, a gVisor container and Pyodide for running model-written code: what is verified and what is not?
