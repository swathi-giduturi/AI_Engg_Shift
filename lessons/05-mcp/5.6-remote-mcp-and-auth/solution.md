Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.6 Solutions — exercise and debug task

**Map to the files.** `exercise.md` Part A = "Exercise Part A" below. `debug.md` (the three faults) = "Debug task". `exercise.md` Part B (added 2026-11) = "Exercise Part B (added 2026-11)". `debug.md` bonus fault (added 2026-11) = "Debug bonus (added 2026-11)". `exercise.md` Part C (added 2026-11, deepening) = "Exercise Part C". `debug.md` Bonus 2 (added 2026-11, deepening) = "Debug bonus 2".

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Exercise Part A — the protected deploy-freeze board

### A.1 Reference `freeze_server.py`

```python
"""Deploy-freeze board MCP server. Learning prototype, not production."""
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
logger = logging.getLogger("freeze")

PORT = 8010
RESOURCE = f"http://127.0.0.1:{PORT}/mcp"        # this server's own URL, written once
OTHER_RESOURCE = "http://127.0.0.1:9999/mcp"     # stands in for a different server

FREEZES = {  # synthetic data
    "payments": {"frozen": True, "until": "2026-12-02", "reason": "Year-end audit"},
    "search": {"frozen": False, "until": None, "reason": None},
    "checkout": {"frozen": True, "until": "2026-11-30", "reason": "Sale weekend"},
}

CALLERS = [  # (environment variable, client_id, scopes, resource the token was issued for)
    ("FREEZE_TOKEN_CI", "ci-bot", ["freeze:read"], RESOURCE),
    ("FREEZE_TOKEN_OPS", "ops-oncall", ["freeze:read"], RESOURCE),
    ("FREEZE_TOKEN_NO_SCOPE", "intern-laptop", [], RESOURCE),
    ("FREEZE_TOKEN_OTHER_AUDIENCE", "billing-bot", ["freeze:read"], OTHER_RESOURCE),
]


def load_known_tokens():
    """Read every token from the environment. Fail clearly, and never show a value."""
    missing = [name for name, _, _, _ in CALLERS if not os.getenv(name)]
    if missing:
        raise RuntimeError(
            "Missing environment variables: " + ", ".join(missing)
            + ". Set them, then start the server."
        )
    known = [(os.environ[name], client_id, scopes, resource)
             for name, client_id, scopes, resource in CALLERS]
    if len({value for value, _, _, _ in known}) != len(known):
        raise RuntimeError(
            "Two FREEZE_TOKEN_* variables hold the same value. Give each caller its own token."
        )
    return known


KNOWN = load_known_tokens()


class EnvTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        presented = token.encode()
        found = None
        for value, client_id, scopes, resource in KNOWN:
            if hmac.compare_digest(presented, value.encode()):
                found = AccessToken(token=token, client_id=client_id,
                                    scopes=list(scopes), resource=resource)
        if found is None:
            logger.info("a bearer token was rejected")
        return found


mcp = MCPServer(
    "Freeze board",
    token_verifier=EnvTokenVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["freeze:read"],
        validate_token_resource=True,
    ),
)


def _caller() -> str:
    token = get_access_token()
    return token.client_id if token is not None else "anonymous"


def _line(service: str, with_reason: bool) -> str:
    record = FREEZES[service]
    if not record["frozen"]:
        return f"{service}: not frozen"
    text = f"{service}: FROZEN until {record['until']}"
    if with_reason:
        text += f" (reason: {record['reason']})"
    return text


@mcp.tool()
def list_freezes() -> str:
    """List every service and whether deployments to it are frozen.

    Use this when the user asks what is frozen, or before any deployment
    when you do not know which service is affected. Returns one line per service.
    """
    logger.info("list_freezes called by %s", _caller())
    return "\n".join(_line(service, with_reason=False) for service in FREEZES)


@mcp.tool()
def get_freeze(service: Literal["payments", "search", "checkout"]) -> str:
    """Say whether one service is frozen, until when, and why.

    Use this when the user names a service. If you do not know the service
    name, call list_freezes first.
    """
    logger.info("get_freeze(%s) called by %s", service, _caller())
    return _line(service, with_reason=True)


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=PORT)
```

### A.2 Reference `probe.py`

