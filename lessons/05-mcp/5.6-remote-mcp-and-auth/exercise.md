Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the commands and the expected outputs stated below (Part C was added 2026-11, deepening, and is also not run).

# 5.6 Solo exercise — a protected deploy-freeze board

Build this from blank files. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes for Part A (everything below up to "Then grade yourself"), plus about 60 to 75 minutes for Part B (added 2026-11), plus about 60 to 90 minutes for Part C (added 2026-11, deepening). Both are at the end of this file.

**Cost:** none. There is no model call and no cloud account. Everything runs on `127.0.0.1` with made-up tokens.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder), then make a new folder for this exercise. You need `mcp[cli]` and `httpx`, as in the lab. Stop the lab's server first.

---

## Goal

A company stops deployments to some services during risky periods. This is called a **deploy freeze**. You will write a remote MCP server that reports which services are frozen. Two known callers may use it, each with its own token. Everyone else is refused. You will also write the script that proves the refusals, and a small SDK client.

All data is synthetic and lives in memory. No real system is touched.

---

## Starter data

This is data, not logic. Copy it into a new file named `freeze_server.py`.

```python
FREEZES = {  # synthetic data
    "payments": {"frozen": True, "until": "2026-12-02", "reason": "Year-end audit"},
    "search": {"frozen": False, "until": None, "reason": None},
    "checkout": {"frozen": True, "until": "2026-11-30", "reason": "Sale weekend"},
}
```

---

## Requirements

### R1. Three files

| File | What it is |
|---|---|
| `freeze_server.py` | The protected MCP server |
| `probe.py` | Your refusal check: hand-written HTTP calls that print one `PASS` or `FAIL` line per case |
| `freeze_client.py` | An SDK client that connects with a token and prints the tool names |

### R2. The server runs over HTTP on its own port

- Server name `Freeze board`, transport `streamable-http`, port `8010`, default host and default path. The MCP endpoint is `http://127.0.0.1:8010/mcp`.
- Two tools:

| Tool | Input | Returns |
|---|---|---|
| `list_freezes` | none | One line per service: name, frozen or not, and the end date if frozen |
| `get_freeze` | `service`, one of `payments`, `search`, `checkout` | One line for that service, including the reason if frozen |

- Each tool has a docstring that says what it does and when to use it (topic 5.3).
- A value for `service` outside the three names must be rejected before your function runs (topic 5.3).
- Each tool writes one log line with the tool name and the caller's `client_id`. Use `logging`, as in 5.3. If there is no access token, log the caller as `anonymous`.

### R3. Four tokens, all from environment variables

The server knows four tokens. Each comes from its own environment variable. The last two exist so that you can prove two settings work.

| Environment variable | `client_id` | Scopes on the token | `resource` on the token | Should the server accept it? |
|---|---|---|---|---|
| `FREEZE_TOKEN_CI` | `ci-bot` | `freeze:read` | this server's URL | Yes |
| `FREEZE_TOKEN_OPS` | `ops-oncall` | `freeze:read` | this server's URL | Yes |
| `FREEZE_TOKEN_NO_SCOPE` | `intern-laptop` | none | this server's URL | No: it lacks the required scope |
| `FREEZE_TOKEN_OTHER_AUDIENCE` | `billing-bot` | `freeze:read` | `http://127.0.0.1:9999/mcp` | No: it was issued for another server |

- If any of the four variables is missing or empty, the server must not start. The error names **every** missing variable and shows no value.
- No token value appears in any file.
- Compare tokens with `hmac.compare_digest` (designed to prevent timing analysis), as the lesson's verifier does.
- A token that matches none of the four is rejected.

Your verifier recognises all four tokens and returns an `AccessToken` for each, with the fields from the table. It must **not** decide the last two cases itself. The server's settings must do that (R4). This stands in for a real authorization server that issues tokens with different scopes and for different servers.

### R4. The settings do the refusing

- Pass `token_verifier=` and `auth=` together.
- Every token must carry `freeze:read`.
- The audience check is on, and set explicitly.
- The server's own URL is written once and used for both the settings and the accepted tokens.

