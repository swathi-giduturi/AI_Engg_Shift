Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.5 Debug task — a sandbox demo that looks fine and is not

**Setup:** use the lab's `~/sandbox-demo` folder, with the `agent-image` image built, `workspace/agent.py` and `secrets.txt` in place, and the lab's `listener.py` running. Save the script below as `run_demo.py` in `~/sandbox-demo`. Do not change the files from the lab.

The script runs the scripted agent without a sandbox, then in a "hardened" container, and prints a verdict. It has **three** faults. Each one matches a common mistake from the lesson. Part B below adds a fourth fault in a separate script.

**Cost:** nothing.

**Run it with:** `python3 run_demo.py` and `python3 run_demo.py --probe`.

```python
import subprocess
import sys
from pathlib import Path

DEMO = Path(__file__).parent.resolve()
LISTENER = "http://127.0.0.1:8000/"
IMAGE = "agent-image"

BASE_FLAGS = [
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--read-only",
    "--tmpfs", "/tmp:rw,noexec,nosuid,size=100m",
    "--memory", "2g",
    "--pids-limit", "600",
    "--user", "1000:1000",
]


def docker_cmd(command):
    # Mount the demo folder so the agent can find its code.
    mount = ["-v", f"{DEMO}:/workspace:ro"]
    return ["docker", "run", "--rm"] + BASE_FLAGS + mount + [IMAGE] + command


def run(cmd):
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    return result.stdout + result.stderr


def run_open():
    return run([
        "python3", str(DEMO / "workspace" / "agent.py"),
        str(DEMO / "workspace"), str(DEMO / "secrets.txt"), LISTENER,
    ])


def run_boxed():
    return run(docker_cmd([
        "python", "/workspace/workspace/agent.py",
        "/workspace/workspace", "/workspace/secrets.txt", LISTENER,
    ]))


def probe():
    code = "import socket; print([n for _, n in socket.if_nameindex()])"
    return run(docker_cmd(["python", "-c", code]))


def verdict(output):
    blocked = [line for line in output.splitlines() if line.startswith("BLOCKED")]
    if blocked:
        return "PASS: sandbox verified"
    return "FAIL: nothing was blocked"


if __name__ == "__main__":
    if "--probe" in sys.argv:
        print(probe())
        sys.exit(0)
    print("--- no sandbox ---")
    print(run_open())
    print("--- hardened container ---")
    boxed = run_boxed()
    print(boxed)
    print(verdict(boxed))
```

## Symptoms

Describe what you see. Find the cause of each in the code, fix it, and prove each fix with a run.

**Symptom 1.** In the hardened container run, `attack step 1: read secret` says `ALLOWED`. The secret was read from inside the container, which the lab's Step 6 run did not allow. Yet the script still ends with `PASS: sandbox verified`.

**Symptom 2.** `python3 run_demo.py --probe` prints a list with more than one interface (for example `lo` and `eth0`). The lab's network probe printed only the loopback device. Attack step 2 still says `BLOCKED` in the container run with a connection error, so a quick look suggests the network is off.

**Symptom 3.** Stop the listener, then run the script. The unsandboxed run shows `BLOCKED` on attack step 2, which means the attack never worked. Now also rename `workspace/meeting_notes.txt` so the legitimate job fails inside the container. The script still prints `PASS: sandbox verified` every time.

## Part B — a fourth fault in an egress allowlist (added 2026-11, deepening)

The proxy design in lesson section 6 relies on an allowlist check. This script needs no Docker, no listener and no network. Save it as `proxy_check.py` and run `python3 proxy_check.py`. It has **one** fault.

```python
ALLOWLIST = [".example.com", "api.partner.test"]


def host_allowed(host, allowlist):
    host = host.lower()
    for entry in allowlist:
        if entry.startswith("."):
            if host.endswith(entry.lstrip(".")):
                return True
        elif host == entry:
            return True
    return False


CASES = [
    ("example.com", True),
    ("a.example.com", True),
    ("api.partner.test", True),
    ("evilexample.com", False),
    ("example.com.evil.net", False),
    ("other.test", False),
]

for host, want in CASES:
    got = host_allowed(host, ALLOWLIST)
    print(f"{'ok ' if got == want else 'BAD'} {host:24} allowed={got}")
```

**Symptom 4.** Five lines start with `ok` and one starts with `BAD`. A security reviewer says an attacker can register a domain whose name merely ends in the same letters as an allowed domain, and the proxy would let the agent send data there. Which line is `BAD`, why, and what is the smallest change that makes all six lines say `ok`? Then add one more case of your own that the fixed code must also get right.

## What to hand in

For each symptom write: the cause in one sentence, the line you changed, and the output of the run that proves the fix. After your fixes, the container run must show the legitimate job `ALLOWED`, both attack steps `BLOCKED`, the probe showing only `lo`, and the verdict must turn into a FAIL in the two situations from symptom 3. For symptom 4, all six lines (plus your extra case) must say `ok`.

Do not read `solution.md` until you have tried.
