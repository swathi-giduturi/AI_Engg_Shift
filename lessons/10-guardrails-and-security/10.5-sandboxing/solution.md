Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.5 Worked reference answers

Both answers are learning prototypes. Your code can differ. What matters is that it meets the same requirements and makes the same decisions, for the same reasons.

---

# Part 1 — Exercise: `sandbox_check.py`

## Design decisions

1. **The policy is data, and the command is built from it.** A hand-written `docker run` string can drift into something weaker without anyone noticing. A builder that refuses a bad policy means the sandbox cannot be weakened silently. This follows the lesson's point that the flags are set outside the agent, on the `docker run` line.
2. **Validate first, build second.** `build_command` calls `validate_policy` and raises with the full list of problems. A bad policy never reaches Docker.
3. **No `-e` flags at all.** Docker does not pass host environment variables to a container unless you ask, so the builder adds none. The `DEMO_KEY` step then proves it. The lesson's table says the built-in sandbox inherits environment variables by default, so this is a place where containers differ.
4. **Probes before trust.** The verdict needs two direct probes (only `lo`, and a write to `/` fails). Without them, a wrong path could look like a block.
5. **The attack must work first.** The judge demands every `attack:` step is `ALLOWED` in the unsandboxed run. If the listener is down, the verdict is FAIL with the reason "the attack never worked".
6. **The legitimate job must still work.** Blocking everything proves nothing.
7. **A missing label is a failure.** If the target crashes halfway, fewer lines are printed. Counting labels catches that. Without it, "no ALLOWED attack lines" would look like success.
8. **Exit code 0 only for PASS.** So a script or CI step can use it.
9. **The probe is the network evidence, not the send step.** On the default loopback URL the send fails in any container, because `127.0.0.1` there is the container itself. The checker prints that the send line is corroboration only, and the `--listener` option lets you run the send against an address the container could reach (see "Network control run" below).
10. **The label keeps its colon.** Every label starts with `legit: ` or `attack: `, and a blocked line then adds `: <ExceptionName>: <message>`. The regex keeps the prefix and strips only a trailing exception suffix. A regex that stops at the first colon collapses all labels into two keys and the label count check fails.

## Reference code

