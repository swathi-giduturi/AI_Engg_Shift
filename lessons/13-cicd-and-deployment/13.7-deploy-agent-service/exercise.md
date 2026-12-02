# 13.7 Exercise — build a release simulator from a blank file

**Time:** 60 to 90 minutes. **Cost:** none. No cloud account, no Docker, no model calls. Plain Python 3, standard library only.

**Code quality target:** learning prototype.

## Goal

In the lab you released and rolled back by hand. Here you write the thing that decides what a release does. You build `release_sim.py`, a small model of how a hosted service handles revisions, settings, secrets, health checks and traffic. It follows the rules in lesson sections 3.2 to 3.7. Writing it shows whether you understand those rules well enough to enforce them.

This is a model, not Cloud Run. It has no network and no real secrets. **It does not meet the topic outcome by itself.** The outcome, "deploy to a hosted environment and roll back a bad release", is demonstrated only by lab Part B. If you skipped Part B, record that as a gap in your progress file.

## What you need

- An empty file `release_sim.py` in an empty folder.
- The checker `check_release.py` below. Copy it into the same folder. Do not change it.
- No packages to install.

## Requirements

Write these names in `release_sim.py`. The checker imports them.

**Errors**

- `ReleaseError(Exception)`: raised for every rule you enforce.
- `StartupProbeFailed(ReleaseError)`: raised when a startup probe says no.

**`Revision`**: one frozen release. A frozen dataclass with these fields: `name`, `digest`, `env`, `secrets`, `ready`.

- `env` and `secrets` must be read-only mappings (`types.MappingProxyType`).
- Assigning to a field, or writing into `env`, must fail.

**`validate_probe(period_seconds, timeout_seconds, failure_threshold)`**

- Raise `ReleaseError` if the timeout is above the period, or if `failure_threshold * period_seconds` is above 600.
- Otherwise return the startup window in seconds.

**`Service(name, registry, accessible_secrets=())`**

- `registry` is a dict that maps an image tag such as `"agent:v1"` to a digest such as `"sha256:aaa"`. Keep it as the public attribute `service.registry`. The test moves a tag after a deploy.
- `accessible_secrets` is the set of secret names the service identity may read.
- Public attributes and methods:

| Name | Behaviour |
|---|---|
| `deploy(image, env=None, secrets=None, no_traffic=False, tag=None, revision_suffix=None, startup_probe=None)` | Creates a new revision and returns its name. See the rules below. |
| `update_env(changes, no_traffic=False)` | New revision from the latest one: same digest and secrets, env with `changes` merged in, other variables kept. Returns its name. |
| `set_env(values, no_traffic=False)` | New revision from the latest one: same digest and secrets, env **replaced** by `values`. Returns its name. |
| `update_traffic(split)` | `split` maps revision names to percentages. Sets the routing. |
| `to_latest()` | Returns to latest-only routing: 100% to the latest revision. |
| `traffic()` | A dict of revision name to percentage. Revisions at 0% are left out. |
| `revision(name)` | Returns the `Revision`. Raises `ReleaseError` if unknown. |
| `revisions()` | Revision names in creation order. |
| `latest` | The name of the most recently created revision, or `None`. |
| `delete_revision(name)` | Deletes a revision under the rules below. |
| `remove_tag(tag)` | Removes a revision tag. |
| `tags` | A dict of tag name to revision name. |

**Rules for creating a revision** (`deploy`, `update_env`, `set_env`)

1. Every call that succeeds makes a new revision. Nothing is ever edited in place.
2. `deploy` resolves `image` through `registry` **at deploy time** and stores the digest. An unknown image raises `ReleaseError`.
3. Environment variable names are checked. These are refused: an empty name, a name containing `=`, a name starting `X_GOOGLE_`, and the name `PORT`.
4. Each secret in `secrets` is `{ENV_NAME: (secret_name, version)}`. Refuse the version `"latest"` (pin a number). Refuse a secret whose name is not in `accessible_secrets`. This models the deploy-time access check.
5. A tag must be lowercase, or `ReleaseError`. `tag="candidate"` stores `tags["candidate"] = revision name`.
6. The name is `f"{service}-{n:05d}"` where `n` counts the revisions created so far, from 1 (a revision kept as not ready by rule 8 counts), or `f"{service}-{revision_suffix}"` when a suffix is given. A duplicate name is refused.
7. If any rule above refuses, **no revision is created**, and the counter does not move.
8. If `startup_probe` is given, call it with the new `Revision`. If it returns false, keep the revision with `ready=False`, give it no traffic, and raise `StartupProbeFailed`.

**Rules for traffic**

