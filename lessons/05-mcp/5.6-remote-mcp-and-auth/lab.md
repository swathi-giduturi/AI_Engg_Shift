Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.6 Guided lab — the Notes server, from open to protected

**What you build:** the lesson's Notes server. First you run it over HTTP with no protection and see that anyone can call it. Then you add a token check, show three calls (no token, wrong token, good token), read the refusal in detail, and break the settings on purpose so that you recognise each failure later.

**Time:** about 75 to 100 minutes for steps 0 to 12, plus about 45 to 60 minutes for steps 13 to 16 (added 2026-11). Steps 17 to 24 (added 2026-11, deepening) take about 90 to 120 minutes more, and step 24 is optional.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 0 to 11 cost nothing. There is no model call and no cloud account. The server runs on your own machine at `127.0.0.1`, and the token is a string you make up. Step 12 is optional and opens Claude Code. Starting a session and running `/mcp` should use little or nothing, but if you ask Claude a question it uses a small amount of your normal Claude usage. Prices were not checked when this lab was written.

**Cost of steps 13 to 16 (added 2026-11).** Steps 13 to 15 are small offline Python scripts with synthetic data: no cost, no network except your own `127.0.0.1` server in step 14. Step 16 runs MCP Inspector with `npx`, which downloads an npm package. That is free, and it needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. No model call is made. Steps 13-16 use no authorization server. A free local one (Keycloak, Experimental for MCP) is used in optional step 24 (resources.md facts 42-45 and 78).

**Cost of steps 17 to 24 (added 2026-11, deepening).** No model call and no paid service anywhere. Steps 17 and 19 to 23 are offline scripts on synthetic data. Step 17 needs `pip install "pyjwt[crypto]>=2.14"`, which is free. Step 18 runs a second server on your own `127.0.0.1`, port 8030. Step 24 is optional, needs Docker, and runs Keycloak locally at no cost. Every token is a made-up string or is signed with a key generated in the script.

**What is not certain.** The lesson lists several things the docs do not state: the exact status for a token with the wrong `resource`, the exception the SDK client raises on a `401`, and what a hand-written request returns with a good token. (A token that lacks a required scope is documented: the official tutorial says it "gets a `403` challenge" in the Python SDK, resources.md fact 55. Step 10 asks you to confirm it and to record the exact header, which the docs do not show.) In those steps this lab tells you what the spec leads us to expect, and asks you to **write down what you really see**. Keep a file named `observations.md` for this. Topic 5.7 uses those notes.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. Use 3.11 or later. (The SDK installation page says 3.11+, the PyPI page says 3.10+.)

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the MCP SDK and `httpx`.

   ```bash
   pip install "mcp[cli]" httpx
   ```

   If you used `uv` in 5.3, `uv add "mcp[cli]" httpx` inside a `uv` project does the same job. Then put `uv run` in front of each `python` command in this lab.

4. Check the SDK version and the imports.

   ```bash
   pip show mcp
   python -c "import mcp, httpx, httpx2; print('imports ok')"
   ```

5. You need **two terminals** for most of this lab: one runs the server, one runs the clients. Open the second one now, `cd` into `work/` and activate the virtual environment there too.

6. In **both** terminals, set the demo token as you learned in topic 1.6. Make up your own long string. Use the same value in both.

   ```bash
   export NOTES_DEMO_TOKEN="any-long-random-string-you-make-up"
   ```

   This is a made-up value for a server on your own machine. Never use a real password, API key or work token here. Do not write the value into any file.

7. In both terminals, confirm that Python can see it, without printing it.

   ```bash
   python -c "import os; print('token set' if os.environ.get('NOTES_DEMO_TOKEN') else 'token MISSING')"
   ```

**You should see:** Python 3.11 or higher, a `Version:` line that starts with `2.` (2.3.0 was the latest when this was written), `imports ok`, and `token set` in both terminals.

**Why:** this lab uses the v2 names (`MCPServer`, `httpx2`). If `pip show mcp` reports `1.x`, the class names in this lab will not match. `httpx2` comes with `mcp`, so you did not install it yourself. `httpx` is the library from topic 1.5 and is used for the hand-written requests.

---

## Step 1 — Run the server over HTTP with no protection

**Do this.** Create `open_server.py`.

```python
from mcp.server import MCPServer

mcp = MCPServer("Notes")


@mcp.tool()
def whoami() -> str:
    """Report which OAuth client is calling."""
    return "anonymous"


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
```

Start it in terminal 1 and leave it running:

```bash
python open_server.py
```

In terminal 2, create `peek.py`. It sends one hand-written request with **no token**.

```python
import httpx

URL = "http://127.0.0.1:8000/mcp"
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {}}}}
HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list",
}

r = httpx.post(URL, json=BODY, headers=HEADERS, timeout=10.0)
print("status:          ", r.status_code)
print("www-authenticate:", r.headers.get("www-authenticate"))
print("content-type:    ", r.headers.get("content-type"))
print("body:            ", r.text[:400])
```

Run it:

```bash
python peek.py
```

**You should see:** terminal 1 shows that a server is listening on `127.0.0.1` port `8000`. In terminal 2, the status is **not** `401`, and `www-authenticate` is `None`. The expected status is `200`, with a `content-type` of `application/json` or `text/event-stream` and a body that mentions `whoami`. The `200` is an expectation for a hand-written request, not a documented result. If you get `400`, the server still answered a caller that proved nothing about itself, which is the point of this step. Write the status in `observations.md`.

**Why:** you changed one word from 5.3: `transport="stdio"` became `transport="streamable-http"`. The defaults are host `127.0.0.1`, port `8000` and path `/mcp`, so the MCP endpoint is `http://127.0.0.1:8000/mcp`. One MCP message is now one HTTP `POST`. Nothing asked who the caller was. On a real network, anyone who could reach that port could list and run the tools.

**Then stop the server** with Ctrl+C in terminal 1.

---

## Step 2 — Add only half of the protection, and read the error

**Do this.** Create `server.py`. This version is wrong on purpose: it passes `token_verifier=` but not `auth=`.

```python
import hmac
import os

from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

RESOURCE = "http://127.0.0.1:8000/mcp"
DEMO_TOKEN = os.getenv("NOTES_DEMO_TOKEN")
if not DEMO_TOKEN:
    raise RuntimeError("NOTES_DEMO_TOKEN is not set. Set it, then start the server.")


class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if not hmac.compare_digest(token.encode(), DEMO_TOKEN.encode()):
            return None
        return AccessToken(token=token, client_id="alice",
                           scopes=["notes:read"], resource=RESOURCE)


mcp = MCPServer(
    "Notes",
    token_verifier=StaticTokenVerifier(),
)


@mcp.tool()
def whoami() -> str:
    """Report which OAuth client is calling."""
    token = get_access_token()
    if token is None:
        return "anonymous"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
```

Run it in terminal 1:

```bash
python server.py
```

**You should see:** a traceback that ends in `ValueError`. No server starts.

**Why:** `token_verifier=` and `auth=` must be passed together. Passing only one raises `ValueError` when the server object is built. This is common mistake 1. It is a safe failure: the server refuses to start half-protected.

---

## Step 3 — Complete the protection, and test the missing-variable path

**Do this.** Replace the `mcp = MCPServer(...)` block in `server.py` with the full one:

```python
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
```

First run it once **without** the variable. `env -u NAME command` runs one command with that variable removed. It does not change your terminal.

```bash
env -u NOTES_DEMO_TOKEN python server.py
```

Then start it normally and leave it running:

```bash
python server.py
```

**You should see:** the first command ends with `RuntimeError: NOTES_DEMO_TOKEN is not set. Set it, then start the server.` The second command starts the server on `127.0.0.1:8000` with no `MCPDeprecationWarning`.

**Why:** the first run is the "fail clearly" pattern from 1.6. The message names the variable and never shows a value. In the second run, `issuer_url` is a placeholder, because this prototype has no authorization server. `resource_server_url` is this server's own URL. `required_scopes` lists what every token must carry. `validate_token_resource=True` turns on the audience check. You set it explicitly, so there is no deprecation warning.

---

## Step 4 — The three calls: no token, wrong token, good token

**Do this.** In terminal 2, create `refusal_demo.py`.

```python
import os

import httpx

URL = "http://127.0.0.1:8000/mcp"
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {}}}}
BASE_HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list",
}


def call(label, token=None):
    headers = dict(BASE_HEADERS)
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    r = httpx.post(URL, json=BODY, headers=headers, timeout=10.0)
    print(label, r.status_code, r.headers.get("www-authenticate"))


call("no token:   ")
call("wrong token:", "not-the-real-token")
call("good token: ", os.environ["NOTES_DEMO_TOKEN"])
```

