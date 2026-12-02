# Resources: 10.4 Docker basics: images, containers, files, network

Outcome: write the build file for a small Python program, run it as a container, and control which files and network it can reach. Prerequisites: 1.1, 1.6. JD IDs: R4, P4. Researched 2026-11-25. No note in "Notes for the content team" names 10.4.

## 1. Key facts

1. A build context is "the set of files that your build can access". It is the positional argument of `docker build` (a local directory, Git URL, tarball, or stdin `-`). https://docs.docker.com/build/concepts/context/
2. `COPY` can only read files inside the build context. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
3. `.dockerignore` lives in the root of the build context; matching files are removed before the context is sent to the builder. Syntax: newline-separated globs, `#` comments, `!` exception (last matching line wins), `**` for any number of directories. Example: `*.md` then `!README.md`. https://docs.docker.com/build/concepts/context/
4. Dockerfile-specific ignore file: `<name>.Dockerfile.dockerignore` (e.g. `build.Dockerfile.dockerignore`) takes precedence over root `.dockerignore`. https://docs.docker.com/build/concepts/context/
5. `FROM` sets the base image; every Dockerfile needs one. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
6. `WORKDIR` sets the directory later instructions run in; Docker creates it if missing; relative paths resolve from it. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
7. `RUN` runs a command at build time and saves the result in the image. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
8. `CMD` sets the default command at container start. Exec form `CMD ["executable", "param1"]` runs the program directly without a shell so it receives stop signals; arguments to `docker run` replace `CMD`. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
9. Best-practices page: `CMD` "should almost always be used in the form of `CMD ["executable", "param1", "param2"]`". https://docs.docker.com/build/building/best-practices/
10. `ENTRYPOINT` sets the executable that always runs; arguments after the image name are passed to the entrypoint program (`docker run my-tool --help` "passes `--help` to the tool"); override with `docker run --entrypoint`. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
11. `ENV NODE_ENV=production` style: `ENV` sets a variable in the image available to later build steps and all containers. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
12. `EXPOSE` only documents the port; it does not publish it. To reach it from the host use `-p` with `docker run`. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
13. `USER` sets the user for later instructions and the container; switching can break an app that needs write access to some directories. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
14. Create a non-root user in the Dockerfile with e.g. `RUN groupadd -r postgres && useradd --no-log-init -r -g postgres postgres`; assign an explicit UID/GID if it matters because automatic assignment can vary across rebuilds; avoid `sudo`. https://docs.docker.com/build/building/best-practices/
15. Pin a base image to a digest for supply-chain integrity: `FROM alpine:3.21@sha256:...`; digests must then be updated manually (Dependabot with `package-ecosystem: "docker"` can automate). https://docs.docker.com/build/building/best-practices/
16. Official python image's example Dockerfile copies `requirements.txt` first, runs `pip install --no-cache-dir -r requirements.txt`, then `COPY . .`, then `CMD`. Slim tags exist, e.g. `3.14-slim`, `3.13-slim`, `3-slim`. https://hub.docker.com/_/python
17. Build and run: `docker build -t todo-app .` and `docker run -d --name todo -p 3000:3000 todo-app`. https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
18. `--rm`: "Automatically remove the container and its associated anonymous volumes when it exits." Combining with `--restart` is an error. https://docs.docker.com/reference/cli/docker/container/run/
19. `-p`/`--publish`: without an IP the port is published on all interfaces (0.0.0.0); `-p 127.0.0.1:80:8080/tcp` restricts to localhost. https://docs.docker.com/reference/cli/docker/container/run/
20. `-e`/`--env`: `-e MYVAR1 --env MYVAR2=foo`; with no `=`, the value comes from your local environment. `--env-file` loads `<variable>=value` or `<variable>` lines; `#` lines are comments. https://docs.docker.com/reference/cli/docker/container/run/
21. `--network none`: "only the loopback device is created" inside the container; no IPv6 loopback. Example: `docker run --rm --network none alpine:latest ip link show` lists only `lo`. https://docs.docker.com/engine/network/drivers/none/
22. `--network=my-net` connects to a named network; may be repeated. https://docs.docker.com/reference/cli/docker/container/run/
23. "Bind mounts have write access to files on the host by default." Read-only: `--mount type=bind,source="$(pwd)"/target,target=/app,readonly` (`ro` also accepted) or `-v "$(pwd)"/target:/app:ro`. `docker inspect` shows `"Mode": "ro"` and `"RW": false`. https://docs.docker.com/engine/storage/bind-mounts/
24. `--mount` (key=value syntax: `type=volume`, `type=bind`, `src`/`dst`/`target`) is recommended over `-v`, though `-v` is not being deprecated. `-v` creates the host path if it does not exist. https://docs.docker.com/reference/cli/docker/container/run/
25. `--read-only` mounts the root filesystem read-only; combine with a volume to allow specific writes: `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`. https://docs.docker.com/reference/cli/docker/container/run/
26. `--tmpfs /run:rw,noexec,nosuid,size=65536k` creates an in-memory mount; options follow Linux `mount -t tmpfs -o`. https://docs.docker.com/reference/cli/docker/container/run/
27. `-u`/`--user` format `<name|uid>[:<group|gid>]`. `--cap-drop` is described in the options table as "Drop Linux capabilities". The page also says "by default, Docker drops most potentially dangerous kernel capabilities, including `CAP_SYS_ADMIN`" (in the `--privileged` section). `-m`/`--memory` sets a hard memory limit. https://docs.docker.com/reference/cli/docker/container/run/
28. `-d`/`--detach` runs in background and prints container ID; `--name` sets a name. https://docs.docker.com/reference/cli/docker/container/run/

