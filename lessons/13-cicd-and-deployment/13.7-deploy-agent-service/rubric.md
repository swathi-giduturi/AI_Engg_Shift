# 13.7 Rubric — grade your own exercise

Use this on your `release_sim.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of checker output that proves it. If you cannot point at one, the item is not met.

**Outcome check.** This rubric grades the simulator only. The topic outcome, "deploy an agent and a remote MCP server to a hosted environment and roll back a bad release", is demonstrated only by lab Part B. Passing every item below with Part B skipped leaves the outcome **not met**. Record that as a gap in your progress file. Part B evidence to keep: the `gcloud run revisions list` output, the status codes from steps B1 and B1b, the `describe` output showing the split, and the 20-request counts from B3 and B4.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_release.py` runs to the end and prints `ALL PASS` | Run it |
| M2 | A revision is never edited: `Revision` is frozen and `env` and `secrets` are read-only | Checks in section 2 of the checker; read your dataclass |
| M3 | The image tag is resolved to a digest at deploy time, and `update_env` and `set_env` reuse the latest revision's digest | "old revision keeps its digest"; read `update_env` |
| M4 | `update_env` keeps other variables and `set_env` replaces all | Section 3 of the checker |
| M5 | A refused deploy creates no revision and does not move the counter | "failed deploy made no revision" and "refused ... made no revision" |
| M6 | Secrets are pinned: `"latest"` is refused, and an unreadable secret is refused | Section 4 |
| M7 | Traffic splits persist after `update_traffic`; a fix deployed after a rollback gets 0% until `to_latest` | Section 1: "splits persist" |
| M8 | A rollback is `update_traffic({good: 100})` and the bad revision remains | Section 1 |
| M9 | A revision that failed its startup probe is kept, is not ready, and can never receive traffic | Section 5 |
| M10 | Delete refuses a revision with traffic, the only revision, and the latest revision | Section 7 |
| M11 | No secret value is stored, printed or put in an error message | Read every `raise` and every `print`. Only names and versions appear |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One creation path | `deploy`, `update_env` and `set_env` share one method that holds all the checks |
| Q2 | Checks before commit | Every refusal happens before any state changes |
| Q3 | Error messages | Each says what was wrong and what to do next. None is just "invalid" or "error" |
| Q4 | Probe validation | `validate_probe` enforces both limits and returns the window |
| Q5 | Env name rules | All four refusals (empty, `=`, `X_GOOGLE_`, `PORT`) in one function used by every path |
| Q6 | Tag rules | Lowercase enforced, and deleting a revision removes its tags |
| Q7 | Traffic validation | Whole numbers, non-negative, sum 100, known and ready revisions, in one method |
| Q8 | Naming | Names follow rule 6, and the suffix path refuses duplicates |
| Q9 | Readability | No method longer than one screen. Names say what they do |
| Q10 | Your own tests | You added at least two checks of your own that the given checker does not cover (for example `to_latest` with a not-ready latest revision, or this one: the first revision fails its startup probe, then a ready revision is deployed with `no_traffic=True`. It must get 100%, because no ready revision has received traffic yet. A test of "only one revision exists" gets this wrong) |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.2, 3.3 and 3.7, then redo the zeros.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Do the three revision-creating methods repeat the same checks? A rule changed in one place and not the others is how a real deploy script drifts.
- Is the "pinned" state one flag, or is it inferred from the traffic dict? Inferring it breaks when a split happens to be 100% on the latest revision.
- Does the model say clearly what it does not simulate (in-flight requests, a secret revoked later, host behaviour on a failed start)? Say it in a comment or in your notes.
- Could a caller put the service into a state the real host would not allow (for example traffic to a deleted revision)? Check `delete_revision` against `traffic()`.
- Is rollback a special code path? It should not be. It is one routing change.

### Code

- A check that runs after a state change, so a refusal leaves a half-made revision.
- The registry looked up at read time instead of deploy time, so an old revision changes its digest when a tag moves.
- A mutable default argument (`env={}`) shared between calls.
- `env` stored as the caller's own dict. The caller can then edit a "frozen" revision. Copy it, then wrap it.
- Traffic percentages stored as floats, or a sum check that allows 99.99.
- `latest` computed in a way that breaks after a deletion.
- A revision counter that moves on a refused deploy, giving gaps in the names.
- "First ready revision gets 100%" written as `len(revisions) == 1`. If the first revision failed its probe, the next ready one is not the only one, and the service ends with no routing. Test "no traffic assigned yet" instead.

### Security

- A secret value stored anywhere in the model. The design only needs references.
- `latest` accepted for a secret. Two instances of one revision could then run with different keys.
- An unreadable secret accepted, which only fails when the instance starts.
- A name check missing on one of the three creation paths, so `PORT` can be set through `update_env`.
- An error message that echoes a value the caller passed in. Names are fine. Values are not.
- Anything that makes "public" the easy default. The real deploy flag to prefer is `--no-allow-unauthenticated`. Write down where your own lab commands used it.

