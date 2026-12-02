# 13.3 Rubric — grade your own exercise

Use this on your `notes-stack/` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point to the file and line, or to the command output, that proves it. If you cannot point to one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | One `docker compose up` builds both images, starts `notes`, waits for it, then starts `runner` | Run it from a clean `down` |
| M2 | `notes` serves Streamable HTTP through an ASGI `app` run by `uvicorn` with `--host 0.0.0.0` | Read the `CMD`; check 3 |
| M3 | The allowlist contains the exact service name and its `:*` form | Probe prints non-421; `PROBE_HOST=evil.example` prints 421 |
| M4 | `runner` reaches `notes` by service name and container port, set through `MCP_URL`, not written in the code | Read `runner.py` and `compose.yaml` |
| M5 | `notes` has no `ports:` entry | Read `compose.yaml`; host `curl` fails |
| M6 | The readiness check makes an HTTP request, and `runner` has `condition: service_healthy` | Check 2: pointing the check at port 9999 stops `runner` |
| M7 | A missing or empty key stops `docker compose up` before any container starts, and the key goes only to `runner` | Check 1 |
| M8 | `MAX_NOTE_CHARS` and `MAX_TURNS` have defaults, can be overridden, and each reaches only its own service | Check 4 |
| M9 | `add_note` refuses empty text and too-long text; `count_notes` works | Check 6 |
| M10 | `runner` exits 1 if a server is `failed` or `needs-auth`, or the run is not a success, or it raises; exits 0 on success. `pending` is a warning, not a failure | Check 5, check 6, `echo $?` |
| M11 | No secret in any file, `ENV` line, image layer or pasted command. `.env` is in `.gitignore` and both `.dockerignore` files. `.env.example` has names only | Read all files; search for any part of your key without typing the key into a command |
| M12 | Both versions are pinned | Read both `requirements.txt` |
| M13 | `notes` runs as non-root; `runner` has the comment explaining why it does not | Read both Dockerfiles |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Readiness depth | The check passes on any HTTP status and fails only on no connection, and you can say what it still cannot detect (wrong bind address) |
| Q2 | Restart policy | `unless-stopped` on `notes`, default on `runner`, and you can say why |
| Q3 | Error messages | Tool errors and runner errors say what went wrong and what to try next |
| Q4 | Fail early | A bad `MAX_NOTE_CHARS` stops the server at start; missing env vars raise at once |
| Q5 | Least privilege | Each variable appears only in the service that needs it |
| Q6 | No-model route | `probe.py` proves networking and the Host check with no API call |
| Q7 | Logging hygiene | The runner never prints the key, its environment, or exception text that could hold values |
| Q8 | Image hygiene | `--no-cache-dir`, `.dockerignore`, requirements copied before the code so the install layer caches |
| Q9 | Config files | `.env.example` is complete and matches every variable the compose file reads |
| Q10 | Notes | You wrote down the observed output of each check, including any place where it differed from the lesson |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 1b. Part B must-have items (added 2026-11, deepening)

All must be met for Part B of the exercise.

| # | Item | How to prove it |
|---|---|---|
| MB1 | `notes/Dockerfile` is multi-stage with named stages `builder` and `final`, install before `COPY . .`, UID and GID 1000, `USER`, exec-form `CMD`, and a comment on digest pinning | `tools/dockerlint.py` prints 0 errors; both builds succeed; `imports ok` prints |
| MB2 | `ticker` stops on `SIGTERM`, prints the goodbye line and exits 0; it has a `debug` profile and does not start with plain `up` | Check 3 timing, last log line and exit code |
| MB3 | The shell-form variant of `ticker` shows the unclean stop, and you predicted it before running | Check 4 notes |
| MB4 | `compose.hardened.yaml` has every listed control for `notes` and the listed ones for `runner`, no `read_only` on `runner`, no `ports:` | `docker inspect` output matches your values; `notes` healthy |
| MB5 | `sbomcheck.py` prints exactly the three outputs and the exit codes 0, 1, 2, and never a traceback | Check 6, including `{"packages": 5}` and `not json` |
| MB6 | The workflow pushes only when the event is not a pull request, has read-only contents permission and no token text | Check 8 list |

---

