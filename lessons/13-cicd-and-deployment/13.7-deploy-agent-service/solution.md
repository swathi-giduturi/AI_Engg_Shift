Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.7 Solutions — exercise and debug task

**Run status.** The content team cannot run code. A separate code check on 2026-11-27 ran `check_release.py` against the Part A reference below on Python 3.12 and it printed `ALL PASS` (49 of 49 checks). Part A2 was run offline on 2026-11-27 (23 of 23, see Part A2). Fault 4 and Part C below were **not** run as a whole: their expected outputs were worked out by hand. If a line fails when you run it, the checker is the authority on the rules in `exercise.md`: fix the reference, and tell the team. The Part A reference is about 160 lines.

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes `check_release.py` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: `release_sim.py`

```python
from dataclasses import dataclass, replace
from types import MappingProxyType


class ReleaseError(Exception):
    pass


class StartupProbeFailed(ReleaseError):
    pass


@dataclass(frozen=True)
class Revision:
    name: str
    digest: str
    env: MappingProxyType
    secrets: MappingProxyType
    ready: bool


def validate_env_names(env):
    for key in env:
        if not key or "=" in key or key.startswith("X_GOOGLE_") or key == "PORT":
            raise ReleaseError(
                f"invalid environment variable name {key!r}: names cannot be empty, "
                "contain '=', start with X_GOOGLE_, or be PORT (the host sets PORT)"
            )


def validate_probe(period_seconds, timeout_seconds, failure_threshold):
    if timeout_seconds > period_seconds:
        raise ReleaseError(
            f"timeoutSeconds ({timeout_seconds}) cannot exceed periodSeconds ({period_seconds}); lower the timeout"
        )
    window = failure_threshold * period_seconds
    if window > 600:
        raise ReleaseError(
            f"startup window {window}s is over the 600s limit; lower failureThreshold or periodSeconds"
        )
    return window


class Service:
    def __init__(self, name, registry, accessible_secrets=()):
        self.name = name
        self.registry = registry
        self._accessible = set(accessible_secrets)
        self._revisions = {}      # name -> Revision, in creation order
        self._traffic = {}
        self._pinned = False
        self._count = 0
        self.tags = {}

    @property
    def latest(self):
        return list(self._revisions)[-1] if self._revisions else None

    # ---- creating revisions -------------------------------------------------
    def _create(self, digest, env, secrets, no_traffic, tag, revision_suffix, startup_probe):
        env = dict(env or {})
        secrets = dict(secrets or {})
        # all checks first, so a refusal changes no state
        validate_env_names(env)
        for key, (secret_name, version) in secrets.items():
            if version == "latest":
                raise ReleaseError(f"secret for {key} uses 'latest'; pin a version number")
            if secret_name not in self._accessible:
                raise ReleaseError(
                    f"service identity cannot read secret {secret_name!r}; grant secretAccessor to the service account"
                )
        if tag is not None and (not tag or tag != tag.lower()):
            raise ReleaseError(f"tag {tag!r} must be non-empty and lowercase")
        number = self._count + 1
        name = f"{self.name}-{revision_suffix}" if revision_suffix else f"{self.name}-{number:05d}"
        if name in self._revisions:
            raise ReleaseError(f"revision {name!r} already exists; choose another suffix")

        # commit
        revision = Revision(name, digest, MappingProxyType(env), MappingProxyType(secrets), True)
        if startup_probe is not None and not startup_probe(revision):
            revision = replace(revision, ready=False)
        self._count = number
        self._revisions[name] = revision
        if tag is not None:
            self.tags[tag] = name
        if not revision.ready:
            raise StartupProbeFailed(f"{name} failed its startup probe; it receives no traffic")
        if not self._traffic:
            self._traffic = {name: 100}   # first ready revision: nothing is routed yet
        elif not no_traffic and not self._pinned:
            self._traffic = {name: 100}
        return name

    def deploy(self, image, env=None, secrets=None, no_traffic=False, tag=None,
               revision_suffix=None, startup_probe=None):
        if image not in self.registry:
            raise ReleaseError(f"unknown image {image!r}; push it to the registry first")
        digest = self.registry[image]  # resolved now, so the revision keeps this exact image
        return self._create(digest, env, secrets, no_traffic, tag, revision_suffix, startup_probe)

    def _base(self):
        if self.latest is None:
            raise ReleaseError("no revision exists yet; deploy first")
        return self._revisions[self.latest]

    def update_env(self, changes, no_traffic=False):
        base = self._base()
        env = {**base.env, **changes}
        return self._create(base.digest, env, base.secrets, no_traffic, None, None, None)

    def set_env(self, values, no_traffic=False):
        base = self._base()
        return self._create(base.digest, dict(values), base.secrets, no_traffic, None, None, None)

    # ---- traffic -------------------------------------------------------------
    def update_traffic(self, split):
        for name, percent in split.items():
            if name not in self._revisions:
                raise ReleaseError(f"unknown revision {name!r}")
            if not isinstance(percent, int) or percent < 0:
                raise ReleaseError(f"percentage for {name} must be a whole number, 0 or more")
            if percent > 0 and not self._revisions[name].ready:
                raise ReleaseError(f"{name} is not ready and cannot receive traffic")
        if sum(split.values()) != 100:
            raise ReleaseError(f"percentages add up to {sum(split.values())}, not 100")
        self._traffic = {n: p for n, p in split.items() if p > 0}
        self._pinned = True

    def to_latest(self):
        latest = self.latest
        if latest is None or not self._revisions[latest].ready:
            raise ReleaseError("latest revision is missing or not ready; fix it or roll back instead")
        self._traffic = {latest: 100}
        self._pinned = False

    def traffic(self):
        return dict(self._traffic)

    # ---- reading and cleaning up --------------------------------------------
    def revision(self, name):
        if name not in self._revisions:
            raise ReleaseError(f"unknown revision {name!r}")
        return self._revisions[name]

    def revisions(self):
        return list(self._revisions)

    def delete_revision(self, name):
        self.revision(name)
        if name in self._traffic:
            raise ReleaseError(f"{name} is receiving traffic; move traffic away first")
        if len(self._revisions) == 1:
            raise ReleaseError("cannot delete the only revision of a service")
        if name == self.latest:
            raise ReleaseError("cannot delete the latest revision")
        del self._revisions[name]
        self.tags = {t: r for t, r in self.tags.items() if r != name}

    def remove_tag(self, tag):
        self.tags.pop(tag, None)
```

