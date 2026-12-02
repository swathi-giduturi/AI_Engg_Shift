# 13.3 Interview questions — packaging an agent and its MCP server

Nine questions an interviewer may ask for an agent engineering role (questions 6 to 9 were added in 2026-11 and are senior level). They map to JD lines R4 (run Claude Code and agents in CI/CD pipelines) and P1 (build and deploy MCP servers).

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before reading the notes. Use your own lab and exercise as the example: "in my notes stack, the runner exits 1 when ..." is stronger than a general claim.

---

## Question 1 — Your agent used a local MCP server. Now the server must live in its own container. What changes, and what breaks first?

**A strong answer contains**

- stdio means the client launches the server as a subprocess; that cannot cross a container boundary. So the server moves to Streamable HTTP, with one endpoint path such as `/mcp`.
- The agent's config changes from `command`/`args` to `type`/`url`, and the URL uses the Compose service name and the container port.
- Two defaults then block the connection: uvicorn binds `127.0.0.1` unless told `--host 0.0.0.0`, and the Python MCP SDK's Host check rejects `mcp:8000` with 421 unless you pass an allowlist with both `mcp` and `mcp:*`.
- Honesty about verification: "I confirmed each by running it" is better than reciting.

**A common weak answer**

"Just put the server in a Docker container and point the agent at localhost." Inside the agent container, localhost is the agent itself. This shows the candidate has not run two containers together.

---

## Question 2 — Walk me through what `docker compose up` does for your stack, in order.

**A strong answer contains**

- Reads `compose.yaml`; interpolates `${...}` from the shell or `.env`; a `:?` variable that is empty stops everything here.
- Builds images with `build:`, creates one network, registers service names in DNS.
- Starts `mcp`, runs its healthcheck until healthy, then starts `agent` because of `depends_on` with `service_healthy`.
- The agent reads settings from the environment, the SDK starts its subprocess, connects to `mcp` by name and container port; the agent exits and `mcp` keeps running.
- Distinguishes running from ready.

**A common weak answer**

"It starts both containers." It misses interpolation, the health gate and DNS, which are the parts that fail in practice.

---

## Question 3 — How do you get settings and the API key into the containers? What are the risks?

**A strong answer contains**

- A container sees nothing from your shell unless the service names it. `environment:` with `${...}` interpolation; `.env` feeds interpolation, `env_file:` feeds the container.
- Required values use `${VAR:?...}` so a missing key fails at start; defaults with `:-`. Each variable goes only to the service that needs it.
- Precedence: `run -e`, then shell-interpolated values, then the file, then `env_file`, then image `ENV`.
- Never `ENV` a key; `.env` in `.gitignore` and `.dockerignore`; commit `.env.example` with names only.
- The trade-off: environment variables are simple but the Compose docs warn of exposure; file secrets reduce that, but the SDK reads the key from the environment, so extra work is needed; a proxy through `ANTHROPIC_BASE_URL` keeps the key outside the container. Mentions that `docker compose config` can print the key.

**A common weak answer**

"I put the key in the compose file" or "in the Dockerfile with `ENV`." Either one puts a secret in a file or an image layer.

---

## Question 4 — Your healthcheck passes and the stack still fails. How do you debug it?

**A strong answer contains**

- The healthcheck proves what it tests: a check from inside the server's own container cannot see a loopback-only bind.
- A method: probe from the other container with a no-model script, read the status code, read the server logs. Refused connection means bind or DNS; 421 means the Host allowlist; a normal status means the transport is fine.
- Read the `init` status; a failed server does not raise, so an agent can look successful while using no tools.
- Change one thing at a time, and fix the fault that stops the run earliest first.
- Mentions that a probe costs nothing, unlike a model run.

**A common weak answer**

"I'd restart the containers and add `sleep 10`." A sleep guesses at readiness and still hides the real cause.

---

## Question 5 — Is it a good idea to publish the MCP server's port so you can test it from your laptop? What would you do instead, and what changes for production?

**A strong answer contains**

- The server in this lesson has no authentication; its only protection is that no port is published. Publishing it exposes it. The spec says servers SHOULD implement authentication, and must validate `Origin`.
- Binding `0.0.0.0` inside a container is normal; the risk is in publishing the port. Test with `docker compose run --rm` and the probe from inside the network.
- Production: add authentication first (topic 5.6), consider read-only filesystem and non-root users, a restart policy for the server only, a one-shot agent with the default restart, volumes or a session store for state, sizing starting at 1 GiB RAM, 5 GiB disk and 1 CPU, and pinned versions because both libraries are on Emerging version lines.
- Says when not to use two containers: a small server used by one agent fits stdio in one container or an in-process SDK server.

**A common weak answer**

"Yes, add `ports:` and use curl; it's only for testing." The weak answer ignores authentication and leaves the habit in the file that gets deployed.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 test judgement about building, shipping and operating the images. Answer them from your lab and exercise Part B. Strong answers separate what the docs state from what you measured and from what you assumed.

## Question 6 — Walk me through how you would build the production image for the MCP server and keep it trustworthy over time.

**A strong answer contains**

