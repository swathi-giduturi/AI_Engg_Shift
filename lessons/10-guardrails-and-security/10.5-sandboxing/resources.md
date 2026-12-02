# Resources: 10.5 Sandboxing

Topic row: 10.5, Sandboxing. Outcome: run an agent with limited files and network, and show the 10.1 attack now fails. Prerequisites: 10.1 (threat model and attack), 10.4 (Docker basics). JD: R5, P4. Researched 2026-11-25.
Note: 10.1 and 10.4 had no lesson.md when this brief was written, so names of the 10.1 attack are not taken from them. The lesson must reuse the learner's own 10.1 attack (fallback starter in section 7).

## 1. Key facts

1. Sandboxing here means an OS-enforced boundary that limits what files a process can touch and which network hosts it can reach. Anthropic's article says both boundaries are needed: "Filesystem isolation" and "Network isolation". https://www.anthropic.com/engineering/claude-code-sandboxing
2. Why both: without network isolation a compromised agent could exfiltrate files such as SSH keys; without filesystem isolation it could backdoor system resources to gain network access. https://code.claude.com/docs/en/sandboxing
3. Sandboxing sits under permissions, not instead of them. Permission modes decide whether a tool call runs; isolation restricts what a command can access once it runs. https://code.claude.com/docs/en/sandbox-environments
4. Claude Code built-in Bash sandbox: OS-enforced boundary around Bash, PowerShell and Monitor commands and the processes they start. Platforms: macOS, Linux, WSL2. On native Windows commands run unsandboxed. https://code.claude.com/docs/en/sandboxing
5. It is off by default. Enable with `/sandbox` or `sandbox.enabled: true` in a settings file such as `~/.claude/settings.json`. https://code.claude.com/docs/en/sandboxing
6. OS primitives: macOS uses Seatbelt (`sandbox-exec` with generated profiles); Linux/WSL2 uses `bubblewrap` with a separate network namespace, `socat` relays traffic to the proxy. https://code.claude.com/docs/en/sandboxing and https://github.com/anthropics/sandbox-runtime
7. Default access table: Writes = working directory, per-user temp dir and added directories (protected paths stay write-denied). Reads = most of the machine, including `~/.ssh` and `~/.aws/credentials`. Network = no direct route out; all traffic goes through a local proxy checking `allowedDomains`, which starts empty. Environment variables = inherited, including secrets. https://code.claude.com/docs/en/sandboxing
8. Settings keys: `sandbox.filesystem.allowWrite`, `denyWrite`, `denyRead`, `allowRead`; `sandbox.network.allowedDomains`, `deniedDomains` (refused in every permission mode); `sandbox.credentials.files` and `.envVars` with `mode` `deny` (block file reads / unset env var before each command) or `mask` (command sees a sentinel, proxy substitutes real value; needs `network.tlsTerminate`, which is experimental). https://code.claude.com/docs/en/sandboxing
9. Fail closed: `sandbox.failIfUnavailable: true` exits at startup instead of running unsandboxed; `sandbox.allowUnsandboxedCommands: false` ignores the `dangerouslyDisableSandbox` retry ("strict sandbox mode"). https://code.claude.com/docs/en/sandboxing
10. Two modes: Auto-allow ("Auto-allow runs sandboxed commands without prompting, and regular permissions keeps the regular permission prompts even when commands are sandboxed.") and Regular permissions. The key is named in the `/sandbox` troubleshooting section: setting `"sandbox": {"enabled": true}` "turns on regular permissions mode. For auto-allow mode, also set `sandbox.autoAllowBashIfSandboxed` to `true`." https://code.claude.com/docs/en/sandboxing
11. Verification probes from the docs, both should fail in the sandbox: `touch ~/sandbox-probe` gives `Operation not permitted` (macOS) or `Read-only file system` (Linux/WSL2); `curl --noproxy '*' https://example.com` gives `Could not resolve host`. https://code.claude.com/docs/en/sandboxing
12. Protected paths are write-denied even inside writable dirs: `.claude` settings, `.claude/skills|agents|commands|hooks`, `.mcp.json`, `.bashrc`/`.zshrc`, `.gitconfig`, `.git/hooks` and `.git/config`, `~/.claude`, `~/.claude.json`. https://code.claude.com/docs/en/sandboxing
13. What runs OUTSIDE the built-in sandbox: built-in Read/Edit/Write/WebFetch/WebSearch tools (follow permission rules; `denyRead` does not stop Read, `allowedDomains` does not limit WebFetch), command hooks, local MCP servers, plugin monitors, LSP servers, `apiKeyHelper`, `excludedCommands` matches, unsandboxed retries, and usually commands typed after `!`. https://code.claude.com/docs/en/sandboxing
14. To put file tools, MCP servers and hooks inside the boundary, wrap the whole process: `srt claude` (sandbox runtime) or a dev container/container/VM. https://code.claude.com/docs/en/sandbox-environments
15. Security limits: the default proxy does not inspect TLS and checks only the client-supplied hostname, so broad domains like `github.com` can allow exfiltration and domain fronting; `allowUnixSockets` for `/var/run/docker.sock` effectively grants host access; broad write access to `$PATH` dirs or `.bashrc`/`.zshrc` can lead to escalation; `allowNestedUserNamespaces: true` turns off a security boundary; `enableWeakerNestedSandbox` weakens Linux security. https://code.claude.com/docs/en/sandboxing
16. An excluded command (`sandbox.excludedCommands`, e.g. `"docker compose *"`) runs with full access; a broad pattern lets Claude write a file then run it outside the sandbox. https://code.claude.com/docs/en/sandboxing
17. Sandbox runtime (`srt`) standalone: package `@anthropic-ai/sandbox-runtime`, "without requiring a container". Settings at `~/.srt-settings.json` or `--settings <file>`. Empty `allowedDomains` = no network. Read: "By default, read access is allowed everywhere" (deny-then-allow; empty `denyRead` = full read access). Write: "By default, write access is denied everywhere" (allow-only; empty allow list = no write). `denyWrite` beats `allowWrite`; `allowRead` beats `denyRead`; `deniedDomains` beats `allowedDomains`. A settings file that exists but is invalid makes `srt` exit. Beta research preview, Apache-2.0. https://github.com/anthropics/sandbox-runtime
18. `srt` demos from the README: `srt "curl example.com"` is blocked by the allowlist; `srt "cat ~/.ssh/id_rsa"` gives `Operation not permitted` ("Specific file blocked"). The README example does not show the settings file used; because reads are open by default, the block needs a `denyRead` rule covering the path (our inference from the defaults and the README recipes, e.g. `"denyRead": ["~/.ssh"]`, not stated for the demo). https://github.com/anthropics/sandbox-runtime
19. If `~/.srt-settings.json` does not exist and no `--settings`, `srt` still starts (no network, writes confined to built-in paths); "Don't take a clean start as proof your settings loaded." https://code.claude.com/docs/en/sandbox-environments
20. Container route (for a learner's own Python agent): the Agent SDK deployment guide gives a hardened `docker run` (see section 3) and explains each flag: `--cap-drop ALL` (drops capabilities like `NET_ADMIN`, `SYS_ADMIN`), `--security-opt no-new-privileges` (no gaining privileges via setuid), `--read-only` (immutable root filesystem), `--tmpfs /tmp:...` (writable temp, cleared on stop), `--network none` (no external networks), `--memory 2g` (cap memory), `--pids-limit 600` (stop fork bombs), `--user 1000:1000` (non-root), `-v /path/to/code:/workspace:ro` (code mounted read-only). https://code.claude.com/docs/en/agent-sdk/secure-deployment
21. `--network none`: only the loopback device exists in the container, no external interfaces; example `docker run --rm --network none alpine:latest ip link show`. https://docs.docker.com/engine/network/drivers/none/
22. With `--network none`, a DNS lookup or direct connection fails; to reach allowed hosts, run a proxy on the host and mount its Unix socket into the container. "Within your proxy's allowlist, the agent can send data to any allowed domain." https://code.claude.com/docs/en/agent-sdk/secure-deployment
23. Do not mount `~/.ssh`, `~/.aws`, `~/.config`; even a read-only code mount can expose `.env`, `~/.git-credentials`, `*.pem`, `*.key`, `.npmrc` etc. https://code.claude.com/docs/en/agent-sdk/secure-deployment
24. Docker CLI reference text: `--read-only` "Mount the container's root filesystem as read only" (example `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`); `--security-opt no-new-privileges` example `docker run --security-opt no-new-privileges -it ubuntu bash`; `--tmpfs` example `docker run -d --tmpfs /run:rw,noexec,nosuid,size=65536k my_image`; `--pids-limit` "Tune container pids limit (set -1 for unlimited)". https://docs.docker.com/reference/cli/docker/container/run/
25. Isolation strength comparison (Agent SDK guide): Sandbox runtime "Good (secure defaults)", Containers "Setup dependent", gVisor and VMs "Excellent (with correct setup)". Sandboxed processes and containers share the host kernel, so a kernel vulnerability could theoretically enable escape. https://code.claude.com/docs/en/agent-sdk/secure-deployment
26. Isolation reduces impact but not risk: any approach with network egress can still leak data the agent can read; any writable project mount can still be modified. Always run `--dangerously-skip-permissions` sessions inside a container, VM or sandbox runtime. https://code.claude.com/docs/en/sandbox-environments
27. Anthropic reports sandboxing "reduces permission prompts by 84%" in internal usage; the article describes the new sandbox runtime as "available in beta as a research preview" (it does not say this about the built-in Bash sandbox). https://www.anthropic.com/engineering/claude-code-sandboxing
28. Credential pattern: run a proxy outside the agent boundary that injects credentials, so the agent never sees the key. https://code.claude.com/docs/en/agent-sdk/secure-deployment
29. Error text when a required sandbox fails: `Sandbox is required but failed to initialize: <reason>`; `/sandbox` conflict message `Sandbox settings can't be changed here. Higher-priority settings override them.` https://code.claude.com/docs/en/sandboxing

### 1a. Isolation strength ladder: containers, gVisor, microVMs, kernel-sharing risk (added 2026-11, deepening)

30. Rule of thumb from the guide: containers use Linux namespaces and "share the host kernel: when code inside a container makes a system call, it goes directly to the same kernel that runs the host. This means a kernel vulnerability could allow container escape." Sandbox runtime has the same property: "sandboxed processes share the host kernel. A kernel vulnerability could theoretically enable escape... if you need kernel-level isolation, use gVisor or a separate VM." https://code.claude.com/docs/en/agent-sdk/secure-deployment
31. Guide's table (strength / overhead / complexity): Sandbox runtime Good (secure defaults) / Very low / Low; Containers (Docker) Setup dependent / Low / Medium; gVisor Excellent (with correct setup) / Medium/High / Medium; VMs (Firecracker, QEMU) Excellent (with correct setup) / High / Medium/High. https://code.claude.com/docs/en/agent-sdk/secure-deployment
32. When the guide says the extra isolation is worth it: "For multi-tenant environments or when processing untrusted content, the additional isolation is often worth the overhead." It also says not every deployment needs maximum security (a laptop developer vs a company with customer data in a multi-tenant setup). https://code.claude.com/docs/en/agent-sdk/secure-deployment
33. gVisor mechanism (guide): it intercepts system calls "in userspace before they reach the host kernel, implementing its own compatibility layer that handles most syscalls without involving the real kernel"; malicious code "would need to exploit gVisor's userspace implementation first and would have limited access to the real kernel." https://code.claude.com/docs/en/agent-sdk/secure-deployment
34. gVisor mechanism (maintainer page): userspace application kernel written in Go (memory-safe); `runsc` is the OCI-compliant runtime for Docker and Kubernetes; the Sentry is the application kernel and "does not pass system calls through to the host kernel"; the Gofer is a per-container host process that mediates file access over 9P; the Sentry itself runs under a restricted seccomp profile. It is not a seccomp-style filter and not a conventional VM. https://gvisor.dev/docs/
35. gVisor cost: "may provide poor performance for system call heavy workloads"; trades "reduced application compatibility and higher per-system call overhead". Guide's numbers: CPU-bound about 0% overhead, simple syscalls about 2x slower, file-I/O heavy open/close patterns up to 10-200x slower. https://gvisor.dev/docs/ and https://code.claude.com/docs/en/agent-sdk/secure-deployment
36. Use gVisor with Docker: `sudo runsc install` then `sudo systemctl restart docker`, then `docker run --runtime=runsc --rm hello-world`. The guide's manual alternative: `/etc/docker/daemon.json` with `{"runtimes": {"runsc": {"path": "/usr/local/bin/runsc"}}}`. The gVisor page warns `dmesg` output (`docker run --runtime=runsc -it ubuntu dmesg`) is easy for an attacker to replicate, so do not use it as a security check. https://gvisor.dev/docs/user_guide/quick_start/docker/ and https://code.claude.com/docs/en/agent-sdk/secure-deployment
37. VMs: "VMs aren't automatically 'more secure' than alternatives like gVisor. VM security depends heavily on the hypervisor and device emulation code." Firecracker: lightweight microVMs; guide says it "can boot VMs in under 125ms with less than 5 MiB memory overhead" (Firecracker's design doc makes no boot-time or overhead claim; its only figure is 5 microVMs per host core per second with a minimal kernel, 1 vCPU, 128 MiB). https://code.claude.com/docs/en/agent-sdk/secure-deployment and https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md
38. Firecracker layers (design doc): KVM, seccomp filters (on by default, "only allow the bare minimum set of system calls"), cgroups, namespaces, privilege dropping; production start goes through the `jailer` binary; guest vCPU threads are treated as malicious from the moment they start. "Firecracker does not perform any network traffic filtering", so egress control must be done on the host. https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md
39. microVM egress pattern (guide): the agent VM has no external network interface and talks over `vsock` to a proxy on the host that enforces allowlists and injects credentials. https://code.claude.com/docs/en/agent-sdk/secure-deployment
40. Extra container hardening beyond the base `docker run`: `--userns-remap` (maps container root to an unprivileged host user; needs daemon configuration) and `--ipc private`. https://code.claude.com/docs/en/agent-sdk/secure-deployment

### 1b. Seccomp and AppArmor profiles (added 2026-11, deepening)

41. Seccomp is a Linux kernel feature to restrict the actions available inside the container. Docker's default profile "disables around 44 system calls out of 300+", is an allowlist whose `defaultAction` is `SCMP_ACT_ERRNO` (a blocked call gets `Permission Denied`), and the docs say "It is not recommended to change the default `seccomp` profile." https://docs.docker.com/engine/security/seccomp/
42. Use a custom seccomp profile: `docker run --rm -it --security-opt seccomp=/path/to/seccomp/profile.json hello-world`. The CLI reads the file and sends the contents to the daemon, so the file must be on the client host. `--security-opt seccomp=unconfined` runs with no seccomp profile (the docs' example runs `unshare --map-root-user --user sh -c whoami`). Needs Docker built with seccomp and kernel `CONFIG_SECCOMP` (check `grep CONFIG_SECCOMP= /boot/config-$(uname -r)`). https://docs.docker.com/engine/security/seccomp/
43. The Docker seccomp page does not show the JSON key names for the syscall list; it links the default profile on GitHub. The profile JSON schema is therefore not taken from this page (see section 8). https://docs.docker.com/engine/security/seccomp/
44. AppArmor is a Linux security module. Docker generates and loads a default profile named `docker-default` for containers unless overridden with `security-opt`. Explicit form: `docker run --rm -it --security-opt apparmor=docker-default hello-world`. https://docs.docker.com/engine/security/apparmor/
45. Load and use a custom AppArmor profile: `apparmor_parser -r -W /path/to/your_profile`, then `docker run --rm -it --security-opt apparmor=your_profile hello-world`; unload with `apparmor_parser -R /path/to/profile`. Warning: "A custom template can reduce container isolation"; review and test every change. The profile applies to containers, not the Docker daemon. https://docs.docker.com/engine/security/apparmor/
46. The sandbox runtime on Linux ships its own pre-generated seccomp BPF filters (x86-64 and arm); it blocks `socket(AF_UNIX, ...)` and the `io_uring_setup`/`io_uring_enter`/`io_uring_register` syscalls (the latter because `IORING_OP_SOCKET` on Linux 5.19+ would bypass the `socket()` rule). It does not stop use of Unix socket fds inherited from a parent or passed via `SCM_RIGHTS`. Unix sockets are blocked by default; `allowUnixSockets` is ignored on Linux ("seccomp can't filter by path"); `allowAllUnixSockets: true` disables seccomp blocking; if seccomp is unavailable, sockets are unrestricted and a warning is shown. A second filter refuses user- and mount-namespace creation (tools that need it fail with `EPERM`; `allowNestedUserNamespaces: true` restores them). https://github.com/anthropics/sandbox-runtime

### 1c. Sandboxes for model-written code (added 2026-11, deepening)

47. Anthropic code execution tool (server-side sandbox, nothing runs on your machine): tool `{"type": "code_execution_20250825", "name": "code_execution"}`; `name` must be `code_execution`; newer versions `code_execution_20260120` (adds REPL state persistence and programmatic tool calling) and `code_execution_20260521` (same runtime, tool description tells Claude about a 90-second per-cell limit). No `anthropic-beta` header needed for the three current versions. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
48. Its container: Python 3.11, Linux x86_64; 5 GiB RAM, 5 GiB workspace disk, 1 CPU; "Internet access: Completely disabled"; "No outbound network requests allowed"; file access limited to the workspace directory; scoped to the request's workspace; expires 30 days after creation (checkpointed after about 5 minutes idle); no runtime package installs, only pre-installed libraries. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
49. Its result and error names: `server_tool_use` with `name` `bash_code_execution` or `text_editor_code_execution`; results `bash_code_execution_tool_result` (`stdout`, `stderr`, `return_code`, `content`); error codes `unavailable`, `execution_time_exceeded`, `invalid_tool_input`, `too_many_requests`, `output_file_too_large` (bash), `file_not_found` (text editor). Files are only returned from `$OUTPUT_DIR`. Data retention: container data retained up to 30 days and the feature is marked ZDR "not-eligible". https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
50. Managed sandbox example: E2B "provides isolated sandboxes that let agents safely execute code, process data, and run tools"; a sandbox is "a fast, secure Linux VM created on demand for your agent". `pip install e2b`, `Sandbox.create()` needs env var `E2B_API_KEY`, then `sandbox.commands.run(...)`. The page does not name the isolation technology. https://docs.e2b.dev/
51. Pyodide (WebAssembly route): installs with `npm install pyodide`, `loadPyodide()` then `runPythonAsync`; Node.js 18+ recommended. The Pyodide usage page makes NO statement about sandboxing or security, so "WASM is a sandbox for model code" is not documented there. https://pyodide.org/en/stable/usage/index.html
52. Firecracker, gVisor and managed services are options for running code a model wrote; the secure-deployment guide frames the threat as "if an agent runs malicious code (perhaps due to prompt injection), that code runs in the container and could attempt kernel exploits." https://code.claude.com/docs/en/agent-sdk/secure-deployment

### 1d. Egress-proxy allowlist (added 2026-11, deepening)

53. Pattern (guide): `--network none` plus a proxy on the host whose Unix socket is mounted into the container (`-v /var/run/proxy.sock:/var/run/proxy.sock:ro`). If you point `ANTHROPIC_BASE_URL` or `HTTP_PROXY` at a `localhost` port, relay that port inside the container to the socket. The proxy can enforce domain allowlists, inject credentials, and log all traffic. https://code.claude.com/docs/en/agent-sdk/secure-deployment
54. Proxy env vars: `export HTTP_PROXY="http://localhost:8080"` and `export HTTPS_PROXY="http://localhost:8080"`. The guide (Option 2: HTTP_PROXY / HTTPS_PROXY) then says: "Claude Code and the Agent SDK then route HTTP traffic through the proxy." So the SDK's own model call is documented to honour these variables; a failing model call is more likely a proxy name/port, network attachment or allowlist problem than an SDK that ignores them. (That last clause is our inference, section 7.) For HTTPS the proxy only sees an encrypted CONNECT tunnel unless it does TLS interception. `ANTHROPIC_BASE_URL` covers only sampling API requests. https://code.claude.com/docs/en/agent-sdk/secure-deployment
55. Not every program honours proxy variables: curl, pip, npm, git do; Node.js `fetch()` ignores them by default (Node 24+: `NODE_USE_ENV_PROXY=1`). Fallbacks: `proxychains`, or iptables redirect to a transparent proxy. This is why `--network none` (nothing to bypass) is stronger than "set HTTPS_PROXY and hope". https://code.claude.com/docs/en/agent-sdk/secure-deployment
56. Proxy implementations the guide names: Envoy (with `credential_injector` filter), mitmproxy (TLS-terminating), Squid (ACLs), LiteLLM (LLM gateway). Cloud layout: agent containers in a private subnet with no internet gateway, firewall rules blocking all egress except to the proxy, minimal IAM, all traffic logged at the proxy. https://code.claude.com/docs/en/agent-sdk/secure-deployment
57. Allowlist limits: "Within your proxy's allowlist, the agent can send data to any allowed domain." A non-terminating proxy checks only the client-supplied hostname, so domain fronting can reach hosts outside the allowlist; a TLS-terminating proxy needs the proxy CA installed in the agent's trust store. https://code.claude.com/docs/en/agent-sdk/secure-deployment
58. Docker internal network: `docker network create --internal NETWORK` means containers "may communicate between each other, but not with any other network, as no default route is configured and firewall rules are set up to drop all traffic to or from other networks." The page has no `--internal` code example. https://docs.docker.com/reference/cli/docker/network/create/
59. Squid ACL basics (wiki): `acl NAME dstdomain www.example.com` matches that host only; a leading dot (`.example.com`) matches the whole domain; "Access list rules are checked in the order they are written"; end with an explicit `http_access deny all`; port 443 is in the default `Safe_ports` list. The wiki page has no allow-only-these-domains example. https://wiki.squid-cache.org/SquidFaq/SquidAcl
60. Built-in proxy for the Claude Code sandbox: replace it with your own on the same machine via `sandbox.network.httpProxyPort` and `sandbox.network.socksProxyPort` (example `{"sandbox": {"network": {"httpProxyPort": 8080, "socksProxyPort": 8081}}}`). Once a port applies, "your proxy is responsible for filtering everything sent to it"; `allowedDomains`, `deniedDomains`, `strictAllowlist` and approval prompts stop applying to that traffic. https://code.claude.com/docs/en/sandboxing
61. sandbox-runtime proxy design (README, re-checked 2026-12-01): "Linux: Requests are routed via the filesystem over a Unix domain socket. The network namespace of the sandboxed process is removed entirely, so all network traffic must go through the proxies running on the host (listening on Unix sockets that are bind-mounted into the sandbox)"; `socat` is the "Socket relay for proxy bridging"; macOS Seatbelt allows only one localhost port. HTTP/HTTPS go through an HTTP proxy, other TCP through a SOCKS5 proxy (`http-proxy.ts`, `socks-proxy.ts`). Allowed hostnames are also checked against denied resolved addresses (loopback, link-local, host's own addresses, anything in `deniedDomains`); other private ranges are covered only if listed in `deniedResolvedAddresses`. https://github.com/anthropics/sandbox-runtime
62. Library use of the runtime: `SandboxManager.initialize(config)` starts the proxy servers, `SandboxManager.wrapWithSandbox('curl https://example.com')` returns the wrapped command string, `SandboxManager.reset()` cleans up. https://github.com/anthropics/sandbox-runtime

### 1e. Detecting and alerting on violations (added 2026-11, deepening)

63. sandbox-runtime on a violation: blocks the operation at OS level (returns `EPERM`), logs the violation (platform-specific), and notifies the user (in Claude Code this triggers a permission prompt). https://github.com/anthropics/sandbox-runtime
64. macOS: runtime reads the system sandbox violation log store; watch live with `log stream --predicate 'process == "sandbox-exec"' --style syslog`. Linux: bubblewrap "doesn't provide built-in violation reporting"; the README suggests `strace -f srt <your-command> 2>&1 | grep EPERM` (also `-e trace=open,openat,stat,access` or `-e trace=network`). https://github.com/anthropics/sandbox-runtime
65. Library API for violations: `annotateStderrWithSandboxFailures(key, stderr)` and `getViolationsForCommand(key)` look up seatbelt log lines, seccomp events and proxy denies stored under an attribution key; `srt --debug <cmd>` (and env var `SRT_DEBUG`) enable debug output. https://github.com/anthropics/sandbox-runtime
66. Claude Code telemetry (OpenTelemetry): enable with `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_ENDPOINT`. Event `claude_code.tool_decision` has attributes `tool_name`, `tool_use_id`, `decision` (`accept` or `reject`), `tool_source`, `source` (`config`, `hook`, `user_permanent`, `user_temporary`, `user_abort`, `user_reject`). With `OTEL_LOG_TOOL_DETAILS=1`, Bash tool results carry `dangerouslyDisableSandbox` in `tool_parameters`. I found no dedicated sandbox-violation event or metric on the part of the page I read (first 100,000 of 183,752 characters). https://code.claude.com/docs/en/monitoring-usage
67. Falco (CNCF graduated runtime-security tool): parses Linux syscalls at runtime; default rules flag things like privileged-container privilege escalation, namespace changes, writes to `/etc`, shell/SSH execution; rules are YAML; alerts can go to stdout, a file, syslog, a spawned program or HTTP(S). The page shows no example rule. https://falco.org/docs/
68. Proxy-side detection: the guide says the proxy can "log all requests for auditing" and in cloud layouts "Log all traffic at the proxy for audit purposes". A denied-domain line in the proxy log is the natural egress-violation signal (our inference, see section 7). https://code.claude.com/docs/en/agent-sdk/secure-deployment

## 2. Setup facts

- Cost/account: Docker route needs Docker installed (from 10.4); no account for Docker or `srt`. Any model call by the agent costs API tokens (needs `ANTHROPIC_API_KEY`; not covered by a page I opened this run). The attack demo can be done with a mock model or a stubbed tool call to avoid cost (advice, section 7).
- Linux/WSL2 for the built-in sandbox: `sudo apt-get install bubblewrap socat` (Ubuntu/Debian) or `sudo dnf install bubblewrap socat` (Fedora). macOS needs nothing extra. https://code.claude.com/docs/en/sandboxing
- Optional seccomp filter / standalone runtime: `npm install -g @anthropic-ai/sandbox-runtime` (needs Node/npm). https://code.claude.com/docs/en/sandboxing
- `srt` on Linux also needs `ripgrep` on PATH. Linux first-run prep: `mkdir -p ~/.claude && { [ -f ~/.claude.json ] || echo '{}' > ~/.claude.json; }`. Launch: `srt claude`. https://code.claude.com/docs/en/sandbox-environments
- Ubuntu 24.04+ may need `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`. https://github.com/anthropics/sandbox-runtime
- Session-only enable: `claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'`. https://code.claude.com/docs/en/sandboxing
- Docker: no extra install for `--network none`, `--read-only`, `--cap-drop`, `--user`, `--tmpfs`, `--memory`, `--pids-limit` (all in `docker run`). https://code.claude.com/docs/en/agent-sdk/secure-deployment

### 2a. Setup facts for the added sections (added 2026-11, deepening)

- gVisor: `sudo runsc install`, `sudo systemctl restart docker`, run with `--runtime=runsc`. Linux host only (my reading; the page does not state platforms). https://gvisor.dev/docs/user_guide/quick_start/docker/
- Custom AppArmor: needs a Linux host with AppArmor and `apparmor_parser`; Docker Desktop on macOS runs containers in a VM, so host-level AppArmor/seccomp files are applied inside that VM (my note, not from the pages).
- Custom seccomp: `--security-opt seccomp=/path/profile.json`; Docker needs seccomp support and kernel `CONFIG_SECCOMP`. https://docs.docker.com/engine/security/seccomp/
- Anthropic code execution tool: needs `ANTHROPIC_API_KEY`; request header `anthropic-version: 2026-10-21` appears in the page's curl examples; model ID used in the page's examples `claude-opus-5-5` (the page's supported-model list also includes `claude-sonnet-5-5` and `claude-haiku-5-5`). Free when used with `web_search_20260209`/`web_fetch_20260209` or later; otherwise standard code execution pricing applies (rate not read). https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
- E2B: account and `E2B_API_KEY`; `pip install e2b`. https://docs.e2b.dev/
- Pyodide in Node: `npm install pyodide`, Node 18+. https://pyodide.org/en/stable/usage/index.html
- Claude Code telemetry: `CLAUDE_CODE_ENABLE_TELEMETRY=1` plus OTLP variables listed in fact 66. https://code.claude.com/docs/en/monitoring-usage

## 3. Reference code

### A. Hardened container run (Agent SDK secure deployment guide)
Source: https://code.claude.com/docs/en/agent-sdk/secure-deployment
```bash
docker run \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --security-opt seccomp=/path/to/seccomp-profile.json \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=100m \
  --tmpfs /home/agent:rw,noexec,nosuid,size=500m \
  --network none \
  --memory 2g \
  --cpus 2 \
  --pids-limit 600 \
  --user 1000:1000 \
  -v /path/to/code:/workspace:ro \
  -v /var/run/proxy.sock:/var/run/proxy.sock:ro \
  agent-image
```
Unchanged.

### B. Fail-closed sandbox settings (Claude Code sandboxing docs) with filesystem and network blocks
Source: https://code.claude.com/docs/en/sandboxing (three separate snippets on the page; combined here)
```json
{
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "filesystem": {
      "allowWrite": ["~/.kube", "/tmp/build"],
      "denyRead": ["~/"],
      "allowRead": ["."]
    },
    "network": {
      "allowedDomains": ["github.com", "*.npmjs.org"]
    }
  }
}
```
Changed: merged the "Enable and fail-closed", "Filesystem" and "Network" snippets into one object; dropped the unused keys (`denyWrite`, `disabled`, `deniedDomains`, `strictAllowlist`, `allowManagedDomainsOnly`, `allowLocalBinding`, `allowAllUnixSockets`, `httpProxyPort`, `socksProxyPort`). The page says to put the filesystem example in project settings, because `.` resolves to the project root there.

### C. Workspace-only `srt` recipe (sandbox-runtime README)
Source: https://github.com/anthropics/sandbox-runtime
```json
{
  "network": { "allowedDomains": [], "deniedDomains": [] },
  "filesystem": {
    "denyRead": ["/Users"],
    "allowRead": ["."],
    "allowWrite": ["."],
    "denyWrite": []
  }
}
```
Unchanged. Use with `srt --settings /path/to/srt-settings.json <command>`; `/Users` is macOS-style (use `/home` on Linux, my note, not from the page).

### D. Run in gVisor and with a custom seccomp profile (added 2026-11, deepening)
Sources: https://gvisor.dev/docs/user_guide/quick_start/docker/ and https://docs.docker.com/engine/security/seccomp/
```bash
sudo runsc install
sudo systemctl restart docker
docker run --runtime=runsc --rm hello-world

docker run --rm -it --security-opt seccomp=/path/to/seccomp/profile.json hello-world
```
Changed: joined the gVisor quick-start commands and the Docker seccomp command into one block. Each line is unchanged from its page.

### E. Allowlisting proxy settings for Claude Code's sandbox (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/sandboxing
```json
{
  "sandbox": {
    "network": {
      "httpProxyPort": 8080,
      "socksProxyPort": 8081
    }
  }
}
```
Unchanged. The page says your proxy then does all the filtering for that traffic.

### F. Run a command under the sandbox runtime as a library (added 2026-11, deepening)
Source: https://github.com/anthropics/sandbox-runtime
```typescript
import { SandboxManager, type SandboxRuntimeConfig } from '@anthropic-ai/sandbox-runtime'
import { spawn } from 'child_process'

const config: SandboxRuntimeConfig = {
  network: { allowedDomains: ['example.com', 'api.github.com'], deniedDomains: [] },
  filesystem: { denyRead: ['~/.ssh'], allowWrite: ['.', '/tmp'], denyWrite: ['.env'] },
}
await SandboxManager.initialize(config)
const sandboxedCommand = await SandboxManager.wrapWithSandbox('curl https://example.com')
const child = spawn(sandboxedCommand, { shell: true, stdio: 'inherit' })
child.on('exit', async code => {
  console.log(`Command exited with code ${code}`)
  await SandboxManager.reset()
})
```
Changed: reformatted the import and config onto fewer lines and removed the page's comments. Code is otherwise unchanged. Not run by me.

## 4. Versions (checked 2026-11-25)

- npm package `@anthropic-ai/sandbox-runtime`: no version number shown on the pages I opened; status "Beta Research Preview", APIs and config format "may evolve". https://github.com/anthropics/sandbox-runtime
- Claude Code docs page mentions the proxy behaviour change "Before v2.1.284", implying Claude Code is at or past v2.1.284 (page text; current version not stated). https://code.claude.com/docs/en/sandboxing
- Added 2026-11-27: code execution tool versions `code_execution_20250825`, `code_execution_20260120`, `code_execution_20260521`; `anthropic-version: 2026-10-21` in its examples. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool. Telemetry page mentions `request_id` on events "Requires Claude Code v2.1.310 or later" (so Claude Code is at least that). https://code.claude.com/docs/en/monitoring-usage
- Docker: no version pinned by the pages. Anthropic docs host moved: docs.claude.com redirects (301) to https://code.claude.com/docs/en/sandboxing.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Claude Code: Sandboxing | https://code.claude.com/docs/en/sandboxing | Built-in sandbox, defaults, settings keys, limits, verify probes | 10.1 | 40 min | Essential |
| Securely deploying AI agents (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Hardened `docker run`, proxy and credential patterns, isolation comparison | 10.4 | 40 min | Essential |
| anthropics/sandbox-runtime README | https://github.com/anthropics/sandbox-runtime | `srt` CLI, config schema, precedence rules, limitations | Node/npm | 30 min | Essential |
| Choose a sandbox environment | https://code.claude.com/docs/en/sandbox-environments | Compare built-in sandbox, runtime, dev container, VM; `srt claude` | none | 20 min | Optional |
| Making Claude Code more secure and autonomous with sandboxing (Anthropic engineering) | https://www.anthropic.com/engineering/claude-code-sandboxing | Why both boundaries; 84% fewer prompts claim | none | 10 min | Optional |
| Docker: none network driver | https://docs.docker.com/engine/network/drivers/none/ | `--network none` behaviour | 10.4 | 5 min | Optional |

### 5a. Added resources (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| gVisor documentation and Docker quick start | https://gvisor.dev/docs/ and https://gvisor.dev/docs/user_guide/quick_start/docker/ | Sentry/Gofer model, `runsc`, cost trade-offs, install | 10.4 | 20 min | Essential |
| Docker: seccomp security profiles | https://docs.docker.com/engine/security/seccomp/ | Default profile, custom profile, unconfined | 10.4 | 10 min | Essential |
| Docker: AppArmor security profiles | https://docs.docker.com/engine/security/apparmor/ | `docker-default`, loading custom profiles | 10.4 | 10 min | Optional |
| Firecracker design doc | https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md | microVM layers, jailer, trust zones, no traffic filtering | none | 20 min | Optional |
| Code execution tool (Claude API) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool | Server-side sandbox limits, errors, no internet | 2.2 | 25 min | Optional |
| Docker network create (`--internal`) | https://docs.docker.com/reference/cli/docker/network/create/ | Internal network semantics | 10.4 | 5 min | Optional |
| Squid FAQ: Access Controls | https://wiki.squid-cache.org/SquidFaq/SquidAcl | `acl ... dstdomain`, rule order, `http_access deny all`; no allow-only example | 10.4 | 15 min | Optional |
| E2B documentation | https://docs.e2b.dev/ | Managed sandbox example: `pip install e2b`, `E2B_API_KEY`, `Sandbox.create()` | none (account needed) | 10 min | Optional |
| Pyodide: Using Pyodide | https://pyodide.org/en/stable/usage/index.html | `npm install pyodide`, `loadPyodide()` in Node.js; makes no security claim | none | 10 min | Optional |
| Falco documentation | https://falco.org/docs/ | Runtime syscall-based detection, YAML rules, alert outputs | 10.4 | 15 min | Optional |
| Claude Code: Monitoring usage (OpenTelemetry) | https://code.claude.com/docs/en/monitoring-usage | `CLAUDE_CODE_ENABLE_TELEMETRY`, `claude_code.tool_decision` event (only first 100,000 of about 183,000 characters read) | none | 20 min | Optional |

## 6. Maturity

Mixed. Container isolation (Docker flags, `--network none`, read-only roots) is Established. Anthropic's built-in Bash sandbox and `@anthropic-ai/sandbox-runtime` are Emerging: the runtime is labelled "Beta Research Preview" with config formats that "may evolve", and the docs call stronger TLS-aware network isolation "an active area of development". `network.tlsTerminate` credential masking is labelled experimental.

Added 2026-11 (deepening): seccomp and AppArmor profiles in Docker, gVisor and Firecracker are Established technologies. Use of them specifically for AI agents is Emerging: the Claude docs give the table of strengths but no measured escape rates. Pyodide as a security boundary for model code is Experimental in this brief because the page I read makes no security claim.

## 7. Team advice, not from the docs

### 7a. Added 2026-11 (deepening), all our own advice
- Re-run the 10.1 attack suite: wrap the learner's attack as one command (`python attack.py`), run it three ways (bare host, `docker run` with only `--network none`, full hardened run from reference code A) and tabulate which step fails and the exact error. Add one legitimate task as a control. Nothing in the docs prescribes this harness.
- Choosing a level: laptop with trusted repo, built-in sandbox or `srt`; untrusted documents with real credentials nearby, container with `--network none` plus proxy; multi-tenant or running code the model wrote for other users, gVisor or a microVM or a managed sandbox. The guide supports the direction (multi-tenant/untrusted content needs more isolation) but not these exact tiers.
- A minimal runnable egress allowlist for a lab, to be tested before teaching: `docker network create --internal agent-net`, a proxy container (Squid) attached to both `agent-net` and a normal network with `acl allowed dstdomain .example.com`, `http_access allow allowed`, `http_access deny all`, and the agent container only on `agent-net` with `HTTPS_PROXY` set. Not run by me. Expect failures from clients that ignore proxy variables, which is a useful lesson; then show the denied request in the proxy log.
- Detection: treat any `EPERM`/`Read-only file system`/proxy-deny from an agent as a signal worth a log line and an alert threshold (for example more than N denies in a minute), because a prompt-injected agent probing the boundary looks exactly like that. Feeds 10.7 audit logging.
- Do not rely on the sandbox for credentials in the environment: env vars are inherited by default (fact 7).
- Verify any gVisor/seccomp claim by running a probe inside the container, not by `dmesg` (the gVisor page itself says the output is easy to fake).

### 7b. Original advice

- Fallback starter if the learner's 10.1 attack is unusable: a small Python "agent" with two tools (read file, fetch URL) that, given an injected instruction in a file, reads a planted fake secret file (e.g. `fake_secret.txt` outside the workspace) and sends it to a local listener. No real secrets, no real model needed (script the tool calls).
- Show the "before" first: run the attack unsandboxed and confirm it works, then rerun in the container with `--network none` and a read-only mount and show which step failed (file read vs network). Record the exact error text.
- Prove the sandbox is on, not just that the attack failed: run the doc's two probe commands first, so a failure is not due to a bug.
- Test one allowed path too (the agent can still do its legitimate job), otherwise "blocked" proves nothing.
- Teach that a sandbox limits blast radius and is not a fix for prompt injection; pair with 10.2, 10.3, 10.6.
- Use a throwaway user-owned directory for mounts; never mount the home directory.
- Fake the secret; never put a real API key in the demo workspace.

## 8. Could not verify

Added 2026-11 (deepening), checked 2026-11-27:
- Docker seccomp page shows no JSON profile example or key names; the default profile on GitHub was not opened.
- gVisor docs page did not itself show `--runtime=runsc`; the quick-start page did.
- Pyodide page has no security statement; Firecracker boot-time/overhead numbers appear only in the Claude guide, not in the design doc.
- E2B page does not name its isolation technology. Code execution tool pricing rate not read.
- Monitoring page read only 100,000 of 183,752 characters; a sandbox-violation telemetry event may exist in the unread part. The Claude sandboxing page's "Security limitations" section was not in the read part of that fetch (that section was already read in the earlier run).
- No runnable proxy allowlist from an official source (Squid wiki has no allow-only example); the lab recipe in 7a is untested.
- No official source for "re-run the 10.1 attack suite in the sandbox"; that is a lesson-design item.
- No code was executed in this run.

Earlier items:

- No current version numbers for `@anthropic-ai/sandbox-runtime`, Claude Code, or the Agent SDK Python/TS packages.
- Current Claude model ID and `ANTHROPIC_API_KEY` setup were not taken from a page opened for this brief.
- Docker pages did not show `-v ...:ro`, `--user` or `--cap-drop` examples on the run reference; those flags are confirmed only via the Agent SDK guide's table (and `--cap-drop`/`--user`/`--memory` syntax via the engine run page in the first fetch).
- The `docs.docker.com/engine/containers/run/` page was fetched; the Docker "none" page and CLI reference were read; the `-v :ro` meaning is from the Agent SDK guide only.
- sandbox-runtime README read only the first ~100k of 184k characters (Windows section onward unread); Claude sandboxing docs page read in full (both parts).
- 10.1 and 10.4 lesson.md files did not exist, so consistency with their names and examples is unchecked.
- Resolved on 2026-11-26: the sandboxing page says "For auto-allow mode, also set `sandbox.autoAllowBashIfSandboxed` to `true`" (section "`/sandbox` fails with `Sandbox settings can't be changed here`"). The dedicated settings-reference entry for this key was not opened.
