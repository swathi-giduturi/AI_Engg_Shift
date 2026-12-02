Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.7 Guided lab — release, break and roll back an agent service

**What you build:** a small agent service and a tool server, packaged as containers. In Part A you release three versions of the agent on your own machine. One is good, one passes its health check but fails on a real request, and one fails its health check. You roll back from each. In Part B (optional) you repeat the key moves on Google Cloud Run, this time with **your real 5.6 MCP server** (streamable HTTP, private) and a hosted agent that calls it.

**The topic outcome is met only by Part B.** The outcome is "deploy an agent and a remote MCP server to a hosted environment and roll back a bad release". Part A runs on your machine and only simulates a hosted rollback. The exercise is a simulator and the debug task is read-only. So if you skip Part B, you have **not** met the outcome. Record that as a gap in your progress files (the completion rule in CLAUDE.md section 5). Part B is optional only in the sense that it needs a cloud account and may cost money.

**Evidence to keep from Part B** (paste into your notes; no secret values): the `gcloud run revisions list` output after each deploy, the status codes from steps B1 and B1b, the `describe` output showing the traffic split, the 20-request counts from B3 and B4, and what B5 printed.

**Time:** Part A about 60 minutes. Part B about 90 to 120 minutes (plus 20 minutes for the optional Step B6b, and 25 minutes for the optional Step B6c, added 2026-11, deepening). Part C (added 2026-11, deepening, offline, no cost) about 30 minutes. Part C sits after Part B in this file, but it needs no cloud account, so you can do it any time after Part A.

**Code quality:** learning prototype, not production.

**Cost and account note — read this first.**

- **Part A (local route) costs nothing and needs no cloud account.** It uses Docker and Docker Compose on your machine, from topic 13.3. It calls no model. The "agent" is a stand-in with no model call. The tool server in Part A is a **plain-HTTP stand-in**, not an MCP server. It keeps the rollback practice free and offline. Part A **simulates** a hosted rollback. It does not equal one: there are no immutable revisions, no traffic split, no secret store and no host-side identity check.
- **Part B (hosted route) is optional, needs a Google Cloud project and may cost money.** The services use almost no compute and the stand-in agent makes no model calls, so the cost should be very small or inside the free tier listed in resources.md (2 million requests per month and so on). The content team could not confirm whether a billing account is required, and did not read current prices. Check the pricing page first. Set the spending alert from 13.6 first. A budget alert is a warning, not a cap.
- **You approve every deploy in Part B, and every public exposure, before it happens.** Every `gcloud run deploy` in Part B uses `--no-allow-unauthenticated`. Do not change that.
- If you later swap in an agent that calls a model, each model call costs money. Keep that out of this lab.

---

## Part A — the local route (Docker Compose)

### Step 0 — Setup

1. Check Docker and Compose work (you used them in 13.3).

   ```bash
   docker --version
   docker compose version
   ```

2. Make a folder `work/` inside this topic folder and go into it.

   ```bash
   mkdir work && cd work
   ```

3. Set one environment variable in your shell. It is a **made-up** token for this lab, not a real secret. It plays the part of a secret: it must never be written into a file or an image.

   ```bash
   export SERVICE_TOKEN="lab-token-$(date +%s)"
   ```

4. Confirm it is set, without printing it.

   ```bash
   python3 -c "import os; print('token set' if os.environ.get('SERVICE_TOKEN') else 'token MISSING')"
   ```

**You should see:** Docker and Compose versions, and `token set`.

**Why:** configuration and secrets come from the environment (13.3, 1.6). Compose will pass the variable into the containers when they start. The images never contain it.

If you open a new terminal later, run the `export` line again. A new token is fine.

### Step 1 — Write the tool server stand-in

Create `mcp_stub.py`. It listens on `0.0.0.0`, reads its port from `PORT`, answers `/health`, and requires a bearer token on its one tool endpoint (the 5.6 idea). It handles `SIGTERM`. It is **not** MCP: it is plain HTTP, so that Part A stays free and small.

```python
import json
import os
import signal
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = os.environ.get("SERVICE_TOKEN", "")
NOTES = [
    {"id": 1, "text": "buy milk"},
    {"id": 2, "text": "book flights"},
    {"id": 3, "text": "milk the schedule"},
]


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            ok = bool(TOKEN)
            self._send(200 if ok else 503, {"status": "ok" if ok else "SERVICE_TOKEN missing"})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/tools/search_notes":
            self._send(404, {"error": "unknown tool"})
            return
        if not TOKEN or self.headers.get("Authorization") != f"Bearer {TOKEN}":
            self._send(401, {"error": "missing or wrong bearer token"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(length) or b"{}")
        query = str(body.get("query", "")).lower()
        self._send(200, {"results": [n for n in NOTES if query in n["text"]]})


def main():
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)

    def stop(signum, frame):
        threading.Thread(target=server.shutdown).start()

    signal.signal(signal.SIGTERM, stop)
    print(f"mcp stub listening on 0.0.0.0:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
```

**You should see:** nothing yet. You only created a file.

**Why each part is there:**

- `0.0.0.0`, not `127.0.0.1`, and the port from `PORT`: the container contract (lesson 3.1).
- The token is read from the environment and never printed or logged.
- `/health` returns `503` when the setting it needs is missing. A health check should be able to say no.
- The `SIGTERM` handler: a host sends `SIGTERM`, then `SIGKILL` 10 seconds later (Cloud Run). The handler lets the server stop cleanly in that window.

### Step 2 — Write the agent stand-in

Create `agent.py`. It has no model call. It reads its settings, checks them in `/health`, and answers `/ask?q=...` by calling a tool.

The build flavour (`FLAVOR`) lets you make bad releases on purpose in step 7 and step 9. In real life the bad code would be a real bug, not a switch.

```python
import json
import os
import signal
import threading
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

FLAVOR = os.environ.get("FLAVOR", "good")
RELEASE = os.environ.get("RELEASE", "unknown")
LOCAL_NOTES = [{"id": 1, "text": "buy milk"}, {"id": 2, "text": "book flights"}]


def required_settings():
    names = ["SERVICE_TOKEN"]
    if FLAVOR == "needs-new-setting":
        names.append("NOTES_REGION")
    return names


def missing_settings():
    return [n for n in required_settings() if not os.environ.get(n)]


def mcp_reachable():
    base = os.environ.get("MCP_SERVER_URL")
    if not base:
        return True  # standalone mode: nothing to reach
    try:
        with urllib.request.urlopen(base.rstrip("/") + "/health", timeout=2) as r:
            return r.status == 200
    except Exception:
        return False


def local_search(query):
    return [n for n in LOCAL_NOTES if query in n["text"]]


LOCAL_TOOLS = {"search_notes": local_search}


def run_tool(query):
    tool_name = "search_note" if FLAVOR == "bad-tool" else "search_notes"  # the planted defect
    base = os.environ.get("MCP_SERVER_URL")
    if not base:
        return LOCAL_TOOLS[tool_name](query)
    req = urllib.request.Request(
        base.rstrip("/") + "/tools/" + tool_name,
        data=json.dumps({"query": query}).encode(),
        headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + os.environ["SERVICE_TOKEN"],
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read())["results"]


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/health":
            missing = missing_settings()
            reachable = mcp_reachable()
            ok = not missing and reachable
            self._send(200 if ok else 503, {
                "release": RELEASE,
                "missing_settings": missing,  # names only, never values
                "mcp_reachable": reachable,
            })
        elif parsed.path == "/ask":
            query = urllib.parse.parse_qs(parsed.query).get("q", [""])[0]
            try:
                notes = run_tool(query)
                self._send(200, {"release": RELEASE, "found": len(notes), "notes": notes})
            except Exception as exc:
                print(f"tool call failed: {type(exc).__name__}", flush=True)
                self._send(502, {"release": RELEASE, "error": "tool call failed"})
        else:
            self._send(404, {"error": "not found"})


def main():
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)

    def stop(signum, frame):
        threading.Thread(target=server.shutdown).start()

    signal.signal(signal.SIGTERM, stop)
    print(f"agent {RELEASE} ({FLAVOR}) listening on 0.0.0.0:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
```

**You should see:** nothing yet.

**Why:**

- `/health` checks two meaningful things: required settings are present, and the tool server answers. It does not call a model (cost, lesson Part 3). It reports setting **names** that are missing, never values.
- `run_tool` is the part a real release can break without breaking `/health`. That is the point of step 7.
- `SERVICE_TOKEN` here stands in for a secret such as `ANTHROPIC_API_KEY`.
- When `MCP_SERVER_URL` is unset, the agent runs standalone with built-in notes. Part A always sets it through Compose.

### Step 3 — Write two Dockerfiles and build release v1

Each service gets its own Dockerfile, so that each image starts its own program with no command override. Both parts of this lab use the same base image and layout as the 13.3 Dockerfiles: `python:3.13-slim`, `ENV PYTHONUNBUFFERED=1` and `WORKDIR /usr/src/app`. As in 13.3, the agent image has no non-root user lines.

Create `Dockerfile.stub`:

```dockerfile
FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app
COPY mcp_stub.py ./
RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app
CMD ["python", "./mcp_stub.py"]
```

Create `Dockerfile.agent`:

```dockerfile
FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app
COPY agent.py ./
ARG FLAVOR=good
ARG RELEASE=dev
ENV FLAVOR=$FLAVOR RELEASE=$RELEASE
CMD ["python", "./agent.py"]
```

