# 13.3 Quiz — self-check

Ten questions, easy to hard. Answer on paper first, then check the answers at the end. Score 8 or more to move on; otherwise re-read the sections named in the answers. Seven more questions (11 to 17) were added in 2026-11 for the deepened lesson; they have their own pass mark below question 10.

---

**1.** What is the name of the Compose file, and what single command builds, creates and starts every service in it?

**2.** Your agent container needs to reach the MCP server in the container of the Compose service `mcp`. What host name does the URL use, and why not the container's IP address?

**3.** A service has `ports: - "9000:8000"`. Another container in the same Compose project wants to call it. Which port does it use?

**4.** Your agent config from topic 6.2 had `{"command": "python", "args": ["server.py"]}`. Why can that not work when the server is in its own container, and what does the entry change to?

**5.** What is the difference between `${VAR:-default}` and `${VAR:?error}`? Which one suits `ANTHROPIC_API_KEY`, and why?

**6.** `ANTHROPIC_API_KEY` is set in your shell. The `agent` service has no `environment:` entry for it. Does the container see the key? What is the rule?

**7.** Compose reports your `mcp` container as running, yet the agent's first run fails to use the server, and a second run a moment later works. What is the likely missing piece, and what exactly do you add? Also say why a `pending` status alone does not prove this.

**8.** Your server logs show a reply of `421 Misdirected Request` to a request from the agent. Name the cause and the fix. Then name what you would see (and where) if instead the `CMD` had no `--host` flag.

**9.** The same variable `LOG_LEVEL` is set four ways: `ENV LOG_LEVEL=a` in the image; `env_file` with `LOG_LEVEL=b`; `environment: LOG_LEVEL: c` in the file; and `LOG_LEVEL=d` in your shell used for interpolation (`LOG_LEVEL: "${LOG_LEVEL}"`). Which wins? What if you also run `docker compose run -e LOG_LEVEL=e agent`?

**10.** Your healthcheck connects to `127.0.0.1:8000` from inside the `mcp` container and passes, but the agent cannot connect. Explain how both can be true. Then explain why a failed MCP connection might not raise an error in the agent, and what your entrypoint should do about it.

---

## Added questions 11 to 17 (added 2026-11, deepening)

Answer these after sections 3.11 to 3.22 of the lesson. Score 5 of 7 or more to move on.

**11.** Your Dockerfile has `COPY . .` and then `RUN pip install -r requirements.txt`. You change one line of `server.py` and rebuild. What happens to the install step, why, and what is the fix?

**12.** A teammate writes `ARG ANTHROPIC_API_KEY` in a Dockerfile so that a build step can use it. What is wrong, how can you see it, and what is the documented way to give a build step a secret?

**13.** The `mcp` Dockerfile ends with `CMD uvicorn server:app --host 0.0.0.0 --port 8000`. You run `docker compose stop mcp`. What does the lesson predict happens, second by second, and name two ways to fix it.

**14.** The base file has `ports: ["9000:8000"]` on a service. An override file has `ports: ["9100:8000"]` for the same service. What does `docker compose -f compose.yaml -f override.yaml config` show for `ports`? What would it show for `environment` if both files set `LOG_LEVEL`? How do you avoid the first problem?

**15.** A healthcheck command exits with code 2. What does Docker make of that? State the two codes that are safe to use. If you leave out `interval`, `timeout`, `retries` and `start_period` in Compose, which values apply?

**16.** You mount a Compose secret at `/run/secrets/anthropic_key` and set `ANTHROPIC_API_KEY_FILE=/run/secrets/anthropic_key` on the agent. The agent reports no credentials. Explain why, and name the three options the lesson gives, in the order of how much it can vouch for them.

**17.** Name the Compose attribute for each of these: `--read-only`, `--cap-drop ALL`, `--pids-limit`, `--tmpfs /tmp`, `--user 1000:1000`. You add `read_only: true` and a non-root `user` to the agent and it fails when it first writes. What do you do, and what does the lesson say it cannot confirm?

---

## Answers

**1.** `compose.yaml`, in the project directory. `docker compose up` (add `-d` to run in the background). (Lesson 3.2, 3.3.)

**2.** The service name, `mcp`. Each service registers its name with the internal DNS server, and a container's IP changes when it is recreated. (3.4.)

**3.** 8000, the container port. The host port 9000 is only for access from outside the Compose network. (3.5.)

**4.** With stdio, the client launches the server as its own subprocess, and it cannot start a program in another container. The server must use Streamable HTTP, and the agent's entry becomes `{"type": "http", "url": "http://mcp:8000/mcp"}`. (3.6, mistake 1.)

**5.** `:-default` substitutes a default when the variable is unset or empty and keeps going. `:?error` stops with an error when it is unset or empty. Use `:?` for the key: a missing key then fails at `docker compose up`, not in the middle of a run. (3.8.)

**6.** No. A container's environment is not set until there is an explicit entry in the service configuration. Add the entry, for example `ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?...}"`. (3.8, mistake 8.)

