# 13.3 Packaging agent services with Docker: an agent and its MCP server as containers that start together

**Outcome:** you can package an agent and its MCP server as containers that start with one command and take their settings from the environment.

**Maturity:** two labels apply. Docker and Docker Compose packaging is **Established**: long-standing, with stable docs, and Compose is at v5.x. Running the Claude Agent SDK in a container, and MCP over Streamable HTTP, is **Emerging**: the Agent SDK is on a 0.x version line (0.2.189), the Python `mcp` package is at 2.x (its README links to a "What's new in v2" page), and the MCP transport spec has had a revision that replaced an older HTTP transport with Streamable HTTP. These labels are a judgement from what the cited pages show. Pin the versions you install. ([compose releases](https://github.com/docker/compose/releases), [claude-agent-sdk on PyPI](https://pypi.org/project/claude-agent-sdk/), [mcp on PyPI](https://pypi.org/project/mcp/))

**Cost note:** the agent calls a model, so the lab needs an Anthropic API key and each run costs a little API credit. The container itself is cheap next to the tokens: the hosting page gives "roughly $0.05 per hour" for a minimal container, against "dollars" for one long session. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) A route with no model call is described at the end of section 5.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." A pipeline runs your agent on a machine you did not set up by hand. A container is how the agent arrives there with everything it needs. This topic supports R4; topics 13.4 and 13.5 build the pipeline jobs.
- **P1** — "Experience building or deploying MCP servers." In module 5 you built a server. Here you package it so that it can run anywhere Docker runs. That is the first half of deploying it. Topic 13.7 does the second half.

**In real systems**

Until now your agent and your MCP server ran on your own machine, started by hand, with settings in your shell. A production system cannot depend on that. It needs three things, and this lesson gives you each one.

1. **A repeatable package.** One image per service, built from a file.
2. **One start command.** Both services come up together, in the right order.
3. **Settings from outside.** The same images run on your laptop and on a server. Only the environment changes.

Topic 13.7 (deploying an agent service) lists this topic as a prerequisite. Keep the files you write here.

---

## 2. Prerequisites

You need two earlier topics.

- **10.4 Docker basics.** You can write a Dockerfile (`FROM`, `WORKDIR`, `COPY`, `RUN`, `USER`, `CMD`), build an image with `docker build`, and start a container with `docker run`. You know what the build context and `.dockerignore` are. You know that `-e KEY` passes an environment variable, that `EXPOSE` only documents a port, and that a key must never go into `ENV`.
- **6.2 Custom tools, MCP servers and hooks inside an SDK agent.** You can give an SDK agent an external MCP server through the `mcp_servers` option. You know the two config shapes: stdio (`command`, `args`) and HTTP (`type`, `url`). You know that tools are named `mcp__<server-name>__<tool-name>`, that they need an entry in `allowed_tools`, and that the first `system` message with subtype `init` reports each server's `status`.

Topic 6.2 itself rests on 5.3 (your own MCP server). This lesson uses that server.

**Setup you need**

- Docker Desktop (macOS or Windows), or Docker Engine plus the Compose plugin. The commands are written `docker compose ...`, with a space and no hyphen. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/)) Install details are in 10.4.
- An Anthropic API key, available as `ANTHROPIC_API_KEY`. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- Your 5.3 server code and your 6.2 agent code. If either is not in a usable state, the lab gives a fallback starter.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Why one `docker run` is no longer enough

In 10.4 you ran one container with one long `docker run` command. Now you have two programs that must work together: the agent and the MCP server. You would need two builds, two run commands, a shared network, and the right start order, every time.

**Docker Compose** is the tool that replaces those commands with one file. You describe every container in the file. Then one command, `docker compose up`, creates and starts all of them. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

### 3.2 The Compose file and a service

The file is named `compose.yaml`. It lives in the project directory. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

A **service** is one entry under the top-level `services:` key. In this lesson it describes one container: which image it uses and how it runs. (This one-line description is our own wording, not a quote from the docs.) We will have two services, named `mcp` and `agent`.

Each service gets its image in one of two ways. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

- `build:` — build the image from a local Dockerfile. The docs example is `build: .`
- `image:` — use an existing public image, such as `image: redis:alpine`.

When you run `docker compose up`, Compose builds the images that have `build:` and pulls those that have `image:`. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

Other service attributes used in this lesson are `environment`, `depends_on`, `healthcheck`, `ports` and `volumes`. Each is explained below. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

### 3.3 The commands

All from the same page. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

| Command | What it does |
|---|---|
| `docker compose up` | Creates and starts all services. |
| `docker compose up -d` | The same, **detached**: in the background, giving your terminal back. |
| `docker compose logs -f` | Follows the logs of all services. |
| `docker compose logs -f mcp` | Follows the logs of one service. |
| `docker compose down` | Stops and removes the containers. |
| `docker compose down -v` | Also removes named volumes. This permanently deletes the data stored in them. |

### 3.4 The network: containers find each other by service name

