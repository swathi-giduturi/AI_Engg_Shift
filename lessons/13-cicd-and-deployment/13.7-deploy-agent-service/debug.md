# 13.7 Debug task — four faults in a deployment

**Time:** 30 to 45 minutes. **Cost:** none. You read and reason. You do not need a cloud account. If you have Docker, you can run `server.py` in a container to check your findings, but that is optional.

## The situation

A teammate wrote a small agent service and two scripts that deploy it to Cloud Run. It looks right. It has four faults (the fourth was added 2026-11, deepening). They are independent: fixing one does not fix another.

The service has a tool-server URL in `MCP_SERVER_URL`. The team set up a startup probe on the Cloud Run service with `httpGet.path` set to `/health`. The API key stays in Secret Manager and is not in these files.

## The code

`server.py`

```python
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

MCP_SERVER_URL = os.environ.get("MCP_SERVER_URL")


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
            self._send(200, {"status": "ok"})
        elif self.path.startswith("/ask"):
            if not MCP_SERVER_URL:
                self._send(500, {"error": "MCP_SERVER_URL is not set"})
                return
            self._send(200, {"answer": "found 2 notes", "tools_at": MCP_SERVER_URL})
        else:
            self._send(404, {"error": "not found"})


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 8000), Handler)
    print("listening on 127.0.0.1:8000", flush=True)
    server.serve_forever()
```

`deploy.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail

: "${REGION:?set REGION}"
: "${AGENT_IMAGE_URL:?set AGENT_IMAGE_URL}"
: "${AGENT_SA:?set AGENT_SA}"
: "${MCP_URL:?set MCP_URL}"

# Release 1: first deploy of the agent service.
gcloud run deploy notes-agent \
    --image "$AGENT_IMAGE_URL" \
    --region "$REGION" \
    --service-account "$AGENT_SA" \
    --no-allow-unauthenticated \
    --set-env-vars "MCP_SERVER_URL=$MCP_URL,LOG_LEVEL=info" \
    --update-secrets=ANTHROPIC_API_KEY=notes-api-key:1

# Release 2: turn on debug logging.
gcloud run deploy notes-agent \
    --image "$AGENT_IMAGE_URL" \
    --region "$REGION" \
    --service-account "$AGENT_SA" \
    --no-allow-unauthenticated \
    --set-env-vars "LOG_LEVEL=debug" \
    --update-secrets=ANTHROPIC_API_KEY=notes-api-key:1
```

`long_runs.sh` (added 2026-11, deepening). A second script, for the same service some weeks later. Assume the service already has `MCP_SERVER_URL` set and works. Some agent runs now take up to 12 minutes (720 seconds), because the agent makes many tool calls in a loop.

```bash
#!/usr/bin/env bash
set -euo pipefail

: "${REGION:?set REGION}"
: "${AGENT_IMAGE_URL:?set AGENT_IMAGE_URL}"
: "${AGENT_SA:?set AGENT_SA}"

# Release 3: allow long agent runs.
gcloud run deploy notes-agent \
    --image "$AGENT_IMAGE_URL" \
    --region "$REGION" \
    --service-account "$AGENT_SA" \
    --no-allow-unauthenticated \
    --update-env-vars "LOG_LEVEL=info" \
    --update-secrets=ANTHROPIC_API_KEY=notes-api-key:1 \
    --timeout=600
```

## Symptoms

Only symptoms are listed here. Finding the causes is your job.

1. **The container works on the laptop and not on the host.** With `python server.py` on your laptop, `curl http://localhost:8000/health` returns `{"status": "ok"}`. In a container started with the port published, the same request from the host cannot connect. On Cloud Run, the new revision never becomes ready.
2. **A small settings change broke the agent.** Release 1 worked. After release 2, which only changed the log level, every `/ask` call returns `500` with `MCP_SERVER_URL is not set`. Nobody touched that setting.
3. **A broken revision was marked ready.** During a different release, the team shipped a revision with a missing setting and an unreachable tool server. The startup probe passed, the revision received traffic, and only users noticed. The probe never failed at any point.
4. **Long runs fail for the caller but not for the service.** After release 3, runs that take more than about 10 minutes return an HTTP `504` to the caller. Short runs are fine. The service logs for those same runs show the agent loop still going after the caller has already received the error, and the model calls keep being made.

## Your task

For each symptom:

1. Say which line or lines cause it.
2. Say which lesson idea it breaks.
3. Write the corrected code or command.
4. Say how you would prove the fix works.

Then answer: after symptom 2 is live, what is the fastest safe action to restore service, and what would you check afterwards?

## Rules

- Do not change anything that is not at fault. Four faults, no more.
- Do not put a real secret in any file. Use the placeholders as they are.
- Write your answers before you open `solution.md`.
