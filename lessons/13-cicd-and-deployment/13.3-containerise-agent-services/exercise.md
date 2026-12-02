Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.3 Exercise — package a notes service and its agent

The expected outputs below (for example the `sbomcheck` lines and the stop time) are predictions from the lesson, not observed runs.

**Time:** 90 to 120 minutes. **Code quality target:** learning prototype with the hardening listed below.

**Cost.** The checks in section 5 marked "no model" are free. Check 6 calls the model once or twice: a very small cost. You can finish every other check without a key (use a placeholder value).

## 1. Goal

Build, from a blank folder, a stack of two containers that start with one command:

- `notes`, a long-running MCP server with two tools that you write.
- `runner`, a one-shot agent that connects to `notes`, does a task, and exits with a status code that tells a pipeline whether it worked.

This is different from the lab: new server code, settings that change behaviour, a stronger readiness check, and an agent that fails loudly.

## 2. Requirements

**The `notes` server (`notes/server.py`)**

1. Uses `MCPServer("notes")` and Streamable HTTP through an ASGI `app`, run by `uvicorn`.
2. Tool `add_note(text)` stores a note in memory and returns a short confirmation. It refuses empty text, and text longer than `MAX_NOTE_CHARS` characters. `MAX_NOTE_CHARS` is read from the environment, as an integer, with a default of 200.
3. Tool `count_notes()` returns how many notes are stored.
4. Accepts requests addressed to the host name that the agent uses, and nothing you did not list.

**The `runner` agent (`runner/runner.py`)**

5. Reads `MCP_URL`, `TASK_PROMPT` and `MAX_TURNS` (integer, default 10) from the environment. Nothing about the network is written in the code.
6. Registers the server under the key `notes` and allows only that server's tools.
7. Prints the MCP server status list from the `init` message. If any server's status is `failed` or `needs-auth`, it prints a clear message and exits with code 1 before doing any work. A status of `pending` is not a failure on its own (the server may still be connecting, or its tool list may have come from a cache): print a warning that it is pending and let the run continue, so requirement 8 still judges the outcome.
8. If the run ends in anything other than a `success` result, or raises, it exits with code 1. On success it prints the result and exits 0.
9. Also contains `probe.py`, a no-model check that sends one HTTP request to `MCP_URL` and prints the status code, and exits 1 only when no connection can be made.

**The stack (`compose.yaml` and the Dockerfiles)**

10. One `docker compose up` builds both images, starts `notes`, waits until it is ready, then starts `runner`.
11. The readiness check must prove more than an open port: it must make an HTTP request to the endpoint, and pass on any HTTP status but fail when no connection can be made.
12. `notes` has no `ports:` entry. `notes` restarts unless stopped. `runner` keeps the default restart behaviour.
13. `ANTHROPIC_API_KEY` is required: `docker compose up` stops before starting anything if it is unset or empty. It goes only to `runner`.
14. `MAX_NOTE_CHARS` and `MAX_TURNS` have defaults in `compose.yaml` and can be changed from your shell or a `.env` file. `MAX_NOTE_CHARS` goes only to `notes`; `MAX_TURNS` only to `runner`.
15. Both versions pinned: `claude-agent-sdk==0.2.189` and `mcp==2.3.0`.
16. `notes` runs as a non-root user. `runner` may run as root, but add a comment in its Dockerfile saying why and what you would check before changing it.
17. `.gitignore`, both `.dockerignore` files and `.env.example` exist. `.env.example` has names only.

## 3. Constraints

- Start from blank files. Do not copy your lab folder wholesale; you may re-read it.
- No real secret in any file, in any image layer (`ENV`), or on any command line you paste.
- Use only what lesson 13.3 and its prerequisites teach. Commands the lesson marks as unverified (`up --build`, `run --rm`, `config`, `exec`) may be used, but check the Compose docs if one fails.
- The healthcheck command is yours to design. Remember the `$$` rule if you use a shell variable in it.

## 4. Starter hints

- Layout: `notes-stack/{compose.yaml, .env.example, .gitignore, notes/, runner/}`.
- A tool that rejects bad input can return an error string instead of raising. Return text that says what was wrong and what to try. (How `mcp` 2.3.0 reports raised errors is not covered by the lesson.)
- To put several statements in a healthcheck, a YAML block scalar (`|`) is easier than one long line.
- Read the shape of the `init` status list from a real run before you write the check on it; the lesson only guarantees the status words.

## 5. How to check it works

Run these in order. Write down what you saw for each.

