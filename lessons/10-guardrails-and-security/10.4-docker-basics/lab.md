Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.4 Guided lab — the probe container, tightened one flag at a time

**What you build:** the lesson's `probe` project. You build one image, then run it five times. Each run is tighter than the last, and you prove each limit by watching an action fail.

**Time:** about 45 to 60 minutes for steps 0 to 14, plus about 90 minutes for the added steps 15 to 27 (added 2026-11, deepening). Steps 15 to 27 are independent of each other after step 14, so you can stop after any of them.

**Code quality:** learning prototype, not production.

**Cost:** nothing. No API key, no model call, no paid service. Docker Desktop is free for personal use, education, non-commercial open source and small businesses (under 250 employees and under $10 million annual revenue). Larger enterprises need a paid subscription. The first build downloads the `python:3.13-slim` base image, which uses some bandwidth and disk space.

---

## Step 0 — Setup

**Do this**

1. Install Docker Desktop (macOS or Windows) or Docker Engine (Linux) from https://docs.docker.com/get-started/get-docker/. On macOS, Desktop needs at least 4 GB of RAM, and you must accept the subscription agreement before it runs.
2. Start Docker, then check the command works.

   ```bash
   docker --version
   ```

3. Make a project folder. A folder named `probe/` inside this topic folder is fine.

   ```bash
   mkdir -p probe/data && cd probe
   ```

4. Put one line of any text in the data file.

   ```bash
   echo "hello from the host" > data/in.txt
   ```

5. No API key is needed. The only variable you will set is a fake one, `DEMO_KEY`, in step 9. Never put a real secret in any file in this folder.

**You should see:** a Docker version line, and no error from the other commands.

**Why:** every later step runs `docker` from inside `probe/`. The `.` you give to `docker build` means "this folder", so the folder you are standing in is the build context.

---

## Step 1 — Write `probe.py`

**Do this.** Create `probe.py` with this content.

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

**You should see:** nothing yet. You have not run it.

**Why:** `attempt` catches every exception and prints only its type name, so you always see all four results and never see a crash. `write_data` and `write_scratch` are two small named functions that both call `write_file`; `attempt` receives each one by name and calls it. This is the same code as lesson Part 1. The `DEMO_KEY` line prints only whether the variable is set, never its value (topic 1.6).

---

## Step 2 — Write `requirements.txt`, `.dockerignore` and the `Dockerfile`

**Do this.** Create three files.

`requirements.txt` (the script needs no package, so this holds only a comment):

```text
# probe.py needs no extra package
```

`.dockerignore`:

```text
# never send these to the builder
.env
.venv
data
```

`Dockerfile`:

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

**You should see:** a folder with `Dockerfile`, `.dockerignore`, `requirements.txt`, `probe.py` and `data/in.txt`.

**Why:** read each line and say its job aloud before you move on. `FROM` picks the base image. `WORKDIR` makes the working directory. `COPY requirements.txt` then `RUN pip install` saves the dependencies in the image. `COPY . .` copies the rest of the build context, minus whatever `.dockerignore` removed. `USER app` comes after the install, because `USER` applies to later instructions. `CMD` is in exec form (a list), so the program runs without a shell and receives stop signals.

---

## Step 3 — Build the image

**Do this.**

```bash
docker build -t probe .
```

**You should see:** build output that ends without an error, with one step per Dockerfile instruction. The first build downloads the base image, so it takes longer.

**Why:** `.` is the build context. `-t probe` gives the image the name `probe`, and the `docker run` commands below use that name.

**If it fails at `pip install`:** the brief did not confirm that pip accepts a requirements file with only a comment. Put one pinned package you used in topic 1.1 into `requirements.txt` and build again. If it fails at `groupadd` or `useradd`, the brief did not confirm those commands exist in this base image. Record the error text and check the python image page.

---

## Step 4 — Run 1: defaults, no flags

**Do this.**

```bash
docker run --rm probe
```

**You should see:** five lines. `DEMO_KEY set: False`. `read /data/in.txt` is expected to say `FAILED`, because you gave the container no host folder. Write down the other three lines exactly as you see them: they are the defaults, which the lesson did not state in advance.

