# 10.4 Interview questions — Docker basics for agents

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R4 (CI/CD pipelines) and P4 (application security, secure coding, sandboxing for autonomous systems).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Where you can, use your own lab and exercise as the example: "in my orders container I ..." is stronger than a general statement.

---

## Question 1 — Explain image versus container, and build time versus run time

**A strong answer contains**

- An image is a stored package made by `docker build`. A container is one running copy of it, made by `docker run`. Many containers can come from one image.
- Build time: `FROM`, `COPY`, `RUN pip install`, `USER`, `.dockerignore` and `CMD` (which is recorded, not run).
- Run time: the flags: `--mount`, `--network none`, `-e`, `--read-only`, `--tmpfs`, `--rm`.
- The split that matters: the Dockerfile decides what is in the image. The `docker run` flags decide what the container can reach.
- An example from your own work.

**A common weak answer**

"An image is like a virtual machine." That says nothing about the build and run split, and it hides the idea that restrictions are mostly set when you run.

---

## Question 2 — How would you run a tool that executes model-written code so it can only touch one folder?

**A strong answer contains**

- One folder, as a bind mount with `readonly`: `--mount type=bind,source=...,target=/data,readonly`. State that bind mounts are writable by default.
- `--network none`, `--read-only` plus a `--tmpfs` scratch area, and a non-root user.
- Prove each limit by a failing action and check the mount with `docker inspect` (`"RW": false`).
- Never mount the home directory, a `.env` file or the Docker socket.
- Say what is still open: Docker is a convenience isolation layer, not a perfect boundary. Mention the follow-on topic (10.5, sandboxing).

**A common weak answer**

"Run it in Docker." This names no mount, network or user setting, and treats the container as a complete sandbox. It is common mistake 15.

---

## Question 3 — How do you keep an API key out of a container image?

**A strong answer contains**

- Two ways a key gets in: `ENV KEY=...` in the Dockerfile, and `COPY . .` copying a `.env` file.
- Prevention: no key in `ENV`; `.env` in `.dockerignore`.
- Delivery: pass at run time with `-e KEY` (no `=`), so the value comes from the host environment and is not typed in the command. `--env-file` is another option.
- If an image with a real key was shared: rotate the key.
- Honest limit: OWASP (quoted in topic 1.6) says environment variables in containers are "not recommended unless the other methods are not possible". Stronger methods come later in the course (module 13).

**A common weak answer**

"Put it in the Dockerfile, the repo is private." `ENV` makes the key available to every container started from that image, and "private" does not change that.

---

## Question 4 — A container works with no flags but breaks after you add `--read-only` or switch to a non-root user. How do you debug it?

**A strong answer contains**

- Likely cause: the program writes somewhere that is now blocked (a temp file, a cache, a log).
- Find every path it writes to. Give each one a place: `--tmpfs`, a volume, or a deliberate mount.
- Order the Dockerfile so steps that need root (installs) come before `USER`. Do not reach for `sudo`.
- Do not weaken the limit just to make the error go away.
- A habit: print the exception type, as the lab's `attempt` does.
- Say what you did not know and checked by running: for example, whether bind-mount ownership allows the non-root user to write on your system.

**A common weak answer**

"Remove `--read-only` and run as root." It fixes the symptom by deleting the control, so the limit is lost.

---

## Question 5 — Where would `--network none` be right, and where would it be wrong, in an agent system?

**A strong answer contains**

- Right: code that runs tools on data, such as a parser or a script that runs model-written code. It has no need to reach anything, and no network removes a way to send data out.
- Wrong: the loop that calls the model API. Every call would fail with a connection error.
- Option: split the system so the model-calling part has network and the tool part does not, or allow network only where needed.
- Port publishing: without an IP, `-p` publishes on all interfaces (`0.0.0.0`); use `127.0.0.1:` to limit it to your own machine. `EXPOSE` publishes nothing.
- Pointer to later topics: 10.5 (sandboxing) and 13.3 (containers started together).

**A common weak answer**

"Always use `--network none` to be safe." This breaks any program that has to call an API, and shows the person has not run one.

---

# Senior-level questions (added 2026-11, deepening)

---

## Question 6 — Your image build is slow and the image leaked a token once. Walk me through what you check and change

**A strong answer contains**

- Layers and cache: each instruction is a layer, and a changed layer invalidates every layer after it. Order the Dockerfile with rarely changing steps first (base, system packages, `requirements.txt` copy and install) and source last. Say that this ordering is a conclusion from the cache rule, and that you verify it by building twice, editing a file, and reading which steps are reused and `docker image history`.
- `.dockerignore` keeps `.git`, `.venv` and `.env` out of the context, so they cannot enter a layer.
- `apt-get update` and `apt-get install` in one `RUN`.
- The leak: `ARG` and `ENV` values persist in layers, build args show in `docker history`, and deleting the value in a later layer does not remove it from the earlier one. Check with `docker history --no-trunc`. Rotate the token first, then fix the build with `--secret` and `RUN --mount=type=secret`. The build-secrets page says the mount "makes it temporarily available inside the build container, for the duration of the build instruction"; it does not say outright that the secret is absent from the final image, so say you proved that with `docker history --no-trunc | grep` and `ls /run/secrets` (lab step 18).
- Multi-stage as a way to keep build tools out of the final image and to put a test stage in front, with `--target` for debugging. Say honestly what you have not verified, for example moving installed packages between stages for Python.
- Supply chain: digest pin, SBOM at build time, a scan with Docker Scout.