1. The first ready revision of a service gets 100%.
2. After that, a ready revision gets 100% when it is created, unless `no_traffic=True`, or unless routing has been **pinned** by `update_traffic`. A pinned service keeps its split, and the new revision gets 0%.
3. `update_traffic` pins the routing. The percentages must be whole numbers, none negative, and add up to 100. Every revision must exist. A revision that is not ready cannot receive more than 0%.
4. `to_latest` un-pins and sends 100% to the latest revision. If that revision is not ready, refuse.
5. A rollback is just `update_traffic({good_revision: 100})`. The bad revision stays in the service.

**Rules for deleting**

Refuse to delete a revision that is receiving traffic, the service's only revision, or its latest revision. Deleting removes any tag that points at it.

## Constraints

- Standard library only. No cloud SDK.
- Settings values and secret names are data. Never print a secret value, and never store one: `secrets` holds references (`(name, version)`), not values.
- Write each rule as a check that raises `ReleaseError` with a message that says what was wrong and what to do. A message like "invalid" is not enough.
- One file. About 160 lines is typical.
- Write it yourself. Do not paste in model output that you cannot explain line by line.

## How to check it works

Save this as `check_release.py` next to your file, then run `python3 check_release.py`. Every line must start with `PASS`.

```python
import dataclasses
from release_sim import Service, ReleaseError, StartupProbeFailed, validate_probe

failures = 0


def check(label, cond):
    global failures
    if cond:
        print("PASS", label)
    else:
        failures += 1
        print("FAIL", label)


def expect_error(label, fn, exc=ReleaseError):
    global failures
    try:
        fn()
    except exc:
        print("PASS", label)
        return
    except Exception as e:
        failures += 1
        print("FAIL", label, "- raised", type(e).__name__)
        return
    failures += 1
    print("FAIL", label, "- raised nothing")


REG = {"agent:v1": "sha256:aaa", "agent:v2": "sha256:bbb", "agent:v3": "sha256:ccc"}
SEC = {"ANTHROPIC_API_KEY": ("api-key", "1")}


def new():
    return Service("notes-agent", dict(REG), accessible_secrets={"api-key"})


# 1 traffic and rollback
s = new()
r1 = s.deploy("agent:v1", env={"LOG_LEVEL": "info"}, secrets=SEC)
check("first deploy gets 100%", s.traffic() == {r1: 100})
check("revision name format", r1 == "notes-agent-00001")
r2 = s.deploy("agent:v2", env={"LOG_LEVEL": "info"}, secrets=SEC, no_traffic=True)
check("no_traffic revision gets 0%", s.traffic() == {r1: 100})
s.update_traffic({r1: 90, r2: 10})
check("gradual split", s.traffic() == {r1: 90, r2: 10})
expect_error("split must add up to 100", lambda: s.update_traffic({r1: 50, r2: 10}))
expect_error("unknown revision refused", lambda: s.update_traffic({"nope": 100}))
expect_error("negative percentage refused", lambda: s.update_traffic({r1: 110, r2: -10}))
s.update_traffic({r1: 100})
check("rollback sends all traffic back", s.traffic() == {r1: 100})
check("bad revision still exists after rollback", r2 in s.revisions())
r3 = s.deploy("agent:v3", env={"LOG_LEVEL": "info"}, secrets=SEC)
check("splits persist: fix gets no traffic", s.traffic() == {r1: 100})
s.to_latest()
check("to_latest moves traffic to newest", s.traffic() == {r3: 100})

# 2 immutability and digests
s = new()
a = s.deploy("agent:v1")
s.registry["agent:v1"] = "sha256:zzz"
b = s.deploy("agent:v1")
check("old revision keeps its digest", s.revision(a).digest == "sha256:aaa")
check("new revision resolves the moved tag", s.revision(b).digest == "sha256:zzz")
expect_error("revision fields are frozen", lambda: setattr(s.revision(a), "digest", "x"), AttributeError)
def write_env():
    s.revision(a).env["X"] = "1"
expect_error("revision env is read-only", write_env, TypeError)
check("Revision is a dataclass", dataclasses.is_dataclass(s.revision(a)))
expect_error("unknown image refused", lambda: s.deploy("agent:v9"))
check("failed deploy made no revision", len(s.revisions()) == 2)

# 3 env var commands
s = new()
a = s.deploy("agent:v1", env={"A": "1", "B": "2"})
b = s.update_env({"B": "3"})
check("update_env keeps other variables", dict(s.revision(b).env) == {"A": "1", "B": "3"})
c = s.set_env({"B": "9"})
check("set_env deletes variables not listed", dict(s.revision(c).env) == {"B": "9"})
check("each change is a new revision", len(s.revisions()) == 3)
check("config change keeps the image digest", s.revision(c).digest == "sha256:aaa")
for bad in ({"PORT": "1"}, {"": "x"}, {"A=B": "x"}, {"X_GOOGLE_Y": "1"}):
    expect_error(f"env name {list(bad)[0]!r} refused", lambda bad=bad: s.deploy("agent:v1", env=bad))
expect_error("update_env checks names too", lambda: s.update_env({"PORT": "1"}))
check("refused changes made no revision", len(s.revisions()) == 3)

# 4 secrets
s = new()
expect_error("latest secret version refused", lambda: s.deploy("agent:v1", secrets={"K": ("api-key", "latest")}))
expect_error("unreadable secret refused", lambda: s.deploy("agent:v1", secrets={"K": ("other", "1")}))
check("refused secret made no revision", s.revisions() == [])
a = s.deploy("agent:v1", secrets=SEC)
check("secrets are kept as references", dict(s.revision(a).secrets) == SEC)

# 5 startup probe
s = new()
a = s.deploy("agent:v1", startup_probe=lambda rev: True)
expect_error("failed probe raises", lambda: s.deploy("agent:v2", startup_probe=lambda rev: False), StartupProbeFailed)
bad = s.revisions()[-1]
check("failed revision kept, not ready", s.revision(bad).ready is False)
check("failed revision gets no traffic", s.traffic() == {a: 100})
expect_error("cannot route to a not-ready revision", lambda: s.update_traffic({bad: 100}))
check("probe sees the revision", s.deploy("agent:v3", startup_probe=lambda rev: rev.digest == "sha256:ccc") == "notes-agent-00003")

# 6 tags and suffixes
s = new()
a = s.deploy("agent:v1")
expect_error("uppercase tag refused", lambda: s.deploy("agent:v2", tag="Candidate", no_traffic=True))
b = s.deploy("agent:v2", tag="candidate", no_traffic=True, revision_suffix="v2")
check("suffix names the revision", b == "notes-agent-v2")
check("tag points at revision", s.tags == {"candidate": b})
expect_error("duplicate name refused", lambda: s.deploy("agent:v3", revision_suffix="v2"))
s.remove_tag("candidate")
check("tag removed", s.tags == {})

# 7 deleting
s = new()
a = s.deploy("agent:v1")
expect_error("cannot delete the only revision", lambda: s.delete_revision(a))
b = s.deploy("agent:v2", no_traffic=True)
expect_error("cannot delete the latest revision", lambda: s.delete_revision(b))
c = s.deploy("agent:v3", no_traffic=True)
expect_error("cannot delete a revision with traffic", lambda: s.delete_revision(a))
s.delete_revision(b)
check("deleted revision is gone", b not in s.revisions())

# 8 probe timing
check("valid probe returns the window", validate_probe(10, 5, 6) == 60)
expect_error("timeout above period refused", lambda: validate_probe(10, 11, 3))
expect_error("window above 600 refused", lambda: validate_probe(10, 5, 61))

print()
print("ALL PASS" if failures == 0 else f"{failures} FAILED")
```