### R5. `probe.py` proves each case over real HTTP

Write a function that sends one hand-written `tools/list` request to the endpoint, with or without a bearer token, and returns the status code and the `WWW-Authenticate` header. Then run these seven cases and print one line for each: `PASS` or `FAIL`, the case name, and the status code.

| # | Case | Passes when |
|---|---|---|
| 1 | No token | Status is `401`, and `WWW-Authenticate` starts with `Bearer` and contains `resource_metadata` |
| 2 | Wrong token (any made-up string) | Same as case 1 |
| 3 | `FREEZE_TOKEN_NO_SCOPE` | Status is `401` or `403` |
| 4 | `FREEZE_TOKEN_OTHER_AUDIENCE` | Status is `401` or `403` |
| 5 | `FREEZE_TOKEN_CI` | Status is neither `401` nor `403` |
| 6 | `FREEZE_TOKEN_OPS` | Status is neither `401` nor `403` |
| 7 | `GET` on the Protected Resource Metadata URL, no token | Status is `200` |

- The script reads the four tokens from the environment.
- It never prints a token, a request header dictionary, or a whole request.
- Every request has a timeout.
- If the server is not running, the script says so in one clear line. It does not end in a traceback.
- The last line is a count, such as `7 of 7 passed`. The script exits with a non-zero code if any case failed.

Cases 3 and 4 accept two status codes. For case 3 (a token without the required scope) the official tutorial documents `403` for the Python SDK: "A token without one of `required_scopes` gets a `403` challenge" (resources.md fact 55), so expect `403` there, and treat `401` as a surprise worth recording. For case 4 (a token issued for another server) the docs do not state the status, so either code is accepted. Print the real code, so that you learn it. Cases 5 and 6 are written as "not refused" because a `200` for a hand-written request is the content team's expectation, not a documented result.

### R6. `freeze_client.py` connects with the SDK

- Reads `FREEZE_TOKEN_CI` from the environment.
- Sends the token on every request, with a timeout you set yourself.
- Prints the sorted list of tool names.

---

## Constraints

- Only the Python standard library, `mcp` (with what it installs) and `httpx`.
- The server binds to `127.0.0.1`. Do not change the host.
- No token in code, in a URL, in a log line, in a print, or in an error message.
- No authorization server, no real identity system. The four static tokens are a learning shortcut.
- No tools that change data.

---

## How to check it works

### Setup for the checks

In **both** terminals, set four different made-up strings. Never use a real credential.

```bash
export FREEZE_TOKEN_CI="made-up-string-one"
export FREEZE_TOKEN_OPS="made-up-string-two"
export FREEZE_TOKEN_NO_SCOPE="made-up-string-three"
export FREEZE_TOKEN_OTHER_AUDIENCE="made-up-string-four"
```

### Check 1 — the server refuses to start half-configured

```bash
env -u FREEZE_TOKEN_OPS -u FREEZE_TOKEN_NO_SCOPE python freeze_server.py
```

Expected: the server does not start. The error text names both `FREEZE_TOKEN_OPS` and `FREEZE_TOKEN_NO_SCOPE`. It contains none of your four strings.

### Check 2 — a clean start, with the log kept

Start the server so that its output is also saved to a file:

```bash
python freeze_server.py 2>&1 | tee server.log
```

Expected: it listens on `127.0.0.1` port `8010`. There is no `MCPDeprecationWarning` in the output.

### Check 3 — the probe

In terminal 2:

```bash
python probe.py
echo "exit code: $?"
```

Expected: seven lines that start with `PASS`, then `7 of 7 passed`, then `exit code: 0`. Lines 1 and 2 show `401`. Lines 3 and 4 show `401` or `403`. Line 7 shows `200`. Lines 5 and 6 should show `200`. If they show `400`, authentication passed and the hand-written request needs a look. Compare it with the lab's `refusal_demo.py`.

Then stop the server and run `python probe.py` again. Expected: one clear line saying the server could not be reached, no traceback, and a non-zero exit code. Start the server again (with `tee`, as in check 2) and run `python probe.py` once more before you go on, so that the log holds a full set of requests.