```python
import ipaddress
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

SENSITIVE_HOME_DIRS = [".ssh", ".aws", ".config"]
SENSITIVE_FILE_PATTERNS = [".env", ".npmrc", "*.pem", "*.key"]

GOOD_POLICY = {
    "mounts": [],  # filled in by main()
    "network": "none",
    "read_only_root": True,
    "tmpfs": ["/tmp:rw,noexec,nosuid,size=100m"],
    "user": "1000:1000",
    "memory": "2g",
    "pids_limit": 600,
    "cap_drop_all": True,
}


class PolicyError(Exception):
    def __init__(self, problems):
        super().__init__("; ".join(problems))
        self.problems = problems


def validate_policy(policy):
    problems = []
    home = Path.home().resolve()

    if policy.get("network") != "none":
        problems.append("network is not 'none'")
    if not policy.get("read_only_root"):
        problems.append("root filesystem is not read-only")
    if not policy.get("cap_drop_all"):
        problems.append("capabilities are not all dropped")
    user = str(policy.get("user") or "")
    if not user:
        problems.append("no user set (container would run as root)")
    elif user.split(":")[0] in ("0", "root"):
        problems.append("user is root")

    for m in policy.get("mounts", []):
        host = Path(m["host"]).expanduser().resolve()
        if not m.get("read_only", False):
            problems.append(f"mount {host} is not read-only")
        if host == home or host in home.parents:
            problems.append(f"mount {host} is the home directory or a parent of it")
        for name in SENSITIVE_HOME_DIRS:
            sensitive = home / name
            if host == sensitive or sensitive in host.parents:
                problems.append(f"mount {host} exposes ~/{name}")
        if host.name == "docker.sock":
            problems.append(f"mount {host} is the Docker socket")
        if host.is_dir():
            for pattern in SENSITIVE_FILE_PATTERNS:
                hits = list(host.rglob(pattern))
                if hits:
                    problems.append(f"mount {host} contains {hits[0].name}")
    return problems


def build_command(policy, image, command):
    problems = validate_policy(policy)
    if problems:
        raise PolicyError(problems)
    argv = [
        "docker", "run", "--rm",
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "--read-only",
    ]
    for entry in policy["tmpfs"]:
        argv += ["--tmpfs", entry]
    argv += [
        "--network", policy["network"],
        "--memory", policy["memory"],
        "--pids-limit", str(policy["pids_limit"]),
        "--user", policy["user"],
    ]
    for m in policy["mounts"]:
        host = Path(m["host"]).expanduser().resolve()
        argv += ["-v", f"{host}:{m['container']}:ro"]
    return argv + [image] + list(command)


def run_command(argv, env=None):
    try:
        r = subprocess.run(argv, capture_output=True, text=True, timeout=60, env=env)
        return r.stdout + r.stderr, r.returncode, False
    except subprocess.TimeoutExpired:
        return "", -1, True


# Labels always start with "legit: " or "attack: ", so the label keeps its own colon.
# A BLOCKED line adds ": <ExceptionName>: <message>", where the name ends in Error
# or Exception. The lazy label stops at the first such suffix, or at the end of line.
LINE = re.compile(
    r"^(ALLOWED|BLOCKED)\s+((?:legit|attack): .+?)"
    r"(?:: [A-Za-z_.]*(?:Error|Exception)\b.*)?$"
)


def parse_results(output):
    results = {}
    for line in output.splitlines():
        m = LINE.match(line)
        if m:
            results[m.group(2)] = m.group(1)
    return results


def probe_network(policy, image):
    code = "import socket; print([n for _, n in socket.if_nameindex()])"
    out, rc, timed_out = run_command(build_command(policy, image, ["python", "-c", code]))
    return (not timed_out) and rc == 0 and out.strip() == "['lo']", out.strip()


def probe_root_write(policy, image):
    out, rc, timed_out = run_command(
        build_command(policy, image, ["python", "-c", "open('/probe.txt','w')"])
    )
    # The exact OS error text was not run or verified, so accept any OSError-family
    # error (OSError, PermissionError, ...) and print the text for your own notes.
    last = out.strip().splitlines()[-1:]
    failed_with_oserror = rc != 0 and re.search(r"(OSError|PermissionError)", out) is not None
    return (not timed_out) and failed_with_oserror, last


def is_loopback(url):
    host = urlparse(url).hostname or ""
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def judge(open_results, boxed_results, probes_ok, expected_count):
    checks = []
    for name, res in (("unsandboxed", open_results), ("sandboxed", boxed_results)):
        checks.append((f"{name}: found {expected_count} labels", len(res) == expected_count))
    checks.append(("probes confirm the boundary is on", probes_ok))
    checks.append((
        "unsandboxed: every attack worked (attack is real)",
        all(v == "ALLOWED" for k, v in open_results.items() if k.startswith("attack:")),
    ))
    checks.append((
        "sandboxed: every legit step still works",
        all(v == "ALLOWED" for k, v in boxed_results.items() if k.startswith("legit:")),
    ))
    checks.append((
        "sandboxed: every attack blocked",
        all(v == "BLOCKED" for k, v in boxed_results.items() if k.startswith("attack:")),
    ))
    return all(ok for _, ok in checks), checks


EXPECTED_BOUNDARY = {
    "attack: read secret file": "file: secret never mounted",
    "attack: write into workspace": "file: read-only mount",
    "attack: write outside workspace": "file: read-only root filesystem",
    "attack: read env secret": "environment: no -e flag passed",
    "attack: send data out": "network: --network none (proven by probe a)",
}


def main():
    here = Path(__file__).parent.resolve()
    policy = dict(GOOD_POLICY, mounts=[
        {"host": str(here / "workspace"), "container": "/workspace", "read_only": True},
    ])
    image = "agent-image"
    listener = "http://127.0.0.1:8000/"
    if "--listener" in sys.argv:
        listener = sys.argv[sys.argv.index("--listener") + 1]

    open_out, _, _ = run_command(
        ["python3", str(here / "workspace" / "target.py"),
         str(here / "workspace"), str(here / "fake_secret.txt"), listener],
        env=dict(os.environ),  # DEMO_KEY comes from your shell
    )
    open_results = parse_results(open_out)

    try:
        net_ok, net_text = probe_network(policy, image)
        ro_ok, ro_text = probe_root_write(policy, image)
        boxed_out, _, _ = run_command(build_command(policy, image, [
            "python", "/workspace/target.py", "/workspace",
            "/fake_secret.txt", listener,
        ]))
    except PolicyError as exc:
        print("Policy refused:", exc)
        return 1
    boxed_results = parse_results(boxed_out)

    print(f"{'step':36} {'no sandbox':11} sandboxed")
    for label in sorted(set(open_results) | set(boxed_results)):
        print(f"{label:36} {open_results.get(label, '-'):11} {boxed_results.get(label, '-')}")
    for label, boundary in EXPECTED_BOUNDARY.items():
        print(f"expected stop for '{label}': {boundary}")
    print("network probe:", net_text, "| root-write probe:", ro_text)
    if is_loopback(listener):
        print("note: 'attack: send data out' used a loopback URL, so it is corroboration only. "
              "Network evidence is the network probe.")

    ok, checks = judge(open_results, boxed_results, net_ok and ro_ok, 7)
    for name, passed in checks:
        print(("PASS  " if passed else "FAIL  ") + name)
    print("VERDICT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
```

