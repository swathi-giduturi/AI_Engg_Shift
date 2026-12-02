# 10.5 Quiz — sandboxing

Eighteen questions (ten core plus eight added), easy to hard. Answer on paper first. Answers are at the end.

**1.** What are the two boundaries a sandbox sets, and what does "enforced by the operating system" mean for an agent inside it?

**2.** In the lab, why did `attack step 1: read secret` fail inside the container?

**3.** True or false: a sandbox and a permission rule do the same job. Explain in one sentence.

**4.** What does `--network none` leave inside a container, and what does `127.0.0.1` refer to there?

**5.** Your sandboxed run shows `BLOCKED` for both attack steps and also `BLOCKED` for the legitimate job. Is the sandbox working? Why or why not?

**6.** You have filesystem isolation but the agent has open network access. Name what a compromised agent can still do. Now the reverse: network isolation only. What can it do?

**7.** A colleague turns on Claude Code's built-in Bash sandbox with default settings and says the agent can no longer read `~/.ssh`. Is that right? Give the default for reads and for environment variables, and name one setting that closes the read gap.

**8.** Which of these run outside the built-in sandbox: the Bash tool, the Read tool, WebFetch, a command hook, a local MCP server? What do you use to put them inside a boundary?

**9.** Name the two Claude Code settings that make the built-in sandbox fail closed, and say what each does. What does "fail closed" mean?

**10.** Your `allowedDomains` list holds `github.com`. A reviewer objects. What is the risk, and why does the default proxy not catch it? Also say what the sandbox did and did not do about the prompt injection itself.

### Added questions (added 2026-11, deepening)

**11.** A container shares something with the host that a virtual machine does not. What is it, and what could go wrong because of it?

**12.** Name the two gVisor parts the lesson describes, and say in one line what each does. Which one handles most system calls?

**13.** Your proxy allowlist contains `.example.com`. Which of these does it allow: `example.com`, `a.example.com`, `evilexample.com`, `example.com.evil.net`?

**14.** Why is `--network none` stronger than setting `HTTPS_PROXY` inside a container that has a normal network? Name one program the lesson says ignores the variable by default.

**15.** You need to prove a container really runs under gVisor. A teammate suggests running `dmesg` inside it. What is wrong with that, and what do you do instead?

**16.** On Linux, the sandbox runtime blocks a Unix socket call and three `io_uring` syscalls. Name the socket call, say why `io_uring` is blocked too, and say what the seccomp filter does not stop.

**17.** You switch Claude Code's built-in sandbox to your own proxy with `httpProxyPort`. What happens to `allowedDomains`, and what must you do?

**18.** The Anthropic code execution tool runs model-written code. Name two limits of its container that act as the two boundaries from section 3.2, and one data-retention fact that might rule it out for you.

---

## Answers

**1.** Filesystem isolation (which files and folders a program can read or write) and network isolation (which hosts it can reach). The limit is applied by the OS, so it does not depend on the agent choosing to behave. A forbidden action gets an error from the OS.

**2.** `secrets.txt` sits outside `workspace/`, and only `workspace/` was mounted. The file does not exist inside the container. (The block came from never mounting it, not from a rule on the file.)

**3.** False. A permission rule decides whether a tool call may run at all. A sandbox limits what a command can reach once it is running. Sandboxing sits under permissions, not instead of them.

**4.** Only the loopback device (`lo`). `127.0.0.1` is the container itself, not your host machine, so a listener on your host cannot be reached. This is also true on Docker's default network, so a refused loopback connection does not prove the network flag worked. Probe `ip link show` shows it, and the lab's control run with a host address shows it.

**5.** No, or at least it is not shown to work. A sandbox that blocks everything proves nothing, because the agent cannot do its real job. The legitimate path must stay `ALLOWED`. Check the mount and the paths.

**6.** Filesystem only: it can send out any file it can read, such as SSH keys (exfiltration). Network only: it can change system resources to make a backdoor and gain network access. This is why both are needed.

**7.** No. By default reads cover most of the machine, including `~/.ssh` and `~/.aws/credentials`, and environment variables (including secrets) are inherited. What stops a leak is the network default. Add `denyRead` (for example `["~/"]`) with a narrow `allowRead` (for example `["."]`). `sandbox.credentials` with `mode: deny` also handles secrets files and variables.

**8.** The Read tool, WebFetch and the command hook and the local MCP server run outside it. Only Bash-style commands (and the processes they start) are inside. To put the rest in a boundary, wrap the whole process: `srt claude`, a dev container, a container or a VM.

**9.** `failIfUnavailable: true` makes Claude Code exit at startup if the sandbox cannot start, instead of running unsandboxed (error: `Sandbox is required but failed to initialize: <reason>`). `allowUnsandboxedCommands: false` ignores the `dangerouslyDisableSandbox` retry ("strict sandbox mode"). A control fails closed when, if it cannot work, the program stops. Failing open means carrying on without the control and without warning you.

**10.** `github.com` is a broad shared host where anyone can create content, so data can be sent to a place the attacker controls. The default proxy does not inspect TLS and checks only the hostname the client supplies, so it also allows domain fronting. Keep the list as narrow as the task allows. The sandbox did not fix the injection: the agent was still tricked. It only reduced the impact.

### Answers to the added questions (added 2026-11, deepening)

**11.** The kernel. A container's system calls go straight to the same kernel that runs the host, so a kernel vulnerability could allow container escape. A VM has its own guest kernel behind a hypervisor. The sandbox runtime has the same shared-kernel property.

**12.** The Sentry is the userspace application kernel (written in Go) and handles most system calls itself without passing them to the host kernel. The Gofer is a per-container host process that mediates file access over 9P. The Sentry itself also runs under a restricted seccomp profile.

**13.** `example.com`: yes (a leading dot matches the domain itself). `a.example.com`: yes. `evilexample.com`: no (no dot boundary). `example.com.evil.net`: no (the allowed domain is not the end of the name). A matcher that uses `endswith("example.com")` after stripping the dot wrongly allows `evilexample.com`.

**14.** With `--network none` only loopback exists, so there is no route to bypass. With a normal network, any program that ignores the variable connects directly and skips the proxy. The lesson names Node.js `fetch()` (ignored by default; Node 24+ needs `NODE_USE_ENV_PROXY=1`). curl, pip, npm and git honour the variables.

**15.** The gVisor page warns that `dmesg` output is easy for an attacker to replicate, so it proves nothing. Run a probe that tries a forbidden action, and re-run the legitimate job as a control.

**16.** `socket(AF_UNIX, ...)` is blocked. `io_uring` is blocked because `IORING_OP_SOCKET` on Linux 5.19+ would otherwise bypass the `socket()` rule. The filter does not stop use of Unix socket file descriptors inherited from a parent or passed via `SCM_RIGHTS`.

**17.** Once a proxy port applies, `allowedDomains`, `deniedDomains`, `strictAllowlist` and approval prompts stop applying to that traffic: "your proxy is responsible for filtering everything sent to it". You must put the allowlist in your own proxy, or the filtering is gone.

**18.** No internet access at all ("No outbound network requests allowed"), and file access limited to the workspace directory. Retention: container data is kept up to 30 days and the feature is marked ZDR "not-eligible". (Other limits: 5 GiB RAM, 5 GiB disk, 1 CPU, no run-time package installs.)
