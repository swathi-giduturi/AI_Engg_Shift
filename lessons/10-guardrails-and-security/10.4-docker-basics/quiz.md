# 10.4 Quiz — Docker basics

Ten questions, easy to hard, then six more added 2026-11 (deepening) on layers, secrets, signals, restarts, limits and isolation. Answer on paper first. Answers are at the end.

---

**1.** What is the difference between an image and a container?

**2.** Which instruction sets the default command that runs when a container starts, and which form should you write it in?

**3.** What does `COPY . .` copy, and what can `COPY` never read?

**4.** You run `docker build -t probe .`. What does the `.` mean?

**5.** Your Dockerfile has `EXPOSE 8080`, the program listens on that port, and you cannot reach it from your host. Why, and what do you add?

**6.** You mount a folder with `--mount type=bind,source="$(pwd)"/data,target=/data`. The program deletes a file in it. What happens on the host, and what one word do you add to prevent it?

**7.** `docker run --rm probe --network none` does not run your script. Why?

**8.** A program works with plain `docker run`. After adding `--read-only` it fails when it writes a temp file. Give two ways to give it a place to write, and say which you would pick here.

**9.** Your colleague writes `ENV API_KEY=sk-...` in a Dockerfile and says "the repo is private, so it is fine". Give two reasons that is a problem and say how the key should reach the container.

**10.** A design note says "the agent's tool code is safe because it runs in Docker with `--network none`". List what is still open, and name one part of an agent where `--network none` is the wrong choice.

**Added 2026-11, deepening (questions 11 to 16)**

**11.** Your Dockerfile copies `requirements.txt`, runs `pip install`, then runs `COPY . .`. You change one line of your code and build again. Which steps are reused and which run again? Say why, and what changes if you put `COPY . .` first.

**12.** A colleague builds with `docker build --build-arg API_KEY=...` and a later `RUN unset API_KEY`, and says the key is gone. Is it? How would you check, and what is the safe way to give a build step a secret?

**13.** `docker stop` on your container always takes ten seconds, and the exit is a kill. Give the cause, two fixes, and the command and flag that change how long Docker waits.

**14.** You start a container with `--restart on-failure:3`. Its program crashes after two seconds, every time. How many times does it restart? Can you add `--rm` to the same command?

**15.** What does `--memory-swap` equal to `--memory` do? When is `--oom-kill-disable` acceptable? And what does a container get if you set no resource flags at all?

**16.** Say what namespaces limit and what cgroups limit. Then give one reason a container is a weaker boundary than a virtual machine, and one difference between rootless mode and `userns-remap`.

---

## Answers

**1.** An image is a saved package: starting files plus a default command, made by `docker build`. A container is one running copy of an image, started by `docker run`. Many containers can start from one image. (Build time makes images; run time makes containers.)

**2.** `CMD`, in exec form: a list such as `CMD ["python", "./probe.py"]`. It runs the program directly, without a shell, so the program receives stop signals.

**3.** It copies the files of the build context (minus anything `.dockerignore` removed) into the working directory. `COPY` can never read files outside the build context.

**4.** It is the build context: the folder whose files the build can access. (`-t probe` names the image.)

**5.** `EXPOSE` only documents the port. It does not publish it. Add `-p` to `docker run`, for example `-p 127.0.0.1:8080:8080` to publish on localhost only. (The brief did not record which side of the colon is the host port, so check the docs.)

**6.** The file is deleted from your real host folder, because bind mounts have write access to host files by default. Add `readonly` (or `ro`) to the `--mount` options.

**7.** Arguments after the image name replace `CMD`, so Docker tries to run `--network none` as the command. Put all flags before the image name: `docker run --rm --network none probe`.

**8.** Use `--tmpfs /tmp` (an in-memory scratch mount), or a volume as in the docs example `docker run --read-only -v /icanwrite busybox touch /icanwrite/here`. For a small temp file, `--tmpfs` is the better pick: it is an in-memory scratch area and needs no host folder or volume.

**9.** `ENV` makes the value available to every container started from the image, so anyone who can run the image has the key. And the key is typed into a file that is shared and copied with the project, so it spreads. Remove it and rotate the key if it was real. Pass it at run time with `-e API_KEY` (no `=`), so the value comes from the host environment and is not typed into the command.

**10.** Still open: Docker is a convenience layer, not a perfect security boundary. The note says nothing about which folders are mounted and whether they are read-only, which user the code runs as, whether `.env` or the Docker socket is reachable, any memory limit, or an image digest. `--network none` is wrong for the loop that calls the model API: it would make every model call fail, so keep it for tool code or allow network only where needed.

**11.** The `COPY requirements.txt` layer and the `RUN pip install` layer are reused, because their inputs did not change. `COPY . .` runs again (your code changed), and every layer after it runs again, because a changed layer invalidates all layers after it. If `COPY . .` came first, the install layer would follow a changed layer and run again after every edit. (The "put rarely changing steps first" rule is the lesson author's conclusion from the cache rule.)

**12.** No. A build argument and an environment variable persist in the layer where they were set, and "even if you unset the environment variable in a future layer, it still persists in this layer". Build arguments are visible in `docker history`, so run `docker history --no-trunc IMAGE` and look in the CREATED BY column. The key must be treated as leaked: rotate it. The safe way is `docker build --secret id=...,src=...` (or `env=...`) with `RUN --mount=type=secret,id=...` in the one step that needs it. The file is at `/run/secrets/<id>` by default. The build-secrets page says the mount is "temporarily available inside the build container, for the duration of the build instruction". It does not say outright that the secret is absent from the final image; you prove that yourself in lab step 18 with the second `docker history | grep` and `ls /run/secrets`.

**13.** `docker stop` sends `SIGTERM`, then `SIGKILL` after a grace period (10 seconds by default for Linux containers). A shell-form `CMD` or `ENTRYPOINT` runs the program as a child of `/bin/sh -c`, which does not pass signals on, so the program never sees `SIGTERM` and waits out the grace period. Fixes: use exec form; start the program with `exec` in a shell script; or add `--init`. `docker stop -t SECONDS` sets the wait. (`--stop-timeout` and `STOPSIGNAL` / `--stop-signal` are related settings.)

**14.** The documented expectation is no restart loop (the 10-second rule); the exact count is not documented, so your lab step 22 observation is the answer. The restart-policy page says a policy "only takes effect after a container starts successfully" and has been up for at least 10 seconds, and this one dies after two. The page says this rule "prevents a container which doesn't start at all from going into a restart loop". The exact count and back-off are not documented, so confirm them in lab step 22 and record what you see. Either way, the program's bug needs fixing. No: `--rm` with `--restart` is an error.

**15.** It disables swap, so the memory limit is a real ceiling (`--memory-swap` only means something together with `--memory`). `--oom-kill-disable` is acceptable only on a container where you have also set `-m/--memory`, because, in the resource-constraints page's words, "If the `-m` flag isn't set, the host can run out of memory" and "the kernel may need to kill the host system's processes to free memory". With no flags a container has no resource constraints at all.

**16.** Namespaces limit what a container can see (for example, processes in other containers). Control groups limit what it can use (memory, CPU, disk I/O, per the security page). A container is "an ordinary process" and every container on a machine shares that machine's kernel, so a kernel bug can cross the boundary. A virtual machine has its own operating system. Rootless mode runs the daemon and the containers as a non-root user inside a user namespace. With `userns-remap` the daemon still runs as root, but container root is mapped to an unprivileged host range (and existing images and containers are hidden when you enable it).