- Multi-stage build with named stages: build tools and caches stay in the builder, the final stage copies only the result (`COPY --from=builder`), and `--target` lets a test stage sit next to the lean one. States honestly that for a small Python service the size saving may be small.
- Layer-cache order: dependency manifest, install, then `COPY . .`, because a change forces a rebuild of every later step. Says they would prove it by measuring (build, edit one file, rebuild, read which steps were cached).
- Base image: slim rather than Alpine (the sources do not cover musl and wheels, so say that is a team choice to confirm). Digest pin for repeatability, with the documented cost: you update digests yourself and opt out of automatic security fixes, so pair it with a scheduled rebuild using `--pull`.
- Dependencies pinned, ideally with hashes (`--require-hashes`, every requirement pinned, sha256), noting that this guards against tampering and that they would look up how to generate the hashes.
- `.dockerignore` that lists `.env`, `.venv` and key files; no secret in `ARG` or `ENV` (visible in `docker history`); a secret mount if a build ever needs one.
- Supply chain in CI: build on every pull request, login and push only when the event is not a pull request, read-only contents permission, scan with Docker Scout, produce an SBOM at build time.
- Names what is unverified: tag rules of the metadata action, the exact action versions.

**A common weak answer**

"`FROM python:latest`, copy everything, `pip install`, done." It misses the cache, the pin, the non-root user and the leak risks. A second weak answer lists tools (Scout, SBOM) without saying what each one tells you or when it runs.

---

## Question 7 — `docker compose stop` takes ten seconds on one of your services and its log never shows a clean shutdown. Diagnose it and fix it.

**A strong answer contains**

- Compose sends `SIGTERM` (default `stop_signal`) to PID 1, waits `stop_grace_period` (10 seconds by default), then sends `SIGKILL`. A ten-second stop is the signature of a process that never saw the signal.
- Likely cause: shell-form `CMD` or `ENTRYPOINT`, where `/bin/sh -c` is PID 1 and "will not receive Unix signals". Fixes: exec form (the Dockerfile reference's preferred form for service images), `exec` in front of a shell command, or `init: true` so an init process forwards signals and reaps processes.
- Their own test: time the stop with each form; reading `docker inspect` for the exit code; a service that handles `SIGTERM` and exits 0 versus one that is killed. Says the timing is a prediction until measured, and that some shells replace themselves with a single command, so a shell-form stop may be fast.
- Keeps the handler small (set a flag, finish the loop, exit), and sets `stop_grace_period` to match the real shutdown work, not just the default.
- Mentions that the same applies to the one-shot agent when a pipeline cancels a job.

**A common weak answer**

"Increase the timeout" or "use `docker kill`". Both treat the symptom; the process still never shuts down cleanly and work in flight is lost.

---

## Question 8 — Security asks that the agent container never holds the API key in an environment variable. What can you offer, and what can you not promise?

**A strong answer contains**

- Says what is documented: the SDK subprocess reads `ANTHROPIC_API_KEY` from its environment; no `*_FILE` variable for the key is documented; Compose secrets mount a file at `/run/secrets/<name>` and `*_FILE` is a convention read by some images, not by Compose or the SDK.
- Three options in order of how much can be vouched for: environment variable (simple, with the exposure warning from the Compose docs); a proxy outside the agent's boundary that injects the key, reached through `ANTHROPIC_BASE_URL` (sampling requests only) or `HTTP_PROXY`/`HTTPS_PROXY`, which is the strongest and documented on the secure-deployment page; `apiKeyHelper`, documented as applying to the SDK, with a documented failure message, but untested for reading a mounted secret, and requiring that `ANTHROPIC_API_KEY` is unset because it ranks higher.
- Says plainly what cannot be promised: the default mode of the secret file and whether a non-root user can read it are unconfirmed; the `apiKeyHelper` value format could not be read. Proposes a small experiment and a way to record the result.
- Adds hygiene: `.env` out of Git and images, `docker compose config` printed only through a filter, the key only on the service that needs it, rotation if a key was exposed.
- Notes that hardening reduces blast radius but containers share the host kernel ("Setup dependent" isolation).

**A common weak answer**

"Use a Docker secret and set `ANTHROPIC_API_KEY_FILE`." That variable is not documented for this key. A second weak answer claims `apiKeyHelper` works in the container without having tested it.

---

## Question 9 — You are asked to cap CPU and memory for the services and make dev and prod configurations differ. How do you do it, and how do you know it worked?

**A strong answer contains**

- Uses service-level `mem_limit`, `cpus` and `pids_limit`, and says why not `deploy.resources`: the deploy page does not say plain Compose (non-Swarm) applies it, so it is unconfirmed; verifies with `docker stats` and `docker inspect` rather than trusting the YAML.
- Starts from the hosting page's starting size (1 GiB RAM, 5 GiB disk, 1 CPU per agent), does not set the agent below it without measuring, and watches for kills; notes that tokens, not the container, are the main cost.
- Override files: `compose.yaml` plus `compose.override.yaml` read automatically; `-f` for others in order, for example leaving out the dev override in production. Merge rules: single values replaced, sequences (`ports`, `tmpfs`) joined, `environment` and `labels` merged by key, `healthcheck.test` replaced. Consequence: an override cannot remove a base `ports:` entry, so keep `ports:` out of the base. Checks the result with `docker compose config` through a filter, because it can print secrets.
- Profiles for debug tools and Compose Watch (`rebuild` or `sync`, only for services with `build`, no globs) for the dev loop only; neither belongs in production.
- Log rotation: default `json-file` does no rotation; `local` driver or `max-size` and `max-file`; only new containers pick up daemon-level changes.
- Admits what they have not verified: the Compose form of `json-file` options, which they would confirm by inspecting a running container.

**A common weak answer**

"Put `deploy: resources: limits` in the file and it is done." This skips the unconfirmed behaviour and the verification. Another weak answer copies the whole file into `compose.prod.yaml`, which doubles the maintenance and drifts, instead of a small override.