**Why:** a container has its own files from the image and sees no host folder unless you give it one. `--rm` removes the container when it exits. The image stays.

**Record:** for the write to `/data/out.txt` and to `/tmp/scratch.txt`, which was OK and which FAILED? Did the network line say OK? Do not guess. Use what you saw.

---

## Step 5 — Run 2: mount one folder, writable

**Do this.**

```bash
docker run --rm --mount type=bind,source="$(pwd)"/data,target=/data probe
ls data
```

**You should see:** the read of `/data/in.txt` now works and shows your line of text. The write to `/data/out.txt` is expected to be OK, and `ls data` should then list `out.txt`: a file made by the container appeared in your real folder.

**Why:** "Bind mounts have write access to files on the host by default." A careless mount lets the program change your real files.

**If the write FAILED instead:** the brief did not check whether the non-root user `app` can write to a bind mount on your system (file ownership may differ on Linux or macOS). Record what you saw. The point of the next step still holds: you want the write blocked by your flag, not by luck.

---

## Step 6 — Run 3: the same folder, read-only

**Do this.** Remove the file the last run made, then add `readonly`.

```bash
rm data/out.txt
docker run --rm --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
ls data
```

**You should see:** the read still works. The write to `/data/out.txt` says `FAILED`. `ls data` shows only `in.txt`.

**Why:** `readonly` (or `ro`) makes the mount read-only, so the program can no longer change the host folder. This is the limit you want for agent tool code: one folder, read-only.

---

## Step 7 — Run 4: add `--network none`

**Do this.**

```bash
docker run --rm --network none \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

**You should see:** the `network` line now says `FAILED`. The read still works, and the `/data` write still fails.

**Why:** with `--network none`, "only the loopback device is created". There is no route out. Compare this `network` line with the one you recorded in step 4.

---

## Step 8 — Prove the network claim a second way

**Do this.** This is the docs' own example.

```bash
docker run --rm --network none alpine:latest ip link show
```

**You should see:** a list with only `lo`, the loopback device.

**Why:** step 7 proved the network is unreachable from Python. This proves it from the interface list. Two different observations of the same fact is stronger evidence than one.

---

## Step 9 — Run 5: read-only root filesystem, one scratch area

**Do this.** First, set a fake value, then run.

```bash
export DEMO_KEY="fake-1234"
docker run --rm --network none --read-only --tmpfs /tmp -e DEMO_KEY \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

**You should see:** `DEMO_KEY set: True`. The `/data` write fails. The network fails. The `/tmp/scratch.txt` write is expected to be OK, because `/tmp` is now an in-memory mount.

**Why:** `--read-only` makes everything that came from the image read-only. `--tmpfs /tmp` gives the program one small scratch place. `-e DEMO_KEY` has no `=`, so the value comes from your shell, and `fake-1234` never appears in the command you typed.

**If `/tmp` fails here:** the brief did not check whether the non-root user can write to a `--tmpfs` mount with default options. Record what you saw.

---

## Step 10 — See what `--read-only` does on its own

**Do this.** Run step 9 again with `--tmpfs /tmp` removed.

```bash
docker run --rm --network none --read-only -e DEMO_KEY \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly probe
```

**You should see:** the `/tmp/scratch.txt` write now says `FAILED` as well.

**Why:** this is common mistake 11, `--read-only` with nowhere to write. Seeing it fail here means you will recognise it in a real program that writes a temp file.

---

## Step 11 — Check a mount with `docker inspect`

**Do this.** Start a container that stays alive for 60 seconds, then inspect it. The command after the image name replaces `CMD`.

```bash
docker run --rm -d --name probe-ro \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly \
  probe python -c "import time; time.sleep(60)"
docker inspect probe-ro
```

**You should see:** a long block of text. Find the entry for `/data` in the mounts section. A read-only mount shows `"Mode": "ro"` and `"RW": false`.