**A common weak answer**

"Add `--no-cache` and delete the secret in the next line." It makes every build slower and does not remove the secret, which stays in the earlier layer.

---

## Question 7 — A containerised agent worker takes ten seconds to stop, sometimes restarts in a loop, and is reported unhealthy though it works. Diagnose each

**A strong answer contains**

- Slow stop: `docker stop` sends `SIGTERM` and `SIGKILL` after the grace period. Shell form runs the program under `/bin/sh -c`, which does not pass signals on. Use exec form, `exec` in scripts, or `--init`. The program also needs a handler that sets a flag and exits through normal code. Time it before and after.
- Restart loop: `--restart` policies (`no`, `on-failure[:N]`, `always`, `unless-stopped`), the 10-second rule (the "Start containers automatically" page says a policy "only takes effect after a container starts successfully", meaning up at least 10 seconds, which "prevents a container which doesn't start at all from going into a restart loop"; the exact count and back-off are not documented, so confirm them in lab step 22), and `--rm` conflicts with `--restart`. A loop is a bug to fix, so cap it with `on-failure:N` and read `docker logs`. Know the `docker run` exit codes 125, 126 and 127, and that anything else is the program's own code.
- Unhealthy but working: the `HEALTHCHECK` command probably needs a tool the image lacks (`curl` on a slim image). Use a Python check. Know the options and defaults (interval 30s, timeout 30s, start period 0s, retries 3), that exit 0 is healthy, 1 is unhealthy, and 2 is reserved. A start period stops a slow starter being marked unhealthy too early.
- Debug tools: `docker logs -f --tail`, `docker exec -it NAME sh` (only while PID 1 runs), `docker inspect`.

**A common weak answer**

"Set `--restart always` and a long timeout." It hides the crash. For a crash at start, the "Start containers automatically" page says the 10-second rule prevents a restart loop, but the exact count and back-off are not documented, so confirm them in lab step 22.

---

## Question 8 — "It runs in a container, so the model-written code is contained." Evaluate that claim

**A strong answer contains**

- What is true: namespaces limit what a container can see, cgroups limit what it can use (`-m`, `--cpus`, `--pids-limit`), Docker drops dangerous capabilities by default and you can go further with `--cap-drop ALL`, and `no-new-privileges` stops a process gaining more.
- What is not: a container is an ordinary process on a shared kernel, so a kernel bug can cross the boundary. On a Mac the kernel is the one in Docker Desktop's VM (an inference from the VMM page). The default for resources is no limit, and the safe settings are not the defaults (writable bind mounts, ports on all interfaces).
- The daemon: it runs as root unless rootless mode is used, and whoever can control it can mount host folders, so never mount the Docker socket. Rootless mode runs daemon and containers as non-root in a user namespace. `userns-remap` maps container root to an unprivileged range but keeps a root daemon, hides existing images, and cannot be combined with `--network=host`.
- Do not reach for `--privileged`. Add one capability with `--cap-add`.
- Conclusion: containers are one layer. For untrusted code, use VM-level isolation or a dedicated sandbox, plus approvals and least privilege. Topic 10.5 covers this.
- Honesty about sources: the one-line meaning of each capability, the security page's own capability list and the rootless known-limitations section were not read, so you would check them before relying on them.

**A common weak answer**

"Containers are like small VMs, so it is safe." It ignores the shared kernel, the default of no limits and the root daemon.

---

## Question 9 — Write the `docker run` line for a tool container that processes untrusted files, and explain each flag. What do you still not know?

**A strong answer contains**

- A line such as `docker run --rm --read-only --tmpfs /tmp --network none --cap-drop ALL --security-opt no-new-privileges=true --pids-limit 100 -m 256m --memory-swap 256m --cpus 1 -u 10001 --mount type=bind,source=...,target=/data,readonly IMAGE`, with a reason for each flag and the failing action that proves it.
- The caveats: the combination is a design, so you run it and record what fails. A user ID with no name in the image may not read a bind mount on every host. A read-only root plus `--tmpfs` is needed for scratch writes. `--network none` is wrong where the model API is called.
- Checks: `docker inspect` for `"RW": false`, `docker history --no-trunc` for secrets, and a self-test that tries the forbidden actions.
- The image side: non-root user, digest pin, SBOM and scan, `.dockerignore`, no secrets in `ARG` or `ENV`.
- What is still open: the shared kernel, the root daemon (unless rootless), and anything the mounted data can do to the program (prompt injection from file content is a 10.1 problem, not a Docker one).

**A common weak answer**

"`--privileged` so it can do whatever it needs." This hands the container all capabilities and removes the point of the container.