Run it:

```bash
python refusal_demo.py
```

**You should see:** three lines, close to this.

```text
no token:    401 Bearer error="invalid_token", resource_metadata="http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp"
wrong token: 401 Bearer error="invalid_token", resource_metadata="http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp"
good token:  200 None
```

The exact text of the header may differ. What must be true: the first two lines are `401`, and the header starts with `Bearer` and holds a `resource_metadata` URL. The third line should be `200`. If it is `400`, authentication still passed, because the answer is not `401`. The cause is then in the hand-written headers or body. Record it and carry on. Step 6 is the reliable authenticated call.

**Why:** the first two lines are the proof for this topic's outcome. With no token, or a token your verifier rejects by returning `None`, the SDK answers `401` and no tool runs. The script prints the status and the `WWW-Authenticate` header only. It never prints a token.

---

## Step 5 — Read the refusal in full

**Do this.** Run `peek.py` from step 1 again. It sends no token.

```bash
python peek.py
```

Then fetch the document that the `resource_metadata` URL points at. Create `metadata.py`.

```python
import httpx

r = httpx.get("http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp", timeout=10.0)
print(r.status_code)
print(r.text)
```

Run it:

```bash
python metadata.py
```

**You should see:** `peek.py` now prints status `401`, a `www-authenticate` line as in step 4, and a body. In the SDK page's example, the body is `{"error": "invalid_token", "error_description": "Authentication required"}`. That is an example on the page, not a normative statement, so copy what you really see into `observations.md`. `metadata.py` should print `200` and a small JSON document. The docs do not list the fields of that document. Look for two values you set yourself: `https://auth.example.com` and `http://127.0.0.1:8000/mcp`. Copy the document into `observations.md`.

**Why:** a `401` is more than "no". The `WWW-Authenticate` header tells the client where to go next. The URL in it leads to the **Protected Resource Metadata** document (RFC 9728), which MCP servers must implement. A real client reads it to discover which authorization server to use. The SDK publishes it for you at `/.well-known/oauth-protected-resource/mcp`. You sent no token to fetch it, because a client reads this document before it has a token (steps 2 and 3 of the full OAuth flow in lesson section 4).

---

## Step 6 — Connect properly with the SDK client

**Do this.** In terminal 2, create `client.py`.

```python
import asyncio
import os

import httpx2

from mcp import Client
from mcp.client.streamable_http import streamable_http_client


async def main() -> None:
    token = os.environ["NOTES_DEMO_TOKEN"]
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(30.0, read=300.0),
    ) as http_client:
        transport = streamable_http_client("http://localhost:8000/mcp", http_client=http_client)
        async with Client(transport) as client:
            result = await client.list_tools()
            print([tool.name for tool in result.tools])


asyncio.run(main())
```

Run it:

```bash
python client.py
```

**You should see:** `['whoami']`.

If the connection is refused, change `localhost` to `127.0.0.1` in the URL and try again. Both names are accepted `Host` values by default.

**Why:** the token goes on the `httpx2.AsyncClient`, not on `streamable_http_client`, which no longer accepts `headers=`. Because the header sits on the HTTP client, it is sent on every request. That satisfies the rule "the token on every request". The `Client` sends the MCP headers (`Accept`, `MCP-Protocol-Version`, `Mcp-Method`) for you. The `timeout` is set on purpose, because `httpx2` defaults to 5 seconds without it.

---

## Step 7 — The SDK client with a wrong token

**Do this.** Run the client once with a wrong value. Putting `NAME=value` in front of a command sets the variable for that one command only. The server in terminal 1 keeps the real token.

```bash
NOTES_DEMO_TOKEN=wrong-on-purpose python client.py
```

**You should see:** the client fails with a traceback and prints no tool list. The docs do not say which exception the SDK client raises on a `401`. Read the last lines of the traceback, look for `401` in it, and write the exception name in `observations.md`.

**Why:** the server treats the SDK client like any other caller. A rejected token gets `401`. Knowing the exception name matters when you write a client that must tell "bad token" apart from "server down" (topics 5.5 and 5.7).

---

## Step 8 — Call the tool by hand, then break a header

**Do this.** In terminal 2, create `call_whoami.py`. It sends `tools/call`, so it needs the extra `Mcp-Name` header.

```python
import os

import httpx

URL = "http://127.0.0.1:8000/mcp"
BODY = {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
        "params": {"name": "whoami", "arguments": {}, "_meta": {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientCapabilities": {}}}}
HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/call",
    "Mcp-Name": "whoami",
    "Authorization": f"Bearer {os.environ['NOTES_DEMO_TOKEN']}",
}

r = httpx.post(URL, json=BODY, headers=HEADERS, timeout=10.0)
print(r.status_code)
print(r.text[:500])
```

Run it. Then change `"Mcp-Method": "tools/call"` to `"Mcp-Method": "tools/list"` (so the header and the body disagree) and run it again. Then change it back.

**You should see:** on the first run, the expected result is `200` and a body that contains `alice (scopes: notes:read)`. On the second run, the spec says the answer is `400 Bad Request` with JSON-RPC error code `-32020` (`HeaderMismatch`), even though the token is good. Both results are expectations: the body is hand-written for this lab, and the docs do not say whether SDK 2.3.0 enforces the header rule. Record what you get for each run.

**Why:** inside the tool, `get_access_token()` returns the `AccessToken` your verifier built, so the tool knows the caller is `alice`. The second run shows that `400` and `401` mean different things. `401` is "I do not know who you are". `400` here is "your request is malformed". A good token does not excuse a bad request (common mistake 10). The script prints the status and the body, never the headers, because the headers hold the token.

---

## Step 9 — Break the audience check

**Do this.** Stop the server. In `server.py`, change the `resource` that the verifier stamps on the token, as if the token had been issued for a different server:

```python
        return AccessToken(token=token, client_id="alice",
                           scopes=["notes:read"], resource="http://127.0.0.1:9999/mcp")
```

Start the server and run `python refusal_demo.py`. Write down the third line.

Now stop the server, change `validate_token_resource=True` to `validate_token_resource=False`, start it and run `python refusal_demo.py` again.

**You should see:** in the first run, the `good token:` line is no longer `200`. The token is the right string, but the server refuses it. The docs do not state the status the SDK uses here, so record it (`401` or `403` are the likely values). In the second run, the `good token:` line is back to what it was in step 4.

**Why:** `validate_token_resource=True` rejects a token whose `resource` differs from `resource_server_url`. This is the audience check: a server must only accept tokens issued for it. With the setting at `False`, a token meant for another server is accepted. Leaving the setting out behaves the same as `False` and prints an `MCPDeprecationWarning` (common mistake 8).

**Then restore** both lines: `resource=RESOURCE` and `validate_token_resource=True`. Restart the server and run `refusal_demo.py` once to confirm the step 4 result.

---

## Step 10 — Break the scope check

**Do this.** Stop the server. In `server.py`, change the scopes on the token:

```python
        return AccessToken(token=token, client_id="alice",
                           scopes=["notes:write"], resource=RESOURCE)
```

Start the server and run `python refusal_demo.py`.

**You should see:** the `good token:` line is refused with `403`. The official tutorial says so for the Python SDK: "A token without one of `required_scopes` gets a `403` challenge" (resources.md fact 55). The spec says such a response should carry `WWW-Authenticate: Bearer error="insufficient_scope"`, but the docs do not show the header the SDK really sends, and the tutorial adds that the SDK puts no `scope` in its challenges. Record the status and copy the whole header into `observations.md`. If you see something other than `403`, record that and note your `mcp` version.

**Why:** `required_scopes=["notes:read"]` means every token must include `notes:read`. This token is valid but carries only `notes:write`. That is the difference between `401` (no valid token) and `403` (a valid token without enough permission).

**Then restore** `scopes=["notes:read"]`, restart the server and confirm the step 4 result.

---

## Step 11 — See that the in-memory client skips authentication

**Do this.** Leave the server running. In terminal 2, create `inmemory_check.py`.

```python
import asyncio

from mcp import Client

from server import mcp


async def main() -> None:
    async with Client(mcp) as client:
        result = await client.list_tools()
        print([tool.name for tool in result.tools])


asyncio.run(main())
```

Run it:

```bash
python inmemory_check.py
```

**You should see:** `['whoami']`, with no token sent anywhere in this file. The `Client(mcp)` form is named on the SDK authorization page, but the docs have no code sample for it. If it fails, check the SDK docs and note what you changed.