Build the tool server image and the first agent release.

```bash
docker build -f Dockerfile.stub -t notes-stub:v1 .
docker build -f Dockerfile.agent -t notes-agent:v1 --build-arg FLAVOR=good --build-arg RELEASE=v1 .
```

**You should see:** two successful builds. `docker images` lists `notes-stub:v1` and `notes-agent:v1`.

**Why:** an image tag names one frozen build. `v1` stays as it is while you build `v2` next to it. That is what makes rollback possible. Each image's own `CMD` starts the right program, so the tool server image runs the tool server and the agent image runs the agent. A host runs the image's `CMD`, and this brief gives no verified flag for overriding it, so the images do not rely on an override. Notice there is no token in either Dockerfile.

### Step 4 — Write the Compose file and start v1

Create `compose.yaml`. The health checks run Python inside the container, because a slim image may not have `curl`. The `test` list form starting with `CMD` is the documented form.

```yaml
services:
  mcp:
    image: notes-stub:v1
    ports:
      - "8000:8000"
    environment:
      SERVICE_TOKEN: ${SERVICE_TOKEN:?set SERVICE_TOKEN first}
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=2)"]
      interval: 5s
      timeout: 3s
      retries: 3
      start_period: 5s

  agent:
    image: notes-agent:${AGENT_TAG:?set AGENT_TAG first}
    ports:
      - "8080:8080"
    depends_on:
      mcp:
        condition: service_healthy
    environment:
      MCP_SERVER_URL: http://mcp:8000
      SERVICE_TOKEN: ${SERVICE_TOKEN:?set SERVICE_TOKEN first}
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8080/health', timeout=2)"]
      interval: 5s
      timeout: 3s
      retries: 3
      start_period: 5s
```

The time values and the `${...}` forms are ours and unverified. If Compose rejects the file, check the Compose docs.

Start release v1:

```bash
AGENT_TAG=v1 docker compose up -d
sleep 15
docker compose ps
```

**You should see:** both services running, and after the wait, a status of `healthy` for both. If a service still says `starting`, wait a few seconds more and run `docker compose ps` again.

**Why:** `depends_on` with `service_healthy` made the agent wait for the tool server's check to pass. `service_started` would only mean "the container is running". The health check passing means the process answers and its settings are present. An urlopen that gets a `503` raises an error, so the check command exits non-zero and the container becomes unhealthy.

### Step 5 — Use the service, and show the private door is closed

1. Ask the agent a question.

   ```bash
   curl -s "http://localhost:8080/ask?q=milk"
   ```

2. Read the agent's health report.

   ```bash
   curl -s -i http://localhost:8080/health
   ```

3. Call the tool server with no token.

   ```bash
   curl -s -i -X POST http://localhost:8000/tools/search_notes -d '{"query":"milk"}'
   ```

**You should see:**

1. A JSON reply with `"release":"v1"`, `"found":2` and two notes (the two that contain "milk").
2. `HTTP/1.0 200` (or similar) with `"missing_settings":[]` and `"mcp_reachable":true`.
3. A `401` with `missing or wrong bearer token`.

**Why:** this is the 5.6 refusal again. On a hosted service there is a second door in front of it, run by the host (Part B).

### Step 6 — Check the secret is not in the image or the logs

```bash
docker image inspect notes-agent:v1 --format '{{.Config.Env}}'
docker compose logs | grep -c "$SERVICE_TOKEN" || true
```

**You should see:** the first command lists `FLAVOR=good`, `RELEASE=v1` and some system variables. There is **no** `SERVICE_TOKEN` entry. The second prints `0`.

**Why:** the token reached the containers only at start time, from your shell. That is the pattern a secret store gives you on a host. The matching count of `0` shows the code never logs it. If you ever see your token in an image or a log, treat the real secret as leaked and rotate it.

### Step 7 — Bad release 1: starts, passes health, fails on a real request

1. Record the good release first. Here the good release is the tag `v1`. Write it down: `last good = v1`.
2. Build the bad release.

   ```bash
   docker build -f Dockerfile.agent -t notes-agent:v2 --build-arg FLAVOR=bad-tool --build-arg RELEASE=v2 .
   ```

3. Release it.

   ```bash
   AGENT_TAG=v2 docker compose up -d
   sleep 15
   docker compose ps
   curl -s -i http://localhost:8080/health
   curl -s -i "http://localhost:8080/ask?q=milk"
   ```

**You should see:** the agent is `healthy`. `/health` says `200` with no missing settings and the tool server reachable. But `/ask` returns `502` with `"error":"tool call failed"` and `"release":"v2"`. The agent log shows `tool call failed: HTTPError`: check it with `docker compose logs agent`.

**Why:** `/health` tests settings and reachability. It does not test the tool call, so the release passes it. A passing health check proves what it tests and nothing more. This is why real releases go out to a small share of traffic first, so that real requests expose this kind of fault.

### Step 8 — Roll back

```bash
AGENT_TAG=v1 docker compose up -d
sleep 15
docker compose ps
curl -s "http://localhost:8080/ask?q=milk"
```

**You should see:** the agent is recreated from `notes-agent:v1`, and `/ask` returns `"release":"v1"` and two notes again.

**Why:** rollback here means "run the earlier image again". The `v1` image never changed. Notice what the rollback did **not** do: it did not undo anything the bad release did, and it did not prove the service is healthy. You proved that yourself by calling `/ask`. Notice too what Compose cannot show you: a share of traffic on each version, and a revision list.

### Step 9 — Bad release 2: fails its health check

1. Build a release that needs a new setting nobody has provided yet.

   ```bash
   docker build -f Dockerfile.agent -t notes-agent:v3 --build-arg FLAVOR=needs-new-setting --build-arg RELEASE=v3 .
   ```

2. Release it, wait, and look.

   ```bash
   AGENT_TAG=v3 docker compose up -d
   sleep 30
   docker compose ps
   curl -s -i http://localhost:8080/health
   ```

**You should see:** the agent is `unhealthy` after the retries run out. `/health` returns `503` with `"missing_settings":["NOTES_REGION"]`.