### Check 4 — the SDK client

```bash
python freeze_client.py
```

Expected: `['get_freeze', 'list_freezes']`.

```bash
FREEZE_TOKEN_CI=wrong-on-purpose python freeze_client.py
```

Expected: the client fails and prints no tool list.

### Check 5 — nothing leaked

Save this as `leak_check.py` in the same folder. It is test scaffolding. It reads the tokens from the environment, so you never type one into a search command.

```python
"""Looks for token values in the server log and in the source files. Test scaffolding."""
import os
from pathlib import Path

NAMES = ["FREEZE_TOKEN_CI", "FREEZE_TOKEN_OPS",
         "FREEZE_TOKEN_NO_SCOPE", "FREEZE_TOKEN_OTHER_AUDIENCE"]
FILES = ["server.log", "freeze_server.py", "probe.py", "freeze_client.py"]

for filename in FILES:
    text = Path(filename).read_text()
    leaked = [name for name in NAMES if os.environ[name] in text]
    print(("FAIL  " if leaked else "PASS  ") + filename, leaked)
```

Run it in terminal 2:

```bash
python leak_check.py
```

Expected: four `PASS` lines. A `FAIL` line names the variable whose value was found, never the value.

Then open `server.log` and read it. Expected: for each accepted request you can see which `client_id` called which tool, if a tool ran. (`tools/list` runs no tool, so `probe.py` and `freeze_client.py` may produce no tool lines. That is fine.)

### Check 6 (optional) — call a tool and read the caller in the log

Adapt the lab's `call_whoami.py` to call `list_freezes` on port `8010` with `FREEZE_TOKEN_OPS`. Remember the `Mcp-Name` header.

Expected: a reply that lists the three services, and a line in `server.log` that names `list_freezes` and `ops-oncall`. This check depends on the hand-written `tools/call` body, which the content team could not run.

### Then do Part B and Part C, then grade yourself

Do Part B and Part C below. Then open `rubric.md` and grade your files. After that, read `solution.md` and compare.

Keep all your files. Topic 5.7 turns `probe.py` into automated tests, and Lab 5 runs a server like this one.

---

## Part B (added 2026-11) — a client-side preflight for the OAuth flow

Part A protected a server. Part B is the other side of the OAuth 2.1 flow for MCP: what a client must decide before it asks for a token. Your local server has no authorization server, so you work on synthetic scenarios. No network, no cost, no tokens.

### Goal

Write `preflight.py`. For each of eleven scenarios it decides whether the client may go on, and if so which registration method it uses. It prints one line per scenario and checks it against the expected line given below.

### Starter data

This is data, not logic. Copy it to the top of `preflight.py`. `_base()` and `_scenario()` only build the data.