```python
"""Refusal check for the freeze board. Hand-written HTTP calls. Prints no token."""
import os
import sys

import httpx

BASE = "http://127.0.0.1:8010"
URL = BASE + "/mcp"
METADATA_URL = BASE + "/.well-known/oauth-protected-resource/mcp"

BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {}}}}
BASE_HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list",
}


def probe(token=None):
    """Send one tools/list request. Return (status code, WWW-Authenticate header)."""
    headers = dict(BASE_HEADERS)
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    r = httpx.post(URL, json=BODY, headers=headers, timeout=10.0)
    return r.status_code, r.headers.get("www-authenticate") or ""


def refused_with_401(status, challenge):
    return status == 401 and challenge.startswith("Bearer") and "resource_metadata" in challenge


def refused(status, challenge):
    return status in (401, 403)


def allowed(status, challenge):
    return status not in (401, 403)


def main():
    env = os.environ
    cases = [  # (case name, token or None, the rule that makes it pass)
        ("no token", None, refused_with_401),
        ("wrong token", "not-a-real-token", refused_with_401),
        ("no-scope token", env["FREEZE_TOKEN_NO_SCOPE"], refused),
        ("other-audience token", env["FREEZE_TOKEN_OTHER_AUDIENCE"], refused),
        ("ci-bot token", env["FREEZE_TOKEN_CI"], allowed),
        ("ops-oncall token", env["FREEZE_TOKEN_OPS"], allowed),
    ]
    passed = 0
    try:
        for name, token, rule in cases:
            status, challenge = probe(token)
            ok = rule(status, challenge)
            passed += ok
            print(("PASS  " if ok else "FAIL  ") + f"{name:<22}{status}")
        r = httpx.get(METADATA_URL, timeout=10.0)
        ok = r.status_code == 200
        passed += ok
        print(("PASS  " if ok else "FAIL  ") + f"{'metadata document':<22}{r.status_code}")
    except httpx.HTTPError as exc:
        print(f"Could not reach the server at {BASE} ({type(exc).__name__}). Is it running?")
        sys.exit(2)
    total = len(cases) + 1
    print(f"{passed} of {total} passed")
    sys.exit(0 if passed == total else 1)


main()
```

### A.3 Reference `freeze_client.py`

```python
"""SDK client for the freeze board. Learning prototype."""
import asyncio
import os

import httpx2

from mcp import Client
from mcp.client.streamable_http import streamable_http_client


async def main() -> None:
    token = os.environ["FREEZE_TOKEN_CI"]
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(30.0, read=300.0),
    ) as http_client:
        transport = streamable_http_client("http://127.0.0.1:8010/mcp", http_client=http_client)
        async with Client(transport) as client:
            result = await client.list_tools()
            print(sorted(tool.name for tool in result.tools))


asyncio.run(main())
```

### A.4 Expected output

`python probe.py`, with the server running:

```text
PASS  no token              401
PASS  wrong token           401
PASS  no-scope token        <401 or 403>
PASS  other-audience token  <401 or 403>
PASS  ci-bot token          <real code, not 401 or 403>
PASS  ops-oncall token      <real code, not 401 or 403>
PASS  metadata document     <real code>
7 of 7 passed
```

Lines 3 and 4 show `401` or `403`: the docs do not say which one the SDK uses, so the code you see is the answer. The spec says `403` for insufficient scope. Lines 5 and 6 only need to be something other than a refusal; `200` is expected but not documented. The metadata line passes on `200`. Lines 1, 2 and the `PASS` on 3 and 4 are the proof this exercise is about.

`python freeze_client.py` prints `['get_freeze', 'list_freezes']`.

`python leak_check.py` prints four `PASS` lines.

### A.5 The reasoning for each decision

**The server's URL is one constant, `RESOURCE`.** It is used for `resource_server_url` and for the `resource` on the two accepted tokens. The audience check compares those two values. If they are typed twice, one typing slip (a different port, `localhost` in one place) makes the server refuse its own good tokens.

**The port goes on `run()`.** In SDK v2, transport settings such as `port` belong on `run()`, not on the constructor. The host is left at its default, `127.0.0.1`.

**All four variables are checked before anything else, and the error lists every missing name.** This is the "fail clearly" pattern from 1.6, extended to several variables. Reporting all of them at once saves the user from fixing one, restarting, and meeting the next. The error text holds names only. `os.getenv` followed by `if not value` also catches a variable that is set but empty.

**Equal tokens are rejected at startup.** This was not required. If two callers had the same token, the server could not tell them apart, and the log would name the wrong one. Refusing to start is cheaper than finding that out later.

**The verifier compares with `hmac.compare_digest`, on bytes, and does not stop at the first match.** The lesson's verifier uses `hmac.compare_digest`, which the Python docs describe as designed to prevent timing analysis (it avoids content-based short circuiting), so this one does too, for every token. The docs also warn that differing lengths can leak the length. The loop keeps going after a match so that it does about the same amount of work for each caller. That last point is this solution's own reasoning, not something the docs state.