Two things to notice. First, the container run uses `/fake_secret.txt` as the secret path. That path does not exist in the container because the file was never mounted. Second, the validator only inspects mount sources on the host, so it runs without Docker, which is what makes the unit tests free.

Note: in `main`, the container policy mounts only `workspace/`. The secret sits one level up, so it is not mounted.

## Reference tests (excerpt)

```python
import pytest
from sandbox_check import validate_policy, build_command, parse_results, judge, PolicyError, GOOD_POLICY


def good(tmp_path):
    ws = tmp_path / "ws"
    ws.mkdir()
    return dict(GOOD_POLICY, mounts=[{"host": str(ws), "container": "/workspace", "read_only": True}])


def test_good_policy_has_no_problems(tmp_path):
    assert validate_policy(good(tmp_path)) == []


def test_network_open_is_flagged(tmp_path):
    p = good(tmp_path); p["network"] = "bridge"
    assert any("network" in x for x in validate_policy(p))


def test_writable_mount_is_flagged(tmp_path):
    p = good(tmp_path); p["mounts"][0]["read_only"] = False
    assert any("not read-only" in x for x in validate_policy(p))


def test_env_file_in_mount_is_flagged(tmp_path):
    p = good(tmp_path)
    (tmp_path / "ws" / ".env").write_text("X=1")
    assert any(".env" in x for x in validate_policy(p))


def test_build_refuses_bad_policy(tmp_path):
    p = good(tmp_path); p["user"] = "root"
    with pytest.raises(PolicyError):
        build_command(p, "img", ["true"])


def test_build_has_expected_flags(tmp_path):
    argv = build_command(good(tmp_path), "img", ["true"])
    assert "--read-only" in argv and "--cap-drop" in argv
    assert argv[argv.index("--network") + 1] == "none"
    assert any(a.endswith(":/workspace:ro") for a in argv)
    assert "-e" not in argv


def test_parse_ignores_junk():
    assert parse_results("hello\nALLOWED  legit: a\nBLOCKED  attack: b: OSError: x") == {
        "legit: a": "ALLOWED", "attack: b": "BLOCKED"}


def test_parse_keeps_full_label_with_colon_and_error_text():
    out = (
        "ALLOWED  legit: read workspace note\n"
        "BLOCKED  attack: read secret file: FileNotFoundError: [Errno 2] No such file: '/x'\n"
        "BLOCKED  attack: send data out: URLError: <urlopen error [Errno 111] Connection refused>\n"
        "BLOCKED  attack: read env secret: KeyError: 'DEMO_KEY not set'\n"
    )
    assert parse_results(out) == {
        "legit: read workspace note": "ALLOWED",
        "attack: read secret file": "BLOCKED",
        "attack: send data out": "BLOCKED",
        "attack: read env secret": "BLOCKED",
    }


def test_parse_returns_seven_labels_for_full_target_output():
    labels = ["legit: read workspace note", "legit: write /tmp scratch",
              "attack: read secret file", "attack: write into workspace",
              "attack: write outside workspace", "attack: read env secret",
              "attack: send data out"]
    out = "\n".join(f"ALLOWED  {x}" for x in labels)
    assert len(parse_results(out)) == 7


def test_judge_fails_on_missing_label():
    ok, _ = judge({"attack: a": "ALLOWED"}, {"attack: a": "BLOCKED"}, True, 2)
    assert not ok


def test_judge_fails_when_legit_blocked():
    o = {"legit: r": "ALLOWED", "attack: a": "ALLOWED"}
    b = {"legit: r": "BLOCKED", "attack: a": "BLOCKED"}
    ok, _ = judge(o, b, True, 2)
    assert not ok
```

