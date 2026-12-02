# 10.4 Cheat sheet: Docker basics (images, containers, files, network)

**What it is:** write a Dockerfile for a small Python program, run it as a container, and control which files and network it can reach. Maturity: **Established**. All code in the lesson is a learning prototype and is **not run by the content team**: you verify it in the lab.

## Key terms

| Term | Meaning |
|---|---|
| Image | Saved package: starting files plus a default command. Made by `docker build`. |
| Container | One running copy of an image. Made by `docker run`. |
| Host | Your own machine, the one running Docker. |
| Dockerfile | Text build file, one instruction per line. |
| Build context | "The set of files that your build can access". The `.` in `docker build -t probe .` |
| `.dockerignore` | In the context root. Matching files are removed before the context is sent to the builder. |
| Bind mount | Makes one host folder appear inside the container. Writable by default. |
| Volume | Storage Docker manages and attaches at a path. |
| Loopback (`lo`) | The interface a machine uses to talk to itself. |
| Digest | `sha256:...` value identifying one exact image. |
| Tag | Part after the colon that picks an image version, e.g. `3.13-slim`. |

(Lesson note: image, container, volume, tag, digest wordings are the author's, not Docker's.)

## How it works

```mermaid
flowchart TD
    A["Project folder (build context)"] -->|".dockerignore removes files"| B["Context to builder"]
    B --> C["Dockerfile: FROM, WORKDIR, COPY, RUN, USER, CMD"]
    C --> D["Image: probe"]
    D --> E["Container (docker run flags)"]
    F["Host folder ./data"] -->|"--mount ...,readonly"| E
    G["Host env"] -->|"-e DEMO_KEY"| E
    E -.->|"--network none: loopback only"| H["Outside network"]
```

1. `docker build -t probe .` sends the context; `.dockerignore` matches are dropped.
2. `FROM` base image, `WORKDIR`, `COPY` (context only), `RUN` (saved in image).
3. `USER` switches to non-root; `CMD` is recorded, not run.
4. `docker run [flags] probe` starts a container.
5. Flags shape it: mounts, network, env, `--read-only`, `--tmpfs`.
6. `CMD` runs, unless words after the image name replace it.
7. The program runs inside those limits; outside actions fail.
8. With `--rm` the container is removed on exit; the image stays.

Split to remember: the Dockerfile decides what is **in** the image. The `docker run` flags decide what the container can **reach**.

## Syntax and commands

Dockerfile (learning prototype):
```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app
CMD [ "python", "./probe.py" ]
```

`.dockerignore`:
```text
.env
.venv
data
```

Read-only bind mount (two spellings):
```console
--mount type=bind,source="$(pwd)"/target,target=/app,readonly
-v "$(pwd)"/target:/app:ro
```
(`ro` is also accepted in place of `readonly`.)