**The verifier knows who a token belongs to. It does not decide whether that is enough.** It returns an `AccessToken` for `intern-laptop` and for `billing-bot` as well. `required_scopes` and `validate_token_resource=True` then refuse them. If the verifier returned `None` for those two, the probe would still show refusals, but you would have proved nothing about the settings. With a real authorization server the verifier is in the same position: it reads what the token says, and the settings apply the server's rules.

**`validate_token_resource=True` is written out.** Leaving it out behaves as `False` and prints an `MCPDeprecationWarning`. Then the `billing-bot` token, issued for another server, would be accepted. The spec says a server MUST only accept tokens issued for it.

**The log holds `client_id`, never the token.** A rejected token is logged as "a bearer token was rejected", with no part of the value. Even a wrong token can be a real secret that someone sent by mistake. Tokens in server logs are a named route to token theft.

**`logging.basicConfig(level=logging.INFO)` is set at the top.** It is the standard-library call that makes INFO lines visible. The 5.3 lesson does not say which log levels show by default, so without it your `logger.info` lines may not appear in `server.log`. If yours are missing, this is the first thing to check.

**`_caller()` handles `None`.** `get_access_token()` returns `None` outside an authenticated HTTP request, for example under the in-memory client. The tool must not crash there.

**`Literal[...]` validates `service`.** A value outside the three names is rejected before the function runs (5.3), so `FREEZES[service]` cannot raise `KeyError`.

**`probe.py` uses real HTTP, not `Client(mcp)`.** stdio and the in-memory client skip authorization entirely. A refusal check written with them passes with no token at all.

**The pass rules are functions, and they match what is documented.** Cases 1 and 2 demand `401` and the header, because the docs state that result. Cases 3 and 4 accept `401` or `403`, because the docs do not state the code. Cases 5 and 6 pass on "not refused". The script prints the real code each time, so nothing is hidden by the looser rules.

**The probe never prints headers.** It prints a name and a status code. A line such as `print(headers)` would put four tokens on the screen and into any saved output.

**The client puts the header on `httpx2.AsyncClient` and sets a timeout.** `streamable_http_client` no longer accepts `headers=`. A header on the HTTP client goes out on every request. Without `timeout`, `httpx2` allows only 5 seconds.

### A.6 Known limits of this answer

Do not fix these now.

- Four static tokens are a learning shortcut. They do not expire, cannot be revoked without a restart, and identify no real person. Production needs an authorization server and real token checks.
- Plain HTTP is acceptable only on `127.0.0.1`. A bearer token on plain HTTP can be read in transit.
- The verifier holds tokens for a caller with no scope and for another server only so that the settings can be tested. A real server would never be given another server's tokens.
- There are no automated tests. Topic 5.7 turns `probe.py` into tests.
- The tools do not check scopes per tool. Every accepted caller can use both. With only one scope and two read-only tools, there is nothing to separate.

---

## Debug task — the on-call rota server

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | `validate_token_resource` is left out, so the audience check is off | `AuthSettings(...)` in `rota_server.py` | 8 |
| 2 | The verifier logs every token it is given | `logger.info("verify_token called with %s", token)` | 4 |
| 3 | The token header is passed to `streamable_http_client(headers=...)` | `rota_client.py` | 6 |

### B.2 Why each symptom appears

**Symptom 1 — the staging token works here.** The verifier does its job correctly. It finds the staging token in the shared table and returns an `AccessToken` whose `resource` is the staging URL. Nothing then compares that `resource` with this server's own URL, because `validate_token_resource` is not set. When it is unset while `resource_server_url` is set, the SDK emits an `MCPDeprecationWarning` and behaves as `False`. The warning the team ignored was the SDK reporting this exact fault.

**Symptom 2 — tokens in the log.** The first line of `verify_token` writes the raw token at INFO level, and `logging.basicConfig(level=logging.INFO)` makes that level visible. The line runs before the comparison, so it records good tokens and wrong ones alike. A wrong token can be a real credential for something else, typed into the wrong place.

**Symptom 3 — the client dies at once.** `streamable_http_client` no longer accepts a `headers=` argument. Python raises the error when the function is called, before any request is made. That is why the server log shows nothing for this run. The code matches older tutorials.

### B.3 The fixes

In `rota_server.py`, two changes:

```python
class SharedTableVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        for known, client_id, resource in ISSUED:
            if hmac.compare_digest(token.encode(), known.encode()):
                logger.info("token accepted by the verifier for %s", client_id)   # fix 2
                return AccessToken(token=token, client_id=client_id,
                                   scopes=["rota:read"], resource=resource)
        logger.info("a bearer token was rejected")                               # fix 2
        return None


mcp = MCPServer(
    "Rota",
    token_verifier=SharedTableVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["rota:read"],
        validate_token_resource=True,                                            # fix 1
    ),
)
```

In `rota_client.py`, one change (and one new import, `import httpx2`):