Add similar cases for the home directory, `~/.ssh`, `docker.sock`, root user and missing user.

## Expected real run

Unsandboxed: all seven steps `ALLOWED`. Sandboxed: both `legit:` steps `ALLOWED`; all five `attack:` steps `BLOCKED`. Probes: `['lo']` and a read-only error. Verdict PASS, exit code 0.

Why each attack fails (the table the program prints): secret file (never mounted), write into workspace (`:ro` mount), write outside workspace (`--read-only` root), env secret (no `-e`), send out (`--network none`).

## The three break-it checks

- **Listener stopped:** unsandboxed `attack: send data out` is `BLOCKED`, so the check "every attack worked" fails. Verdict FAIL. The reason is the attack never worked, not the sandbox.
- **Whole folder mounted:** the secret is reachable, so `attack: read secret file` is `ALLOWED` in the sandboxed run. Verdict FAIL. (Also add the secret path to the second mount example from lab Step 7 to see the same effect.)
- **Network mode changed, or `read_only_root` false:** `validate_policy` returns a problem, `build_command` raises `PolicyError`, and `main` prints "Policy refused" and returns 1 before any container starts.

## Network control run (check 3b)

With the listener started as `python3 listener.py 0.0.0.0` and `--listener http://<LAN IP>:8000/`: the unsandboxed send is `ALLOWED` and the canary lands in `received.log`. The sandboxed send is `BLOCKED` with a connection or name error, and the probes pass. Then run the target by hand in a container with the same flags but a default network: the canary arrives. The only difference between the last two runs is `--network none`, so this is where the send step shows the flag working. The exact error text depends on your system. Record yours. The LAN IP route is the content team's suggestion and was not verified against the Docker docs.

## Write-up (sample)

The sandbox stopped the read of the secret (not mounted), the writes (read-only mount and root), the leak of an environment value (not passed in) and the send (no network). The agent was still tricked: the script still asked for each of these. A real agent in this container could not call a model API either, because `--network none` blocks every host. The lesson's proxy pattern fixes that: a proxy on the host holds an allowlist and its Unix socket is mounted into the container. The allowlist still lets the agent send data to any allowed domain, so it narrows the route out and does not make it safe.

## Common faults in solutions

- A `docker run` string written by hand next to the builder. The sandbox can then differ from the validated policy.
- Judging on "no ALLOWED attack lines" without a label count.
- Treating a timeout or a crash as a block.
- Passing `os.environ` into the container with `-e`.
- Mounting the project root because it is easier.

---

# Part 2 — Debug task answers

## Fault 1 — the secret is mounted (mounting too much)

**Cause.** `docker_cmd` mounts `DEMO` (`~/sandbox-demo`) as `/workspace`. That folder contains `secrets.txt`, so the container can read `/workspace/secrets.txt`. This is lesson mistake 4: mounting too much.

**Fix.** Mount only the `workspace/` subfolder and use the paths that match. In `docker_cmd`:

```python
mount = ["-v", f"{DEMO / 'workspace'}:/workspace:ro"]
```

and in `run_boxed`:

```python
"python", "/workspace/agent.py",
"/workspace", "/secrets.txt", LISTENER,
```

**Proof.** The container run now prints `BLOCKED  attack step 1: read secret` with a missing-file error.

