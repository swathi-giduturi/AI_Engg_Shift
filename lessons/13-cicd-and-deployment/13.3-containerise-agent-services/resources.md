# Resources: 13.3 Packaging agent services with Docker: an agent and its MCP server as containers that start together

Outcome: package an agent and its MCP server as containers that start with one command and take their settings from the environment. Prerequisites: 10.4 (Docker basics), 6.2 (SDK agent with MCP and hooks). JD IDs: R4, P1. Researched 2026-11-25. No note in "Notes for the content team" names 13.3. The general note "Topics that may cost money or need an account" applies: the agent calls a model, so the lab needs an Anthropic API key and costs a little. Offer a no-model fallback (see section 7).

Reading note: all pages were read through WebFetch (processed text, not raw). 10.4 and 6.2 have resources.md only (no lesson.md), so only their briefs were used for naming.

## 1. Key facts

1. Compose file name is `compose.yaml`, in the project directory; one `docker compose up` creates and starts all services, building images that have `build:` and pulling those that have `image:`. https://docs.docker.com/compose/gettingstarted/
2. Commands: `docker compose up` (create and start all), `docker compose up -d` (detached), `docker compose down` (stop and remove containers), `docker compose down -v` (also removes named volumes, which permanently deletes stored data), `docker compose logs -f` / `docker compose logs -f web` (follow logs for all / one service). https://docs.docker.com/compose/gettingstarted/
3. Service attributes used in the official example: `build: .` (build from a local Dockerfile), `image: redis:alpine` (use a public image), `ports: - "${APP_PORT}:5000"`, `environment`, `depends_on`, `volumes`, `healthcheck`. https://docs.docker.com/compose/gettingstarted/
4. "By default, Compose sets up a single network for your app." It uses the `bridge` driver and is named `<project-name>_default`; every service joins it. https://docs.docker.com/compose/how-tos/networking/
5. "Each service registers its name with an internal DNS server", so one container reaches another by service name, e.g. `postgres://db:5432`. IPs change when containers are recreated, so use names, not IPs. https://docs.docker.com/compose/how-tos/networking/
6. `HOST_PORT:CONTAINER_PORT` in `ports`: the host port is for access from outside the Compose network; "Networked service-to-service communication uses the `CONTAINER_PORT`." So the agent calls the MCP server on its container port even if no host port is published. https://docs.docker.com/compose/how-tos/networking/
7. "A container's environment is not set until there's an explicit entry in the service configuration to make this happen." Two forms: `environment:` as mapping (`DEBUG: "true"`) or list (`- DEBUG=true`). A bare name (`- DEBUG`) takes the value from the shell where Compose runs; no warning if unset. https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
8. `${DEBUG}` interpolation in the Compose file: Compose warns if the variable is not set in the shell or in a `.env` file in the project directory. https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
9. `env_file: "webapp.env"`: paths relative to the `compose.yaml`; several files are evaluated in order and later ones can override earlier ones. Optional file form (Compose 2.24.0+): `env_file: - path: ./override.env` with `required: false`. https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
10. Interpolation operators (braced form): `${VAR:-default}` (default if unset or empty), `${VAR-default}` (default if unset), `${VAR:?error}` (stop with error if unset or empty), `${VAR?error}` (stop with error if unset). Exact error text for a missing required variable is not shown on the page. https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/
11. Precedence of environment values, highest first: (1) `docker compose run -e` on the CLI; (2) `environment` or `env_file` with the value interpolated from your shell; (3) `environment` attribute alone in the Compose file; (4) `env_file` attribute; (5) `ENV` in the image. https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/
12. "On startup, Compose does not wait until a container is 'ready', only until it's running." Use `depends_on` with a `condition` plus a `healthcheck` to wait for readiness. https://docs.docker.com/compose/how-tos/startup-order/
13. `depends_on` condition values: `service_started` (listed; the page does not define it or state a default); `service_healthy` (the dependency must be "healthy", defined by its `healthcheck`, before the dependent starts); `service_completed_successfully` (the dependency must run to successful completion first). https://docs.docker.com/compose/how-tos/startup-order/
14. Healthcheck keys shown: `test` (`["CMD", "redis-cli", "ping"]` or `["CMD-SHELL", "..."]`), `interval`, `timeout`, `retries`, `start_period`. https://docs.docker.com/compose/gettingstarted/ and https://docs.docker.com/compose/how-tos/startup-order/
    - What the page shows: the startup-order page uses the form `$${POSTGRES_USER}` inside a healthcheck example. It gives no reason for the doubled `$`.
    - Team's explanation (inference, not stated on a page read): the doubled `$` stops Compose interpolating the variable, so the container's shell sees `${VAR}`. The variable-interpolation page was not checked for a `$$` escape rule.