```python
async def main() -> None:
    token = os.environ["ROTA_TOKEN"]
    async with httpx2.AsyncClient(                                               # fix 3
        headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(30.0, read=300.0),
    ) as http_client:
        transport = streamable_http_client(URL, http_client=http_client)
        async with Client(transport) as client:
            result = await client.list_tools()
            print([tool.name for tool in result.tools])
```

### B.4 Expected output after the fixes

```text
$ python smoke.py
no token:      401
rota token:    200
staging token: 401

$ python leak_check_rota.py
ROTA_TOKEN value found in server.log: False
ROTA_STAGING_TOKEN value found in server.log: False

$ python rota_client.py
['on_call']
```

The `staging token:` code may be `401` or `403`. The docs do not say which the SDK returns for a wrong `resource`. The `200` is an expectation for a hand-written request, not a documented result. What matters is that the two token lines now differ and the staging line is a refusal.

The server starts with no deprecation warning. `server.log` holds lines such as `token accepted by the verifier for rota-dashboard` and `a bearer token was rejected`.

Note the log line for the staging token: the verifier says "accepted ... for staging-tester", and the request is still refused. That is correct. The verifier recognised the token. The audience check refused it afterwards. The wording "accepted by the verifier" is chosen so that the log does not claim the request got in.

### B.5 The reasoning for each fix

**Fix 1: set `validate_token_resource=True`.** This is the audience check. The spec says a server MUST validate that a token was issued specifically for it and MUST NOT accept any other token. One line turns the check on and removes the warning.

**The answer to task question 5.** Deleting the staging row makes symptom 1 disappear in this demo, but the server still does not check the audience. The next token that the verifier accepts with a different `resource` gets in the same way, and with a real authorization server the verifier does not have a table to delete rows from. The deprecation warning also stays. Fix the check, not the data.

**Fix 2: log the outcome and the `client_id`, never the token.** Deleting the log line also removes the leak, and it passes `leak_check_rota.py`. Keeping an outcome line is better, because the team still needs to see that tokens are being checked and who was let in. A tempting half-fix is to log the first few characters of the token. Do not: part of a secret is still secret material, and the task's last table row can be met without it. Old copies of `server.log` already hold the tokens. In a real incident those tokens would have to be replaced. Here they are made-up strings.

**Fix 3: put the header on `httpx2.AsyncClient` and pass it as `http_client=`.** The header then goes out on every request. The fix must also set `timeout`. The faulty code had no HTTP client of its own, so it had no place for a timeout. Once you create the `httpx2.AsyncClient`, leaving `timeout` out would add a new fault (mistake 7): `httpx2` allows only 5 seconds by default.

**What was not a fault.** The server reads both tokens from the environment and fails clearly if one is missing. It compares with `hmac.compare_digest`. It passes `token_verifier=` and `auth=` together. `required_scopes` is set. It binds to the default `127.0.0.1` and sets the port on `run()`. The tool handles a missing access token and logs only the `client_id`. The client reads its token from the environment. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if the "when all three are fixed" table in `debug.md` holds, the token table and the tool are unchanged, and you can still tell from `server.log` who was let in.

---

## Exercise Part B (added 2026-11) — the client-side preflight

### C.1 Reference `preflight.py`

Put the starter data from `exercise.md` (`_base`, `_scenario`, `_NO_CIMD`, `SCENARIOS`, `EXPECTED`) at the top, unchanged. Then:

```python
"""Client-side OAuth preflight on synthetic scenarios. Learning prototype."""
import sys
from urllib.parse import urlparse

# ... starter data from exercise.md goes here ...

APPLICATION_TYPE = {"cli": "native", "web": "web"}


def canonical_resource(mcp_url):
    p = urlparse(mcp_url)
    if not p.scheme or not p.netloc:
        raise ValueError("the MCP URL needs a scheme and a host")
    if p.fragment:
        raise ValueError("the resource value must not contain a fragment")
    return mcp_url.rstrip("/")


def choose_registration(s):
    as_meta = s["as_meta"]
    if s["stored"].get(as_meta["issuer"]):          # keyed by the AS issuer
        return "pre-registered"
    if as_meta.get("client_id_metadata_document_supported") is True:
        return "CIMD"
    if as_meta.get("registration_endpoint"):
        return f"DCR(application_type={APPLICATION_TYPE[s['client_kind']]})"
    return "ask-user"


def preflight(s):
    if not s["prm"].get("authorization_servers"):
        return "STOP no-authorization-servers"
    as_meta = s["as_meta"]
    if as_meta.get("issuer") != s["issuer_used"]:
        return "STOP issuer-mismatch"
    if not as_meta.get("code_challenge_methods_supported"):
        return "STOP no-pkce-metadata"
    registration = choose_registration(s)
    resource = canonical_resource(s["mcp_url"])
    iss = s["auth_response"].get("iss")
    if iss is None:
        if as_meta.get("authorization_response_iss_parameter_supported") is True:
            return "STOP iss-missing"       # flag true + iss absent = reject
        iss_result = "none"                 # flag false or absent + iss absent = proceed
    elif iss != as_meta["issuer"]:
        return "STOP iss-mismatch"
    else:
        iss_result = "ok"
    # Every fixture that gets this far lists S256, so S256 is reported.
    return f"registration={registration} resource={resource} pkce=S256 iss={iss_result}"


def main():
    passed = 0
    for s in SCENARIOS:
        result = preflight(s)
        ok = result == EXPECTED[s["name"]]
        passed += ok
        print(("PASS  " if ok else "FAIL  ") + f"{s['name']:<16}{result}")
    print(f"{passed} of {len(SCENARIOS)} passed")
    sys.exit(0 if passed == len(SCENARIOS) else 1)


if __name__ == "__main__":
    main()
```