**Why:** a new release needed a new setting, and the setting was not supplied. A settings change is part of a release (lesson 3.3). The health check caught it because it tests required settings. A bare "is the port open" check (like Cloud Run's default TCP startup probe) would have passed.

3. Fix it by supplying the setting, which is a **configuration change**. Add the line `NOTES_REGION: lab-region` to the `environment` block of the `agent` service in `compose.yaml`, at the same indentation as `MCP_SERVER_URL`.

   Then run:

   ```bash
   AGENT_TAG=v3 docker compose up -d
   sleep 15
   docker compose ps
   ```

**You should see:** the agent healthy again, now on `v3`.

4. Remove the `NOTES_REGION` line you added, and roll back to `v1` so that the file and the running service match the good release.

   ```bash
   AGENT_TAG=v1 docker compose up -d
   ```

### Step 10 — Watch a clean shutdown

```bash
time docker compose stop agent
docker compose logs agent | tail -n 3
```

**You should see:** the stop returns in about a second or two, not after a long wait.

**Why:** the `SIGTERM` handler stops the server at once. Optional: comment out the `signal.signal(...)` line in `agent.py`, rebuild `v1` with the same `docker build -f Dockerfile.agent ...` command from step 3, and run again. Record what you see. Do not guess in advance.

### Step 11 — Clean up Part A

```bash
docker compose down
```

**You should see:** both containers removed. The images stay. Remove them with `docker rmi` if you want the space back.

---

## Part B — the hosted route (optional, Google Cloud Run)

### What Part B proves, and what it does not

The roadmap outcome is: deploy an agent and a remote MCP server to a hosted environment, and roll back a bad release. In Part B you deploy **your real 5.6 MCP server** (streamable HTTP, private) as one Cloud Run service. You deploy a hosted agent as a second service. The agent calls the hosted server. You release, break and roll back the agent.

**This is only partly the full outcome. Read the gaps before you start.**

1. **The agent is a stand-in with no model call.** Your 13.3 agent is a one-shot container that reads `TASK_PROMPT`, calls the model and exits. A Cloud Run service must listen for requests (container contract, lesson 3.1), so that agent cannot run as a service as it is. Part B uses a small HTTP stand-in instead. Deploying a real model-calling agent, with `ANTHROPIC_API_KEY` as a pinned secret, uses the same flags but is **not** exercised here.
2. **The two auth layers are not both used in the main path.** The host's door (IAM, Cloud Run Invoker role) wants an ID token in the `Authorization` header (resources.md fact 25 and 31). Your 5.6 server also checks a static bearer token in the same header. One header cannot carry both. The service-to-service page gives the way out: the `X-Serverless-Authorization` header. "You can use this header if your application already uses the `Authorization` header for custom authorization", and "If you provide both headers, only the `X-Serverless-Authorization` header is checked." So the ID token can go in `X-Serverless-Authorization` and the 5.6 app token can stay in `Authorization`. Steps B0 to B6b take the simpler route: the hosted copy of the server is told to trust the host's door (`TRUST_HOST_AUTH=1`, a content team design, not from the docs). That is acceptable only because the service stays private. It is weaker than the 5.6 check. **The optional Step B6c (added 2026-11, deepening) removes that trust and keeps the 5.6 bearer check behind the IAM door.**
3. **Unverified:** the page quoted above says which header the host checks. It does not say whether Cloud Run passes the `Authorization` header on to your container. Step B2 tests the single-header route, and Step B6c tests the two-header route. If the hosted agent never becomes ready and the server log shows `401`, the header interaction is the cause. Record that as your finding. Do **not** work around it by opening the service to the public.
4. **The sidecar shape is not exercised.** The brief gives no deploy command for a sidecar. You use two separate services with service-to-service authentication (resources.md facts 30 and 31).
5. **The "tool call" is `list_tools`.** The 5.6 client code you practised lists tools. The stand-in agent does the same. A bad release asks for a tool name the server does not offer.

**Do not start this part until all of the following are true.**

- You finished Part A.
- You have your 5.6 `server.py` and `refusal_demo.py`.
- You set the spending alert from 13.6 for your Google Cloud project.
- You read the current pricing and free-tier pages.
- You approve each command below before you run it.

**Transport and path.** Cloud Run's MCP page says it supports streamable HTTP, not stdio. It lists SSE and streamable HTTP as remote transports, but it has no explicit statement that Cloud Run supports SSE (resources.md fact 1). Its client examples use `/sse`. Your 5.6 server serves `/mcp`, so Part B uses `/mcp`. If a call to `/mcp` fails in a way you do not understand, check the current page.

**Sources for the code below.** Every SDK name in Part B comes from resources.md facts 34 to 43 (the `mcp==2.3.0` pin is fact 41). Three calls that your 5.6 files also use are sourced too: the `@mcp.tool()` decorator and `mcp.run("streamable-http")` (fact 55, the SDK deploy page), and `client.list_tools()` with `result.tools` (fact 56, the SDK client transports page). They are marked in the code. If one fails, compare with your own 5.6 files and the current SDK pages.

Upper-case words are placeholders. Replace them with your own values. The commands come from the official pages cited in resources.md facts 44 to 53. Where a command is not in resources.md (installing `gcloud`, creating a project), the step says so.

### Step B0 — Setup and local build

Use one region everywhere. Below, `REGION` is also the Artifact Registry `LOCATION`. `PROJECT_ID` is your project's ID. A **Google Cloud project** is "the fundamental operating unit in the Google Cloud resource hierarchy" (fact 44): your services, secrets, service accounts and bill all live inside one. The project ID is the unique string that names it.

1. Install the `gcloud` CLI and sign in. The brief did not open the install page, so follow the current official install page. Check `gcloud --version`.
2. Choose or create a project, and set a region. The brief has no command for creating a project (fact 44 is the concept page); use the console or the current docs. The deploy may prompt you to enable APIs. The brief lists none, so answer `y` only if you accept that.
3. Create an Artifact Registry repository. It must exist before you deploy (fact 45).

   ```bash
   gcloud artifacts repositories create notes-repo --repository-format=docker --location=REGION
   ```

4. Create two service accounts, `mcp-sa` and `agent-sa` (fact 50). Each email is `NAME@PROJECT_ID.iam.gserviceaccount.com`. Write them down as `MCP_SA_EMAIL` and `AGENT_SA_EMAIL`. In later commands `MCP_SA` and `AGENT_SA` mean these emails.

   ```bash
   gcloud iam service-accounts create mcp-sa --display-name="Notes MCP server"
   gcloud iam service-accounts create agent-sa --display-name="Notes agent"
   ```

5. Create two Secret Manager secrets (fact 47) and give each one version (fact 48). `notes-token` is for the server. `agent-key` stands in for `ANTHROPIC_API_KEY` in the agent. The values must be **new made-up strings**. The `add` command below reads the value from standard input, and Python generates it, so the value is never typed, never in your shell history and never in a file.

   ```bash
   gcloud secrets create notes-token --replication-policy="automatic"
   gcloud secrets create agent-key --replication-policy="automatic"
   python3 -c "import secrets; print(secrets.token_urlsafe(32), end='')" | gcloud secrets versions add notes-token --data-file=-
   python3 -c "import secrets; print(secrets.token_urlsafe(32), end='')" | gcloud secrets versions add agent-key --data-file=-
   ```

   The page names the placeholder `REPLICATION_POLICY` and the brief does not record its allowed values. `automatic` is our choice, not from the docs. Check the page if it is rejected. Cloud Run does not support regional secrets (fact 13). The first version of each secret should be `1`. Check with `gcloud secrets versions list notes-token`. The pages warn that putting the value directly on the command line shows it in the process list (fact 48), which is why the value comes from a pipe.

6. Let each service identity read its own secret (fact 49 and fact 11). The member form `serviceAccount:EMAIL` is from fact 30.

   ```bash
   gcloud secrets add-iam-policy-binding notes-token --member="serviceAccount:MCP_SA_EMAIL" --role="roles/secretmanager.secretAccessor"
   gcloud secrets add-iam-policy-binding agent-key --member="serviceAccount:AGENT_SA_EMAIL" --role="roles/secretmanager.secretAccessor"
   ```

   For you, the deployer, check in the console (IAM page) that you hold `roles/run.admin`, `roles/iam.serviceAccountUser` on both service accounts and `roles/artifactregistry.reader` (fact 6). The brief has no command for this check.

**Build your real server for the host.** Make a folder `real_mcp/` inside `work/`. Put these three files in it.

`real_mcp/server.py` is your 5.6 `server.py` with three changes: an allowed-host list from the environment, an `app` object for `uvicorn` (the 13.3 way), and an optional switch that trusts the host's door. Compare it with your own file and keep your own names where they differ.

Where each SDK name comes from (resources.md): `MCPServer`, `streamable_http_app(transport_security=...)` and `TransportSecuritySettings` are fact 34 and 35. `AccessToken`, `TokenVerifier`, `AuthSettings`, `get_access_token`, `token_verifier=` with `auth=` and `validate_token_resource=True` are facts 36 and 37. `MCPServer` is the 2.x name for `FastMCP` (fact 40). The `@mcp.tool()` decorator and `mcp.run("streamable-http")` are fact 55.

```python
import hmac
import os

from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings
from mcp.server.transport_security import TransportSecuritySettings

RESOURCE = "http://127.0.0.1:8000/mcp"
DEMO_TOKEN = os.getenv("NOTES_DEMO_TOKEN")
if not DEMO_TOKEN:
    raise RuntimeError("NOTES_DEMO_TOKEN is not set. Set it, then start the server.")
# Hosted copy only. Cloud Run's door has already checked the caller's ID token.
# NEVER set this on a public service: it accepts ANY non-empty bearer token.
TRUST_HOST_AUTH = os.getenv("TRUST_HOST_AUTH") == "1"


class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if TRUST_HOST_AUTH and token:
            return AccessToken(token=token, client_id="cloud-run-caller",
                               scopes=["notes:read"], resource=RESOURCE)
        if not hmac.compare_digest(token.encode(), DEMO_TOKEN.encode()):
            return None
        return AccessToken(token=token, client_id="alice",
                           scopes=["notes:read"], resource=RESOURCE)


mcp = MCPServer(
    "Notes",
    token_verifier=StaticTokenVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["notes:read"],
        validate_token_resource=True,
    ),
)


@mcp.tool()  # resources.md fact 55
def whoami() -> str:
    """Report which OAuth client is calling."""
    token = get_access_token()
    if token is None:
        return "anonymous"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"


hosts = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "localhost").split(",") if h.strip()]
security = TransportSecuritySettings(allowed_hosts=hosts + [h + ":*" for h in hosts])
app = mcp.streamable_http_app(transport_security=security)

if __name__ == "__main__":
    mcp.run("streamable-http")  # resources.md fact 55 (positional form; the keyword form was not seen on the page)
```

`real_mcp/requirements.txt`:

```text
mcp==2.3.0
uvicorn
```

`mcp==2.3.0` is the `info.version` PyPI showed on 2026-11-26 (fact 41), and the migration page's own example pin is `mcp>=2,<3` (fact 40). Newer releases may exist when you read this; the pin keeps the lab repeatable. `uvicorn` is listed because the deploy page runs the app with it (fact 34), but no page in the brief says whether `mcp` already installs it.

`real_mcp/Dockerfile` (the 13.3 server Dockerfile, unchanged; add your `.dockerignore` from 13.3):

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

Which names match 13.3: `uvicorn server:app`, `--host 0.0.0.0`, port 8000, endpoint `/mcp`, and `TransportSecuritySettings(allowed_hosts=[...])` with the bare name and the `:*` form. What differs: the list comes from `ALLOWED_HOSTS`, because the hosted name is not known until the first deploy.

Test it locally first, with the made-up demo token from 5.6:

```bash
export NOTES_DEMO_TOKEN="any-long-random-string-you-make-up"
docker build -t notes-real-mcp:v1 real_mcp
docker run --rm -p 8000:8000 -e NOTES_DEMO_TOKEN -e ALLOWED_HOSTS=localhost,127.0.0.1 notes-real-mcp:v1
```

In a second terminal, run your 5.6 `refusal_demo.py` against it.

**You should see:** the same result as in 5.6: `401` with no token, `401` with a wrong token, and `200` (or a `400` from the hand-written request, which still means authentication passed) with the good token. Stop the container with Ctrl+C.

**Why:** you prove the image works before you spend time on a host. A `421` here means the `Host` allow-list does not contain the name you used (13.3, mistake 4). The `-e NOTES_DEMO_TOKEN` form passes the value from your shell without writing it in a file.

**Build the hosted agent.** Make a folder `hosted_agent/` inside `work/` with three files.

`hosted_agent/hosted_agent.py`: the same shape as your Part A agent (same flavours, same checks), but it reaches the server the 5.6 way, with an ID token from the `google-auth` library (resources.md facts 31 and 42) and the SDK client. The client names `Client`, `streamable_http_client(url, http_client=...)` and `httpx2.AsyncClient(headers=..., timeout=...)` are fact 38. `headers=` goes on the `httpx2` client, not on `streamable_http_client` (fact 39). `client.list_tools()` and `result.tools` are fact 56.

```python
import asyncio
import json
import os
import signal
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import google.auth.transport.requests
import google.oauth2.id_token
import httpx2

from mcp import Client
from mcp.client.streamable_http import streamable_http_client

FLAVOR = os.environ.get("FLAVOR", "good")
RELEASE = os.environ.get("RELEASE", "unknown")


def required_settings():
    names = ["MCP_SERVER_URL", "AGENT_API_KEY"]  # AGENT_API_KEY stands in for ANTHROPIC_API_KEY
    if FLAVOR == "needs-new-setting":
        names.append("NOTES_REGION")
    return names


def missing_settings():
    return [n for n in required_settings() if not os.environ.get(n)]


def get_id_token(audience):
    auth_req = google.auth.transport.requests.Request()
    return google.oauth2.id_token.fetch_id_token(auth_req, audience)


async def _list_tools(base):
    token = get_id_token(base)
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(6.0, read=6.0),
    ) as http_client:
        transport = streamable_http_client(base + "/mcp", http_client=http_client)
        async with Client(transport) as client:
            result = await client.list_tools()  # resources.md fact 56
            return [t.name for t in result.tools]


def list_tools():
    base = os.environ["MCP_SERVER_URL"].rstrip("/")  # the service URL, no path
    return asyncio.run(_list_tools(base))


def mcp_reachable():
    if not os.environ.get("MCP_SERVER_URL"):
        return False
    try:
        list_tools()
        return True
    except Exception as exc:
        print(f"mcp check failed: {type(exc).__name__}", flush=True)
        return False


def run_tool():
    wanted = "whoami_v2" if FLAVOR == "bad-tool" else "whoami"  # the planted defect
    tools = list_tools()
    if wanted not in tools:
        raise LookupError("tool not offered by the server")
    return tools


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path == "/live":
            self._send(200, {"release": RELEASE, "alive": True})  # process only, no network call
        elif path == "/health":
            missing = missing_settings()
            reachable = mcp_reachable()
            ok = not missing and reachable
            self._send(200 if ok else 503, {
                "release": RELEASE,
                "missing_settings": missing,  # names only, never values
                "mcp_reachable": reachable,
            })
        elif path == "/ask":
            try:
                self._send(200, {"release": RELEASE, "tools": run_tool()})
            except Exception as exc:
                print(f"tool call failed: {type(exc).__name__}", flush=True)
                self._send(502, {"release": RELEASE, "error": "tool call failed"})
        else:
            self._send(404, {"error": "not found"})


def main():
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)

    def stop(signum, frame):
        threading.Thread(target=server.shutdown).start()

    signal.signal(signal.SIGTERM, stop)
    print(f"hosted agent {RELEASE} ({FLAVOR}) listening on 0.0.0.0:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
```

`hosted_agent/requirements.txt`:

```text
mcp==2.3.0
google-auth
requests
```

About `requests`: the google-auth user guide says "The recommended HTTP transport is google.auth.transport.requests which uses the Requests library" (fact 43). The `google.auth.transport.requests.Request()` object used above is that transport. Neither page says `pip install requests` in so many words, so listing it is an inference from that sentence. About `httpx2`: the migration page says the 2.x SDK moved from `httpx` to `httpx2` (fact 40). It does not say outright that `pip install mcp` brings `httpx2` in, so if `import httpx2` fails, add it to `requirements.txt` and check the migration page.

`hosted_agent/Dockerfile` (same base image and layout as 13.3, and as Part A):

```dockerfile
FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY hosted_agent.py ./
ARG FLAVOR=good
ARG RELEASE=dev
ENV FLAVOR=$FLAVOR RELEASE=$RELEASE
CMD ["python", "./hosted_agent.py"]
```

Build the three releases:

```bash
docker build -t notes-hosted-agent:v1 --build-arg FLAVOR=good --build-arg RELEASE=v1 hosted_agent
docker build -t notes-hosted-agent:v2 --build-arg FLAVOR=bad-tool --build-arg RELEASE=v2 hosted_agent
docker build -t notes-hosted-agent:v3 --build-arg FLAVOR=needs-new-setting --build-arg RELEASE=v3 hosted_agent
```

You cannot run this agent on your laptop. The ID-token route in the brief works only on Cloud Run (fact 31). That is why Part A uses a different stand-in.

7. Push the four images to your repository (fact 46). First let Docker sign in to the registry, once:

   ```bash
   gcloud auth configure-docker REGION-docker.pkg.dev
   ```

   Then tag and push each image. The image URL is `REGION-docker.pkg.dev/PROJECT_ID/notes-repo/IMAGE:TAG`. The page's push command has no tag; adding the tag here is our choice so that exactly one image is pushed.

   ```bash
   REPO=REGION-docker.pkg.dev/PROJECT_ID/notes-repo
   docker tag notes-real-mcp:v1 $REPO/notes-real-mcp:v1
   docker tag notes-hosted-agent:v1 $REPO/notes-hosted-agent:v1
   docker tag notes-hosted-agent:v2 $REPO/notes-hosted-agent:v2
   docker tag notes-hosted-agent:v3 $REPO/notes-hosted-agent:v3
   docker push $REPO/notes-real-mcp:v1
   docker push $REPO/notes-hosted-agent:v1
   docker push $REPO/notes-hosted-agent:v2
   docker push $REPO/notes-hosted-agent:v3
   ```

   Keep the image URLs: `MCP_IMAGE_URL=$REPO/notes-real-mcp:v1`, `AGENT_V1_URL=$REPO/notes-hosted-agent:v1`, `AGENT_V2_URL=$REPO/notes-hosted-agent:v2`, `AGENT_V3_URL=$REPO/notes-hosted-agent:v3` (written out in full in the commands below). If you build on an Apple Silicon Mac, the brief does not say whether Cloud Run accepts an arm64 image. If the revision will not start, check the container contract page and the build platform.

**You should see:** an image repository with four images, two service accounts, two secrets with versions, and a local test that matches 5.6.

**Why:** these are the pieces from lesson 3.4 and 3.5. Two services each get their own minimal identity. The secrets live in the store, not in the images.

### Step B1 — Deploy your MCP server, closed to the public

```bash
gcloud run deploy notes-mcp \
    --image MCP_IMAGE_URL \
    --port 8000 \
    --region REGION \
    --service-account MCP_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars TRUST_HOST_AUTH=1 \
    --update-secrets=NOTES_DEMO_TOKEN=notes-token:1
```

Note the printed HTTPS URL as `MCP_URL`. Write its host name (the URL without `https://` and without any path) as `MCP_HOSTNAME`. Then call the server with no credentials:

```bash
curl -s -i MCP_URL/mcp
```

**You should see:** the deploy prints a service URL. The unauthenticated call is **refused**. Write down the status code you see. The brief does not state it.

**Why:** the service requires the Cloud Run Invoker role by default, and `--no-allow-unauthenticated` keeps it that way. `--port 8000` matches the port the image listens on. The server listens on `0.0.0.0` (the container contract), so the same image that worked locally works here. The secret is pinned to version `1` (the flag ends in `:1`, not `:latest`), and the 5.6 "fail clearly if the token is missing" rule still holds: if the secret could not be read, the instance would not start.

Now tell the server its own host name. The hosted name was not known until the first deploy. Without it, the `Host` check rejects every request (13.3, mistake 4). This is a configuration change, so it creates a **new revision** (lesson 3.3):

```bash
gcloud run deploy notes-mcp \
    --image MCP_IMAGE_URL \
    --port 8000 \
    --region REGION \
    --service-account MCP_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars ALLOWED_HOSTS=MCP_HOSTNAME \
    --update-secrets=NOTES_DEMO_TOKEN=notes-token:1
```

`--update-env-vars` keeps `TRUST_HOST_AUTH`. Check it with `gcloud run revisions list --service notes-mcp --region REGION`: you should see two revisions.

Finally, let only the agent's identity call the server (resources.md fact 30). This grants one narrow role to one identity. It does not make the service public.

```bash
gcloud run services add-iam-policy-binding notes-mcp \
    --region REGION \
    --member='serviceAccount:AGENT_SA_EMAIL' \
    --role='roles/run.invoker'
```

The `--region` flag is our addition to the docs form. If it is rejected, check the docs.

**You should see:** the command prints the updated policy. The call with no credentials is still refused.

**Why:** this is step 1 of service-to-service authentication. The agent's service account may now invoke the server. Nobody else may.

### Step B1b — Prove the server is still private

`TRUST_HOST_AUTH=1` makes the hosted server accept **any** non-empty bearer token as the client `cloud-run-caller`. The only protection is the host's door. So after the last B1 change, check that the door still holds. Run both calls from a terminal with no Google identity attached to the request (do not add a token from `gcloud`).

```bash
curl -s -o /dev/null -w "%{http_code}\n" MCP_URL/mcp
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer x" MCP_URL/mcp
```

**You should see:** both calls refused by the host, not by your server. Write down both status codes. The brief does not state the code, so your two numbers are the finding. If either call reaches your server (a `200`, or a reply from your MCP code), stop. The service is open. Remove the public access, or delete the service, before you go on.

**Why:** a made-up bearer token is not a valid Google ID token, so the host's IAM check should turn it away before your code runs. If it does not, `TRUST_HOST_AUTH` is protecting nothing. Never set `TRUST_HOST_AUTH` on a public service. Never use `--allow-unauthenticated` with it. Repeat these two calls if you ever change the IAM bindings or redeploy the server.

### Step B2 — Deploy the agent release v1, with configuration, a pinned secret and probes

First note the revisions that exist. On a first deploy there are none.

```bash
gcloud run revisions list --service notes-agent --region REGION
```

The probe flag values use the form on the health checks page (fact 53): `key=value` pairs joined by commas with no spaces. Every deploy below uses these two:

- Startup probe: `httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6`. The lesson's design uses a timeout of 5. We raise it to 8 because this health check makes a network call to the server. Keep both limits: `timeoutSeconds` not above `periodSeconds`, and `failureThreshold` x `periodSeconds` at most 600 (here 60).
- Liveness probe: the same keys and values, but with `httpGet.path=/live`. `/live` is a cheap endpoint that only proves the agent process answers. It makes no network call. Do not point liveness at `/health`: `/health` fetches an ID token and calls the MCP server, so a short outage of the server would make every agent instance fail liveness and be killed (lesson section 7). The startup probe may use `/health` because a failed startup only blocks a release. The page shows the liveness value in the same form as the HTTP startup value. Port 8080 is the agent's port, so these values are for the agent only, not for the MCP server.

The agent listens on 8080, the Cloud Run default, so there is no `--port` flag. Deploy release v1 **with the probes in the first deploy**:

```bash
gcloud run deploy notes-agent \
    --image AGENT_V1_URL \
    --region REGION \
    --service-account AGENT_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
    --update-secrets=AGENT_API_KEY=agent-key:1 \
    --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --revision-suffix v1
```

`MCP_URL` is the service URL with no path. The agent adds `/mcp` itself and uses `MCP_URL` as the ID token audience. Fact 25: the audience must match the receiving service's `*.run.app` URL, unless you use custom audiences. This lab does not use custom audiences. The `KEY=VALUE,KEY=VALUE` form is our assumption (lesson Part 2). If it is rejected, check the env-vars docs.

Then:

```bash
gcloud run revisions list --service notes-agent --region REGION
```

**You should see:** one revision, `notes-agent-v1`, ready and serving 100% of traffic. Write it down now: **`last good = notes-agent-v1`**. This is the revision you roll back to in B4, B6 and the cleanup.

If the deploy fails or the revision never becomes ready, do not change anything yet. Read the logs (fact 52) and look for the status the server returned to the agent:

```bash
gcloud run services logs read notes-agent --limit=20 --project PROJECT_ID
gcloud run services logs read notes-mcp --limit=20 --project PROJECT_ID
```

The agent prints only the exception type (for example `mcp check failed: ...`). The server side shows the status it returned. The statuses mean:

- `421`: the server's `Host` allow-list does not contain `MCP_HOSTNAME`. Re-check `ALLOWED_HOSTS`.
- `403`: the agent's identity lacks the Invoker role on `notes-mcp`. Re-check the binding.
- `401` from the server after the host let the call through: the header interaction in gap 3 above. Stop here, record it as your finding, and do not open the service to the public.

**Why:** `--update-env-vars` adds settings without deleting others. `--revision-suffix` gives the revision a name you recognise. The pinned secret `:1` is read at instance start. The probes are in the first deploy, so the revision you record as good is the same revision you roll back to. A first deploy has no earlier revision, so there is no `--no-traffic` yet. The health check passes only if the agent obtained an ID token and listed the server's tools, which is the real agent-to-server path.

Test the private agent from your machine with the proxy form from the docs:

```bash
gcloud run services proxy notes-agent --region REGION --port=3000
```

In a second terminal:

```bash
curl -s http://localhost:3000/health
curl -s http://localhost:3000/ask
```

Then stop the proxy.

**You should see:** `"release":"v1"`, `"missing_settings":[]` and `"mcp_reachable":true` from `/health`. `/ask` returns `"release":"v1"` and `"tools":["whoami"]`. This is a hosted agent reaching your hosted MCP server. The docs show the proxy for MCP servers. If it does not work for this service, look up how to call a private service.

### Step B3 — Release the bad version gradually

Deploy v2 (`bad-tool`) with no traffic and a test tag. Repeat the probe flags: no page in the brief says whether a new deploy inherits them (resources.md section 8). The env-vars page says only that "Subsequent revisions will also automatically get this configuration setting unless you make explicit updates to change it" (fact 109). It does not say which revision is the base. So this lab repeats every flag and checks the result with `gcloud run revisions describe`.

```bash
gcloud run deploy notes-agent \
    --image AGENT_V2_URL \
    --region REGION \
    --service-account AGENT_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
    --update-secrets=AGENT_API_KEY=agent-key:1 \
    --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --revision-suffix v2 \
    --no-traffic \
    --tag candidate
```

Check the routing, then send 10% to the new revision and call the service repeatedly.

```bash
gcloud run services describe notes-agent --region REGION
gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v2=10
```

Revision names follow the pattern `SERVICE-SUFFIX`. If yours differs, use the names from `gcloud run revisions list`. After the split, run `describe` again and check that the other 90% is on `notes-agent-v1`. The brief shows the `REVISION=PERCENTAGE` form for one revision only. If the remainder is not on v1, look up how to list two revisions in one command.

Start the proxy again (`gcloud run services proxy notes-agent --region REGION --port=3000`), and in a second terminal send about 20 requests and count the `502` replies:

```bash
for i in $(seq 1 20); do curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/ask"; done | sort | uniq -c
```

**You should see:** the revision was created with 0% traffic. After the split, roughly 1 request in 10 returns `502`, the rest `200`. The percentages are statistical, so do not expect exactly 2 of 20.

**Why:** `--no-traffic` created the revision without exposing users. The release still passes its health check (as in step 7), because the server answered, but it asks for a tool the server does not offer, so only real requests expose it. You limited the damage to about 10% of traffic.

### Step B4 — Roll back

```bash
gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v1=100
```

Repeat the 20-request loop. Then inspect the bad revision:

```bash
gcloud run revisions describe notes-agent-v2 --region REGION
```

**You should see:** every reply is `200` with `"release":"v1"`. The `describe` output shows the bad revision still exists, with its own image and settings.

**Why:** rollback only changed routing. Cloud Run did not re-run health checks or verify external dependencies. In-flight requests may still have reached either revision during the shift, so one stray `502` right after the command would not be a surprise. `notes-agent-v1` is the revision you recorded in B2, and it has the probes.

### Step B5 — A release that fails its startup probe

Deploy v3 (`needs-new-setting`) without `--no-traffic` and with your probe settings, and **record what happens**.

```bash
gcloud run deploy notes-agent \
    --image AGENT_V3_URL \
    --region REGION \
    --service-account AGENT_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
    --update-secrets=AGENT_API_KEY=agent-key:1 \
    --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --revision-suffix v3
```

Then run `gcloud run services describe notes-agent --region REGION` and `gcloud run revisions list --service notes-agent --region REGION`.

**You should see:** write down what the deploy printed, whether the revision is ready, and which revision serves traffic. Your answer is the finding. Compare it with Diagram 2 in the lesson.

**Careful:** B4 pinned 100% to `notes-agent-v1`. Splits persist (lesson Part 4). So `notes-agent-v1` will keep the traffic in any case. This step shows you whether the revision becomes ready and what the deploy prints. It does **not** show what a plain deploy does to traffic on an unpinned service. The deploy page says "If the health check fails, the revision will be marked as unhealthy and the traffic won't be routed to it" (resources.md fact 61). It does not say that the previous revision keeps serving. That part is an inference, and the sub-step at the end of B6 (routing no longer pinned) tests it.

### Step B6 — Splits persist

Because step B4 pinned 100% to v1, a later deploy does not take traffic by itself. Prove it: add the missing setting and deploy again.

```bash
gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v1=100
gcloud run deploy notes-agent \
    --image AGENT_V3_URL \
    --region REGION \
    --service-account AGENT_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info,NOTES_REGION=lab-region \
    --update-secrets=AGENT_API_KEY=agent-key:1 \
    --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --revision-suffix v3b \
    --no-traffic
```

Check `describe`: v1 still has 100%. Then return to latest-only routing:

```bash
gcloud run services update-traffic notes-agent --region REGION --to-latest
```

**You should see:** after the deploy, v1 still serves 100%. After `--to-latest`, the newest revision (`v3b`) serves 100%. Call `/ask` through the proxy to confirm.

**Why:** this is the surprise in lesson Part 4. After a rollback, plan to move traffic on purpose.

**Sub-step: a failing deploy on an unpinned service.** Routing is now latest-only and `notes-agent-v3b` (good) serves 100%. Deploy the failing v3 flavour again, with no `--no-traffic` and a new suffix. `--remove-env-vars NOTES_REGION` is applied first (fact 108), so the setting cannot carry over from v3b (fact 109 says later revisions inherit settings, but not which revision is the base).

```bash
gcloud run deploy notes-agent \
    --image AGENT_V3_URL \
    --region REGION \
    --service-account AGENT_SA_EMAIL \
    --no-allow-unauthenticated \
    --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
    --remove-env-vars NOTES_REGION \
    --update-secrets=AGENT_API_KEY=agent-key:1 \
    --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
    --revision-suffix v3c
gcloud run revisions list --service notes-agent --region REGION
gcloud run revisions describe notes-agent-v3c --region REGION
gcloud run services describe notes-agent --region REGION
```

Then start the proxy and call `/ask` a few times. **Record:** what the deploy printed, whether `v3c` is shown as ready, which revision holds the traffic in `describe`, and which `release` value `/ask` returns. If `v3c` turns out ready (the setting was inherited anyway), say so and run `gcloud run revisions describe notes-agent-v3c` to see which variables it has.

**You should see:** the deploy page predicts that a revision that fails its health check gets no traffic. Whether `v3b` keeps serving is the inference under test, so your observation is the finding. Do not claim more than you saw. This closes the proof that lesson section 4 asks for.

Finish by rolling back to the last good revision so the service ends on the good release, and test it:

```bash
gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v1=100
```

### Step B6b — Readiness probe, request timeout and minimum instances (added 2026-11, deepening) (optional)

This step uses lesson sections 3.9 and 3.10. Do it after B6 and before B7, while the services still exist. It may cost a very small amount of money: probes are billed for CPU and memory, and a minimum instance keeps an instance warm. Revert the minimum instance at the end of the step.

1. Add a cheap `/ready` endpoint to `hosted_agent/hosted_agent.py`. Put this branch in `do_GET`, right after the `/live` branch. It checks settings only and makes no network call and no model call. `FORCE_NOT_READY` is a switch for this lab, so that you can make readiness fail on purpose.

   ```python
           elif path == "/ready":
               ok = not missing_settings() and os.environ.get("FORCE_NOT_READY") != "1"
               self._send(200 if ok else 503, {"release": RELEASE, "ready": ok})
   ```

   The line starts with 8 spaces, like the `elif path == "/health":` line it sits beside.

2. Build, tag and push release v4 (the good flavour plus the new endpoint).

   ```bash
   docker build -t notes-hosted-agent:v4 --build-arg FLAVOR=good --build-arg RELEASE=v4 hosted_agent
   docker tag notes-hosted-agent:v4 $REPO/notes-hosted-agent:v4
   docker push $REPO/notes-hosted-agent:v4
   ```

3. Deploy it with all three probes, a 10-minute request timeout, no traffic and a tag. The readiness value uses only keys from the page's own example (`httpGet.path`, `httpGet.port`, `periodSeconds`).

   ```bash
   gcloud run deploy notes-agent \
       --image $REPO/notes-hosted-agent:v4 \
       --region REGION \
       --service-account AGENT_SA_EMAIL \
       --no-allow-unauthenticated \
       --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
       --update-secrets=AGENT_API_KEY=agent-key:1 \
       --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --readiness-probe "httpGet.path=/ready,httpGet.port=8080,periodSeconds=10" \
       --timeout=600 \
       --revision-suffix v4 \
       --no-traffic \
       --tag candidate
   gcloud run revisions describe notes-agent-v4 --region REGION
   ```

   **You should see:** a new revision `notes-agent-v4` with no traffic. The `describe` output lists the three probes and a timeout of 600 seconds. Write down how the readiness probe is shown. If the readiness flag is rejected, check the health checks page: the `--readiness-probe` form comes from that page's example.

   **Which responses count as failure:** the health checks page states the rule: "Any `2XX` or `3XX` response is a success, everything else indicates failure." So `/ready` answering `200` passes, and `/ready` answering `503` fails. A `3XX` would also count as a pass, so a probe path that redirects reports healthy even if the redirect target is broken.

   **Why:** this is the Part 6 command from the lesson, with real endpoints behind it. Liveness stays on `/live` (process only). Readiness checks cheap local settings. Startup keeps the network check because a failed startup only blocks a release.

4. Make readiness fail on purpose. Deploy the same image again with one more setting, as a new revision.

   ```bash
   gcloud run deploy notes-agent \
       --image $REPO/notes-hosted-agent:v4 \
       --region REGION \
       --service-account AGENT_SA_EMAIL \
       --no-allow-unauthenticated \
       --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info,FORCE_NOT_READY=1 \
       --update-secrets=AGENT_API_KEY=agent-key:1 \
       --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --readiness-probe "httpGet.path=/ready,httpGet.port=8080,periodSeconds=10" \
       --timeout=600 \
       --revision-suffix v4b \
       --no-traffic \
       --tag candidate
   gcloud run services logs read notes-agent --limit=20 --project PROJECT_ID
   ```

   **You should see:** the revision is created. With `FORCE_NOT_READY=1`, `/ready` returns `503`. Predict before you look: by the `2XX`/`3XX` rule above, a `503` is a failed readiness check. Record what the logs and `revisions list` show. The docs say a readiness failure stops new traffic to that instance and does not terminate it. They also say Cloud Run can route traffic to a new instance before the first readiness probe completes. The brief does not say what `revisions list` prints for a revision whose readiness fails, so your observation is the finding. Do not claim more than you saw.
   **Why:** a settings-only change is a new revision (lesson 3.3). Readiness is the probe that takes an instance out of rotation without killing it. Compare with liveness, where a failure kills the container.

5. Optional, may cost money: keep one instance warm, look at the setting, then undo it.

   ```bash
   gcloud run services update notes-agent --region REGION --min-instances 1
   gcloud run services describe notes-agent --region REGION
   gcloud run services update notes-agent --region REGION --min-instances 0
   ```

   **You should see:** the describe output shows the minimum. After the third command it is 0 again. The lesson (3.10) says the default is 0 and that a minimum instance avoids a cold start at the price of an idle instance. This lab does not measure cold-start time; the brief gives no number.

6. Point traffic back at the last good revision, so the service ends on the good release.

   ```bash
   gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v1=100
   ```

### Step B6c — Keep the 5.6 bearer check behind the IAM door (added 2026-11, deepening) (optional)

**Goal:** stop trusting the host's door alone. The ID token goes in `X-Serverless-Authorization` (checked by Cloud Run's IAM door). The 5.6 app token goes in `Authorization` (checked by your server). The service-to-service page says: "You can use this header if your application already uses the `Authorization` header for custom authorization", and "If you provide both headers, only the `X-Serverless-Authorization` header is checked." ([service-to-service](https://docs.cloud.google.com/run/docs/authenticating/service-to-service))

The header pair the agent will send:

```text
X-Serverless-Authorization: Bearer <Google ID token, audience = MCP_URL>
Authorization: Bearer <5.6 app token from Secret Manager>
```

**Cost:** a few more revisions and one more image. Very small. **Not run by the content team.** Whether Cloud Run forwards the `Authorization` header to your container is not stated on the page, so this step tests it. If the server answers `401` to the good two-header call, record that as your finding and go to step 7.

**Order matters.** Change the agent first, then the server. The agent from step 3 sends only an ID token in `Authorization`. A server without `TRUST_HOST_AUTH` would refuse it. If you harden the server first, every agent revision from B2 to B6b breaks.

1. Record the server's current good revision. You need it to undo the change.

   ```bash
   gcloud run revisions list --service notes-mcp --region REGION
   ```

   Write down the name of the revision serving traffic: `last good server = ...`.

2. Let the agent identity read the app token secret. The agent will hold the same value the server checks.

   ```bash
   gcloud secrets add-iam-policy-binding notes-token --member="serviceAccount:AGENT_SA_EMAIL" --role="roles/secretmanager.secretAccessor"
   ```

3. In `hosted_agent/hosted_agent.py`, add this function above `_list_tools`, and change the `headers=` argument in `_list_tools` from the literal dict to `build_headers(token)`.

   ```python
   def build_headers(id_token):
       app_token = os.environ.get("APP_TOKEN")
       if not app_token:
           return {"Authorization": f"Bearer {id_token}"}              # B2 behaviour
       if os.environ.get("HEADER_MODE") == "authorization-only":
           return {"Authorization": f"Bearer {app_token}"}             # the failure mode, on purpose
       return {
           "X-Serverless-Authorization": f"Bearer {id_token}",         # the IAM door
           "Authorization": f"Bearer {app_token}",                     # the 5.6 check
       }
   ```

   `APP_TOKEN` is a secret value. Never print it or put it in a log line. `HEADER_MODE=authorization-only` is a switch for this lab: it sends the app token in `Authorization` and no ID token at all.

4. Build, tag and push release v5, then deploy it with the secret pinned as a second variable, no traffic and a tag. The `--update-secrets` form with two comma-separated pairs is our assumption. If it is rejected, check the secrets page.

   ```bash
   docker build -t notes-hosted-agent:v5 --build-arg FLAVOR=good --build-arg RELEASE=v5 hosted_agent
   docker tag notes-hosted-agent:v5 $REPO/notes-hosted-agent:v5
   docker push $REPO/notes-hosted-agent:v5
   gcloud run deploy notes-agent \
       --image $REPO/notes-hosted-agent:v5 \
       --region REGION \
       --service-account AGENT_SA_EMAIL \
       --no-allow-unauthenticated \
       --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info \
       --remove-env-vars FORCE_NOT_READY \
       --update-secrets=AGENT_API_KEY=agent-key:1,APP_TOKEN=notes-token:1 \
       --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --revision-suffix v5 \
       --no-traffic \
       --tag candidate
   gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v5=100
   ```

   `--remove-env-vars FORCE_NOT_READY` is a precaution if you did Step B6b. **Unverified content team inference:** `--update-env-vars` may start from the most recently created revision (v4b, which has `FORCE_NOT_READY=1`), even though it receives no traffic. No page in the brief says which revision is the base (fact 109, resources.md section 8). The env-vars page only says that later revisions get a setting unless you change it. Whether the `/ready` probe is inherited is also unconfirmed, and this command does not set `--readiness-probe`. If you skipped B6b and gcloud rejects removing a variable that is not set (not verified), drop the flag from this command and from step 7.

   **Check it yourself.** After the deploy, run `gcloud run revisions describe notes-agent-v5 --region REGION`. Look for a leftover `FORCE_NOT_READY` variable and for a readiness probe you did not set. Write down what you find. If either is there, redeploy with `--remove-env-vars` for the variable and with explicit probe flags, and record that as your finding.

   **You should see:** the revision `notes-agent-v5` ready. The server still has `TRUST_HOST_AUTH=1`, so it accepts any non-empty bearer value, and v5 works against it. This proves the agent change on its own.

5. Now harden the server. Remove the trust switch. This is a configuration change, so it is a new revision of `notes-mcp`.

   ```bash
   gcloud run deploy notes-mcp \
       --image MCP_IMAGE_URL \
       --port 8000 \
       --region REGION \
       --service-account MCP_SA_EMAIL \
       --no-allow-unauthenticated \
       --remove-env-vars TRUST_HOST_AUTH \
       --update-secrets=NOTES_DEMO_TOKEN=notes-token:1
   gcloud run revisions list --service notes-mcp --region REGION
   ```

   `ALLOWED_HOSTS` stays, because `--update-env-vars` and `--remove-env-vars` only touch the names you give. Check that with `gcloud run services describe notes-mcp --region REGION`.

6. Test through the proxy (`gcloud run services proxy notes-agent --region REGION --port=3000`):

   ```bash
   curl -s -i http://localhost:3000/health
   curl -s -i http://localhost:3000/ask
   ```

   **You should see:** `200`, `"mcp_reachable":true`, and `"tools":["whoami"]`. Now the server verified the app token itself: `whoami` would report `alice`, the client id from the 5.6 verifier, not `cloud-run-caller`. Repeat the two unauthenticated calls from B1b. They must still be refused by the host.

   **Why:** two checks now guard the server. The host checks the ID token in `X-Serverless-Authorization`. Your code checks the app token in `Authorization`. This is the 5.6 design again, behind the host's door.

7. The failure mode. Deploy the same image with the wrong header layout and record the result.

   ```bash
   gcloud run deploy notes-agent \
       --image $REPO/notes-hosted-agent:v5 \
       --region REGION \
       --service-account AGENT_SA_EMAIL \
       --no-allow-unauthenticated \
       --update-env-vars MCP_SERVER_URL=MCP_URL,LOG_LEVEL=info,HEADER_MODE=authorization-only \
       --remove-env-vars FORCE_NOT_READY \
       --update-secrets=AGENT_API_KEY=agent-key:1,APP_TOKEN=notes-token:1 \
       --startup-probe "httpGet.path=/health,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --liveness-probe "httpGet.path=/live,httpGet.port=8080,periodSeconds=10,timeoutSeconds=8,failureThreshold=6" \
       --revision-suffix v5b \
       --no-traffic \
       --tag candidate
   ```

   Look at the revision and the logs of both services. **Expected, to be confirmed by you:** the host's door refuses the call, because `Authorization` holds an app token and not a Google ID token, and no `X-Serverless-Authorization` is sent. Your server's log shows no request. The agent log shows only the exception type. Write down what the revision status and logs show. Do not claim more than you saw.

   **Why:** the two tokens need two headers. An app token in `Authorization` alone does not satisfy the IAM door, and an ID token in `Authorization` alone does not satisfy your server. Putting both in one header is the mistake this step shows.

8. Undo. Point traffic back at v5, then restore the state the rest of the lab expects. The v1 agent sends only an ID token in `Authorization`, so it works only against a server that trusts the host. Roll the server back first, then the agent.

   ```bash
   gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v5=100
   gcloud run services update-traffic notes-mcp --region REGION --to-revisions LAST_GOOD_SERVER_REVISION=100
   gcloud run services update-traffic notes-agent --region REGION --to-revisions notes-agent-v1=100
   ```

   Run the B1b calls once more. Both must still be refused by the host. If you want to keep the hardened server, skip the last two commands and stay on v5.

   **Why:** a rollback of one service can strand the other when two services share a header contract. Change the callers first, then the callee, and roll back in the opposite order. This is the expand, migrate, contract idea from lesson 3.12.

### Step B7 — Clean up (do not skip)

1. Remove the test tag:

   ```bash
   gcloud run services update-traffic notes-agent --region REGION --remove-tags candidate
   ```

2. Delete both services (fact 51), then list to confirm none remain:

   ```bash
   gcloud run services delete notes-agent --region REGION
   gcloud run services delete notes-mcp --region REGION
   gcloud run services list
   ```

3. Delete the secrets, the service accounts and the Artifact Registry repository if you do not need them. The brief did not open the delete commands for these, so use the console or the current docs for each. Keep your spending alert on.
4. Confirm in the console that no services remain.

---

## Part C — offline decision labs (added 2026-11, deepening)

**Cost:** none. No account, no Docker, no model calls. Plain Python 3, standard library only. **Time:** about 30 minutes.

These five small scripts practise the decisions in lesson sections 3.9 to 3.15. They are **stand-in models** written by the content team. They are not Cloud Run. The Cloud Run facts they rest on are in the lesson. Where a script counts something in a way the docs do not describe, the step says so. Learning prototype. Not run by the content team: the expected output was worked out by hand. If a line differs, re-read the code before you doubt the lesson.

Make a folder `part_c/` inside `work/` and go into it.

### Step C1 — Readiness takes an instance out of rotation, liveness kills it

Create `probes.py`.

```python
def readiness(results, failure_threshold=3, success_threshold=2):
    """One state per probe tick. Our model: N failures in a row take the
    instance out of rotation; M successes in a row put it back."""
    serving, fails, oks, states = True, 0, 0, []
    for ok in results:
        fails, oks = (0, oks + 1) if ok else (fails + 1, 0)
        if serving and fails >= failure_threshold:
            serving = False
        elif not serving and oks >= success_threshold:
            serving = True
        states.append("serving" if serving else "out of rotation")
    return states


def liveness_kill_tick(results, failure_threshold=3):
    """Tick at which the host would kill the container, or None."""
    fails = 0
    for tick, ok in enumerate(results, start=1):
        fails = 0 if ok else fails + 1
        if fails >= failure_threshold:
            return tick
    return None


results = [True, False, False, False, True, False, True, True, True]
for tick, state in enumerate(readiness(results), start=1):
    print(f"tick {tick}: {state}")
print("liveness kill tick:", liveness_kill_tick(results))

outage = [True, True, False, False, False, False]  # a downstream service goes down at tick 3
kill = liveness_kill_tick(outage)
print(f"outage, liveness on dependency: every instance killed at tick {kill}")
print(f"outage, readiness on dependency: last state = {readiness(outage)[-1]}, not killed")
```

Run it: `python3 probes.py`.

**You should see:**

```text
tick 1: serving
tick 2: serving
tick 3: serving
tick 4: out of rotation
tick 5: out of rotation
tick 6: out of rotation
tick 7: out of rotation
tick 8: serving
tick 9: serving
liveness kill tick: 4
outage, liveness on dependency: every instance killed at tick 5
outage, readiness on dependency: last state = out of rotation, not killed
```

**Why:** the defaults come from the lesson: `failureThreshold` 3 and, for readiness only, `successThreshold` 2. At tick 5 the instance has one good check, which is not enough, so it stays out until tick 8 (two good checks in a row). The docs say a readiness failure past the threshold stops new traffic and does not terminate the instance. They do not give the exact counting rule, so the loop is our model. The last two lines are the failure mode of lesson mistake 16: if liveness depends on a downstream service, a downstream outage kills **every** instance at once. Readiness takes them out of rotation and leaves them alive to recover.

**Try:** change `success_threshold` to 1 and predict the new ticks before you run it.

### Step C2 — An automated rollback rule needs a minimum request count

Create `gate.py`.

```python
def decide(requests, errors, min_requests=50, max_error_rate=0.05):
    if requests < min_requests:
        return "wait"          # a quiet service looks healthy only because it is quiet
    return "rollback" if errors / requests > max_error_rate else "promote"


windows = [(10, 0), (10, 5), (40, 4), (100, 3), (200, 30)]
for requests, errors in windows:
    print(f"{requests:>4} requests, {errors:>3} errors -> {decide(requests, errors)}")
```

Run it: `python3 gate.py`.

**You should see:**

```text
  10 requests,   0 errors -> wait
  10 requests,   5 errors -> wait
  40 requests,   4 errors -> wait
 100 requests,   3 errors -> promote
 200 requests,  30 errors -> rollback
```

**Why:** Cloud Run itself has no automatic rollback; Cloud Deploy automation does (the `repairRolloutRule` in lesson 3.15). A script like this one is the team-built alternative (lesson 3.15). Without `min_requests`, the first window (10 requests, 0 errors) would be called healthy and promoted. In a real script, "rollback" would run `update-traffic --to-revisions PREV=100` and "promote" would move the next percentage. For a documented example of automated criteria, read the ECS circuit breaker in lesson section 7.

**Try:** the 10-percent canary only receives about 10% of traffic. If the whole service gets 400 requests in a window, how many reach the canary? Is `min_requests=50` ever reached? Change a number and say what you would measure on your own service.

### Step C3 — MCP sessions held in instance memory

Create `sessions.py`. Two instances take turns (round robin) in front of one client.

```python
import itertools


class Instance:
    def __init__(self, name, store, ids, stateless=False):
        self.name, self.store, self.ids, self.stateless = name, store, ids, stateless

    def handle(self, session_id, method):
        if self.stateless:
            return 200, None            # needs nothing remembered
        if method == "initialize":
            sid = f"sess-{next(self.ids)}"
            self.store[sid] = {"calls": 0}
            return 200, sid
        if session_id not in self.store:
            return 404, None            # the spec's answer for an unknown session id
        self.store[session_id]["calls"] += 1
        return 200, session_id


def run(label, shared, stateless=False):
    ids = itertools.count(1)
    common = {}
    a = Instance("A", common if shared else {}, ids, stateless)
    b = Instance("B", common if shared else {}, ids, stateless)
    route = itertools.cycle([a, b])
    sid, statuses = None, []
    for method in ["initialize", "tools/call", "tools/call", "tools/call"]:
        status, got = next(route).handle(sid, method)
        statuses.append(status)
        if method == "initialize":
            sid = got
    print(f"{label}: {statuses}")


run("per-instance memory", shared=False)
run("shared external store", shared=True)
run("stateless server", shared=False, stateless=True)
```

Run it: `python3 sessions.py`.

**You should see:**

```text
per-instance memory: [200, 404, 200, 404]
shared external store: [200, 200, 200, 200]
stateless server: [200, 200, 200, 200]
```

**Why:** the session lives where `initialize` landed. A follow-up that reaches the other instance gets `404`. That is the legacy-era behaviour the Python SDK page describes ("a follow-up that reaches a different worker gets a 404"). Cloud Run's session affinity is best effort, so you cannot rely on it. The MCP spec says a client must start a new session with a fresh `InitializeRequest` when it gets a `404`. But in this round-robin model a re-initialize alone does not restore anything: it lands on one instance and the next call may land on the other. Making the server stateless, or keeping state in a shared store, does.

**Try:** extend `run` so that the client re-initializes once on a `404` and resends the call. Predict the statuses first. The result shows why "the client will re-initialize" is not a design.

### Step C4 — What a traffic rollback restores, and what it does not

Create `rollback_scope.py`.

```python
revisions = {
    "agent-v1": {"digest": "sha256:aaa", "env": {"MODEL_ID": "claude-sonnet-5-5"}, "secret": ("agent-key", "1")},
    "agent-v2": {"digest": "sha256:aaa", "env": {"MODEL_ID": "claude-haiku-5-5"}, "secret": ("agent-key", "2")},
}
external_prompt = {"text": "careful notes assistant"}   # lives OUTSIDE the revision
traffic = {"agent-v1": 100}


def show(label):
    rev = revisions[max(traffic, key=traffic.get)]
    name, version = rev["secret"]
    print(f"{label}: model={rev['env']['MODEL_ID']} secret={name}:{version} prompt={external_prompt['text']!r}")


show("before release")
external_prompt["text"] = "terse notes assistant"       # release 2 also edits the prompt store
traffic = {"agent-v2": 100}
show("after release v2")
traffic = {"agent-v1": 100}                              # the rollback: routing only
show("after rollback")
```

Run it: `python3 rollback_scope.py`.

**You should see:**

```text
before release: model=claude-sonnet-5-5 secret=agent-key:1 prompt='careful notes assistant'
after release v2: model=claude-haiku-5-5 secret=agent-key:2 prompt='terse notes assistant'
after rollback: model=claude-sonnet-5-5 secret=agent-key:1 prompt='terse notes assistant'
```

**Why:** the model ID (an env var) and the pinned secret version belong to the revision, so the traffic switch restores both (lesson 3.12; the secret point is a deduction, not stated on the env-var page). The prompt was fetched from a store outside the revision, so the rollback leaves the new prompt in place. The lesson found no documented way to roll back prompt text, which is why it says to ship the prompt in the image or the env. Model IDs are pinned snapshots, so putting the exact ID in the revision pins the model too.

**Try:** move the prompt into each revision's `env` (a new key `PROMPT_FILE`, for example) and run again. The last line should now show the old prompt.

### Step C5 — Lint a deploy workflow

Create `deploy.yml` with the lesson's Part 7 workflow (the one with `no_traffic: true`), and create `workflow_lint.py`.

```python
import sys

REQUIRED = [
    ("id-token: 'write'", "the job cannot request an OIDC token, so Workload Identity Federation cannot work"),
    ("workload_identity_provider:", "no federation provider is named"),
    ("no_traffic: true", "the deploy would send traffic at once, with no gate"),
]

text = open(sys.argv[1]).read()
problems = 0
for needle, why in REQUIRED:
    if needle in text:
        print("PASS", needle)
    else:
        problems += 1
        print("FAIL", needle, "-", why)
print("OK" if problems == 0 else f"{problems} problem(s)")
sys.exit(1 if problems else 0)
```

Run it: `python3 workflow_lint.py deploy.yml`. Then delete the `id-token: 'write'` line from a copy and run it on the copy.

**You should see:** for the full file:

```text
PASS id-token: 'write'
PASS workload_identity_provider:
PASS no_traffic: true
OK
```

For the copy without the `id-token` line, the first line becomes `FAIL id-token: 'write' - the job cannot request an OIDC token, so Workload Identity Federation cannot work`, the last line is `1 problem(s)`, and the exit code is 1.

**Why:** a text check cannot prove a workflow is safe. It only catches the cheap omissions from lesson mistake 23 and section 3.14. It does not check the attribute condition on the pool (that lives in the `gcloud` setup, not in the workflow file), and it does not run the deploy. Real review is still needed. Never put a key file or a real secret in the workflow or the repository.

---

## Lab checklist

Tick each one before you move to `exercise.md`. **Hard gate:** topic 13.7 is not complete until Part B is done. Part A alone does not meet the topic outcome (deploy to a hosted environment and roll back). If you skip Part B, record Part B as a pending exercise in your progress file and do not mark 13.7 complete.

- [ ] I saw the agent become healthy, then unhealthy, from `docker compose ps`.
- [ ] I saw a release pass its health check and still fail on a request (v2).
- [ ] I rolled back and tested the result myself.
- [ ] I saw a release fail its health check because a setting was missing (v3).
- [ ] I confirmed the token is in neither the image nor the logs.
- [ ] (Part B) My real 5.6 server image passed the local `refusal_demo.py` check before I deployed it.
- [ ] (Part B) I saw the private MCP server refuse an unauthenticated call, and wrote down the status code.
- [ ] (Part B) After the final B1 change I called the server with no token and with `Bearer x`, and both were refused by the host. I wrote down both status codes.
- [ ] (Part B) I saw the hosted agent reach the hosted MCP server, or I recorded exactly where it stopped (421, 403 or 401).
- [ ] (Part B) I recorded `last good = notes-agent-v1` before the bad release, and rolled back to that same name.
- [ ] (Part B) I recorded what Cloud Run did when v3 failed its startup probe.
- [ ] (Part B) I can state the gaps: stand-in agent with no model call, sidecar not tried, and (unless I did the optional Step B6c) host door trusted instead of the 5.6 token check. If I did B6c, I can say which header carries the ID token (`X-Serverless-Authorization`), which carries the 5.6 token (`Authorization`), and that only the former is checked by the host when both are present.
- [ ] (Part B) I deleted the services and the tag.
- [ ] (Part C, added 2026-11) I ran `probes.py` and can say why liveness must not depend on a downstream service.
- [ ] (Part C) I ran `gate.py` and can say why an automated rollback rule needs a minimum request count.
- [ ] (Part C) I ran `sessions.py` and can say why a session held in instance memory fails across instances.
- [ ] (Part C) I ran `rollback_scope.py` and can name what a traffic rollback restores and what it does not.
- [ ] (Part C) I ran `workflow_lint.py` on a good and a broken workflow.
- [ ] (Part B, optional) I added `/ready`, deployed it with a readiness probe and a `--timeout`, and recorded what I saw. I set `--min-instances` back to 0.
- [ ] (Part B, optional, added 2026-11) I did Step B6c: the agent sent the ID token in `X-Serverless-Authorization` and the app token in `Authorization`, the server (without `TRUST_HOST_AUTH`) still answered, and I recorded what the `authorization-only` variant did.
- [ ] I kept the Part B evidence (revision lists, status codes, 20-request counts). If I skipped Part B, I recorded in my progress file that the outcome "deploy to a hosted environment and roll back" is **not yet met**.
