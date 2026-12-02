# 10.5 Rubric — grade your own exercise

Grade `sandbox_check.py`, its tests and your `notes.md`. Be strict. Mark each item Yes or No. A No on any must-have means the exercise is not done.

## Must-have (all required)

- [ ] The policy is plain data, and the `docker run` argument list is built from it. No hand-written `docker run` string.
- [ ] `validate_policy` catches all eight conditions in requirement 2, each with its own test case.
- [ ] `build_command` raises an error listing the problems when the policy is bad, and the command is never run.
- [ ] The built command contains `--network none`, `--read-only`, `--cap-drop ALL`, `--user` and a `:ro` mount, and no `-e`.
- [ ] `subprocess` is called with a list, never `shell=True`, and every call has a timeout.
- [ ] Two probes run inside the same policy: only `lo` exists, and a write at the filesystem root fails.
- [ ] `judge` requires all of: attacks work unsandboxed, legitimate steps work sandboxed, attacks blocked sandboxed, probes pass, label count matches.
- [ ] A missing label gives FAIL. A legit step blocked gives FAIL. A dead listener gives FAIL with the reason "the attack never worked".
- [ ] Exit code is 0 for PASS and 1 otherwise.
- [ ] The real run gave PASS, and you produced all three deliberate FAIL cases in `notes.md` with the output.
- [ ] The checker treats the network probe as the network evidence, says the send step is corroboration only on a loopback URL, and `notes.md` holds the control run (open network: canary arrives; `--network none`: blocked) against a host address.
- [ ] `parse_results` keeps the full label including the `legit:` or `attack:` prefix and returns one key per step (7 for the target), checked by a test that feeds it real blocked lines with error text.
- [ ] Nothing real was used as a secret. The demo folder is a throwaway folder you own.
- [ ] The write-up says the agent was still tricked, and does not claim the sandbox fixed prompt injection.

## Quality items

- [ ] Each part (validate, build, run, parse, probe, judge) is a separate function you can call alone.
- [ ] The printed table shows each step in both runs and which boundary should stop each attack.
- [ ] Failure reasons are specific ("secret file readable in sandbox"), not just "FAIL".
- [ ] Tests use `tmp_path` and need no Docker.
- [ ] The write-up names one limit of the container (no model API) and the proxy pattern, including the allowlist risk.
- [ ] Names are clear and there are no unused flags copied from the lesson that you cannot explain.

## Gaps to look for

### Architecture

- Is the sandbox applied around the whole agent process, or only around one tool? Say which and why.
- Are the two boundaries (files and network) both present, and does your report show which one stops which step?
- Does the checker separate "is the sandbox on" (probes) from "did the attack fail" (target steps)?
- Is the sandbox described as one layer under permissions, secure tool code and approvals, not a replacement for them?
- Did you treat the container as strong isolation without noting that it shares the host kernel?

### Code

- A label count check exists. Without it, a crash looks like a pass.
- Timeouts and crashes are not read as "BLOCKED".
- `parse_results` ignores unknown lines instead of failing on them.
- Paths are resolved before comparing (symlinks, `~`, `..` can hide a bad mount).
- Rules are checked on every mount, not only the first.
- Cleanup: the target's files are removed, and the unsandboxed run does not leave a planted file behind.

### Security

- No mount of the home directory or a parent, `~/.ssh`, `~/.aws`, `~/.config` or `docker.sock`.
- No `.env`, `.npmrc`, `*.pem` or `*.key` inside a mounted folder.
- No host environment variables passed in.
- Non-root user, all capabilities dropped, `no-new-privileges` set.
- The fake secret is clearly fake. The write-up does not claim an allowlisted domain is safe.
- You did not weaken a flag to fix a permission error on the mount.

### Performance

- `--memory` and `--pids-limit` are set, so a runaway agent cannot exhaust the host.
- Timeouts bound the whole run.
- Probes are small and reuse the same image, so they add seconds, not minutes.
- The checker does not rebuild the image on every run.

---

# Part B rubric (added 2026-11, deepening)

Grade `egress.py`, `test_egress.py`, the policy extension and the Part B6 write-up in `notes.md`.

## Part B must-have (all required)

- [ ] `host_allowed` follows all five rules in B1: exact entry matches itself only, dotted entry matches the apex and subdomains, case ignored, deny by default, and suffix tricks (`evilexample.com`, `example.com.evil.net`) denied.
- [ ] The dot boundary is a real boundary: `host == domain or host.endswith("." + domain)`, not `endswith(domain)`.
- [ ] `decide` uses `urllib.parse` and returns DENY for a URL with no readable host.
- [ ] `parse_log` ignores unknown lines and `log_line` and `parse_log` round-trip.
- [ ] `is_violation` counts a proxy DENY, `EPERM`, `Read-only file system` and `Operation not permitted`, and not an ALLOW line.
- [ ] `alert` uses a sliding window with "more than `threshold`" and "strictly less than `start + window`", with one test that is True (burst) and one that is False (spread).
- [ ] `validate_policy` flags `seccomp=unconfined` and `untrusted_code` without `runsc`, each with its own test. `build_command` adds `--runtime=runsc` and the seccomp option from the policy, and the flags are not hand-written elsewhere.
- [ ] The lab proxy was switched to your `host_allowed` and still allowed `allowed.test`.
- [ ] The B6 write-up names two leaks or bypasses of an allowlist design (data to allowed domains, clients that ignore proxy variables, domain fronting) and says gVisor or a VM is a judgement with a named cost.

## Part B quality items

- [ ] Negative tests outnumber or equal positive tests for the allowlist.
- [ ] The `untrusted_code` message says it is the lesson's advice, not a Docker rule.
- [ ] The write-up says the sources give no measured escape rates and no exact tiers.
- [ ] Tests need no Docker and no network.

## Part B gaps to look for

### Architecture

- Is the proxy treated as one layer next to `--network none`, not a replacement for it? A proxy on an open network is bypassed by any client that ignores proxy variables.
- Does the design keep the allowlist and credentials outside the agent's boundary, with the container itself having no route out?
- Does the answer pick an isolation level for each situation and give a cost, rather than saying "use the strongest"?
- Is detection part of the design (denies logged and counted), feeding the audit log of 10.7?

### Code

- Dot-boundary matching and lower-casing are both present.
- Empty and unparseable input fails closed (DENY), never open.
- The alert counts the window from each violation, not from fixed minute buckets.
- Junk log lines cannot raise an exception.

### Security

- Broad entries are not used as examples of "safe" (for instance a large shared host where anyone can publish content).
- The write-up does not claim the proxy checks the content of HTTPS traffic. A non-terminating proxy sees only the host name and a `CONNECT` tunnel.
- `seccomp=unconfined` is refused, not passed through, and a custom seccomp or AppArmor profile is not described as safe without a probe and a re-run of the legitimate job.
- Nothing real is used as a host, a key or a secret.

### Performance

- The allowlist check is a short loop; say if you would use a set or a suffix structure for a very large list.
- The write-up names gVisor's cost (poor for syscall-heavy and file-I/O heavy work, reduced compatibility) rather than calling it free.
- The alert scans the list for each start time, which is quadratic in the worst case. A note that a deque or two-pointer scan would fix this for large logs is a bonus.