### 1b. Image layers and build cache (added 2026-11, deepening)

Note: pages below were read through a fetch tool that returns summaries and short quotes; quotes are exact, other lines are close paraphrases.

29. "Each instruction in this Dockerfile translates to a layer in your final image." Layers are a stack, each adding content on top of the previous. https://docs.docker.com/build/cache/
30. Cache rule: "Whenever a layer changes, that layer will need to be re-built." "If a layer changes, all other layers that come after it are also affected." When the `COPY` layer is invalidated, all following layers run again, "even if they wouldn't build anything differently". https://docs.docker.com/build/cache/
31. The cache page itself gives no explicit "put rarely-changing steps first" rule; that ordering advice is a conclusion from facts 29-30 (see section 7). The best-practices page also gives no explicit ordering guidance. https://docs.docker.com/build/cache/ and https://docs.docker.com/build/building/best-practices/
32. Why `requirements.txt` is copied first (derived from 30, and the Docker Hub sample in fact 16): if only app code changes, the `COPY requirements.txt` layer and the `RUN pip install` layer after it are unchanged, so they are reused; copying all code first would invalidate the install layer on every edit. (Derivation, not a doc quote.) https://docs.docker.com/build/cache/
33. "Always combine `RUN apt-get update` with `apt-get install` in the same `RUN` statement"; `apt-get update` alone "causes caching issues and subsequent `apt-get install` instructions to fail". Example: `RUN apt-get update && apt-get install -y --no-install-recommends package-bar package-baz package-foo`. https://docs.docker.com/build/building/best-practices/
34. `docker image history IMAGE` (alias `docker history`) shows one row per layer: IMAGE, CREATED, CREATED BY, SIZE, COMMENT. Metadata-only layers such as `ENV` show `0 B`; file-adding steps show their size. Flags: `--no-trunc` "Don't truncate output"; `-H, --human` (default true). https://docs.docker.com/reference/cli/docker/image/history/
35. `.dockerignore` and build context also affect cache: `COPY . .` only sees files in the context (fact 2-3), so ignoring `.git`, `.venv`, `.env` keeps them out of the layer. (Layer-leak aspect: see facts 40-42.) https://docs.docker.com/build/concepts/context/

### 1c. Multi-stage builds and minimal bases (added 2026-11, deepening)

36. Each `FROM` starts a new stage; `FROM golang:1.26 AS build` names it (otherwise stages are numbered from 0). `COPY --from=build /bin/hello /bin/hello` copies an artifact from an earlier stage; `--from` can also be an external image, e.g. `COPY --from=nginx:latest /etc/nginx/nginx.conf /nginx.conf`. https://docs.docker.com/build/building/multi-stage/
37. `docker build --target build -t hello .` builds only up to the stage named `build` (useful for a test or debug stage). https://docs.docker.com/build/building/multi-stage/
38. Best-practices advice: split instructions into distinct stages; use "one for building and unit testing" and "another (typically slimmer) image for production"; "A small image with minimal dependencies can considerably lower the attack surface." Alpine is described as "under 6 MB". Distroless and Docker Hardened Images are NOT mentioned on this page. https://docs.docker.com/build/building/best-practices/
39. Final stage can be `FROM scratch` (empty image) holding only the built binary, as in the official example. For Python, a compiled-binary result like this does not apply directly; a Python multi-stage pattern (build wheels in one stage, copy into a slim stage) is not in the pages I opened (see section 8). https://docs.docker.com/build/building/multi-stage/

### 1d. Build-time secrets and leaks through layers (added 2026-11, deepening)