### Why these decisions

- **One private `_create`.** Three public methods share the same rules (lesson 3.2: any configuration change is a new revision). A bug fixed once is fixed for all three.
- **Checks before commit.** A refused deploy leaves no revision and does not move the counter. This is rule 7. Without it, a rejected secret would leave a half-made revision in your list during an incident.
- **Digest resolved at deploy time, in `deploy` only.** `update_env` reuses `base.digest`. So a moved tag changes only future deploys, and an env change never silently picks up a new image. This is lesson 3.2: the tag is a label that moves, the digest is the image.
- **`MappingProxyType` and a frozen dataclass.** "Each revision is immutable" is enforced by the type, not by good behaviour. Rollback only works because the old revision cannot have changed.
- **`secrets` holds `(name, version)` references.** No value is ever stored or printed. A `repr()` of a revision cannot leak a key.
- **`latest` is refused for env-var secrets.** Lesson 3.4: two instances of one revision could hold different keys.
- **A not-ready revision is kept, not deleted.** You want it for diagnosis (`revisions describe` in the lab). It never gets traffic because both `_create` and `update_traffic` refuse to route to it. The simulator does not know what Cloud Run does here; the lab step B5 asks you to observe that, and the model is only our choice.
- **"First ready revision" means "no traffic assigned yet", not "only revision".** The test is `if not self._traffic`. If the first revision fails its probe it is kept but not ready, so a later ready revision is not the only revision. A length test (`len(self._revisions) == 1`) would then leave the service with no routing at all, even when that later revision is deployed with `no_traffic=True`. The checker does not cover this. Rubric Q10 asks you to write that case yourself.
- **`_pinned`.** This one flag is the whole "splits persist" behaviour. `update_traffic` sets it, `to_latest` clears it. Without it, a fix deployed after a rollback would take 100% of traffic with no gradual step, or the opposite surprise would be hidden.
- **Rollback is not a method.** It is `update_traffic({good: 100})`. Adding a separate `rollback` would hide that it is only a routing change that does not re-run health checks.
- **Whole-number percentages.** The simulator accepts integers only. That is our simplification.
- **`to_latest` refuses a not-ready latest revision.** Otherwise "return to normal routing" could send all traffic to a revision that never started.

