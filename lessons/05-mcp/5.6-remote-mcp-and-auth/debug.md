Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `rota_server.py`, `rota_client.py`, `smoke.py`, `leak_check_rota.py` and the outputs stated for them. It also covers `outage_bug.py` in the second bonus (added 2026-11, deepening), which needs `pip install "pyjwt[crypto]>=2.14"`.

# 5.6 Debug task — the on-call rota server

A colleague wrote this remote MCP server and its client, and says both are finished. The server starts, and it refuses a call with no token. It has **3 planted faults** across the two files. Each one matches a common mistake from `lesson.md` section 8. (A separate one-fault bonus about client registration was added 2026-11, and a second one-fault bonus about signed-token checks was added 2026-11 as part of the deepening. Both are at the end of this file.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. No model call, no cloud account. Everything runs on `127.0.0.1`.

**Before you start.** Activate the lab's virtual environment (`mcp[cli]` and `httpx` installed). Stop any other server from the lab or the exercise. Work in a new folder.

All data and all tokens are synthetic.

---

## Background

The team runs two rota servers: this one, and a staging copy at another address. Their token table lists one token for each server. Both servers share the same table. A token issued for the staging server must not work on this server.

---

## The code

Save this as `rota_server.py`.

```python
"""On-call rota MCP server. Learning prototype."""
import hmac
import logging
import os
from typing import Literal

from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("rota")

RESOURCE = "http://127.0.0.1:8020/mcp"
STAGING_RESOURCE = "http://127.0.0.1:9020/mcp"

ON_CALL = {  # synthetic data
    "payments": "Priya (until Friday 09:00)",
    "search": "Tomas (until Monday 09:00)",
}


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"{name} is not set. Set it, then start the server.")
    return value


ISSUED = [  # the shared token table: (token, client_id, the server it was issued for)
    (_require("ROTA_TOKEN"), "rota-dashboard", RESOURCE),
    (_require("ROTA_STAGING_TOKEN"), "staging-tester", STAGING_RESOURCE),
]


class SharedTableVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        logger.info("verify_token called with %s", token)
        for known, client_id, resource in ISSUED:
            if hmac.compare_digest(token.encode(), known.encode()):
                return AccessToken(token=token, client_id=client_id,
                                   scopes=["rota:read"], resource=resource)
        return None


mcp = MCPServer(
    "Rota",
    token_verifier=SharedTableVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["rota:read"],
    ),
)


@mcp.tool()
def on_call(team: Literal["payments", "search"]) -> str:
    """Say who is on call for one team right now.

    Use this when the user asks who to contact about an incident.
    """
    caller = get_access_token()
    logger.info("on_call(%s) asked by %s", team, caller.client_id if caller else "anonymous")
    return f"{team}: {ON_CALL[team]}"


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=8020)
```

Save this as `rota_client.py`.

```python
"""Lists the rota server's tools. Learning prototype."""
import asyncio
import os

from mcp import Client
from mcp.client.streamable_http import streamable_http_client

URL = "http://127.0.0.1:8020/mcp"


async def main() -> None:
    token = os.environ["ROTA_TOKEN"]
    transport = streamable_http_client(URL, headers={"Authorization": f"Bearer {token}"})
    async with Client(transport) as client:
        result = await client.list_tools()
        print([tool.name for tool in result.tools])


asyncio.run(main())
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I test the staging rota server. By accident I pointed my script at the real one and used my staging token. It let me in. I thought my token only worked on staging." A second person adds: "The server prints a warning every time it starts. It mentions something being deprecated. We have been ignoring it."

**Symptom 2.** "Security review: the server's log holds complete bearer tokens, one per request. It also holds the wrong tokens that people sent by mistake, and one of those looks like somebody's real password for another system."

**Symptom 3.** "`python rota_client.py` dies at once with an error about an argument it did not expect. It never reaches the server. The colleague who wrote it says it is copied from a tutorial that worked last year."

---

## Reproduce the symptoms

In **two** terminals, set two different made-up strings. Never use a real credential.

```bash
export ROTA_TOKEN="made-up-rota-string"
export ROTA_STAGING_TOKEN="made-up-staging-string"
```

Terminal 1: start the server and keep its output in a file.

```bash
python rota_server.py 2>&1 | tee server.log
```

Terminal 2: save this as `smoke.py`. It is test scaffolding, not part of the faulty code.

```python
"""Three hand-written calls to the rota server. Test scaffolding. Prints no token."""
import os

import httpx

URL = "http://127.0.0.1:8020/mcp"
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
    print(label, r.status_code)


call("no token:     ")
call("rota token:   ", os.environ["ROTA_TOKEN"])
call("staging token:", os.environ["ROTA_STAGING_TOKEN"])
```

Also save this as `leak_check_rota.py`. It reads the tokens from the environment, so you never type one into a search command.

```python
"""Looks for token values in the server log. Test scaffolding."""
import os
from pathlib import Path

log = Path("server.log").read_text()
for name in ["ROTA_TOKEN", "ROTA_STAGING_TOKEN"]:
    print(name, "value found in server.log:", os.environ[name] in log)
```

Run all three in terminal 2:

```bash
python smoke.py
python leak_check_rota.py
python rota_client.py
```

**With the code as given, you should see:**

| Command | Result |
|---|---|
| Starting the server | It starts. A warning that mentions deprecation may appear in the startup output |
| `smoke.py` | `no token:` shows `401`. `rota token:` and `staging token:` show the **same** status as each other, and it is not `401` or `403` (expected `200`) |
| `leak_check_rota.py` | Two lines that end in `True` |
| `rota_client.py` | A traceback. The last line is an error about an unexpected argument |

The content team could not run this. If the `rota token:` line shows `400`, authentication still passed, and the fault is still a fault: compare the two token lines with each other. If the warning does not show, find the fault from symptom 1's first report.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults. Change as little as you can. Do not rewrite the tool, the token table or `smoke.py`.
3. Restart the server (with `tee`, as above, so that `server.log` is fresh) and run the three commands again.

**When all three are fixed, you should see:**

| Command | Result |
|---|---|
| Starting the server | No deprecation warning |
| `smoke.py` | `no token:` shows `401`. `rota token:` is unchanged. `staging token:` now shows a refusal: `401` or `403` |
| `leak_check_rota.py` | Two lines that end in `False` |
| `rota_client.py` | `['on_call']` |
| `server.log` | You can still tell from the log that tokens were checked and who was let in |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Answer in one or two sentences: someone suggests fixing symptom 1 by deleting the staging row from the token table. Why is that not the fix?

Then compare your work with `solution.md`.

---

## Bonus (added 2026-11) — the dashboard that cannot sign in

The rota dashboard is a browser-based MCP client. Its team uses a Client ID Metadata Document instead of registering by hand. This bonus has **one** planted fault, separate from the three above. It matches a common mistake from `lesson.md` section 8.

The dashboard's `client_id` is `https://app.example.com/oauth/client-metadata.json`. The team's file is served at exactly that URL. All data is synthetic.

```json
{
  "client_id": "https://app.example.com/oauth/client.json",
  "client_name": "Rota Dashboard",
  "client_uri": "https://app.example.com",
  "redirect_uris": ["http://127.0.0.1:3000/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

**Symptom 4.** "The authorization server's metadata says it supports client ID metadata documents. When the dashboard starts sign-in, the AS rejects the request as an invalid client. The browser never shows a sign-in page. Fetching the document with a browser or `curl` works fine and returns valid JSON with status 200. Nothing is wrong with the redirect URI: it is in the list."

**Your task.**

1. Name the cause in one sentence, and the numbered common mistake from section 8 it matches.
2. Fix it by changing as little as you can.
3. Check your fix. You can use `check_cimd(URL, doc)` from the lab's `cimd_check.py`, with `URL` set to the address above and `doc` set to the document. After the fix it should return an empty list.
4. Answer in one sentence: the team proposes a second fix, changing the URL the file is served from, to `.../client.json`. Would that also work, and what would then have to change?

Then compare your work with `solution.md`.

---

## Bonus 2 (added 2026-11, deepening) — the verifier that "handled" the outage

The team replaced the static-token verifier with a signed-token check. This bonus has **one** planted fault, separate from the faults above. It matches a common mistake from `lesson.md` section 8. It runs offline: the script makes its own key pair and uses a stand-in function for the key endpoint, as in lab step 17. All tokens are synthetic. Install the library once if you have not: `pip install "pyjwt[crypto]>=2.14"`.

Save this as `outage_bug.py`.

```python
"""Signed-token decisions, offline. Learning prototype."""
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

ISSUER = "https://auth.example.com"
AUDIENCE = "http://localhost:3000/mcp"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PUBLIC = KEY.public_key()


def sign(**changes):
    claims = {"iss": ISSUER, "aud": AUDIENCE, "scope": "mcp:tools",
              "exp": int(time.time()) + 3600}
    claims.update(changes)
    return jwt.encode(claims, KEY, algorithm="RS256")


def key_endpoint_up(token):
    """Stand-in for PyJWKClient.get_signing_key_from_jwt when the key endpoint works."""
    return PUBLIC


def key_endpoint_down(token):
    """Stand-in for an unreachable key endpoint."""
    raise jwt.PyJWKClientConnectionError("key endpoint unreachable")


def verify(token, get_key):
    try:
        key = get_key(token)
        return jwt.decode(token, key, algorithms=["RS256"], issuer=ISSUER,
                          audience=AUDIENCE, options={"require": ["exp"]})
    except jwt.PyJWTError:
        return None
    except jwt.PyJWKClientConnectionError:
        raise


def status_for(token, get_key):
    """The HTTP status family the server would send."""
    try:
        return "200" if verify(token, get_key) else "401"
    except jwt.PyJWKClientConnectionError:
        return "5xx"


for label, token, get_key in [
    ("good token", sign(), key_endpoint_up),
    ("wrong audience", sign(aud="http://localhost:4000/mcp"), key_endpoint_up),
    ("key endpoint down", sign(), key_endpoint_down),
]:
    print(f"{label:<20}{status_for(token, get_key)}")
```

**Symptom 5.** "Last Tuesday our identity provider had an outage. Every user of the remote server was told their login had expired and was sent to sign in again, and the sign-in page was down too, so nobody could get back in. Our monitoring showed the MCP server answering quickly with ordinary refusals and no errors. The person on call said the server had 'handled it gracefully'. The code even has a branch that is meant to deal with an unreachable key endpoint."

Run it:

```bash
python outage_bug.py
```

**With the code as given, you should see:**

```text
good token          200
wrong audience      401
key endpoint down   401
```

**Your task.**

1. Name the cause in one sentence, the line or lines responsible, and the numbered common mistake from `lesson.md` section 8 it matches.
2. Fix it by changing as little as you can. Do not add new checks and do not change `status_for`.
3. Run it again. The first two lines must not change. The third line must show the outage family and not a refusal.
4. Answer in one or two sentences: someone suggests letting every request through while the key endpoint is down, "so that users are not locked out". Why is that wrong?

Then compare your work with `solution.md`.
