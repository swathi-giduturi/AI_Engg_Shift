# 10.4 Docker basics: images, containers, files, network

**Outcome:** you can write the build file for a small Python program, run it as a container, and control which files and network it can reach.

**Maturity:** the practice in this lesson is **Established**. Docker images, containers, bind mounts and `--network none` are long-standing, stable features with official documentation. This label is the lesson author's judgement, based on the pages being the current docs for Docker Engine 29.x. ([release notes](https://docs.docker.com/engine/release-notes/))

**Cost note:** this topic needs no API key and no model call. Docker Desktop is free for personal use, education, non-commercial open source, and small businesses (fewer than 250 employees and under $10 million annual revenue). Larger enterprises need a paid subscription. ([mac install](https://docs.docker.com/desktop/setup/install/mac-install/))

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." This topic supports R4. It does not cover it alone. Topic 13.3 packages an agent and its MCP server as containers, and it lists this topic as a prerequisite. You cannot do 13.3 without the build file and run commands you learn here.
- **P4** — "Background in application security, secure coding, or sandboxing for autonomous systems." A container lets you decide which files and which network a program can reach. Topic 10.5 (Sandboxing) builds directly on that.

**In real systems**

An agent runs code and tools on a machine. By default that code can reach whatever the machine's user can reach. In this lesson you learn to start a program with a much smaller view: one folder, read-only, and no network. You then prove each limit by watching an action fail.

One warning before you start. Docker is a convenience isolation layer, not a perfect security boundary. (Author's advice, not a statement from the Docker pages listed in resources.md.) Topic 10.5 covers sandboxing properly. Treat what you learn here as the mechanics, not the full defence.

---

## 2. Prerequisites

You need two earlier topics.

- **1.1 Python working environment.** You must be able to create a project folder, write a `requirements.txt` file, install from it with `pip install -r requirements.txt`, and run a script from a terminal.
- **1.6 Environment variables and secrets.** You must know what an environment variable is, how `os.getenv` reads one, why a `.env` file must stay out of shared places, and why you print a variable's name but never its value.

Nothing else is assumed beyond basic Python.

**Setup you need**

- Install Docker Desktop (macOS or Windows) or Docker Engine (Linux). The get-started page links to each installer. ([get docker](https://docs.docker.com/get-started/get-docker/))
- On macOS, Docker Desktop runs on the current and the two previous major macOS releases. It needs at least 4 GB of RAM. There are separate downloads for Apple silicon and Intel. You must accept the subscription agreement before it runs. ([mac install](https://docs.docker.com/desktop/setup/install/mac-install/))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Image and container

The Docker pages listed in resources.md give no one-sentence definition of these two words. The two descriptions below are the lesson author's plain-English wording. They are built from what the documented commands do.

- An **image** is a saved package: a starting set of files plus a default command. `docker build` produces it. A `RUN` instruction "saves the result in the image", so an image is something stored, not something running. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- A **container** is one running copy of an image. `docker run` starts it. The image's `CMD` is the default command "at container start". ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) A container can also be removed when it exits, which leaves the image untouched. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

A comparison with basic Python: the image is like a class, and a container is like one object made from it. You can start many containers from one image. (Author's comparison.)

The **host** is your own machine, the one that runs Docker.

### 3.2 The Dockerfile

A **Dockerfile** is the build file. It is a text file of instructions, one per line, that says how to make an image. These are the instructions you need. All come from the same docs page. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

| Instruction | What it does |
|---|---|
| `FROM` | Sets the **base image**: the existing image yours starts from. Every Dockerfile needs one. |
| `WORKDIR` | Sets the directory that later instructions run in. Docker creates it if it is missing. Relative paths resolve from it. |
| `COPY` | Copies files into the image. It can only read files inside the build context (section 3.3). |
| `RUN` | Runs a command at build time and saves the result in the image. |
| `ENV` | Sets an environment variable in the image. It is available to later build steps and to all containers. |
| `USER` | Sets the user for later instructions and for the container. |
| `EXPOSE` | Documents a port. It does not publish it (section 3.7). |
| `CMD` | Sets the default command that runs when a container starts. |
| `ENTRYPOINT` | Sets the executable that always runs. |

Three details about the last two rows.

- Write `CMD` in **exec form**: a list, such as `CMD ["executable", "param1"]`. Exec form runs the program directly, without a shell, so the program receives stop signals. (A **shell** is the program that reads typed commands, such as bash. A **stop signal** is the message Docker sends to ask a program to stop. These two meanings are the author's plain-English wording.) ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) The best-practices page says `CMD` "should almost always be used in the form of `CMD ["executable", "param1", "param2"]`". ([best practices](https://docs.docker.com/build/building/best-practices/))
- Arguments you give to `docker run` after the image name **replace** `CMD`. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- With `ENTRYPOINT`, arguments you give to `docker run` after the image name are **passed to the entrypoint program** instead. For example, `docker run my-tool --help` passes `--help` to the tool. You override the entrypoint itself with `docker run --entrypoint`. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

### 3.3 The build context and `.dockerignore`

The **build context** is "the set of files that your build can access". It is the positional argument of `docker build`. Usually it is a local directory, written as `.` for "this folder". It can also be a Git URL, a tarball, or `-` for standard input. ([build context](https://docs.docker.com/build/concepts/context/))

`COPY` can only read files inside the build context. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

A **`.dockerignore`** file lives in the root of the build context. Files that match its lines are removed before the context is sent to the builder. ([build context](https://docs.docker.com/build/concepts/context/)) So a file named there cannot be copied into the image by accident.

Its syntax, from the same page:

- One glob pattern per line. A **glob** is a pattern with wildcards, such as `*.md`.
- Lines starting with `#` are comments.
- A line starting with `!` is an exception. The last matching line wins. Example: `*.md` then `!README.md` ignores every Markdown file except `README.md`.
- `**` matches any number of directories.

There is also a per-Dockerfile ignore file, named `<name>.Dockerfile.dockerignore` (for example `build.Dockerfile.dockerignore`). It takes precedence over the root `.dockerignore`. ([build context](https://docs.docker.com/build/concepts/context/))

### 3.4 Build, then run

Two commands, shown as in the docs: ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

```console
docker build -t todo-app .
docker run -d --name todo -p 3000:3000 todo-app
```

Copied from the docs. Learning prototype. Source: [writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)

Not run by the content team — you will run and verify it in the lab.

- In the first line, `.` is the build context. `todo-app`, after `-t`, is the name that the second line then uses to pick the image.
- `-d` (`--detach`) runs the container in the background and prints its container ID. `--name` gives the container a name. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))
- `--rm` is not in that example, but you will use it a lot: "Automatically remove the container and its associated anonymous volumes when it exits." Combining `--rm` with `--restart` is an error. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))
- A **volume** is storage that Docker manages and attaches to a container at a path. (Author's plain-English wording.)

### 3.5 Files: what the container can see

A container has its own files, which came from the image. It does not see your host folders unless you give it one.

A **bind mount** makes one host folder appear at a path inside the container. The important fact: "Bind mounts have write access to files on the host by default." ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/)) So a careless mount lets the program change your real files.

To make a mount read-only, there are two spellings. ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/))

- `--mount type=bind,source="$(pwd)"/target,target=/app,readonly` (`ro` is also accepted in place of `readonly`)
- `-v "$(pwd)"/target:/app:ro`

`--mount` uses `key=value` pairs: `type=bind` or `type=volume`, then `src` or `source`, then `dst` or `target`. It is recommended over `-v`, though `-v` is not being deprecated. One difference to remember: `-v` creates the host path if it does not exist. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

You can check a mount afterwards. `docker inspect` shows `"Mode": "ro"` and `"RW": false` for a read-only mount. ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/))

Two more flags control the container's own files. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

- `--read-only` mounts the container's **root filesystem** (all the files that came from the image) as read-only. You then allow writes only in named places, as in the docs example `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`.
- `--tmpfs /run:rw,noexec,nosuid,size=65536k` creates an in-memory mount at a path. The options follow the Linux `mount -t tmpfs -o` options. Use it to give a read-only container a small scratch area.

### 3.6 Network: what the container can reach

`--network none` cuts the container off. With it, "only the loopback device is created" inside the container, and there is no IPv6 loopback. ([none driver](https://docs.docker.com/engine/network/drivers/none/)) The **loopback device** (shown as `lo`) is the network interface a machine uses to talk to itself. So the program can reach nothing outside its own container.

The docs prove it with one line. ([none driver](https://docs.docker.com/engine/network/drivers/none/))

```console
docker run --rm --network none alpine:latest ip link show
```

Copied from the docs, unchanged. Learning prototype. Source: [none driver](https://docs.docker.com/engine/network/drivers/none/)

Not run by the content team — you will run and verify it in the lab.

The output lists only `lo`. ([none driver](https://docs.docker.com/engine/network/drivers/none/))

The opposite direction is `--network=my-net`, which connects the container to a named network. The flag may be repeated. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) This lesson does not create named networks. Topic 13.3 is where containers start together.

### 3.7 Ports: letting the host reach in

A **port** is a numbered door on a machine that a network program listens on. (Author's plain-English description.)

- `EXPOSE` in a Dockerfile only documents the port. It does not publish it. To reach the port from the host, use `-p` with `docker run`. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- `-p` (`--publish`) with no IP address publishes the port on all interfaces (`0.0.0.0`). `-p 127.0.0.1:80:8080/tcp` restricts it to localhost, meaning only your own machine. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

The program in this lesson listens on no port, so you will not use `-p` here.

### 3.8 Environment variables and secrets

You know from 1.6 that a key belongs in the environment, not in code. Containers add two ways to get it wrong and one way to get it right.

- `-e` (`--env`) sets a variable for one container, as in `-e MYVAR1 --env MYVAR2=foo`. With no `=`, the value comes from your local environment. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) That form keeps the value out of the command you typed.
- `--env-file` loads a file of `<variable>=value` or `<variable>` lines. Lines starting with `#` are comments. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))
- `ENV` in a Dockerfile sets a variable in the image, available to all containers. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) So do not put an API key in `ENV`: it would be baked into the image. Pass it with `-e KEY` at run time, and add `.env` to `.dockerignore`. (Author's advice.)

### 3.9 Who the program runs as

The **root user** is the administrator account on a Linux system. (Author's plain-English description.) Running your program as an ordinary user limits what it may do inside the container.

- `USER` in the Dockerfile sets the user for later instructions and for the container. Switching user can break an app that needs write access to some directories. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- You create the user in the Dockerfile first. The docs example is `RUN groupadd -r postgres && useradd --no-log-init -r -g postgres postgres`. Assign an explicit user ID and group ID if they matter to you, because automatic assignment can vary across rebuilds. Avoid `sudo`. ([best practices](https://docs.docker.com/build/building/best-practices/))
- At run time, `-u` (`--user`) does the same job for one container. Its format is `<name|uid>[:<group|gid>]`. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

Two more limits from the same reference page. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

- `--cap-drop` drops Linux **capabilities**, which are named pieces of administrator power. (The one-line meaning of "capability" is the author's wording.) The page says that by default, Docker drops most potentially dangerous kernel capabilities.
- `-m` (`--memory`) sets a hard memory limit. Sections 3.16 and 3.17 explain both properly.

Sections 3.10 to 3.18 below go one level deeper. They are all added material. Read them after you have done the five runs of section 5, Part 4, if you want. The order is: how builds are cached, how secrets leak through layers, smaller images, stopping and debugging, health and restarts, limits, what "isolation" really is, and scanning.

### 3.10 Image layers and the build cache (added 2026-11, deepening)

**Layers.** "Each instruction in this Dockerfile translates to a layer in your final image." Layers form a stack, and each one adds content on top of the one before. ([build cache](https://docs.docker.com/build/cache/))

**The cache rule.** "Whenever a layer changes, that layer will need to be re-built." And "If a layer changes, all other layers that come after it are also affected." When the `COPY` layer is invalidated, every layer after it runs again, "even if they wouldn't build anything differently". ([build cache](https://docs.docker.com/build/cache/))

**Why `requirements.txt` is copied first.** The Docker pages do not state this rule. It is the lesson author's conclusion from the cache rule above and from the official python sample. ([build cache](https://docs.docker.com/build/cache/), [python image](https://hub.docker.com/_/python)) Follow it step by step:

1. `COPY requirements.txt ./` only changes when that one file changes.
2. `RUN pip install ...` comes right after it. If layer 1 is unchanged, this layer is reused. The slow install is skipped.
3. `COPY . .` comes last. You edit your code often, so this layer is rebuilt often. Nothing slow comes after it.
4. If you wrote `COPY . .` first, every code edit would invalidate the install layer, and `pip install` would run again each time.

**The ordering rule** that follows (author's conclusion, not a docs quote): put steps that change rarely first, which means base image, system packages and the dependency install. Put your source code last.

**`apt-get` in one `RUN`.** The best-practices page says: "Always combine `RUN apt-get update` with `apt-get install` in the same `RUN` statement." A lone `apt-get update` "causes caching issues and subsequent `apt-get install` instructions to fail". Its example is `RUN apt-get update && apt-get install -y --no-install-recommends package-bar package-baz package-foo`. ([best practices](https://docs.docker.com/build/building/best-practices/)) Our python example installs no system packages, so you will meet this only in other Dockerfiles.

**`.dockerignore` and the cache.** `COPY . .` only sees files that are in the build context. Ignoring `.git`, `.venv` and `.env` keeps them out of that layer. ([build context](https://docs.docker.com/build/concepts/context/))

**See the layers yourself.** `docker image history IMAGE` (alias `docker history`) prints one row per layer with the columns IMAGE, CREATED, CREATED BY, SIZE and COMMENT. Metadata-only layers such as `ENV` show `0 B`. Steps that add files show their size. `--no-trunc` means "Don't truncate output". `-H, --human` is on by default. ([image history](https://docs.docker.com/reference/cli/docker/image/history/))

### 3.11 `ARG` versus `ENV`, and how secrets leak through layers (added 2026-11, deepening)

- `ARG` is a **build argument**: a value you pass when you build. You set it with `docker build --build-arg username=what_user .`. It is passed to later `RUN` instructions as a build-time environment variable. A default is used if you pass no value. "Unlike `ENV`, an `ARG` variable is not embedded in the image and is not available in the final container." (The full sentence was re-read on 2026-12-01 from a later part of the page; the first read had cut it off.) ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))
- `ENV` persists into running containers. "Environment variables defined using the `ENV` instruction always override an `ARG` instruction of the same name." An `ARG` declared before `FROM` "is outside of a build stage, so it can't be used in any instruction after a `FROM`." ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))

Now the danger. Do not use either for a secret.

- "Build arguments and environment variables are inappropriate for passing secrets to your build" because "they persist in the final image." ([build secrets](https://docs.docker.com/build/building/secrets/))
- Build args "are visible in `docker history` and in `max` mode provenance attestations". ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))
- Layers are permanent. "even if you unset the environment variable in a future layer, it still persists in this layer." ([best practices](https://docs.docker.com/build/building/best-practices/)) Deleting the secret in a later step does not remove it from the earlier layer.

**Reconciling the quotes (the author's reading, built from the three pages above).** They look like they disagree: one says an `ARG` "is not embedded in the image", another says build arguments "persist in the final image". Both can be true because they talk about different places. An `ARG` value is not set as an environment variable in the running container ("not available in the final container"). It is still recorded in the image's metadata: it is "visible in `docker history`" and in `max` mode provenance. That record is the sense in which it "persists". So a program in the container will not find the value with `os.getenv`, but anyone who has the image can read it from `docker history`. `ENV` is worse: it is in both places.

**How to check:** run `docker history --no-trunc IMAGE` and read the CREATED BY column. A secret passed as an `ARG` or `ENV` shows up there. (The check is team advice built on the two facts above.)

### 3.12 Build-time secrets the safe way (added 2026-11, deepening)

Sometimes a build step needs a secret, for example a private package index. BuildKit (the build engine in Docker Desktop) has a feature for it. ([build secrets](https://docs.docker.com/build/building/secrets/))

1. Hand the secret to the build with `docker build --secret`. From a file: `docker build --secret id=aws,src=$HOME/.aws/credentials .`. From a host environment variable: `docker build --secret id=kube,env=KUBECONFIG .`.
2. Use it in one `RUN` with `RUN --mount=type=secret,id=aws ...`. Inside the build container it appears at `/run/secrets/<id>` by default.
3. Or expose it as an environment variable for that step: `--mount=type=secret,id=aws-key-id,env=AWS_ACCESS_KEY_ID`.
4. A secret mount "makes it temporarily available inside the build container, for the duration of the build instruction". ([build secrets](https://docs.docker.com/build/building/secrets/)) The page does not say outright that the secret is absent from the final image. "So it does not persist in the final image" is the author's reading of the page's contrast with build args and environment variables, which "persist in the final image". Lab step 18 checks it with the second `docker history | grep` and `ls /run/secrets`. (The sentence "are only added temporarily for a single `RUN` instruction" on the best-practices page is about `RUN --mount=type=bind` used instead of `COPY`, not about secret mounts.)

Build secrets only matter at build time. For a key the program needs while it runs, use `-e KEY` (section 3.8). (Team advice.)

### 3.13 Multi-stage builds and small base images (added 2026-11, deepening)

A **stage** is one `FROM` and the instructions after it. ([multi-stage](https://docs.docker.com/build/building/multi-stage/))

- Each `FROM` starts a new stage. `FROM golang:1.26 AS build` names it. Without a name, stages are numbered from 0.
- `COPY --from=build /bin/hello /bin/hello` copies one artifact out of an earlier stage. `--from` can also be an outside image: `COPY --from=nginx:latest /etc/nginx/nginx.conf /nginx.conf`.
- `docker build --target build -t hello .` builds only up to the stage named `build`. That is useful for a test or debug stage.
- The final stage can be `FROM scratch`, an empty image, holding only a built binary. That official example is for a compiled program. It does not apply directly to Python.

The best-practices page says to split into stages: one "for building and unit testing" and "another (typically slimmer) image for production". "A small image with minimal dependencies can considerably lower the attack surface." Alpine is described as "under 6 MB". ([best practices](https://docs.docker.com/build/building/best-practices/))

What is **not** verified: the pages opened say nothing about distroless images, Docker Hardened Images, or a Python-specific multi-stage recipe (for example how to move installed packages between stages). A builder stage that installs dependencies and a slim final stage that copies the result is the author's suggestion only. Section 5, Part 6 shows the stage mechanics without that step.

### 3.14 Stopping, signals, PID 1 and debugging a container (added 2026-11, deepening)

**Foreground and background.** A container runs in the foreground by default. `-d` detaches it, and `docker attach` brings it back. ([run guide](https://docs.docker.com/engine/containers/run/))

**Exit codes of `docker run`.** 125 means the error is in the Docker daemon itself. 126 means the contained command cannot be invoked. 127 means the contained command was not found. Any other value is the container command's own exit code. ([run guide](https://docs.docker.com/engine/containers/run/))

**Stopping.** `docker stop` sends the main process `SIGTERM`, "and after a grace period, `SIGKILL`". The default grace period is set by the daemon: 10 seconds for Linux containers and 30 for Windows. `-t, --timeout` sets the seconds before the forced kill (`-1` waits forever). `-s, --signal` changes the signal. ([stop](https://docs.docker.com/reference/cli/docker/container/stop/))

**`STOPSIGNAL`.** `STOPSIGNAL signal` in a Dockerfile sets the signal for `docker stop` (default `SIGTERM`). `--stop-signal` overrides it at run time. Ctrl+C still sends `SIGINT` directly. (Close paraphrase of the page.) ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/)) The run reference also lists `--stop-timeout`. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**Why exec form matters (the failure mode).** Shell form `ENTRYPOINT` "starts your `ENTRYPOINT` as a subcommand of `/bin/sh -c`, which does not pass signals". "The executable will not be the container's `PID 1`, and will not receive Unix signals." Exec form is "the preferred form". For a shell script, start the app with `exec`. ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/)) **PID 1** is the first process in the container. Its meaning here comes from the quote above. The practical result (team advice, from facts above): with a shell-form `CMD`, `docker stop` can wait the whole grace period and then `SIGKILL`. You can time it.

**`--init`.** `docker run --init` means "Run an init inside the container that forwards signals and reaps processes" (API 1.25 and later). ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**Looking inside.**

- `docker exec` "runs a new command in a running container", and only while PID 1 is running. Flags: `-i`, `-t`, `-u/--user`, `-w/--workdir`, `-e/--env`. Example: `docker exec -it mycontainer sh`. On a paused container you get "Container mycontainer is paused, unpause the container before exec." ([exec](https://docs.docker.com/reference/cli/docker/container/exec/))
- `docker logs` batch-retrieves logs. Flags: `-f/--follow`, `--tail`/`-n` (default `all`), `--since` (a timestamp or a relative value such as `42m`), `-t/--timestamps`. ([logs](https://docs.docker.com/reference/cli/docker/container/logs/))

**Listing, removing and inspecting containers (the lifecycle commands).** A container that has exited is not gone. It stays on disk until you remove it, unless you ran it with `--rm`.

- `docker ps` lists containers. `-a` (`--all`) means "Show all containers (default shows just running)", so stopped ones need `-a`. `-q` (`--quiet`) prints only the IDs. `-f` (`--filter`) takes `key=value`, for example `docker ps -a --filter status=exited`. `--format` takes a Go template, such as `docker ps --format "{{.ID}}: {{.Command}}"`. ([ps / container ls](https://docs.docker.com/reference/cli/docker/container/ls/))
- `docker rm NAME` deletes a stopped container. `docker rm -f NAME` (`--force`) "Force the removal of a running container (uses SIGKILL)", so it skips the polite `SIGTERM` that `docker stop` sends. `-v` (`--volumes`) also removes anonymous volumes. To remove every exited container: `docker rm $(docker ps --filter status=exited -q)`. ([rm](https://docs.docker.com/reference/cli/docker/container/rm/))
- `docker inspect NAME` prints a JSON array of low-level details. `-f` (`--format`) applies a Go template to pick one field, as in the page's `docker inspect --format='{{.Config.Image}}' NAME`. `{{json .Config}}` prints a whole section as JSON. ([inspect](https://docs.docker.com/reference/cli/docker/inspect/))
- Two fields you will want. Health: the Engine API says a container's health `Status` is one of `none`, `starting`, `healthy` or `unhealthy` ("none" means no healthcheck). Memory limit: `Memory` is "Memory limit in bytes". ([Health schema](https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Health/), [Resources schema](https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Resources/)) Putting that together with the template syntax gives `docker inspect --format '{{.State.Health.Status}}' NAME` and `docker inspect --format '{{.HostConfig.Memory}}' NAME`. This assembly is the author's: no opened page shows those exact commands, so run them and record the output. If a template prints an error or `<no value>`, run plain `docker inspect NAME` and find the field by eye. Run `docker inspect` while the container exists; with `--rm` it is gone after it exits.

A small example, with a container that stays alive for a minute:

```console
docker run -d --name nap probe python -c "import time; time.sleep(60)"
docker ps                      # nap is listed (it is running)
docker stop nap                # SIGTERM, then SIGKILL after the grace period
docker ps                      # nap is not listed
docker ps -a --filter status=exited   # nap is listed again: stopped, not removed
docker rm nap                  # now it is gone
```

Not run by the content team — you will run and verify it in the lab. Assembled by the author from the documented flags.

How long does `stop` take here? Time it (for example `time docker stop nap`) and record what you see. The pid_namespaces(7) man page says that for the "init" process of a PID namespace, a signal sent from an ancestor namespace is delivered "only if the "init" process has established a handler for that signal", with `SIGKILL` and `SIGSTOP` as exceptions that are "forcibly delivered". ([pid_namespaces(7)](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html)) That page does not mention Docker, and it does not say what the default action is for a signal with no handler. Linking it to `docker stop` (a Python program with no `SIGTERM` handler as PID 1 may not react to `SIGTERM`, so `docker stop` waits for the grace period and then sends `SIGKILL`) is the author's inference. Your timing in the lab is the evidence, not this sentence.

`docker stats` was not opened; this lesson does not use it.

### 3.15 `HEALTHCHECK` and restart policies (added 2026-11, deepening)

**HEALTHCHECK.** `HEALTHCHECK [OPTIONS] CMD command` runs a command inside the container to test it. `HEALTHCHECK NONE` disables one inherited from the base image. (The option defaults below are from a summary of the page, not verbatim text. The exit-status wording is verbatim.) ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))

| Option | Default |
|---|---|
| `--interval` | 30s |
| `--timeout` | 30s |
| `--start-period` | 0s |
| `--start-interval` | 5s (needs Docker Engine 25.0 or later) |
| `--retries` | 3 |

The command's exit status means: 0 healthy, 1 unhealthy, 2 reserved (do not use). ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/)) The status starts as `starting`, becomes `healthy` whenever a check passes, and becomes `unhealthy` after a number of consecutive failures. (Same page.) You can read it with `docker inspect` (section 3.14). The run-time equivalents are `--health-cmd`, `--health-interval`, `--health-retries`, `--health-start-period`, `--health-start-interval` and `--health-timeout` (these flag names are from the run reference). ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

The docs sample:

```dockerfile
HEALTHCHECK --interval=5m --timeout=3s \
  CMD curl -f http://localhost/ || exit 1
```

Copied from the docs, reproduced from a tool summary. Learning prototype. Source: [Dockerfile reference](https://docs.docker.com/reference/dockerfile/)

Not run by the content team — you will run and verify it in the lab.

Team caution, not verified against the image contents: the `python:*-slim` image may not contain `curl`. For a Python service, use `python -c` with `urllib` instead. The probe program in this lesson listens on no port, so it needs no health check.

**Restart policies.** `--restart` has these values (default `no`). ([start containers automatically](https://docs.docker.com/engine/containers/start-containers-automatically/))

| Policy | Behaviour |
|---|---|
| `no` | Never restarts. |
| `on-failure[:max-retries]` | Restarts on a non-zero exit. An optional cap. |
| `always` | Restarts whenever it stops. After a manual stop, only when the daemon restarts or you restart it. |
| `unless-stopped` | Like `always`, but a stopped container (manually or otherwise) is not restarted even after a daemon restart. |

A policy takes effect only after the container has run at least 10 seconds. It applies to containers, not Swarm services. Example: `docker run -d --name redis --restart unless-stopped redis`. Remember that `--rm` with `--restart` is an error (section 3.4).

### 3.16 Resource limits (added 2026-11, deepening)

"By default, a container has no resource constraints." ([resource constraints](https://docs.docker.com/engine/containers/resource_constraints/)) A looping or leaking program can take what the machine has. These flags put a ceiling on it.

- **Memory.** `-m/--memory` is the maximum. The minimum value is `6m`. `--memory-swap` only has meaning together with `--memory`. If it equals `--memory`, swap is disabled. `-1` means unlimited swap. `--memory-reservation` is a soft limit and must be lower than `--memory`.
- **Out of memory.** By default the kernel kills processes in a container that runs out of memory. "Only disable the OOM killer on containers where you have also set the `-m/--memory` option" (`--oom-kill-disable`).
- **CPU.** `--cpus=1.5` caps the container at one and a half CPUs. It equals `--cpu-period=100000 --cpu-quota=150000`. `--cpu-shares` defaults to 1024. It is soft, and only enforced when the CPU is contended.

All of the above: [resource constraints](https://docs.docker.com/engine/containers/resource_constraints/).

- **Other flags** in the run reference table: `--pids-limit` ("Tune container pids limit (set -1 for unlimited)"), `--ulimit` (format `<type>=<soft limit>[:<hard limit>]`) and `--stop-timeout`. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) A pids limit bounds how many processes a container may start.

### 3.17 What "isolation" really is: namespaces, cgroups, capabilities, rootless (added 2026-11, deepening)

**What a container is.** A container is "an ordinary process on your computer ... that runs in isolation". Unlike a virtual machine, which has its own operating system, "every container on a machine shares that machine's kernel". ([what is a container](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)) The **kernel** is the core of the operating system. (Author's wording.)

**Namespaces and control groups.** The security page says that with namespaces, "Processes running within a container cannot see, and even less affect, processes running in another container". Control groups "help ensure that each container gets its fair share of memory, CPU, disk I/O". ([security](https://docs.docker.com/engine/security/)) So: namespaces limit what a container can **see**. Control groups (cgroups) limit what it can **use**. The flags in 3.16 are the cgroup side.

**Docker Desktop.** Desktop runs containers in a Linux virtual machine: it "supports multiple Virtual Machine Managers (VMMs) to power the Linux VM that runs containers". On a Mac the choices are Docker VMM (container-optimised, Apple silicon only) or Apple's Virtualization framework. HyperKit is deprecated. ([VMM](https://docs.docker.com/desktop/features/vmm/)) Our reading of this (inference, not a page statement): on your Mac, the shared kernel is the VM's kernel, not macOS. No page opened covers Desktop file-sharing performance.

**Capabilities.** The security page says "By default Docker drops all capabilities except" an allowed set. The security page's own list was not re-read. The Running containers guide lists, in its table of capabilities "allowed by default and can be dropped", these 14 names: `AUDIT_WRITE`, `CHOWN`, `DAC_OVERRIDE`, `FOWNER`, `FSETID`, `KILL`, `MKNOD`, `NET_BIND_SERVICE`, `NET_RAW`, `SETFCAP`, `SETGID`, `SETPCAP`, `SETUID`, `SYS_CHROOT`. ([run guide](https://docs.docker.com/engine/containers/run/)) So `--cap-drop ALL` removes exactly that kept set, and nothing is left. Names that are not in the list, such as `NET_ADMIN` and `SYS_ADMIN`, are already dropped by default, and `--cap-add` is how you bring one back. No opened page gives a one-line meaning for each name, so the lesson does not guess them. Look a name up in the Linux capabilities manual before you rely on it. The best practice is to "remove all capabilities except those explicitly required". `--cap-drop` and `--cap-add` accept names with or without the `CAP_` prefix, and both support `ALL`. `--privileged` "gives all capabilities to the container". To change network settings, use `--cap-add=NET_ADMIN` instead of `--privileged`. ([run guide](https://docs.docker.com/engine/containers/run/)) The security page names neither `--privileged` nor `--cap-add=NET_ADMIN`, and its default-capabilities list is only a link to source code, not a list on the page. (Section 3.9 quotes the run reference as saying Docker drops "most" dangerous capabilities. The two pages word the same default differently. Only the run guide's list was read.)

**`no-new-privileges`.** `--security-opt="no-new-privileges=true"` means "Disable container processes from gaining new privileges". ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) What is a "new privilege"? On Linux a file can carry a **setuid** bit (or a **file capability**): when any user runs that file, the process starts with the file owner's power, often root. The `su` and `sudo` programs work this way. That is a way to gain privilege you did not have before you started the program. (This setuid description is the author's wording; the kernel page below only says that the setuid and setgid bits stop working.)

What the flag does, from the Linux kernel documentation: it sets the kernel's `no_new_privs` flag on the process. After that, "`execve()` promises not to grant the privilege to do anything that could not have been done without the execve call." "the setuid and setgid bits will no longer change the uid or gid" and "file capabilities will not add to the permitted set". "Once the bit is set, it is inherited across fork, clone, and execve and cannot be unset." So children of the program cannot get it back either. ([kernel docs](https://docs.kernel.org/userspace-api/no_new_privs.html))

What it blocks, as the Docker run reference puts it: with `docker run --security-opt no-new-privileges -it ubuntu bash`, "commands that raise privileges such as `su` or `sudo` no longer work". What it does not do: the kernel page says it does not block changes that need no `execve()`; a task that is already privileged can still call `setuid(2)`. So it does not help a program that already runs as root: pair it with a non-root `USER` and `--cap-drop ALL`. (The pairing is the author's advice.)

What could break: any program that depends on a setuid helper inside the container. Our `probe` does not, so adding the flag should change none of its four lines. (Author's expectation, not observed.)

How you can observe it (an experiment, not run by the content team): run `docker run --rm -u app probe su -c id` with and without `--security-opt no-new-privileges=true`, and record the messages. As the non-root `app` user, `su` asks for a password in both cases, so this only shows the flag is accepted; do not expect a dramatic difference. A real demonstration needs a setuid program that gives a non-root user root power without a password, and no opened page provides one. Do not invent one for production reasoning; just state plainly what you saw. Whether Linux shows the flag in `/proc/self/status` was not confirmed by any opened page, so look for a `NoNewPrivs` line and record whether it exists.

**The daemon itself.** The Docker daemon "requires `root` privileges unless you opt-in to" rootless mode. "Only trusted users should be allowed to control your Docker daemon" because it can share host directories with containers. ([security](https://docs.docker.com/engine/security/)) That is the deeper reason for the "never mount the Docker socket" rule in section 6.

**Rootless mode.** It runs the daemon and the containers as a non-root user, inside a user namespace. It needs `newuidmap` and `newgidmap` (package `uidmap`) and at least 65,536 subordinate IDs in `/etc/subuid` and `/etc/subgid`. Install by running `dockerd-rootless-setuptool.sh install` as a non-root user (package `docker-ce-rootless-extras` if it is missing). The client may need `export DOCKER_HOST=unix:///run/user/1000/docker.sock` (user ID 1000 is the example). The page's "known limitations" section was not captured. ([rootless](https://docs.docker.com/engine/security/rootless/))

**User-namespace remapping (`userns-remap`).** It maps container root to an unprivileged host ID range. Enable it with `"userns-remap": "default"` in `/etc/docker/daemon.json` and restart. That creates the user `dockremap`. An `/etc/subuid` line like `testuser:231072:65536` means user:start:count. Limits: you cannot combine it with `--pid=host` or `--network=host`. `--privileged` needs `--userns=host`. Enabling it hides existing images and containers. You can opt out per container with `--userns=host`. Unlike rootless mode, "the daemon itself is running with root privileges". ([userns-remap](https://docs.docker.com/engine/security/userns-remap/), [rootless](https://docs.docker.com/engine/security/rootless/))

Both are Linux-daemon features that edit files under `/etc`. On macOS Desktop the daemon is inside the VM, so you can read about them but not try them on the Mac host. (Inference from the VM fact above.)

**What this means for trust.** Containers share the host kernel, so a kernel bug can cross the boundary. For untrusted model-written code, VM-level isolation is stronger. Topic 10.5 covers it. (Author's judgement.)

### 3.18 Image scanning and SBOMs (added 2026-11, deepening)

An **SBOM** (software bill of materials) is a list of what is inside an image. (Author's wording.)

- **Docker Scout** extracts the image's SBOM and compares it to advisory data. `docker scout quickview` gives an overview of vulnerabilities in an image and its base image. `docker scout cves` gives the complete list, with filters. Image analysis is "available by default for Docker Hub repositories"; someone with the Editor or Owner role in the Docker organization must activate it on a repository. How many Scout-enabled repositories you get depends on your subscription tier. (The pages give no prices.) ([Scout analysis](https://docs.docker.com/scout/explore/analysis/))
- **SBOM at build time:** `docker buildx build --attest type=sbom`, or the shorthand `--sbom=true`. The default generator is the BuildKit Syft scanner. To read it: `docker buildx imagetools inspect <namespace>/<image>:<version> --format "{{ json .SBOM.SPDX }}"`. This needs the `image` exporter. The `local` exporter writes `sbom.spdx.json`. `--sbom=true` and `--provenance=true` attach attestations that Scout reuses. ([SBOM attestations](https://docs.docker.com/build/metadata/attestations/sbom/), [Scout analysis](https://docs.docker.com/scout/explore/analysis/))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    subgraph BUILD["Build time: docker build -t probe ."]
        A["Project folder (the build context)"] -->|".dockerignore removes matching files"| B["Context sent to the builder"]
        B --> C["Dockerfile: FROM, WORKDIR, COPY, RUN, USER, CMD"]
        C --> D["Image: probe"]
    end
    subgraph RUN["Run time: docker run [flags] probe"]
        D --> E["Container: CMD starts as USER app"]
        F["Host folder ./data"] -->|"--mount ...,readonly"| E
        G["Host environment"] -->|"-e DEMO_KEY"| E
        E -.->|"--network none: loopback only"| H["Outside network"]
        E -->|"--rm: container removed on exit"| I["Image stays"]
    end
```

### What the container can reach, by flag

```text
Thing                         Default                       Tightened with
----------------------------  ----------------------------  ---------------------------------
Host folders                  none are visible              (give exactly one, with --mount)
A mounted host folder         writable                      readonly  (or :ro with -v)
The container's own files     unknown until Lab Run 1;     --read-only, plus --tmpfs for scratch
                              you will record it
Outside network               unknown until Lab Run 1;     --network none
                              you will record it
Host environment variables    unknown until Lab Run 1;     pass only named ones with -e
                              you will record it
User inside the container     unknown until Lab Run 1;     USER in the Dockerfile, or --user
                              you will record it
```

Sources for the rows: [bind mounts](https://docs.docker.com/engine/storage/bind-mounts/), [run reference](https://docs.docker.com/reference/cli/docker/container/run/), [none driver](https://docs.docker.com/engine/network/drivers/none/), [writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/). The Docker pages listed in resources.md do not state those four defaults. You will observe each one yourself in the first run of section 5 and write it in the table.

### Step by step

**Build time**

1. **You run `docker build -t probe .`** The `.` names the build context: the files the build can access. ([build context](https://docs.docker.com/build/concepts/context/))
2. **`.dockerignore` is applied.** Matching files are removed before the context is sent to the builder. ([build context](https://docs.docker.com/build/concepts/context/))
3. **`FROM` sets the base image.** ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
4. **`WORKDIR` sets the working directory**, creating it if needed. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
5. **`COPY` brings files in from the context.** It cannot reach anything outside the context. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
6. **`RUN` executes a command and saves the result in the image.** Installing dependencies happens here. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
7. **`USER` switches to a non-root user** for everything after it, including the container. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
8. **`CMD` records the default start command.** It does not run now. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

**Run time**

9. **You run `docker run [flags] probe`.** Docker starts a container from the image.
10. **The flags shape the container.** Mounts attach host folders. `--network none` leaves only loopback. `-e` passes variables. `--read-only` and `--tmpfs` set what can be written. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/), [none driver](https://docs.docker.com/engine/network/drivers/none/))
11. **The command starts.** It is `CMD`, unless you typed arguments after the image name, which replace it. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
12. **The program runs inside those limits.** An action outside them fails.
13. **The program exits.** With `--rm`, the container is removed. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) The image is still there for the next run.

Notice the split. The Dockerfile decides what is **in** the image. The `docker run` flags decide what the container can **reach**. Files and network limits are almost all run-time decisions.

### Inside the build: layers and cache (added 2026-11, deepening)

```text
Dockerfile line                        Layer made            Rebuilt when you edit probe.py?
-------------------------------------  --------------------  -------------------------------
FROM python:3.13-slim                  base layers           no
WORKDIR /usr/src/app                   metadata              no
COPY requirements.txt ./               file layer            no (file unchanged)
RUN pip install -r requirements.txt    install layer         no (reused from cache)
COPY . .                               file layer            YES (context changed)
RUN groupadd ... && useradd ...        user layer            YES (follows a changed layer)
USER app / CMD [...]                   metadata              YES (follows a changed layer)
```

The "rebuilt" column is reasoned from the cache rule in section 3.10: a changed layer invalidates every layer after it. It was not observed. You will observe it in the lab by running the build twice. ([build cache](https://docs.docker.com/build/cache/)) The cheap trick that follows from this table: the user-creation line sits after `COPY . .`, so it reruns on every code edit. Moving it above `COPY . .` would keep it cached. (Author's conclusion from the rule.)

### Inside the run: what "isolated" means (added 2026-11, deepening)

```text
Your Mac (macOS)
  +-- Docker Desktop's Linux VM  (one Linux kernel, shared by all containers)
        +-- container A: own namespaces (what it can see), own cgroup limits (-m, --cpus, --pids-limit)
        +-- container B: same kernel, different namespaces
        +-- Docker daemon (root, unless rootless mode)
```

Steps that decide what a container may do, in the order you meet them: the namespaces hide other processes ([security](https://docs.docker.com/engine/security/)); the cgroup flags cap memory, CPU and process count ([resource constraints](https://docs.docker.com/engine/containers/resource_constraints/)); capabilities are dropped by default and you can drop more with `--cap-drop ALL`; `no-new-privileges` stops a process gaining more; and the kernel underneath is shared. The shared kernel is why this is a convenience layer and not a perfect boundary (section 3.17).

---

## 5. Small working example

The example is a small program called `probe.py`. It tries four things and reports each as OK or FAILED: read a file, write to the data folder, write to a scratch folder, and reach the network. You then run it five times, each time tighter, and watch the lines change.

### The project folder

```text
probe/
  Dockerfile
  .dockerignore
  requirements.txt     (as in topic 1.1; probe.py itself needs no package)
  probe.py
  data/
    in.txt             (one line of any text)
```

### Part 1 — `probe.py` (learning prototype)

```python
import os
import urllib.request


def attempt(label, action):
    try:
        print(f"{label}: OK ({action()})")
    except Exception as exc:
        print(f"{label}: FAILED ({type(exc).__name__})")


def read_input():
    with open("/data/in.txt") as f:
        return f.read().strip()


def write_file(path):
    with open(path, "w") as f:
        f.write("hello")
    return path


def write_data():
    return write_file("/data/out.txt")


def write_scratch():
    return write_file("/tmp/scratch.txt")


def fetch():
    urllib.request.urlopen("https://example.com", timeout=5)
    return "reached"


print("DEMO_KEY set:", bool(os.getenv("DEMO_KEY")))
attempt("read /data/in.txt", read_input)
attempt("write /data/out.txt", write_data)
attempt("write /tmp/scratch.txt", write_scratch)
attempt("network", fetch)
```

Not run by the content team — you will run and verify it in the lab.

Written by the lesson author from the exercise idea in resources.md (a script that reads `/data/in.txt`, tries to write `/data/out.txt` and tries `urllib.request.urlopen`). It is not taken from a docs page.

**What each important part does**

- `attempt` runs one action and prints one line. It catches any exception and prints only the exception's type name. The script never crashes, so you always see all four results.
- `read_input` reads from `/data`. That path exists inside the container only if you mount something there.
- `write_file` is used twice, through two small named functions: `write_data` writes to the mounted folder, and `write_scratch` writes to `/tmp`, which belongs to the container's own files. `attempt` receives each function by name and calls it itself.
- `fetch` tries to reach a public web address. It is the network test.
- The `DEMO_KEY` line prints whether the variable is set, never its value. That is the rule from topic 1.6.

### Part 2 — `Dockerfile` (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Adapted from the example Dockerfile on the official python image page. What we changed: `FROM python:3` became `FROM python:3.13-slim`; the script name in `CMD` became `./probe.py`; we added the two lines that create and switch to a non-root user, adapted from the best-practices page with the name `app` in place of `postgres`. Sources: [python image](https://hub.docker.com/_/python), [best practices](https://docs.docker.com/build/building/best-practices/)

**What each important part does**

- `FROM python:3.13-slim` sets the base image. `3.13-slim` is one of the slim tags listed on the python image page. A **tag** is the part after the colon that picks one version of an image. ([python image](https://hub.docker.com/_/python)) (The one-line meaning of "tag" is the author's wording.)
- `WORKDIR /usr/src/app` makes that directory, and every later relative path starts from it. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- `COPY requirements.txt ./` then `RUN pip install --no-cache-dir -r requirements.txt` installs the dependencies at build time, so they are saved in the image. This is the same `pip install -r` you used in 1.1. The official example copies `requirements.txt` first and the rest of the code afterwards. ([python image](https://hub.docker.com/_/python)) The reason for the order is the layer cache (section 3.10). It is the author's conclusion from the cache rule, not a docs statement. The Docker pages do not give a reason for `--no-cache-dir`. Keep the flag as the official example has it.
- `COPY . .` copies the rest of the build context into the working directory. Anything `.dockerignore` names is not there to copy. ([build context](https://docs.docker.com/build/concepts/context/))
- `RUN groupadd -r app && useradd --no-log-init -r -g app app` creates a group and a user, both named `app`. ([best practices](https://docs.docker.com/build/building/best-practices/))
- `USER app` makes the container run as that user, not as root. It comes after `pip install` on purpose: `USER` applies to later instructions, and switching user can break steps that need write access. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))
- `CMD [ "python", "./probe.py" ]` is the default command, in exec form. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

### Part 3 — `.dockerignore` (learning prototype)

```text
# never send these to the builder
.env
.venv
data
```

Not run by the content team — you will run and verify it in the lab.

Written by the lesson author using the syntax rules on the build-context page. Source: [build context](https://docs.docker.com/build/concepts/context/)

**What each important part does**

- The `#` line is a comment.
- `.env` keeps your secrets file out of the image. Without this line, `COPY . .` would copy it in. (Author's advice.)
- `.venv` keeps your local virtual environment out. The image installs its own packages with `pip`.
- `data` keeps the data folder out of the image. The container will get it at run time through a mount. That way the run command, not the image, decides which data the program sees.

### Part 4 — build once, then run five times (learning prototype)

```console
docker build -t probe .

# Run 1: defaults
docker run --rm probe

# Run 2: one folder, writable
docker run --rm --mount type=bind,source="$(pwd)"/data,target=/data probe

# Run 3: the same folder, read-only
docker run --rm --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe

# Run 4: read-only folder, no network
docker run --rm --network none \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe

# Run 5: also a read-only root filesystem, one scratch area, one variable
export DEMO_KEY="fake-1234"
docker run --rm --network none --read-only --tmpfs /tmp -e DEMO_KEY \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

Not run by the content team — you will run and verify it in the lab.

Assembled by the lesson author from the documented flags. The mount is the docs' read-only bind mount with our folder and target. Sources: [writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/), [bind mounts](https://docs.docker.com/engine/storage/bind-mounts/), [none driver](https://docs.docker.com/engine/network/drivers/none/), [run reference](https://docs.docker.com/reference/cli/docker/container/run/)

**What each run is for, and what to look for**

| Run | What changed | What the docs lead you to expect |
|---|---|---|
| 1 | Nothing. No mount. | The read of `/data/in.txt` fails, because no host folder was given to the container. The other three lines show you the defaults. Write them down. |
| 2 | `./data` mounted at `/data`. | The read works. The write to `/data/out.txt` is allowed by the mount, because bind mounts are writable by default. If it works, `out.txt` appears in your real `data` folder on the host. |
| 3 | `readonly` added to the mount. | The read still works. The write to `/data/out.txt` fails. |
| 4 | `--network none` added. | The network line fails, because only the loopback device exists. |
| 5 | `--read-only`, `--tmpfs /tmp`, `-e DEMO_KEY` added. | The container's own files are read-only, but `/tmp` is an in-memory scratch area, so that write is the one place a write can succeed. `DEMO_KEY set:` becomes `True`. |

Sources for the table: [bind mounts](https://docs.docker.com/engine/storage/bind-mounts/), [none driver](https://docs.docker.com/engine/network/drivers/none/), [run reference](https://docs.docker.com/reference/cli/docker/container/run/). The expectations are reasoned from those pages. They were not observed. Where a result differs on your machine, record what you saw and why you think it happened.

Two more things to try once the five runs make sense:

- Run 5 again with `--tmpfs /tmp` removed. The scratch write should now fail too. That shows what `--read-only` does on its own.
- `-e DEMO_KEY` has no `=`, so the value comes from your shell. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) The value `fake-1234` never appears in the `docker run` command.

**What this prototype does not do**

- It does not pin the base image to a digest (section 6).
- It does not set an explicit user ID, a memory limit or `--cap-drop`.
- It does not publish a port, because the program does not listen on one.
- It runs in the foreground with `--rm`. Parts 5 to 7 below add stopping, logs and a hardened run.
- It sets no `HEALTHCHECK`, no `--restart` policy and no `--pids-limit` (sections 3.15 and 3.16).

### Part 5 — watch the cache work (added 2026-11, deepening) (learning prototype)

```console
docker build -t probe .          # first build: every step runs
docker build -t probe .          # no change: steps should print as cached
# now edit one line in probe.py, then:
docker build -t probe .          # steps from COPY . . onward run again
docker image history probe       # one row per layer, with sizes
docker build --no-cache -t probe .   # (optional) ignore the cache entirely
```

Not run by the content team — you will run and verify it in the lab.

The first four lines follow the team exercise in resources.md (build, edit one source file, build again, compare which steps print as cached). The `--no-cache` line is not in the opened pages; skip it if `docker build --help` does not list it. What to record: which steps were cached in the second and third build, and whether the `pip install` step was reused after your edit. If it was not, check that `COPY requirements.txt ./` comes before `COPY . .`.

### Part 6 — a multi-stage Dockerfile (added 2026-11, deepening) (learning prototype)

```dockerfile
FROM python:3.13-slim AS build
WORKDIR /usr/src/app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN python -m py_compile probe.py

FROM python:3.13-slim
WORKDIR /usr/src/app
COPY --from=build /usr/src/app /usr/src/app
RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app
CMD [ "python", "./probe.py" ]
```

Not run by the content team — you will run and verify it in the lab.

Written by the lesson author. The mechanics (`AS build`, `COPY --from=build`, `--target`) come from [multi-stage](https://docs.docker.com/build/building/multi-stage/). The Docker page's own sample is a Go program ending in `FROM scratch`. It does not apply to Python.

- The first stage is named `build`. If `probe.py` has a syntax error, `py_compile` fails and the whole build stops.
- The second `FROM` starts the final stage. `COPY --from=build` brings in the app folder only.
- **Limit of this example:** `probe.py` uses no installed package, so we only copy the app folder. How to carry installed packages across stages is not in any opened page, so it is not shown. Do not assume it works for an app with dependencies.
- Try `docker build --target build -t probe-build .`. It stops after the first stage. ([multi-stage](https://docs.docker.com/build/building/multi-stage/))

### Part 7 — stop, logs, hardened run (added 2026-11, deepening) (learning prototype)

```console
# stop and logs (background run, then look inside)
docker run -d --name probe1 --init probe
docker logs probe1
docker exec -it probe1 sh       # only works while the container is running
docker stop -t 5 probe1         # SIGTERM, then SIGKILL after 5 s
docker rm probe1

# the combined hardening run from the team design
docker run --rm --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges=true --pids-limit 100 \
  -m 256m --cpus 1 --network none -u 10001 \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

Not run by the content team — you will run and verify it in the lab.

Every flag is in the run reference or the pages in section 3. The combination is the team's design and has not been run. `docker rm probe1` deletes the stopped container (`docker rm -f` would also remove a running one with `SIGKILL`; section 3.14). Notes:

- `probe` exits at once, so `docker exec` will fail with the program already finished. That is the "only while PID 1 is running" rule. To practise `exec` and `stop`, run any long-lived container, for example one whose command sleeps.
- `-u 10001` runs as a user ID with no matching name in the image. What that does to reading the bind mount on macOS was not checked. Expect to record a result. If the read fails, say why you think so.
- Expected, by reasoning: with `--network none` the network line fails. With `--read-only --tmpfs /tmp` the `/tmp` write may work and the `/data` write fails. Record what you actually see.
- A timed failure demo (team advice): build one image with `CMD python ./slow.py` (shell form) and one with `CMD ["python", "./slow.py"]` (exec form), where `slow.py` sleeps for five minutes. Time `docker stop` on each. The docs-based expectation is that the shell form may not pass the signal and so waits out the grace period. Whether it does for this image was not observed.

---

## 6. Real-world use

A production setup keeps the same two halves: a Dockerfile that builds the image, and run settings that limit the container. The differences are in how strict each half is.

**The image**

- **Pin the base image to a digest.** A **digest** is the `sha256:...` value that identifies one exact image. You write it as `FROM alpine:3.21@sha256:...`. This protects supply-chain integrity: you build on exactly the image you checked. The cost is that digests must then be updated by hand. Dependabot with `package-ecosystem: "docker"` can automate that. ([best practices](https://docs.docker.com/build/building/best-practices/)) (The one-line meaning of "digest" is the author's wording.)
- **Run as a non-root user**, created in the Dockerfile, with an explicit user ID and group ID if they matter. ([best practices](https://docs.docker.com/build/building/best-practices/))
- **Keep secrets out.** No keys in `ENV`. `.env` listed in `.dockerignore`. (Author's advice.)

**The container that runs agent tool code**

These points are the author's advice. They are not statements from the docs.

- Mount only one data folder, read-only. Never mount the home directory or a `.env` file into an agent container.
- Never mount the Docker socket into an agent container. The Docker socket is the file through which programs tell Docker what to do. A program that can write to it can tell Docker to start containers. (The Docker pages listed in resources.md do not explain the socket; this is the author's short description. Topic 10.5 is the place to go deeper.)
- A container with `--network none` cannot call the model API. So use `--network none` for the code that runs tools, not for the loop that calls the model. Or allow network only where it is needed.
- Pass keys at run time with `-e KEY`, so they come from the environment and are not typed into the command. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**Services that listen on a port**

- Publish on localhost only when nothing else needs to reach it: `-p 127.0.0.1:80:8080/tcp`. Without an IP address the port is published on all interfaces. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))
- `EXPOSE` alone publishes nothing. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

**Resource and privilege limits**

- `-m` sets a hard memory limit. `--cap-drop` drops capabilities. The page says Docker already drops most potentially dangerous ones by default. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) The exact default set is listed in 3.17.

**Checking your work**

- `docker inspect` on a container shows each mount's `"Mode"` and `"RW"` values. A read-only mount shows `"Mode": "ro"` and `"RW": false`. ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/)) Checking is better than trusting the command you think you typed.

**Production checklist (added 2026-11, deepening)**

Each line points to the section where the mechanism is explained. Sources are in those sections.

- **Build:** order Dockerfile steps so rarely changing ones come first (3.10). Use multi-stage so the production image is slim (3.13). Pass build secrets with `--secret`, never `ARG` or `ENV` (3.11, 3.12). Check with `docker history --no-trunc`.
- **Supply chain:** pin the base image by digest (above). Attach an SBOM with `--sbom=true` and scan with `docker scout quickview` or `docker scout cves` (3.18).
- **Run:** use exec-form `CMD` so `docker stop` works (3.14). Consider `--init`. Set `--restart on-failure:N` or `unless-stopped` for services, and a `HEALTHCHECK` that works with what the image contains (3.15).
- **Limits:** set `-m`, `--cpus` and `--pids-limit` on every container that runs tool code, because the default is no limit (3.16).
- **Privilege:** `--cap-drop ALL` and add back only what you need. Add `--security-opt no-new-privileges=true`. Run as a non-root user. On a Linux host consider rootless mode or userns-remap for the daemon (3.17). Use `--cap-add` for one need, never `--privileged` (3.17).
- **Debug:** `docker logs -f --tail 100`, `docker exec -it NAME sh` and the `docker run` exit codes 125, 126 and 127 (3.14).
- **Strong isolation:** for untrusted model-written code, containers share the host kernel, so use VM-level isolation. See 10.5. (Author's judgement.)

**Where this goes next:** 10.5 uses these limits to sandbox an agent and repeat the 10.1 attack. 13.3 packages an agent and its MCP server as containers that start together.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Not a perfect security boundary.** Docker is a convenience isolation layer. (Author's advice.) Do not treat "it runs in a container" as proof that hostile code is contained. Topic 10.5 covers this.
- **The safe settings are not the defaults.** A bind mount is writable unless you say otherwise. ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/)) A published port is open on all interfaces unless you give an IP address. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) You must ask for each restriction.
- **Tight limits break things.** A non-root user can break an app that needs to write to some directories. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) `--network none` stops a program from calling any API, including the model. (Author's advice.)
- **Pinning costs upkeep.** A digest gives integrity, but it must be updated by hand or by a tool. ([best practices](https://docs.docker.com/build/building/best-practices/))
- **Environment variables in containers.** Topic 1.6 quoted OWASP: in containers they are "not recommended unless the other methods are not possible". This lesson still uses `-e`, because it is the method the Docker run page documents and it is fine for learning. Stronger methods come in module 13.
- **Licence.** Docker Desktop needs a paid subscription in larger enterprises. ([mac install](https://docs.docker.com/desktop/setup/install/mac-install/))

**Alternatives and choices**

| Choice | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| `--mount` | Explicit `key=value` syntax. Recommended by the docs. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) | Longer to type. | Established |
| `-v` | Short. Not being deprecated. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) | It creates the host path if it does not exist, so a typing mistake makes a new empty folder instead of an error. | Established |
| `USER` in the Dockerfile | Every container from the image runs as that user. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) | Fixed at build time. | Established |
| `--user` at run time | Chosen per container. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/)) | Easy to forget on one run. | Established |
| `CMD` | A default command that `docker run` arguments replace. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) | Anyone running the image can run a different command. | Established |
| `ENTRYPOINT` | An executable that always runs; arguments after the image name are passed to it. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) | Less flexible; needs `--entrypoint` to change. | Established |
| A virtual environment only (topic 1.1) | Isolates Python packages per project, with nothing extra to install. | It does not limit files or network at all. | Established |

**Podman and other runtimes (added 2026-11, deepening).** The Docker pages compare no other tools. The one other tool with an opened source is Podman. Its maintainer README says: "No manager daemon, for improved security and lower resource utilization at idle"; "A tool for managing OCI containers and pods"; it "can be easily run as a normal user, without requiring a setuid binary"; and it has "Support for a Docker-compatible CLI interface". ([Podman](https://github.com/containers/podman)) So Podman is a daemonless, rootless-friendly alternative with a compatible command line. This lesson does not claim command-for-command parity: that was not verified. No Podman-versus-Docker comparison page was opened. Nothing is said here about other runtimes, distroless images or Docker Hardened Images, because no opened page covers them.

**More choices (added 2026-11, deepening)**

| Choice | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Multi-stage build | Slim final image, a test stage, `--target`. ([multi-stage](https://docs.docker.com/build/building/multi-stage/)) | More lines. Moving installed Python packages between stages is not sourced. | Established |
| `--secret` build mount | A secret "temporarily available inside the build container, for the duration of the build instruction". ([build secrets](https://docs.docker.com/build/building/secrets/)) Not being in the final image is what you prove in lab step 18, not a docs quote. | Build time only. | Established |
| `--cap-drop ALL` | Fewest capabilities. ([run guide](https://docs.docker.com/engine/containers/run/) for `ALL`; the [security](https://docs.docker.com/engine/security/) page advises removing all but the required ones) | You must add back what the program needs. | Established |
| Rootless mode | Daemon and containers as non-root, in a user namespace. ([rootless](https://docs.docker.com/engine/security/rootless/)) | Linux daemon only. Its limitations section was not read. | Established |
| `userns-remap` | Container root maps to an unprivileged host range. ([userns-remap](https://docs.docker.com/engine/security/userns-remap/)) | Daemon stays root. Hides existing images. No `--network=host`. | Established |
| Podman | Daemonless, rootless-friendly, Docker-compatible CLI per its README. ([Podman](https://github.com/containers/podman)) | Parity not verified. | Not assessed |

(The Established labels are the author's judgement from the pages being current docs. The Podman row is marked "Not assessed" because only its README was read.)

**More limits (added 2026-11, deepening)**

- Containers share the host kernel (section 3.17). A kernel bug can cross the boundary. VM-level isolation is stronger.
- The "Start containers automatically" page says a restart policy "only takes effect after a container starts successfully", meaning the container is up for at least 10 seconds and Docker has started monitoring it. Its stated intent: "This prevents a container which doesn't start at all from going into a restart loop." The page gives no restart count, back-off or timing for a fast exit, so lab step 22 is where you observe the real behaviour. Restart policies also do not apply to Swarm services.
- The default for resources is no limit (3.16).
- Scout's repository counts depend on subscription tier (3.18).

**When not to use Docker**

These are the author's judgements.

- When you only need separate Python packages for a project. A virtual environment from 1.1 does that with less to learn and less to run.
- As your only defence against untrusted or model-written code. It is one layer. See 10.5.
- With `--network none`, for any code that must call the model API or another service.

---

## 8. Common mistakes

**1. Copying a file that is outside the build context**

- *How to spot it:* the build fails at a `COPY` line that points to a parent folder or another project.
- *How to fix it:* `COPY` can only read files inside the build context. Move the file inside it, or run `docker build` with a context that contains it. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/), [build context](https://docs.docker.com/build/concepts/context/))

**2. No `.dockerignore`, so `.env` goes into the image**

- *How to spot it:* the Dockerfile has `COPY . .`, the folder has a `.env` file, and there is no `.dockerignore` or it does not list `.env`.
- *How to fix it:* add `.env` to `.dockerignore`. Matching files are removed before the context reaches the builder. ([build context](https://docs.docker.com/build/concepts/context/)) If an image holding a real key was shared, rotate the key, as in topic 1.6.

**3. Baking a key into the image with `ENV`**

- *How to spot it:* a Dockerfile line such as `ENV SOME_API_KEY=...` with a real value.
- *How to fix it:* remove it. `ENV` values are available to all containers from the image. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) Pass the key at run time with `-e KEY`. (Author's advice.)

**4. Forgetting `readonly` on a bind mount**

- *How to spot it:* files in the host folder change or appear after a run. `docker inspect` does not show `"RW": false` for the mount.
- *How to fix it:* add `readonly` to `--mount`, or `:ro` to `-v`. Bind mounts are writable by default. ([bind mounts](https://docs.docker.com/engine/storage/bind-mounts/))

**5. A typing mistake in a `-v` host path**

- *How to spot it:* the program finds an empty folder where it expected your data, and a new empty folder has appeared on the host.
- *How to fix it:* `-v` creates the host path if it does not exist. Correct the path, delete the stray folder, and prefer `--mount`. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**6. Mounting too much**

- *How to spot it:* the mount source is your home directory, the whole project including `.env`, or the Docker socket.
- *How to fix it:* mount one data folder, read-only. (Author's advice.)

**7. Expecting `EXPOSE` to open a port**

- *How to spot it:* the Dockerfile has `EXPOSE`, the service is running, and you cannot reach it from the host.
- *How to fix it:* `EXPOSE` only documents the port. Publish it with `-p` on `docker run`. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

**8. Publishing a port on every interface by accident**

- *How to spot it:* the `-p` value has no IP address in front.
- *How to fix it:* without an IP the port is published on all interfaces (`0.0.0.0`). Use the `127.0.0.1:` form to restrict it to localhost. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**9. Writing `CMD` as a plain string**

- *How to spot it:* `CMD python ./probe.py` with no brackets.
- *How to fix it:* use exec form, `CMD ["python", "./probe.py"]`. It runs the program directly without a shell, so the program receives stop signals. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/), [best practices](https://docs.docker.com/build/building/best-practices/))

**10. Typing something after the image name and losing `CMD`**

- *How to spot it:* the container runs a different command from the one in the Dockerfile, or fails to start your script.
- *How to fix it:* arguments to `docker run` after the image name replace `CMD`. Put all `docker run` flags before the image name. If you want the arguments passed to a fixed program instead, that is what `ENTRYPOINT` is for. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/))

**11. `--read-only` with nowhere to write**

- *How to spot it:* the program worked before, and now fails when it tries to write a temporary file.
- *How to fix it:* give it one scratch place with `--tmpfs`, or a volume, as in the docs example `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**12. Switching to a non-root user and breaking writes**

- *How to spot it:* after adding `USER`, a build step or the program fails when it writes to a directory.
- *How to fix it:* this is a documented effect of switching user. ([writing a Dockerfile](https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/)) Put steps that need root, such as installing packages, before the `USER` line. Give the program a place it is allowed to write. Do not reach for `sudo`. ([best practices](https://docs.docker.com/build/building/best-practices/))

**13. Using `--network none` on the model-calling loop**

- *How to spot it:* every model call fails with a connection error, and the run command has `--network none`.
- *How to fix it:* keep `--network none` for tool code. Run the part that calls the model where it has network. (Author's advice.)

**14. Combining `--rm` with `--restart`**

- *How to spot it:* `docker run` refuses to start and reports the two flags.
- *How to fix it:* choose one. Combining them is an error. ([run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**15. Believing a container is a complete sandbox**

- *How to spot it:* a design note says "safe because it runs in Docker" and lists no mounts, network setting or user.
- *How to fix it:* state each limit explicitly, prove each one with a failing action, and treat Docker as one layer. (Author's advice.) Topic 10.5 continues from here.

**More common mistakes (added 2026-11, deepening)**

**16. `COPY . .` before the dependency install**

- *How to spot it:* every small code edit makes `pip install` run again, and the build is slow each time. `docker image history` shows a big install layer rebuilt after each edit.
- *How to fix it:* copy `requirements.txt`, install, then `COPY . .`. A changed layer invalidates all layers after it. ([build cache](https://docs.docker.com/build/cache/))

**17. `RUN apt-get update` on its own line**

- *How to spot it:* a later `apt-get install` fails or uses stale package lists after the cache is reused.
- *How to fix it:* combine them: `RUN apt-get update && apt-get install -y --no-install-recommends ...`. ([best practices](https://docs.docker.com/build/building/best-practices/))

**18. Passing a secret as `ARG` or `ENV`, or "deleting" it in a later step**

- *How to spot it:* `docker history --no-trunc IMAGE` shows the value in a CREATED BY row.
- *How to fix it:* rotate the key. Rebuild with `--secret` and `RUN --mount=type=secret`. Removing it in a later layer does not help, because it persists in the earlier layer. ([build secrets](https://docs.docker.com/build/building/secrets/), [best practices](https://docs.docker.com/build/building/best-practices/))

**19. Using an `ARG` from before `FROM` after the `FROM`**

- *How to spot it:* the variable is empty inside a stage.
- *How to fix it:* an `ARG` declared before `FROM` is outside any build stage and cannot be used after `FROM`. Moving the declaration inside the stage is the obvious remedy, but the opened page quote does not spell it out, so test it. ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))

**20. Shell-form `CMD` or `ENTRYPOINT`, so `docker stop` is slow**

- *How to spot it:* `docker stop` takes the full grace period (10 seconds by default on Linux) and the exit is a kill, not a clean stop.
- *How to fix it:* use exec form. In a shell script, start the app with `exec`. Consider `--init`. ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/), [stop](https://docs.docker.com/reference/cli/docker/container/stop/), [run reference](https://docs.docker.com/reference/cli/docker/container/run/))

**21. `docker exec` on a container that has exited**

- *How to spot it:* an error that the container is not running, or "Container ... is paused, unpause the container before exec."
- *How to fix it:* `exec` only works while PID 1 is running. Read `docker logs` for why it exited. ([exec](https://docs.docker.com/reference/cli/docker/container/exec/), [logs](https://docs.docker.com/reference/cli/docker/container/logs/))

**22. A `HEALTHCHECK` that calls a tool the image lacks**

- *How to spot it:* the container is reported unhealthy at once although the app works.
- *How to fix it:* the `python:*-slim` image may not include `curl` (not verified). Use `python -c` with `urllib`. Exit codes: 0 healthy, 1 unhealthy, never 2. ([Dockerfile reference](https://docs.docker.com/reference/dockerfile/))

**23. No resource limits on tool-running containers**

- *How to spot it:* a runaway program slows the whole machine. `docker run` had no `-m`, `--cpus` or `--pids-limit`.
- *How to fix it:* by default "a container has no resource constraints". Set them. `-m` has a minimum of `6m`. ([resource constraints](https://docs.docker.com/engine/containers/resource_constraints/))

**24. Disabling the OOM killer without a memory limit**

- *How to spot it:* `--oom-kill-disable` with no `-m`.
- *How to fix it:* "Only disable the OOM killer on containers where you have also set the `-m/--memory` option". ([resource constraints](https://docs.docker.com/engine/containers/resource_constraints/))

**25. Using `--privileged` to fix one permission problem**

- *How to spot it:* `--privileged` in the run command.
- *How to fix it:* it "gives all capabilities to the container". Use `--cap-add` for the one capability, for example `--cap-add=NET_ADMIN`. ([run guide](https://docs.docker.com/engine/containers/run/)) The security page does not name `--privileged` or `--cap-add`.

**26. Enabling `userns-remap` and "losing" images**

- *How to spot it:* after you edit `daemon.json` and restart, your earlier images and containers are not listed.
- *How to fix it:* enabling it hides existing images and containers. That is documented. How to get them back is not in the opened page (undoing the setting is the likely route; verify it). Also, you cannot combine it with `--network=host` or `--pid=host`. ([userns-remap](https://docs.docker.com/engine/security/userns-remap/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Explain the difference between an image and a container, and between build time and run time. For each of these, say which of the two times it belongs to and why: `COPY`, `RUN pip install`, `.dockerignore`, `CMD`, `--mount`, `--network none`, `-e`.
2. A teammate runs an agent's tool code with `-v "$(pwd)":/work` and nothing else. List every file and network risk in that one command. Then rewrite the run so the program can read one data folder, write only to a scratch area, and reach no network. For each flag you add, name the action that should now fail and how you would prove it.
3. Your Dockerfile has `ENV API_KEY=...` with a real key, and `COPY . .` with no `.dockerignore`. Explain the two separate ways a secret ends up inside the image. Then explain how the key should reach the container, and why `--network none` is the wrong setting for the part of an agent that calls the model.

**More prompts (added 2026-11, deepening)**

4. You edit one line of `probe.py` and the build reruns `pip install`. Explain, using the layer and cache rule, what is wrong with the Dockerfile and how you would prove the fix with `docker build` twice and `docker image history`.
5. `docker stop` on your container takes ten seconds every time. Explain what is sent, what happens after the grace period, why a shell-form `CMD` can cause it, and two ways to fix it.
6. A colleague says "it runs in a container, so model-written code cannot hurt the host". Using namespaces, cgroups, the shared kernel, capabilities and the root daemon, say what is true and what is not. Name three `docker run` flags and one daemon-level option that would reduce the risk, and say what would still be needed (see 10.5).

---

## 10. Sources

All taken from this topic's `resources.md`. Each URL was opened when `resources.md` was written.

- Write your first Dockerfile — https://docs.docker.com/get-started/docker-concepts/building-images/writing-a-dockerfile/
- docker container run reference — https://docs.docker.com/reference/cli/docker/container/run/
- Bind mounts — https://docs.docker.com/engine/storage/bind-mounts/
- None network driver — https://docs.docker.com/engine/network/drivers/none/
- Build context — https://docs.docker.com/build/concepts/context/
- Building best practices — https://docs.docker.com/build/building/best-practices/
- Official python image on Docker Hub — https://hub.docker.com/_/python
- Get Docker — https://docs.docker.com/get-started/get-docker/
- Install Docker Desktop on Mac — https://docs.docker.com/desktop/setup/install/mac-install/
- Docker Engine release notes — https://docs.docker.com/engine/release-notes/ (only the first entry was read: 29.10.1, dated 2026-11-24)

Added 2026-11 (deepening). The research read these through a fetch tool that returns summaries and short quotes. Quotes are exact. Other lines are close paraphrases.

- Build cache — https://docs.docker.com/build/cache/
- Multi-stage builds — https://docs.docker.com/build/building/multi-stage/
- Build secrets — https://docs.docker.com/build/building/secrets/
- Dockerfile reference — https://docs.docker.com/reference/dockerfile/
- docker image history — https://docs.docker.com/reference/cli/docker/image/history/
- docker container stop — https://docs.docker.com/reference/cli/docker/container/stop/
- docker container exec — https://docs.docker.com/reference/cli/docker/container/exec/
- docker container logs — https://docs.docker.com/reference/cli/docker/container/logs/
- Running containers — https://docs.docker.com/engine/containers/run/
- Start containers automatically — https://docs.docker.com/engine/containers/start-containers-automatically/
- Resource constraints — https://docs.docker.com/engine/containers/resource_constraints/
- Docker security — https://docs.docker.com/engine/security/
- Rootless mode — https://docs.docker.com/engine/security/rootless/
- User namespace remap — https://docs.docker.com/engine/security/userns-remap/
- What is a container — https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/
- Docker Desktop VMM — https://docs.docker.com/desktop/features/vmm/
- Docker Scout analysis — https://docs.docker.com/scout/explore/analysis/
- SBOM attestations — https://docs.docker.com/build/metadata/attestations/sbom/
- Podman README — https://github.com/containers/podman
- docker container rm — https://docs.docker.com/reference/cli/docker/container/rm/
- docker container ls (docker ps) — https://docs.docker.com/reference/cli/docker/container/ls/
- docker inspect — https://docs.docker.com/reference/cli/docker/inspect/
- Engine API Health, ContainerState, Resources and HostConfig schemas — https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Health/ , https://docs.docker.com/reference/api/engine/version/v1.57/schemas/ContainerState/ , https://docs.docker.com/reference/api/engine/version/v1.57/schemas/Resources/ , https://docs.docker.com/reference/api/engine/version/v1.57/schemas/HostConfig/
- Linux no_new_privs (kernel documentation) — https://docs.kernel.org/userspace-api/no_new_privs.html
- Linux pid_namespaces(7) man page — https://man7.org/linux/man-pages/man7/pid_namespaces.7.html

**Check in the lab**

These items are not stated on the Docker pages listed in resources.md. Verify them yourself before relying on them.

- None of the code or commands in this lesson has been run.
- The docs' own one-sentence definitions of "image" and "container". The descriptions in section 3.1 are the author's wording. The same applies to the short meanings given for host, volume, shell, stop signal, Docker socket, port, root user, tag, digest and capability.
- The defaults for a container started with no flags: whether it has outside network, which user it runs as, whether its own files are writable, and which host environment variables it sees. Observe them in Run 1.
- What the `-t` flag of `docker build` is called and its full behaviour. The lesson relies only on the docs example, where the name after `-t` is the name given to `docker run`.
- Which side of `-p 3000:3000` is the host port and which is the container port. The pages record the examples but not the order.
- Why the official example copies `requirements.txt` before the rest of the code, and why it uses `--no-cache-dir`.
- Whether `pip install -r requirements.txt` succeeds when the file is empty. If the build fails there, put one pinned package from topic 1.1 in the file.
- Whether `groupadd` and `useradd` are available in the `python:3.13-slim` image, and how to set an explicit user ID with them.
- Whether the non-root user `app` can write to a writable bind mount on macOS (Run 2), and to a `--tmpfs` mount with default options (Run 5). File ownership on bind mounts was not checked.
- The `timeout=5` argument of `urllib.request.urlopen`, and which exception types the four actions raise. The script prints the type name so that you can record them.
- Commands to delete images, and `docker stats`. (`docker stop`, `exec`, `logs`, `ps`, `rm`, `inspect` and `image history` are now sourced in sections 3.14 and 3.10.) The exact commands `docker inspect --format '{{.State.Health.Status}}' NAME` and `... '{{.HostConfig.Memory}}' NAME` are the author's assembly from the inspect page and the Engine API schemas; run them and record the output.
- Whether `--no-cache` exists on `docker build` as used in section 5, Part 5.
- What `docker stop` does for a shell-form `CMD` on this particular image. The docs say a shell-form entrypoint does not pass signals. Time it yourself.
- Whether the `-u 10001` hardened run can read the bind mount on macOS.
- How long `docker stop` takes for a `python -c "import time; time.sleep(60)"` container (section 3.14), and why. The pid_namespaces(7) page says signals to a namespace's init process are delivered only if it has a handler (except `SIGKILL` and `SIGSTOP`), but it does not mention Docker. Time it and record what you see. The link to `docker stop` is the author's inference.
- What happens to a container that exits in under 10 seconds under `--restart on-failure:2` (lab step 22). The "Start containers automatically" page says the 10-second rule prevents a container that doesn't start from going into a restart loop, but gives no restart count, back-off or timing for a fast exit.
- Not found in the opened pages: a one-line meaning for each default capability; any Docker page explaining the `no-new-privileges` mechanism (the kernel documentation does, section 3.17); rootless known limitations; any Python-specific multi-stage recipe; distroless and Docker Hardened Images; a Podman-versus-Docker comparison; Docker Desktop internals beyond the VMM page.
- The `ARG` sentence is now read in full (section 3.11). The reconciliation with "persist in the final image" is the author's reading.
- What the Docker socket is, beyond the author's short description in section 6.
- The current Docker Desktop version number, and the Docker Engine install commands for Linux.
- The Docker docs Python guides returned 404 when the sources were researched, so the Dockerfile is based on the Docker Hub python image page instead.