What the model does not show: a real in-flight request, a secret that was revoked after the revision was created, or what the real host does on a startup failure. Rollback to a revision whose secret version is revoked would pass in this model and fail on a real host (lesson 6, Secrets).

---

## Part A2 — Exercise Part 2: `deploy_planner.py` (added 2026-11, deepening)

Run offline on 2026-11-27 with check_planner.py: 23/23 PASS (see code-check.md). The cloud behaviour it models was not run. Learning prototype.

```python
VALID_INGRESS = {"all", "internal", "internal-and-cloud-load-balancing"}
# Ranges from lesson 3.9 (startup 1-600, readiness 1-300, liveness up to 3600).
PROBE_LIMITS = {"startup": (1, 600), "readiness": (1, 300), "liveness": (1, 3600)}


def find_problems(spec):
    found = []

    def add(code, message):
        found.append(f"{code}: {message}")

    for kind, (low, high) in PROBE_LIMITS.items():
        probe = spec.get(kind)
        if not probe:
            continue
        if not (low <= probe["period"] <= high and low <= probe["timeout"] <= high):
            add("PROBE_RANGE", f"{kind} period and timeout must each be {low} to {high} seconds; change them")
        # Lesson 3.6 states this for probes in general; we apply it to all three.
        if probe["timeout"] > probe["period"]:
            add("PROBE_TIMEOUT", f"{kind} timeout {probe['timeout']}s is above its period {probe['period']}s; lower the timeout")

    startup = spec.get("startup")
    if startup:
        window = startup["period"] * startup["failure_threshold"]
        if window > 600:
            add("STARTUP_WINDOW", f"startup window {window}s is over 600s; lower failure_threshold or period")

    liveness = spec.get("liveness")
    if liveness and liveness.get("checks_dependencies"):
        add("LIVENESS_DEPENDS", "liveness checks a dependency, so an outage would kill every instance; "
            "check only that the process is alive and move dependency checks to readiness")

    if spec["request_timeout_s"] > 3600:
        add("TIMEOUT_RANGE", "request timeout is above 3600s; lower it or make the job async")
    if spec["request_timeout_s"] <= spec["longest_run_s"]:
        add("TIMEOUT_SHORT", f"timeout {spec['request_timeout_s']}s is not above the longest run "
            f"{spec['longest_run_s']}s; callers get a 504 while the instance keeps working. Raise --timeout or go async")
    if spec["concurrency"] > 1000:
        add("CONCURRENCY_RANGE", "concurrency is above the 1000 maximum; lower it")
    if spec["background_work"] and spec["cpu_throttling"]:
        add("CPU_BACKGROUND", "work after the reply gets no CPU with request-based billing; "
            "use --no-cpu-throttling or move the work to a queue")
    if spec["allow_unauthenticated"]:
        add("PUBLIC_MCP", "the service is public; deploy with --no-allow-unauthenticated")
    if spec["ingress"] not in VALID_INGRESS:
        add("INGRESS_VALUE", f"ingress {spec['ingress']!r} is not one of {sorted(VALID_INGRESS)}")
    if spec["mcp_stateful"] and spec["session_store"] != "external":
        add("SESSION_IN_MEMORY", "session state is only in instance memory; make the server stateless "
            "or keep state in an external store keyed by the session id")

    for env_name, version in spec["secrets"].items():
        if version == "latest":
            add("SECRET_LATEST", f"secret for {env_name} uses latest; pin a version number")

    if spec["model_id_in"] == "external":
        add("MODEL_OUTSIDE_REVISION", "the model ID is read from outside the revision, so a rollback will not restore it; put it in the image or env")
    if spec["prompt_in"] == "external":
        add("PROMPT_OUTSIDE_REVISION", "the prompt is read from outside the revision, so a rollback will not restore it; ship it in the image or env")
    if spec["default_url_disabled"] and spec["uses_scheduler"]:
        add("DEFAULT_URL_SCHEDULER", "schedulers and queues call the run.app URL; restore it or move them to a custom URL first")

    ci = spec.get("ci")
    if ci:
        if ci["uses_key_file"]:
            add("CI_KEY_FILE", "a long-lived key file is in use; use Workload Identity Federation instead")
        elif not ci["id_token_write"]:
            add("CI_NO_ID_TOKEN", "the job lacks id-token: write, so federation cannot work")
        if not ci["attribute_condition"]:
            add("CI_NO_ATTRIBUTE_CONDITION", "add an attribute condition to restrict who can enter the pool")
        if not ci["no_traffic"]:
            add("CI_NO_GATE", "deploy with no_traffic: true and move traffic in a gated second job")
    return found
```