1. **No model, key missing.** `ANTHROPIC_API_KEY= docker compose up -d`. It must stop with an error before any container starts.
2. **No model, readiness.** Set a placeholder key. Run `docker compose up -d notes`, then check that `notes` reports healthy (use `docker compose ps`; it is not covered in the lesson, so confirm its output in the docs). Next, make the healthcheck fail on purpose by pointing it at port 9999, run `docker compose up -d --build notes` and confirm the service never becomes healthy and `docker compose up -d` does not start `runner`. Restore the port.
3. **No model, networking.** `docker compose run --rm runner python probe.py` prints a status code that is not 421. With `-e PROBE_HOST=evil.example` it prints 421. From your host, `curl http://localhost:8000/mcp` cannot connect.
4. **No model, settings.** The value is read when the container is created, so the order matters. Run these three in order.
   1. `MAX_NOTE_CHARS=10 docker compose up -d notes` (the value is set for this one command and the container is created with it; if `notes` was already running with another value, Compose recreates it because the configuration changed, or add `--force-recreate`).
   2. `docker compose exec notes python -c "import os; print(os.environ['MAX_NOTE_CHARS'])"` should print `10`.
   3. `docker compose run --rm runner python -c "import os; print(os.environ['MAX_NOTE_CHARS'])"` should fail with a `KeyError`, which shows the variable did not reach `runner`. (Running `runner` starts `notes` first if needed, so use a placeholder key.)

   Do not run `docker compose config` unfiltered: it can print your key.
5. **No model, fail loudly.** Change `MCP_URL` to `http://localhost:8000/mcp` for one `run`. With a placeholder key the runner must still exit 1 with a clear message, and `echo $?` must print 1. (The exact point where a bad URL surfaces is unconfirmed: it may show as `failed` in the init list, as `pending`, or as an error later in the run. Describe what you saw. Either way the runner must exit 1, through the init check or through the result check.)
6. **With a key (small cost).** Set `TASK_PROMPT` to "Add a note saying hello, then tell me how many notes exist." The output shows the server as `connected`, and the answer says 1. Then run with `MAX_NOTE_CHARS=3` and ask for the same note: the answer must report that the note was refused. `echo $?` after the first run prints 0.
7. **Clean.** `docker compose down` leaves no containers. `git status` (or a look at your folder) shows no `.env` committed.

## 6. Stretch (optional)

- Add a named volume for the runner's `CLAUDE_CONFIG_DIR`, run twice, and find the data after `down` but not after `down -v`.
- Make the server read `MAX_NOTE_CHARS` safely: a non-integer value should stop the container at start with a clear message.

---

# Part B: ship it properly (added 2026-11, deepening)

**Time:** 60 to 90 minutes more. **Cost:** none. Nothing in Part B calls a model; the one optional model run is in the stretch. Do Part B in the same `notes-stack/` folder, after Part A passes. Use the lab's `tools/dockerlint.py` (Lab Step 13); copy it into `notes-stack/tools/`. The new code you write here is different from the lab's: a signal-handling service and an SBOM checker.

## B1. Goal

Take the Part A stack to a production-shaped build: a multi-stage image, a hardening override, a service that stops cleanly, a gate that reads an SBOM, and a CI workflow that cannot leak a push from a pull request.

## B2. Requirements

**B-1. Image for `notes`**