A pass here shows your rules match the lesson. It does not show your messages are helpful. The rubric covers that.

## Hints (use only if stuck)

1. Build one private method that does all the checks and makes the revision. `deploy`, `update_env` and `set_env` then only choose the inputs.
2. Do every check **before** you change any state. That is how rule 7 holds.
3. `dict` keeps insertion order, so a dict of revisions gives you creation order and the latest revision for free.
4. Keep one flag for "pinned". It is the whole reason a fix does not get traffic after a rollback.
5. `dataclasses.replace` makes a changed copy of a frozen dataclass.

## Part 2 — write a deploy planner (added 2026-11, deepening)

**Time:** 45 to 60 minutes. **Cost:** none. Plain Python 3, standard library only. Learning prototype.

### Goal

Before a deploy goes out, a reviewer reads the flags and asks "is anything here a known mistake?" You write that reviewer as code. `deploy_planner.py` takes a description of a proposed Cloud Run deploy (a dict) and returns a list of problems. It covers the new lesson material: probes, request timeout, concurrency, CPU, ingress, MCP sessions, secrets, what a rollback restores, and the CI pipeline. It is not the lab's `probes.py` or `gate.py`: those simulate behaviour, this one judges a plan.

It is a model. It does not call `gcloud` and cannot see a real service.

### What you need

- An empty file `deploy_planner.py` in an empty folder.
- The checker `check_planner.py` below, in the same folder. Do not change it.

### Requirements