### Why these decisions

- **`add(code, message)` and a flat list of `if`s.** Every rule is independent, so a reviewer sees all problems in one run, not the first one only. The "two faults are both reported" case needs this.
- **Probe limits in a dict, one loop.** The range and timeout rules are written once for three probes. A new probe kind is one dict entry. The ranges are the lesson's (3.9); the per-probe "timeout not above period" is the lesson's rule for probes in general, applied to all three. The comment says so.
- **`.get` for optional keys, direct indexing for required ones.** A missing `readiness` is allowed (the lesson says probes are optional). A missing `request_timeout_s` is a bug in the caller and should fail loudly with `KeyError`.
- **`TIMEOUT_SHORT` uses "at or below".** A run as long as the timeout is a race. The lesson (3.10) says to set `--timeout` above the longest run.
- **`SESSION_IN_MEMORY` tests `!= "external"`.** `None` with a stateful server is as bad as `"memory"`: nothing outside the instance holds the state.
- **`CI_NO_ID_TOKEN` is an `elif` after `CI_KEY_FILE`.** If a key file is used, the missing token is not the main problem, so one finding is reported. The checker case for `uses_key_file` expects exactly `CI_KEY_FILE`.
- **Messages name the fix.** "`SECRET_LATEST`" alone would send the reviewer to the lesson. The message says "pin a version number".
- **No secret values.** The spec holds version strings, and the messages print the env var name and the version only.
- **The function only reads `spec`.** The checker compares the spec before and after, which is how a hidden mutation would show.

**What the planner does not know** (and must not pretend to): whether a streamed long call survives on Cloud Run (the timeout page is silent), whether Cloud Run passes `Authorization` on to your container when the ID token travels in `X-Serverless-Authorization` (the service-to-service page says only the latter is checked when both are sent; lab Step B6c tests the rest), or what a failed-startup deploy does to traffic beyond "the revision gets no traffic". Those stay "check in the lab".

---

## Part B — Debug task

### Fault 1: loopback address and hard-coded port (common mistake 1)

**Cause:** the last lines of `server.py`:

```python
server = HTTPServer(("127.0.0.1", 8000), Handler)
```

**Which idea it breaks:** the container contract (lesson 3.1). The container must listen on `0.0.0.0`, and the port comes from `PORT` (default 8080), or you pass `--port` so that it matches. On the laptop, `127.0.0.1` is the same machine as the client, so it works. Inside a container, `127.0.0.1` is the container's own loopback, so traffic from outside never arrives.