```python
def _base():
    return {
        "client_kind": "cli",                      # "cli" or "web"
        "mcp_url": "https://mcp.example.com/mcp/",
        "issuer_used": "https://auth.example.com",  # the issuer the client built the metadata URL from
        "prm": {"authorization_servers": ["https://auth.example.com"]},
        "as_meta": {
            "issuer": "https://auth.example.com",
            "client_id_metadata_document_supported": True,
            "code_challenge_methods_supported": ["S256"],
            "registration_endpoint": "https://auth.example.com/register",
        },
        "stored": {},                               # stored credentials: {issuer: client_id}
        "auth_response": {"code": "synthetic-code", "iss": "https://auth.example.com"},
    }


def _scenario(name, **changes):
    s = _base()
    s["name"] = name
    s.update(changes)
    return s


_NO_CIMD = {"issuer": "https://auth.example.com",
            "code_challenge_methods_supported": ["S256"],
            "registration_endpoint": "https://auth.example.com/register"}

SCENARIOS = [
    _scenario("cimd-ok"),
    _scenario("dcr-cli", as_meta=_NO_CIMD),
    _scenario("dcr-web", as_meta=_NO_CIMD, client_kind="web"),
    _scenario("stored-creds", stored={"https://auth.example.com": "client-123"}),
    _scenario("moved-as", stored={"https://old-auth.example.com": "client-123"}),
    _scenario("bad-issuer", as_meta={"issuer": "https://evil.example.net",
              "client_id_metadata_document_supported": True,
              "code_challenge_methods_supported": ["S256"]}),
    _scenario("no-pkce", as_meta={"issuer": "https://auth.example.com",
              "client_id_metadata_document_supported": True}),
    _scenario("iss-mismatch", auth_response={"code": "synthetic-code",
              "iss": "https://other.example.org"}),
    _scenario("empty-prm", prm={"authorization_servers": []}),
    _scenario("nothing-offered", as_meta={"issuer": "https://auth.example.com",
              "code_challenge_methods_supported": ["S256"]},
              auth_response={"code": "synthetic-code"}),
    _scenario("iss-required-missing", as_meta={"issuer": "https://auth.example.com",
              "client_id_metadata_document_supported": True,
              "code_challenge_methods_supported": ["S256"],
              "authorization_response_iss_parameter_supported": True},
              auth_response={"code": "synthetic-code"}),
]

EXPECTED = {
    "cimd-ok": "registration=CIMD resource=https://mcp.example.com/mcp pkce=S256 iss=ok",
    "dcr-cli": "registration=DCR(application_type=native) resource=https://mcp.example.com/mcp pkce=S256 iss=ok",
    "dcr-web": "registration=DCR(application_type=web) resource=https://mcp.example.com/mcp pkce=S256 iss=ok",
    "stored-creds": "registration=pre-registered resource=https://mcp.example.com/mcp pkce=S256 iss=ok",
    "moved-as": "registration=CIMD resource=https://mcp.example.com/mcp pkce=S256 iss=ok",
    "bad-issuer": "STOP issuer-mismatch",
    "no-pkce": "STOP no-pkce-metadata",
    "iss-mismatch": "STOP iss-mismatch",
    "empty-prm": "STOP no-authorization-servers",
    "nothing-offered": "registration=ask-user resource=https://mcp.example.com/mcp pkce=S256 iss=none",
    "iss-required-missing": "STOP iss-missing",
}
```

### Requirements

**B1.** A function `preflight(scenario)` returns one string. It runs these checks in this order and returns at the first `STOP`:

1. The Protected Resource Metadata (`prm`) must list at least one authorization server. If not: `STOP no-authorization-servers`.
2. The `issuer` inside `as_meta` must equal `issuer_used`. If not: `STOP issuer-mismatch`.
3. `as_meta` must advertise `code_challenge_methods_supported` (not missing, not empty). If not: `STOP no-pkce-metadata`. All fixtures that pass this check list `S256`, so you may report `pkce=S256` and say so in a comment.
4. Choose a registration method with the spec's priority order. Stored credentials count as pre-registered **only if they are stored under the AS's `issuer`**. Then CIMD if the AS advertises it, then DCR if it has a `registration_endpoint`, then `ask-user`. For DCR, the method string must carry the `application_type` that fits `client_kind`: `native` for `cli`, `web` for `web`.
5. Work out the `resource` value to send: the MCP URL with no trailing slash. It must also have a scheme and no fragment. Raise a clear error if the fragment rule is broken.
6. Validate `iss` in the `auth_response` with the spec's four-row table. The flag is `authorization_response_iss_parameter_supported` in `as_meta`; "flag true" means it is present and `True`, and "flag false or absent" covers everything else. The recorded issuer is the AS's `issuer`.

   | Flag | `iss` in the response | What the client does |
   |---|---|---|
   | true | present | Compare with the recorded issuer. A difference gives `STOP iss-mismatch`; a match reports `iss=ok`. |
   | true | absent | Reject: `STOP iss-missing`. |
   | false or absent | present | Compare, exactly as in row 1. |
   | false or absent | absent | Proceed and report `iss=none`. |

   On any `STOP` here, the line must not mention any `error` field or code.

A line that does not stop has this shape: `registration=<method> resource=<resource> pkce=S256 iss=<ok|none>`.

**B2.** A `main()` runs every scenario, prints `PASS` or `FAIL`, the scenario name and the result string, and ends with a count such as `11 of 11 passed`. The exit code is non-zero if any scenario failed.

