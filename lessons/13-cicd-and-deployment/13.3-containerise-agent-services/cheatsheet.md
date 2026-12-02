# 13.3 Cheat sheet: Packaging agent services with Docker

## What it is

An agent and its MCP server built as two containers that start together with one command (`docker compose up`) and take their settings from the environment.

Maturity: Docker/Compose packaging = **Established**. Agent SDK in a container and MCP over Streamable HTTP = **Emerging** (pin versions). All code is a learning prototype, **not run by the content team**; verify it in the lab.

## Key terms

| Term | Meaning |
|---|---|
| Compose | One file (`compose.yaml`) that describes all containers; `docker compose up` starts them. |
| Service | One entry under `services:`; one container (here `mcp` and `agent`). |
| Streamable HTTP | MCP transport where the server is an independent process with one HTTP endpoint (e.g. `/mcp`). |
| stdio | MCP transport where the client launches the server as a subprocess; cannot cross containers. |
| Container port vs host port | In `HOST:CONTAINER`, service-to-service traffic uses the container port. |
| Interpolation | Compose replaces `${NAME}` in the file from your shell or project `.env`. |
| `env_file:` | Puts variables straight into a container (unlike `.env`, which only feeds interpolation). |
| Healthcheck | Command Compose runs repeatedly inside a container to decide "healthy". |
| `service_healthy` | `depends_on` condition: start only when the dependency is healthy. |
| Host header check | Python MCP SDK rejects unknown `Host` values with 421 unless allowlisted. |
| One-shot agent | Reads `TASK_PROMPT`, calls the SDK, exits. |
| ASGI app | Python web app object that `uvicorn` runs (`mcp.streamable_http_app(...)`). |

## How it works

1. `docker compose up` reads `compose.yaml`.
2. Interpolation: `${...}` filled from shell or `.env`; `${VAR:?error}` unset/empty stops here.
3. Images built (`build:`); one network created; each service name registered in internal DNS.
4. `mcp` starts: `uvicorn` on `0.0.0.0:8000`.
5. Healthcheck runs until `mcp` is healthy.
6. `agent` starts (waited via `depends_on` + `service_healthy`); reads env; SDK starts `claude` subprocess (reads `ANTHROPIC_API_KEY`).
7. Agent connects to `http://mcp:8000/mcp`; server checks `Host: mcp:8000` against allowlist.
8. Agent checks `init` status, works, prints result, exits. `mcp` keeps running. `docker compose down` removes both.

```text
.env/shell --interpolation--> compose.yaml --up--> [mcp: 0.0.0.0:8000 /mcp, healthcheck, no ports]
                                                         ^ healthy        | http://mcp:8000/mcp
                                                   [agent: one-shot] -----+--> api.anthropic.com
```

## Syntax and commands

Commands (no hyphen in `docker compose`):

```console
docker compose up -d          # build, start all, background
docker compose logs -f agent  # follow one service
docker compose down           # stop and remove containers
docker compose down -v        # also deletes named volumes (data gone for good)
```

Server side, `mcp/server.py`:

```python
from mcp.server.transport_security import TransportSecuritySettings
security = TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])
app = mcp.streamable_http_app(transport_security=security)
```

Server Dockerfile tail (agent: no `EXPOSE`, `CMD ["python", "./agent.py"]`):

```dockerfile
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Agent side, `agent/agent.py` (stdio entry `command`/`args` becomes `type`/`url`):

```python
options = ClaudeAgentOptions(
    mcp_servers={"tickets": {"type": "http", "url": os.environ["MCP_URL"]}},
    allowed_tools=["mcp__tickets__*"],
    max_turns=20,
)
async for message in query(prompt=os.environ["TASK_PROMPT"], options=options):
```

`compose.yaml`:

```yaml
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

Interpolation operators: `${VAR:-default}` default if unset or empty; `${VAR-default}` default if unset; `${VAR:?error}` error if unset or empty; `${VAR?error}` error if unset.

Env precedence (highest first): `docker compose run -e` > shell-interpolated `environment`/`env_file` > `environment` alone > `env_file` > image `ENV`.

Layout: `compose.yaml`, `.env` (never committed), `.env.example` (names only), `.gitignore`, `mcp/` and `agent/` each with `Dockerfile`, `.dockerignore`, `requirements.txt`.

## Decision rules

- Use Streamable HTTP when the server is in its own container; not stdio (client cannot launch a program in another container).
- Use the service name (`mcp`) in URLs; not `localhost` or IPs (loopback is the agent itself; IPs change).
- Call the container port (8000); do not publish `ports:` on `mcp` unless it has authentication (topic 5.6).
- Use `${VAR:?...}` for must-have settings (the API key); `:-` for optional ones with defaults.
- Use healthcheck + `service_healthy`, not `sleep`; "running" is not "ready".
- Use `allowed_hosts`, not `host=` (a non-localhost `host=` turns Host and Origin checks off).
- Give a long-running MCP server a restart policy; keep the one-shot agent at default `no` (else it reruns and spends again).
- Use a mounted volume or `SessionStore` when state must survive; not container disk.
- Skip two containers when a small server serves one agent (use stdio in one container or an in-process SDK server) or while tools change every few minutes.
- Treat `pending` as "warn and recheck"; fail on `failed` or `needs-auth`.