Write one function: `find_problems(spec)`. It returns a list of strings. Each string starts with a code, then a colon, then a message: `"CODE: what is wrong and what to change"`. It returns `[]` for a good plan. It must not change `spec`.

The spec is a dict with these keys. `startup`, `readiness`, `liveness` and `ci` may be missing or `None`. Every other key is always present.

| Key | Meaning |
|---|---|
| `startup`, `readiness`, `liveness` | dicts with `period`, `timeout`, `failure_threshold` (readiness also `success_threshold`; liveness also `checks_dependencies`, a bool) |
| `request_timeout_s` | the `--timeout` in seconds |
| `longest_run_s` | the longest agent run you expect, in seconds |
| `concurrency` | requests per instance |
| `cpu_throttling` | True for request-based CPU (the default) |
| `background_work` | True if the code keeps working after it replies |
| `ingress` | the `--ingress` value |
| `allow_unauthenticated` | True if the service is public |
| `mcp_stateful` | True if the MCP server keeps session state |
| `session_store` | `"memory"`, `"external"` or `None` |
| `secrets` | dict of env var name to pinned version string |
| `model_id_in`, `prompt_in` | where the model ID and the prompt live: `"image"`, `"env"` or `"external"` |
| `default_url_disabled`, `uses_scheduler` | bools |
| `ci` | dict with `uses_key_file`, `id_token_write`, `attribute_condition`, `no_traffic` (bools) |

Codes to produce, with the lesson rule behind each:

| Code | Raise it when | Lesson |
|---|---|---|
| `PROBE_RANGE` | a probe's period or timeout is outside its range: startup 1 to 600, readiness 1 to 300, liveness 1 to 3600 | 3.9 |
| `PROBE_TIMEOUT` | a probe's timeout is above its period | 3.6 |
| `STARTUP_WINDOW` | startup `period` x `failure_threshold` is above 600 | 3.6 |
| `LIVENESS_DEPENDS` | the liveness probe checks a dependency | 3.9, mistake 16 |
| `TIMEOUT_SHORT` | `request_timeout_s` is at or below `longest_run_s` | 3.10, mistake 18 |
| `TIMEOUT_RANGE` | `request_timeout_s` is above 3600 | 3.10 |
| `CONCURRENCY_RANGE` | `concurrency` is above 1000 | 3.10 |
| `CPU_BACKGROUND` | `background_work` and `cpu_throttling` are both True | 3.10, mistake 19 |
| `PUBLIC_MCP` | `allow_unauthenticated` is True | 3.8, mistake 8 |
| `INGRESS_VALUE` | `ingress` is not one of `all`, `internal`, `internal-and-cloud-load-balancing` | 3.13 |
| `SESSION_IN_MEMORY` | `mcp_stateful` is True and `session_store` is not `"external"` | 3.11, mistake 20 |
| `SECRET_LATEST` | any secret version is `"latest"` | 3.4, mistake 5 |
| `MODEL_OUTSIDE_REVISION` | `model_id_in` is `"external"` | 3.12, mistake 24 |
| `PROMPT_OUTSIDE_REVISION` | `prompt_in` is `"external"` | 3.12, mistake 24 |
| `DEFAULT_URL_SCHEDULER` | `default_url_disabled` and `uses_scheduler` are both True | 3.13, mistake 25 |
| `CI_KEY_FILE` | `ci.uses_key_file` is True | 3.14, mistake 23 |
| `CI_NO_ID_TOKEN` | no key file is used and `ci.id_token_write` is False | 3.14 |
| `CI_NO_ATTRIBUTE_CONDITION` | `ci.attribute_condition` is False | 3.14, mistake 23 |
| `CI_NO_GATE` | `ci.no_traffic` is False | 3.14 |

The ranges and limits are the lesson's. Where the lesson states a rule for one probe and you apply it to all three (for example timeout not above period), say so in a comment. The planner cannot know the facts the lesson marks unverified, so it must not invent rules about them (streaming limits, bearer-versus-IAM coexistence).

### Constraints

- Standard library only.
- Never read, store or print a secret value. The spec has version strings only.
- Each message says what is wrong and what to change. "bad" or "invalid" alone is not enough.
- One file. About 70 lines is typical.
- Write it yourself. Do not paste in model output you cannot explain line by line.

### How to check it works

Save this as `check_planner.py` and run `python3 check_planner.py`. Every line must start with `PASS`.