Expected: eleven `PASS` lines, `11 of 11 passed`, exit code `0`.

### C.2 The reasoning for each decision

**The checks run in a fixed order, and the function returns at the first `STOP`.** The order follows the spec's flow: Protected Resource Metadata first, then AS metadata, then registration, then the authorization response. A later check must not run on data that an earlier check has already rejected. For example, there is no point choosing a registration method for an AS whose metadata you must not use.

**`issuer` must equal the issuer used to build the URL.** The spec says that if they differ the client MUST NOT use the document. The `bad-issuer` fixture shows why: a document fetched from one address that claims to be another AS is exactly what this rule blocks.

**Missing `code_challenge_methods_supported` stops the flow.** The spec says a client MUST refuse to proceed. Do not "try anyway". PKCE protects the code step, and an AS that does not advertise support gives the client no way to know it is enforced.

**Stored credentials are looked up under `as_meta["issuer"]`.** This is Authorization Server Binding: stored credentials (pre-registered or from DCR) MUST be keyed by the issuer, MUST NOT be reused with another AS, and the client must register again when the AS changes. In `moved-as`, the stored entry belongs to `old-auth`, so it is ignored and the client falls through to CIMD. CIMD client IDs are portable, which is one reason the spec prefers them.

**CIMD is tested before DCR, even though `cimd-ok` also offers a `registration_endpoint`.** That is the spec's priority order: pre-registered, CIMD if advertised, DCR if there is a `registration_endpoint`, then ask the user. DCR is deprecated as of 2026-07-28 and stays only for authorization servers that lack CIMD. It is not removed: the earliest removal is the first revision released on or after 2027-07-28, so `dcr-cli` and `dcr-web` still have to work.

**DCR carries `application_type`.** `native` for a CLI, desktop or localhost app and `web` for a remote browser app. Leaving it out means OIDC treats the client as `web`, which is wrong for a CLI. A dictionary lookup (`APPLICATION_TYPE[...]`) raises `KeyError` for an unknown `client_kind` rather than guessing.

**`resource` is the MCP URL without a trailing slash.** The spec wants the canonical MCP server URI: scheme required, no fragment, no trailing slash preferred. The client sends it in both the authorization and token requests, even if the AS does not support it. The function raises on a missing scheme or a fragment instead of silently fixing it.

**`iss` is checked last, with the spec's four-row table, and nothing else is read on a STOP.** The auth spec's "Authorization Response Validation" table is keyed on the flag `authorization_response_iss_parameter_supported` in the AS metadata. Flag true and `iss` present: compare with the recorded issuer. Flag true and `iss` absent: reject (`STOP iss-missing`). Flag false or absent and `iss` present: compare. Flag false or absent and `iss` absent: proceed, reported as `iss=none`. SEP-2468 also says a client MUST validate a present `iss` before it redeems the code. On a mismatch the client must not act on `error` fields, so the function returns a bare `STOP` line and never looks at the rest of the response. The spec says a future revision is expected to make `iss` a MUST for the AS; until then, rejecting an absent `iss` stays keyed on the flag. Code that lets every missing `iss` through would break the second row.

**The output holds names and decisions, never a whole scenario dictionary.** The `auth_response` holds an authorization code. The code is synthetic here, but a habit of printing the response would leak a real one.

**Known limits of this answer.** Do not fix these now. It models the decisions only: there is no HTTP, no fetching of the CIMD document, no SSRF handling and no `private_key_jwt`. It handles only an issuer with no path. It does not choose a scope. It does not check the AS endpoints for HTTPS, or the redirect URIs. The Python SDK page does not say whether the SDK's client does CIMD or DCR, so this is a model of the spec's rules, not of the SDK.

### C.3 Expected results of the four deliberate breaks