**Why:** the in-memory `Client(mcp)` and stdio skip authorization entirely. A test written this way would pass with no token at all, and would prove nothing about refusal (common mistake 2). Refusal must be tested over real HTTP, as you did in step 4. The file imports `server`, so `NOTES_DEMO_TOKEN` must still be set, but that is only because `server.py` reads it at import time.

---

## Step 12 (optional) — Connect from Claude Code

This step needs Claude Code from topic 3.1. It may use a small amount of your Claude usage.

**Do this**

1. Make a scratch folder next to `work/` and create a project-scope `.mcp.json` in it (the file shape is from topic 5.2):

   ```json
   {
     "mcpServers": {
       "notes": {
         "type": "http",
         "url": "http://127.0.0.1:8000/mcp",
         "headers": {
           "Authorization": "Bearer ${NOTES_DEMO_TOKEN}"
         }
       }
     }
   }
   ```

2. In a terminal where `NOTES_DEMO_TOKEN` is set, `cd` into that folder, start `claude`, approve the project server when Claude Code prompts for approval (it does in interactive sessions), and run `/mcp`.

3. Exit. Now add a second entry with a token that is wrong on purpose, start `claude` again and run `/mcp`:

   ```bash
   claude mcp add --transport http notes-bad http://127.0.0.1:8000/mcp --header "Authorization: Bearer wrong-on-purpose"
   ```

4. Clean up:

   ```bash
   claude mcp remove notes-bad
   ```

**You should see:** in part 2, `/mcp` shows `notes` as connected, with the `whoami` tool. In part 3, the `add` command succeeds without complaint, and `/mcp` then shows a failure for `notes-bad`, such as `401`. It is not confirmed which spec revision Claude Code speaks to this server. If `notes` does not connect although step 6 works, record the status text from `/mcp` and move on.

**Why:** `${NOTES_DEMO_TOKEN}` is filled in from the environment, so the token stays out of the shared file. `claude mcp add` does not check credentials, so a successful `add` proves nothing (common mistake 12). Only `/mcp` shows the truth. Claude Code does not fall back to OAuth when the `Authorization` header is rejected. The Claude Code docs say local scope is the default and is stored in `~/.claude.json`. The docs do not say outright that `--header` picks local scope, but with no scope given, local is what you get. That is why this step uses a wrong value there and never your token.

---

## Step 13 (added 2026-11) — Write and check a Client ID Metadata Document

Your local server has no authorization server, so you cannot run a real CIMD flow. Here you check the document rules yourself, the way an authorization server must. Stop nothing; this step needs no server.

**Do this.** Create `cimd_check.py`.

```python
from urllib.parse import urlparse

# The spec's own example document (lesson section 5, part 4).
DOC = {
    "client_id": "https://app.example.com/oauth/client-metadata.json",
    "client_name": "Example MCP Client",
    "client_uri": "https://app.example.com",
    "logo_uri": "https://app.example.com/logo.png",
    "redirect_uris": ["http://127.0.0.1:3000/callback", "http://localhost:3000/callback"],
    "grant_types": ["authorization_code"],
    "response_types": ["code"],
    "token_endpoint_auth_method": "none",
}
URL = DOC["client_id"]
REQUIRED = ["client_id", "client_name", "redirect_uris"]


def check_cimd(url, doc):
    """Return a list of broken rules. An empty list means the document passes."""
    problems = []
    parsed = urlparse(url)
    if parsed.scheme != "https":
        problems.append("client_id URL must use https")
    if parsed.path in ("", "/"):  # strict reading used in this lab
        problems.append("client_id URL must contain a path")
    for key in REQUIRED:
        if key not in doc:
            problems.append(f"missing required field {key}")
    if doc.get("client_id") != url:
        problems.append("client_id in the document does not match the URL exactly")
    return problems


def redirect_allowed(doc, redirect_uri):
    return redirect_uri in doc.get("redirect_uris", [])


def show(label, problems):
    print(label, problems or "OK")


show("spec example:   ", check_cimd(URL, DOC))
show("trailing slash: ", check_cimd(URL, dict(DOC, client_id=URL + "/")))
http_url = "http://app.example.com/oauth/client-metadata.json"
show("http scheme:    ", check_cimd(http_url, dict(DOC, client_id=http_url)))
bare = "https://app.example.com"
show("no path:        ", check_cimd(bare, dict(DOC, client_id=bare)))
no_name = {k: v for k, v in DOC.items() if k != "client_name"}
show("no client_name: ", check_cimd(URL, no_name))
print("listed redirect:  ", redirect_allowed(DOC, "http://127.0.0.1:3000/callback"))
print("unlisted redirect:", redirect_allowed(DOC, "http://127.0.0.1:9999/callback"))
```

Run it:

```bash
python cimd_check.py
```

**You should see:** `OK` for the spec example. One broken rule for each of the next four lines: the exact-match rule, the `https` rule, the path rule and the missing `client_name`. Then `True` for the listed redirect and `False` for the unlisted one.

**Why:** these are the rules the spec gives. The client uses an `https` URL with a path as its `client_id`. The document MUST include `client_id`, `client_name` and `redirect_uris`. The `client_id` inside MUST match the URL exactly (lesson 3.10). An authorization server MUST also check that the request's redirect URI is in the document, which is your last two lines. The "no path" check uses a strict reading chosen for this lab: the spec example is `https://example.com/client.json`. A trailing slash is enough to break the exact match (common mistake 16). This script is a learning prototype: a real AS also fetches the document over HTTPS, caches it by the HTTP cache headers and takes care over SSRF (lesson section 6).

---

## Step 14 (added 2026-11) — Compute the discovery URLs and look at your own server

**Do this.** Start your protected server again in terminal 1 (`python server.py`, with the step 4 settings restored). In terminal 2, create `discovery_urls.py`.

```python
from urllib.parse import urlparse

import httpx


def prm_urls(mcp_url):
    """Protected Resource Metadata well-known URLs, in the order a client tries them."""
    p = urlparse(mcp_url)
    root = f"{p.scheme}://{p.netloc}/.well-known/oauth-protected-resource"
    return [root + p.path, root]


def as_metadata_urls(issuer):
    """AS metadata URLs for an issuer with NO path. Path issuers need three tries; not coded here."""
    p = urlparse(issuer)
    base = f"{p.scheme}://{p.netloc}"
    return [base + "/.well-known/oauth-authorization-server",
            base + "/.well-known/openid-configuration"]


def issuer_ok(issuer_used, metadata):
    return metadata.get("issuer") == issuer_used


print(prm_urls("https://example.com/public/mcp"))
print(as_metadata_urls("https://auth.example.com"))
print(issuer_ok("https://auth.example.com", {"issuer": "https://auth.example.com"}))
print(issuer_ok("https://auth.example.com", {"issuer": "https://evil.example.net"}))

for url in prm_urls("http://127.0.0.1:8000/mcp"):
    r = httpx.get(url, timeout=10.0)
    print(r.status_code, url)
```

Run it:

```bash
python discovery_urls.py
```

**You should see:** the first list holds `https://example.com/.well-known/oauth-protected-resource/public/mcp` and then `https://example.com/.well-known/oauth-protected-resource`. The second list holds the `oauth-authorization-server` URL, then the `openid-configuration` URL. Then `True` and `False`. Then two lines for your server: the first URL (`.../oauth-protected-resource/mcp`) should give `200`, because the SDK serves the metadata there. The sources do not say what the SDK returns at the root URL, so write that status in `observations.md`.

**Why:** a client starts with only your MCP URL. The spec says clients try the endpoint-path URL first and the root second, and use the `resource_metadata` URL from the `WWW-Authenticate` header whenever it is present (lesson 3.9). The `issuer` in the AS document MUST equal the issuer used to build the URL, or the client MUST NOT use the document, which is your `issuer_ok`. Your resource server does only one part of this: publish the document and send `resource_metadata` on the `401` (you saw both in steps 4 and 5).

---

## Step 15 (added 2026-11) — Registration choice, PKCE metadata, `iss` and `application_type`

**Do this.** Create `registration_rules.py`. All data is synthetic.