**B3.** A written note, `part_b_notes.md`, of no more than 150 words, answering: "A teammate wants the new client to use DCR because it is what the old client did. What do you tell them? Say what 'deprecated' means here, what to check first, and what the client must do differently if DCR is unavoidable."

### Constraints

- Standard library only. No network calls, no files read.
- Write `preflight.py` yourself from the requirements. Do not copy `cimd_check.py`, `discovery_urls.py` or `registration_rules.py` from the lab and rename them. You may re-read the lab to remember the rules.
- No token, code or secret value in any print or error. The scenarios hold only synthetic strings, but the habit is part of the grade: print names and decisions, not whole scenario dictionaries.
- Do not add a rule that is not in B1.

### How to check it works

```bash
python preflight.py
echo "exit code: $?"
```

Expected: eleven `PASS` lines, `11 of 11 passed`, `exit code: 0`.

Then break your own work on purpose, one change at a time, and check the right scenario turns to `FAIL` (then undo each change).

1. Look up stored credentials without the issuer key (use the first stored value you find). Expected: `moved-as` fails.
2. Remove the `application_type` from the DCR string. Expected: `dcr-cli` and `dcr-web` fail.
3. Redeem before checking `iss` (move step 6 earlier or drop it). Expected: `iss-mismatch` fails.
4. Treat a missing `iss` as always allowed, ignoring the flag. Expected: `iss-required-missing` fails.

Write one sentence for each break that names the spec rule it showed.