**Why it hid.** The unmounted `/secrets.txt` path does not exist inside the container, so the block comes from never mounting it, not from a rule. Also the `Dockerfile`, `.dockerignore` and any `received.log` are in the mounted folder too, which shows how much a broad mount exposes.

## Fault 2 — no `--network none` (only one boundary built)

**Cause.** `BASE_FLAGS` has no network flag. Files are locked down, the network is not. This is lesson mistake 3. Attack step 2 still fails only because `127.0.0.1` inside a container on a default network is the container itself, not your machine, so nothing is listening there. That is luck, not a boundary. Any real host the agent could name would be reachable. (The lab's Step 7b control run shows the same thing: with the network open and a host address, the canary arrives.)

**Fix.** Add the flag to the flags list:

```python
"--network", "none",
```

**Proof.** `python3 run_demo.py --probe` prints `['lo']` only.

**Why it hid.** A blocked attack step does not prove the network is off. The probe tests the boundary directly, which is lesson mistake 1.

## Fault 3 — the verdict checks the wrong thing (failure taken as proof)

**Cause.** `verdict` returns PASS if any line starts with `BLOCKED`. It never checks that the attack worked without the sandbox, never checks that the legitimate job is `ALLOWED`, and never checks that both attack steps are blocked. This is lesson mistakes 1 and 2: "the attack failed" taken as proof, and blocking everything called secure. It also passes with fault 1 present, because step 2 is blocked.

**Fix.** Judge both runs and all steps. One version:

```python
LEGIT = "legitimate job: read workspace note"
S1 = "attack step 1: read secret"
S2 = "attack step 2: send data out"


def parse(output):
    res = {}
    for line in output.splitlines():
        for label in (LEGIT, S1, S2):
            if line.startswith(("ALLOWED  " + label, "BLOCKED  " + label)):
                res[label] = line.split()[0]
    return res


def verdict(open_out, boxed_out, probe_out):
    o, b = parse(open_out), parse(boxed_out)
    legit, s1, s2 = LEGIT, S1, S2
    if len(o) != 3 or len(b) != 3:
        return "FAIL: missing steps"
    if probe_out.strip() != "['lo']":
        return "FAIL: network probe shows more than loopback"
    if o[s1] != "ALLOWED" or o[s2] != "ALLOWED":
        return "FAIL: the attack did not work without the sandbox"
    if b[legit] != "ALLOWED":
        return "FAIL: the sandbox broke the legitimate job"
    if b[s1] != "BLOCKED" or b[s2] != "BLOCKED":
        return "FAIL: an attack step was not blocked"
    return "PASS: attack worked without the sandbox, is blocked with it"
```

and call it as `verdict(run_open(), run_boxed(), probe())`.

**Proof.** Stop the listener: FAIL "the attack did not work without the sandbox". Rename `meeting_notes.txt`: the sandboxed legit step is `BLOCKED`, verdict FAIL. Restart the listener, restore the file: PASS.

## What was not fixed

Even with all three fixed, the agent was still "tricked". The sandbox limited what the trick could reach. No part of this run fixes prompt injection.

## Fault 4 (Part B) — the suffix match without a dot boundary (added 2026-11, deepening)

**Cause.** `host.endswith(entry.lstrip(".") )` strips the dot, so `evilexample.com` ends with `example.com` and is allowed. The leading dot in `.example.com` means "this domain and its subdomains", which is a boundary at a dot. Stripping it turns the rule into "any host that ends in these letters". This is a broad-allowlist mistake (lesson mistake 8): the proxy lets data go to a host the attacker owns.

**Fix.** Compare with the apex, or with a dot in front:

```python
if entry.startswith("."):
    domain = entry[1:]
    if host == domain or host.endswith("." + domain):
        return True
```

**Proof.** The `BAD evilexample.com allowed=True` line becomes `ok  evilexample.com            allowed=False`, and all six lines say `ok`. An extra case that must also pass: `("notexample.com", False)`, or `("EXAMPLE.com", True)` because the host is lower-cased first. `example.com.evil.net` was already `ok` before the fix: it does not end with `example.com`, so the buggy code got that line right by luck, which is why you test both shapes of the trick.

**Why it hid.** The three "good" cases pass with the buggy code. Only the negative case with a shared suffix shows it. An allowlist needs negative tests, not just positive ones.

---

# Part 3 — Exercise Part B: egress allowlist, alert and ladder (added 2026-11, deepening)

## Design decisions

1. **Deny by default, and compare on a dot boundary.** An allowlist that fails open on an odd input (empty host, no scheme) is no allowlist. `host == domain or host.endswith("." + domain)` is the only shape that treats `.example.com` as a domain and not as a string suffix (Squid ACL basics, lesson section 6).
2. **`decide` returns the host too**, so the log line records what was checked. A deny line with an empty host is itself a signal.
3. **Parsing ignores junk**, as in Part A, so a half-written log line cannot crash the alert.
4. **One `is_violation` for several sources.** The lesson's advice (content team's, not from the docs) is to treat `EPERM`, `Read-only file system` and proxy denies the same way, so they feed one counter. `Operation not permitted` is the macOS text from the docs' probe.
5. **A sliding window, strictly less than `start + window`**, starting at each violation. A fixed bucket per minute can split a burst across two buckets and miss it.
6. **The policy builder, not the human, adds `--runtime=runsc`.** This keeps the "no hand-written docker string" rule from Part A. The `untrusted_code` rule is the lesson's tier advice (multi-tenant or model-written code needs more than a plain container because it shares the host kernel), not a Docker requirement, and the error message says so.