```python
def choose_registration(as_meta, pre_registered=False):
    """Spec priority order for a client (SHOULD): pre-registered, CIMD, DCR, ask the user."""
    if pre_registered:
        return "pre-registered"
    if as_meta.get("client_id_metadata_document_supported") is True:
        return "CIMD"
    if as_meta.get("registration_endpoint"):
        return "DCR (deprecated)"
    return "ask the user"


def pkce_ok(as_meta):
    """A client MUST refuse to proceed if the AS lacks code_challenge_methods_supported."""
    return bool(as_meta.get("code_challenge_methods_supported"))


def check_iss(expected_issuer, as_meta, response_params):
    iss = response_params.get("iss")
    flag = as_meta.get("authorization_response_iss_parameter_supported")
    if iss is None:
        if flag is True:
            return "REJECT: the AS says it sends iss, but it is missing"
        return "none (flag not true): continue"
    if iss != expected_issuer:
        return "MISMATCH: do not redeem the code, do not act on error fields"
    return "ok"


def dcr_body_problems(body):
    if body.get("application_type") not in ("native", "web"):
        return ["application_type must be native or web"]
    return []


both = {"client_id_metadata_document_supported": True,
        "registration_endpoint": "https://auth.example.com/register"}
dcr_only = {"registration_endpoint": "https://auth.example.com/register"}

print(choose_registration(both))
print(choose_registration(both, pre_registered=True))
print(choose_registration(dcr_only))
print(choose_registration({}))
print(pkce_ok({"code_challenge_methods_supported": ["S256"]}), pkce_ok({}))
ISS_YES = {"authorization_response_iss_parameter_supported": True}
ISS = "https://auth.example.com"
print(check_iss(ISS, ISS_YES, {"code": "x", "iss": ISS}))
print(check_iss(ISS, ISS_YES, {"code": "x", "iss": "https://evil.example.net"}))
print(check_iss(ISS, {}, {"code": "x"}))
print(check_iss(ISS, ISS_YES, {"code": "x"}))
print(dcr_body_problems({}), dcr_body_problems({"application_type": "native"}))
```

Run it:

```bash
python registration_rules.py
```

**You should see:** `CIMD`, `pre-registered`, `DCR (deprecated)`, `ask the user`; then `True False`; then `ok`, the `MISMATCH` line, the `none (flag not true)` line and the `REJECT` line; then `['application_type must be native or web'] []`.

**Why:** line 1 shows that when the AS offers both CIMD and DCR, CIMD wins, and DCR is the legacy fallback (lesson 3.10 and 3.11, common mistake 15). The `iss` check (SEP-2468) happens before the code is redeemed. On a mismatch the client does not act on `error` fields either. What a missing `iss` means depends on the flag `authorization_response_iss_parameter_supported` in the AS metadata. If the flag is true and `iss` is absent, the client must reject the response (the third and fourth test lines differ only in that). If the flag is not true, a missing `iss` is allowed. A present `iss` is always compared with the recorded issuer. DCR clients MUST set `application_type` (SEP-837): `native` for a CLI or localhost app, `web` for a remote browser app. Deprecated does not mean removed: DCR stays at least until the first revision released on or after 2027-07-28, so old servers will still offer it. The Python SDK page does not say whether the SDK's own client does CIMD or DCR, so this script only models the rules.

---

## Step 16 (added 2026-11) — See the refusal in MCP Inspector

**Do this.** With `server.py` running in terminal 1, in terminal 2 run the CLI check first. It is the form meant for CI.

```bash
URL=http://127.0.0.1:8000/mcp
mcp-inspector --cli "$URL" --transport http --stored-auth-only --method tools/list
echo "exit code: $?"
```

If `mcp-inspector` is not found, use `npx @modelcontextprotocol/inspector --cli "$URL" --transport http --stored-auth-only --method tools/list`. The Inspector overview page documents the `npx @modelcontextprotocol/inspector --cli <url> --transport http` form. The `--stored-auth-only` and `--list-stored-auth` flags with `npx` are not confirmed, so note what works. `--list-stored-auth` is a CLI handoff flag, so it is written with `--cli` (the `npx @modelcontextprotocol/inspector --cli --list-stored-auth` form is the fallback). Then list stored credentials, and open the web client:

```bash
mcp-inspector --cli --list-stored-auth
MCP_AUTO_OPEN_ENABLED=false npx @modelcontextprotocol/inspector --server-url "$URL" --transport http
```

Open the address that Inspector prints. Connect to the server. Watch what it shows. Press Ctrl+C when done.

**You should see:** the CLI command fails immediately and does not start OAuth, because no token is stored. The exit code is not `0`. Without a terminal it fails with `auth_required`. The stored-auth list is empty (if you have never signed in to anything with Inspector). In the web client, the connection shows the `401`. Inspector may then try the OAuth steps (read `WWW-Authenticate`, discover metadata). It cannot finish, because your `issuer_url` is the placeholder `https://auth.example.com`, which has no authorization server. The sources do not say how Inspector reports that, and do not say which spec revision Inspector speaks to your server. Record what you see in `observations.md`.

**Why:** Inspector is the standard tool for testing a remote server's refusal without writing code, and `--stored-auth-only` makes it usable in CI. The full OAuth flow (connect, `401`, metadata, client identification by DCR, a pre-registered `--client-id` and `--client-secret`, or CIMD with `--client-metadata-url`, browser sign-in on a loopback callback, token exchange, retry) needs a real authorization server. Default callbacks are `http://127.0.0.1:6274/oauth/callback` (web) and `http://127.0.0.1:6276/oauth/callback` (CLI and TUI). `EADDRINUSE` means the port is busy. Inspector keeps secrets in its secret store, which is the OS keychain when one is reachable. When there is no keychain, they go to `~/.mcp-inspector/secrets.json`, which is unencrypted unless you supply a key (source: the Inspector overview page, listed in resources.md; see lesson Part 5). So never sign in to a real service on a shared machine unless you have checked where the token goes, and never paste a real secret into this step.

**Optional, if you already have a real remote MCP server that uses OAuth:** point the web client at it and watch the flow. Do not create an account or spend money for this lab.

---

## Step 17 (added 2026-11, deepening) — Check real signed tokens offline, and see the outage rule

Lesson section 3.15 and Part 6. A real verifier checks a signed JWT. You cannot reach a real authorization server here, so you make your own key pair, sign synthetic tokens, and feed the verifier a stand-in for the key endpoint. No network, no cost, no real secret. Stop nothing; this step needs no server.

**Do this.** Install the library the tutorial names, with the `crypto` extra that RS256 needs:

```bash
pip install "pyjwt[crypto]>=2.14"
```

Create `jwt_offline.py`.

```python
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

ISSUER = "https://auth.example.com"
AUDIENCE = "http://localhost:3000/mcp"

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PUBLIC = KEY.public_key()


def sign(key=KEY, iss=ISSUER, aud=AUDIENCE, exp_in=3600, with_exp=True, **extra):
    claims = {"iss": iss, "aud": aud, "client_id": "ci-bot", "scope": "mcp:tools"}
    if with_exp:
        claims["exp"] = int(time.time()) + exp_in
    claims.update(extra)
    return jwt.encode(claims, key, algorithm="RS256")


def get_key_up(token):
    """Stand-in for PyJWKClient.get_signing_key_from_jwt when the key endpoint works."""
    return PUBLIC


def get_key_down(token):
    """Stand-in for an unreachable JWKS endpoint."""
    raise jwt.PyJWKClientConnectionError("jwks unreachable")


def verify(token, get_key):
    """The tutorial's checks. Returns claims, or None (a 401). Raises for an outage (a 5xx)."""
    try:
        key = get_key(token)
        return jwt.decode(
            token, key, algorithms=["RS256"],
            issuer=ISSUER, audience=AUDIENCE,
            leeway=30, options={"require": ["exp"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise
    except jwt.PyJWTError:
        return None


def scopes_of(claims):
    scope = claims.get("scope")
    return scope.split() if isinstance(scope, str) else []


unsigned = jwt.encode(
    {"iss": ISSUER, "aud": AUDIENCE, "exp": int(time.time()) + 3600}, None, algorithm="none"
)
CASES = [
    ("good token", sign(), get_key_up),
    ("wrong signing key", sign(key=OTHER_KEY), get_key_up),
    ("wrong issuer", sign(iss="https://evil.example.net"), get_key_up),
    ("wrong audience", sign(aud="http://localhost:4000/mcp"), get_key_up),
    ("expired", sign(exp_in=-3600), get_key_up),
    ("no exp claim", sign(with_exp=False), get_key_up),
    ("alg none", unsigned, get_key_up),
    ("jwks unreachable", sign(), get_key_down),
]
for label, token, get_key in CASES:
    try:
        claims = verify(token, get_key)
    except jwt.PyJWKClientConnectionError:
        print(f"{label:<20}5xx (outage, not a bad token)")
        continue
    print(f"{label:<20}{'ok' if claims else '401'}")

print(scopes_of(verify(sign(), get_key_up)))
print(scopes_of(verify(sign(scope=None, scp=["mcp:tools"]), get_key_up)))
```

Run it:

```bash
python jwt_offline.py
```

**You should see:**