**Why:** checking beats trusting the command you think you typed. Because of `--rm`, the container is removed when it stops. If `docker inspect` says there is no such container, you were too slow: run the first command again. When you have found the mount, run `docker ps` to see `probe-ro` listed, then `docker stop probe-ro` (lesson 3.14) instead of waiting. Run `docker ps` again: it is gone, because `--rm` removed it. Also try the template form from lesson 3.14 before you stop it: `docker inspect --format '{{.HostConfig.Memory}}' probe-ro`. No `-m` was set here, so record what it prints (the exact command is the author's assembly, see lesson 3.14).

---

## Step 12 — Prove `.dockerignore` worked

**Do this.** Make a fake `.env` file, rebuild, and look inside the image. The command after the image name replaces `CMD`.

```bash
echo "FAKE_KEY=not-a-real-secret" > .env
docker build -t probe .
docker run --rm probe ls -a
```

**You should see:** a listing of the working directory. It includes `Dockerfile`, `probe.py` and `requirements.txt`. It does not include `.env` or `data`.

**Why:** `.dockerignore` removes matching files before the context reaches the builder, so `COPY . .` cannot copy them. Now delete the `.env` line from `.dockerignore`, rebuild and run the same `ls -a`. `.env` should appear in the image: that is common mistake 2. Put the line back and rebuild before you go on.

---

## Step 13 — Break it on purpose: put the flags after the image name

**Do this.**

```bash
docker run --rm probe --network none
```

**You should see:** the container does not run your script. It tries to run `--network none` as the command, and fails to start.

**Why:** arguments after the image name replace `CMD`, and every `docker run` flag must come before the image name (common mistake 10).

---

## Step 14 — Clean up and write your notes

**Do this.**

```bash
rm -f .env data/out.txt
unset DEMO_KEY
```

Then write down, in your own words:

1. A table of the five runs with one column per action (read, write `/data`, write `/tmp`, network). Fill it with what you saw, not what the lesson predicted.
2. Which flags are build-time decisions and which are run-time decisions.
3. One thing that surprised you.

**Why:** the lesson said the defaults "are not stated in the brief" and that you would observe them in run 1. Your table is the proof that you did.

---

# Added steps 15 to 27 (added 2026-11, deepening)

These steps practise lesson sections 3.10 to 3.18. Cost: nothing. No API key and no model call. Every secret in these steps is a fake string made up for the lab. Step 15 is the only one that runs without Docker. Where a result was reasoned from the docs and not observed by the content team, the step says "record what you saw".

Work in a new folder next to `probe/`, for example `deep/`, unless a step says to use `probe/`.

---

## Step 15 (added 2026-11, deepening) — Model the cache rule in Python, no Docker

**Do this.** Create `cache_sim.py`. It is a model of the rule in lesson 3.10, not Docker. It says which steps a builder would reuse.

```python
import hashlib


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()[:8]


def build(dockerfile, files, cache):
    parent = "scratch"
    for instruction in dockerfile:
        parts = [parent, instruction]
        if instruction.startswith("COPY"):
            source = instruction.split()[1]
            if source == ".":
                content = "".join(f"{name}={files[name]};" for name in sorted(files))
            else:
                content = files[source]
            parts.append(content)
        key = digest("|".join(parts))
        status = "CACHED" if key in cache else "BUILT"
        cache.add(key)
        print(f"{status:<6} {instruction}")
        parent = key


GOOD = [
    "FROM python:3.13-slim",
    "WORKDIR /usr/src/app",
    "COPY requirements.txt ./",
    "RUN pip install -r requirements.txt",
    "COPY . .",
    'CMD ["python", "app.py"]',
]
BAD = [
    "FROM python:3.13-slim",
    "WORKDIR /usr/src/app",
    "COPY . .",
    "RUN pip install -r requirements.txt",
    'CMD ["python", "app.py"]',
]

files = {"requirements.txt": "flask==3.0", "app.py": "print(1)"}
edited = {**files, "app.py": "print(2)"}

for name, dockerfile in (("GOOD ORDER", GOOD), ("BAD ORDER", BAD)):
    cache = set()
    print(f"== {name}")
    print("-- build 1")
    build(dockerfile, files, cache)
    print("-- build 2 (no change)")
    build(dockerfile, files, cache)
    print("-- build 3 (app.py edited)")
    build(dockerfile, edited, cache)
```

Run it: `python cache_sim.py`.

**You should see:** builds 1 and 2 are the same in both orders (all `BUILT`, then all `CACHED`). Build 3 differs. The model's key for a step is its parent's key plus the step's text, plus the file content for a `COPY`. So one changed key changes every key after it.

```text
== GOOD ORDER
-- build 1
BUILT  FROM python:3.13-slim
BUILT  WORKDIR /usr/src/app
BUILT  COPY requirements.txt ./
BUILT  RUN pip install -r requirements.txt
BUILT  COPY . .
BUILT  CMD ["python", "app.py"]
-- build 2 (no change)
CACHED FROM python:3.13-slim
CACHED WORKDIR /usr/src/app
CACHED COPY requirements.txt ./
CACHED RUN pip install -r requirements.txt
CACHED COPY . .
CACHED CMD ["python", "app.py"]
-- build 3 (app.py edited)
CACHED FROM python:3.13-slim
CACHED WORKDIR /usr/src/app
CACHED COPY requirements.txt ./
CACHED RUN pip install -r requirements.txt
BUILT  COPY . .
BUILT  CMD ["python", "app.py"]
== BAD ORDER
-- build 1
BUILT  FROM python:3.13-slim
BUILT  WORKDIR /usr/src/app
BUILT  COPY . .
BUILT  RUN pip install -r requirements.txt
BUILT  CMD ["python", "app.py"]
-- build 2 (no change)
CACHED FROM python:3.13-slim
CACHED WORKDIR /usr/src/app
CACHED COPY . .
CACHED RUN pip install -r requirements.txt
CACHED CMD ["python", "app.py"]
-- build 3 (app.py edited)
CACHED FROM python:3.13-slim
CACHED WORKDIR /usr/src/app
BUILT  COPY . .
BUILT  RUN pip install -r requirements.txt
BUILT  CMD ["python", "app.py"]
```

**Why:** the Docker rule is "If a layer changes, all other layers that come after it are also affected." In the bad order the slow install sits after the layer that changes on every edit. In the good order it sits before it. This is a model of the rule. Real Docker also checks the base image and other inputs, so step 16 checks the real thing.

---

## Step 16 (added 2026-11, deepening) — Watch the real cache

**Do this.** In `probe/`, run:

```bash
docker build -t probe .
docker build -t probe .
echo "# touched" >> probe.py
docker build -t probe .
```

**You should see:** the first build runs every step. The second prints the steps as cached. After the edit, the steps up to and including `RUN pip install` are cached, and `COPY . .` and everything after it run again. Record which lines were cached.

Now break the order on purpose. In `Dockerfile`, delete the two lines `COPY requirements.txt ./` and `RUN pip install ...` and put the `RUN pip install --no-cache-dir -r requirements.txt` line right after `COPY . .`. Build, edit `probe.py` again with `echo "# touched again" >> probe.py`, and build again.

**You should see:** this time `RUN pip install` runs again after your edit.

**Why:** this is common mistake 16, and your lab output proves what the lesson said by reasoning (3.10). Put the Dockerfile back before you go on, then edit `probe.py` and rebuild once. Remove the `# touched` comment lines from `probe.py`.

---

## Step 17 (added 2026-11, deepening) — Read the layers

**Do this.**

```bash
docker image history probe
docker image history --no-trunc probe
```

**You should see:** one row per layer, with the columns IMAGE, CREATED, CREATED BY, SIZE and COMMENT. Rows for metadata-only steps such as `USER` and `CMD` should show `0B` (the history page says metadata-only layers such as `ENV` show `0 B`). Record what `WORKDIR` shows: no opened page says, and it creates a directory that is not in the base image. The row for `COPY . .` should show a small size, and the base image rows are the largest. The second command stops cutting off the CREATED BY text.

**Why:** the history is how you check what each Dockerfile line left in the image. You will use it in the next step to look for a leaked secret. Record the size of your `COPY . .` row.

---

## Step 18 (added 2026-11, deepening) — Leak a fake secret through a build argument, then fix it

**Do this.** Make a folder `leak/` with two files. The token below is a made-up string. Do not use a real one.

`leak/Dockerfile`:

```dockerfile
FROM python:3.13-slim
ARG FAKE_TOKEN
RUN echo "token length: ${#FAKE_TOKEN}"
```

`leak/Dockerfile.safe`:

```dockerfile
FROM python:3.13-slim
RUN --mount=type=secret,id=fake_token \
    sh -c 'echo "token length: $(wc -c < /run/secrets/fake_token)"'
```

Build both and search each image's history for the value:

```bash
cd leak
docker build --build-arg FAKE_TOKEN=fake-not-a-real-token -t leak .
docker history --no-trunc leak | grep fake-not-a-real-token

export FAKE_TOKEN=fake-not-a-real-token
docker build --secret id=fake_token,env=FAKE_TOKEN -f Dockerfile.safe -t safe .
docker history --no-trunc safe | grep fake-not-a-real-token
docker run --rm safe ls /run/secrets
```

**You should see:** the first `grep` prints a line, because build arguments "are visible in `docker history`". The second `grep` prints nothing. The last command should show no secret file in the image (an error saying the folder does not exist is fine). Record what you saw. If your Docker prints a warning that `ARG FAKE_TOKEN` looks sensitive, that is a bonus: write it down.

**Why:** a build argument is not a safe way to hand over a secret. The build-secrets page says a secret mount "makes it temporarily available inside the build container, for the duration of the build instruction". That page does not say outright that the secret is absent from the final image. You prove that part yourself: the second `grep` printing nothing and `ls /run/secrets` showing no secret file are your evidence, not a docs quote. This is common mistake 18. Clean up with `unset FAKE_TOKEN` and `cd ..`.

---

## Step 19 (added 2026-11, deepening) — A multi-stage build and `--target`

**Do this.** In `probe/`, create `Dockerfile.multi` with the Part 6 content from the lesson:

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

Then:

```bash
docker build -f Dockerfile.multi -t probe-multi .
docker run --rm --network none probe-multi
docker build -f Dockerfile.multi --target build -t probe-build .
docker image history probe-build
docker image history probe-multi
```

**You should see:** the multi-stage image runs like `probe` and prints the same four lines. the two histories are different. Do not count rows: both images sit on the same `python:3.13-slim` base and each stage adds about the same number of instructions, so the counts should be about equal. Compare the CREATED BY column instead. `probe-build` should show the `pip install` and `py_compile` rows. `probe-multi` should show `COPY --from=build`, `groupadd`, `USER` and `CMD`, but no `pip install` row. Record both histories.

Now add a deliberate syntax error to `probe.py` (for example a line holding only `def (`), and run the first build command again.

**You should see:** the build stops at the `py_compile` step with a `SyntaxError`, and no `probe-multi` image is updated. Remove the bad line and rebuild.

**Why:** a build stage can carry a test or check. A failure there stops the build before a bad image exists. The limit of this example is in lesson 3.13: it copies only the app folder. How to carry installed packages across stages is not shown in any source we opened, so do not assume this recipe works for an app with dependencies.

---

## Step 20 (added 2026-11, deepening) — Time `docker stop` with exec form and shell form

**Do this.** Make a folder `slow/` with three files.

`slow.py`. It handles `SIGTERM` itself, so you can see whether the signal arrives:

```python
import signal
import sys
import time


def on_term(signum, frame):
    print("got SIGTERM, exiting cleanly", flush=True)
    sys.exit(0)


signal.signal(signal.SIGTERM, on_term)
print("started", flush=True)
while True:
    time.sleep(1)
```

`Dockerfile.exec`:

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY slow.py ./
CMD ["python", "./slow.py"]
```

`Dockerfile.shell` (the same, but the last line is shell form, with a second command so the shell has to stay alive):

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY slow.py ./
CMD python ./slow.py; echo finished
```

Run each and time the stop:

```bash
docker build -f Dockerfile.exec -t slow-exec .
docker run -d --name s1 slow-exec
docker logs s1
time docker stop -t 8 s1
docker logs s1
docker rm s1

docker build -f Dockerfile.shell -t slow-shell .
docker run -d --name s2 slow-shell
time docker stop -t 8 s2
docker logs s2
docker rm s2
```

**You should see (exec form):** `started`, then a stop that returns in about a second or two, then `got SIGTERM, exiting cleanly` in the logs.

**You should see (shell form), by reasoning from the docs:** the shell is the main process and does not pass the signal on, so `docker stop` waits the full 8 seconds, then kills. The log has no `got SIGTERM` line. This was not observed by the content team for this image: record your times. If both stops were fast, write down why you think so (for example, your shell may have replaced itself with the program).

**Why:** `docker stop` sends `SIGTERM`, "and after a grace period, `SIGKILL`". `-t` sets the grace period in seconds. This is common mistake 20. For the cure, try `docker run -d --init --name s3 slow-shell` and time `docker stop -t 8 s3`. `--init` runs "an init inside the container that forwards signals and reaps processes". Record whether it helped, then `docker rm s3`.

---

## Step 21 (added 2026-11, deepening) — Exit codes of `docker run`

**Do this.** In `probe/`:

```bash
docker run --rm probe python -c "import sys; sys.exit(3)"; echo "status $?"
docker run --rm probe no-such-command; echo "status $?"
docker run --rm --no-such-flag probe; echo "status $?"
docker run --rm probe /etc/hostname; echo "status $?"
```

**You should see (from the docs):** `status 3` for the first (the container command's own exit code), `status 127` for the second (command not found), `status 125` for the third (the error is in the Docker command itself), and `status 126` for the fourth (the file exists but cannot be invoked). Docker also prints an error message for the last three. Record each number.

**Why:** the number tells you where to look. 125 means fix your `docker run` line. 126 and 127 mean fix the command or the image. Anything else is your program's own exit code, so read `docker logs`.

---

## Step 22 (added 2026-11, deepening) — Restart policy and the 10-second rule

**Do this.**

```bash
docker run -d --name r1 --restart on-failure:2 probe \
  python -c "import time, sys; print('start', flush=True); time.sleep(12); sys.exit(3)"
docker run -d --name r2 --restart on-failure:2 probe \
  python -c "import sys; print('start', flush=True); sys.exit(3)"
docker run --rm --restart on-failure:2 probe
```

Wait about one minute, then:

```bash
docker logs r1
docker logs r2
```

**You should see:** the last command (`--rm` with `--restart`) is refused with an error, as the docs say. `r1` ran longer than 10 seconds before failing, so the policy applies: its log should show `start` more than once, and at most three times in total (the first run plus two restarts). The delay between restarts is not given in the pages we opened, so wait and run `docker logs r1` again. `r2` exits at once, before 10 seconds. The "Start containers automatically" page says the 10-second rule prevents a container that doesn't start from going into a restart loop, so the documented expectation for `r2` is no restart loop. The page gives no exact count, so this is the observation: count how many times `start` appears in its log and record it. Record both.

**Why:** the "Start containers automatically" page says a policy "only takes effect after a container starts successfully", meaning the container is up for at least 10 seconds and Docker has started monitoring it, and that this "prevents a container which doesn't start at all from going into a restart loop". It gives no count or back-off for a faster exit, so your `r2` log is the evidence. Run `docker ps -a` to see these containers even after they have exited (plain `docker ps` shows only running ones). Clean up: `docker stop r1 r2` then `docker rm r1 r2`. If one is still running, `docker rm -f r1 r2` force-removes it (it uses SIGKILL, so no clean shutdown). Sources: the `docker ps` and `docker rm` pages in resources.md facts 72 and 73.

---

## Step 23 (added 2026-11, deepening) — A HEALTHCHECK that works on the slim image

**Do this.** Make a folder `hc/` with one file, `Dockerfile`. It serves a folder on a local port and checks it with Python, because the slim image may not contain `curl`:

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
HEALTHCHECK --interval=5s --timeout=3s --start-period=2s --retries=2 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/', timeout=2)" || exit 1
CMD ["python", "-m", "http.server", "8000", "--bind", "127.0.0.1"]
```

Then:

```bash
docker build -t hc .
docker run -d --name h1 hc
docker run -d --name h2 --health-cmd "exit 1" --health-interval 3s --health-retries 1 hc
sleep 20
docker inspect --format '{{.State.Health.Status}}' h1
docker inspect --format '{{.State.Health.Status}}' h2
docker inspect --format '{{json .State.Health}}' h2
```

**You should see:** the Engine API says a health `Status` is one of `none`, `starting`, `healthy` or `unhealthy`. `h1` should print `healthy`. `h2` has its check replaced at run time by a command that always exits 1, so it should print `unhealthy` (or `starting` if you ran the inspect too early: wait and run it again). The last command prints the whole health section as JSON; look for `FailingStreak` ("the number of consecutive failures") and `Log` ("the last few results (oldest first)"). The inspect page has no example of these exact template paths; they are assembled from the template syntax and the API schemas. If a template errors or prints `<no value>`, run plain `docker inspect h2` and find the health section inside the container's state by eye, then record the real path. The `docker ps` display of health was not opened: run `docker ps` and record what you see. If `h1` says unhealthy, read the check command aloud and say what it needs from the image.

**Why:** exit status 0 means healthy and 1 means unhealthy. 2 is reserved, so never use it. The run-time flags `--health-cmd`, `--health-interval` and `--health-retries` override the Dockerfile's. Clean up: `docker stop h1 h2` then `docker rm h1 h2`.

---

## Step 24 (added 2026-11, deepening) — Memory and process limits

**Do this.** In `deep/`, create `hog.py` and `forks.py`.

`hog.py`:

```python
chunks = []
while True:
    chunks.append(bytearray(10 * 1024 * 1024))
    print(f"{len(chunks) * 10} MB held", flush=True)
```

`forks.py`:

```python
import subprocess

procs = []
try:
    for _ in range(50):
        procs.append(subprocess.Popen(["sleep", "30"]))
    print("started all 50")
except OSError as exc:
    print(f"stopped after {len(procs)} processes: {type(exc).__name__}")
for p in procs:
    p.terminate()
```

Run them with limits, mounting the folder read-only:

```bash
docker run --rm -m 64m --memory-swap 64m \
  --mount type=bind,source="$(pwd)",target=/work,readonly \
  python:3.13-slim python /work/hog.py; echo "status $?"

docker run --rm --pids-limit 10 \
  --mount type=bind,source="$(pwd)",target=/work,readonly \
  python:3.13-slim python /work/forks.py
docker run --rm \
  --mount type=bind,source="$(pwd)",target=/work,readonly \
  python:3.13-slim python /work/forks.py
```

**You should see:** the first command prints `10 MB held`, `20 MB held` and so on, then stops below about 70 MB. There is no Python error message, because the kernel kills the process. The status is not 0. Record it. The second command prints `stopped after N processes` with N below 10 and an OSError subclass name. The third command (no limit) should print `started all 50`.

**Why:** "By default, a container has no resource constraints." `--memory-swap` equal to `--memory` disables swap, so the 64 MB is a real ceiling. The kernel kills a container that goes over its memory limit. `--pids-limit` bounds how many processes the container may start. This is common mistake 23. A tool-running container should always carry these limits.

---

## Step 25 (added 2026-11, deepening) — Look at capabilities and the shared kernel

**Do this.**

```bash
docker run --rm -u 0 probe python -c "print([l.strip() for l in open('/proc/self/status') if l.startswith('CapEff')])"
docker run --rm -u 0 --cap-drop ALL probe python -c "print([l.strip() for l in open('/proc/self/status') if l.startswith('CapEff')])"
docker run --rm probe python -c "import platform; print(platform.system(), platform.release())"
uname -sr
```

**You should see:** the first command, run as root, prints a `CapEff` value that is not all zeros, because Docker keeps a default set of capabilities. The second prints all zeros. The third prints `Linux` and a kernel version. On a Mac, `uname -sr` prints `Darwin` and a different version. The two differ because the container uses the kernel of Docker Desktop's Linux VM, not macOS (this is our reading of the VMM page, as in lesson 3.17). On a Linux host the two kernel versions should match. Record the values.

**Map the number to names.** The Running containers guide lists the 14 capabilities Docker keeps by default: `AUDIT_WRITE`, `CHOWN`, `DAC_OVERRIDE`, `FOWNER`, `FSETID`, `KILL`, `MKNOD`, `NET_BIND_SERVICE`, `NET_RAW`, `SETFCAP`, `SETGID`, `SETPCAP`, `SETUID`, `SYS_CHROOT` (lesson 3.17). `CapEff` is a hex number in which each capability is one bit. No opened page gives the bit numbers, so find them by experiment: drop one name at a time and see which value changes.

```bash
docker run --rm -u 0 --cap-drop CHOWN probe python -c "print([l.strip() for l in open('/proc/self/status') if l.startswith('CapEff')])"
docker run --rm -u 0 --cap-drop NET_RAW probe python -c "print([l.strip() for l in open('/proc/self/status') if l.startswith('CapEff')])"
```

Compare each value with the first command's value. The hex digits that differ show where that name's bit sits. Write down, for the two names, the old and new value. (`--cap-drop` takes names with or without the `CAP_` prefix, per the Running containers guide.) Then try a second kind of proof that needs no bit arithmetic: as root without the drop, `docker run --rm -u 0 probe chown nobody /tmp` should work; with `--cap-drop CHOWN` it should fail with a permission error. Record both. (The `chown` outcome is reasoned from the capability's name, not from an opened page.)

**Why:** a container is a process that shares a kernel. The capability numbers show that `--cap-drop ALL` takes administrator powers away from a process. A shared kernel is why a container is not a perfect boundary and why 10.5 goes further.

---

## Step 26 (added 2026-11, deepening) — Optional: SBOM and scan

**Do this (optional).** In `probe/`:

```bash
docker buildx build --sbom=true --output type=local,dest=./sbom-out .
ls sbom-out
docker scout quickview probe
```

**You should see:** a folder `sbom-out` that holds the built files and a file named `sbom.spdx.json`, because the `local` exporter writes the SBOM file. Open the file and find the package names it lists. `docker scout quickview` should print a summary of vulnerabilities in the image and its base image. Scout may ask you to sign in, or may not be set up on your machine. If so, stop and record that: the pages we opened do not say more. Delete `sbom-out` afterwards.

**Rootless mode and `userns-remap` (read only).** Both change the Linux daemon and its files under `/etc`. On a Mac, the daemon runs inside the VM, so do not try them on your host. Instead, from lesson 3.17, write in your notes: the difference between them in one sentence each (rootless runs the daemon and containers as a non-root user; `userns-remap` keeps a root daemon but maps container root to an unprivileged range), and one limit of `userns-remap`.

**Why:** an SBOM lists what is in an image, and a scan compares that list with advisories. They tell you about the packages you did not write.

---

## Step 27 (added 2026-11, deepening) — Clean up and write your notes

**Do this.**

```bash
docker stop s1 s2 s3 r1 r2 h1 h2 2>/dev/null
docker rm s1 s2 s3 r1 r2 h1 h2 2>/dev/null
rm -rf sbom-out
unset FAKE_TOKEN
```

Write down, in your own words:

1. For steps 16, 18 and 20, one sentence each: what you saw, and the lesson mistake it matches (16, 18, 20).
2. Which of your results did not match the lesson's prediction, and your best explanation.
3. A hardened run line for a tool container, with every flag from steps 24 and 25 plus `--read-only`, `--tmpfs /tmp`, `--network none`, `--security-opt no-new-privileges=true`, and a read-only mount.