Strictest run from the lesson (Run 5):
```console
docker run --rm --network none --read-only --tmpfs /tmp -e DEMO_KEY \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

Other flags:
```console
docker build -t todo-app .
docker run -d --name todo -p 3000:3000 todo-app
docker run --rm --network none alpine:latest ip link show   # lists only lo
-p 127.0.0.1:80:8080/tcp          # localhost only
--tmpfs /run:rw,noexec,nosuid,size=65536k
-u <name|uid>[:<group|gid>]   -m <limit>   --cap-drop
```

Check a mount: `docker inspect` shows `"Mode": "ro"` and `"RW": false`.

## Decision rules

- Use `--mount` when you want explicit `key=value` syntax (recommended); use `-v` only when short is fine, since it creates a missing host path (typos make an empty folder).
- Use `USER` in the Dockerfile when every container should run as that user; use `--user` for one run.
- Use `CMD` for a replaceable default; use `ENTRYPOINT` when args after the image name should go to a fixed program.
- Use `--network none` for tool code, not for the loop that calls the model API.
- Use `--read-only` plus `--tmpfs` (or a volume) so writes happen in one chosen place.
- Use a virtual environment (1.1), not Docker, when you only need separate Python packages.
- Do not rely on Docker as your only defence against untrusted code: it is a convenience isolation layer, not a perfect security boundary (author's advice; see 10.5).

## Deeper facts (added 2026-11, deepening)

**Layers and cache.** Each instruction is a layer. A changed layer rebuilds every layer after it. So: base, deps (`COPY requirements.txt` then `RUN pip install`), then `COPY . .` last (author's conclusion, not a docs quote). Combine `RUN apt-get update && apt-get install -y ...` in one `RUN`. See layers: `docker image history [--no-trunc] IMAGE`.

**Secrets and build args.** `ENV` persists into containers and image layers. An `ARG` is "not available in the final container" (not an env var at run time) but build args are "visible in `docker history`" and in `max` provenance, which is how they "persist in the image". Do not use either for secrets; unsetting later does not remove them from the layer. Build secret: `docker build --secret id=aws,src=$HOME/.aws/credentials .` (or `env=VAR`), used with `RUN --mount=type=secret,id=aws ...`, at `/run/secrets/<id>`; "temporarily available inside the build container, for the duration of the build instruction" (page does not say outright it is absent from the image; prove it in lab step 18). `ENV` overrides an `ARG` of the same name. An `ARG` before `FROM` is not usable after it. `docker build --build-arg name=value .`

**Multi-stage.** `FROM x AS build` ... `FROM y` ... `COPY --from=build /src /dst`. `docker build --target build -t t .` stops at that stage. Python recipe for moving packages between stages: not verified.

**Run, stop, debug.**

| Need | Command or fact |
|---|---|
| Stop | `docker stop` sends SIGTERM, then SIGKILL after grace (10 s Linux, 30 s Windows). `-t SECONDS`, `-s SIGNAL` |
| Stop signal | `STOPSIGNAL` or `--stop-signal` |
| Signals reach app | Exec form. Shell form runs under `/bin/sh -c` and does not pass signals. `--init` forwards signals and reaps processes |
| Inside | `docker exec -it NAME sh` (only while PID 1 runs) |
| Logs | `docker logs -f --tail 100 --since 42m -t NAME` |
| Exit codes | 125 daemon error, 126 cannot invoke, 127 not found, else the program's code |
| List | `docker ps` (running), `docker ps -a` (all), `-q` IDs only, `--filter status=exited`, `--format` |
| Remove | `docker rm NAME`; `docker rm -f NAME` force-removes a running one (SIGKILL); `-v` anonymous volumes |
| Inspect | `docker inspect NAME`; `--format '{{.Config.Image}}'` (sourced). Health status values: none, starting, healthy, unhealthy; `--format '{{.State.Health.Status}}'` and `'{{.HostConfig.Memory}}'` are assembled, confirm in lab |

**Health and restart.** `HEALTHCHECK --interval 30s --timeout 30s --start-period 0s --start-interval 5s (Engine 25.0+) --retries 3 CMD ...`. Exit 0 healthy, 1 unhealthy, never 2. `HEALTHCHECK NONE` disables. Slim python image may lack `curl` (not verified): use `python -c` with urllib. `--restart no|on-failure[:N]|always|unless-stopped`; takes effect after 10 s of running; not with `--rm`.

**Limits (default: none).** `-m` (min `6m`), `--memory-swap` (equal to `-m` = no swap), `--memory-reservation` (soft, lower than `-m`), `--cpus 1.5`, `--cpu-shares` (default 1024, soft), `--pids-limit N`, `--ulimit type=soft[:hard]`. `--oom-kill-disable` only with `-m`.

**Isolation.** Container = process sharing the host kernel. Namespaces limit what it sees; cgroups limit what it uses. Desktop runs a Linux VM. `--cap-drop ALL`, `--cap-add NAME` (not `--privileged`), `--security-opt no-new-privileges=true` (setuid/setgid bits and file capabilities stop adding privilege, so `su`/`sudo` stop working; inherited, cannot be unset; kernel docs). Daemon needs root unless rootless mode (`dockerd-rootless-setuptool.sh install`, needs `uidmap` and 65,536 subuids). `userns-remap`: `"userns-remap": "default"` in `/etc/docker/daemon.json`; hides existing images; no `--network=host`; daemon stays root. Linux daemon features: not testable on the Mac host.

**Hardened run (team design, not run):**
```console
docker run --rm --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges=true --pids-limit 100 \
  -m 256m --cpus 1 --network none -u 10001 \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

**Scan.** `docker scout quickview IMAGE`, `docker scout cves IMAGE`. Build SBOM: `--sbom=true` (Syft); `--provenance=true`. Podman: daemonless, rootless-friendly, Docker-compatible CLI per its README; parity not verified.

## Common mistakes