1. **Stored credentials without the issuer key.** `moved-as` fails: it now reports `pre-registered` instead of `CIMD`. Rule shown: credentials are bound to the issuing AS and must not be reused with another one.
2. **No `application_type` in the DCR string.** `dcr-cli` and `dcr-web` fail. Rule shown: DCR clients MUST set `application_type`, `native` or `web`.
3. **`iss` not checked before redeeming.** `iss-mismatch` fails: the flow goes on and reports a registration line. Rule shown: validate a present `iss` against the recorded issuer before redeeming the code. (If you drop the whole `iss` step, `iss-required-missing` fails too.)
4. **A missing `iss` always allowed, flag ignored.** `iss-required-missing` fails: it reports a registration line with `iss=none` instead of `STOP iss-missing`. Rule shown: flag true plus absent `iss` must be rejected.

### C.4 Model answer for `part_b_notes.md`

"Deprecated does not mean removed. DCR stays in the spec for at least twelve months after revision 2026-07-28, with the earliest removal at the first revision released on or after 2027-07-28. But the spec says new implementations should use CIMD, and DCR is only for authorization servers that lack it. So first read the AS metadata: if it has `client_id_metadata_document_supported`, use CIMD. The client then needs no registration step, and its client ID works across authorization servers. If DCR is unavoidable, the client must set `application_type` (`native` for a CLI or localhost app, `web` for a remote browser app) and key the stored credentials by the AS `issuer`, registering again if the AS changes." (about 120 words)

---

## Debug bonus (added 2026-11) — the dashboard that cannot sign in

### D.1 The fault

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 4 | The document's `client_id` does not match the URL it is served from | the `client_id` line of the JSON | 16 |

The document says `https://app.example.com/oauth/client.json`. It is served at, and the dashboard identifies itself with, `https://app.example.com/oauth/client-metadata.json`. The two differ in the last path segment.

### D.2 Why the symptom appears

The AS sees a URL-shaped `client_id` and fetches the document. The fetch works (status 200, valid JSON), which is why the document looks fine in a browser. The AS then does what the spec says it MUST do: check that the `client_id` in the document matches the URL exactly. It does not, so the AS rejects the client as invalid and never reaches the sign-in page. The redirect URI is in the list, which is why the symptom says it is not the problem: that is a separate check, and it is never reached.

### D.3 The fix and the check

```json
{
  "client_id": "https://app.example.com/oauth/client-metadata.json",
  "client_name": "Rota Dashboard",
  "client_uri": "https://app.example.com",
  "redirect_uris": ["http://127.0.0.1:3000/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

Only the `client_id` line changes. With `URL = "https://app.example.com/oauth/client-metadata.json"`, `check_cimd(URL, doc)` returns `[]`. Before the fix it returns `["client_id in the document does not match the URL exactly"]` and nothing else, because the URL uses `https`, has a path, and the three required fields are present.

### D.4 The reasoning

**Change the document, not the AS.** The rule is on the client's side and the AS is right to enforce it. An AS that skipped the exact-match check would let one site publish a document that claims another site's identity.

**The task's last question.** Changing the served URL to `.../client.json` would also make the two match, but the dashboard's `client_id` is the URL. So every place that sends the old `client_id` would have to change as well, and any stored or allow-listed value for the old one would be stale. The one-line change to the document is smaller and safer.

**What was not a fault.** `client_name` and `redirect_uris` are present. The URL is `https` and has a path. The redirect URI is a loopback address, which is allowed. The localhost impersonation gap that CIMD cannot close is a property of the design, so the AS is expected to warn the user about it. It is not something this file can fix.

---

## Exercise Part C (added 2026-11, deepening) — the token gate

### E.1 Reference `gate.py`

Put the starter data from `exercise.md` Part C (`NOW`, `ISSUER`, `AUDIENCE`, `LEEWAY`, `REQUIRED_SCOPE`, `LIMIT`, `_claims`, `_without`, `_scenario`, `SCENARIOS`, `EXPECTED`) at the top, unchanged. Then:

```python
"""Resource-server token gate on synthetic decoded claims. Learning prototype."""
import sys

# ... starter data from exercise.md goes here ...


def caller_of(claims):
    return claims.get("client_id") or claims.get("azp") or ""


def scopes_of(claims):
    scope = claims.get("scope")
    return scope.split() if isinstance(scope, str) else []


