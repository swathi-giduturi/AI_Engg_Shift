# Cheat sheet 10.2: Secure coding for tools

**What it is:** treat every tool argument as untrusted, and harden the tool's own code (validation, commands, file paths, secrets, error messages), then prove each fix with a test that fails on the old code.

**Maturity:** core practices **Established**. MCP-specific parts (spec `2026-07-28`, SDK 2.x `MCPServer` replacing `FastMCP`) **Emerging**: check names against your installed `mcp` version. All lesson code is a **learning prototype, not run by the content team**; the first server is vulnerable on purpose.

## 1. Key terms

| Term | Meaning |
|---|---|
| Untrusted input | Any argument you did not write. The schema proves type, not safety. |
| Blocklist / allowlist | Blocklist names forbidden values; allowlist names permitted ones and refuses the rest. Use the allowlist. |
| Shell metacharacters | Characters a shell treats specially, e.g. `;` ends one command and starts another. |
| Command injection | Untrusted text becomes part of a command line a shell reads. |
| Path traversal | Opening a file outside the intended folder (`../`, absolute paths, encoded forms, null byte). |
| Symlink | A file that points at another file or folder. |
| `resolve()` | Makes path absolute, follows symlinks, removes `..`. |
| Rotate (secret) | Replace it with a new one. A restart does not revoke a stolen credential. |
| `ToolError` | Model-facing error. `is_error=True`, your message passed on as written. |
| `MCPError` | Whole call fails with JSON-RPC error. Message forwarded verbatim. |
| Regression test | Fails on faulty code, passes on fixed code. |
| Excessive Agency (OWASP LLM06) | Too much functionality, permissions or autonomy. |
| SSRF | Making a server send a request the attacker could not send directly. |

## 2. How it works: layers of one hardened call

1. Client sends `tools/call`; the model wrote the arguments.
2. Layer 1: SDK checks arguments against the input schema. Wrong type: error result, your function never runs.
3. Layer 2: your value rules, length first, then allowlist. Refuse with `ToolError` telling the model what valid looks like.
4. Layer 3: join name to base, resolve, check the resolved path is inside the resolved base.
5. Layer 4: act with least power: no shell, list form, timeout, key from outside the code.
6. Expected failure: log detail on server (no secrets), raise `ToolError` with a message you wrote.
7. Unexpected exception: SDK sends only `Error executing tool <name>`; traceback logged at `ERROR`.
8. Success: return only what the model needs (no keys, no internal paths).

Review order: list every tool and argument, spot open-ended tools, check validation, search `shell=True` and f-string commands, search `base / x` and `open(`, search secrets in source and `logger`, read every `except`/`ToolError`/`MCPError`, check the server as a whole, then write attack test, watch fail, fix, watch pass.

## 3. Syntax and commands

```bash
uv add "mcp[cli]"
uv add --dev pytest
uv run mcp dev server.py        # Inspector, manual check
```

```python
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
mcp = MCPServer("attachments")
@mcp.tool()
```

```python
ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789_-.")
name_ok = 1 <= len(name) <= 60 and set(name) <= ALLOWED and name.endswith(".txt")
base = BASE.resolve()
target = (base / name).resolve()
if not target.is_relative_to(base):
    raise ToolError("That file is outside the attachments folder.")
```

```python
subprocess.run(["gzip", str(target)], timeout=5, check=True)
# except subprocess.TimeoutExpired / subprocess.CalledProcessError
logger.error("gzip failed for %r: %r", name, exc)
```

```python
key = os.environ.get("TICKET_API_KEY")
if not key:
    raise RuntimeError("TICKET_API_KEY is not set")   # SDK masks it
logger.error("ticket API call failed for %s (%s)", ticket_id, type(exc).__name__)
```

```python
@pytest.fixture
def anyio_backend(): return "asyncio"
@pytest.mark.anyio
async with Client(server.mcp, raise_exceptions=True) as c: ...
result = await client.call_tool("read_attachment", {"name": bad})
assert result.is_error is True
assert "MARKER-OUTSIDE" not in result.content[0].text
```

Zero-parameter tool schema (spec): `{ "type": "object", "additionalProperties": false }` (never `null`).

## 4. Decision rules