```text
good token          ok
wrong signing key   401
wrong issuer        401
wrong audience      401
expired             401
no exp claim        401
alg none            401
jwks unreachable    5xx (outage, not a bad token)
['mcp:tools']
[]
```

**Why:** the first eight lines are the `jwt.decode` call from the tutorial (lesson 3.15, Part 6) doing its job. One call checks the signature (so the wrong key and `alg none` fail, because only `RS256` is listed), the `issuer`, the `audience` (an exact match with your server URL), and the expiry (`require: ["exp"]` rejects a token with no expiry; `leeway=30` allows 30 seconds of clock difference). Every `jwt.PyJWTError` becomes `None`, which the server turns into a `401`. The last case is different on purpose. `PyJWKClientConnectionError` is re-raised, because an unreachable key endpoint is an outage and not a bad token: the server answers `5xx`, and users are not asked to sign in again for no reason (common mistake 21). The `except` order matters. The lesson's wording, "any other `jwt.PyJWTError`", shows the connection error is also a `PyJWTError`, so a bare `except jwt.PyJWTError` placed first would swallow it. The last two lines show common mistake 24: a token that carries `scp` and not `scope` gives an empty scopes list, so every call would be refused with `403`. Note that `get_key_up` and `get_key_down` stand in for `PyJWKClient`, and that the key generation uses the `cryptography` package, which the `crypto` extra installs. Generating keys is the content team's own tooling for this offline step, not something from the MCP docs. The real verifier is in lesson Part 6 and needs an authorization server.

---

## Step 18 (added 2026-11, deepening) — Enforce a scope in one tool, then simulate step-up

Lesson 3.14 and Part 8. Two parts: a real server with a per-tool check, and an offline simulation of what a client does after a `403`.

**Part A, the server.** In both terminals set two more made-up tokens (never a real credential), and stop any earlier server first:

```bash
export NOTES_READ_TOKEN="made-up-read-token-string"
export NOTES_WRITE_TOKEN="made-up-write-token-string"
```

Create `scope_server.py`.

```python
import hmac
import os

from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

PORT = 8030
RESOURCE = f"http://127.0.0.1:{PORT}/mcp"
CALLERS = {
    "NOTES_READ_TOKEN": ("reader", ["notes:read"]),
    "NOTES_WRITE_TOKEN": ("writer", ["notes:read", "notes:write"]),
}
missing = [name for name in CALLERS if not os.getenv(name)]
if missing:
    raise RuntimeError("Missing environment variables: " + ", ".join(missing))
KNOWN = [(os.environ[name], client_id, scopes) for name, (client_id, scopes) in CALLERS.items()]


class TwoTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        for value, client_id, scopes in KNOWN:
            if hmac.compare_digest(token.encode(), value.encode()):
                return AccessToken(token=token, client_id=client_id,
                                   scopes=list(scopes), resource=RESOURCE)
        return None


mcp = MCPServer(
    "Notes with scopes",
    token_verifier=TwoTokenVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["notes:read"],
        validate_token_resource=True,
    ),
)


@mcp.tool()
def list_notes() -> str:
    """List note titles. Needs the notes:read scope."""
    return "n1, n2"


@mcp.tool()
def delete_note(note_id: str) -> str:
    """Delete a note. Needs the notes:write scope."""
    token = get_access_token()
    if token is None or "notes:write" not in token.scopes:
        raise ValueError("This tool needs the notes:write scope.")
    return f"deleted {note_id}"


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=PORT)
```

Start it in terminal 1 with `python scope_server.py`. In terminal 2 create `scope_probe.py`, which calls `delete_note` by hand with each token.

```python
import os

import httpx

URL = "http://127.0.0.1:8030/mcp"
BODY = {"jsonrpc": "2.0", "id": 3, "method": "tools/call",
        "params": {"name": "delete_note", "arguments": {"note_id": "n1"}, "_meta": {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientCapabilities": {}}}}


def headers_for(token):
    return {
        "Accept": "application/json, text/event-stream",
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "tools/call",
        "Mcp-Name": "delete_note",
        "Authorization": f"Bearer {token}",
    }


for label, name in [("read token: ", "NOTES_READ_TOKEN"), ("write token:", "NOTES_WRITE_TOKEN")]:
    r = httpx.post(URL, json=BODY, headers=headers_for(os.environ[name]), timeout=10.0)
    print(label, r.status_code, r.text[:300])
```

```bash
python scope_probe.py
```

**You should see (expectation, record what you really get):** both lines show HTTP status `200`. The read-token body reports a tool error, but the SDK may mask the message. In the content team's offline code check (2026-11-27, mcp 2.3.0; resources.md fact 79 and `code-check.md` in this folder) the body was a generic `Error executing tool delete_note` that did not mention `notes:write`. That is the team's own observation, not a docs statement. The `ValueError` text (`This tool needs the notes:write scope.`) then appears only in the server log in terminal 1. The write-token body contains `deleted n1`. The body text depends on how the SDK wraps a tool error, and the docs do not show it, so copy both bodies into `observations.md` and note what the server log says. Stop the server when done.

**Why part A:** the read-only token passes the server-wide `required_scopes=["notes:read"]` check, so it gets in. The extra rule lives inside the tool, using `get_access_token()` and its `scopes` (the hook the SDK page names). The refusal is a tool error (its message may be hidden from the client, so check the server log), and the HTTP status is not `403`. The docs show no way to send a `403` `insufficient_scope` challenge from inside a Python tool. The tutorial says a failed per-tool check in the C# SDK returns a JSON-RPC error and no `403`, so clients cannot start step-up from it (resources.md fact 77). A Python tool error is the same kind of result (content team's reading, not stated for Python; common mistake 25). So this is least privilege with a clear error, not step-up. Never trust a scope a token merely claims without checking it on the server (lesson 3.14).

**Part B, step-up, offline.** Create `stepup_sim.py`. It models the spec's client steps from lesson 3.14: read the challenge, take the union of old and challenge scopes, authorize again, retry no more than a few times. The cap of 3 is this lab's own choice for "a few".

```python
MAX_ATTEMPTS = 3
PRM = "https://mcp.example.com/.well-known/oauth-protected-resource"


def challenge_scopes(header):
    marker = 'scope="'
    start = header.index(marker) + len(marker)
    return header[start:header.index('"', start)].split()


def server_check(granted, needed):
    """403 with ONE challenge listing every scope the operation needs, or 200."""
    if all(scope in granted for scope in needed):
        return 200, None
    header = (f'Bearer error="insufficient_scope", scope="{" ".join(needed)}", '
              f'resource_metadata="{PRM}"')
    return 403, header


def good_client(requested, header):
    return sorted(set(requested) | set(challenge_scopes(header)))


def forgetful_client(requested, header):
    return sorted(requested)  # the tutorial's warning: asks again only for what it already has


def run(next_scopes, needed, start):
    requested = sorted(start)
    for attempt in range(1, MAX_ATTEMPTS + 1):
        status, header = server_check(requested, needed)  # a cooperative AS grants what is asked
        print(f"  attempt {attempt}: requested={requested} -> {status}")
        if status == 200:
            return "success"
        requested = next_scopes(requested, header)
    return "permanent failure"


NEEDED = ["notes:read", "notes:write"]
print("good client:")
print("  result:", run(good_client, NEEDED, ["notes:read"]))
print("forgetful client:")
print("  result:", run(forgetful_client, NEEDED, ["notes:read"]))
```

```bash
python stepup_sim.py
```

**You should see:**

```text
good client:
  attempt 1: requested=['notes:read'] -> 403
  attempt 2: requested=['notes:read', 'notes:write'] -> 200
  result: success
forgetful client:
  attempt 1: requested=['notes:read'] -> 403
  attempt 2: requested=['notes:read'] -> 403
  attempt 3: requested=['notes:read'] -> 403
  result: permanent failure
```

**Why part B:** the good client follows the spec's four steps. The forgetful client is the failure the tutorial describes: after a `403`, some clients request only the scopes they already have, so the missing scope never arrives. The cap is what stops it looping for ever. The server's side of the bargain is the single challenge that lists all needed scopes: "challenging incrementally" would force several round trips. This script models the rules. It does not touch your running server or a real authorization server.

---

## Step 19 (added 2026-11, deepening) — A per-client rate limit keyed on the verified identity

Lesson 3.20. The spec says "MUST rate limit tool invocations" but gives no mechanism, header or status code, and the SDK has no limiter. This is the content team's sketch of the in-app layer: a counter keyed on the verified `client_id`. It uses a fake clock, so the output never varies. No server needed.

**Do this.** Create `limiter_demo.py`.