**7.** Compose waits only until a container is running, not ready. Add a `healthcheck` to `mcp`, and `depends_on: mcp: condition: service_healthy` under the agent. This is the likely cause, not a certainty: the Agent SDK MCP page says `pending` can also mean the server is still connecting or its tool list came from a cache, so do not treat `pending` as a failure on its own. (3.9, mistake 6.)

**8.** The server's default Host check accepts only `127.0.0.1`, `localhost` and `[::1]` with a port, and the agent sends `Host: mcp:8000`. Fix: `TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])` passed to `streamable_http_app`. Without `--host 0.0.0.0`, uvicorn binds `127.0.0.1`, so the server's logs show no request at all and the agent sees a refused connection (exact error text unconfirmed in the lesson). The uvicorn startup line would also show `127.0.0.1`. (3.7, mistakes 3 and 4.)

**9.** The shell-interpolated value `d` wins over `environment` (`c`), which beats `env_file` (`b`), which beats the image `ENV` (`a`). `run -e` (`e`) beats all of them. (3.8, mistake 11.)

**10.** Inside the container, `127.0.0.1` is the container itself, so a server bound only to loopback answers its own healthcheck but refuses every other container. The healthcheck proves the port is open, not that other containers can reach it. A failed MCP connection does not throw; Claude may fall back to built-in tools and carry on. The entrypoint should read the `init` message and exit with an error when a status is `failed` or `needs-auth`. (4 step 11, 7, mistake 7.)

**Answers to questions 11 to 17 (added 2026-11, deepening)**

**11.** The install step runs again. A layer is reused only if its instruction and the files it depends on are unchanged, and when one step changes every later step is rebuilt. `COPY . .` changed because `server.py` changed, so the install after it is rebuilt although `requirements.txt` did not change. Fix: `COPY requirements.txt ./`, then the install, then `COPY . .`. (3.12, mistake 16.)

**12.** `ARG` values are visible in `docker history`, and the docs advise against build arguments for secrets (`ENV` is worse: it persists into every container run from the image). Look at `docker history` for the value. The documented way is a secret mount, `RUN --mount=type=secret,id=<name>`, which appears at `/run/secrets/<id>` for that step, built with `docker build --secret id=<name>,src=<file>`. This stack needs no build-time secret; its key is a run-time variable. (3.15, mistake 18.)

**13.** Shell form runs under `/bin/sh -c`, so your program is not PID 1 and does not receive Unix signals. Compose sends `SIGTERM` (the default `stop_signal`) to PID 1, which does not pass it on, waits `stop_grace_period` (10 seconds by default), then sends `SIGKILL`. So the stop takes about 10 seconds and ends in a kill with no clean shutdown. Fixes: use exec form `CMD ["uvicorn", ...]`; or prefix the shell command with `exec`; or set `init: true` (an init process as PID 1 that forwards signals). Any two. (The timing is a prediction from the docs, not a measured result.) (3.18, mistake 17.)

**14.** `ports` is a sequence, and sequences are joined, so both entries appear (9000 and 9100 are both published). The later file does not replace the earlier one. `environment` merges by key, so `LOG_LEVEL` appears once, with the value from the later file. Avoid the first problem by keeping `ports:` out of the base file (and out of the stack until the server has authentication). `docker compose config` prints the merged result so you can check. (3.19, mistake 21.)

**15.** Exit code 2 is reserved; the Dockerfile reference says not to use it. Safe codes: 0 (healthy) and 1 (unhealthy). Compose uses the Dockerfile defaults for keys you omit: `interval` 30s, `timeout` 30s, `start_period` 0s, `retries` 3. The example values on the Compose page (such as `1m30s` and `40s`) are examples, not defaults. (`start_interval` has a default of 5s but needs Docker Engine 25.0 or later.) The Compose page does not define exit codes; the Dockerfile reference does. (3.17.)

**16.** No `*_FILE` variable for the key is documented on the authentication page; `*_FILE` is a convention that some images read, not something Compose or the SDK does. Compose only mounts the file. The three options, most vouched-for first: (1) the `ANTHROPIC_API_KEY` environment variable (simple, with the exposure risk); (2) a proxy outside the container that injects the key, with the agent pointed at it through `ANTHROPIC_BASE_URL` (or `HTTP_PROXY`/`HTTPS_PROXY`); (3) `apiKeyHelper`, documented in general terms but untested here end to end. (3.22, mistake 23.)

**17.** `read_only: true`; `cap_drop: [ALL]`; `pids_limit`; `tmpfs: [/tmp]`; `user: "1000:1000"`. (The Compose spellings are the lesson's mapping from the flags; the page's own `cap_drop` example lists `NET_ADMIN` and `SYS_ADMIN`.) For the failing agent: add one control at a time to find the culprit, then give the failing path a tmpfs or a volume with the right owner, for example `/data:mode=755,uid=1000,gid=1000` for `CLAUDE_CONFIG_DIR`. The lesson cannot confirm which directories a non-root SDK process needs to write to, nor the exact error text; the link to `CLAUDE_CONFIG_DIR` is an inference you confirm by running. (3.16, mistake 19.)