def gate(s):
    if not s["token_present"]:
        return "401 no-token"
    if not s["jwks_up"]:
        return "503 outage"                  # an outage, not a bad token
    claims = s["claims"]
    if claims.get("iss") != ISSUER:          # exact string, no normalising
        return "401 bad-issuer"
    if claims.get("aud") != AUDIENCE:        # exact match, not a shared value like "api"
        return "401 bad-audience"
    exp = claims.get("exp")
    if exp is None:
        return "401 no-exp"
    if NOW > exp + LEEWAY:
        return "401 expired"
    scopes = scopes_of(claims)
    if REQUIRED_SCOPE not in scopes:
        return "403 insufficient-scope"
    caller = caller_of(claims)               # from the verified token, never from a header
    if s["counts"].get(caller, 0) >= LIMIT:
        return f"429 Retry-After: {s['window_left']}"
    if s["tool"] == "delete_note" and "notes:write" not in scopes:
        return "200 tool-error needs notes:write"
    return f"200 ok client={caller}"


def main():
    passed = 0
    for s in SCENARIOS:
        result = gate(s)
        ok = result == EXPECTED[s["name"]]
        passed += ok
        print(("PASS  " if ok else "FAIL  ") + f"{s['name']:<18}{result}")
    print(f"{passed} of {len(SCENARIOS)} passed")
    sys.exit(0 if passed == len(SCENARIOS) else 1)


if __name__ == "__main__":
    main()
```

Expected output:

```text
PASS  good              200 ok client=ci-bot
PASS  no-token          401 no-token
PASS  jwks-down         503 outage
PASS  bad-issuer        401 bad-issuer
PASS  shared-audience   401 bad-audience
PASS  within-leeway     200 ok client=ci-bot
PASS  expired           401 expired
PASS  no-exp            401 no-exp
PASS  scp-claim         403 insufficient-scope
PASS  read-only-delete  200 tool-error needs notes:write
PASS  writer-delete     200 ok client=writer
PASS  rate-limited      429 Retry-After: 40
PASS  spoofed-name      429 Retry-After: 40
PASS  azp-fallback      200 ok client=dashboard
14 of 14 passed
```

The exit code is `0`.

### E.2 The reasoning for each decision

**The order is the order of trust.** Is there a token at all, can it be checked at all, does it come from the right issuer and for the right server, is it still valid, may this caller do anything here, is the caller over its limit, and only then the rule for one tool. A later check must not run on a token that an earlier check has rejected. In particular the rate limiter runs after verification, because its key must come from a verified token.

**An unreachable key endpoint is `503`, not `401`.** The tutorial says that if the server cannot reach the JWKS or introspection endpoint it returns a `5xx`, because a `401` makes users sign in again for no reason. The real verifier does this by re-raising `jwt.PyJWKClientConnectionError` (lab step 17). In this gate the fixture field `jwks_up` stands in for that event. The check sits before the claims checks because without the key you cannot trust any claim.

**`iss` is compared as an exact string.** The tutorial warns that the issuer is compared character by character, which is why it builds `AuthSettings` from a dict and not `AnyHttpUrl` (common mistake 22). In `bad-issuer` the only difference is a trailing slash. A gate that strips it would accept a token from an issuer you did not configure, and would also hide the very mistake that makes every real token fail.

**`aud` is compared exactly with the server URL.** The tutorial says to avoid a shared value like `api`. A token that is valid for some other audience is not a token for this server (lesson 3.7, common mistake 20 and 23). The fixtures use string audiences only, so no rule about lists is needed here.

**`exp` is required, and the leeway is applied to it.** `jwt.decode(..., options={"require": ["exp"]})` rejects a token with no expiry, so the gate does too. The 30 seconds of leeway allow for clock differences. `within-leeway` (10 seconds past `exp`) passes and `expired` (31 seconds past) does not. The fixtures stay away from the exact boundary, because the exact comparison the library uses was not read for this lesson.

**Scopes come from the `scope` claim only.** `scp-claim` carries the right scope under the wrong name, so the gate sees an empty list and answers `403`. This is the tutorial's "every token gets `403`" failure (common mistake 24). The real fix is to adapt the claim parsing to what your authorization server really sends. Here the exercise forbids adding that rule, so the scenario shows the symptom.

**The caller name comes from the token.** `client_id`, then `azp`, then an empty string, as in the tutorial's verifier. `spoofed-name` is the trap from lab step 19: the `header_client_id` field is chosen by the caller, so a new name each time would give a fresh allowance each time. The limit would then mean nothing. Both `rate-limited` and `spoofed-name` therefore answer `429`. MCP specifies no status or header for rate limiting, so `429` with `Retry-After` is this course's choice. The spec only says servers MUST rate limit tool invocations (lesson 3.20).

**The per-tool rule is a tool error, so the status is `200`.** The server-wide check (`403 insufficient-scope`) sits in the HTTP layer. The extra `notes:write` rule for `delete_note` runs inside the tool, as in lab step 18. The docs show no way to send a `403` `insufficient_scope` challenge from inside a Python tool. The tutorial says a failed per-tool check in the C# SDK returns a JSON-RPC error and no `403`, so clients cannot start step-up from it. A Python tool error is the same kind of result (content team's reading, not stated for Python; common mistake 25). So this gives least privilege with a clear error, not step-up.

**Output shows names and answers only.** Claims can hold identifying data. A habit of printing whole dictionaries leaks in real systems.

**Known limits of this answer.** It models decisions only. It does not check a signature, fetch keys, read the `typ` header (RFC 9068 check) or handle opaque tokens and introspection. It uses a fixed `NOW` and a given `counts` table, so it has no real window or clock. It does not build the `WWW-Authenticate` header, which a real `401` or `403` must carry with `resource_metadata` (and, where known, the full list of needed scopes in one challenge).

### E.3 Expected results of the four deliberate breaks

1. **`401` when the key endpoint is down.** `jwks-down` fails: it answers `401 jwks-down` and not `503 outage`. Rule shown: an unreachable key endpoint is an outage, so the server answers `5xx` (common mistake 21). Users are not sent to sign in again for no reason.
2. **Issuer compared after stripping a trailing slash.** `bad-issuer` fails: the token is let through. Rule shown: the issuer is compared character by character, from one configured issuer (lesson 3.15, common mistake 22).
3. **Caller name taken from `header_client_id`.** `spoofed-name` fails: it answers `200 ok client=fresh-name-1`. Rule shown: key the limiter on the identity in the verified token, never on a value the caller sets (lesson 3.20).
4. **Audience check skipped.** `shared-audience` fails: it answers `200`. Rule shown: a server MUST only accept tokens issued for it, and the audience must be an exact match (lesson 3.7, common mistake 20).

### E.4 Model answer for `part_c_notes.md`

"No. This is token passthrough, and MCP forbids it: the server MUST NOT pass through the token it received, and MUST NOT accept tokens not issued for it. The incoming token was issued for my server, so the other company's API should not accept it, and if it did, audit trails and rate limits that depend on the audience would break. The tool needs a separate token for that API. MCP documents the ban and 'a separate token for each' API. It does not say how to get that token. My own reading, which I would label Experimental as an MCP pattern, is RFC 8693 token exchange if the downstream authorization server supports it (set `audience` or `resource`), and a separate credential for each API if it does not." (about 115 words)

---

## Debug bonus 2 (added 2026-11, deepening) — the verifier that "handled" the outage

### F.1 The fault

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 5 | `except jwt.PyJWTError` comes before `except jwt.PyJWKClientConnectionError`, so the connection error is swallowed and turned into `None` | the two `except` clauses in `verify()` | 21 |

### F.2 Why the symptom appears

`jwt.PyJWKClientConnectionError` is itself a kind of `jwt.PyJWTError`. (The lesson's wording, "any other `jwt.PyJWTError`", points to this.) Python picks the first `except` clause that matches. The broad clause is first, so it catches the connection error, returns `None`, and the server answers `401`. The branch that re-raises is never reached. To the client an outage looks like "your token is bad", so users are sent to sign in again, and the sign-in page is on the same identity provider that is down. The server answers fast with an ordinary refusal and logs no error, which is why the monitoring showed nothing wrong. The branch for the outage exists and looks right. Only its position is wrong.

### F.3 The fix and the check

Swap the two clauses. The specific one must come first.

```python
    except jwt.PyJWKClientConnectionError:
        raise
    except jwt.PyJWTError:
        return None