- `COPY . .` before the dependency install -> every edit reruns `pip install`; copy `requirements.txt` first.
- Secret in `ARG`/`ENV` or "deleted" in a later layer -> still in `docker history`; rotate, use `--secret`.
- Shell-form `CMD` -> slow `docker stop`; use exec form.
- No `-m`/`--cpus`/`--pids-limit` -> no limits by default.
- `--privileged` to fix one permission -> use `--cap-add`.
- `COPY` a file outside the context -> move it inside, or change the build context.
- No `.dockerignore`, so `.env` is copied by `COPY . .` -> add `.env`; rotate the key if shared.
- `ENV KEY=...` with a real key -> remove it; pass `-e KEY` at run time.
- Bind mount without `readonly` -> add `readonly` (or `:ro`); verify with `docker inspect`.
- Typo in a `-v` host path -> it makes a new empty folder; fix path, prefer `--mount`.
- Mounting home, `.env` or the Docker socket -> mount one data folder, read-only.
- Expecting `EXPOSE` to open a port -> publish with `-p`.
- `-p` with no IP -> published on all interfaces; use `127.0.0.1:`.
- `CMD python x.py` (string form) -> use exec form `CMD ["python", "x.py"]`.
- Flags after the image name -> they replace `CMD`; put all flags before the image name.
- `--read-only` with nowhere to write -> give the program a `--tmpfs`, volume or mount (e.g. `-v /icanwrite`).
- `USER` breaks writes -> do root steps (installs) before `USER`; no `sudo`.
- `--rm` with `--restart` -> an error; pick one.
- "Safe because it runs in Docker" -> state each limit and prove it with a failing action.

## Numbers and limits worth remembering

- Docker Desktop on macOS: needs at least 4 GB RAM; supports the current and two previous major macOS releases (mac-install page).
- Desktop is free for small businesses under 250 employees and under $10 million annual revenue; larger enterprises pay (mac-install page).
- Docker Engine latest in release notes when researched: 29.10.1, dated 2026-11-24 (only the first entry was read).
- Sourced defaults: no resource constraints (`-m`, `--cpus`, `--pids-limit` unset); `docker stop` grace 10 s on Linux (30 s Windows); `--restart` default `no`, and a policy applies only after 10 s of running; HEALTHCHECK `--interval` 30s, `--timeout` 30s, `--start-period` 0s, `--start-interval` 5s, `--retries` 3.
- Default capabilities kept (run guide): AUDIT_WRITE, CHOWN, DAC_OVERRIDE, FOWNER, FSETID, KILL, MKNOD, NET_BIND_SERVICE, NET_RAW, SETFCAP, SETGID, SETPCAP, SETUID, SYS_CHROOT. `--cap-drop ALL` removes them all.
- Not stated in the sources: default network, user and root-filesystem writability. Observe these in Lab Run 1.

## Interview one-liners

- **Image vs container?** Image is a stored package from `docker build`; a container is one running copy from `docker run`. Restrictions are mostly set at run time.
- **Run a tool on one folder only?** Bind mount that folder with `readonly`, plus `--network none`, `--read-only --tmpfs /tmp`, non-root user. Prove each with a failing action.
- **Keep an API key out of the image?** No `ENV` key, `.env` in `.dockerignore`, pass `-e KEY` at run time; rotate if shared.
- **Breaks after `--read-only` or non-root?** Find every path it writes; give each a `--tmpfs`, volume or mount; put root steps before `USER`.
- **`--network none`: where right and wrong?** Right for tool code on data; wrong for the model-calling loop. `EXPOSE` publishes nothing; `-p` without an IP opens all interfaces.

## Explain it back

Answer in your own words, without looking (lesson section 9):

1. Image vs container, and build time vs run time. Say which time each belongs to and why: `COPY`, `RUN pip install`, `.dockerignore`, `CMD`, `--mount`, `--network none`, `-e`.
2. A teammate runs tool code with `-v "$(pwd)":/work` and nothing else. List every file and network risk. Rewrite the run so it reads one data folder, writes only to a scratch area and reaches no network. For each flag, name the action that should now fail and how you prove it.
3. `ENV API_KEY=...` with a real key plus `COPY . .` and no `.dockerignore`: explain the two separate ways the secret ends up in the image, how the key should reach the container, and why `--network none` is wrong for the part of an agent that calls the model.

## Links

- Write your first Dockerfile: https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
- docker container run reference: https://docs.docker.com/reference/cli/docker/container/run/
- Bind mounts: https://docs.docker.com/engine/storage/bind-mounts/
- Build cache: https://docs.docker.com/build/cache/
- Multi-stage: https://docs.docker.com/build/building/multi-stage/
- Build secrets: https://docs.docker.com/build/building/secrets/
- Dockerfile reference: https://docs.docker.com/reference/dockerfile/
- Resource constraints: https://docs.docker.com/engine/containers/resource_constraints/
- Docker security: https://docs.docker.com/engine/security/