```python
import copy

from deploy_planner import find_problems

GOOD = {
    "startup": {"period": 10, "timeout": 5, "failure_threshold": 6},
    "readiness": {"period": 10, "timeout": 5, "failure_threshold": 3, "success_threshold": 2},
    "liveness": {"period": 10, "timeout": 5, "failure_threshold": 3, "checks_dependencies": False},
    "request_timeout_s": 900,
    "longest_run_s": 720,
    "concurrency": 80,
    "cpu_throttling": True,
    "background_work": False,
    "ingress": "all",
    "allow_unauthenticated": False,
    "mcp_stateful": False,
    "session_store": None,
    "secrets": {"ANTHROPIC_API_KEY": "1"},
    "model_id_in": "env",
    "prompt_in": "image",
    "default_url_disabled": False,
    "uses_scheduler": False,
    "ci": {"uses_key_file": False, "id_token_write": True, "attribute_condition": True, "no_traffic": True},
}

failures = 0


def setp(spec, path, value):
    *parents, last = path.split(".")
    for key in parents:
        spec = spec[key]
    spec[last] = value


def codes_for(changes):
    spec = copy.deepcopy(GOOD)
    for path, value in changes:
        setp(spec, path, value)
    before = copy.deepcopy(spec)
    found = find_problems(spec)
    return {p.split(":")[0] for p in found}, found, spec == before


def case(label, expected, changes):
    global failures
    codes, found, untouched = codes_for(changes)
    ok = codes == expected and untouched and all(p.split(":", 1)[1].strip() for p in found)
    if not ok:
        failures += 1
    print("PASS" if ok else "FAIL", label, "" if ok else f"- got {sorted(codes)}, spec untouched: {untouched}")


case("good plan has no problems", set(), [])
case("startup window above 600", {"STARTUP_WINDOW"}, [("startup.failure_threshold", 61)])
case("readiness timeout above period", {"PROBE_TIMEOUT"}, [("readiness.timeout", 15)])
case("readiness period out of range", {"PROBE_RANGE"}, [("readiness.period", 301)])
case("liveness checks a dependency", {"LIVENESS_DEPENDS"}, [("liveness.checks_dependencies", True)])
case("timeout shorter than longest run", {"TIMEOUT_SHORT"}, [("request_timeout_s", 600)])
case("timeout above 3600", {"TIMEOUT_RANGE"}, [("request_timeout_s", 4000)])
case("concurrency above 1000", {"CONCURRENCY_RANGE"}, [("concurrency", 1001)])
case("background work with request CPU", {"CPU_BACKGROUND"}, [("background_work", True)])
case("public service", {"PUBLIC_MCP"}, [("allow_unauthenticated", True)])
case("unknown ingress value", {"INGRESS_VALUE"}, [("ingress", "everything")])
case("sessions in memory", {"SESSION_IN_MEMORY"}, [("mcp_stateful", True), ("session_store", "memory")])
case("sessions in an external store", set(), [("mcp_stateful", True), ("session_store", "external")])
case("secret on latest", {"SECRET_LATEST"}, [("secrets", {"ANTHROPIC_API_KEY": "latest"})])
case("model ID outside the revision", {"MODEL_OUTSIDE_REVISION"}, [("model_id_in", "external")])
case("prompt outside the revision", {"PROMPT_OUTSIDE_REVISION"}, [("prompt_in", "external")])
case("default URL off with a scheduler", {"DEFAULT_URL_SCHEDULER"},
     [("default_url_disabled", True), ("uses_scheduler", True)])
case("CI uses a key file", {"CI_KEY_FILE"}, [("ci.uses_key_file", True)])
case("CI cannot request an ID token", {"CI_NO_ID_TOKEN"}, [("ci.id_token_write", False)])
case("CI pool without attribute condition", {"CI_NO_ATTRIBUTE_CONDITION"}, [("ci.attribute_condition", False)])
case("CI deploys with traffic at once", {"CI_NO_GATE"}, [("ci.no_traffic", False)])
case("readiness probe is optional", set(), [("readiness", None)])
case("two faults are both reported", {"LIVENESS_DEPENDS", "SECRET_LATEST"},
     [("liveness.checks_dependencies", True), ("secrets", {"ANTHROPIC_API_KEY": "latest"})])

print()
print("ALL PASS" if failures == 0 else f"{failures} FAILED")
```

A pass shows your rules match the table. It does not show your messages help a reviewer. The rubric covers that.

### Hints (use only if stuck)

1. Keep a small inner function `add(code, message)` that appends `f"{code}: {message}"`. Then every rule is one `if` and one `add`.
2. Loop over the three probe names with a dict of limits. The range and timeout rules are then written once.
3. Read optional keys with `.get`. Index the always-present keys directly.
4. Do not build a new spec or edit the one you were given. You only read it.

Grade yourself with `rubric.md` (section 5) before you open `solution.md`.

---

## When you finish

Grade yourself with `rubric.md` before you open `solution.md`.