## 2b. Part B quality items (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Cache order proven | You broke the order, saw the checker flag it, and can say which steps rebuild after a one-line edit |
| QB2 | Signal path understood | You can explain why exec form gets `SIGTERM`, why the shell form waits for the grace period, and what `init: true` would change |
| QB3 | Hardening verified | You read the applied values back with `docker inspect` and did not trust the YAML |
| QB4 | One control at a time | You noted which write each control broke, or that none did |
| QB5 | Gate exit codes | `sbomcheck.py` separates "denied" (1) from "unreadable" (2), so a broken gate cannot pass |
| QB6 | Gate limits | You can say what a name check cannot see (versions, vulnerabilities) and what a scanner adds |
| QB7 | Pull-request safety | You can explain why login and push share the pull-request test |
| QB8 | Honesty about unverified items | Your notes separate what you ran from what you assumed (for example the virtual environment copy, the Compose log-option form) |
| QB9 | Least surprise in the override | Single values, sequences and mappings merge as you expected; you checked with filtered `docker compose config` |
| QB10 | Notes | You wrote down each observed output and every place it differed from the prediction |

**Reading your Part B score:** 16 to 20 with all Part B must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo lesson sections 3.11 to 3.21 first.

---

## 3. Gaps to look for

### Architecture

- Did you start with `ports:` on `notes` "to test it"? That publishes an unauthenticated server. Use `run --rm` and the probe from inside the network instead.
- Is the server's state in memory only? Fine here, but can you say what is lost on restart, and when a volume would be needed?
- Does the runner's "success" mean the task worked, or only that nothing raised? A failed server connection is silent unless you check `init`.
- Would a second consumer of `notes` work without changes? That is the reason for choosing HTTP over stdio. Can you say when stdio in one container would have been simpler?

### Code

- Is the allowlist `["notes"]` only, or does it name a service that does not exist?
- Does `runner.py` read the shape of the `init` list from a real run, or assume it? Show the printed line.
- Is `MAX_TURNS` converted to an integer? An environment variable is always a string.
- Does any path return exit code 0 after an error (for example an error result that is printed and then ignored)?
- Does the healthcheck swallow connection errors by catching too much (`except Exception`)? That would make a dead server look healthy.

### Security

- Any real key in `compose.yaml`, a Dockerfile, `.env.example`, a shell history line or a pasted log? If yes, rotate it (topic 1.6).
- Did you run `docker compose config` unfiltered and share the output? It can include the key.
- `.env` listed in all three ignore files (`.gitignore` and both `.dockerignore`)?
- Is the key passed to `notes`, which never needs it?
- You used `environment:` for the key. Can you state the exposure risk the Compose docs describe, and what the alternatives cost (file secrets need extra work for the SDK; a proxy is one more service)?

### Performance

- Is the dependency install layer before `COPY . .`, so that a code change does not reinstall packages?
- Is there a `start_period` and sensible `interval` so that readiness is detected quickly without hammering the server?
- Does the one-shot runner exit when done, so it does not hold resources or restart and spend again?
- Does `MAX_TURNS` bound the cost of one run? What happens in your code when it is hit?
- Did you compare your container sizing with the hosting page's starting point (1 GiB RAM, 5 GiB disk, 1 CPU) and note that the model tokens, not the container, are the main cost?

### Part B gaps (added 2026-11, deepening)

**Architecture**

- Did you put `ports:` in the base file "for testing"? An override cannot remove it, because sequences are joined.
- Does your hardening apply to both services, or only to the one that was easy? The runner is the one that holds the key.
- Is the debug tool (`ticker`, the probe) in a profile, or does it start every time?
- Can you say what the hardened container still shares with the host (the kernel), and why that makes it better than a default container but not a virtual machine?

**Code**

- Does `ticker.py` do real work inside the signal handler, or only set a flag?
- Does `sbomcheck.py` have a bare `except:` or catch so much that a real bug looks like "cannot read"? Does it exit 0 when the file is missing?
- Is the `CMD` in every Dockerfile in exec form, and does the checker agree?
- Did you rely on the lab's linter as proof? It checks text only.

**Security**

- Any `ARG` or `ENV` with a key name, even a fake one left over from Lab Step 15?
- Does the workflow log in or push on `pull_request`? Is any token written as text, or is it a `secrets.` reference?
- Is `.env` still in every ignore file after the multi-stage change? Does the final stage copy only what it needs?
- Did you use `deploy.resources` and assume it works? The lesson could not confirm plain Compose applies it; you must read the values back.
- Did you claim the API key can come from a Compose secret file with a `*_FILE` variable? No such variable is documented for the key.

**Performance**

- After a one-line edit, which steps does your build rebuild? Only `COPY . .` and later ones should.
- Is a shell-form `CMD` costing 10 seconds on every stop, in a pipeline that stops containers often?
- Is log rotation set on the long-running service, or can its log file grow without limit?
- Did you set the runner's memory below the hosting page's 1 GiB starting size without measuring?