**Fix:**

```python
port = int(os.environ.get("PORT", "8080"))
server = HTTPServer(("0.0.0.0", port), Handler)
print(f"listening on 0.0.0.0:{port}", flush=True)
```

**Alternative:** keep a fixed port and add `--port 8000` to the deploy. Reading `PORT` is more robust, since the host supplies it.

**Prove it:** start the container with the port published and call `/health` from the host. On Cloud Run, the revision becomes ready.

### Fault 2: `--set-env-vars` used to change one value (common mistake 3)

**Cause:** the second deploy in `deploy.sh`:

```bash
--set-env-vars "LOG_LEVEL=debug"
```

**Which idea it breaks:** lesson 3.3. `--set-env-vars` is destructive: it deletes previously set variables that are not in the new list. `MCP_SERVER_URL` was set by release 1 and is not in release 2's list, so it is gone. Any configuration change makes a new revision, so release 2 was a new revision with the variable missing.

**Fix:**

```bash
--update-env-vars "LOG_LEVEL=debug"
```

`--update-env-vars` adds or changes without removing others.

**Prove it:** after the deploy, run `gcloud run revisions describe REVISION --region REGION` and check that both `MCP_SERVER_URL` and `LOG_LEVEL` are listed. Then call `/ask`.

**Restoring service while the fault is live.** The fastest safe action is a rollback to the last good revision, the one from release 1:

```bash
gcloud run services update-traffic notes-agent --region REGION --to-revisions GOOD_REVISION=100
```

The good revision's name comes from `gcloud run revisions list` (and is why you record it before each deploy). Afterwards:

- Call `/ask` yourself. Rollback does not re-run health checks or verify external dependencies, and in-flight requests may still reach the bad revision for a short time.
- Deploy the fix (`--update-env-vars`). Traffic is now pinned to the old revision, so the fix gets none by itself. Move it on purpose, with `--no-traffic`, a tagged test, and then a percentage, or use `--to-latest` at the end.
- Rollback undoes nothing that the bad revision already did. Check whether any request in the bad window failed in a way that needs follow-up.

### Fault 3: a health check that always says yes (common mistake 9)

**Cause:** the `/health` branch:

```python
if self.path == "/health":
    self._send(200, {"status": "ok"})
```

**Which idea it breaks:** lesson 3.6. A health check should test something meaningful, and fail when the service cannot do its job. This one proves only that the process answers. A revision with missing settings, or with the tool server down, passes it and receives traffic.

**Fix:** check the required setting, and that the tool server is reachable. Return `503` when something is wrong. Do not call the model.

```python
import urllib.request


def mcp_reachable():
    if not MCP_SERVER_URL:
        return False
    try:
        with urllib.request.urlopen(MCP_SERVER_URL.rstrip("/") + "/health", timeout=2) as r:
            return r.status == 200
    except Exception:
        return False

# inside do_GET:
if self.path == "/health":
    missing = [] if MCP_SERVER_URL else ["MCP_SERVER_URL"]
    reachable = mcp_reachable()
    ok = not missing and reachable
    self._send(200 if ok else 503, {"missing_settings": missing, "mcp_reachable": reachable})
```

Setting names are reported. Values never are.

**Prove it:** start the service without `MCP_SERVER_URL` and see `503`. With a reachable tool server and the setting present, see `200`. On Cloud Run, deploy a revision with a setting missing and with `--no-traffic`, and see that it does not become ready.

**Keep it honest:** the probe's `timeoutSeconds` defaults to 1 second, and the new check can take up to 2 seconds when the tool server is slow. Set `timeoutSeconds` high enough (the lesson design used 5, with `periodSeconds` 10; the timeout cannot exceed the period). A check that is too slow or too strict can fail a healthy container. And even this check does not test a single tool call. Only real traffic (a gradual rollout) exposes that class of fault, as in lab step 7.