### Performance (cost and speed)

- Revisions are cheap to keep but not free. Did you say when old revisions get cleaned up (the limit is 1000 per service, and the oldest are then deleted automatically)? A model without a cap hides that.
- Tags left behind. Tagged revisions can add cost through revision-level minimum instances. Does your cleanup path remove them?
- `list(self._revisions)[-1]` is fine at this size. Say what you would change if a service had a thousand revisions.
- In the real world: a health check that calls the model costs money on every probe. Did your own design notes keep the model out of the check?
- A startup window near 600 seconds slows every failed release by that long. Did you choose a window that fits the real start time?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_release.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---

## 5. Part 2 rubric: `deploy_planner.py` (added 2026-11, deepening)

Grade your `deploy_planner.py` from exercise Part 2 the same way: point at a line of code or a line of checker output for each item.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| P1 | `check_planner.py` runs to the end and prints `ALL PASS` | Run it |
| P2 | Every one of the 19 codes in the table is produced, and only when its rule applies | The per-code checker cases |
| P3 | A good plan returns `[]` and a missing optional probe or `ci` block does not crash | "good plan" and "readiness probe is optional" cases |
| P4 | `find_problems` never changes `spec` | The checker's untouched comparison; read your code for `=`, `.pop` and `.update` on the spec |
| P5 | Several faults in one plan are all reported | "two faults are both reported" |
| P6 | No secret value is read, stored or printed; messages carry env var names and version strings only | Read every `add(...)` call |
| P7 | Every message says what to change | Read each message: "pin a version number" passes, "bad secret" fails |

### Quality items

Score each 0, 1 or 2. Maximum 16.

| # | Item | What "fully" looks like |
|---|---|---|
| P8 | Data-driven probe rules | Ranges in one dict and one loop, not three copies of the same `if` |
| P9 | Rule structure | One `add` helper, one `if` per rule, no deep nesting |
| P10 | Honest comments | A comment says where you applied a lesson rule beyond the probe it was stated for |
| P11 | Required versus optional keys | `.get` for optional blocks, direct indexing for always-present keys |
| P12 | Messages | Each message names the setting and the fix, with the number involved where there is one |
| P13 | Limits as named constants | `600`, `3600` and `1000` are not scattered as bare numbers with no name or comment |
| P14 | Your own tests | At least two cases the checker lacks (for example `STARTUP_WINDOW` exactly at 600, which must pass, or a stateful server with `session_store` of `None`) |
| P15 | Restraint | No rule for a fact the lesson marks unverified (streaming limits, whether Cloud Run forwards `Authorization` to the container, the previous revision serving after a failed startup) |

Reading your score: 13 to 16 with all must-haves is strong. 9 to 12: fix the zeros. 8 or below: re-read lesson sections 3.9 to 3.14 and redo the zeros.

### Gaps to look for

**Architecture**

- Are rules and data mixed? A table of limits is easier to change than limits inside `if` lines.
- Does the planner say what it cannot judge? It sees a dict, not a service. A plan can pass and still fail on the host (a probe that checks the wrong thing, a revoked secret version).
- Is there any rule that needs a measurement (concurrency, timeout, minimum instances) that you filled with a guess? Note where a real team would measure.
- Rollback scope: does your model of "what a rollback restores" match lesson 3.12? Env vars and pinned secret versions yes. Prompts and schemas outside the revision no.

**Code**

- `spec["x"]` on an optional key (a `KeyError` on a plan with no `ci` block).
- Mutating the input, or using a mutable default.
- Two rules that both fire for one fault, so the checker's exact-set cases fail (for example `CI_KEY_FILE` and `CI_NO_ID_TOKEN` together).
- `>` where the rule says "at or below", or the other way round, at the boundary values.
- A message built from a value that could be a secret.

**Security**

- Do the rules cover the dangerous defaults: public service, `latest` secrets, key files in CI, a pool with no attribute condition, and a liveness check that turns an outage into a bigger one?
- Is `PUBLIC_MCP` easy to bypass? A plan with `ingress: all` and `allow_unauthenticated: False` still lets the internet reach the host's door. Say what each setting protects.
- Does the planner treat `uses_key_file` as a hard stop, not a warning?
- Does anything print a secret value, even in a test of your own?

**Performance (cost and speed)**

- Readiness and liveness probes are billed for CPU and memory, and CPU is always allocated while they run. A probe period of 1 second on many instances costs money. Does your planner say anything about very short periods? (The lesson gives no cut-off, so a warning must be marked as your own advice.)
- A timeout far above the longest run keeps a runaway request running and spending longer. A timeout below it causes 504s and wasted work. Which does your rule prevent?
- A minimum instance removes cold starts at a cost. Where would you record that trade-off in a plan?
- Concurrency above what memory per conversation allows causes out-of-memory kills. The planner only checks the 1000 ceiling. Say what a real check would need to measure.