1. Replace `notes/Dockerfile` with a multi-stage build: a stage named `builder` that installs the packages into a virtual environment, and a stage named `final` that copies only that environment and your code.
2. Keep the cache-friendly order, an explicit UID and GID of 1000, `USER`, and an exec-form `CMD`.
3. `python3 tools/dockerlint.py notes/Dockerfile` reports 0 errors. Add one comment line in the file saying why the base image is not pinned by digest (the checker's pin warning is expected) and what you would do in production.

**B-2. A service that stops cleanly**

4. Write a new service `ticker` (folder `ticker/`, file `ticker.py`, its own Dockerfile). The script prints `ticker: tick N` once a second, flushing each line. On `SIGTERM` it stops its loop, prints `ticker: SIGTERM received, bye`, and exits with code 0.
5. In `compose.yaml` it has `profiles: ["debug"]`, `stop_grace_period: 5s`, and an exec-form `CMD`. It must not start with a plain `docker compose up`.

**B-3. Hardening override**

6. Write `compose.hardened.yaml` for `notes` and `runner`. For `notes`: `read_only`, a tmpfs at `/tmp`, `cap_drop` all, `no-new-privileges`, `user: "1000:1000"`, `mem_limit`, `cpus`, `pids_limit`, `init`, `restart: unless-stopped`, and log rotation with the `json-file` driver (`max-size` `10m`, `max-file` `3`). For `runner`: `cap_drop` all, `no-new-privileges`, a non-root user, and a writable place for `CLAUDE_CONFIG_DIR`. Do not add `read_only` to `runner`.
7. Nothing in the override may add a `ports:` entry.

**B-4. An SBOM gate (new code)**

8. Write `tools/sbomcheck.py`, standard library only. Usage: `python3 tools/sbomcheck.py FILE [--deny NAME ...]`. It reads an SPDX JSON file whose top-level `packages` key is a list of objects with `name` and `versionInfo`.
9. It prints `packages: N`. For each package whose name (compared in lower case) is in the deny list, it prints `DENIED <name> <versionInfo>`. If any were denied it exits 1. Otherwise it prints `OK: no denied packages` and exits 0.
10. If the file cannot be read, is not valid JSON, or has no `packages` list, it prints `ERROR: cannot read <path>` and exits 2. It must not print a traceback.

**B-5. CI workflow (review only)**

11. Write `.github/workflows/image.yml` that builds the `notes` image on every pull request and on pushes to `main`, and pushes only when the event is not a pull request. Use the Docker docs pattern from lesson Part 8. The job gets read-only repository contents. The registry token and user name come from `secrets.` and `vars.` and appear nowhere as text.

## B3. Constraints

- Start from blank files for `ticker.py`, its Dockerfile, `sbomcheck.py`, `compose.hardened.yaml` and the workflow. You may reuse the lab's linter unchanged.
- Use only what lesson 13.3 teaches. If a command or key is marked unverified there, check the docs in resources.md when it fails.
- No real secret anywhere. The workflow refers to secrets by name only.
- Write down what you saw for each check.

## B4. How to check it works

0. **Set a placeholder key first** (`export ANTHROPIC_API_KEY=placeholder-not-a-real-key`). Every `docker compose` command reads the whole file, including the required-key check on `runner`, so with the key unset checks 3 and 4 stop at that error.
1. **Image lint (no Docker).** `python3 tools/dockerlint.py notes/Dockerfile` prints `0 error(s)`. Then break your file on purpose (move `COPY . .` above the install) and confirm the checker prints an `ERROR`. Undo the break.
2. **Image builds (no model).** `docker build --target builder -t notes:builder ./notes` and `docker build -t notes:final ./notes` both succeed, and `docker run --rm notes:final python -c "import mcp, uvicorn; print('imports ok')"` prints `imports ok`.
3. **Clean stop (no model).** `docker compose --profile debug up -d --build ticker`, wait three seconds, then `time docker compose --profile debug stop ticker`. The stop returns in under 3 seconds, the last log line (`docker compose --profile debug logs ticker`) is `ticker: SIGTERM received, bye`, and the exit code is 0. Read the code with `docker inspect --format '{{.State.ExitCode}}' $(docker compose --profile debug ps -aq ticker)` (the `ps -aq` flags are not in the lesson; check the docs if they fail). A plain `docker compose up -d notes` must not start `ticker`.
4. **Unclean stop (no model).** Change the `ticker` `CMD` to shell form with a pipe, `CMD python ticker.py | cat`, rebuild, start and stop it again. Predict the time and the last log line first, then compare. Restore exec form.
5. **Hardening applied (no model, placeholder key).** Run `docker compose -f compose.yaml -f compose.hardened.yaml up -d notes`, then print `ReadonlyRootfs`, `PidsLimit`, `Memory` and `LogConfig.Config` with `docker inspect --format` (field names as in Lab Step 17 and 20). They must show the values you wrote. `notes` must be healthy in `docker compose ps`. Run `docker compose config` only with a `grep` filter, never unfiltered.
6. **SBOM gate (no Docker needed).** Save this synthetic file as `sample-sbom.json`.

   ```json
   {
     "spdxVersion": "SPDX-2.3",
     "packages": [
       {"name": "mcp", "versionInfo": "2.3.0"},
       {"name": "uvicorn", "versionInfo": "0.99.0"},
       {"name": "requests", "versionInfo": "2.0.0"}
     ]
   }
   ```

   The versions are made up for this exercise. Run the three commands and compare.

   ```text
   python3 tools/sbomcheck.py sample-sbom.json
   packages: 3
   OK: no denied packages

   python3 tools/sbomcheck.py sample-sbom.json --deny Requests flask
   packages: 3
   DENIED requests 2.0.0

   python3 tools/sbomcheck.py nope.json
   ERROR: cannot read nope.json
   ```

   The exit codes, from `echo $?` after each, are 0, 1 and 2. Also try a file that holds `{"packages": 5}` and a file that holds `not json`; both must print the `ERROR:` line and exit 2.
7. **Real SBOM (needs Docker).** `docker buildx build --sbom=true --output type=local,dest=out ./notes`, then `python3 tools/sbomcheck.py out/sbom.spdx.json --deny pip-audit-not-installed`. It prints a positive package count and `OK: no denied packages`. Delete `out/` afterwards.
8. **Workflow review.** You cannot run the workflow here. Read it against this list and tick each: contents permission is read-only; the login step and the `push:` value use the same pull-request test; no token or name is written as text; the image name uses the `vars.` user name.

## B5. Stretch (optional)

- Make the `runner` image non-root with the hardened override and one optional real run (very small API cost). Write down the first path that failed to be writable and how you fixed it.
- Add a `--format json` option to `sbomcheck.py` that prints one JSON object with the count and the denied list.
- Pin the `final` base by digest in a copy of the Dockerfile. Look up the digest yourself with a command you find in the docs. Write down what you gave up by pinning.

Grade yourself with `rubric.md` (Part A and Part B) before opening `solution.md`.