### Fault 4: request timeout shorter than the longest run (common mistake 18) (added 2026-11, deepening)

**Cause:** the last flag of `long_runs.sh`:

```bash
--timeout=600
```

**Which idea it breaks:** lesson 3.10. The request timeout is 600 seconds, and the longest run is 720. When the timeout fires, Cloud Run closes the connection and returns an HTTP 504. The page also says the instance keeps running and may keep processing the aborted request. That is the symptom: the caller sees an error, the logs show the loop still going, and the model calls (which cost money) continue for nobody.

**Fix:** set the timeout above the longest expected run, within the limit of 60 minutes:

```bash
--timeout=900
```

(`900` is our choice: 720 plus room. Pick your own from measured runs.) For work that may take much longer, do not raise the timeout toward 60 minutes. Make the job async and let the caller poll or be called back. The page advises clients that tolerate reconnecting for timeouts over 15 minutes.

**Prove it:** run a request that takes about 11 minutes against a test revision (`--no-traffic --tag`) and see a normal reply, not a 504. Run `gcloud run revisions describe REVISION --region REGION` and read the timeout.

**Keep it honest:** a longer timeout only moves the cliff. Streaming and SSE behaviour on Cloud Run is not verified in this lesson, so do not assume a long streamed call survives. Test it.

### Things that were deliberately not faults

- `--update-env-vars` in `long_runs.sh` is correct. It adds or changes `LOG_LEVEL` without deleting `MCP_SERVER_URL`.
- `--no-allow-unauthenticated` is correct. The service stays private.
- `--update-secrets=ANTHROPIC_API_KEY=notes-api-key:1` pins version 1 and keeps the key out of the files.
- The service account is set explicitly.

---

## Part C — Answers to the lab "Try" prompts (added 2026-11, deepening)

Not run by the content team. These were worked out by hand from the code in lab Part C.

**C1, `success_threshold=1`.** Recovery needs one good check. Tick 4 is still the drop (three failures in a row). Tick 5 is good, so the instance is back at tick 5. Tick 6 is a failure, but only one in a row, so it stays in. Ticks 7 to 9 serve. The states are: ticks 1 to 3 serving, tick 4 out of rotation, ticks 5 to 9 serving. The point: a low success threshold lets a flapping instance rejoin quickly. The documented default is 2.

**C2, canary share.** If the service receives 400 requests in a window and the canary gets about 10%, about 40 requests reach it. That is below `min_requests=50`, so the gate says `wait` for that window. Either lengthen the window, raise the canary share, or lower the minimum. What to measure: requests to the new revision (not the whole service), and its error count, over the same window. A minimum that is never reached means the gate never decides.

**C3, re-initialize once.** With round-robin routing and per-instance memory, the trace is: `initialize` on A gives `sess-1`. The call goes to B and gets `404`. The client re-initializes: that goes to A and gives `sess-2`. The resent call goes to B and gets `404` again. The next call goes to A and works, then the next one goes to B and fails the same way. A re-initialize alone does not help, because the new session again lives on one instance and the next request may go to another. Design for it: stateless server, or an external store keyed by the session id, with the client's re-initialize on 404 as the safety net, not the plan. (Content team's reasoning from the spec and the SDK page; the spec does not mention load balancers.)

**C4, prompt in `env`.** Add `"PROMPT_FILE": "careful.txt"` to `agent-v1` env and `"PROMPT_FILE": "terse.txt"` to `agent-v2` env, and print `rev['env']['PROMPT_FILE']` instead of the external prompt. The last line then shows `careful.txt`. The prompt now travels with the revision, so one traffic switch reverts the model, the secret version and the prompt together. The cost: changing the prompt now needs a deploy, which is the point.

**C5.** Answered in the lab text: the lint catches omissions in the workflow file only. The attribute condition belongs to the pool setup, so a workflow lint cannot check it.