## Common mistakes

- stdio `command`/`args` left in agent -> switch server to Streamable HTTP, agent entry to `{"type": "http", "url": ...}`.
- `MCP_URL` uses `localhost`/IP -> `http://mcp:8000/mcp`.
- Server bound to `127.0.0.1` (uvicorn default) -> add `--host 0.0.0.0`; own-container healthcheck will not catch it.
- `421 Misdirected Request` -> `allowed_hosts=["mcp", "mcp:*"]`, exact names, both forms.
- Used host port 9000 / added needless `ports:` -> use container port 8000, remove `ports:`.
- No healthcheck or bare `depends_on` -> add `healthcheck` and `condition: service_healthy`.
- Never read `init` status (failed server does not raise) -> print it, exit on `failed`/`needs-auth`.
- Shell variable not in container -> add explicit `environment:` entry.
- Bare `- ANTHROPIC_API_KEY` fails late, silently -> use `"${ANTHROPIC_API_KEY:?...}"`.
- `.env` vs `env_file` mixed up -> `.env` feeds `${...}` only; use `environment:` or `env_file:` for the container.
- Setting won't change -> check precedence; an old shell `export` often wins.
- Key in `ENV`, image, or Git -> never `ENV` a key; `.env` in `.gitignore` and `.dockerignore`; rotate if shared.
- Files gone after `down` -> mount a volume (e.g. at `CLAUDE_CONFIG_DIR`); avoid `down -v`.
- Exit with exception at turn limit (`error_max_turns`) -> wrap the loop in `try`.

## Numbers and limits

- uvicorn defaults: `--host 127.0.0.1`, `--port 8000` (uvicorn settings).
- Default accepted Host: `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`; others get 421, bad `Origin` gets 403 (mcp-deploy).
- MCP connection timeout 30 s by default; `MCP_TIMEOUT` in ms changes it (sdk-mcp).
- `init` status values: `pending`, `connected`, `failed`, `needs-auth`, `disabled` (sdk-mcp).
- Agent container: Python 3.10+; outbound HTTPS to `api.anthropic.com` (so no `--network none`); start size 1 GiB RAM, 5 GiB disk, 1 CPU (hosting).
- Cost: minimal container "roughly $0.05 per hour" vs "dollars" for one long session (hosting).
- Pinned in lesson: `claude-agent-sdk==0.2.189`, `mcp==2.3.0`. `python:3.13-slim` is only an example of a floating slim tag, not a pin.
- `restart`: `no` (default), `always`, `on-failure[:max-retries]`, `unless-stopped` (services-ref).

## Image build, hardening and shipping (added 2026-11, deepening)

Build:

- Multi-stage: `FROM python:3.13-slim AS builder` ... final stage `COPY --from=builder /app/.venv /app/.venv`. `docker build --target <name>` stops at a stage. Name stages.
- Layer cache: changed step rebuilds every later step. Order: `COPY requirements.txt`, `pip install`, then `COPY . .`. Test by editing one file and rebuilding.
- `.dockerignore` (whole context): `.env`, `.venv`, `*.pem`, `*.key`, `.npmrc`, `.pypirc`.
- Cache mount `RUN --mount=type=cache,target=...` (not in the layer; apt needs `sharing=locked`). Bind mount `--mount=type=bind,target=.` is read-only.
- Base: `FROM image:tag@sha256:<digest>` = same image always, but you update digests and lose auto security fixes. Rebuild with `--pull` (newer base) or `--no-cache`.
- pip hashes: `--require-hashes` (or any `--hash`); all requirements pinned; `sha256`. How to generate hashes: not in our sources.
- Build secrets: never `ARG` (shows in `docker history`); use `RUN --mount=type=secret,id=x` + `docker build --secret id=x,src=file`.

Hardening and limits (Compose name = `docker run` flag):

| Compose | Flag |
|---|---|
| `read_only: true` | `--read-only` |
| `cap_drop: [ALL]` | `--cap-drop ALL` |
| `security_opt: ["no-new-privileges:true"]` | `--security-opt no-new-privileges` |
| `user: "1000:1000"` | `--user 1000:1000` |
| `tmpfs: [/tmp]` (short form has no `noexec`, `nosuid`, `size`; Compose equivalents not verified) | `--tmpfs /tmp:rw,noexec,nosuid,size=100m` |
| `pids_limit`, `mem_limit`, `cpus` | `--pids-limit`, `--memory`, `--cpus` |