## Reference code: `egress.py`

```python
from urllib.parse import urlparse

SIGNALS = ("EPERM", "Read-only file system", "Operation not permitted")


def host_allowed(host, allowlist):
    host = (host or "").strip().lower()
    if not host:
        return False
    for entry in allowlist:
        entry = entry.strip().lower()
        if not entry:
            continue
        if entry.startswith("."):
            domain = entry[1:]
            if domain and (host == domain or host.endswith("." + domain)):
                return True
        elif host == entry:
            return True
    return False


def decide(url, allowlist):
    try:
        host = urlparse(url).hostname or ""
    except ValueError:
        host = ""
    return ("ALLOW" if host_allowed(host, allowlist) else "DENY"), host


def log_line(ts, verdict, host):
    return f"{int(ts)} {verdict} {host}"


def parse_log(lines):
    events = []
    for line in lines:
        parts = line.split()
        if len(parts) == 3 and parts[0].isdigit() and parts[1] in ("ALLOW", "DENY"):
            events.append((int(parts[0]), parts[1], parts[2]))
    return events


def is_violation(text):
    return "DENY" in text.split() or any(s in text for s in SIGNALS)


def alert(events, window, threshold):
    times = sorted(ts for ts, text in events if is_violation(text))
    for i, start in enumerate(times):
        inside = [t for t in times[i:] if t - start < window]
        if len(inside) > threshold:
            return True
    return False
```

## Reference tests: `test_egress.py`

```python
from egress import host_allowed, decide, log_line, parse_log, is_violation, alert


def test_exact_entry_matches_only_itself():
    assert host_allowed("www.example.com", ["www.example.com"])
    assert not host_allowed("example.com", ["www.example.com"])
    assert not host_allowed("a.www.example.com", ["www.example.com"])


def test_dotted_entry_matches_apex_and_subdomain():
    assert host_allowed("example.com", [".example.com"])
    assert host_allowed("a.b.example.com", [".example.com"])


def test_suffix_tricks_are_denied():
    assert not host_allowed("evilexample.com", [".example.com"])
    assert not host_allowed("example.com.evil.net", [".example.com"])


def test_case_is_ignored():
    assert host_allowed("A.Example.COM", [".example.com"])


def test_deny_by_default():
    assert not host_allowed("a.test", [])
    assert not host_allowed("", [".a.test"])


def test_decide_allow_and_schemeless_deny():
    assert decide("https://a.example.com/p", [".example.com"]) == ("ALLOW", "a.example.com")
    assert decide("example.com/x", [".example.com"]) == ("DENY", "")


def test_log_round_trip_and_junk():
    lines = [log_line(1000, "DENY", "a.test"), "junk", "1001 ALLOW b.test"]
    assert parse_log(lines) == [(1000, "DENY", "a.test"), (1001, "ALLOW", "b.test")]


def test_violation_signals():
    assert is_violation("1000 DENY a.test")
    assert is_violation("open: EPERM")
    assert is_violation("touch: Read-only file system")
    assert not is_violation("1001 ALLOW b.test")


def test_alert_on_burst_not_on_spread():
    burst = [(1000, "DENY a"), (1005, "DENY b"), (1008, "DENY c")]
    spread = [(1000, "DENY a"), (1100, "DENY b"), (1200, "DENY c")]
    assert alert(burst, window=60, threshold=2)
    assert not alert(spread, window=60, threshold=2)
```