```python
class FakeClock:
    def __init__(self):
        self.now = 0

    def __call__(self):
        return self.now


class Limiter:
    """Fixed window: at most `limit` calls per client per `window` seconds."""

    def __init__(self, limit, window, clock):
        self.limit, self.window, self.clock = limit, window, clock
        self.state = {}  # client_id -> [window start, count]

    def check(self, client_id):
        """Return 0 if allowed, else the whole seconds to wait."""
        now = self.clock()
        entry = self.state.get(client_id)
        if entry is None or now - entry[0] >= self.window:
            self.state[client_id] = [now, 1]
            return 0
        if entry[1] < self.limit:
            entry[1] += 1
            return 0
        return int(entry[0] + self.window - now)


clock = FakeClock()
limiter = Limiter(limit=2, window=60, clock=clock)
for t, who in [(0, "alice"), (0, "alice"), (10, "alice"), (10, "bob"), (59, "alice"), (60, "alice")]:
    clock.now = t
    wait = limiter.check(who)
    print(f"t={t:<3} {who:<6}", "200" if wait == 0 else f"429 Retry-After: {wait}")

clock.now = 10
print("keyed on a caller-set name:", "200" if limiter.check("spoofed-1") == 0 else "429")
```

```bash
python limiter_demo.py
```

**You should see:**

```text
t=0   alice  200
t=0   alice  200
t=10  alice  429 Retry-After: 50
t=10  bob    200
t=59  alice  429 Retry-After: 1
t=60  alice  200
keyed on a caller-set name: 200
```

**Why:** alice has two calls in the window that opened at `t=0`. The third, at `t=10`, is refused with `429` and a `Retry-After` of the 50 seconds left in the window. Bob has his own counter. At `t=60` the window has ended and alice starts afresh. The last line is the trap: if you key the counter on a name the caller can choose (a header, say), a new name gets a fresh allowance every time, so the limit means nothing. Key it on `AccessToken.client_id` or `subject`, taken from the verified token (lesson 3.20). The `429` and `Retry-After` choice is ours, since MCP does not specify one. The docs do not show where to hook a limiter into the Python SDK. A reverse proxy or API gateway is the other layer, keyed per client IP or per token, and the two layers work together. Never log the token while counting (common mistake 30).

---

## Step 20 (added 2026-11, deepening) — Never forward the token: build a token-exchange request offline