```

Output after the fix:

```text
good token          200
wrong audience      401
key endpoint down   5xx
```

### F.4 The reasoning

**Order matters because of the class hierarchy.** This is the same point as the note in lab step 17: a bare `except jwt.PyJWTError` placed first would swallow the connection error. The tutorial's verifier has the specific clause first for exactly this reason.

**Do not fix it in `status_for`.** `status_for` already turns the re-raised error into `5xx`. The fault is upstream, in `verify()`, so changing `status_for` would not help: it never sees an exception.

**The answer to the last task question.** Letting every request through while the key endpoint is down is failing open. Without the keys no token can be checked, so you would accept forged and expired tokens and tokens for other servers during the outage, which is when attackers can do the most harm. The right behaviour is a `5xx`. Users see an error and can retry, and nobody is signed out for no reason. (Content team's reasoning. The tutorial's rule is "return a `5xx`", and that failing open would drop the checks follows from it.) Caching the keys, as `PyJWKClient` does, shortens the exposure to an outage but is not part of this fix.

**What was not a fault.** `algorithms=["RS256"]` lists one algorithm. `issuer=` and `audience=` are passed. `options={"require": ["exp"]}` is set. The key is a stand-in, which is expected in an offline script. If you changed any of these, check that you did not alter behaviour that was correct.