15. `restart` values: `no` (default, never restarts), `always` (restarts until removed), `on-failure[:max-retries]` (only on error exit), `unless-stopped` (any exit code, but not after the service is stopped or removed). https://docs.docker.com/reference/compose-file/services/
16. Compose secrets: a secret is "any piece of data, such as a password, certificate, or API key". "If you're injecting passwords and API keys as environment variables, you risk unintentional information exposure." Declare under top-level `secrets:` (`api_key: file: ./api_key.txt`), grant per service under `secrets:`; each is bind-mounted as a file at `/run/secrets/<name>`. https://docs.docker.com/compose/how-tos/use-secrets/
17. Spec, stdio transport: "The client launches the MCP server as a subprocess." Spec, Streamable HTTP: "the server operates as an independent process that can handle multiple client connections" and "MUST provide a single HTTP endpoint path" (e.g. `https://example.com/mcp`). https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
    - Inference (team's conclusion, not stated on that page): two containers cannot share a stdio pipe, so a separate MCP container needs the HTTP transport.
18. MCP spec security warning for Streamable HTTP: servers MUST validate the `Origin` header (DNS rebinding); when running locally SHOULD bind only to 127.0.0.1 rather than 0.0.0.0; SHOULD implement authentication. https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
19. Python MCP SDK: `mcp.run("streamable-http")` "starts exactly one uvicorn process". For other servers, build the ASGI app with `mcp.streamable_http_app(...)` and run `uvicorn server:app`. https://py.sdk.modelcontextprotocol.io/run/deploy/ The deploy page shows `/mcp` only in a troubleshooting test description ("It starts, `/mcp` routes, ...") and a redirect note (`/mcp` to `/mcp/`); it does not label `/mcp` as the default endpoint. The `/mcp` endpoint comes from the README quickstart (`http://localhost:8000/mcp`, fact 33). On the deploy page `uvicorn server:app` appears only with flags (`--proxy-headers --forwarded-allow-ips=...`, `--workers 4`); the plain `uvicorn server:app --host 0.0.0.0 --port 8000` is the team's composition of that command and the uvicorn settings page (fact 21).
20. Python MCP SDK default host protection: without `transport_security=`, DNS-rebinding protection is on and only `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>` are accepted as `Host`; other hosts get `421 Misdirected Request`, bad `Origin` gets `403 Forbidden`. A Compose service name such as `mcp:8000` is therefore refused unless allowed. Fix: `TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"], ...)` passed as `mcp.streamable_http_app(transport_security=security)`; `allowed_hosts` entries are exact strings, list bare hostname and `:*` form for any port. Passing a non-localhost `host=` "does not allowlist that hostname"; it "only stops the localhost default from arming the protection, which leaves every Host and Origin accepted". So `host=` would remove the 421 by switching the Host and Origin checks off, which is not the fix; use `allowed_hosts`. https://py.sdk.modelcontextprotocol.io/run/deploy/ (the `mcp` / `mcp:*` values are my adaptation of the page's `mcp.example.com` example)
21. uvicorn `--host` default is `'127.0.0.1'` ("Use `--host 0.0.0.0` to make the application available on your local network"); `--port` default is `8000`. A server bound to 127.0.0.1 inside its container is not reachable from other containers. (The last sentence is my inference, see section 7.) https://uvicorn.dev/settings/
22. Agent SDK in a container: the SDK "spawns and supervises a `claude` CLI subprocess" and talks to it over stdio; the subprocess "itself does not listen on the network". For inbound traffic expose an HTTP or WebSocket port and let your app call the SDK. https://code.claude.com/docs/en/agent-sdk/hosting
23. Container needs Python 3.10+ (Python SDK); the SDK bundles a native Claude Code binary for most installs, so no separate Node.js install is needed. Starting size per agent: 1 GiB RAM, 5 GiB disk, 1 CPU. https://code.claude.com/docs/en/agent-sdk/hosting
24. Network: the SDK needs outbound HTTPS to `api.anthropic.com`; if the agent uses MCP servers, it needs outbound access to those endpoints too. https://code.claude.com/docs/en/agent-sdk/hosting
25. Auth and secrets: the subprocess reads `ANTHROPIC_API_KEY` from its environment; supply it from a secret manager, or set `ANTHROPIC_BASE_URL` to route through a proxy that injects the key outside the container. https://code.claude.com/docs/en/agent-sdk/hosting
26. State on a container's local disk (session transcripts in `~/.claude/projects/` or under `CLAUDE_CONFIG_DIR`; `CLAUDE.md`; working-directory files) does not survive a container restart; use a mounted volume or a `SessionStore`. https://code.claude.com/docs/en/agent-sdk/hosting
27. One-shot container pattern ("ephemeral sessions"): the entrypoint reads the task from the `TASK_PROMPT` environment variable, calls the SDK, and exits. With `max_turns=20`, hitting the limit yields a result with `subtype` `error_max_turns` and `query()` raises after yielding it; wrap in try if the container must exit cleanly. https://code.claude.com/docs/en/agent-sdk/hosting
28. Pointing the SDK at an HTTP MCP server: `mcp_servers={"name": {"type": "http", "url": "...", "headers": {...}}}`; `allowed_tools=["mcp__name__*"]`. Tool name is `mcp__<server-name>__<tool-name>`. In code, use `"http"` (the SDK type declares only `"http"`). https://code.claude.com/docs/en/agent-sdk/mcp
29. MCP connection state arrives in the `system` init message; `status` is `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. A server that fails to connect does not throw, and Claude can fall back to built-in tools, so check for `"failed"` / `"needs-auth"`. Connections time out at 30 s by default (`MCP_TIMEOUT`, ms). Causes for failed: missing env vars, server not installed, network issues (URL unreachable, firewall). https://code.claude.com/docs/en/agent-sdk/mcp
30. Anthropic's hosting cookbook directory has `Dockerfile`, `Dockerfile.dockerignore`, `entrypoint.sh`, `requirements.txt`, `run_once.py`, `server.py`, `.env.example`. Its Dockerfile uses `python:3.11-slim`, installs deps with `--no-cache-dir`, sets `CLAUDE_CONFIG_DIR=/data`, `PYTHONUNBUFFERED=1`, exposes port 8000, and omits `VOLUME` so each deployment supplies the mount. Its server exposes `GET /health` returning `200 {"status": "ok"}`; required env `ANTHROPIC_API_KEY`; optional `MODEL` (default `claude-sonnet-5-5`), `CLAUDE_CONFIG_DIR` (default `/data`), `AGENT_AUTH_TOKEN`; "no authentication by default and must sit behind an authenticating gateway". https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting and https://raw.githubusercontent.com/anthropics/claude-cookbooks/main/claude_agent_sdk/hosting/Dockerfile (Dockerfile page was summarised by the fetch tool, not shown verbatim)

31. In the init message, "don't treat `"pending"` as a failure on its own." It can mean: the server hasn't connected yet; the server's tool list was served from the cache (connection made on first use); or the connection deadline expired (reports `"pending"` or `"failed"` depending on timing). "Check for `"failed"` or `"needs-auth"` to detect servers that won't be usable." Servers still pending at init "need a later status check". https://code.claude.com/docs/en/agent-sdk/mcp
32. First-turn wait: a stdio server, or an HTTP/SSE server without a cached tool list, delays the first turn until it connects, up to `MCP_TIMEOUT` (30 seconds by default); the connection fails at that deadline. https://code.claude.com/docs/en/agent-sdk/mcp
33. Python MCP SDK README quickstart defines a server with `from mcp.server import MCPServer`, `mcp = MCPServer("Demo")`, `@mcp.tool()`; it serves over HTTP with `uv run mcp run server.py --transport streamable-http` and a client connects at `http://localhost:8000/mcp`. The README does not mention `uvicorn` or `streamable_http_app`. https://github.com/modelcontextprotocol/python-sdk

### 1b. Image build: multi-stage, layer cache, pinning, hashes, size (added 2026-11, deepening)

34. Multi-stage: `FROM <image> AS <name>` starts a named stage; unnamed stages are indexed from 0. `COPY --from=<name or index> <src> <dest>` copies from an earlier stage (or an external image). Multi-stage lets you "reduce the size of your final image" by separating build from output. `docker build --target <name> -t <tag> .` stops at one stage (useful for a debug or test stage next to a lean production stage). Naming stages keeps `COPY --from` working if instructions are reordered. https://docs.docker.com/build/building/multi-stage/ and https://docs.docker.com/build/building/best-practices/
35. Layer cache rule: "a layer is reused from the build cache if the instruction and the files it depends on hasn't changed." A change forces a rebuild of every step after it, so put rarely changing, expensive steps first: copy the dependency manifest, install, then `COPY . .`. The page's example copies `package.json yarn.lock` before `npm install`, then copies the rest. (The Python equivalent, copy `requirements.txt`, `pip install`, then copy source, is my adaptation.) https://docs.docker.com/build/cache/optimize/
36. `.dockerignore` in the build-context root works like `.gitignore` and "apply[s] to the entire build context, including subdirectories"; it keeps the context small and keeps files out of `COPY . .`. The uv Docker guide advises adding `.venv` (platform-specific). The Agent SDK secure-deployment page lists `.env`, `.env.local`, `*.pem`, `*.key`, `.npmrc`, `.pypirc` among files that can expose credentials. https://docs.docker.com/build/cache/optimize/ , https://docs.astral.sh/uv/guides/integration/docker/ , https://code.claude.com/docs/en/agent-sdk/secure-deployment
37. Cache mount: `RUN --mount=type=cache,target=/root/.npm npm install`: a persistent package cache "cumulative across builds"; the cache is not part of the image layer. For apt use `sharing=locked` because "Apt needs exclusive access to its data". Bind mount `RUN --mount=type=bind,target=.` exposes files for one `RUN` without adding them to a layer; the mount is read-only by default. https://docs.docker.com/build/cache/optimize/ (pip cache path for Python was not on the page)
38. Pin base image by digest: `FROM alpine:3.21@sha256:<digest>`. "you're guaranteed to always use the same image version." Trade-off stated on the page: you must update digests yourself and you opt out of automatic security fixes. Images are immutable, so rebuild regularly: `--pull` fetches a newer base, `--no-cache` re-runs every step. https://docs.docker.com/build/building/best-practices/
39. Minimal base: the page recommends "a minimal base image that matches your requirements" (Alpine "under 6 MB"); also a slimmer production image separate from the build/test image. (Alpine uses musl; a wheel-compatibility caveat for Python is not on this page and is in section 7.) https://docs.docker.com/build/building/best-practices/
40. pip hash-checking mode: `--require-hashes`, or any `--hash` on any requirement turns it on globally. Every requirement must be pinned (`==`, URL or path). Syntax in a requirements file: `FooProject == 1.2 \` then `--hash=sha256:<hex> \` lines; several hashes per package for different wheels/sdists. Guards "against remote tampering and network issues". sha256 recommended; md5, sha1, sha224 excluded. https://pip.pypa.io/en/stable/topics/secure-installs/ (the `pip hash` command usage is not described there)
41. uv in Docker: pin the tool by digest `COPY --from=ghcr.io/astral-sh/uv@sha256:<digest> /uv /uvx /bin/` (page calls this best practice); `uv sync --frozen --no-install-project` first with only `uv.lock` (and project file) present, then `COPY . /app`, then `uv sync --locked`; multi-stage: `COPY --from=builder /app/.venv /app/.venv`; `ENV UV_COMPILE_BYTECODE=1`; cache mount `--mount=type=cache,target=/root/.cache/uv` with `ENV UV_LINK_MODE=copy`. The page "does not cover running as a non-root user" (its paths use `/root`). https://docs.astral.sh/uv/guides/integration/docker/
42. Build-time secrets: "It isn't recommended to use build arguments for passing secrets"; `ARG` values are "visible in the `docker history` command". Use `RUN --mount=type=secret,id=<name>` (mounted at `/run/secrets/<id>`; `target=` for another path, `env=` for an env var) with `docker build --secret id=<name>,src=<file>`. `ENV` persists into containers run from the image. https://docs.docker.com/reference/dockerfile/ and https://docs.docker.com/build/building/secrets/

### 1c. Hardening attributes, resource limits, init and shutdown (added 2026-11, deepening)

43. Compose attribute names and meaning (container spec): `read_only` ("created with a read-only filesystem"); `cap_drop` (list of capability strings, e.g. `NET_ADMIN`, `SYS_ADMIN`; `cap_add` with `ALL` is the opposite); `user` ("overrides the user used to run the container process"); `tmpfs` ("mounts a temporary file system inside the container", single value or list, e.g. `- /data:mode=755,uid=1009,gid=1009` and `- /run`); `security_opt` accepts `no-new-privileges`, `no-new-privileges=true` or `no-new-privileges:true` (the page says boolean options may omit the value). https://docs.docker.com/reference/compose-file/container-spec/ and https://raw.githubusercontent.com/compose-spec/compose-spec/main/spec.md
44. What the hardening flags do (Agent SDK secure-deployment page, `docker run` table): `--cap-drop ALL` removes capabilities such as `NET_ADMIN` and `SYS_ADMIN`; `--security-opt no-new-privileges` "Prevents processes from gaining privileges through setuid binaries"; `--read-only` makes the root filesystem immutable; `--tmpfs /tmp:rw,noexec,nosuid,size=100m` gives a writable scratch dir cleared on stop; `--memory 2g`; `--pids-limit 600` "to prevent fork bombs"; `--user 1000:1000` non-root; `--network none` cuts external networks. The page's own command also has `--cpus 2` and a custom `seccomp=` profile. On containers it says "Setup dependent" isolation strength, and containers share the host kernel. https://code.claude.com/docs/en/agent-sdk/secure-deployment
45. `docker run` reference wording: `--security-opt no-new-privileges=true` "Disable container processes from gaining new privileges"; `--read-only` "prohibiting writes to locations other than the specified volumes"; `--cap-drop`: "by default, Docker drops most potentially dangerous kernel capabilities"; `--pids-limit` "(set -1 for unlimited)". https://docs.docker.com/reference/cli/docker/container/run/
46. Resource limits in Compose: service-level `mem_limit` (byte-value string), `cpus` (number of CPUs, "`0.000` means no limit"), `pids_limit` (integer, `-1` unlimited; example `pids_limit: 10`). Under `deploy.resources`: `limits` ("The platform must prevent the container from allocating more resources") and `reservations` ("must guarantee ... at least the configured amount") with `cpus: '0.50'`, `memory: 50M`, `pids: 1` (pids only shown under limits). The deploy page does not say whether Compose (non-Swarm) applies `deploy.resources`; treat as unconfirmed and verify with `docker stats`. https://docs.docker.com/reference/compose-file/container-spec/ , https://raw.githubusercontent.com/compose-spec/compose-spec/main/spec.md , https://docs.docker.com/reference/compose-file/deploy/
47. Exec form versus shell form: exec form `CMD ["executable","param"]` is "the preferred form" and "recommended for any service-based image". Shell form runs under `/bin/sh -c`, so "the executable will not be the container's `PID 1`, and will not receive Unix signals"; prefix shell-form commands with `exec` so `docker stop` signals reach the process. https://docs.docker.com/reference/dockerfile/ and https://docs.docker.com/build/building/best-practices/
48. Stop mechanics: `STOPSIGNAL` default is `SIGTERM` (overridable per container with `--stop-signal`). In Compose, `stop_signal` defaults to `SIGTERM`; `stop_grace_period` default is 10 seconds before `SIGKILL` (examples `1s`, `1m30s`); `init: true` runs an init process (PID 1) "that forwards signals and reaps processes". `docker run --init` is the CLI flag. https://docs.docker.com/reference/dockerfile/ , https://docs.docker.com/reference/compose-file/container-spec/ , https://docs.docker.com/reference/cli/docker/container/run/
49. `USER`: "If a service can run without privileges, use `USER` to change to a non-root user"; create user and group first and give an explicit UID/GID; avoid `sudo` (signal-forwarding). A user with no primary group runs following instructions under the `root` group. https://docs.docker.com/build/building/best-practices/ and https://docs.docker.com/reference/dockerfile/
50. `HEALTHCHECK` exit codes (Dockerfile reference): `0` success (healthy), `1` unhealthy, `2` reserved ("don't use this exit code"). Options and defaults: `--interval` 30s, `--timeout` 30s, `--start-period` 0s, `--start-interval` 5s (needs Docker Engine 25.0+), `--retries` 3. https://docs.docker.com/reference/dockerfile/
51. Compose `healthcheck.test`: a list whose first item is `NONE`, `CMD` or `CMD-SHELL`; a string means `CMD-SHELL` plus the string (runs under `/bin/sh` on Linux); `NONE` or `disable: true` turns off an image's healthcheck. Compose uses the Dockerfile defaults when keys are omitted. The page's example values (`interval: 1m30s`, `timeout: 10s`, `retries: 3`, `start_period: 40s`) are examples, not defaults. The page does not define exit codes itself. Correction (2026-12-01): the "Introduced in Docker Compose version 2.20.2" note on this page sits under the sentence saying `interval`, `timeout`, `start_period` and `start_interval` are specified as durations; the page does not say when `healthcheck` itself was introduced, so the earlier "healthcheck introduced in 2.20.2" claim is withdrawn. https://docs.docker.com/reference/compose-file/workload-spec/

### 1d. Compose workflow: overrides, profiles, watch, logging (added 2026-11, deepening)

52. Override files: Compose reads `compose.yaml` plus an optional `compose.override.yaml` from the same directory automatically. `-f` (repeatable) or `COMPOSE_FILE` picks other files, merged in command-line order, e.g. `docker compose -f compose.yaml -f compose.prod.yaml up -d` (excludes the dev override). Merge rules: single-value options (`image`, `command`, `mem_limit`) replaced by the later file; sequences (`ports`, `expose`, `dns`, `tmpfs`) concatenated; `environment` and `labels` merged by key (later wins); `volumes` merged by container mount path. `healthcheck.test` is overridden, not appended. Relative paths resolve against the base (first) file. `docker compose config` prints the merged result. https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/ and https://raw.githubusercontent.com/compose-spec/compose-spec/main/spec.md
53. Profiles: `profiles: ["tools"]` on a service; unprofiled services always start, profiled ones only when a profile is active. Enable with `docker compose --profile debug up` or `COMPOSE_PROFILES=debug` (comma-separated for several; `--profile "*"` for all). Naming a profiled service on the command line (`docker compose run db-migrations`) activates its profile and starts its `depends_on` services. Profile names match `[a-zA-Z0-9][a-zA-Z0-9_.-]+`. A dependency of a profiled service must be in the same profile, started separately, or unprofiled. https://docs.docker.com/compose/how-tos/profiles/
54. Compose Watch: `develop.watch` rules each need `path` and `action`. Actions on the page: `sync` (copy changed files into the container), `rebuild` (build a new image and replace the container), `sync+restart` (sync then restart). `target`, `ignore` (relative to the rule's `path`) and `initial_sync` are options. Start with `docker compose up --watch` or `docker compose watch` (separates app logs from build/sync events). Limits: only services with `build` are tracked, no glob patterns, the image must contain `stat`, `mkdir` and `rmdir`, and the container `USER` must be able to write to the target (use `COPY --chown`). Standalone `restart` and `sync+exec` are not on this page. https://docs.docker.com/compose/how-tos/file-watch/
55. Logging: default driver is `json-file`; "By default, no log-rotation is performed", so logs can grow without limit. Rotation options `max-size` (e.g. `10m`) and `max-file` (e.g. `3`) go in `daemon.json` `log-opts` (values must be strings) or per container with `--log-opt NAME=VALUE`; the `local` driver "is recommended as it performs log-rotation by default". Check the current default with `docker info --format '{{.LoggingDriver}}'`. Daemon changes affect only newly created containers. Default delivery mode is blocking; `mode: non-blocking` uses a buffer (`max-buffer-size` default `1m`) and drops messages when it is full. Compose syntax: `logging: driver: ... options: ...`. https://docs.docker.com/engine/logging/configure/ and https://docs.docker.com/reference/compose-file/container-spec/ (a Compose `json-file` `max-size` example was not on the pages read)

### 1e. Tagging, pushing, CI build, scanning, SBOM (added 2026-11, deepening)

56. CI build and push (Docker docs example, GitHub Actions): `docker/metadata-action@v6` (tags and labels from the Git ref), `docker/login-action@v4` (skipped on pull requests), `docker/setup-buildx-action@v4`, `docker/build-push-action@v7` with `push: ${{ github.event_name != 'pull_request' }}`. Repository secret `DOCKERHUB_TOKEN` (access token with push permission) and repository variable `DOCKERHUB_USERNAME`; workflow sets `permissions: contents: read`. The page documents no cache options. https://docs.docker.com/build/ci/github-actions/
57. Scanning: `docker scout quickview <image>` (vulnerability counts for the image and its base image), `docker scout cves <image>` (package table; flags `--format`, `--only-vuln-packages`, `--only-severity`), `docker scout compare`. No account requirement is stated for local analysis; one-off analysis stores no image data. https://docs.docker.com/scout/explore/analysis/
56b. Tag, push and digest lookup (opened 2026-12-01): `docker image tag SOURCE_IMAGE[:TAG] TARGET_IMAGE[:TAG]` ("Create a tag TARGET_IMAGE that refers to SOURCE_IMAGE"), example `docker tag httpd:test fedora/httpd:version1.0.test`. `docker image push [OPTIONS] NAME[:TAG]` ("Upload an image to a registry"), example `docker image tag rhel-httpd:latest registry-host:5000/myadmin/rhel-httpd:latest` then `docker image push registry-host:5000/myadmin/rhel-httpd:latest`. `docker buildx imagetools inspect [OPTIONS] NAME` ("Show details of an image in the registry."); its output has a `Digest:` line, e.g. `docker buildx imagetools inspect alpine` prints `Name: docker.io/library/alpine:latest` and `Digest: sha256:21a3...`. The page has no dedicated digest-only example; using that digest in `FROM image@sha256:...` is covered by fact 38. https://docs.docker.com/reference/cli/docker/image/tag/ , https://docs.docker.com/reference/cli/docker/image/push/ , https://docs.docker.com/reference/cli/docker/buildx/imagetools/inspect/
58. SBOM at build time: `docker buildx build --attest type=sbom ...` or shorthand `--sbom=true`; validate locally with `--sbom=true --output type=local,dest=out .` (writes `sbom.spdx.json`). Read a pushed image's SBOM with `docker buildx imagetools inspect <ns>/<image>:<version> --format "{{ json .SBOM.SPDX }}"`. Default generator is the BuildKit Syft scanner plugin; `--attest type=sbom,generator=<image>` swaps it. https://docs.docker.com/build/metadata/attestations/sbom/

### 1f. Key from a secret file and the non-root image (added 2026-11, deepening)

59. Compose secrets are mounted at `/run/secrets/<secret_name>` (Linux containers only); the `*_FILE` convention (`MYSQL_PASSWORD_FILE: /run/secrets/db_password`) is read by those images, not by Compose. Top-level `secrets` sources: `file` and `environment` (Compose only). Services get access only when granted by a `secrets` attribute. Build secrets: `build: secrets:` plus top-level `secrets: npm_token: environment: NPM_TOKEN`. The pages read did not show service-level long syntax (`uid`, `gid`, `mode`). https://docs.docker.com/compose/how-tos/use-secrets/ and https://docs.docker.com/reference/compose-file/secrets/
60. Claude auth docs: `ANTHROPIC_API_KEY` is "sent as the `X-Api-Key` header"; in non-interactive mode (`-p`) "the key is always used when present". Precedence order starts: cloud-provider variables, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, then `apiKeyHelper` output, then `CLAUDE_CODE_OAUTH_TOKEN`. No `*_FILE` variable for the key appears on the auth page. https://code.claude.com/docs/en/authentication
61. Documented route for a key held in a file: the `apiKeyHelper` setting "run[s] a shell script that returns an API key" and "apply[s] to the CLI and the surfaces that wrap it, including ... the Agent SDK". If the helper exits with an error, times out or prints nothing, requests fail with `Your apiKeyHelper script is failing` within three attempts. A helper slower than 10 seconds shows a warning. The Python SDK loads user, project and local settings by default (`setting_sources` default `None`; files `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`) and `ClaudeAgentOptions(settings=...)` accepts "a path to a settings file or an inline JSON string". Because `ANTHROPIC_API_KEY` ranks above `apiKeyHelper`, the env var must be unset. Whether `settings={"apiKeyHelper": "cat /run/secrets/..."}` works end to end in a container was NOT tested and the `apiKeyHelper` settings-reference entry (value format, TTL variable) could not be read (see section 8). https://code.claude.com/docs/en/authentication and https://code.claude.com/docs/en/agent-sdk/python
62. Hardened SDK containers: the secure-deployment page recommends not giving the agent the credential at all: run a proxy outside the agent's boundary that injects the key; point the agent at it with `ANTHROPIC_BASE_URL` (sampling requests only) or `HTTP_PROXY`/`HTTPS_PROXY`. Mount code read-only (`-v ...:/workspace:ro`). https://code.claude.com/docs/en/agent-sdk/secure-deployment
63. Non-root agent image: the hosting cookbook Dockerfile summary (fact 30) does not mention a non-root user (the fetch tool only summarised it); the docs' guidance is `USER` plus an explicit UID/GID (fact 49) and `--user 1000:1000` with writable `--tmpfs` paths such as `/home/agent` (fact 44). With `read_only`, the SDK's `CLAUDE_CONFIG_DIR` (cookbook default `/data`, fact 30) and the home directory need a writable volume or tmpfs; this link is my inference, see section 7.

## 2. Setup facts

- Docker Desktop (macOS/Windows) or Docker Engine plus the Compose plugin; commands are `docker compose ...` (no hyphen). Install and cost details (free for personal and education use) are in the 10.4 brief; not re-opened for this brief. Compose file reference and guides: https://docs.docker.com/compose/gettingstarted/
- Python package for the agent: `pip install claude-agent-sdk` (PyPI, Python 3.10+). https://pypi.org/project/claude-agent-sdk/
- Python package for the MCP server: `pip install mcp` (or `"mcp[cli]"` for the CLI). https://github.com/modelcontextprotocol/python-sdk and https://pypi.org/project/mcp/
- Server runner for the ASGI route: `uvicorn` (install name taken from the commands on https://py.sdk.modelcontextprotocol.io/run/deploy/ and https://uvicorn.dev/settings/; the `pip install uvicorn` line itself was not on a page I read).
- Required env var: `ANTHROPIC_API_KEY`, read by the SDK subprocess. https://code.claude.com/docs/en/agent-sdk/hosting. Account and cost: Anthropic API key from the Claude Console; every agent run costs API credit (see 6.2 brief; quickstart page not re-opened here). Container infrastructure cost is small next to tokens: "roughly $0.05 per hour" for a minimal container versus "dollars" for one long session. https://code.claude.com/docs/en/agent-sdk/hosting
- Model ID seen in official cookbook README: `claude-sonnet-5-5` (default of `MODEL` env var). The Agent SDK samples need no model ID. https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting
- SDK does not load `.env` files itself (stated in the 6.2 brief from the quickstart; not re-opened here). Compose does read a project-directory `.env` for `${VAR}` interpolation. https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
- Build base images used by official examples: `python:3.11-slim` (cookbook). Docker Hub python page, Simple Tags (opened 2026-11-26), lists "`3.13.18-slim-trixie`, `3.13-slim-trixie`, `3.13.18-slim`, `3.13-slim`", so `python:3.13-slim` exists. https://hub.docker.com/_/python (any slim tag of Python 3.10+ meets the Agent SDK requirement, so 3.13 is an example.)
- The "Docker Desktop is free for personal and education use" cost line is sourced only to the 10.4 brief and was not re-opened.

### Added 2026-11 (deepening): setup facts

- Docker Buildx / BuildKit is needed for `--sbom`, `--attest`, cache and secret mounts (`docker buildx build`); the `--start-interval` healthcheck option needs Docker Engine 25.0+. https://docs.docker.com/build/metadata/attestations/sbom/ and https://docs.docker.com/reference/dockerfile/
- Docker Scout CLI (`docker scout quickview`, `docker scout cves`) for scanning; no account requirement is stated for local analysis. https://docs.docker.com/scout/explore/analysis/
- CI push to Docker Hub needs repository secret `DOCKERHUB_TOKEN` and variable `DOCKERHUB_USERNAME`. https://docs.docker.com/build/ci/github-actions/
- `uv` (optional) for lockfile installs: image `ghcr.io/astral-sh/uv`; example pinned tag `0.13.10` on the guide (may be out of date; check the page). https://docs.astral.sh/uv/guides/integration/docker/
- Compose Watch and `profiles` need no extra install; Watch needs `stat`, `mkdir`, `rmdir` in the image. https://docs.docker.com/compose/how-tos/file-watch/

## 3. Reference code

### A. Compose file with healthcheck-gated startup, port mapping and env interpolation
Source: https://docs.docker.com/compose/gettingstarted/ (final single-file version)

```yaml
services:
  web:
    build: .
    ports:
      - "${APP_PORT}:5000"
    environment:
      - REDIS_HOST=${REDIS_HOST}
      - REDIS_PORT=${REDIS_PORT}
    depends_on:
      redis:
        condition: service_healthy

  redis:
    image: redis:alpine
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s

volumes:
  redis-data:
```
Changed from the original: removed the `develop: watch:` block (Compose Watch is not needed for this topic). The fetch tool returned this file as processed text, so spacing may differ slightly from the page. The lesson must replace `web`/`redis` with `agent`/`mcp` services.

### B. Allowing a real hostname in the Python MCP server
Source: https://py.sdk.modelcontextprotocol.io/run/deploy/

```python
from mcp.server.transport_security import TransportSecuritySettings

security = TransportSecuritySettings(
    allowed_hosts=["mcp.example.com", "mcp.example.com:*"],
    allowed_origins=["https://app.example.com"],
)
app = mcp.streamable_http_app(transport_security=security)
```
Changed from the original: none in the code; the page is the source of the pattern. The lesson would substitute `"mcp"` and `"mcp:*"` for the example hostnames (my adaptation, not on the page) and drop `allowed_origins` (page: matters only for browser clients). Run with `uvicorn server:app` plus `--host 0.0.0.0 --port 8000` (flags from https://uvicorn.dev/settings/).

### C. Agent SDK pointing at an HTTP MCP server, with a token from the environment
Source: https://code.claude.com/docs/en/agent-sdk/mcp (GitHub example) and the one-shot entrypoint from https://code.claude.com/docs/en/agent-sdk/hosting

```python
import asyncio
import os
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main():
    options = ClaudeAgentOptions(
        mcp_servers={
            "secure-api": {
                "type": "http",
                "url": "https://api.example.com/mcp",
                "headers": {"Authorization": f"Bearer {os.environ['API_TOKEN']}"},
            }
        },
        allowed_tools=["mcp__secure-api__*"],
        max_turns=20,
    )
    async for message in query(prompt=os.environ["TASK_PROMPT"], options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("MCP servers:", message.data.get("mcp_servers"))
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```
Changed from the original: merged two doc samples. Took the `mcp_servers` block with `headers` and `allowed_tools` from the MCP page (server key `secure-api`, URL placeholder kept), the `os.environ["TASK_PROMPT"]` and `max_turns=20` from the hosting page, and the init-message print from the MCP page's GitHub example. Learner changes the URL to the Compose service name, e.g. `http://mcp:8000/mcp` (my adaptation).

### D. MCP server definition (MCPServer, @mcp.tool())
Source: https://github.com/modelcontextprotocol/python-sdk (README quickstart; opened 2026-11-26 through WebFetch, which would only quote key lines, so the listing below is reassembled from those lines)

```python
from mcp.server import MCPServer

mcp = MCPServer("Demo")


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two numbers"""
    return a + b
```
Changed from the original: omitted the README's `@mcp.resource("greeting://{name}")` greeting function (not needed); the docstring is my addition. The fetch tool did not return the full listing verbatim, so check it against the README. Run route in the README: `uv run mcp run server.py --transport streamable-http`, serving at `http://localhost:8000/mcp`. The deploy page (https://py.sdk.modelcontextprotocol.io/run/deploy/) uses `MCPServer` and shows `mcp.streamable_http_app(transport_security=...)`; it is the only source here for the `uvicorn`/ASGI route (the README does not mention uvicorn).

### E. Hardened container flags (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/secure-deployment

```bash
docker run \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=100m \
  --network none \
  --memory 2g \
  --cpus 2 \
  --pids-limit 600 \
  --user 1000:1000 \
  agent-image
```
Changed from the original: removed the `--security-opt seccomp=...` line, the second `--tmpfs /home/agent` line and the two `-v` mounts (proxy socket and code mount). Kept all other flags unchanged. The Compose equivalents `read_only: true`, `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]`, `tmpfs: [/tmp]`, `user: "1000:1000"`, `mem_limit`, `cpus`, `pids_limit` use the names from https://docs.docker.com/reference/compose-file/container-spec/ (the mapping and the `ALL` value for `cap_drop` are my adaptation; the page's `cap_drop` example lists `NET_ADMIN`/`SYS_ADMIN`). `--network none` would block the agent's call to `api.anthropic.com` unless a proxy socket is mounted, so it does not suit the learner's Compose lab.

### F. Multi-stage Dockerfile skeleton from the uv guide (added 2026-11, deepening)
Source: https://docs.astral.sh/uv/guides/integration/docker/ (lines assembled from the fetch tool's quotes; the full page listing was not shown verbatim)

```dockerfile
# build stage
ENV UV_PYTHON_DOWNLOADS=0
ENV UV_COMPILE_BYTECODE=1
ENV UV_LINK_MODE=copy
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-install-project --no-editable
COPY . /app
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-editable

# final stage
COPY --from=builder /app/.venv /app/.venv
```
Changed from the original: this is NOT a complete Dockerfile. The `FROM` lines, `WORKDIR`, the `uv.lock`/`pyproject.toml` bind mounts and the `uv` binary `COPY` were not returned by the fetch tool and are omitted; the `ENV` lines are the page's separate options gathered together. Reassemble against the page before teaching. The general stage syntax is verbatim-confirmed from https://docs.docker.com/build/building/multi-stage/ (`FROM golang:1.26 AS build` ... `COPY --from=build /bin/hello /bin/hello`).

### G. CI build and push (added 2026-11, deepening)
Source: https://docs.docker.com/build/ci/github-actions/

```yaml
name: Build and push Docker image

on:
  push:
    branches:
      - main
  pull_request:

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Extract Docker image metadata
        id: meta
        uses: docker/metadata-action@v6
        with:
          images: ${{ vars.DOCKERHUB_USERNAME }}/my-image

      - name: Sign in to Docker Hub
        if: github.event_name != 'pull_request'
        uses: docker/login-action@v4
        with:
          username: ${{ vars.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v4

      - name: Build and push Docker image
        uses: docker/build-push-action@v7
        with:
          push: ${{ github.event_name != 'pull_request' }}
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          annotations: ${{ steps.meta.outputs.annotations }}
```
Changed from the original: Unchanged (as returned by the fetch tool, so spacing may differ slightly). The lesson would change `my-image` to the agent image name.

## 4. Versions (checked 2026-11-25)

- `claude-agent-sdk` (PyPI): 0.2.189, released 2026-11-25, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- `mcp` (PyPI): 2.3.0, released 2026-10-02, Python 3.10+. The README quickstart uses `MCPServer` (`from mcp.server import MCPServer`) and links to "What's new in v2", so older tutorials using `FastMCP` may differ. https://pypi.org/project/mcp/ and https://github.com/modelcontextprotocol/python-sdk
- Docker Compose: v5.8.0, listed as "Latest" on the releases page (shown as "17 Nov"; year inferred as 2026 by the fetch tool from asset timestamps). https://github.com/docker/compose/releases
- Compose features with version floors: `env_file` with `required: false` needs Compose 2.24.0+; `format` for `env_file` needs 2.30.0+. https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
- MCP spec page read: version 2025-06-18 transports. https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
- Docker Engine version: see 10.4 brief (29.10.1 on 2026-11-24); not re-opened.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Docker Compose: Get started | https://docs.docker.com/compose/gettingstarted/ | `compose.yaml`, `up`/`down`/`logs`, ports, healthcheck, volumes | 10.4 | 20 min | Essential |
| Set environment variables in Compose (plus precedence and interpolation pages) | https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/ | `environment`, `env_file`, `${VAR}`, precedence | 10.4, 1.6 | 25 min | Essential |
| Control startup order in Compose | https://docs.docker.com/compose/how-tos/startup-order/ | `depends_on`, `service_healthy`, healthcheck | Compose basics | 10 min | Essential |
| Networking in Compose | https://docs.docker.com/compose/how-tos/networking/ | Default network, service-name DNS, HOST:CONTAINER ports | Compose basics | 10 min | Essential |
| Hosting the Agent SDK | https://code.claude.com/docs/en/agent-sdk/hosting | Subprocess model, state on disk, network, secrets, resources, one-shot container pattern | 6.2 | 30 min | Essential |
| Python MCP SDK: Deploy & scale | https://py.sdk.modelcontextprotocol.io/run/deploy/ | `streamable-http`, `/mcp`, host allowlist (421), `TransportSecuritySettings` | 5.3 | 15 min | Essential |
| MCP spec: Transports | https://modelcontextprotocol.io/specification/2025-06-18/basic/transports | stdio vs Streamable HTTP, Origin and localhost security warning | 5.1 | 20 min | Optional |
| Agent SDK hosting cookbook (code) | https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting | Official Dockerfile, health endpoint, env vars | Dockerfile basics | 20 min | Optional |
| Use secrets in Compose | https://docs.docker.com/compose/how-tos/use-secrets/ | Top-level `secrets`, `/run/secrets/<name>` | Compose basics | 10 min | Optional |

### Added 2026-11 (deepening): more resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Docker: Multi-stage builds | https://docs.docker.com/build/building/multi-stage/ | `AS`, `COPY --from`, `--target` | 10.4 | 10 min | Essential |
| Docker: Optimize cache usage in builds | https://docs.docker.com/build/cache/optimize/ | Layer order, `.dockerignore`, cache and bind mounts | 10.4 | 15 min | Essential |
| Docker: Building best practices | https://docs.docker.com/build/building/best-practices/ | Digest pinning, exec form, `USER`, minimal bases, rebuilds | 10.4 | 20 min | Essential |
| Claude: Securely deploying AI agents | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Hardened `docker run` flags, proxy credential pattern | 6.2 | 25 min | Essential |
| Docker: Compose merge, profiles, watch | https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/ , https://docs.docker.com/compose/how-tos/profiles/ , https://docs.docker.com/compose/how-tos/file-watch/ | Override files, profiles, Compose Watch | Compose basics | 30 min | Optional |
| Docker: Logging config, Scout, SBOM, GitHub Actions | https://docs.docker.com/engine/logging/configure/ , https://docs.docker.com/scout/explore/analysis/ , https://docs.docker.com/build/metadata/attestations/sbom/ , https://docs.docker.com/build/ci/github-actions/ | Log rotation, scanning, SBOM, CI push | Compose basics, 13.2 | 40 min | Optional |
| uv Docker guide and pip secure installs | https://docs.astral.sh/uv/guides/integration/docker/ , https://pip.pypa.io/en/stable/topics/secure-installs/ | Lockfile installs, hash checking | 1.1 | 20 min | Optional |

## 6. Maturity

Docker and Compose packaging: Established (long-standing, stable docs; Compose is at v5.x). Running the Claude Agent SDK in a container and MCP over Streamable HTTP: Emerging. Reasons (judgement, from what the pages show): the Agent SDK is on a 0.x line (0.2.189) and its hosting page documents several patterns and limits; the Python `mcp` package is at 2.x and its README links to a "What's new in v2" page (no migration guide was opened), and the transport spec has had a revision that replaced HTTP+SSE with Streamable HTTP. Pin versions.

## 7. Team advice, not from the docs

- Two services only: `mcp` (long-running HTTP server) and `agent` (one-shot job that reads `TASK_PROMPT` and exits). Start with `docker compose up --build`; show `docker compose run --rm agent` as the way to run the agent against an already-running server.
- Give the MCP service a healthcheck and make the agent `depends_on` it with `condition: service_healthy`, so the agent does not start before the server answers. Inference, not from the MCP page: a missing healthcheck may show up as `failed` in the init status; the MCP page says `pending` has several causes (see fact 31), so `pending` alone is not evidence of this fault.
- Teach the 421 failure on purpose: run the server with default host protection, call it from the other container, read `421 Misdirected Request`, then fix with `allowed_hosts`. Also teach the 127.0.0.1 binding failure (connection refused from the other container) and the fix `--host 0.0.0.0`. Both are inferences from the cited defaults; the learner should confirm each by running it.
- Binding to `0.0.0.0` inside a container is normal; keep the server unpublished (no `ports:` on `mcp`) so only the agent on the Compose network can reach it. The MCP spec warning about 0.0.0.0 applies to a host machine, so do not publish the port to the host unless authentication is added (module 5.6).
- Settings from the environment: keep `${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}` style required-variable checks in `compose.yaml` so a missing key fails at `docker compose up`, not mid-run. Add `.env` to `.dockerignore` and `.gitignore`; commit a `.env.example` with names only. Never `ENV` a key in the Dockerfile.
- Explain the choice between `environment:` and Compose `secrets:` as a trade-off: env vars are simplest and fine for a learning lab; file secrets reduce exposure for production.
- Run containers as a non-root user and keep the MCP container's filesystem read-only where possible, reusing 10.4 flags (`--read-only`/`read_only: true`, non-root `USER`). Compose key names for these are now sourced in facts 43 to 46 (added 2026-11).
- Fallback with no API cost: the learner's `agent` container can run a tiny script that calls the MCP server directly (an MCP client list-tools call) and prints the tool names, which proves the two containers talk without a model call. Use this if the learner has no key or no working 5.3/6.2 code; provide a 10-line starter MCP server with one tool (`add`) for the fallback.
- If 6.2's server used stdio, the lesson must show the one change to HTTP (transport and the agent's `mcp_servers` entry from `command`/`args` to `type`/`url`).
- Tell the learner that data written inside a container disappears on `down`; if the agent needs sessions across runs, mount a volume at `CLAUDE_CONFIG_DIR`.
- Exercise starter: add a third change to the stack (a new env var such as a log level) and prove it reaches the container with `docker compose config` and `docker compose exec` (those two commands were not opened in this run; verify before teaching).

### Added 2026-11 (deepening): team advice

- Teach the layer-cache order by measurement: build once, edit one source file, rebuild, and read which steps say cached. Then move `COPY . .` above the install step and rebuild to see the cache break. Inference from fact 35.
- Python wheel caveat for minimal bases: prefer `python:3.x-slim` over Alpine for packages with compiled wheels. Not stated in the pages read; confirm in the lab.
- Digest pinning plus a scheduled rebuild gives reproducibility without freezing security fixes. The best-practices page states the trade-off (fact 38); the scheduled-rebuild suggestion is mine.
- Hardening order for the lab: add one flag at a time and run the stack after each, so the learner sees the failure each flag causes (`read_only` breaks writes to `CLAUDE_CONFIG_DIR` or home; a non-root user breaks a root-owned directory). The link between `read_only` and the SDK's config directory is inference.
- Use `docker stats` and `docker inspect` to confirm limits are applied rather than trusting the YAML (the deploy page does not say whether plain Compose applies `deploy.resources`).
- Graceful shutdown lab: run `docker compose stop agent` against shell-form and exec-form `CMD`, and time each; shell form should hit the 10 s `stop_grace_period` then `SIGKILL`. Predicted from facts 47 and 48; the learner should confirm by running it.
- For the key-in-a-secret-file question, say plainly that the docs show no `*_FILE` variable. Present three options in this order: environment variable (simple), proxy outside the container with `ANTHROPIC_BASE_URL` (documented, strongest), `apiKeyHelper` reading `/run/secrets/...` (documented for the SDK in general terms but not tested here).
- Docker secrets and `docker history`: show that `ARG`/`ENV` keys appear in `docker history` and `docker inspect`, then repeat with a secret mount. This follows fact 42 but the output was not run.

## 8. Could not verify

- How to call `run()` on the Python MCP server with explicit `host` and `port` (the deploy page says `mcp.run("streamable-http")` starts one uvicorn process but gives no host/port arguments; the README and API pages did not cover it). The brief therefore uses the documented `streamable_http_app()` plus `uvicorn` route.
- Resolved: the README quickstart and the deploy page both use `MCPServer` (see Reference code D).
- Whether `service_started` is the default `depends_on` condition: not stated on the startup-order or services reference pages as fetched (re-checked 2026-11-26). Update 2026-12-01: the workload-spec page was read during the deepening (fact 51) and loads. Its `depends_on` section names `service_started`, `service_healthy` and `service_completed_successfully` without stating a default condition; it says the short syntax is equivalent to `service_started` (as summarised by the fetch tool), which implies but does not state the default. Only `required` has an explicit default (`true`). Keep "default unconfirmed".
- The exact error text printed when `${VAR:?err}` is unset.
- The full verbatim cookbook `Dockerfile` (the fetch tool would only summarise it) and the `docker/` subfolder with its Compose file.
- `pip install uvicorn` command (package name not on a page I read) and whether `mcp` already installs it. The README's route (`mcp run server.py --transport streamable-http`) does not mention uvicorn; the deploy page is the only source for the uvicorn/ASGI route, so keep `uvicorn` listed in `requirements.txt` and confirm in the lab.
- Docker Compose attribute names for `read_only` and `user` are now sourced (facts 43 to 46, added 2026-11). `docker compose config` is confirmed only as "view the merged configuration" (fact 52); `exec`, `run --rm` and `--build` flags were still not opened.
- Docker Desktop install page, Docker Engine version and Docker Hub python tags: not re-opened (see 10.4 brief).
- `.env` not being auto-loaded by the Agent SDK and the quickstart auth details: not re-opened; taken only from the 6.2 brief.
- Compose release year for v5.8.0 is inferred by the fetch tool.
- Added 2026-11 (deepening): the detailed `apiKeyHelper` entry of the settings reference (value format, `CLAUDE_CODE_API_KEY_HELPER_TTL_MS`, stderr rules); the settings page is 462,469 characters and the fetch tool did not surface the entry in the segments read (0 to 200,000). A search snippet from a third-party mirror said the command "must print only the key"; not used as a fact. So an end-to-end `apiKeyHelper` reading `/run/secrets/...` inside an SDK container is unconfirmed and untested.
- Added 2026-11: service-level Compose secrets long syntax (`uid`, `gid`, `mode`) and the default file mode: not on any page read; so the "non-root user cannot read the secret file" failure is unconfirmed.
- Added 2026-11: whether Compose (non-Swarm) enforces `deploy.resources`; a Compose `json-file` `max-size` example; a Python pip cache-mount path; `docker scout sbom` command syntax (the Scout analysis page did not describe it); Compose Watch `sync+exec`/`restart` actions (not on the watch page); Compose healthcheck exit-code semantics beyond the Dockerfile reference.
- Added 2026-11: the uv guide and the Docker `build-push-action` workflow were returned by the fetch tool as processed text; spacing and full Dockerfile listings were not shown verbatim.
- I did not run any code. The 6.2 brief's MCP server file name and transport are unknown (no 5.3 or 6.2 lesson.md exists).