- Use an **allowlist** when validating names/IDs, not a blocklist or `replace("../", "")`. Refuse bad input, do not clean it.
- Use **list-form `subprocess`** (shell stays `False`) when you must run a program, not `shell=True` with a built string. Better: a library, no subprocess (OWASP Option 1; the list form is Option 3, Layer 1; the allowlist and `--` are Layer 2).
- Use `shlex.quote` only if you must keep the shell. It works "on some platforms"; the list form is preferred.
- **Resolve both paths, then** `is_relative_to`, not before. Keep the containment check even with an allowlist (symlinks, future loosening).
- Caller supplies only a file name; your code supplies the folder.
- `raise ToolError(...)` for expected failures, not `return "Error: ..."` (shows as success).
- Let unexpected exceptions escape (SDK masks them). Never copy `exc` text into a `ToolError` or `MCPError`.
- Replace open-ended tools (`run_command(cmd)`) with narrow tools; validation cannot make "anything" safe.
- Put real authorization in the downstream system, not in the model or only in input checks.
- Do not hand-write an IP string check for URL-fetching tools (MCP guide, written for clients; applying it to server tools is the content team's reading). Allowlist the host first; if you must check addresses, parse with `ipaddress` (see section 10).

## 5. Common mistakes (mistake -> fix)

- Trusting `name: str` as a check -> add length limit, allowlist, containment.
- `open(BASE / name)` -> resolve, then check `is_relative_to`.
- `(BASE / name).is_relative_to(BASE)` without resolve (true for `attachments/../secret.txt`) -> resolve both first.
- `shell=True` + f-string -> list form, fixed program name.
- No `timeout`/`check=True` -> add both, catch `TimeoutExpired` and `CalledProcessError`.
- Hardcoded `API_KEY = "..."` -> load from outside code; rotate the old key.
- Logging a key or whole exception -> log what happened and the ID; log `type(exc).__name__`.
- `raise ToolError(str(exc))` -> write the message yourself, log detail on server.
- Error so generic the model loops -> say what the caller did wrong and what valid looks like.
- Test asserts only `is_error` -> also assert harm did not happen (marker file absent, outside text absent).
- Security test never run on old code -> run it against vulnerable version first and watch it fail.
- Testing with real files/keys -> `tmp_path`, marker file, fake key `sk-test-FAKE123`.
- Stopping at input checks -> add downstream authorization and 10.3, 10.5, 10.6 guardrails.

## 6. SDK error behaviour

| Your code | Caller gets | `is_error` |
|---|---|---|
| `raise ToolError("x")` | Message prefixed with tool name, passed on | True |
| Uncaught exception | Only `Error executing tool <name>`; traceback in server log | True |
| `raise MCPError(code, message, data)` | JSON-RPC error, verbatim | n/a (call fails) |
| `return "Error: x"` | Looks like success | False |

## 7. Numbers and limits worth remembering

- Name rule in the example: 1 to 60 chars, `.txt`; ticket ID: 6 chars, `T-` + digits. These are the content team's choices, not standards.
- `timeout=5` seconds in the gzip example (content team's choice). The timeout path is not tested in the lesson.
- OWASP allowlist pattern example: `^[a-z0-9]{3,10}$` (OWASP-CMD).
- SSRF ranges to block (SECBP): `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16`, `fc00::/7`, `fe80::/10`.
- Versions checked: `mcp` 2.3.0, spec `2026-07-28`, Python 3.11+ (GitHub says 3.11+, PyPI `>=3.10`).
- Spec server MUSTs: validate inputs, access controls, rate limit, sanitize outputs. Clients only SHOULD confirm, show inputs, validate results, time out, log.
- Spec error example code: `-32602`. Spec field is `isError`; Python SDK uses `is_error`.

## 8. Interview one-liners

1. **Why secure tool code if the model only sends text?** The tool turns text into action; if the model is steered, arguments are the attacker's. Treat them as untrusted.
2. **Fix `open(BASE / name)`?** Allowlist and length-limit the name, resolve base and target, check `is_relative_to`. `../` and absolute paths both escape; symlinks are caught by `resolve()`.
3. **Safe subprocess from a tool?** Prefer a library; else list form, no shell, fixed program, `timeout`, `check=True`, validated args.
4. **Keep secrets out of results/errors/logs?** Key from outside code, never log it, log exception type not text, write model-facing messages yourself. Rotate exposed keys.
5. **Prove a fix?** Attack test with two assertions (`is_error` true, harm absent), fail on old code first, plus a good-calls test. It only covers attacks you thought of.

## 10. Deepening additions (added 2026-11, deepening)

| Topic | Key facts | Source |
|---|---|---|
| Option injection | List form stops shell injection, not option injection: a value starting with `-` is parsed by the child (team reading). OWASP: "Every OS Command Injection is also an Argument Injection." Use `--` "for commands that support it"; for curl it "does not prevent additional transfers". Also refuse a leading `-` and validate the value. | OWASP-CMD |
| TOCTOU | Python docs: `access()` then `open()` "creates a security hole". Prefer EAFP (`open()` in `try`). `os.open(path, flags, mode=0o777, *, dir_fd=None)`; check `os.supports_dir_fd`. `O_NOFOLLOW`: fails with `ELOOP` if the last component is a symlink; earlier symlinks still followed. `O_DIRECTORY`: fails with `ENOTDIR`. Open the dir once, pass as `dirfd`. Linux man page. | PYOS, MAN-OPEN |
| Containment | `resolve()` then `is_relative_to` (string-based). `commonpath` returns a valid path and raises `ValueError` on mixed/absolute-relative/different drives; `commonprefix(['/usr/lib','/usr/local/lib'])` is `'/usr/l'`. Never `startswith`. `realpath(strict=False)` appends missing parts unchanged; `ALLOW_MISSING` is 3.15+. | PYOSPATH |
| SQL | Placeholders: qmark `?` (sequence, length must match, else `ProgrammingError`), named `:name` (dict). PEP 249 numeric not supported. Placeholders bind values, not names: use a fixed menu. NoSQL injection: not verified from an official source. | SQLITE, OWASP-SQL |
| SSRF | Allowlist, no full URLs from user, disable redirects, http/https only. Allowlist alone does not stop DNS rebinding: validate resolved IPs, connect only to them, keep hostname for Host/SNI/cert. Unknown destinations: block-list is "not an impenetrable wall". `ipaddress`: `is_global`, `ipv4_mapped`; behaviour changed in Python 3.13, pin version. | OWASP-SSRF, IPADDR |
| Schema | `Annotated[int, Field(ge=1, le=50)]`, `Literal[...]`; enforced before your function runs. `max_length`/`pattern` in tools: not shown, prove by test. Schema = syntax; your code = semantics. | PYTOOLS, OWASP-INPUT |
| Size limits | Cap read bytes and output, mark truncation, `timeout=`. `resource.setrlimit`: `RLIMIT_CPU/AS/FSIZE/NPROC`, Unix only. No documented way to cap subprocess output. | LLM10, RESOURCE |
| Unicode | `unicodedata.normalize` NFC/NFD/NFKC/NFKD. Normalise once, validate that value, use it. NFKC can erase distinctions. ASCII allowlist refuses look-alikes. Use `samefile()`/resolved paths, not lowercase. | UNICODEDATA, OWASP-INPUT, UTS39 |
| Scanners | (Semgrep is described but not practised in this topic.) `bandit -r .` (B602 shell=True; B105 hardcoded password, noisy, names like password/secret/token). `gitleaks git -v .` / `gitleaks dir -v .`. `pre-commit install`, `pre-commit run --all-files`; skip once `SKIP=gitleaks`. `semgrep scan` needs no account. Safety net, not proof. | BANDIT, GITLEAKS, PRECOMMIT, SEMGREP |
| Rate limit / access | Middleware `async (ctx, call_next)`, refuse with `MCPError`; provisional API. SDK example is a concurrency cap, not a rate limit. `get_access_token()` returns `None` on stdio and in-memory `Client`; no built-in per-tool scope: refuse in your code. HTTP: 401 + `WWW-Authenticate` before tools run. | MW, AUTH |
| Secrets manager | OWASP lists three injection methods (mounted volumes, secret store, env vars) and says env vars are "not recommended unless the other methods are not possible" (ranking the others is the content team's reading); never log; rotate (restart does not revoke). Sidecar: fetches from the secret manager, writes a shared volume, then exits. Lifecycle: secure creation, expiry "where possible", must revoke, dynamic secrets with a short lease. Audit: who asked, approved or not, when used, expired-reuse attempts, tamper-resistant, correct timestamps. Mounted file pattern (team reasoning, Part 16): path in `TICKET_API_KEY_FILE`, read per call so rotation needs no restart, `.strip()`, refuse empty, fixed error messages with no path or key, test with `caplog`; update the Part 6 tests to set the key file. Not verified: file permissions, named products. Platform detail: topic 13.7. | OWASP-SECRETS |

Review additions: every subprocess (program fixed? `--`? leading `-`?), every SQL string, every URL/host, every read (size cap), every normalised name, `stdio` token `None`, scanner misses.

## 9. Links

- MCP spec, Tools: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- MCP Security Best Practices: https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
- MCP Python SDK, Handling errors: https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/