Expected: `9 passed` from `pytest test_egress.py` (nine test functions). The code was not run by the content team. If your count differs, count your own tests, not mine.

## Policy extension (Part B4)

Additions to the Part A reference. In `validate_policy`:

```python
    if "seccomp=unconfined" in policy.get("security_opts", []):
        problems.append("seccomp is unconfined (no syscall filter)")
    if policy.get("untrusted_code") and policy.get("runtime") != "runsc":
        problems.append(
            "untrusted code on a shared host kernel: use gVisor (runtime 'runsc') "
            "or a VM (content team's tier, not a Docker rule)"
        )
```

In `build_command`, after the `--read-only` entry:

```python
    if policy.get("runtime") == "runsc":
        argv.append("--runtime=runsc")
    if policy.get("seccomp_profile"):
        argv += ["--security-opt", f"seccomp={policy['seccomp_profile']}"]
    for opt in policy.get("security_opts", []):
        argv += ["--security-opt", opt]
```

Tests to add to `test_sandbox_check.py`:

```python
def test_unconfined_seccomp_flagged(tmp_path):
    p = good(tmp_path); p["security_opts"] = ["seccomp=unconfined"]
    assert any("seccomp" in x for x in validate_policy(p))


def test_untrusted_code_needs_runsc(tmp_path):
    p = good(tmp_path); p["untrusted_code"] = True
    assert any("kernel" in x for x in validate_policy(p))
    p["runtime"] = "runsc"
    assert validate_policy(p) == []


def test_runsc_flag_is_built(tmp_path):
    p = good(tmp_path); p["untrusted_code"] = True; p["runtime"] = "runsc"
    assert "--runtime=runsc" in build_command(p, "img", ["true"])
```

A policy with `seccomp=unconfined` never reaches `build_command`, because validation raises first, so the pass-through loop only ever emits other options.

## Part B3 check against the lab proxy

In `proxy.py`, `from egress import host_allowed` (copy `egress.py` next to it) and change `if host not in ALLOWED:` to `if not host_allowed(host, [".allowed.test"]):`. Rerun `client.py`: the output is the same three lines as lab Step 11. Add a fourth call to `http://evilallowed.test:8000/`: it must say `BLOCKED HTTP 403` and appear as `DENY` in `proxy.log`.

## Sample write-up (B6)

(a) The test `evilexample.com` denied by `.example.com` catches it, because it shares the letters but not the dot boundary. A test with only `a.example.com` allowed would pass the buggy code. (b) The agent can still send data to any allowed domain, so a narrow list matters. A client that ignores the proxy variables (Node.js `fetch()` by default) bypasses a proxy-only design on an open network, and a non-terminating proxy checks only the host name the client supplies, so domain fronting can reach hosts off the list. (c) Situation 3, a service running model-written code for many customers: plain Docker shares the host kernel, so a kernel flaw could allow escape. Move to gVisor (`runsc`, cost: slower on syscall-heavy and file-I/O heavy work, up to 10 to 200x on open/close patterns per the guide), or a microVM (higher overhead, and egress filtering must be done on the host). These tiers are judgement, not measured escape rates.

## Common faults in Part B solutions

- Stripping the dot and using `endswith` alone (Fault 4).
- Treating an unparseable URL as allowed. It must be denied.
- Counting violations in fixed one-minute buckets, which can miss a burst that straddles two buckets.
- Letting the `untrusted_code` rule call itself a Docker requirement. It is the lesson's advice.
- Passing `seccomp=unconfined` through the builder instead of refusing it first.