40. "Build arguments and environment variables are inappropriate for passing secrets to your build" because "they persist in the final image." https://docs.docker.com/build/building/secrets/
41. Build args "are visible in `docker history` and in `max` mode provenance attestations"; do not use them for secrets. https://docs.docker.com/reference/dockerfile/
42. "even if you unset the environment variable in a future layer, it still persists in this layer." Bind-mounted files used in one `RUN` "are only added temporarily for a single `RUN` instruction, and don't persist in the final image." (fix 2026-12-01) This sentence is about `RUN --mount=type=bind` used instead of `COPY`, NOT about secret mounts; do not cite it for `--mount=type=secret` (see fact 44 for the secrets-page wording). https://docs.docker.com/build/building/best-practices/
43. Pass a secret with `docker build --secret`: `docker build --secret id=aws,src=$HOME/.aws/credentials .` (file) or `docker build --secret id=kube,env=KUBECONFIG .` (from a host env var). https://docs.docker.com/build/building/secrets/
44. Consume it with `RUN --mount=type=secret,id=aws ...`. Default path inside the build container: `/run/secrets/<id>`. `--mount=type=secret,id=aws-key-id,env=AWS_ACCESS_KEY_ID` exposes it as an environment variable instead. (fix 2026-12-01, page re-opened) How long it lasts, verbatim: a secret mount "makes it temporarily available inside the build container, for the duration of the build instruction". The page does NOT explicitly say the secret is absent from the final image; that is only implied by its contrast with build args and env vars, which "persist in the final image" (author's reading). The learner proves it in lab step 18 with `docker history | grep` and `ls /run/secrets`. https://docs.docker.com/build/building/secrets/
45. `ARG`: "Unlike `ENV`, an `ARG` variable is not embedded in the image and is not available in the final container." (full sentence re-read 2026-12-01 by fetching the page from character offset 99500; the first read was cut off mid-sentence). Reconciliation with facts 40 and 41 (author's reading, not a page statement): the value is not set as an environment variable in running containers, but build args "are visible in `docker history`" and in `max` mode provenance, which is the sense in which the build-secrets page says they "persist in the final image". It is passed to later `RUN` instructions as a build-time env var; set with `docker build --build-arg username=what_user .`; default used if no value passed. https://docs.docker.com/reference/dockerfile/
46. `ENV` persists into running containers. "Environment variables defined using the `ENV` instruction always override an `ARG` instruction of the same name." An `ARG` declared before `FROM` "is outside of a build stage, so it can't be used in any instruction after a `FROM`." https://docs.docker.com/reference/dockerfile/

### 1e. Lifecycle, debugging, signals and PID 1 (added 2026-11, deepening)

47. `docker stop`: the main process "will receive `SIGTERM`, and after a grace period, `SIGKILL`". Default grace period is set by the daemon: 10 s for Linux containers, 30 s for Windows. `-t, --timeout` sets seconds before forced kill (`-1` waits forever); `-s, --signal` changes the signal. https://docs.docker.com/reference/cli/docker/container/stop/
48. `STOPSIGNAL signal` in a Dockerfile sets the signal for `docker stop` (default SIGTERM); override at run time with `--stop-signal`; Ctrl+C still sends SIGINT directly. (Close paraphrase of the page.) https://docs.docker.com/reference/dockerfile/
49. Shell form `ENTRYPOINT` "starts your `ENTRYPOINT` as a subcommand of `/bin/sh -c`, which does not pass signals"; "the executable will not be the container's `PID 1`, and will not receive Unix signals." Exec form is "the preferred form". Workaround for shell scripts: start the app with `exec`. https://docs.docker.com/reference/dockerfile/
50. `docker run --init`: "Run an init inside the container that forwards signals and reaps processes" (API 1.25+). https://docs.docker.com/reference/cli/docker/container/run/
51. Foreground by default; `-d` detaches; `docker attach` brings it back. Exit codes of `docker run`: 125 = error in the Docker daemon itself, 126 = contained command cannot be invoked, 127 = contained command not found, otherwise the container command's own exit code. https://docs.docker.com/engine/containers/run/
52. `docker exec` "runs a new command in a running container" only while PID 1 is running; flags `-i`, `-t`, `-u/--user`, `-w/--workdir`, `-e/--env`; example `docker exec -it mycontainer sh`. A paused container gives "Container mycontainer is paused, unpause the container before exec." https://docs.docker.com/reference/cli/docker/container/exec/
53. `docker logs` batch-retrieves logs; flags `-f/--follow`, `--tail`/`-n` (default `all`), `--since` (timestamp or relative like `42m`), `-t/--timestamps`. https://docs.docker.com/reference/cli/docker/container/logs/
53a. (fix 2026-12-01) pid_namespaces(7), opened 2026-12-01: for the "init" process (PID 1) of a PID namespace, a signal from an ancestor namespace is delivered "only if the "init" process has established a handler for that signal"; signals from within the namespace likewise ("Only signals for which the "init" process has established a signal handler can be sent"). SIGKILL and SIGSTOP are exceptions: "these signals are forcibly delivered when sent from an ancestor PID namespace", and "Neither of these signals can be caught by the "init" process." The page does not mention Docker and does not state the default action for a signal with no handler. Applying this to `docker stop` and a Python PID 1 is the author's inference, not a page statement. https://man7.org/linux/man-pages/man7/pid_namespaces.7.html

72. `docker rm` (aliases `docker container rm`, `docker container remove`) "deletes one or more containers". Options: `-f, --force` "Force the removal of a running container (uses SIGKILL)"; `-v, --volumes` "Remove anonymous volumes associated with the container"; `-l, --link` "Remove the specified link". Examples: `docker rm /redis`; `docker rm --force redis`; remove all exited: `docker rm $(docker ps --filter status=exited -q)`. https://docs.docker.com/reference/cli/docker/container/rm/
73. `docker ps` (aliases `docker container ls`, `docker container list`, `docker container ps`): `-a, --all` "Show all containers (default shows just running)"; `-q, --quiet` "Only display container IDs"; `-f, --filter` (`key=value`, one flag per filter); `--format` (`table`, `table TEMPLATE`, `json`, or a Go `TEMPLATE`); `-n, --last` "Show n last created containers (includes all states)". Examples: `docker ps -a --filter status=exited` (stopped containers need `-a`), `docker ps --format "{{.ID}}: {{.Command}}"`. https://docs.docker.com/reference/cli/docker/container/ls/
74. `docker inspect [OPTIONS] NAME|ID [NAME|ID...]` returns low-level information as a JSON array by default. `-f, --format` "Formats output. 'json' prints JSON. 'TEMPLATE' applies a Go template"; `-s, --size` adds `SizeRootFs` and `SizeRw` for containers; `--type` narrows by object type. Page examples use templates such as `docker inspect --format='{{.Config.Image}}' $INSTANCE_ID`, `docker inspect --format='{{.LogPath}}' $INSTANCE_ID` and `docker inspect --format='{{json .Config}}' $INSTANCE_ID`. It has NO example for `State.Health` or `HostConfig.Memory`. https://docs.docker.com/reference/cli/docker/inspect/
75. Health values (Engine API Health schema, v1.57): "Status is one of `none`, `starting`, `healthy` or `unhealthy`"; none = "Indicates there is no healthcheck"; starting = "the container is not yet ready"; healthy = "the container is running correctly"; unhealthy = "the container has a problem". `FailingStreak` is "the number of consecutive failures"; `Log` "contains the last few results (oldest first)". https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Health/
76. Dockerfile reference HEALTHCHECK (read 2026-12-01 from offset 99500): exit codes "0: success - the container is healthy and ready for use", "1: unhealthy - the container isn't working correctly", "2: reserved - don't use this exit code". "This status is initially `starting`." "Whenever a health check passes, it becomes `healthy`"; "After a certain number of consecutive failures, it becomes `unhealthy`." https://docs.docker.com/reference/dockerfile/
77. Engine API ContainerState schema: `Status` enum `created`, `running`, `paused`, `restarting`, `removing`, `exited`, `dead`; `Running` "Whether this container is running."; `ExitCode` "The last exit code of this container"; `OOMKilled` "Whether a process within this container has been killed because it ran out of memory since the container was last started."; `Health` refers to the Health schema. https://docs.docker.com/reference/api/engine/version/v1.57/schemas/ContainerState/
78. Engine API Resources schema: `Memory` "Memory limit in bytes."; `PidsLimit` "Set `0` or `-1` for unlimited". HostConfig `ReadonlyRootfs` "Mount the container's root filesystem as read only."; `NetworkMode` standard values `bridge`, `host`, `none`, `container:<name|id>`. https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Resources/ and https://docs.docker.com/reference/api/engine/version/v1.57/schemas/HostConfig/ (the HostConfig page pulls `Resources` in by reference, which is why `Memory` is on the Resources page).
79. Assembling the two: the template syntax comes from the inspect page (fact 74) and the field names from the API schemas (facts 75, 77, 78). So `docker inspect --format '{{.State.Health.Status}}' NAME` and `docker inspect --format '{{.HostConfig.Memory}}' NAME` are the author's assembly: no opened page shows these exact commands. A web search result said Docker's own integration tests use `{{.State.Health.Status}}`; I did not open that file. The lab asks the learner to run them and record the output.

### 1f. HEALTHCHECK, restart policies, resource flags (added 2026-11, deepening)

54. `HEALTHCHECK [OPTIONS] CMD command` runs a command inside the container; `HEALTHCHECK NONE` disables one inherited from the base. Options and defaults: `--interval` 30s, `--timeout` 30s, `--start-period` 0s, `--start-interval` 5s (needs Engine 25.0+), `--retries` 3. Exit status 0 healthy, 1 unhealthy, 2 reserved (do not use); exit-code wording now verbatim, see fact 76. (Option defaults are still from a page summary; I could not get verbatim text for them.) https://docs.docker.com/reference/dockerfile/
55. Run-time equivalents: `--health-cmd`, `--health-interval`, `--health-retries`, `--health-start-period`, `--health-start-interval`, `--health-timeout`. https://docs.docker.com/reference/cli/docker/container/run/
56. `--restart` policies (default `no`): `no` never restarts; `on-failure[:max-retries]` restarts on non-zero exit, optional cap; `always` restarts whenever it stops (after a manual stop only when daemon restarts or you restart it); `unless-stopped` "Similar to `always`, except that when the container is stopped (manually or otherwise), it isn't restarted even after Docker daemon restarts." A policy takes effect only after the container has run at least 10 seconds. Applies to containers, not Swarm services. Example: `docker run -d --name redis --restart unless-stopped redis`. Re-opened 2026-12-01, the page also says: "starting successfully means that the container is up for at least 10 seconds and Docker has started monitoring it. This prevents a container which doesn't start at all from going into a restart loop." And: "If you manually stop a container, the restart policy is ignored until the Docker daemon restarts or the container is manually restarted." The page gives no restart count, back-off or timing for a fast exit (confirm in lab step 22). https://docs.docker.com/engine/containers/start-containers-automatically/
57. "By default, a container has no resource constraints." `-m/--memory` is the max memory (minimum `6m`). `--memory-swap` only has meaning with `--memory`; equal to `--memory` disables swap; `-1` is unlimited swap. (fix 2026-12-01, page re-opened) If `--memory-swap` is unset and `--memory` is set: "If `--memory-swap` is unset, and `--memory` is set, the container can use as much swap as the `--memory` setting", applying if the host has swap configured (so memory plus swap can reach twice `--memory`). To be sure swap is off, set `--memory-swap` equal to `--memory`. `--memory-reservation` is a soft limit that must be lower than `--memory`. https://docs.docker.com/engine/containers/resource_constraints/
58. OOM: by default the kernel kills processes in a container on out-of-memory; "Only disable the OOM killer on containers where you have also set the `-m/--memory` option" (`--oom-kill-disable`). (fix 2026-12-01, page re-opened) The page's own reason: "If the `-m` flag isn't set, the host can run out of memory" and "the kernel may need to kill the host system's processes to free memory". https://docs.docker.com/engine/containers/resource_constraints/
59. CPU: `--cpus=1.5` caps at one and a half CPUs (= `--cpu-period=100000 --cpu-quota=150000`). `--cpu-shares` default 1024, soft, only enforced when CPU is contended. https://docs.docker.com/engine/containers/resource_constraints/
60. Other flags in the run reference table: `--pids-limit` "Tune container pids limit (set -1 for unlimited)"; `--ulimit` format `<type>=<soft limit>[:<hard limit>]`; `--stop-timeout`. https://docs.docker.com/reference/cli/docker/container/run/

### 1g. Isolation internals, capabilities, hardening, runtimes (added 2026-11, deepening)

61. Docker security page: namespaces mean "Processes running within a container cannot see, and even less affect, processes running in another container"; control groups "help ensure that each container gets its fair share of memory, CPU, disk I/O". https://docs.docker.com/engine/security/
62. Capabilities. Running containers guide (re-read 2026-12-01), first capability table, entries "allowed by default and can be dropped": AUDIT_WRITE, CHOWN, DAC_OVERRIDE, FOWNER, FSETID, KILL, MKNOD, NET_BIND_SERVICE, NET_RAW, SETFCAP, SETGID, SETPCAP, SETUID, SYS_CHROOT (14 names). The page says "the operator can have fine grain control over the capabilities using `--cap-add` and `--cap-drop`" and "The `--privileged` flag gives all capabilities to the container." One-line meanings and capability bit numbers were NOT on any page I opened (the man7 capabilities page gave no numbers; the kernel header could not be fetched), so the lesson gives names only. Security page (re-opened 2026-12-01): says Docker starts containers with a restricted default allowlist; best practice "remove all capabilities except those explicitly required for their processes". It names neither `--privileged`, `--cap-add=NET_ADMIN` nor any Docker CLI flag, and its default-capabilities list is not on the page: it is only a link to the moby `defaults.go` source file, so it was not compared with the guide's table. `--cap-drop`/`--cap-add` accept names with or without `CAP_` prefix and both support `ALL` (Running containers guide only). Running containers guide only (not the security page): "The `--privileged` flag gives all capabilities to the container." and, for the network stack, "instead of using `--privileged` they should use `--cap-add=NET_ADMIN`" (the sentence continues "to modify the network interfaces"). Sources: security page https://docs.docker.com/engine/security/ for the allowlist and best-practice quote; https://docs.docker.com/engine/containers/run/ for the `--privileged` and `NET_ADMIN` sentences.
63. `--security-opt="no-new-privileges=true"`: "Disable container processes from gaining new privileges". The run reference's section "Optional security options (--security-opt)" is only a table plus an example: "To prevent your container processes from gaining additional privileges, you can use the following command:" `docker run --security-opt no-new-privileges -it ubuntu bash`, then "This means that commands that raise privileges such as `su` or `sudo` no longer work." https://docs.docker.com/reference/cli/docker/container/run/
63b. Mechanism (kernel docs, opened 2026-12-01): `no_new_privs` is a per-task flag; "`execve()` promises not to grant the privilege to do anything that could not have been done without the execve call." "the setuid and setgid bits will no longer change the uid or gid"; "file capabilities will not add to the permitted set"; LSMs will not relax constraints after execve. Set with `prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);`. "Once the bit is set, it is inherited across fork, clone, and execve and cannot be unset." It does not block privilege changes that do not involve `execve()`: a privileged task can still call `setuid(2)`. https://docs.kernel.org/userspace-api/no_new_privs.html . No Docker page explains the mechanism; the kernel page does not say which Docker flag sets it (the run reference does). The man7 capabilities page does not mention a `NoNewPrivs` line in `/proc/pid/status`, so that observation route is unverified.
64. A container is "an ordinary process on your computer ... that runs in isolation". Unlike a VM (own OS), "every container on a machine shares that machine's kernel". https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/
65. Docker Desktop runs containers in a Linux VM: "supports multiple Virtual Machine Managers (VMMs) to power the Linux VM that runs containers." On Mac: Docker VMM (container-optimized, Apple silicon only) or Apple Virtualization framework; HyperKit is deprecated. https://docs.docker.com/desktop/features/vmm/
66. The daemon "requires `root` privileges unless you opt-in to" rootless mode; "only trusted users should be allowed to control your Docker daemon" because it can share host directories with containers. https://docs.docker.com/engine/security/
67. Rootless mode runs the daemon and containers as a non-root user, inside a user namespace. Needs `newuidmap`/`newgidmap` (package `uidmap`) and at least 65,536 subordinate IDs in `/etc/subuid` and `/etc/subgid`. Install: run `dockerd-rootless-setuptool.sh install` as non-root (package `docker-ce-rootless-extras` if missing). Client may need `export DOCKER_HOST=unix:///run/user/1000/docker.sock` (UID 1000 example). Known-limitations section not captured. https://docs.docker.com/engine/security/rootless/
68. userns-remap: maps container root to an unprivileged host UID range. Enable with `"userns-remap": "default"` in `/etc/docker/daemon.json` and restart (creates user `dockremap`; `/etc/subuid` entry format `testuser:231072:65536` = user:start:count). Limits: cannot combine with `--pid=host` or `--network=host`; `--privileged` needs `--userns=host`; enabling hides existing images and containers. Opt out per container with `--userns=host`. Unlike rootless, "the daemon itself is running with root privileges". https://docs.docker.com/engine/security/userns-remap/ and https://docs.docker.com/engine/security/rootless/
69. Docker Scout: analysis extracts the image SBOM and compares it to advisory data. `docker scout quickview` = overview of vulnerabilities in an image and its base image; `docker scout cves` = complete vulnerability list with filters. Available by default for Docker Hub repositories; enabling analysis needs Editor or Owner role; counts of Scout-enabled repositories depend on subscription tier (no prices given). https://docs.docker.com/scout/explore/analysis/
70. SBOM attestation at build: `docker buildx build --attest type=sbom` or shorthand `--sbom=true`; default generator is the BuildKit Syft scanner. Inspect: `docker buildx imagetools inspect <namespace>/<image>:<version> --format "{{ json .SBOM.SPDX }}"`. Needs the `image` exporter to inspect; `local` exporter writes `sbom.spdx.json`. `--sbom=true` and `--provenance=true` attach attestations that Scout reuses. https://docs.docker.com/build/metadata/attestations/sbom/ and https://docs.docker.com/scout/explore/analysis/
71. Podman (maintainer README): "No manager daemon, for improved security and lower resource utilization at idle"; "A tool for managing OCI containers and pods"; "can be easily run as a normal user, without requiring a setuid binary"; "Support for a Docker-compatible CLI interface". https://github.com/containers/podman

## 2. Setup facts

- Install Docker Desktop (macOS/Windows) or Docker Engine (Linux, incl. convenience script); get-started page links to each. https://docs.docker.com/get-started/get-docker/
- macOS: Desktop runs on the current and two previous major macOS releases, at least 4 GB RAM, separate Apple silicon and Intel builds; you must accept the subscription agreement before it runs. https://docs.docker.com/desktop/setup/install/mac-install/
- Cost: Desktop free for personal use, education, non-commercial open source, and small businesses (fewer than 250 employees and under $10 million annual revenue); larger enterprises need a paid subscription. https://docs.docker.com/desktop/setup/install/mac-install/
- No API key or env var needed for this topic. Pure-Python example needs no model call.
- Base image to use: `python:3.14-slim` or `python:3.13-slim` (tags seen on Docker Hub 2026-11-25). https://hub.docker.com/_/python

## 3. Reference code

Sample A, Dockerfile from the official python image page. Source: https://hub.docker.com/_/python
```dockerfile
FROM python:3

WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD [ "python", "./your-daemon-or-script.py" ]
```
Unchanged.

Sample B, read-only bind mount. Source: https://docs.docker.com/engine/storage/bind-mounts/
```console
$ docker run -d \
  -it \
  --name devtest \
  --mount type=bind,source="$(pwd)"/target,target=/app,readonly \
  nginx:latest
```
Unchanged.

Sample C, no network. Source: https://docs.docker.com/engine/network/drivers/none/
```console
docker run --rm --network none alpine:latest ip link show
```
Unchanged.

### Reference code added 2026-11, deepening

Sample D, multi-stage build. Source: https://docs.docker.com/build/building/multi-stage/
```dockerfile
# syntax=docker/dockerfile:1
FROM golang:1.26 AS build
WORKDIR /src
COPY <<EOF /src/main.go
...
EOF
RUN go build -o /bin/hello ./main.go

FROM scratch
COPY --from=build /bin/hello /bin/hello
CMD ["/bin/hello"]
```
Changed: the Go source body inside the `COPY <<EOF` heredoc is elided with `...` (my fetch tool omitted it). Otherwise unchanged. Lesson must replace with its own Python stages.

Sample E, build secret. Source: https://docs.docker.com/build/building/secrets/
```console
$ docker build --secret id=aws,src=$HOME/.aws/credentials .
```
```dockerfile
RUN --mount=type=secret,id=aws \
    AWS_SHARED_CREDENTIALS_FILE=/run/secrets/aws \
    aws s3 cp ...
```
Unchanged (the `aws s3 cp ...` ellipsis is in the source).

Sample F, healthcheck. Source: https://docs.docker.com/reference/dockerfile/
```dockerfile
HEALTHCHECK --interval=5m --timeout=3s \
  CMD curl -f http://localhost/ || exit 1
```
Unchanged (reproduced from a tool summary; the slim python image may not contain `curl`, see section 7).

Sample G, restart policy. Source: https://docs.docker.com/engine/containers/start-containers-automatically/
```console
$ docker run -d --name redis --restart unless-stopped redis
```
Unchanged.

## 4. Versions (as of 2026-11-25)

- Docker Engine latest in release notes: 29.10.1, dated 2026-11-24. https://docs.docker.com/engine/release-notes/ (page cut off after 100000 chars; first entry only read)
- Python image tags listed: 3.15.2, 3.14.10, 3.13.18, 3.12.16, 3.11.18 (3.16 release candidate). https://hub.docker.com/_/python
- Docker Desktop version: not read (see section 8).

### Setup facts added 2026-11, deepening

- Build secrets, `--target`, `--sbom` use BuildKit/buildx, included in Docker Desktop; no extra install seen on the pages. https://docs.docker.com/build/building/secrets/
- `HEALTHCHECK --start-interval` needs Docker Engine 25.0 or later. https://docs.docker.com/reference/dockerfile/
- Docker Scout image analysis is "available by default for Docker Hub repositories"; "You must have the Editor or Owner role in the Docker organization to activate image analysis on a repository." (fix 2026-12-02, page re-opened; the earlier wording "on by default" was wrong.) https://docs.docker.com/scout/explore/analysis/
- Rootless mode and userns-remap are Linux-daemon features (they edit `/etc/subuid`, `/etc/subgid`, `/etc/docker/daemon.json`); on macOS Desktop the daemon is inside the VM, so learners can read but not try them on the host. (Inference from the VM fact 65, not a page statement.)
- Verify a layer claim yourself: `docker build -t t .`, edit one source file, `docker build -t t .` again, compare which steps print as cached. (Team exercise, not a doc.)

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Write your first Dockerfile | https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/ | FROM, WORKDIR, COPY, RUN, EXPOSE, CMD, ENTRYPOINT, ENV, USER; build/run | 1.1 | 20 min | Essential |
| docker container run reference | https://docs.docker.com/reference/cli/docker/container/run/ | All run flags: mounts, network, env, user, limits | Basic CLI (1.1) | 30 min | Essential |
| Bind mounts | https://docs.docker.com/engine/storage/bind-mounts/ | Host folder access, read-only | Dockerfile basics | 15 min | Essential |
| None network driver | https://docs.docker.com/engine/network/drivers/none/ | Disabling container network | none | 5 min | Essential |
| Build context | https://docs.docker.com/build/concepts/context/ | Context, `.dockerignore` | none | 15 min | Essential |
| Building best practices | https://docs.docker.com/build/building/best-practices/ | Pinning, non-root, CMD form | Dockerfile basics | 25 min | Optional |
| Build cache (added 2026-11, deepening) | https://docs.docker.com/build/cache/ | Layers, cache invalidation | Dockerfile basics | 10 min | Essential |
| Multi-stage builds (added 2026-11, deepening) | https://docs.docker.com/build/building/multi-stage/ | Named stages, `COPY --from`, `--target` | Dockerfile basics | 15 min | Essential |
| Build secrets (added 2026-11, deepening) | https://docs.docker.com/build/building/secrets/ | `--secret`, `RUN --mount=type=secret` | Dockerfile basics | 10 min | Essential |
| Dockerfile reference (added 2026-11, deepening) | https://docs.docker.com/reference/dockerfile/ | ARG/ENV, HEALTHCHECK, STOPSIGNAL, exec vs shell form (long page) | Dockerfile basics | 30 min | Optional |
| Resource constraints and restart policies (added 2026-11, deepening) | https://docs.docker.com/engine/containers/resource_constraints/ and https://docs.docker.com/engine/containers/start-containers-automatically/ | `-m`, `--cpus`, OOM, `--restart` | docker run basics | 15 min | Essential |
| Rootless, userns-remap, security overview (added 2026-11, deepening) | https://docs.docker.com/engine/security/rootless/ , https://docs.docker.com/engine/security/userns-remap/ , https://docs.docker.com/engine/security/ | Daemon privilege, user namespaces, capabilities | Linux basics | 30 min | Optional |
| docker rm, docker ps, docker inspect (added 2026-12, deepening) | https://docs.docker.com/reference/cli/docker/container/rm/ , https://docs.docker.com/reference/cli/docker/container/ls/ , https://docs.docker.com/reference/cli/docker/inspect/ | Removing, listing and inspecting containers; `--format` | docker run basics | 15 min | Essential |
| Official python image page (added 2026-12, fix) | https://hub.docker.com/_/python | Tags, slim variants, sample Dockerfile | Dockerfile basics | 10 min | Essential |
| Get Docker and Mac install (added 2026-12, fix) | https://docs.docker.com/get-started/get-docker/ , https://docs.docker.com/desktop/setup/install/mac-install/ | Install options, macOS requirements, licence/cost | none | 15 min | Essential |
| Running containers guide (added 2026-12, fix) | https://docs.docker.com/engine/containers/run/ | Foreground/detached, exit codes 125/126/127, default capabilities, `--cap-add`/`--cap-drop` | docker run basics | 20 min | Essential |
| docker stop, exec, logs, image history (added 2026-12, fix) | https://docs.docker.com/reference/cli/docker/container/stop/ , https://docs.docker.com/reference/cli/docker/container/exec/ , https://docs.docker.com/reference/cli/docker/container/logs/ , https://docs.docker.com/reference/cli/docker/image/history/ | Stop signals and grace period, running commands in a container, reading logs, layer listing | docker run basics | 20 min | Essential |
| What is a container, Desktop VMM (added 2026-12, fix) | https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/ , https://docs.docker.com/desktop/features/vmm/ | Containers share the host kernel; Desktop runs a Linux VM | none | 10 min | Optional |
| Engine API schemas v1.57 (added 2026-12, fix) | https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Health/ , .../ContainerState/ , .../Resources/ , .../HostConfig/ | Field names and values for `docker inspect --format` | docker inspect basics | 15 min | Optional |
| pid_namespaces(7) and Podman README (added 2026-12, fix) | https://man7.org/linux/man-pages/man7/pid_namespaces.7.html , https://github.com/containers/podman | PID 1 signal rules; Podman as a daemonless alternative | Linux basics | 15 min | Optional |
| Linux no_new_privs (kernel docs) (added 2026-12, deepening) | https://docs.kernel.org/userspace-api/no_new_privs.html | What `no-new-privileges` does at kernel level | Linux basics | 5 min | Optional |
| Docker Scout and SBOM attestations (added 2026-11, deepening) | https://docs.docker.com/scout/explore/analysis/ , https://docs.docker.com/build/metadata/attestations/sbom/ | Image scanning, SBOM | Built image | 20 min | Optional |

## 6. Maturity

Established. Docker images, containers, bind mounts and `--network none` are long-standing, stable features with official docs. (Judgement: based on the pages being current docs for Engine 29.x.)

## 7. Team advice, not from the docs

- Teach in order: build image, run with defaults, then tighten (non-root, `--read-only` plus `--tmpfs`, `-v ...:ro`, `--network none`), showing each restriction by a failing action (write to a file, `urllib` request fails).
- Never mount the Docker socket or the home directory or `.env` into an agent container; mount only one data folder, read-only.
- Do not bake API keys into the image with `ENV`; pass with `-e KEY` at run time. Add `.env` to `.dockerignore`.
- A container with `--network none` cannot call the model API, so use it for tool code, not the model-calling loop, or allow network only where needed.
- Docker is a convenience isolation layer, not a perfect security boundary; say this plainly in 10.4 and link to the sandbox topic.
- Exercise starter: a 10-line Python script that reads `/data/in.txt`, tries to write `/data/out.txt` and tries `urllib.request.urlopen`.

### Team advice added 2026-11, deepening (not from the docs)

- Cache ordering rule to teach (our conclusion from facts 29-30): put steps that change rarely first (base, system packages, dependency install), source code last.
- Multi-stage for Python: our suggestion is a builder stage that installs dependencies and a slim final stage that copies the result; not shown on any page I opened, so label it team advice.
- The `python:*-slim` image may not include `curl`; for a HEALTHCHECK use `python -c` with urllib instead. Not verified against the image contents.
- Containers share the host kernel (fact 64), so a kernel bug can cross the boundary. For untrusted model-written code, tell learners VM-level isolation (10.5) is stronger. Judgement.
- Build secrets only matter at build time. For run-time keys use `-e KEY` (fact 20). Never `ARG`/`ENV` for keys; check with `docker history --no-trunc`.
- Always run `docker stop` tests on the learner's agent: a shell-form `CMD` makes stop wait the full grace period, then SIGKILL. Good failure-mode demo; time it.
- Combine hardening flags in one exercise: `--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges=true --pids-limit 100 -m 256m --cpus 1 --network none -u 10001`. Each flag is documented above; the combination is our design and has not been run.
- Docker vs Podman: say Podman is a daemonless, rootless-by-default alternative with a compatible CLI per its README; do not claim command-for-command parity (not verified).

## 8. Could not verify

- Docker docs Python guides (`/guides/python/containerize/`, `/guides/django/`) returned 404; the GenAI guide page had no Dockerfile. Used Docker Hub python image page instead.
- Current Docker Desktop version number: not read.
- Docker Engine install commands for Linux: not opened (only get-started overview).
- Release notes page truncated; only the top entry read.
- `pip install --no-cache-dir` rationale is not in the best-practices page; only the Docker Hub example uses it.
- Whether the container's default non-root `--user` works with bind-mount file ownership on macOS: not checked.

Added 2026-11, deepening:
- Dockerfile reference page is cut off at 100000 characters on a normal read. Re-read 2026-12-01 from offset 99500: the ARG sentence (fact 45) and the HEALTHCHECK exit codes and status words (fact 76) are now verbatim. HEALTHCHECK option defaults and STOPSIGNAL text remain summary/paraphrase.
- Default capability list: now read from the Running containers guide (fact 62). Not done: comparing it with the security page's list; the one-line meaning of each capability and its bit number (no opened page gives them; the kernel header fetch failed).
- No `no-new-privileges` explanation exists on a Docker page I opened (only the table row, the `su`/`sudo` sentence and the example). The mechanism comes from the kernel documentation (fact 63b).
- `docker inspect` page has no `State.Health` or `HostConfig.Memory` example. Field names come from the Engine API schemas (facts 75, 77, 78) and the exact `--format` commands are the author's assembly (fact 79).
- Rootless "known limitations" section not in the fetched text.
- No official page opened on Python-specific multi-stage builds, distroless, or Docker Hardened Images; best-practices page does not mention them.
- `https://docs.docker.com/get-started/docker-overview/` returned 404; namespaces/cgroups came from the security page instead; the what-is-a-container page does not use those words.
- Podman docs page (podman.io/docs) did not describe Podman's differences; only the GitHub README was used. No Podman-vs-Docker comparison page opened.
- Docker Desktop on macOS: only the VMM page statement; no page on Desktop's internal architecture or file-sharing performance was opened.
- `docker stats` reference page not opened. (`docker ps`, `docker rm`, `docker inspect` were opened 2026-12-01: facts 72 to 74.)
- Cache-ordering advice and the pip-first explanation are not stated by Docker pages (derived; see 7).