Lesson 3.16. If a tool calls another API, it needs a separate token for that API. Token passthrough is forbidden. RFC 8693 token exchange is one way to get that token, but MCP does not document it for this hop, so treat this step as an **Experimental** pattern (the content team's reading). Nothing is sent anywhere.

**Do this.** Create `exchange_demo.py`.

```python
GRANT = "urn:ietf:params:oauth:grant-type:token-exchange"
# RFC 8693 section 3 registers this identifier for an OAuth 2.0 access token (resources.md fact 58).
SUBJECT_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:access_token"


def exchange_request(subject_token, subject_token_type, audience=None, resource=None, scope=None):
    """Form fields for a token exchange. subject_token and subject_token_type are required."""
    if not subject_token or not subject_token_type:
        raise ValueError("subject_token and subject_token_type are required")
    body = {"grant_type": GRANT, "subject_token": subject_token,
            "subject_token_type": subject_token_type}
    for key, value in (("audience", audience), ("resource", resource), ("scope", scope)):
        if value:
            body[key] = value
    return body


def read_response(resp):
    if resp.get("error") == "invalid_target":
        return "the AS cannot serve that downstream target"
    if "access_token" not in resp or "issued_token_type" not in resp:
        return "bad response: access_token and issued_token_type are required"
    return f"got a {resp.get('token_type', 'unknown')} token, expires_in={resp.get('expires_in', '?')}"


def outbound_headers(inbound, downstream):
    if downstream == inbound:
        raise PermissionError("token passthrough is forbidden: use a token issued for the downstream API")
    return {"Authorization": f"Bearer {downstream}"}


inbound = "synthetic-inbound-token"
body = exchange_request(inbound, SUBJECT_TOKEN_TYPE, audience="https://api.other.example.com")
print(sorted(body))
print(body["grant_type"])
print(read_response({"access_token": "x", "issued_token_type": "t", "token_type": "Bearer", "expires_in": 300}))
print(read_response({"access_token": "x"}))
print(read_response({"error": "invalid_target"}))
try:
    outbound_headers(inbound, inbound)
except PermissionError as exc:
    print("refused:", exc)
print(list(outbound_headers(inbound, "synthetic-downstream-token")))
```

```bash
python exchange_demo.py
```

**You should see:**

```text
['audience', 'grant_type', 'subject_token', 'subject_token_type']
urn:ietf:params:oauth:grant-type:token-exchange
got a Bearer token, expires_in=300
bad response: access_token and issued_token_type are required
the AS cannot serve that downstream target
refused: token passthrough is forbidden: use a token issued for the downstream API
['Authorization']
```

**Why:** the request fields and the response rules are RFC 8693 as recorded in resources.md: `subject_token` and `subject_token_type` are required (the lab uses the identifier `urn:ietf:params:oauth:token-type:access_token`, which section 3 registers for an access token issued by the given AS, so this is a complete request body; the printed output does not change), `audience` or `resource` name the target, the response must carry `access_token` and `issued_token_type`, and `invalid_target` means the AS cannot serve the target. The guard is the MCP rule: the server MUST NOT pass through the token it received, and an upstream API gets its own token (common mistake 14). The script prints field names and decisions, never token values. Delegation keeps both identities visible through the `act` claim, and impersonation treats A as B. Which of these a downstream AS supports is not covered by the MCP pages. If it does not support exchange, use a separate credential for each API (lesson 3.16).

---

## Step 21 (added 2026-11, deepening) — Check a client-credentials assertion and a public-client setting

Lesson 3.17 and 3.18. A nightly job has no browser. The OAuth Client Credentials extension (`io.modelcontextprotocol/oauth-client-credentials`) lets it prove itself with a signed JWT assertion. You check the claim rules on synthetic data. No signing, no network.

**Do this.** Create `assertion_check.py`.

```python
AS_ISSUER = "https://auth.example.com"
TOKEN_ENDPOINT = "https://auth.example.com/token"
NOW = 1_800_000_000  # a fixed, synthetic time


def assertion_claims(client_id, aud, lifetime=300, with_exp=True):
    claims = {"iss": client_id, "sub": client_id, "aud": aud, "iat": NOW}
    if with_exp:
        claims["exp"] = NOW + lifetime
    return claims


def assertion_problems(claims, client_id, issuer):
    problems = []
    if claims.get("iss") != client_id:
        problems.append("iss must be the client ID")
    if claims.get("sub") != client_id:
        problems.append("sub must be the client ID")
    aud = claims.get("aud")
    if (aud if isinstance(aud, list) else [aud]) != [issuer]:
        problems.append("aud must be the AS issuer as the only value")
    for name in ("exp", "iat"):
        if name not in claims:
            problems.append(f"missing {name}")
    return problems


def public_client_ok(as_meta):
    return "none" in as_meta.get("token_endpoint_auth_methods_supported", [])


CID = "my-service"
print("good:", assertion_problems(assertion_claims(CID, AS_ISSUER), CID, AS_ISSUER))
print("token endpoint as aud:", assertion_problems(assertion_claims(CID, TOKEN_ENDPOINT), CID, AS_ISSUER))
print("two audiences:", assertion_problems(assertion_claims(CID, [AS_ISSUER, TOKEN_ENDPOINT]), CID, AS_ISSUER))
print("no exp:", assertion_problems(assertion_claims(CID, AS_ISSUER, with_exp=False), CID, AS_ISSUER))
print("wrong sub:", assertion_problems(dict(assertion_claims(CID, AS_ISSUER), sub="someone-else"), CID, AS_ISSUER))
print("public client ok on ['none']:", public_client_ok({"token_endpoint_auth_methods_supported": ["none"]}))
print("public client ok on ['private_key_jwt']:",
      public_client_ok({"token_endpoint_auth_methods_supported": ["private_key_jwt"]}))
```

```bash
python assertion_check.py
```

**You should see:**

```text
good: []
token endpoint as aud: ['aud must be the AS issuer as the only value']
two audiences: ['aud must be the AS issuer as the only value']
no exp: ['missing exp']
wrong sub: ['sub must be the client ID']
public client ok on ['none']: True
public client ok on ['private_key_jwt']: False
```

**Why:** the client-credentials page says the assertion "typically includes" `iss` and `sub` set to the client ID, `aud` set to the AS `issuer`, plus `exp` and `iat`. It lists these claims as typical. The `aud` rule is the one it states firmly: the AS `issuer` as the only value, and the page says RFC 10070 disallows the token endpoint URL that RFC 7523 allowed, which is why the second line fails. The `iss`/`sub` checks and the `missing exp` and `missing iat` checks in this script are the course's strict reading, not a rule the page states. The normative claim list is in the ext-auth spec, which was not opened for this course. (RFC 10070 itself was not opened for this course, see lesson section 7.) The signed assertion is the recommended form because client secrets are long-lived credentials. The last two lines show `token_endpoint_auth_method` from lesson 3.17: `"none"` is a public client that relies on PKCE, and an AS that accepts only other methods would turn such a client away. Your server needs nothing new for machine clients. The same verifier from step 17 checks the token that comes out of the exchange. The extension is opt-in and client support varies. The Python SDK classes for it (lesson Part 9) need a PEM private key and were not run here.

---

## Step 22 (added 2026-11, deepening) — Model the Host and Origin allow-list and the HTTPS downgrade

Lesson section 6, "TLS, proxy, Host and CORS". Behind a real hostname the SDK refuses every request until you give it an allow-list. You model the documented rules on synthetic data, because the lab server runs on `127.0.0.1`. This models the documented behaviour, not the SDK's code. The docs do not state whether `Host` or `Origin` is checked first, so every case below has only one bad value.

**Do this.** Create `proxy_rules.py`.

```python
ALLOWED_HOSTS = ["mcp.example.com", "mcp.example.com:*"]
ALLOWED_ORIGINS = ["https://app.example.com"]


def host_allowed(host_header, allowed_hosts):
    """Entries are exact strings, and ':*' matches any port."""
    for entry in allowed_hosts:
        if entry == host_header:
            return True
        if entry.endswith(":*"):
            name, _, port = host_header.rpartition(":")
            if name and port.isdigit() and name == entry[:-2]:
                return True
    return False


def gate(host, origin):
    if not host_allowed(host, ALLOWED_HOSTS):
        return "421"
    if origin is not None and origin not in ALLOWED_ORIGINS:
        return "403"
    return "passes to the token check"


def follow_redirect(current, location):
    if current.startswith("https://") and location.startswith("http://"):
        return "refused: would downgrade HTTPS to plain HTTP"
    return "followed"


for host, origin in [
    ("mcp.example.com", None),
    ("mcp.example.com:8443", None),
    ("evil.example.net", None),
    ("mcp.example.com", "https://evil.example.net"),
    ("mcp.example.com", "https://app.example.com"),
    ("mcp.example.com.evil.net", None),
]:
    print(host, origin, "->", gate(host, origin))

print(follow_redirect("https://mcp.example.com/mcp", "http://mcp.example.com/mcp/"))
print(follow_redirect("https://mcp.example.com/mcp", "https://mcp.example.com/mcp/"))
```

```bash
python proxy_rules.py
```

**You should see:**

```text
mcp.example.com None -> passes to the token check
mcp.example.com:8443 None -> passes to the token check
evil.example.net None -> 421
mcp.example.com https://evil.example.net -> 403
mcp.example.com https://app.example.com -> passes to the token check
mcp.example.com.evil.net None -> 421
refused: would downgrade HTTPS to plain HTTP
followed
```

**Why:** entries are exact strings and `:*` matches any port, so the look-alike host `mcp.example.com.evil.net` is refused. A bad `Host` gets `421 Misdirected Request` (a plain-text response, with the rejected host only in the server log). A bad `Origin` gets `403`. In the real SDK you pass the allow-lists as `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)` to `mcp.streamable_http_app(transport_security=...)`. The import is `from mcp.server.transport_security import TransportSecuritySettings` (the authorization tutorial: "Import the class from `mcp.server.transport_security`"; resources.md fact 72). Check it against your installed `mcp` (common mistake 11 and 27). The last two lines are the redirect failure: a TLS-terminating proxy that does not pass the original scheme makes the app redirect `/mcp` to an `http://` address, and the Python client refuses. The fix is on the server side: `uvicorn server:app --proxy-headers --forwarded-allow-ips='<proxy address>'`. A browser client also needs CORS: `allow_origins` mirrored in `allowed_origins=`, `allow_headers` set, and middleware that answers preflight before authentication and exposes `WWW-Authenticate` (common mistake 29). CLI clients, Inspector CLI and Claude Code do not use CORS. Last, `@mcp.custom_route("/health", ...)` is never authenticated, so put nothing secret in it (common mistake 30).

---

## Step 23 (added 2026-11, deepening) — Score two authorization servers against the tutorial's checklist

Lesson 3.19. The resource server never issues tokens, so a real deployment needs an authorization server that fits. You apply the official tutorial's checklist to two synthetic metadata documents. No network.

**Do this.** Create `as_checklist.py`.

```python
def as_gaps(meta):
    gaps = []
    if not meta.get("code_challenge_methods_supported"):
        gaps.append("code_challenge_methods_supported missing: spec-following clients will refuse to connect")
    if meta.get("client_id_metadata_document_supported") is not True:
        gaps.append("no CIMD support")
    if not (meta.get("jwks_uri") or meta.get("introspection_endpoint")):
        gaps.append("no jwks_uri or introspection_endpoint to verify tokens")
    if "none" not in meta.get("token_endpoint_auth_methods_supported", []):
        gaps.append("public clients (none) not accepted")
    if meta.get("authorization_response_iss_parameter_supported") is not True:
        gaps.append("does not advertise iss in authorization responses")
    return gaps


GOOD = {
    "issuer": "https://auth.example.com",
    "jwks_uri": "https://auth.example.com/jwks",
    "token_endpoint_auth_methods_supported": ["none"],
    "code_challenge_methods_supported": ["S256"],
    "client_id_metadata_document_supported": True,
    "authorization_response_iss_parameter_supported": True,
}
PKCE_OMITTED = {k: v for k, v in GOOD.items()
                if k not in ("code_challenge_methods_supported",
                             "authorization_response_iss_parameter_supported")}

for name, meta in [("good", GOOD), ("pkce omitted", PKCE_OMITTED)]:
    gaps = as_gaps(meta)
    print(f"{name}: no gaps" if not gaps else f"{name}:")
    for gap in gaps:
        print("  -", gap)
print("Not checkable from metadata: audience (aud), short-lived tokens, rotated refresh tokens, scope definition.")
```

```bash
python as_checklist.py
```

**You should see:**

```text
good: no gaps
pkce omitted:
  - code_challenge_methods_supported missing: spec-following clients will refuse to connect
  - does not advertise iss in authorization responses
Not checkable from metadata: audience (aud), short-lived tokens, rotated refresh tokens, scope definition.
```

**Why:** the first two items are the tutorial's warning that "some products support PKCE but leave this value out, and clients that follow the specification then refuse to connect". The `iss` item is SEP-2468 (lesson 3.12). The last line lists the checklist items that metadata cannot prove: you test them with real tokens (the `aud` claim must match your server URL, access tokens must be short-lived, refresh tokens rotated). Keycloak does not serve Protected Resource Metadata. The page says RFC 9728 "is for an MCP server and not for an authorization server like Keycloak", so your MCP server publishes it.

---

## Step 24 (added 2026-11, deepening, optional) — Start a real authorization server: Keycloak

Lesson 3.19 and Part 10. **Optional stretch; budget a session.** Keycloak's MCP features (CIMD, resource indicators, conformance to the newer MCP revisions) are labelled **Experimental** by Keycloak. The static-token server and steps 17 to 23 already meet this topic's outcome. This step needs Docker. It is free and local, with no account. The image download size was not checked. This step is self-contained from start to finish: Keycloak stays running until the last item, and lesson Part 10 is the shorter outline of the same stack. You need three terminals.

**Do this**

1. Start Keycloak in dev mode. The admin name and password here are throwaway values for a container bound to your own loopback address. Never reuse a real password.

   ```bash
   docker run -p 127.0.0.1:8080:8080 \
     -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
     quay.io/keycloak/keycloak:26.8.2 start-dev
   ```

2. When the log says it has started, open `http://localhost:8080/admin` and sign in.
3. **Keep this container running for the rest of the step.** Do not press Ctrl+C in terminal 1. Open a new terminal (terminal 3) for the other commands. Stop your earlier lab servers first so port 8000 and 8030 are free (not strictly needed, but it avoids confusion).
4. Create a realm, a user and a client in the admin console. These steps follow the Keycloak getting-started guide (resources.md fact 78). The names are throwaway values for a container on your own machine.
   - **Realm:** "Manage realms" > "Create realm". Realm name `myrealm`. Click "Create".
   - **User:** make sure `myrealm` is the current realm. "Users" > "Create new user". Username `myuser`, any first and last name, "Create". Then the "Credentials" tab > "Set password". Choose a throwaway password and switch "Temporary" to "Off". Never reuse a real password.
   - **Client for Inspector:** current realm `myrealm`. "Clients" > "Create client". Client type `OpenID Connect`, Client ID `myclient`, "Next". Confirm "Standard flow" is enabled, "Next". Under "Login settings" set **Valid redirect URIs** to `http://127.0.0.1:6276/oauth/callback` (Inspector's default CLI callback, fact 26). Save.
   - The guide does not say whether to make the client public or confidential, and it says nothing about PKCE or loopback redirects. Leave the "Client authentication" setting as the form offers it, and record what it was. If Keycloak insists on a secret, copy it into an environment variable (`export KC_CLIENT_SECRET=...`), never into a file, and add `--client-secret "$KC_CLIENT_SECRET"` in the Inspector command below.
5. Create the client scope `mcp:tools` (type `Optional`) with an `Audience` mapper whose `Included Custom Audience` is your MCP server URL, `http://localhost:3000/mcp` (lesson 3.19, fact 43). Whether `myclient` must also have `mcp:tools` assigned on its own "Client scopes" tab is not covered by the pages opened (content team's guess: yes). If the token you get later lacks `mcp:tools`, look there first.
6. **Find the issuer and the metadata URL.** The getting-started guide shows only the path `/realms/myrealm`. So the issuer form `http://localhost:8080/realms/myrealm` is an inference, not a documented fact. The issuer has a path, so the spec gives three places to look (fact 8). Try them from terminal 3, and use whichever answers `200`:

   ```bash
   for u in \
     http://localhost:8080/.well-known/oauth-authorization-server/realms/myrealm \
     http://localhost:8080/.well-known/openid-configuration/realms/myrealm \
     http://localhost:8080/realms/myrealm/.well-known/openid-configuration
   do
     printf '%s  ' "$u"; curl -s -o /dev/null -w '%{http_code}\n' "$u"
   done
   ```

   Which of these Keycloak serves is **not verified** (the URLs are computed from the spec's rules, not taken from a Keycloak page). Open the one that returned `200` (`curl -s <url>`) and find the `issuer` value in the JSON. Look at `code_challenge_methods_supported` and `authorization_response_iss_parameter_supported` too, and write them in `observations.md`. Set `METADATA_URL` to the URL that worked and `ISSUER` to the **exact** `issuer` string in the JSON, character for character. If the `issuer` differs from what you used to build the URL, a spec-following client must not use the document (fact 8).
7. **Run the lesson's Part 7 server** (resources.md reference code D) in terminal 2, with `ISSUER` and `METADATA_URL` edited as in item 6, `MCP_SERVER_URL = "http://localhost:3000/mcp"`, port 3000. It fetches the metadata at startup and exits if Keycloak is unreachable. Check it as the tutorial does:

   ```bash
   curl -i -X POST http://localhost:3000/mcp
   curl http://localhost:3000/.well-known/oauth-protected-resource/mcp
   ```

   The first should print a `401` with `WWW-Authenticate`; the second should print the Protected Resource Metadata document.
8. **Run the full flow with Inspector, using the pre-registered client (the main route).** In terminal 3:

   ```bash
   npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --transport http \
     --protocol-era modern \
     --client-id myclient \
     --method tools/call --tool-name add --tool-arg a=2 b=3
   ```

   Inspector opens a browser at Keycloak. Sign in as `myuser`. The redirect lands on `http://127.0.0.1:6276/oauth/callback`. If it prints `EADDRINUSE`, that port is busy (fact 26). `--relogin` discards stored tokens if you need to start again (fact 76). Every flag here is from the tutorial and the Inspector page; the combination against Keycloak was not run.
9. **Optional: the CIMD route.** `--client-metadata-url https://app.example.com/oauth/client-metadata.json` needs a client metadata document that you host at a public HTTPS URL, which Keycloak "must be able to fetch" (fact 78). A learner on a laptop has no such host, so skip this unless you already have one. It also needs Keycloak's experimental features (`--features=cimd,resource-indicators`, restart the container with the flags added after `start-dev`; that combination is a guess, fact 44) and the CIMD client policy from fact 43. A new container may not keep the realm you made (not verified), so decide on the flags before you build the realm.
10. When you are done, stop the Part 7 server with Ctrl+C, then stop the container with Ctrl+C in terminal 1.

**Plain HTTP warning (not verified).** Dev-mode Keycloak serves plain HTTP on `localhost:8080`, but the spec says all authorization server endpoints MUST be HTTPS (fact 17). A client that follows the spec strictly may refuse an `http://localhost` issuer. Whether Inspector or the Python SDK accepts one is **not verified** (fact 80): no page opened says so. If Inspector or your server refuses it, record the exact message in `observations.md`. That message is the useful result of this step, and you have not made a mistake.

**You should see:** item 2, the admin console login page. Items 4 and 5, the realm, user, client, scope and mapper saved. Item 6, at least one URL answering `200`, and a JSON document with an `issuer`. Item 7, a `401` with `WWW-Authenticate` and then the metadata document. Item 8, a browser sign-in and then the result of `add` (`5`) in the terminal. That outcome is what the pages describe, not something the content team ran. It may fail on the plain-HTTP point above, a scope or audience mismatch, or your Keycloak version, so record in `observations.md` what happened, including any error text. If a step fails, check the Keycloak pages in resources.md before you change anything.

**Why:** this is the only way in this course to see an authorization server sign users in and issue tokens that your Part 6 verifier can check, with `ISSUER` set to the exact `issuer` string in the AS metadata. The pre-registered route works because you told Keycloak the exact redirect URI in advance, so nothing needs a public HTTPS host. Your MCP server publishes the Protected Resource Metadata, not Keycloak (fact 43). If an Inspector run shows `auth_required` after a good login, the server refused the new token. The message is the same for `401` and `403`, so re-test with `curl -i` and the token (common mistake 31): a `401` points to `iss`, `aud` or the clock, and a `403` points to a `scope` claim that lacks `mcp:tools` (fact 72).

---

## Finish

1. Stop the server with Ctrl+C.
2. Keep `server.py`, `refusal_demo.py`, `client.py` and `observations.md`. Topic 5.7 turns the refusal into an automated test. (Added 2026-11: also keep `cimd_check.py`, `discovery_urls.py` and `registration_rules.py`.) (Added 2026-11, deepening: also keep `jwt_offline.py`, `scope_server.py`, `stepup_sim.py` and `limiter_demo.py`.)
3. Leave the virtual environment with `deactivate` when you stop for the day.
4. Answer all ten "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A server answering over HTTP with no token asked for.
- [ ] A `ValueError` from passing only one of `token_verifier=` and `auth=`.
- [ ] A clear startup error when `NOTES_DEMO_TOKEN` is missing, with no value in it.
- [ ] `401` with a `WWW-Authenticate` header for no token and for a wrong token.
- [ ] The `401` body, and the Protected Resource Metadata document.
- [ ] The SDK client printing `['whoami']` with the token on the `httpx2.AsyncClient`.
- [ ] A good token refused because of the wrong `resource`, and again because of the wrong scope, with the status codes written down.
- [ ] The in-memory client getting in with no token.
- [ ] (added 2026-11) A CIMD check that passes the spec example and flags a trailing slash, an `http` URL, a missing path and a missing `client_name`.
- [ ] (added 2026-11) The two Protected Resource Metadata URLs for an MCP URL, and your own server's status at each.
- [ ] (added 2026-11) CIMD chosen over DCR when both are offered, and an `iss` mismatch stopping the flow.
- [ ] (added 2026-11) Inspector's refusal of your server, with what it showed written in `observations.md`.
- [ ] (added 2026-11, deepening) A signed-token check that refuses a wrong key, issuer, audience, expiry, a missing `exp` and `alg none`, and that raises for an unreachable key endpoint instead of returning `401`.
- [ ] (added 2026-11, deepening) A read-only token reaching `delete_note`, with the real response body copied into `observations.md`, and the step-up simulation succeeding for one client and failing for the other.
- [ ] (added 2026-11, deepening) A limiter that refuses the third call with `429` and `Retry-After: 50`, and shows why a caller-set name is the wrong key.
- [ ] (added 2026-11, deepening) A token-exchange request with the required fields, and a guard that refuses to forward the inbound token.
- [ ] (added 2026-11, deepening) The client-credentials assertion rules, the Host and Origin allow-list model, and the authorization-server checklist.
- [ ] (optional, step 24) Keycloak running with a realm, user and client, the exact `issuer` copied from its metadata, and what Inspector did (success, or the exact refusal message) written in `observations.md`.