"By default, Compose sets up a single network for your app." Every service joins it. The network is named `<project-name>_default`. ([networking](https://docs.docker.com/compose/how-tos/networking/))

On that network, "each service registers its name with an internal DNS server". **DNS** is the system that turns a name into a network address. So one container reaches another by its service name. The docs example is `postgres://db:5432`, where `db` is a service name. ([networking](https://docs.docker.com/compose/how-tos/networking/))

For us, that means the agent reaches the server at the host name `mcp`.

Use names, not IP addresses. A container's IP changes when it is recreated. ([networking](https://docs.docker.com/compose/how-tos/networking/))

### 3.5 Ports: host port and container port

You know from 10.4 that a port is a numbered door a network program listens on. In Compose, `ports` entries have the form `HOST_PORT:CONTAINER_PORT`. ([networking](https://docs.docker.com/compose/how-tos/networking/))

- The **host port** is for access from outside the Compose network, for example from your browser on the host.
- "Networked service-to-service communication uses the `CONTAINER_PORT`."

So the agent calls the MCP server on its container port. This works even when the `mcp` service has no `ports:` entry at all. ([networking](https://docs.docker.com/compose/how-tos/networking/))

We will leave `ports:` off the `mcp` service on purpose. Then only containers on the Compose network can reach it. (This is our advice, not from the docs.)

### 3.6 Why the MCP server must change transport

You know from 5.1 and 6.2 that a **transport** is the channel an MCP client and server talk over. There are two in the spec. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

- **stdio:** "The client launches the MCP server as a subprocess." A **subprocess** is a program started by another program. The two talk over the subprocess's standard input and output.
- **Streamable HTTP:** "the server operates as an independent process that can handle multiple client connections". It must provide "a single HTTP endpoint path", for example `https://example.com/mcp`.

In stdio, the agent's side starts the server itself. It cannot start a program that lives in a different container. So an MCP server in its own container needs the Streamable HTTP transport. (The conclusion is our inference from the two spec sentences above.)

If your 6.2 agent used the stdio config, two things change in this lesson: the server's transport, and the agent's `mcp_servers` entry.

### 3.7 Two defaults that block a container from being reached

A server that works on your laptop can be unreachable from another container. Two defaults cause this.

**Default 1 — the listening address.** The server program we use is `uvicorn`. Its `--host` default is `127.0.0.1`. Its docs say: "Use `--host 0.0.0.0` to make the application available on your local network". Its `--port` default is `8000`. ([uvicorn](https://uvicorn.dev/settings/))

`127.0.0.1` is the loopback address you met in 10.4: a machine talking to itself. Inside a container, "itself" means that one container. So a server bound to `127.0.0.1` in the `mcp` container is not reachable from the `agent` container. The fix is `--host 0.0.0.0`. (This last step of reasoning is our inference from the uvicorn default. It is not a sentence from the docs. You will confirm it in the lab.)

**Default 2 — the `Host` header check.** Every HTTP request carries a `Host` header that says which host name the caller used. The Python MCP SDK checks it. Without a `transport_security=` setting, a protection called DNS-rebinding protection is on, and the server accepts only `127.0.0.1:<port>`, `localhost:<port>` and `[::1]:<port>` as `Host`. Any other host gets `421 Misdirected Request`. A bad `Origin` header gets `403 Forbidden`. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

The agent calls `http://mcp:8000/mcp`, so its `Host` is `mcp:8000`. That is not on the default list, so the server refuses it. The fix is to pass an allowlist: `TransportSecuritySettings(allowed_hosts=[...])`. Entries are exact strings. List the bare host name and the `:*` form for any port. Passing a non-localhost `host=` does not allowlist the name. The page says it "only stops the localhost default from arming the protection, which leaves every Host and Origin accepted". So it silently turns the Host and Origin checks off. That is not the fix. Use `allowed_hosts`. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/)) The values `"mcp"` and `"mcp:*"` are our adaptation of the page's `mcp.example.com` example.

### 3.8 Settings from the environment

"A container's environment is not set until there's an explicit entry in the service configuration to make this happen." ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/)) Your shell's variables do not flow into a container by themselves. You must name each one.

The `environment:` attribute has two forms. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

- Mapping: `DEBUG: "true"`
- List: `- DEBUG=true`

A bare name in the list form (`- DEBUG`) takes its value from the shell where Compose runs. There is no warning if it is unset. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

**Interpolation** means Compose replaces `${NAME}` in the Compose file with a value before it starts anything. The value comes from your shell, or from a file named `.env` in the project directory. Compose warns if the variable is set in neither. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

Four operators make interpolation stricter or more forgiving. ([interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/))

| Form | Meaning |
|---|---|
| `${VAR:-default}` | Use `default` if `VAR` is unset or empty. |
| `${VAR-default}` | Use `default` only if `VAR` is unset. |
| `${VAR:?error}` | Stop with an error if `VAR` is unset or empty. |
| `${VAR?error}` | Stop with an error only if `VAR` is unset. |

Use `:?` for a setting the stack cannot run without, such as the API key. Then a missing key fails at `docker compose up`, not in the middle of a run. (Our advice, not from the docs.)

There is also `env_file:`, which loads variables from a file. Paths are relative to `compose.yaml`. Several files are read in order, and later ones can override earlier ones. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

Do not confuse the two files. The project `.env` file feeds `${...}` interpolation in the Compose file. An `env_file:` entry puts variables straight into a container.

**Which value wins.** When the same variable is set in several places, this is the order, highest first. ([precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/))

1. `docker compose run -e` on the command line.
2. `environment` or `env_file`, with the value interpolated from your shell.
3. The `environment` attribute alone in the Compose file.
4. The `env_file` attribute.
5. `ENV` in the image.

### 3.9 Start order: "running" is not "ready"

"On startup, Compose does not wait until a container is 'ready', only until it's running." ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/)) A server process can be running and still not be answering requests.

Two attributes together solve this. ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/))

- A **healthcheck** is a command that Compose runs inside a container, again and again, to decide whether the service is "healthy".
- `depends_on` with a `condition` makes one service wait for another.

The `condition` values:

| Value | The dependent service starts when... |
|---|---|
| `service_started` | the dependency has started (listed on the page, not defined there; this wording is ours). |
| `service_healthy` | the dependency is "healthy", as defined by its `healthcheck`. |
| `service_completed_successfully` | the dependency has run to successful completion. |

The healthcheck keys: `test` (the command, as `["CMD", "redis-cli", "ping"]` or `["CMD-SHELL", "..."]`), `interval`, `timeout`, `retries` and `start_period`. If the test command needs a shell `$` that is meant for the container, write it as `$${VAR}`, so that Compose does not interpolate it (the reason is our inference; the startup-order page shows the `$${POSTGRES_USER}` form in an example without explaining it, and we did not check the interpolation page for a `$$` rule). ([gettingstarted](https://docs.docker.com/compose/gettingstarted/), [startup-order](https://docs.docker.com/compose/how-tos/startup-order/))

### 3.10 What the Agent SDK does inside a container

Four facts from the hosting page. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

- The SDK "spawns and supervises a `claude` CLI subprocess" and talks to it over stdio. That subprocess "itself does not listen on the network". So the agent container opens no port unless your own code does.
- The container needs Python 3.10 or later. The SDK bundles a native Claude Code binary for most installs, so no separate Node.js install is needed.
- The SDK needs outbound HTTPS to `api.anthropic.com`. If the agent uses MCP servers, it needs outbound access to those too. So `--network none` from 10.4 cannot be used on this container.
- The subprocess reads `ANTHROPIC_API_KEY` from its environment.

In this lesson the agent is a **one-shot** container: it reads its task from the `TASK_PROMPT` environment variable, calls the SDK, and exits. The hosting page calls this pattern "ephemeral sessions". ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) The MCP server is the opposite: a long-running container that waits for requests.

The rest of section 3 (3.11 to 3.22) goes deeper into how the images are built, hardened, stopped, logged and shipped. Sections 3.1 to 3.10 are enough to get the stack running. Come back to 3.11 onward when you harden it.

### 3.11 Multi-stage builds (added 2026-11, deepening)

A **stage** is one `FROM` line and the instructions after it. A **multi-stage build** has several stages in one Dockerfile. Only the last stage becomes the final image. That is how you keep build tools out of the image you ship. The docs say multi-stage lets you "reduce the size of your final image" by separating build from output. ([multi-stage](https://docs.docker.com/build/building/multi-stage/), [best-practices](https://docs.docker.com/build/building/best-practices/))

The exact syntax:

- `FROM <image> AS <name>` starts a named stage. Unnamed stages are numbered from 0.
- `COPY --from=<name or index> <src> <dest>` copies files from an earlier stage, or from an external image.
- `docker build --target <name> -t <tag> .` stops the build at one stage. Use it for a debug or test stage that sits next to a lean production stage.
- Name your stages. Then `COPY --from` keeps working if you reorder the instructions. ([multi-stage](https://docs.docker.com/build/building/multi-stage/), [best-practices](https://docs.docker.com/build/building/best-practices/))

### 3.12 The layer cache and why instruction order matters (added 2026-11, deepening)

This answers a question left open in 10.4: why does the Dockerfile copy `requirements.txt` before the code?

The rule: "a layer is reused from the build cache if the instruction and the files it depends on hasn't changed." When one step changes, every step after it is rebuilt. So put steps that change rarely and cost much first. The docs example copies `package.json yarn.lock`, runs the install, and only then copies the rest of the source. ([optimize](https://docs.docker.com/build/cache/optimize/))

The Python version of that order is our adaptation: copy `requirements.txt`, run `pip install`, then `COPY . .`. That is the order of Part 3 below. If you put `COPY . .` first, every code edit reinstalls every package. That is the failure to look for.

Learn it by measuring. Build once. Edit one source file. Rebuild and read which steps say they were cached. Then move `COPY . .` above the install, rebuild, and watch the cache break. (Lab suggestion. Not run.)

Three more tools from the same page. ([optimize](https://docs.docker.com/build/cache/optimize/))

- **`.dockerignore`** sits in the root of the build context. It works like `.gitignore` and "apply[s] to the entire build context, including subdirectories". It keeps the context small and keeps files out of `COPY . .`. The uv guide says to add `.venv`, because it is platform-specific. The Agent SDK secure-deployment page lists `.env`, `.env.local`, `*.pem`, `*.key`, `.npmrc` and `.pypirc` as files that can expose credentials. ([uv-docker](https://docs.astral.sh/uv/guides/integration/docker/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Cache mount.** `RUN --mount=type=cache,target=/root/.npm npm install` keeps a package cache across builds. The cache is not part of the image layer. For `apt`, add `sharing=locked`, because "Apt needs exclusive access to its data". The page gives no pip cache path, so we do not give one.
- **Bind mount.** `RUN --mount=type=bind,target=.` shows files to one `RUN` without adding them to a layer. It is read-only by default.

### 3.13 Choosing and pinning the base image (added 2026-11, deepening)

- **Minimal base.** The best-practices page recommends "a minimal base image that matches your requirements". It gives Alpine, "under 6 MB", as an example. It also recommends a slimmer production image, separate from the build or test image. ([best-practices](https://docs.docker.com/build/building/best-practices/))
- **Alpine and Python wheels.** Alpine uses musl. Whether Python packages with compiled wheels install on it is not on the pages we read. Our advice is to use `python:3.x-slim`, as this lesson does. Confirm in the lab. (Team advice, not from the docs.)
- **Pin by digest.** The form is `FROM alpine:3.21@sha256:<digest>`. The docs say "you're guaranteed to always use the same image version." The trade-off is on the same page: you must update digests yourself, and you give up automatic security fixes. ([best-practices](https://docs.docker.com/build/building/best-practices/))
- **Rebuild regularly.** Images are immutable, so a built image never gets newer packages by itself. `docker build --pull` fetches a newer base. `--no-cache` re-runs every step. Our suggestion: pin by digest and rebuild on a schedule. You get repeatable builds without freezing security fixes. (The schedule is our idea. The trade-off is documented.)

The lesson uses `python:3.13-slim` as a floating tag. It is not a pin. A digest pin is the production choice.

### 3.14 Locking dependencies, with hashes (added 2026-11, deepening)

Pinning `claude-agent-sdk==0.2.189` fixes the version. It does not prove the file you download is the file you expected. pip has a **hash-checking mode** for that. ([secure-installs](https://pip.pypa.io/en/stable/topics/secure-installs/))

- It turns on with `--require-hashes`, or when any requirement has a `--hash`. Once on, it applies to every requirement.
- Every requirement must be pinned (`==`, a URL or a path).
- Syntax in a requirements file: `FooProject == 1.2 \` followed by `--hash=sha256:<hex> \` lines. A package can have several hashes, for different wheels and source files.
- It guards "against remote tampering and network issues". `sha256` is recommended. `md5`, `sha1` and `sha224` are excluded.
- The page does not describe how to produce the hashes (the `pip hash` command). We do not teach it from memory. Look it up in the lab.

**uv route (optional).** The uv Docker guide pins the tool by digest: `COPY --from=ghcr.io/astral-sh/uv@sha256:<digest> /uv /uvx /bin/`. It runs `uv sync --frozen --no-install-project` first, with only `uv.lock` and the project file present. Then it does `COPY . /app`, then `uv sync --locked`. A multi-stage build copies the result with `COPY --from=builder /app/.venv /app/.venv`. It also sets `ENV UV_COMPILE_BYTECODE=1`, and for a cache mount `--mount=type=cache,target=/root/.cache/uv` with `ENV UV_LINK_MODE=copy`. The guide "does not cover running as a non-root user"; its paths use `/root`. ([uv-docker](https://docs.astral.sh/uv/guides/integration/docker/)) We saw this guide only as processed text, so check the full listing on the page before you copy it.

### 3.15 Build-time secrets (added 2026-11, deepening)

Section 3.8 was about run-time settings. A secret needed while building (for example a token for a private package index) is a different problem.

- "It isn't recommended to use build arguments for passing secrets." `ARG` values are "visible in the `docker history` command". `ENV` persists into every container run from the image.
- Use a secret mount: `RUN --mount=type=secret,id=<name>`. It appears at `/run/secrets/<id>`. `target=` picks another path and `env=` exposes it as an environment variable for that step. Build with `docker build --secret id=<name>,src=<file>`.
- In Compose, a build secret is `build: secrets:` on the service plus a top-level `secrets:` entry, such as `npm_token:` with `environment: NPM_TOKEN`.

([dockerfile-ref](https://docs.docker.com/reference/dockerfile/), [build-secrets](https://docs.docker.com/build/building/secrets/), [compose-secrets](https://docs.docker.com/compose/how-tos/use-secrets/), [secrets-ref](https://docs.docker.com/reference/compose-file/secrets/))

This stack needs no build-time secret. Our reading: the only key it has is the run-time `ANTHROPIC_API_KEY`. A good lab check is to put a fake key in `ARG`, run `docker history`, and see it. Then repeat with a secret mount. (Not run.)

### 3.16 Hardening: the Compose names (added 2026-11, deepening)

In 10.4 you used flags with `docker run`. Here are the same controls as Compose attributes. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [run-ref](https://docs.docker.com/reference/cli/docker/container/run/))

| Compose attribute | `docker run` flag | What it does |
|---|---|---|
| `read_only: true` | `--read-only` | The container gets a read-only root filesystem. Writes are allowed only to specified volumes. |
| `cap_drop: [ALL]` | `--cap-drop ALL` | Removes Linux capabilities such as `NET_ADMIN` and `SYS_ADMIN`. By default Docker already drops "most potentially dangerous" ones. |
| `security_opt: ["no-new-privileges:true"]` | `--security-opt no-new-privileges` | "Prevents processes from gaining privileges through setuid binaries." The page says the value may be left out for boolean options. |
| `user: "1000:1000"` | `--user 1000:1000` | Overrides the user that runs the container process. |
| `tmpfs: [/tmp]` | `--tmpfs /tmp:rw,noexec,nosuid,size=100m` | A temporary writable filesystem, cleared when the container stops. |
| `pids_limit` | `--pids-limit 600` | Caps the number of processes, "to prevent fork bombs". `-1` means unlimited. |
| `mem_limit`, `cpus` | `--memory 2g`, `--cpus 2` | Memory and CPU caps. In Compose `cpus: 0.000` means no limit. |

**Careful with `tmpfs`.** The short form `tmpfs: [/tmp]` does not carry `noexec`, `nosuid` or `size=100m`, so it is less restrictive than the secure-deployment flag. The Compose page shows an option form after a colon, for example `- /data:mode=755,uid=1009,gid=1009`. That example shows `mode`, `uid` and `gid`. We did not verify that `noexec`, `nosuid` or `size` are accepted in that form, so check with `docker inspect` before you rely on them. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

The Compose spellings are our mapping from the flags. The page's own `cap_drop` example lists `NET_ADMIN` and `SYS_ADMIN`; the value `ALL` is our adaptation of the flag. On containers, the secure-deployment page says isolation strength is "Setup dependent", and containers share the host kernel. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Resource limits under `deploy`.** `deploy.resources.limits` means "The platform must prevent the container from allocating more resources". `reservations` means it "must guarantee ... at least the configured amount". Examples: `cpus: '0.50'`, `memory: 50M`. The deploy page does not say whether plain Compose (not Swarm) applies these. Treat it as unconfirmed. Use the service-level `mem_limit`, `cpus` and `pids_limit`, then check with `docker stats` and `docker inspect`. ([deploy](https://docs.docker.com/reference/compose-file/deploy/), [container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

**What each control breaks.** Add one at a time and run the stack after each. `read_only` breaks any write outside a mount or tmpfs. A non-root `user` breaks any directory owned by root. For the agent, the SDK's `CLAUDE_CONFIG_DIR` (cookbook default `/data`) and the home directory then need a writable volume or tmpfs. That link is our inference, so confirm it by running. ([hosting cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting))

`--network none` is in the secure-deployment command. It does not suit the agent here, because the agent must reach `api.anthropic.com`. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

### 3.17 Healthcheck exit codes and the Dockerfile `HEALTHCHECK` (added 2026-11, deepening)

This closes the open question about how a healthcheck command is judged. The Dockerfile reference defines the exit codes. ([dockerfile-ref](https://docs.docker.com/reference/dockerfile/))

| Exit code | Meaning |
|---|---|
| `0` | success, the container is healthy |
| `1` | unhealthy |
| `2` | reserved. Do not use it. |

Defaults when you leave a key out: `--interval` 30s, `--timeout` 30s, `--start-period` 0s, `--start-interval` 5s (needs Docker Engine 25.0+), `--retries` 3. ([dockerfile-ref](https://docs.docker.com/reference/dockerfile/))

In Compose, `healthcheck.test` is a list whose first item is `NONE`, `CMD` or `CMD-SHELL`. A plain string means `CMD-SHELL` plus that string, run under `/bin/sh` on Linux. `NONE`, or `disable: true`, turns off a healthcheck that came with the image. When you omit a key, Compose uses the Dockerfile defaults. The page's example values (`interval: 1m30s`, `start_period: 40s` and so on) are examples, not defaults. The Compose page does not define exit codes itself, so we rely on the Dockerfile reference. The page says `interval`, `timeout`, `start_period` and `start_interval` are given as durations, and that duration format carries an "Introduced in Docker Compose version 2.20.2" note. The page does not say when `healthcheck` itself was introduced. ([workload-spec](https://docs.docker.com/reference/compose-file/workload-spec/))

### 3.18 Stopping cleanly: exec form, PID 1 and signals (added 2026-11, deepening)

- **Exec form** is `CMD ["executable","param"]`. The Dockerfile reference calls it "the preferred form" and "recommended for any service-based image".
- **Shell form** is `CMD executable param`. It runs under `/bin/sh -c`, so "the executable will not be the container's `PID 1`, and will not receive Unix signals". If you must use shell form, prefix the command with `exec`, so that `docker stop` reaches your process.
- **Stop sequence.** `STOPSIGNAL` defaults to `SIGTERM`. In Compose, `stop_signal` defaults to `SIGTERM` and `stop_grace_period` defaults to 10 seconds, after which the container gets `SIGKILL`. Examples of the value are `1s` and `1m30s`.
- **`init: true`** runs an init process as PID 1 "that forwards signals and reaps processes". The CLI flag is `docker run --init`.

([dockerfile-ref](https://docs.docker.com/reference/dockerfile/), [best-practices](https://docs.docker.com/build/building/best-practices/), [container-spec](https://docs.docker.com/reference/compose-file/container-spec/), [run-ref](https://docs.docker.com/reference/cli/docker/container/run/))

The Dockerfiles in this lesson already use exec form. A good lab: change the `mcp` `CMD` to shell form, run `docker compose stop mcp`, and time it. The prediction from the docs is that it waits the full 10 seconds and then gets `SIGKILL`. Repeat with exec form. (Prediction, not run.)

`USER`: "If a service can run without privileges, use `USER` to change to a non-root user." Create the user and group first and give an explicit UID and GID. Avoid `sudo`, because it interferes with signal forwarding. A user with no primary group runs the following instructions under the `root` group. ([best-practices](https://docs.docker.com/build/building/best-practices/), [dockerfile-ref](https://docs.docker.com/reference/dockerfile/))

### 3.19 Override files, profiles and Compose Watch (added 2026-11, deepening)

**Override files.** Compose reads `compose.yaml` and, if it exists, `compose.override.yaml` from the same directory. `-f` (repeatable) or the `COMPOSE_FILE` variable picks other files. They merge in command-line order. Example: `docker compose -f compose.yaml -f compose.prod.yaml up -d`. That leaves out the dev override. ([merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/))

Merge rules:

| Kind of option | What happens |
|---|---|
| Single value (`image`, `command`, `mem_limit`) | The later file replaces it. |
| Sequence (`ports`, `expose`, `dns`, `tmpfs`) | The lists are joined. |
| `environment`, `labels` | Merged by key. The later file wins. |
| `volumes` | Merged by container mount path. |
| `healthcheck.test` | Replaced, not appended. |

`command:` is the Compose key that replaces the image's default command for a service; the merge page lists it as a single-value option, and the lab uses it (`command: ["python", "probe.py"]`). Relative paths resolve against the first (base) file. `docker compose config` prints the merged result, so use it to check a merge. ([merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/)) One consequence we infer: because sequences are joined, an override cannot remove a `ports:` entry that the base file has. Keep `ports:` out of the base file.

**Profiles.** `profiles: ["tools"]` on a service means it starts only when that profile is active. Services with no profile always start. Turn one on with `docker compose --profile debug up` or `COMPOSE_PROFILES=debug` (comma-separated for several, `--profile "*"` for all). Naming a profiled service on the command line, as in `docker compose run db-migrations`, activates its profile and starts its `depends_on` services. Profile names match `[a-zA-Z0-9][a-zA-Z0-9_.-]+`. A dependency of a profiled service must be in the same profile, be started separately, or have no profile. ([profiles](https://docs.docker.com/compose/how-tos/profiles/))

**Compose Watch.** It rebuilds or syncs while you edit. Each rule under `develop.watch` needs `path` and `action`. ([file-watch](https://docs.docker.com/compose/how-tos/file-watch/))

| Action | Effect |
|---|---|
| `sync` | Copy changed files into the container. |
| `rebuild` | Build a new image and replace the container. |
| `sync+restart` | Sync, then restart. |

Options: `target`, `ignore` (relative to the rule's `path`) and `initial_sync`. Start with `docker compose up --watch` or `docker compose watch`; the second separates your app logs from build and sync events. Limits: only services with `build` are tracked, there are no glob patterns, the image must contain `stat`, `mkdir` and `rmdir`, and the container `USER` must be able to write to the target (use `COPY --chown`). The page does not show a standalone `restart` action or `sync+exec`, so we do not teach them.

### 3.20 Logging and rotation (added 2026-11, deepening)

The default log driver is `json-file`. "By default, no log-rotation is performed", so a chatty container can fill the disk. Two ways out. ([logging](https://docs.docker.com/engine/logging/configure/))

- Use the `local` driver, which "is recommended as it performs log-rotation by default".
- Keep `json-file` and set `max-size` (for example `10m`) and `max-file` (for example `3`). These go in `daemon.json` under `log-opts` (values must be strings), or per container with `--log-opt NAME=VALUE`.

Check the current default with `docker info --format '{{.LoggingDriver}}'`. Changes in `daemon.json` affect only newly created containers. The default delivery mode is blocking. `mode: non-blocking` uses a buffer (`max-buffer-size`, default `1m`) and drops messages when the buffer is full. In Compose the syntax is `logging:` with `driver:` and `options:`. A Compose `json-file` `max-size` example was not on the pages we read, so write it from the key names above and check it in the lab. ([logging](https://docs.docker.com/engine/logging/configure/), [container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

### 3.21 Tagging, building in CI, scanning and SBOMs (added 2026-11, deepening)

**Build and push in CI.** The Docker docs give a GitHub Actions workflow. It uses `docker/metadata-action@v6` (tags and labels from the Git ref), `docker/login-action@v4` (skipped on pull requests), `docker/setup-buildx-action@v4` and `docker/build-push-action@v7` with `push: ${{ github.event_name != 'pull_request' }}`. It needs a repository secret `DOCKERHUB_TOKEN` (an access token with push permission) and a repository variable `DOCKERHUB_USERNAME`. The workflow sets `permissions: contents: read`. The page documents no cache options. ([github-actions](https://docs.docker.com/build/ci/github-actions/)) The exact tag rules the metadata action applies are not on that page, and our sources give no policy for which tag a release should get (semver versus `latest`). The manual commands are in the next subsection.

#### Tag, push and read a digest by hand (added 2026-11, deepening)

CI does these steps for you. Here they are as plain commands. ([image-tag](https://docs.docker.com/reference/cli/docker/image/tag/), [image-push](https://docs.docker.com/reference/cli/docker/image/push/), [imagetools-inspect](https://docs.docker.com/reference/cli/docker/buildx/imagetools/inspect/))

- **Tag.** `docker image tag SOURCE_IMAGE[:TAG] TARGET_IMAGE[:TAG]` "creates a tag TARGET_IMAGE that refers to SOURCE_IMAGE". Our reading: a tag is a second name for the same image. No data is copied. The docs example is `docker tag httpd:test fedora/httpd:version1.0.test`.
- **Name form.** A target can carry a registry host and a namespace in front of the name: `registry-host:5000/myadmin/rhel-httpd:latest` is host `registry-host:5000`, namespace `myadmin`, name `rhel-httpd`, tag `latest`. (Our breakdown of the docs example.)
- **Push is a separate step.** `docker image push [OPTIONS] NAME[:TAG]` "uploads an image to a registry". It pushes the name you give it, so tag first. The docs pair is:

```console
docker image tag rhel-httpd:latest registry-host:5000/myadmin/rhel-httpd:latest
docker image push registry-host:5000/myadmin/rhel-httpd:latest
```

Adapted to this stack (the registry host and namespace are placeholders, ours):

```console
docker image tag agent-stack-mcp:latest registry-host:5000/myadmin/agent-stack-mcp:latest
docker image push registry-host:5000/myadmin/agent-stack-mcp:latest
```

Not run by the content team — you will run and verify it in the lab.

- **Failure mode.** Pushing a bare local name, such as `docker image push agent-stack-mcp:latest`, gives the registry no host or namespace to send it to. Our expectation (not shown on the page): it does not go to your registry. Tag with the full target name first, then push that name. Also sign in first; the CI workflow signs in before it pushes. The exact error text is not in our sources.
- **Read the digest.** `docker buildx imagetools inspect <image>` ("Show details of an image in the registry") prints a `Digest:` line, for example `Digest: sha256:21a3...` for `alpine`. Copy that value into `FROM image@sha256:...` to pin it, as in 3.13. The page has no digest-only example, so the use in `FROM` rests on 3.13.

**Scan.** `docker scout quickview <image>` shows vulnerability counts for the image and its base image. `docker scout cves <image>` shows a package table; flags include `--format`, `--only-vuln-packages` and `--only-severity`. `docker scout compare` compares two images. No account is stated as required for local analysis, and one-off analysis stores no image data. The page does not describe `docker scout sbom`, so we leave it out. ([scout](https://docs.docker.com/scout/explore/analysis/))

**SBOM.** An **SBOM** (software bill of materials) is a list of what is inside an image. Create one at build time with `docker buildx build --attest type=sbom ...`, or the short form `--sbom=true`. To check locally, add `--output type=local,dest=out .` and look for `sbom.spdx.json`. To read the SBOM of a pushed image, use `docker buildx imagetools inspect <ns>/<image>:<version> --format "{{ json .SBOM.SPDX }}"`. The default generator is the BuildKit Syft scanner plugin. `--attest type=sbom,generator=<image>` swaps it. ([sbom](https://docs.docker.com/build/metadata/attestations/sbom/))

### 3.22 Getting the API key from a secret file (added 2026-11, deepening)

Compose secrets arrive as files at `/run/secrets/<secret_name>` (Linux containers only). The `*_FILE` convention, for example `MYSQL_PASSWORD_FILE: /run/secrets/db_password`, is read by those images. Compose itself does not do it. Top-level `secrets` can come from `file` or `environment` (Compose only). A service sees a secret only if a `secrets` attribute grants it. The pages we read did not show the service-level long syntax (`uid`, `gid`, `mode`), so we cannot say what file mode the secret has. Whether a non-root user can read the file is unconfirmed. ([compose-secrets](https://docs.docker.com/compose/how-tos/use-secrets/), [secrets-ref](https://docs.docker.com/reference/compose-file/secrets/))

The Claude side, from the authentication page: `ANTHROPIC_API_KEY` is "sent as the `X-Api-Key` header". In non-interactive mode "the key is always used when present". The documented order starts with cloud-provider variables, then `ANTHROPIC_AUTH_TOKEN`, then `ANTHROPIC_API_KEY`, then the output of `apiKeyHelper`, then `CLAUDE_CODE_OAUTH_TOKEN`. **No `*_FILE` variable for the key appears on that page.** ([authentication](https://code.claude.com/docs/en/authentication))

So you have three options. In order of how much we can vouch for them:

1. **Environment variable.** Simple. Subject to the exposure warning in section 6.
2. **A proxy outside the container.** The secure-deployment page recommends not giving the agent the credential at all. A proxy outside the agent's boundary injects the key. You point the agent at it with `ANTHROPIC_BASE_URL` (sampling requests only) or `HTTP_PROXY` / `HTTPS_PROXY`. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
3. **`apiKeyHelper`.** This setting "run[s] a shell script that returns an API key". It applies "to the CLI and the surfaces that wrap it, including ... the Agent SDK". If the helper fails, times out or prints nothing, requests fail with `Your apiKeyHelper script is failing` within three attempts. A helper slower than 10 seconds shows a warning. The Python SDK loads user, project and local settings by default, and `ClaudeAgentOptions(settings=...)` accepts "a path to a settings file or an inline JSON string". Because `ANTHROPIC_API_KEY` ranks above `apiKeyHelper`, the variable must be unset. ([authentication](https://code.claude.com/docs/en/authentication), [python-sdk](https://code.claude.com/docs/en/agent-sdk/python))

**What we could not verify about option 3.** We could not read the `apiKeyHelper` entry in the settings reference (value format, any refresh variable). So we do not know that a helper reading `/run/secrets/...` works end to end inside an SDK container. It is untested. We give no code for it. If you try it, treat it as an experiment and record what you see.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart LR
    subgraph HOST["Your machine (the host)"]
        ENV[".env file or shell<br/>ANTHROPIC_API_KEY, TASK_PROMPT"]
        CF["compose.yaml"]
        subgraph NET["Compose network: project-name_default"]
            MCP["service: mcp<br/>uvicorn on 0.0.0.0:8000<br/>endpoint /mcp<br/>healthcheck<br/>no ports published"]
            AGENT["service: agent<br/>agent.py + claude CLI subprocess<br/>one-shot, exits when done"]
        end
    end
    API["api.anthropic.com"]

    ENV -->|"interpolation of the ${...} values"| CF
    CF -->|"docker compose up"| NET
    MCP -.->|"healthy"| AGENT
    AGENT -->|"http://mcp:8000/mcp"| MCP
    AGENT -->|"outbound HTTPS"| API
```

### Project folder

```text
agent-stack/
  compose.yaml
  .env              (your real values; never committed)
  .env.example      (names only; committed)
  .gitignore        (lists .env)
  mcp/
    Dockerfile
    .dockerignore
    requirements.txt
    server.py       (your 5.3 server, changed to HTTP)
  agent/
    Dockerfile
    .dockerignore
    requirements.txt
    agent.py        (your 6.2 agent, changed to read settings from the environment)
```

The folder name and layout are our own choice. One subfolder per service gives each image its own small build context.

### Step by step

1. **You run `docker compose up`.** Compose reads `compose.yaml` from the project directory. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))
2. **Compose interpolates.** Each `${...}` is replaced from your shell or the project `.env` file. A `${VAR:?error}` whose variable is unset or empty stops everything here, before any container starts. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/), [interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/))
3. **Compose builds the images.** Both services have `build:`, so each image is built from its Dockerfile. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))
4. **Compose creates one network.** Both services join it, and each registers its service name with the internal DNS server. ([networking](https://docs.docker.com/compose/how-tos/networking/))
5. **The `mcp` container starts.** Its command runs `uvicorn`, which listens on `0.0.0.0:8000` because we pass `--host 0.0.0.0`. ([uvicorn](https://uvicorn.dev/settings/))
6. **Compose runs the healthcheck** inside the `mcp` container, using `interval`, `timeout`, `retries` and `start_period`, until the service is "healthy". ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/))
7. **The `agent` container starts.** It waited because of `depends_on` with `condition: service_healthy`. ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/))
8. **`agent.py` reads its settings** from environment variables and calls the SDK. The SDK starts the `claude` CLI subprocess, which reads `ANTHROPIC_API_KEY` from the environment. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
9. **The agent connects to the MCP server** at `http://mcp:8000/mcp`. The name `mcp` is resolved by the Compose DNS. The port is the container port. `/mcp` is the path the README quickstart shows for the `mcp run ... --transport streamable-http` route (`http://localhost:8000/mcp`). That `streamable_http_app()` under `uvicorn server:app` serves the same path is our inference; no source states it. Lab Step 5 (a non-404 probe status) confirms it. ([networking](https://docs.docker.com/compose/how-tos/networking/), [mcp on GitHub](https://github.com/modelcontextprotocol/python-sdk))
10. **The server checks the `Host` header.** `mcp:8000` passes because we allowlisted `"mcp"` and `"mcp:*"`. Without that, the reply is `421 Misdirected Request`. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
11. **The `init` message reports the connection.** Its `status` for the server is `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. A failed connection does not raise an exception, and Claude can fall back to built-in tools. So the script prints the status. Do not treat `"pending"` as a failure on its own: it can mean the server has not connected yet, or that its tool list came from a cache. Check for `"failed"` or `"needs-auth"`. An HTTP server without a cached tool list delays the first turn until it connects, up to 30 seconds by default. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
12. **The agent works.** It calls the model over outbound HTTPS and calls tools on the `mcp` container. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
13. **The agent prints its result and exits.** The `mcp` container keeps running.
14. **You run `docker compose down`.** The containers are stopped and removed. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

### Inside the image build and the shutdown (added 2026-11, deepening)

The 14 steps above treat "Compose builds the images" as one box. Here is what happens inside step 3, and what happens when a container stops.

```mermaid
flowchart LR
    CTX["build context<br/>(minus .dockerignore)"] --> B["stage: builder<br/>install packages"]
    B -->|"COPY --from=builder"| F["final stage<br/>code + packages only<br/>USER non-root<br/>exec-form CMD"]
    F --> IMG["image"]
    IMG -->|"scan, SBOM, tag, push (CI)"| REG["registry"]
```

Build, step by step. ([multi-stage](https://docs.docker.com/build/building/multi-stage/), [optimize](https://docs.docker.com/build/cache/optimize/))

- **B1.** Docker sends the build context to the builder. `.dockerignore` removes files first.
- **B2.** Each instruction is checked against the cache. A cached layer is reused if the instruction and its files are unchanged. The first changed step, and every step after it, runs again.
- **B3.** The builder stage installs dependencies. Its tools and caches stay in that stage.
- **B4.** The final stage starts from a clean base and uses `COPY --from=builder` to take only the result.
- **B5.** The last stage is the image. Scanning, the SBOM, tagging and pushing happen after this, usually in CI (3.21).

Shutdown, step by step. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/), [dockerfile-ref](https://docs.docker.com/reference/dockerfile/))

- **S1.** `docker compose stop` or `down` sends `SIGTERM` (the default `stop_signal`) to PID 1 of each container.
- **S2.** With exec form, PID 1 is your program, so it receives the signal. With shell form, PID 1 is `/bin/sh -c` and your program does not receive it.
- **S3.** Compose waits `stop_grace_period` (10 seconds by default).
- **S4.** If the container is still running, it gets `SIGKILL`.

---

## 5. Small working example

Five small files. The first two change your existing code. The last three are new.

### Part 1 — `mcp/server.py`: switch the server to HTTP (learning prototype)

Keep your 5.3 tool definitions as they are. Add these lines at the bottom of the file. Remove any line that ran the server over stdio.

```python
from mcp.server.transport_security import TransportSecuritySettings

# `mcp` is the server object you created in topic 5.3.
# Your tool definitions stay above this line, unchanged.

security = TransportSecuritySettings(
    allowed_hosts=["mcp", "mcp:*"],
)
app = mcp.streamable_http_app(transport_security=security)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Python MCP SDK deploy page. What we changed: the host names `mcp.example.com` and `mcp.example.com:*` became `mcp` and `mcp:*`, and we dropped `allowed_origins`, which the page says matters only for browser clients. Source: [mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/)

**What each important part does**

- `TransportSecuritySettings(allowed_hosts=[...])` replaces the default host list. `"mcp"` is the Compose service name. `"mcp:*"` allows that name with any port. Entries are exact strings, so both forms are listed. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- `mcp.streamable_http_app(...)` builds an **ASGI app**: a Python web application object that a server program such as `uvicorn` can run. (This one-line meaning is our own wording.) You run it with `uvicorn server:app`, where `server` is the file name and `app` is the variable. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- The page also offers `mcp.run("streamable-http")`, which "starts exactly one uvicorn process". We do not use it, because the page does not show how to give it a host and port. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- The server object. The package's README quickstart defines a server with `from mcp.server import MCPServer`, `mcp = MCPServer("Demo")` and `@mcp.tool()`. The deploy page also uses `MCPServer` and shows `mcp.streamable_http_app(transport_security=...)`. So `mcp` above is that `MCPServer` instance. Older tutorials use `FastMCP` and may differ. ([mcp on GitHub](https://github.com/modelcontextprotocol/python-sdk), [mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- The README also shows a simpler route: `mcp run server.py --transport streamable-http`, serving at `http://localhost:8000/mcp`. It does not mention `uvicorn`. The deploy page is our only source for the `uvicorn` route used here. ([mcp on GitHub](https://github.com/modelcontextprotocol/python-sdk))

### Part 2 — `agent/agent.py`: read every setting from the environment (learning prototype)

```python
import asyncio
import os
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main():
    options = ClaudeAgentOptions(
        mcp_servers={
            "tickets": {"type": "http", "url": os.environ["MCP_URL"]},
        },
        allowed_tools=["mcp__tickets__*"],
        max_turns=20,
    )
    async for message in query(prompt=os.environ["TASK_PROMPT"], options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("MCP servers:", message.data.get("mcp_servers"))
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from two docs samples, merged: the HTTP `mcp_servers` block from the Agent SDK MCP page, and the one-shot entrypoint from the hosting page. What we changed: the server key `secure-api` became `tickets` (the name used in 6.2); the fixed URL became `os.environ["MCP_URL"]`; we removed the `headers` entry with its bearer token, because this server has no authentication yet. Sources: [sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting)

**What each important part does**

- `{"type": "http", "url": ...}` is the HTTP config shape. In 6.2 Part 3 this entry was `{"command": ..., "args": [...]}`. That is the one change on the agent side. Use `"http"` as the type; the SDK type declares only `"http"`. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `os.environ["MCP_URL"]` reads the server address from the environment. The Compose file will set it to `http://mcp:8000/mcp`. Nothing about the network is written into the code. `os.environ[...]` raises an error at once if the variable is missing, which is what you want (topic 1.6).
- `allowed_tools=["mcp__tickets__*"]` approves every tool of the server registered under the key `tickets`. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `os.environ["TASK_PROMPT"]` is the task. The hosting page's one-shot pattern reads the task from this variable. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- `max_turns=20` is the hard stop. When the limit is hit, the result has `subtype` `error_max_turns`, and `query()` raises after yielding it. Wrap the loop in `try` if the container must exit cleanly. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- The `init` print is your only signal that the server connected. Look for `"failed"` or `"needs-auth"`. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `ANTHROPIC_API_KEY` does not appear in the code. The SDK's subprocess reads it from the environment itself. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

### Part 3 — `mcp/Dockerfile` (learning prototype)

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Not run by the content team — you will run and verify it in the lab.

This is the Dockerfile from topic 10.4 with three changes: `ENV PYTHONUNBUFFERED=1` and `EXPOSE 8000`, both of which the official hosting cookbook's Dockerfile has, and a new `CMD`. The `uvicorn` flags are from the uvicorn settings page. Sources: [cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting), [uvicorn](https://uvicorn.dev/settings/)

**What each important part does**

- `FROM` through `USER app` is what you wrote in 10.4. Nothing new.
- `ENV PYTHONUNBUFFERED=1` is copied from the cookbook Dockerfile. ([cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting)) It makes Python print logs immediately instead of holding them in a buffer, so `docker compose logs` shows output promptly. (That explanation is ours, not from a cited page.) This `ENV` is not a secret, so it is safe in the image.
- `EXPOSE 8000` documents the port. It publishes nothing, as you learned in 10.4.
- `CMD [...]` starts `uvicorn` in exec form. `server:app` points at the `app` variable from Part 1. `--host 0.0.0.0` replaces the `127.0.0.1` default, so other containers can connect. `--port 8000` is the default, written out so the file says what it does. ([uvicorn](https://uvicorn.dev/settings/))
- `mcp/requirements.txt` holds `mcp==2.3.0` and `uvicorn`. ([mcp on PyPI](https://pypi.org/project/mcp/)) No page we read gives a `pip install uvicorn` line or says whether `mcp` already installs it, so we list it to be safe. Check in the lab.

**The agent's Dockerfile** is the same file with three differences. (1) `agent/requirements.txt` holds `claude-agent-sdk==0.2.189`. ([claude-agent-sdk on PyPI](https://pypi.org/project/claude-agent-sdk/)) (2) There is no `EXPOSE` line, because the agent listens on no port. (3) The last line is `CMD ["python", "./agent.py"]`. Any slim Python tag at 3.10 or later satisfies the SDK, so `3.13-slim` is an example. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) The tag `3.13-slim` is listed on Docker Hub. ([python on Docker Hub](https://hub.docker.com/_/python))

**Known weakness, left in on purpose:** for the agent image, leave out the two non-root user lines at first. The SDK writes state to disk (section 6). The sources do not list which directories a non-root user must be able to write to. The docs' guidance is `USER` with an explicit UID and GID, and writable tmpfs paths such as `/home/agent`. The link to `CLAUDE_CONFIG_DIR` is our inference. Get the stack working, then add the user back (Part 7 shows the Compose side) and see what breaks. Switching user breaking writes is the documented effect you met in 10.4.

Each service folder also gets the `.dockerignore` from 10.4, listing `.env` and `.venv`.

### Part 4 — `compose.yaml` (learning prototype)

```yaml
services:
  mcp:
    build: ./mcp
    healthcheck:
      test: ["CMD", "python", "-c", "import socket; socket.create_connection(('127.0.0.1', 8000), 2)"]
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s

  agent:
    build: ./agent
    environment:
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"
      TASK_PROMPT: "${TASK_PROMPT:-List the tools you have from the tickets server}"
      MCP_URL: "http://mcp:8000/mcp"
    depends_on:
      mcp:
        condition: service_healthy
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the final Compose file on the Compose get-started page. What we changed: the services `web` and `redis` became `agent` and `mcp`; both services use `build:` with a subfolder path, where the original has `build: .` and `image: redis:alpine`; the `ports` and `volumes` entries were removed; the environment uses the mapping form with the `:?` and `:-` operators; the healthcheck `test` is our own. Sources: [gettingstarted](https://docs.docker.com/compose/gettingstarted/), [interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

**What each important part does**

- `build: ./mcp` and `build: ./agent` tell Compose to build each image from the Dockerfile in that folder. The docs example is `build: .`; pointing at a subfolder is our adaptation and was not checked against the Compose reference. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))
- The `mcp` service has **no `ports:` entry**. The agent still reaches it, because service-to-service traffic uses the container port. Nothing on your host, or outside it, can. ([networking](https://docs.docker.com/compose/how-tos/networking/))
- `healthcheck.test` is our own command. It is not from the docs. It uses Python's standard library to open a connection to port 8000 from inside the `mcp` container. If nothing is listening, Python raises an error. The Dockerfile reference says exit code `0` means healthy and `1` means unhealthy (section 3.17). We expect an uncaught Python error to end the command with a non-zero code; that expectation is ours, so verify in the lab that the service becomes healthy.
- `interval`, `timeout`, `retries` and `start_period` are copied from the docs example. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))
- `ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"` passes the key from your shell or `.env` file into the container, and stops with an error if it is unset or empty. ([interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)) The key's value is never written in this file.
- `TASK_PROMPT: "${TASK_PROMPT:-...}"` uses your value if you set one, and the default text otherwise. ([interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)) Note: this default assumes your own 5.3 tools are on the `tickets` server. The lab uses a starter server with an `add` tool, so its default prompt is different (it asks the agent to add 2 and 3). Use the prompt that matches the server you run.
- `MCP_URL: "http://mcp:8000/mcp"` is a plain value. `mcp` is the service name, `8000` the container port, `/mcp` the endpoint. The `/mcp` path comes from the README quickstart, not from the deploy page; for the `uvicorn` route it is inferred. If the lab probe returns 404, the path is probably wrong for this route: check the server's startup log and the SDK docs for the real path, then change `MCP_URL`. ([networking](https://docs.docker.com/compose/how-tos/networking/), [mcp on GitHub](https://github.com/modelcontextprotocol/python-sdk))
- `depends_on` with `condition: service_healthy` makes the agent wait until the healthcheck passes. ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/))
- Only the `agent` service receives the API key. The MCP server does not need it, so it does not get it.

### Part 5 — the settings files and the run (learning prototype)

`.env.example`, committed, with names only:

```text
ANTHROPIC_API_KEY=
TASK_PROMPT=
```

Keep your real API key in your shell, not in a file on disk:

```console
export ANTHROPIC_API_KEY=your-key-here
```

Use a `.env` file only for non-secret settings such as `TASK_PROMPT`. Copy `.env.example` to `.env`, fill in `TASK_PROMPT` only, and list `.env` in `.gitignore` and in each `.dockerignore`. (This is our advice, not from the docs.) A value set in your shell wins over the same name in `.env`. ([precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/)) Then:

```console
docker compose up -d
docker compose logs -f agent
docker compose logs -f mcp
docker compose down
```

Not run by the content team — you will run and verify it in the lab.

The four commands are from the Compose get-started page; the service names are ours. Source: [gettingstarted](https://docs.docker.com/compose/gettingstarted/)

**What each important part does**

- `docker compose up -d` builds both images, then starts `mcp`, waits for it to be healthy, and starts `agent`, all in the background.
- `docker compose logs -f agent` shows the agent's output. Read two things: the `MCP servers:` line with the connection status, and the final result.
- `docker compose logs -f mcp` shows the server's side of the same run.
- `docker compose down` stops and removes both containers. Anything the agent wrote inside its container is gone (section 6).

**Commands you will want, but which the sources here do not confirm.** Check each against the Compose docs in the lab before relying on it.

- `docker compose up --build` — our suggested way to make sure images are rebuilt after you change code. It runs in the foreground; press Ctrl+C to stop it, or use `up -d --build`.
- `docker compose run --rm agent` — our suggested way to run the agent again against a server that is already running. The precedence page confirms that `docker compose run -e` exists and that its values win over everything else. ([precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/))
- `docker compose config` — prints the merged and interpolated configuration. The merge page confirms this meaning. ([merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/)) `docker compose exec` — our suggested way to look inside a running container. Not opened in our sources.

**No-model route.** If you have no API key, or no working 5.3 or 6.2 code, the lab gives a fallback: the `agent` container runs a small script that connects to the MCP server as a client, lists its tools and prints their names. That proves the two containers can talk, with no model call and no cost. (Our design. The fallback code is in the lab, not in this lesson.)

**What this prototype does not do**

- The MCP server has no authentication. It is protected only by not being published.
- The key travels as an environment variable, not as a file secret (section 6).
- The agent's state is lost when its container is removed.
- The agent image runs as root until you add the user lines back.
- The healthcheck proves that the port accepts connections. It does not prove that the MCP endpoint answers correctly.

### Part 6 — `mcp/Dockerfile` as a multi-stage build (added 2026-11, deepening) (learning prototype)

This replaces Part 3's Dockerfile once the stack works. It keeps the cache-friendly order and adds a builder stage and an explicit UID and GID.

```dockerfile
FROM python:3.13-slim AS builder
WORKDIR /app
COPY requirements.txt ./
RUN python -m venv /app/.venv \
 && /app/.venv/bin/pip install --no-cache-dir -r requirements.txt

FROM python:3.13-slim AS final
ENV PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"
WORKDIR /usr/src/app
COPY --from=builder /app/.venv /app/.venv
COPY . .
RUN groupadd --gid 1000 app && useradd --no-log-init --uid 1000 -g app app
USER app
EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the stage syntax on the multi-stage page, the `COPY --from=builder /app/.venv /app/.venv` line of the uv guide, and the `USER` guidance (explicit UID and GID). What is ours: using `python -m venv` plus `pip` in the builder, and the exact layout. Sources: [multi-stage](https://docs.docker.com/build/building/multi-stage/), [uv-docker](https://docs.astral.sh/uv/guides/integration/docker/), [best-practices](https://docs.docker.com/build/building/best-practices/)

**What each important part does**

- `AS builder` and `AS final` name the stages, so `COPY --from=builder` survives reordering. ([multi-stage](https://docs.docker.com/build/building/multi-stage/))
- `COPY requirements.txt ./` before the install keeps the install layer cached while you edit `server.py` (3.12).
- `COPY --from=builder /app/.venv /app/.venv` brings only the installed packages into the final image. Whether a virtual environment copied this way keeps working is our inference: the path is the same in both stages and both use the same base tag. Confirm with the lab run.
- `PATH` puts the venv first, so `uvicorn` is found. (Our wording.)
- `groupadd --gid 1000` and `useradd --uid 1000` create the user with explicit IDs, as the docs advise. They match `user: "1000:1000"` in Part 7.
- To lock hashes, add `--hash=sha256:...` lines to `requirements.txt` and `--require-hashes` to the `pip install` (3.14). We give no hash values: the sources do not show how to generate them.
- To make a test stage next to this one, add a third stage and build it with `docker build --target <name>`.

### Part 7 — `compose.hardened.yaml`: one flag at a time (added 2026-11, deepening) (learning prototype)

An override file that adds the hardening controls from 3.16, the restart policy, signal handling and log rotation. Run it with `docker compose -f compose.yaml -f compose.hardened.yaml up -d`.

```yaml
services:
  mcp:
    read_only: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    tmpfs: [/tmp]
    user: "1000:1000"
    mem_limit: 2g
    cpus: 2
    pids_limit: 600
    init: true
    stop_grace_period: 10s
    restart: unless-stopped
    logging:
      driver: local

  agent:
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    user: "1000:1000"
    environment:
      CLAUDE_CONFIG_DIR: /data
    tmpfs:
      - /tmp
      - /data:mode=755,uid=1000,gid=1000
```

Not run by the content team — you will run and verify it in the lab.

The attribute names are from the container-spec page. The numbers `2g`, `2` and `600` are copied from the `docker run` example on the secure-deployment page; they are an example, not a tuned size. The `/data:mode=755,uid=1000,gid=1000` form follows the page's `tmpfs` example. Everything else, including which attributes go on which service, is our choice. Sources: [container-spec](https://docs.docker.com/reference/compose-file/container-spec/), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/)

**What each important part does**

- Single values such as `user` and `mem_limit` are added to the base service. `environment` merges by key, so the base file's key variables stay. `tmpfs` is a sequence, so lists are joined. ([merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/))
- `read_only` is on `mcp` only. We do not put it on the agent. The agent's writes go to `/data` and `/tmp`, which are tmpfs. Our inference: with `read_only` the SDK's config directory and home would also need a mount. Test that before you add it.
- The agent has no `mem_limit` here. The hosting page's starting size is 1 GiB RAM, 5 GiB disk and 1 CPU per agent, so do not set the agent below that without measuring. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- `restart: unless-stopped` is only on `mcp`. The one-shot agent keeps the default `no`.
- `init: true` and `stop_grace_period` control shutdown (3.18).
- `driver: local` rotates logs by default (3.20).
- Run it in steps. Add one attribute, run `docker compose up -d`, read the logs, then add the next. You will see which control breaks which write. After the run, check the limits with `docker stats` and `docker inspect`, because we could not confirm which limit syntax plain Compose enforces.

**Dev loop with Compose Watch.** To rebuild the server when its files change, add this under the `mcp` service in `compose.yaml`, then start with `docker compose up --watch`. It uses only `rebuild`, which needs no write access in the container. ([file-watch](https://docs.docker.com/compose/how-tos/file-watch/))

```yaml
    develop:
      watch:
        - action: rebuild
          path: ./mcp
```

Not run by the content team — you will run and verify it in the lab.

### Part 8 — Build and push in CI, then scan (added 2026-11, deepening) (learning prototype)

The workflow below is the Docker docs example. Only the image name and the dropped `annotations` line differ. It builds on every pull request but pushes only on other events.

```yaml
name: Build and push Docker image
on:
  push:
    branches: [main]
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
          images: ${{ vars.DOCKERHUB_USERNAME }}/agent-stack-mcp
      - name: Sign in to Docker Hub
        if: github.event_name != 'pull_request'
        uses: docker/login-action@v4
        with:
          username: ${{ vars.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/setup-buildx-action@v4
      - uses: docker/build-push-action@v7
        with:
          context: ./mcp
          push: ${{ github.event_name != 'pull_request' }}
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
```

Not run by the content team — you will run and verify it in the lab.

What we changed from the Docker docs example: `my-image` became `agent-stack-mcp`; the `annotations` line was removed; `on:` is written in the short list form; the two last steps lost their `name:`; and we added `context: ./mcp`, which is our guess for a subfolder build and is not on the page. The action versions are as printed on the page and may be out of date, so check the page. Source: [github-actions](https://docs.docker.com/build/ci/github-actions/)

**What each important part does**

- `permissions: contents: read` gives the job the least it needs from GitHub.
- `login-action` has `if: github.event_name != 'pull_request'`, and the `push:` expression is the same test. So a pull request builds but never signs in and never pushes. That keeps the token away from pull-request code. (Our reading of the two conditions.)
- `secrets.DOCKERHUB_TOKEN` is a repository secret holding an access token with push permission. `vars.DOCKERHUB_USERNAME` is a repository variable.
- `metadata-action` makes the tags and labels from the Git ref. The page does not list its tag rules.

After a build, check the image locally. (Commands from the Scout and SBOM pages. Not run.)

```console
docker scout quickview <image>
docker scout cves <image> --only-severity critical,high
docker buildx build --sbom=true --output type=local,dest=out ./mcp
```

Not run by the content team — you will run and verify it in the lab.

The `--only-severity critical,high` value format is not shown on the Scout page, which lists the flag only. Check `docker scout cves --help`. Read the SBOM in `out/sbom.spdx.json`. ([scout](https://docs.docker.com/scout/explore/analysis/), [sbom](https://docs.docker.com/build/metadata/attestations/sbom/))

---

## 6. Real-world use

A production stack keeps the same shape: one image per service, one file that wires them, settings from outside. These are the differences.

**Secrets**

The Compose docs define a secret as "any piece of data, such as a password, certificate, or API key", and warn: "If you're injecting passwords and API keys as environment variables, you risk unintentional information exposure." ([secrets](https://docs.docker.com/compose/how-tos/use-secrets/))

Compose secrets work like this. You declare a secret under a top-level `secrets:` key, for example `api_key:` with `file: ./api_key.txt`. You grant it to a service under that service's own `secrets:` list. It is then bind-mounted as a file at `/run/secrets/<name>` inside that container only. ([secrets](https://docs.docker.com/compose/how-tos/use-secrets/))

There is a catch for agents. The SDK's subprocess reads `ANTHROPIC_API_KEY` from its environment. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) So something must still turn the secret file into that variable for the agent process. No `*_FILE` variable for the key is documented on the authentication page. Section 3.22 lays out the options, including `apiKeyHelper`, which is documented in general terms but untested end to end here. The hosting page gives two production routes instead: supply the key from a secret manager, or set `ANTHROPIC_BASE_URL` to route calls through a proxy that injects the key outside the container, so the container never holds it. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**State**

State on a container's local disk does not survive a container restart. That includes session transcripts (in `~/.claude/projects/`, or under `CLAUDE_CONFIG_DIR`), `CLAUDE.md`, and working-directory files. Use a mounted volume or a `SessionStore`. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

The official cookbook Dockerfile sets `CLAUDE_CONFIG_DIR=/data` and leaves out `VOLUME`, so that each deployment supplies its own mount at that path. ([cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting)) In Compose you would add a `volumes` entry on the `agent` service and a top-level `volumes:` key, as the docs example does for `redis-data:/data`. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/)) Remember that `docker compose down -v` deletes named volumes and their data for good. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

**Sizing**

The hosting page's starting size per agent is 1 GiB RAM, 5 GiB disk and 1 CPU. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Restart behaviour**

The `restart` attribute decides what happens when a container exits. ([services-ref](https://docs.docker.com/reference/compose-file/services/))

| Value | Behaviour |
|---|---|
| `no` | Never restarts. This is the default. |
| `always` | Restarts until the container is removed. |
| `on-failure[:max-retries]` | Restarts only on an error exit. |
| `unless-stopped` | Restarts on any exit code, but not after the service is stopped or removed. |

A long-running MCP server usually gets a restart policy. A one-shot agent should keep the default `no`: with `always`, a finished agent would start again, run the task again and spend again. (This reading is our judgement.)

**A long-running agent service**

The agent does not have to be one-shot. The SDK subprocess does not listen on the network, so for inbound traffic you expose an HTTP or WebSocket port in your own app and let that app call the SDK. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) The cookbook does this. Its server exposes port 8000 and a `GET /health` route that returns `200 {"status": "ok"}`, which is what a healthcheck can call. It requires `ANTHROPIC_API_KEY`, and takes optional `MODEL` (default `claude-sonnet-5-5`), `CLAUDE_CONFIG_DIR` (default `/data`) and `AGENT_AUTH_TOKEN`. Its README states it has "no authentication by default and must sit behind an authenticating gateway". ([cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting))

**Security of the MCP server**

The MCP spec warns, for Streamable HTTP: servers MUST validate the `Origin` header (against an attack called DNS rebinding), SHOULD bind only to `127.0.0.1` rather than `0.0.0.0` when running locally, and SHOULD implement authentication. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

We bind to `0.0.0.0` inside the container, which looks like it breaks the second rule. Our reading: that warning is about a server on a host machine, where `0.0.0.0` opens it to the local network. Inside a container with no published port, only the Compose network can reach it. So the rule to keep is: do not add `ports:` to the `mcp` service until the server has authentication. Topic 5.6 covers authentication.

**Startup checks**

A production entrypoint reads the `init` message and exits with an error when the server status is `"failed"` or `"needs-auth"`, instead of letting Claude carry on with built-in tools. Treat `"pending"` as "warn and check again", not as a failure: the docs say it can simply mean the tool list came from a cache or the server is still connecting. MCP connections time out after 30 seconds by default; `MCP_TIMEOUT` (milliseconds) changes that. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Hardening**

Run both containers as a non-root user, and make the MCP container's filesystem read-only where you can, as in 10.4. (Our advice.) The Compose names are in section 3.16: `user`, `read_only`, `cap_drop`, `security_opt`, `tmpfs`, `mem_limit`, `cpus` and `pids_limit`. Part 7 shows them together. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

**Production image checklist (added 2026-11, deepening)**

A production image build usually adds these, each explained above:

1. Multi-stage build with a slim final stage (3.11, 3.13).
2. Cache-friendly order and a `.dockerignore` that lists `.env`, `.venv` and key files (3.12).
3. Base image pinned by digest, plus a scheduled rebuild (3.13).
4. Dependencies pinned, ideally with hashes (3.14).
5. No secret in `ARG` or `ENV`; secret mounts for build-time secrets (3.15).
6. Explicit UID and GID, `USER`, `read_only`, `cap_drop`, `no-new-privileges` (3.16, 3.18).
7. Exec-form `CMD`, a healthcheck, a stop grace period (3.17, 3.18).
8. Log rotation (3.20).
9. Scan and SBOM in CI before the push (3.21).

**Resource limits and logs in practice.** The hosting page's start size is 1 GiB RAM, 5 GiB disk, 1 CPU per agent. Set limits near that, watch with `docker stats`, and raise them if the agent is killed. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) The default `json-file` log driver does not rotate, so a long-running MCP server can fill a disk unless you rotate or use `local` (3.20). ([logging](https://docs.docker.com/engine/logging/configure/))

**What the hardening does not do.** The secure-deployment page rates container isolation as "Setup dependent", and containers share the host kernel. A hardened container is better than a default one, but it is not a virtual machine. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Pinned versions**

Pin `claude-agent-sdk` and `mcp` in each `requirements.txt`, because both are on Emerging version lines. ([claude-agent-sdk on PyPI](https://pypi.org/project/claude-agent-sdk/), [mcp on PyPI](https://pypi.org/project/mcp/))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Readiness is only as good as your healthcheck.** Compose waits for "running", not "ready", unless you add a healthcheck and a condition. ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/)) A weak check gives a false "healthy".
- **A failed MCP connection is silent.** No exception is raised, and Claude may use built-in tools instead. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- **Container disk is temporary.** Sessions and working files are lost on restart unless you mount a volume or use a `SessionStore`. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **Environment variables can leak.** The Compose docs warn of "unintentional information exposure" for keys passed this way. ([secrets](https://docs.docker.com/compose/how-tos/use-secrets/))
- **The agent container needs the network.** It must reach `api.anthropic.com` and the MCP server. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) You cannot cut it off as you did in 10.4.
- **The unpublished MCP server has no authentication.** Any container on the same Compose network can call it. (Our reading of the networking page.)
- **The versions move.** See the maturity note at the top.

**Alternatives and choices**

| Choice | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Two containers, MCP over Streamable HTTP (this lesson) | The server is an independent process that can handle multiple client connections. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)) | Needs the host allowlist, the `0.0.0.0` binding, a healthcheck and start ordering. | Emerging |
| One container, MCP over stdio | The client launches the server as a subprocess, so there is no network, no port and no start order to manage. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)) | The server lives and dies with that one agent. Nothing else can use it. (Our reading.) | Established transport, Emerging SDK |
| In-process SDK MCP server (6.2) | Tools run inside the agent program. Nothing extra to package. | Only fits tools that are your own code and that only this agent needs. | Emerging |
| `environment:` for the key | Simplest. Fine for a learning lab. (Our judgement.) | Risk of exposure, per the Compose docs. ([secrets](https://docs.docker.com/compose/how-tos/use-secrets/)) | Established |
| Compose `secrets:` | The value is a file at `/run/secrets/<name>`, granted per service. ([secrets](https://docs.docker.com/compose/how-tos/use-secrets/)) | The SDK reads the key from the environment, so extra work is needed. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) | Established |
| A proxy with `ANTHROPIC_BASE_URL` | The key is injected outside the container. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) | One more service to run and secure. (Our reading.) | Emerging |
| One-shot agent | Reads `TASK_PROMPT`, runs, exits. Simple to reason about. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) | No inbound requests; one task per run. | Emerging |
| Long-running agent service | Takes requests on an HTTP or WebSocket port. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) | Needs its own health route and an authenticating gateway in front. ([cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting)) | Emerging |

The sources here compare Compose with no other tool for running several containers. This lesson names none.

**Build and hardening choices (added 2026-11, deepening)**

| Choice | What it gives you | Trade-off |
|---|---|---|
| Floating tag (`python:3.13-slim`) | Gets newer base images when you rebuild. | Two builds on different days can differ. |
| Digest pin (`@sha256:...`) | "Always use the same image version". ([best-practices](https://docs.docker.com/build/building/best-practices/)) | You update digests yourself and opt out of automatic security fixes. |
| Alpine base | Very small ("under 6 MB"). | Wheel compatibility on musl is not covered by our sources; we use slim instead. |
| `pip --require-hashes` | Guards against tampering. ([secure-installs](https://pip.pypa.io/en/stable/topics/secure-installs/)) | Every requirement must be pinned; hash generation is not in our sources. |
| Build secret mount | Key never lands in a layer. | Needs BuildKit; not needed by this stack. |
| `deploy.resources` limits | Standard Compose-spec place for limits. | Not confirmed to be applied by plain Compose. Prefer `mem_limit`, `cpus`, `pids_limit` and verify. |
| `json-file` logs | The default. | No rotation unless you set it. |
| `local` log driver | Rotates by default. ([logging](https://docs.docker.com/engine/logging/configure/)) | Not the default. Check with `docker info`. |
| Hardened container | Fewer capabilities, no setuid escalation, limited writes. | Breaks writes you forgot about. Shares the host kernel. |
| Override file for hardening | Same base file for dev and prod. | Sequences are joined, so you cannot remove a base `ports:` entry. |
| Compose Watch | Rebuild or sync on edit. | Only `build` services, no globs, needs `stat`, `mkdir`, `rmdir`; `sync` needs a writable target. |

**Other limits (added 2026-11)**

- **Key from a file.** There is no documented `*_FILE` variable for `ANTHROPIC_API_KEY`. The `apiKeyHelper` route is untested here (3.22).
- **Secret file permissions.** We could not confirm the default mode of a Compose secret file, so a non-root reader failing is a possibility we cannot document.
- **Tag policy.** Which tag scheme to use for releases (semver versus `latest`) is still unsourced. The tag and push commands are now covered in 3.21.
- **Other runtimes and orchestrators.** The sources read compare none. Topic 13.7 deploys to a cloud service.

**When not to use two containers**

These are our judgements.

- When only one agent uses the server and the server is small. Use stdio in one container, or an in-process SDK server. You avoid every networking problem in this lesson.
- When you are still changing the tools every few minutes. Run both programs directly on your machine until the code settles, then package.
- When the MCP server would have to be published to the host or the internet and has no authentication yet. Add authentication first (topic 5.6).

---

## 8. Common mistakes

**1. Leaving the stdio config in the agent**

- *How to spot it:* the `init` message shows the server as `"failed"`, and `mcp_servers` in `agent.py` still has `command` and `args`.
- *How to fix it:* a client can only launch a stdio server as its own subprocess. Switch the server to Streamable HTTP and the agent's entry to `{"type": "http", "url": ...}`. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports), [sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**2. Using `localhost` or an IP address for the server URL**

- *How to spot it:* `MCP_URL` contains `localhost`, `127.0.0.1` or a numeric address, and the connection fails or breaks after a restart.
- *How to fix it:* use the service name, `http://mcp:8000/mcp`. Inside the agent container, loopback means the agent container itself. IPs change when containers are recreated. ([networking](https://docs.docker.com/compose/how-tos/networking/))

**3. The server listens only on `127.0.0.1`**

- *How to spot it:* the server runs and its own healthcheck may pass, but the agent cannot connect (expect a refused connection; confirm the exact error in the lab). The `CMD` has no `--host`.
- *How to fix it:* add `--host 0.0.0.0`. The uvicorn default is `127.0.0.1`. ([uvicorn](https://uvicorn.dev/settings/)) Note that the Part 4 healthcheck connects from inside the `mcp` container, so it does not catch this mistake.

**4. `421 Misdirected Request` from the MCP server**

- *How to spot it:* the server's logs show a 421 reply, and the agent's server status is `"failed"`.
- *How to fix it:* the default host protection accepts only `127.0.0.1`, `localhost` and `[::1]`. Pass `TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])` to `streamable_http_app`. The entries must match your service name exactly. Passing `host=` does not allowlist the name. It silently turns the Host and Origin checks off, which is not the fix. Use `allowed_hosts`. ([mcp-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**5. Calling the host port, or thinking a port must be published**

- *How to spot it:* you added `ports: - "9000:8000"` to `mcp` and set the agent's URL to port 9000.
- *How to fix it:* service-to-service traffic uses the container port, 8000. Remove the `ports:` entry; the agent does not need it. ([networking](https://docs.docker.com/compose/how-tos/networking/))

**6. No healthcheck, or `depends_on` without a condition**

- *How to spot it:* the first run shows the server as `"failed"` and a second run a moment later works. (This link to a missing healthcheck is our inference. `"pending"` alone is not a sign of this fault: the docs say it has several causes and is not a failure on its own. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp)))
- *How to fix it:* Compose waits only until a container is running. Add a `healthcheck` to `mcp` and `condition: service_healthy` under the agent's `depends_on`. ([startup-order](https://docs.docker.com/compose/how-tos/startup-order/))

**7. Not reading the `init` status**

- *How to spot it:* no error anywhere, yet the answer shows Claude never used your tools.
- *How to fix it:* a failed server does not raise. Print the `init` message and check for `"failed"` or `"needs-auth"`. The docs list missing environment variables and network issues (URL unreachable, firewall) among the causes. ([sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**8. Expecting your shell's variables to appear in the container**

- *How to spot it:* `ANTHROPIC_API_KEY` is set in your shell, the service has no `environment:` entry for it, and the agent reports an authentication error.
- *How to fix it:* a container's environment is not set until there is an explicit entry in the service. Add one. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

**9. A missing key that fails late**

- *How to spot it:* the entry is a bare name such as `- ANTHROPIC_API_KEY`. Compose gives no warning when it is unset, and the failure appears only when the agent calls the model.
- *How to fix it:* use `"${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"`, which stops at start-up when the variable is unset or empty. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/), [interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/))

**10. Mixing up `.env` and `env_file`**

- *How to spot it:* a value in `.env` is not inside the container, though no service entry refers to it.
- *How to fix it:* the project `.env` file only feeds `${...}` interpolation in `compose.yaml`. To put a variable in a container, reference it under `environment:`, or load a file with `env_file:`. ([set-env](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/))

**11. A setting that will not change**

- *How to spot it:* you edit a value and the container still shows the old one.
- *How to fix it:* check the precedence order. A value interpolated from your shell beats a plain value in the file, which beats `env_file`, which beats `ENV` in the image. An old `export` in your shell is a common cause. ([precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/))

**12. The key ends up in an image or in Git**

- *How to spot it:* a Dockerfile has `ENV ANTHROPIC_API_KEY=...`, or `.env` is missing from `.gitignore` or `.dockerignore`, or `compose.yaml` holds the real key.
- *How to fix it:* never `ENV` a key. List `.env` in both ignore files. Commit `.env.example` with names only. If a real key was shared, rotate it (topic 1.6). (Our advice, building on 10.4.)

**13. Publishing the MCP server without authentication**

- *How to spot it:* the `mcp` service has a `ports:` entry and the server has no authentication.
- *How to fix it:* remove the entry. The spec says servers SHOULD implement authentication. ([mcp-transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)) Add it first (topic 5.6).

**14. Expecting files to survive `down`**

- *How to spot it:* session history or output files are gone after the containers are recreated.
- *How to fix it:* mount a volume, for example at `CLAUDE_CONFIG_DIR`, or use a `SessionStore`. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) Do not then run `docker compose down -v` unless you mean to delete that data. ([gettingstarted](https://docs.docker.com/compose/gettingstarted/))

**15. The agent container exits with an error at the turn limit**

- *How to spot it:* the logs end with a result of subtype `error_max_turns`, followed by a Python exception.
- *How to fix it:* this is documented: `query()` raises after yielding that result. Wrap the loop in `try` if the container must exit cleanly, and report the reason. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Added 2026-11, deepening**

**16. `COPY . .` before the install**

- *How to spot it:* every small code edit makes the rebuild reinstall all packages; the build output shows no cached step for the install.
- *How to fix it:* copy `requirements.txt`, install, then `COPY . .`. A change forces a rebuild of every later step. ([optimize](https://docs.docker.com/build/cache/optimize/))

**17. Shell-form `CMD`, slow or unclean stops**

- *How to spot it:* `docker compose stop` takes the full grace period (10 seconds by default) and the server never logs a clean shutdown. (The timing is a prediction from the docs; confirm it.)
- *How to fix it:* use exec form, or prefix the shell command with `exec`. In shell form the program is not PID 1 and gets no signals. `init: true` is another option. ([dockerfile-ref](https://docs.docker.com/reference/dockerfile/), [container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

**18. A key passed with `ARG` or left in `ENV`**

- *How to spot it:* `docker history` shows the value.
- *How to fix it:* use `RUN --mount=type=secret` with `docker build --secret`. The docs advise against build arguments for secrets. ([dockerfile-ref](https://docs.docker.com/reference/dockerfile/), [build-secrets](https://docs.docker.com/build/building/secrets/))

**19. `read_only` or a non-root user that breaks a write**

- *How to spot it:* the container starts, then fails when it first writes (a permission error or a read-only filesystem error; the exact text is not in our sources). For the agent, suspect `CLAUDE_CONFIG_DIR` and the home directory.
- *How to fix it:* add a tmpfs or a volume at that path with the right owner (`tmpfs: - /data:mode=755,uid=1000,gid=1000`). Add one control at a time. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/))

**20. Logs fill the disk**

- *How to spot it:* a long-running container's log file keeps growing. Default `json-file` does no rotation.
- *How to fix it:* use the `local` driver, or set `max-size` and `max-file`. Rotation changes affect only new containers. ([logging](https://docs.docker.com/engine/logging/configure/))

**21. An override that should remove a setting but adds one**

- *How to spot it:* `docker compose config` shows both the base and the override `ports:` entries.
- *How to fix it:* sequences are joined, single values are replaced. Keep `ports:` out of the base file. Always read the merged result with `docker compose config`. ([merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/))

**22. Trusting `deploy.resources` without checking**

- *How to spot it:* `docker stats` shows memory above the number you set.
- *How to fix it:* the deploy page does not say plain Compose applies it. Use `mem_limit`, `cpus` and `pids_limit`, then verify. ([container-spec](https://docs.docker.com/reference/compose-file/container-spec/), [deploy](https://docs.docker.com/reference/compose-file/deploy/))

**23. Waiting for a `*_FILE` variable that does not exist**

- *How to spot it:* you mounted a Compose secret and set a `ANTHROPIC_API_KEY_FILE`-style variable; the agent reports no credentials.
- *How to fix it:* no such variable is documented for the key. Use the environment variable, a proxy with `ANTHROPIC_BASE_URL`, or test `apiKeyHelper` as an experiment (3.22). ([authentication](https://code.claude.com/docs/en/authentication))

**24. A floating base tag in production, or a digest never updated**

- *How to spot it:* two builds of the same Dockerfile behave differently; or a pinned digest is months old.
- *How to fix it:* pin by digest and rebuild on a schedule with `--pull`. ([best-practices](https://docs.docker.com/build/building/best-practices/))

**25. Pushing from pull requests**

- *How to spot it:* the CI workflow pushes or logs in on `pull_request` events.
- *How to fix it:* guard login and push with `github.event_name != 'pull_request'`, as the Docker example does. ([github-actions](https://docs.docker.com/build/ci/github-actions/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 6.2 agent started its MCP server with a `command` and `args`. Explain why that cannot work when the server is in its own container. Then name every change needed on the server side and on the agent side, including the two defaults that would still block the connection after the transport is switched, and the symptom of each.
2. Trace what happens from typing `docker compose up` to the agent printing its result. Say where interpolation happens, what stops the run if the API key is missing, why the agent waits, how the name `mcp` becomes an address, and which port the agent calls. Then explain why the `mcp` service has no `ports:` entry.
3. The same variable is set in your shell, in `compose.yaml` under `environment:`, in an `env_file`, and with `ENV` in the image. Which value does the container get, and why? Then explain the trade-off between passing the API key with `environment:` and using Compose `secrets:`, and what extra problem the Agent SDK creates for the second option.
4. (Added 2026-11, deepening) Explain the layer cache in your own words. Say why `requirements.txt` is copied before the code, what a multi-stage build removes from the final image, and what you gain and lose by pinning the base image by digest.
5. (Added 2026-11, deepening) Name five hardening attributes in Compose and say what each stops. Then say what breaks if you add `read_only` to the agent, and how you would find out which path needs a mount.
6. (Added 2026-11, deepening) Say what happens, second by second, when you run `docker compose stop mcp` with a shell-form `CMD`, and how exec form or `init: true` changes it. Then say what is documented, and what is not, about giving the agent its API key from a secret file.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Docker Compose: Get started — https://docs.docker.com/compose/gettingstarted/
- Networking in Compose — https://docs.docker.com/compose/how-tos/networking/
- Set environment variables in Compose — https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/
- Variable interpolation in Compose — https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/
- Environment variable precedence in Compose — https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/
- Control startup order in Compose — https://docs.docker.com/compose/how-tos/startup-order/
- Compose file reference: services — https://docs.docker.com/reference/compose-file/services/
- Use secrets in Compose — https://docs.docker.com/compose/how-tos/use-secrets/
- MCP specification, transports (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
- Python MCP SDK: Deploy and scale — https://py.sdk.modelcontextprotocol.io/run/deploy/
- uvicorn settings — https://uvicorn.dev/settings/
- Hosting the Agent SDK — https://code.claude.com/docs/en/agent-sdk/hosting
- Agent SDK: connect to external tools with MCP — https://code.claude.com/docs/en/agent-sdk/mcp
- Agent SDK hosting cookbook — https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting (we saw a summary of its Dockerfile, not the verbatim file)
- python on Docker Hub — https://hub.docker.com/_/python
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/
- mcp on PyPI — https://pypi.org/project/mcp/
- MCP Python SDK on GitHub — https://github.com/modelcontextprotocol/python-sdk
- Docker Compose releases — https://github.com/docker/compose/releases

Added 2026-11 (deepening), all from this topic's `resources.md`:

- Docker: multi-stage builds — https://docs.docker.com/build/building/multi-stage/
- Docker: optimize cache usage — https://docs.docker.com/build/cache/optimize/
- Docker: building best practices — https://docs.docker.com/build/building/best-practices/
- Docker: build secrets — https://docs.docker.com/build/building/secrets/
- Dockerfile reference — https://docs.docker.com/reference/dockerfile/
- Compose file reference: container spec — https://docs.docker.com/reference/compose-file/container-spec/
- Compose file reference: workload spec — https://docs.docker.com/reference/compose-file/workload-spec/
- Compose file reference: deploy — https://docs.docker.com/reference/compose-file/deploy/
- Compose file reference: secrets — https://docs.docker.com/reference/compose-file/secrets/
- docker run reference — https://docs.docker.com/reference/cli/docker/container/run/
- Compose: merge files — https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/
- Compose: profiles — https://docs.docker.com/compose/how-tos/profiles/
- Compose: Watch — https://docs.docker.com/compose/how-tos/file-watch/
- Docker: logging configuration — https://docs.docker.com/engine/logging/configure/
- Docker: GitHub Actions build and push — https://docs.docker.com/build/ci/github-actions/
- docker image tag — https://docs.docker.com/reference/cli/docker/image/tag/
- docker image push — https://docs.docker.com/reference/cli/docker/image/push/
- docker buildx imagetools inspect — https://docs.docker.com/reference/cli/docker/buildx/imagetools/inspect/
- Docker Scout analysis — https://docs.docker.com/scout/explore/analysis/
- Docker: SBOM attestations — https://docs.docker.com/build/metadata/attestations/sbom/
- Securely deploying AI agents — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Claude Code authentication — https://code.claude.com/docs/en/authentication
- Agent SDK: Python reference — https://code.claude.com/docs/en/agent-sdk/python
- uv: Docker guide — https://docs.astral.sh/uv/guides/integration/docker/
- pip: secure installs — https://pip.pypa.io/en/stable/topics/secure-installs/

**Not confirmed in the sources — check in the lab before relying on it**

- Apart from the `dockerlint.py` run recorded in code-check.md, none of the code or commands in this lesson has been run.
- That the `/mcp` path is served by `streamable_http_app()` under `uvicorn server:app`. The README shows `/mcp` only for the `mcp run` route; the deploy page does not label it as the default. Inferred. Lab Step 5 confirms it; on a 404, see the note in Part 4.
- That `streamable_http_app(...)` works on an `MCPServer` created as in the README quickstart in `mcp` 2.3.0. Both pages use `MCPServer`, but we have not seen the two together in one listing. Part 1 therefore shows only the lines to add to your 5.3 server.
- That a server bound to `127.0.0.1` is unreachable from another container, and that a call with `Host: mcp:8000` gets a 421 by default. Both are inferences from the cited defaults. The exact error the agent shows in each case is unknown.
- The healthcheck `test` command in Part 4. It is our own. Exit codes 0 and 1 are defined in the Dockerfile reference (3.17), but the Compose page does not define them, and we have not seen this command judged.
- `build:` pointing at a subfolder (`./mcp`). (`command:` is named by the merge page as a single-value option, so it is no longer listed here.) (The attribute names for a read-only filesystem and a user are now sourced, in 3.16.)
- The commands `docker compose up --build`, `docker compose run --rm` and `docker compose exec`. (`docker compose config` is confirmed only as "show the merged configuration".)
- The exact error text printed when a `${VAR:?error}` variable is unset.
- The `uvicorn` install name and whether `mcp` already installs it.
- Whether the HTTP `mcp_servers` entry works with no `headers` key. The docs sample includes one.
- Which directories the Agent SDK needs to write to when the container runs as a non-root user.
- How to turn a Compose file secret into the `ANTHROPIC_API_KEY` variable for the SDK. No `*_FILE` variable is documented. The `apiKeyHelper` route (3.22) is untested here, and its settings-reference entry (value format, any refresh variable) could not be read.
- Added 2026-11 (deepening): service-level Compose secrets long syntax (`uid`, `gid`, `mode`) and the default secret file mode; whether plain Compose enforces `deploy.resources`; a Compose `json-file` `max-size` example; a pip cache-mount path; how to generate pip hashes; `docker scout sbom` syntax; the `--only-severity` value format; the metadata action's tag rules; and Compose Watch `restart` and `sync+exec` actions.
- Added 2026-11 (deepening): that a virtual environment copied between stages as in Part 6 keeps working; that `context: ./mcp` is right for the CI action; and the exact error text for a failed write under `read_only` or a non-root user. The uv guide and the CI workflow were seen as processed text, not verbatim.
- Added 2026-11 (deepening): code-check.md (run of 2026-11-27) ran lab Step 13's `tools/dockerlint.py` on `bad.Dockerfile`, and its output matched the lab exactly. The run on the two real Dockerfiles was not performed.
- The cookbook's full Dockerfile and Compose file.
- That the SDK does not load `.env` files itself. This comes from topic 6.2's sources and was not re-checked here.
- The exact shape of the entries in the `init` message's `mcp_servers` list, beyond the `status` values.