Add one at a time. `read_only` and non-root break writes (agent: check `CLAUDE_CONFIG_DIR`, home). `deploy.resources`: not confirmed for plain Compose; verify with `docker stats`. Containers share the host kernel. `--network none` does not fit the agent.

Healthcheck: exit `0` healthy, `1` unhealthy, `2` reserved. Defaults: interval 30s, timeout 30s, start-period 0s, start-interval 5s (Engine 25.0+), retries 3. `test` first item `NONE`/`CMD`/`CMD-SHELL`; a string means `CMD-SHELL`.

Shutdown: exec form `CMD [...]` (preferred). Shell form: not PID 1, no signals. `SIGTERM`, then `stop_grace_period` (10 s default), then `SIGKILL`. `init: true` forwards signals and reaps. `USER` with explicit UID/GID.

Compose workflow:

- Override: `compose.override.yaml` is read automatically; `-f a -f b` merges in order. Single values replaced, sequences (`ports`, `tmpfs`) joined, `environment`/`labels` merged by key, `volumes` by mount path, `healthcheck.test` replaced. Check with `docker compose config`.
- Profiles: `profiles: ["x"]`; `--profile x` or `COMPOSE_PROFILES=x`.
- Watch: `develop.watch` with `path` + `action` (`sync`, `rebuild`, `sync+restart`); `docker compose up --watch`. Only `build` services, no globs, needs `stat`/`mkdir`/`rmdir`.
- Logs: default `json-file` has no rotation. Use `local` or `max-size`/`max-file`. Applies to new containers only. Check `docker info --format '{{.LoggingDriver}}'`.

Ship:

- CI: `metadata-action@v6`, `login-action@v4` (not on PRs), `setup-buildx-action@v4`, `build-push-action@v7` with `push: ${{ github.event_name != 'pull_request' }}`; secret `DOCKERHUB_TOKEN`, variable `DOCKERHUB_USERNAME`; `permissions: contents: read`.
- Tag (a second name for the same image): `docker image tag SOURCE[:TAG] TARGET[:TAG]`, e.g. `docker image tag agent-stack-mcp:latest registry-host:5000/myadmin/agent-stack-mcp:latest`.
- Push (separate step, push the full tagged name, sign in first): `docker image push registry-host:5000/myadmin/agent-stack-mcp:latest`.
- Read a digest for a `FROM image@sha256:...` pin: `docker buildx imagetools inspect <image>` and read the `Digest:` line.
- Scan: `docker scout quickview <image>`, `docker scout cves <image>`.
- SBOM: `docker buildx build --sbom=true` (or `--attest type=sbom`); read with `docker buildx imagetools inspect <image> --format "{{ json .SBOM.SPDX }}"`.

Key from a secret file: Compose secrets are files at `/run/secrets/<name>`; no `*_FILE` variable for `ANTHROPIC_API_KEY` is documented. Options: env var; proxy with `ANTHROPIC_BASE_URL` (documented, strongest); `apiKeyHelper` (documented in general, untested here; unset `ANTHROPIC_API_KEY` because it ranks higher).

Not covered by sources: tag policy (semver vs `latest`), `docker scout sbom`, pip hash generation, `deploy.resources` enforcement, secret file mode.

## Interview one-liners

- **Server moves to its own container: what changes?** stdio to Streamable HTTP; agent config `command`/`args` to `type`/`url` with service name and container port; then `--host 0.0.0.0` and the Host allowlist.
- **What does `docker compose up` do?** Interpolate (`:?` can stop it), build, create network and DNS, start `mcp`, wait for healthy, start `agent`, agent connects by name; agent exits, `mcp` stays.
- **How do keys get in, and the risk?** Explicit `environment:` with `${...}`; env vars risk exposure per Compose docs; file secrets need extra work because the SDK reads the env; a proxy via `ANTHROPIC_BASE_URL` keeps the key outside.
- **Healthcheck passes but the stack fails?** It only proves what it tests (the lesson's check is from inside the `mcp` container); a refused connection can mean the `127.0.0.1` bind (confirm the exact error in the lab), 421 means the allowlist; read server logs and `init` status, change one thing at a time.
- **Publish the MCP port to test from your laptop?** No: no authentication, only protection is not publishing; keep it unpublished and add auth (5.6) first.

## Links

- Compose get started: https://docs.docker.com/compose/gettingstarted/
- Python MCP SDK deploy and scale: https://py.sdk.modelcontextprotocol.io/run/deploy/
- Hosting the Agent SDK: https://code.claude.com/docs/en/agent-sdk/hosting
- Securely deploying agents: https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Multi-stage builds: https://docs.docker.com/build/building/multi-stage/
- Build best practices: https://docs.docker.com/build/building/best-practices/
- Compose container spec: https://docs.docker.com/reference/compose-file/container-spec/
- Compose merge: https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/