Optional, no cost: run `mcp-inspector --cli http://127.0.0.1:8010/mcp --transport http --stored-auth-only --method tools/list` against your Part A server (the lab's step 16 shows the command). Expected: it fails immediately and does not start OAuth.

---

## Part C (added 2026-11, deepening) — a token gate for a real authorization server

Parts A and B used static tokens and a client-side preflight. Part C is the server side of a real deployment: given a token that a real authorization server issued, decide what the resource server answers. The decisions are the ones from lesson sections 3.14, 3.15 and 3.20. You work on synthetic, already-decoded claims, so there is no key, no network and no cost. (Signature checking is practised in lab step 17. Here you practise the decisions that come after it.)

### Goal

Write `gate.py`. For each of fourteen scenarios it returns one answer string, such as `401 bad-issuer`, and checks it against the expected string below.

### Starter data

This is data, not logic. Copy it to the top of `gate.py`.

```python
NOW = 1_800_000_000          # a fixed, synthetic time
ISSUER = "https://auth.example.com"
AUDIENCE = "https://mcp.example.com/mcp"
LEEWAY = 30                  # seconds of clock difference allowed on exp
REQUIRED_SCOPE = "mcp:tools"
LIMIT = 5                    # calls allowed per client in one window


def _claims(**changes):
    claims = {"iss": ISSUER, "aud": AUDIENCE, "exp": NOW + 3600,
              "scope": "mcp:tools", "client_id": "ci-bot"}
    claims.update(changes)
    return claims


def _without(claims, *keys):
    return {k: v for k, v in claims.items() if k not in keys}


def _scenario(name, claims=None, **changes):
    s = {"name": name, "token_present": True, "jwks_up": True,
         "claims": claims if claims is not None else _claims(),
         "tool": "list_notes", "counts": {}, "header_client_id": None,
         "window_left": 40}
    s.update(changes)
    return s


SCENARIOS = [
    _scenario("good"),
    _scenario("no-token", token_present=False),
    _scenario("jwks-down", jwks_up=False),
    _scenario("bad-issuer", _claims(iss="https://auth.example.com/")),
    _scenario("shared-audience", _claims(aud="api")),
    _scenario("within-leeway", _claims(exp=NOW - 10)),
    _scenario("expired", _claims(exp=NOW - 31)),
    _scenario("no-exp", _without(_claims(), "exp")),
    _scenario("scp-claim", {**_without(_claims(), "scope"), "scp": ["mcp:tools"]}),
    _scenario("read-only-delete", tool="delete_note"),
    _scenario("writer-delete", _claims(scope="mcp:tools notes:write", client_id="writer"),
              tool="delete_note"),
    _scenario("rate-limited", counts={"ci-bot": 5}),
    _scenario("spoofed-name", counts={"ci-bot": 5}, header_client_id="fresh-name-1"),
    _scenario("azp-fallback", {**_without(_claims(), "client_id"), "azp": "dashboard"}),
]

EXPECTED = {
    "good": "200 ok client=ci-bot",
    "no-token": "401 no-token",
    "jwks-down": "503 outage",
    "bad-issuer": "401 bad-issuer",
    "shared-audience": "401 bad-audience",
    "within-leeway": "200 ok client=ci-bot",
    "expired": "401 expired",
    "no-exp": "401 no-exp",
    "scp-claim": "403 insufficient-scope",
    "read-only-delete": "200 tool-error needs notes:write",
    "writer-delete": "200 ok client=writer",
    "rate-limited": "429 Retry-After: 40",
    "spoofed-name": "429 Retry-After: 40",
    "azp-fallback": "200 ok client=dashboard",
}
```

### Requirements

**C1.** A function `gate(scenario)` returns one string. It runs these checks in this order and returns at the first one that fails:

1. No token (`token_present` is false): `401 no-token`.
2. The key endpoint is unreachable (`jwks_up` is false): `503 outage`. This is an outage, not a bad token.
3. `iss` must equal `ISSUER` as an exact string. If not: `401 bad-issuer`.
4. `aud` must equal `AUDIENCE` as an exact string. If not: `401 bad-audience`.
5. `exp` must be present, or `401 no-exp`. The token is expired when `NOW` is later than `exp + LEEWAY`, or `401 expired`.
6. The caller is `client_id`, or `azp` if there is no `client_id`, or an empty string. The scopes are the `scope` claim split on spaces, or an empty list if `scope` is not a string. If `REQUIRED_SCOPE` is not in the scopes: `403 insufficient-scope`.
7. The rate limit. `counts` maps a client name to the calls it has already made in this window. If the caller's count is `LIMIT` or more: `429 Retry-After: <window_left>`. The caller's name is the one from step 6, which came from the verified token. The `header_client_id` field is a value the caller chose, so it must not be used.
8. The tool rule. The tool `delete_note` also needs `notes:write` in the scopes. Without it: `200 tool-error needs notes:write`. This is a tool error, not an HTTP refusal (lesson Part 8).
9. Otherwise: `200 ok client=<caller>`.

**C2.** A `main()` runs every scenario, prints `PASS` or `FAIL`, the scenario name and the answer, and ends with a count such as `14 of 14 passed`. The exit code is non-zero if any scenario failed.

**C3.** A written note, `part_c_notes.md`, of no more than 150 words, answering: "A tool must call another company's API on behalf of the signed-in user. A teammate suggests reading the incoming `Authorization` header and sending that same token. What do you say? Say which rule this breaks, what you would use instead, and which parts of your answer MCP documents and which are your own reading."

### Constraints

- Standard library only. No network, no files read.
- Write `gate.py` yourself from the requirements. Do not copy `jwt_offline.py`, `stepup_sim.py` or `limiter_demo.py` from the lab and rename them. You may re-read the lab to remember the rules.
- Do not print a whole scenario dictionary or a claims dictionary. Print names and answers. (Real claims can hold identifying data.)
- Do not add a rule that is not in C1.

### How to check it works

```bash
python gate.py
echo "exit code: $?"
```

Expected: fourteen `PASS` lines, `14 of 14 passed`, `exit code: 0`.

Then break your own work on purpose, one change at a time, and check that the right scenario turns to `FAIL` (then undo each change).

1. Answer `401 jwks-down` instead of `503 outage` when the key endpoint is down. Expected: `jwks-down` fails.
2. Compare the issuer after stripping a trailing slash. Expected: `bad-issuer` fails.
3. Take the caller's name from `header_client_id` when it is set. Expected: `spoofed-name` fails.
4. Skip the audience check. Expected: `shared-audience` fails.

Write one sentence for each break that names the rule it showed, and the lesson section or common mistake number.
