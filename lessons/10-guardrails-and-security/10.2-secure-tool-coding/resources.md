# Resource brief: 10.2 Secure coding for tools

Outcome: review a tool and an MCP server for security faults, fix them, and add a test that proves each fix. Prerequisites: 10.1, 5.3. JD: R5, P4. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw HTML. Where a page's code was reformatted by the tool, that is noted. The content-team notes in TOPICS.md name no special rule for 10.2. The 5.3 and 10.1 lessons now exist and were compared against this brief by the content team; names below still come from official docs only (this brief did not re-read those lessons).

## 1. Key facts

1. MCP spec, Tools, "Security Considerations": servers MUST validate all tool inputs, implement proper access controls, rate limit tool invocations, and sanitize tool outputs. Clients SHOULD prompt for confirmation on sensitive operations, show tool inputs to the user before calling, validate tool results before passing them to the LLM, implement timeouts, and log tool usage for audit. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
2. MCP spec has two error channels. Protocol errors are JSON-RPC errors for an unknown tool, malformed requests and server errors (example code `-32602`, message `Unknown tool: invalid_tool_name`). Tool execution errors are returned in the result with `isError: true` for API failures, input validation errors and business logic errors. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
3. Per the spec, tool execution errors "contain actionable feedback that language models can use to self-correct". Example text: `Invalid departure date: must be in the future. Current date is 08/08/2025.` Clients SHOULD give tool execution errors to the model. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
4. Spec: clients MUST treat tool `annotations` as untrusted unless they come from trusted servers. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
5. Spec: for a tool with no parameters, `{ "type": "object", "additionalProperties": false }` is the recommended `inputSchema`. `inputSchema` MUST be a valid JSON Schema object, not `null`. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
6. Spec: servers SHOULD NOT mark sensitive parameters (passwords, API keys, tokens, PII) with `x-mcp-header`, because header values are visible to network intermediaries. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
7. Spec (non-normative "Stateful Tools" section, which says "should", not MUST): "For authenticated servers, a handle is a name, not a capability. The server should validate the caller's authorization against the handle on every call." Only "for unauthenticated servers, where the handle is necessarily a bearer token" does it say the handle should be generated with sufficient entropy (e.g., a UUIDv4) and given a bounded lifetime. It also says opaque identifiers are better than handles that encode internal structure. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
8. MCP Security Best Practices, "State Handle Hijacking": the only MUST NOT is: servers MUST NOT treat possession of a state handle as authentication (servers that implement authorization MUST verify all inbound requests). Servers SHOULD use secure, non-deterministic handles from a secure random number generator, avoiding predictable or sequential identifiers. Servers SHOULD bind handles server-side to the authenticated user, for example keying state as `<user_id>:<handle>` where the user ID comes from the verified token and not from the client, and reject a handle from any other principal. "Expiring handles can also reduce the risk" (a risk reducer, not a requirement). https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
9. MCP Security Best Practices, "Token Passthrough" is an anti-pattern where an MCP server accepts tokens from a client without validating that they were issued to the MCP server, and passes them through to the downstream API. "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." The page lists four risks (introduced as risks "that include"): security control circumvention, accountability and audit trail issues, trust boundary issues, and future compatibility risk. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
10. MCP Security Best Practices, "Local MCP Server Compromise": local servers run with the same privileges as the client. Risks listed: arbitrary code execution, no visibility, command obfuscation, data exfiltration, data loss. Server developers SHOULD use the `stdio` transport to limit access to the MCP client, or require an authorization token / use restricted IPC if using HTTP. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
11. MCP Security Best Practices, "Server-Side Request Forgery (SSRF)": blocked ranges include `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16` (cloud metadata), `fc00::/7`, `fe80::/10`. The page warns: avoid implementing IP validation manually, because attackers use encoding tricks (octal, hex, IPv4-mapped IPv6). Also validate redirect targets and beware DNS rebinding (time-of-check to time-of-use). Note: this section is written for MCP clients; applying it to a server tool that fetches URLs is the team's reading (see section 7). https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
12. MCP Security Best Practices, "Scope Minimization": avoid wildcard or omnibus scopes (`*`, `all`, `full-access`); start with a minimal scope set; do not treat claimed scopes in a token as sufficient without server-side authorization logic. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
13. Python `subprocess` docs: the library does not implicitly call a shell, so "all characters, including shell metacharacters, can safely be passed to child processes". With `shell=True`, "it is the application's responsibility to ensure that all whitespace and metacharacters are quoted appropriately to avoid shell injection vulnerabilities". `shlex.quote()` can do the escaping on some platforms. https://docs.python.org/3/library/subprocess.html
14. `subprocess.run(args, *, ..., shell=False, cwd=None, timeout=None, check=False, ...)`: `args` as a sequence is "generally preferred". On `timeout` expiry the child is killed and `TimeoutExpired` is raised. With `check=True` a non-zero exit raises `CalledProcessError`. https://docs.python.org/3/library/subprocess.html
15. OWASP OS Command Injection Defense: "Defense Option 1: Avoid calling OS commands directly" (built-in library functions are a safer alternative); "Defense option 2: Escape values added to OS commands specific to each OS" (escape helpers such as PHP `escapeshellarg()` treat input as one argument, but an attacker can still pass a single malicious argument; the lesson prefers not to rely on it, cf. `shlex.quote`); "Defense option 3: Parameterization in conjunction with Input Validation" with two layers: Layer 1 "Parameterization: If available, use structured mechanisms that automatically enforce the separation between data and command" (the list form), and Layer 2 "Input validation: The values for commands and the relevant arguments should be both validated" (allowlist example `^[a-z0-9]{3,10}$`; "For commands that support it, use `--` to end option parsing"). The page does not present these as one ordered 1-2-3 list of three techniques. https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
16. OWASP Path Traversal: payloads include `../`, encoded forms `%2e%2e%2f` and `..%2f`, Windows `..\` (`%2e%2e%5c`), absolute paths such as `/etc/passwd`, and null-byte injection (`secret.doc%00.pdf`). Re-checked 2026-12-01: the page's "Request variations" list pairs `%2e%2e%5c` with `..\` (also `..%5c`, `%252e%252e%255c`, and overlong forms `..%c0%af`, `..%c1%9c`), so the Windows payload string is on the page. Mitigation: "only accepting known good – do not sanitize the data", and "Ensure the user cannot supply all parts of the path – surround it with your path code". https://community.owasp.org/attacks/Path_Traversal
17. Python `pathlib`: `Path.resolve(strict=False)` makes a path absolute, resolves symlinks and eliminates `..` ("this is the only method to do so"). With `strict=False` a non-existent remainder is appended unchecked. https://docs.python.org/3/library/pathlib.html
18. Python `pathlib`: `PurePath.is_relative_to(other)` is "string-based; it neither accesses the filesystem nor treats '..' segments specially". So resolve first, then check. Passing extra args is deprecated in 3.12 and removed in 3.14. https://docs.python.org/3/library/pathlib.html
19. Python `pathlib`: "If a segment is an absolute path, all previous segments are ignored" (`PurePath('/etc', '/usr', 'lib64')` gives `/usr/lib64`). The page does not call this a security issue; it follows that `base / user_input` can escape `base` if `user_input` is absolute. https://docs.python.org/3/library/pathlib.html
20. OWASP Secrets Management: secrets hardcoded in source in plaintext are a named problem. Secrets must be "Never be logged" (use masking or encryption). Env vars "are generally accessible to all processes and may be included in logs or system dumps", so the guide says (section 5.1) using them is "not recommended unless the other methods are not possible". Section 5.1 lists three injection methods: mounted volumes, fetching from a secret store, and environment variables. The page does not use "prefer" or "preferred" for mounted files or secret managers; any ranking of the methods is the content team's reading (section 7). Rotate regularly; a restart does not revoke a stolen credential. https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
21. OWASP Error Handling: "the error details are logged server side for investigation, and not returned to the user." Return generic messages (their example: "An error occur, please retry"); unhandled errors "can assist an attacker" with reconnaissance. https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
22. OWASP LLM06 Excessive Agency: root causes "excessive functionality; excessive permissions; excessive autonomy". Prevention: minimize extensions, minimize extension functionality, minimize permissions, avoid open-ended extensions (a dedicated file-writing tool rather than a general shell-command tool), and "Implement authorization in downstream systems rather than relying on an LLM". https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
23. MCP Python SDK (v2 docs), `ToolError` (import `from mcp.server.mcpserver.exceptions import ToolError`): the request succeeds with `is_error=True`; the message, prefixed with the tool name, goes into `content` and the model sees it. The prefix format is confirmed by the page's example: `Error executing tool get_author: No book titled 'Nothing' in the catalog.` Tests may still assert with in / not in on the text. Do not `return` an error string: it gets `is_error=False` and looks like success. https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/
24. MCP Python SDK: an uncaught exception in a tool gives `is_error=True` with only `Error executing tool <name>` in `content`; the exception message is not sent to the client (details masked). The traceback is logged on the server at `ERROR`: "Tool 'get_author' raised an unexpected exception." https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/
25. MCP Python SDK: `MCPError` (`from mcp import MCPError`, takes `code`, `message`, optional `data`) is not caught by the tool wrapper, so `tools/call` fails with a JSON-RPC error. The SDK forwards a raised `MCPError` verbatim, not sanitized, so never put internal details in it. `INVALID_PARAMS` (`-32602`) is in `mcp.types`. https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/
26. MCP Python SDK: bad arguments (the page's example is a non-string `title`) are rejected against the input schema before your function runs: "the SDK rejects it against the input schema before calling you". https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/ The page does NOT say that value rules (path inside base, allowlist, length) still need your own code. That is the team's reasoning (section 7); the spec's "Servers MUST validate all tool inputs" (fact 1) is the documented duty.
27. MCP Python SDK testing: `async with Client(mcp, raise_exceptions=True) as c:` connects in memory to the server object, with no subprocess or port. Tool exceptions become results with `is_error=True` whatever the flag. Failures outside a tool body are sanitized to a generic internal error unless `raise_exceptions=True`. The page says to leave the flag on in tests and that it "has no meaning in production code". https://py.sdk.modelcontextprotocol.io/get-started/testing/
28. MCP Python SDK testing: the page uses anyio's pytest integration, not pytest-asyncio: tests are marked `@pytest.mark.anyio` and an `anyio_backend` fixture returns `"asyncio"`. https://py.sdk.modelcontextprotocol.io/get-started/testing/
29. MCP Python SDK: to see the server-side traceback of a failing tool in a test, the handling-errors page suggests checking server logs, for example with pytest's `caplog`. That is how a test can prove "message masked to client, details logged on server". https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/

### 1b. Argument and option injection, and the `--` separator (added 2026-11, deepening)

30. OWASP OS Command Injection Defense: "Every OS Command Injection is also an Argument Injection." Escaping alone does not stop it: with `curl`, an attacker who can add an option can pass `--help` and the output of `curl --help` is shown. https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
31. Same page, Defense option 3, Layer 2: "For commands that support it, use `--` to end option parsing." Limit: for curl, `--` "does not prevent additional transfers"; the page advises one validated URL per argument, `--globoff` to disable URL globbing, and SSRF protections, because argument separation does not validate the destination. The page has no git example (checked). https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
32. Same page, PHP section, `wget` example (corrected 2026-12-01 per review): with `escapeshellcmd()` the page says it "will still allow this extra parameter", so an attacker can add a second `--directory-prefix` that overrides the original one and reach remote command execution. With `escapeshellarg()`, which the page calls "the safe approach", the injected text stays in one quoted argument and "the attack fails". Per Defence option 2 (fact 15) an attacker can still pass a single malicious argument, so `escapeshellarg()` stops this attack, not the whole class. (Quoted wording re-checked against the page on 2026-12-01: "escapeshellcmd() will still allow this extra parameter"; "The safe approach is to use escapeshellarg() so that the URL is treated as a single argument"; "the second --directory-prefix is part of the quoted string, not a real option, so the attack fails.") Lesson: the list form of `subprocess.run` (fact 14) removes shell injection but not option injection, because a value starting with `-` is still parsed as an option by the child program. (The Python half of this sentence is the team's reading, see section 7.) https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html

### 1c. File races (TOCTOU), symlinks, `O_NOFOLLOW`, directory descriptors (added 2026-11, deepening)

33. Python `os` docs: "Using `access()` to check if a user is authorized to e.g. open a file before actually doing so using `open()` creates a security hole, because the user might exploit the short time interval between checking and opening the file to manipulate it." The docs prefer EAFP: call `open()` in `try` and handle `PermissionError`. The page does not use the phrase "race condition" or "TOCTOU". https://docs.python.org/3/library/os.html
34. `os.open(path, flags, mode=0o777, *, dir_fd=None)`: returns a file descriptor (non-inheritable); `dir_fd` (added 3.3) lets `path` be relative to a directory descriptor. Check support with `os.supports_dir_fd`; if unavailable, using it raises `NotImplementedError`. https://docs.python.org/3/library/os.html
35. `os` docs list `O_NOFOLLOW`, `O_DIRECTORY` and `O_CLOEXEC` as flags combined with `|`; some are not on all platforms, and `O_NOFOLLOW`/`O_DIRECTORY` "are extensions and not present if they are not defined by the C library". The os page text I could read does not describe what they do (the page was cut off at 100000 of 273514 characters; the flag descriptions were not reached). Meaning comes from the open(2) man page (next fact). https://docs.python.org/3/library/os.html
36. Linux `open(2)` man page: `O_NOFOLLOW`: "If the trailing component (i.e., basename) of path is a symbolic link, then the open fails, with the error ELOOP." "Symbolic links in earlier components of the pathname will still be followed." `O_DIRECTORY`: "If path is not a directory, cause open() to fail" (error `ENOTDIR`). https://man7.org/linux/man-pages/man2/open.2.html
37. Same man page: a relative path given to `openat()` is "interpreted relative to the directory referred to by the file descriptor dirfd". `openat()` "allows an application to avoid race conditions that could occur when using open()", because "some component of the directory prefix given to open() could be changed in parallel with the call"; "Such races can be avoided by opening a file descriptor for the target directory" and passing it as `dirfd`. Linux-specific page; Python's `dir_fd` is the matching parameter. https://man7.org/linux/man-pages/man2/open.2.html
38. `os.path.realpath(path, *, strict=False)`: by default evaluated up to the first component that does not exist, is a symlink loop or raises `OSError`; such components are "appended unchanged". `strict=True` re-raises the first error (`FileNotFoundError` if missing). `strict` added in 3.10; `ALL_BUT_LAST` and `ALLOW_MISSING` added in 3.15 (not in older Pythons). https://docs.python.org/3/library/os.path.html
39. `os.path.commonpath(paths)`: raises `ValueError` if paths mix absolute and relative, are on different drives, or the list is empty; "Unlike `commonprefix()`, this returns a valid path". Doc example: `commonprefix(['/usr/lib', '/usr/local/lib'])` is `'/usr/l'` but `commonpath(...)` is `'/usr'`. So a string-prefix test such as `startswith` is the wrong tool for containment. (The `startswith` conclusion is the team's, section 7.) https://docs.python.org/3/library/os.path.html

### 1d. SQL and NoSQL injection (added 2026-11, deepening)

40. Python `sqlite3` docs: "Always use placeholders instead of string formatting to bind Python values to SQL statements, to avoid SQL injection attacks." Unsafe example on the page: `"SELECT * FROM stocks WHERE symbol = '%s'" % symbol` with input `' OR TRUE; --`. https://docs.python.org/3/library/sqlite3.html
41. `sqlite3` placeholders: qmark style `?` takes a sequence whose length must match, else `ProgrammingError`; named style `:name` takes a `dict` with keys for all names, extra items ignored. "PEP 249 numeric placeholders are not supported. If used, they will be interpreted as named placeholders." https://docs.python.org/3/library/sqlite3.html
42. OWASP Query Parameterization: "SQL Injection is best prevented through the use of parameterized queries." Bind variables "tell the database that the inputs to this dynamic SQL are 'data' and not possibly code." Dynamic SQL built inside stored procedures can also be injectable. The page (as read) says nothing about table or column names, which cannot be bound as values; see section 7. https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html
43. NoSQL injection: NOT confirmed from an official or maintainer source. The OWASP community page and the OWASP WSTG URL I tried returned 404 or a redirect I could not follow. A web-search summary of a DataCamp tutorial (page not opened) mentioned operator injection such as `{"$ne": null}`; it is not used as a fact. See section 8.

### 1e. SSRF defence, built and tested (added 2026-11, deepening)

44. OWASP SSRF Prevention, common steps: use an allowlist; "Do not accept complete URLs from the user" (take a host, build the request server-side with fixed scheme, port and path); "Don't forget to disable the support for redirection in the web client used"; allow only HTTP or HTTPS; reject a URL whose host is not read identically by every parser involved. https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
45. Same page, known destinations: exact, case-sensitive match against an allowlist. "Domain allowlisting alone does not prevent DNS rebinding": validate the resolved IPs against permitted networks, connect only to the validated addresses, and keep the original hostname for the Host header, SNI and certificate verification. Apply the same policy to retries and fallback connections. https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
46. Same page, unknown destinations (for example webhooks): allowlists are impractical, so use a block-list ("not an impenetrable wall"): confirm the IP is public; for a domain, resolve it and check every A and AAAA address; "Bind the connection to a validated address. Checking DNS answers separately doesn't prevent rebinding." The page's only Python code is a monitoring script using `dnspython` and `ipaddress` `is_global`, not connection-time enforcement. https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
47. Python `ipaddress` attributes: `is_global` (added 3.4) true if globally reachable per the IANA special registries; `is_private` is its opposite except for the shared range `100.64.0.0/10`, where both are `False`. Others: `is_loopback`, `is_link_local`, `is_multicast`, `is_reserved` (IPv4: only `240.0.0.0/4`). For IPv4-mapped IPv6 (`::FFFF:0:0/96`), `is_private`/`is_global` follow the embedded IPv4 address; `IPv6Address.ipv4_mapped` exposes it. https://docs.python.org/3/library/ipaddress.html
48. `ipaddress` caveat: `is_private` and `is_global` were changed in Python 3.13 to fix false positives and negatives (examples: `192.0.0.0/24` private except `192.0.0.9/32` and `192.0.0.10/32`; `64:ff9b:1::/48` and `2002::/16` private). So results differ across Python versions: pin the version in the test. https://docs.python.org/3/library/ipaddress.html
49. For `IPv4Network`, flags such as `is_private` and `is_loopback` are true only if true for both the network address and the broadcast address. https://docs.python.org/3/library/ipaddress.html

### 1f. Schema-level validation with Pydantic and `Annotated` (added 2026-11, deepening)

50. MCP Python SDK v2, Tools page: the SDK generates a JSON Schema from type hints and sends it in `tools/list`; parameters without defaults are `required`; "Type hints aren't documentation here. They are the contract." https://py.sdk.modelcontextprotocol.io/v2/servers/tools/
51. Same page: `limit: Annotated[int, Field(ge=1, le=50, description="Maximum number of results.")] = 10` adds bounds that appear in the schema as `minimum`/`maximum`; `Literal["fiction", "non-fiction", "poetry"]` creates an enum. Constraints are enforced before the function runs: `limit=999` returns "Input should be less than or equal to 50" as the tool result so the model can retry. The page does not cover `max_length` or `pattern` in tools. https://py.sdk.modelcontextprotocol.io/v2/servers/tools/
52. Pydantic Fields docs (page moved to the pydantic.dev domain): `positive: int = Field(gt=0)`; `short_str: str = Field(max_length=3)`; `int_list: list[Annotated[int, Field(gt=0)]]` (valid `[1, 3]`, invalid `[-1, 2]`); `Decimal` with `Field(max_digits=5, decimal_places=2)`. When a union includes `None`, constraints apply to the non-`None` members. The page does not show `ge`, `le`, `multiple_of`, `min_length` or `pattern` in examples, and points to its standard-library-types page for them (not opened). https://pydantic.dev/docs/validation/latest/concepts/fields/
53. OWASP Input Validation: "Validate both syntax (the expected type and format) and semantics (whether the value makes sense for the operation)." "Define what the application accepts and reject values outside those rules." "Do not try to recognize every malicious string." This supports the team point that a schema covers syntax and your code must cover semantics. https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html

### 1g. Output size and resource limits (added 2026-11, deepening)

54. OWASP LLM10 Unbounded Consumption: prevention list is Input Validation ("strict input validation to ensure that inputs do not exceed reasonable size limits"), Limit Exposure of Logits and Logprobs, Rate Limiting and Quotas, Resource Allocation Management, Timeouts and Throttling, Sandbox Techniques. https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
55. Python `resource` (Unix only, "not WASI"): `setrlimit(resource, (soft, hard))`; `RLIMIT_CPU` (CPU seconds; `SIGXCPU` sent when exceeded), `RLIMIT_AS` (max address space in bytes), `RLIMIT_FSIZE` (max size of a file the process may create), `RLIMIT_NPROC` (max processes the current process may create). `ValueError` if the soft limit exceeds the hard limit or a process tries to raise its hard limit. Doc example: `resource.setrlimit(resource.RLIMIT_CPU, (10, hard))`. The page has no subprocess or `preexec_fn` caution. https://docs.python.org/3/library/resource.html
56. The `subprocess.run` `timeout` kills the child on expiry (fact 14). No page I opened shows how to cap the size of a subprocess's captured output or a file read; that is the team's design (section 7). https://docs.python.org/3/library/subprocess.html

### 1h. Unicode normalisation, homoglyphs, case-insensitive filesystems (added 2026-11, deepening)

57. `unicodedata.normalize(form, unistr)`; forms: NFD (canonical decomposition), NFC (canonical decomposition then recomposition), NFKD (compatibility decomposition), NFKC (compatibility decomposition then canonical composition). `unicodedata.is_normalized(form, unistr, /)` added 3.8. https://docs.python.org/3/library/unicodedata.html
58. Same page: U+00C7 can also be written as U+0043 plus U+0327 (combining cedilla); U+2160 (ROMAN NUMERAL ONE) is a compatibility equivalent of U+0049 ("I"). "Even if two unicode strings are normalized and look the same to a human reader, if one has combining characters and the other doesn't, they may not compare equal." https://docs.python.org/3/library/unicodedata.html
59. OWASP Input Validation, Unicode: "define and apply the same policy before validation, storage, and comparison"; "Normalization is not sanitization and does not replace output encoding"; compatibility normalization "can erase meaningful distinctions" (citing UAX #15); "Validate the representation that will actually be used, and avoid decoding it again downstream." https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
60. Unicode UTS #39: X and Y are confusable iff `skeleton(X) = skeleton(Y)`; mixed-script confusables have no script in common (for example Latin vs Cyrillic look-alikes); a skeleton is "intended only for internal use for testing confusability" and should not be used as a normalisation of identifiers. Restricted characters "should be disallowed unless there is good reason to allow them". The last 4,773 characters of the page were not read. https://www.unicode.org/reports/tr39/
61. `os.path.normcase`: on Windows lowercases and converts `/` to `\`; on other systems returns the path unchanged. `realpath` on Windows returns the case reported by the OS and resolves 8.3 names (for example `C:\PROGRA~1`). `os.path.isreserved()` (Windows only, added 3.13) flags DOS device names such as `NUL`, `CON`, `COM1` and names ending in a space or dot. `samefile()` compares device and inode numbers, not strings. The page does not say whether `commonpath()` compares case-sensitively on Windows. https://docs.python.org/3/library/os.path.html

### 1i. Secret scanning and SAST (added 2026-11, deepening)

62. gitleaks README: `gitleaks git -v path_to_repo` scans git history (optionally `--log-opts="--all commitA..commitB"`, `--report-path gitleaks-report.json`); `gitleaks dir -v path_to_directory_or_file` scans files. Config file `.gitleaks.toml`, read from the target path if no `--config` flag or environment variable is set. https://github.com/gitleaks/gitleaks
63. gitleaks pre-commit hook: in `.pre-commit-config.yaml`, `repo: https://github.com/gitleaks/gitleaks`, `rev: v8.24.2` (the version shown on the page, may be stale), `hooks: - id: gitleaks`. Steps: `pre-commit autoupdate`, `pre-commit install`. Skip once with `SKIP=gitleaks git commit -m "..."`. https://github.com/gitleaks/gitleaks
64. pre-commit: `pip install pre-commit`; config file `.pre-commit-config.yaml` at project root with `repos` entries (`repo`, `rev`, `hooks` with `id`); `pre-commit install` sets up the git hook; hooks normally run only on changed files, so run `pre-commit run --all-files` when adding hooks. https://pre-commit.com/
65. Bandit: "a tool for finding common security issues in Python code": builds an AST per file, runs plugins on the nodes, writes a report. Install `pip install bandit` (`bandit[toml]` for TOML support). Run `bandit -r path/to/your/code`; filter with `--severity-level=high` or `-lll`; baseline with `-b BASELINE` (JSON only, made with `bandit -f json -o PATH`). https://bandit.readthedocs.io/en/latest/start.html
66. Bandit B602 `subprocess_popen_with_shell_equals_true`: severity depends on how the command is built: Low for a static string with no special characters, Medium for a static string with shell characters or wildcards, High for a string built by formatting (example `'/bin/ls %s' % ('something',)` with `shell=True`: "subprocess call with shell=True identified, security issue."). Related plugin names listed: `subprocess_without_shell_equals_true`, `start_process_with_partial_path` (IDs not given on the page). https://bandit.readthedocs.io/en/latest/plugins/b602_subprocess_popen_with_shell_equals_true.html
67. Bandit B105 `hardcoded_password_string`: flags string literals assigned to or compared with names such as password, pass, passwd, pwd, secret, token; Severity Low, Confidence Low; the docs say it "can be noisy and may generate false positives"; reports CWE-259. https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html
68. Semgrep quickstart: install with `pipx install semgrep` or `uv tool install semgrep` (brew is "best-effort"); `semgrep --version`; `semgrep ci` needs a Semgrep account (`semgrep login`) and fails if not signed in. The CLI page says `semgrep scan` is "the recommended command for scanning local codebases or scanning a project when you don't have a Semgrep account", and exits 0 unless `--error` is passed. The `--config` option and registry packs such as `p/python` did not appear on either page I opened. https://docs.semgrep.dev/getting-started/quickstart and https://docs.semgrep.dev/getting-started/cli

### 1j. Rate-limiting and access-control MUSTs, implemented (added 2026-11, deepening)

69. MCP Python SDK v2 Middleware page: middleware is "one async function that wraps every message your server receives", signature `async (ctx, call_next) -> result` with `ctx` a `ServerRequestContext`. Return `await call_next(ctx)` to pass on; raise `MCPError` to refuse that one message and the connection stays up. `MCPServer` "takes the list at construction (`MCPServer(name, middleware=[...])`) and exposes it as `mcp.middleware`"; the low-level `Server` exposes the same list as `server.middleware` (append to it); the list runs outermost-first. "A raised `MCPError` goes to the client application, not to the model" (to have the model read a message, return a tool result with `is_error=True`); "The connection stays up; the next message goes through." The page marks middleware **provisional**: signature and semantics may change in a 2.x minor release. https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/
70. Same page: the docs' "rate limiting" example is a concurrency cap (`max_concurrent_tool_calls(limit)`), not a time-based rate limit. It checks `ctx.method != "tools/call"`, refuses when `running >= limit` with `MCPError(code=SERVER_BUSY, ...)`, and decrements in `finally`. Page prose: "MCP defines no "server busy" error code, so `SERVER_BUSY` is this server's own." (`SERVER_BUSY = 1`); the code comment in the example reads `# MCP defines no "busy" error, so this server picks its own code.` The page shows no per-caller or time-window limiter. https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/
71. MCP Python SDK v2 Authorization page: `TokenVerifier` is a protocol with one async method `verify_token(token) -> AccessToken | None`; `AuthSettings` fields `issuer_url`, `resource_server_url`, `required_scopes`, `validate_token_resource`; `token_verifier=` and `auth=` must be passed together or `MCPServer(...)` raises `ValueError`; `required_scopes` applies to every request; no token or a rejected token gives 401 with a `WWW-Authenticate` header before any tool runs. https://py.sdk.modelcontextprotocol.io/v2/run/authorization/
72. Same page: `get_access_token()` (from `mcp.server.auth.middleware.auth_context`) returns the `AccessToken` (fields `client_id`, `scopes`, `subject`, `expires_at`, `claims`) for the current request; the page calls it "the hook for per-tool rules: read the scopes and refuse". There is no built-in per-tool scope declaration; refusal is your code. It returns `None` over `stdio` and in the in-memory `Client(mcp)`, and authorization applies only to HTTP transports (`stdio` never consults `token_verifier`). https://py.sdk.modelcontextprotocol.io/v2/run/authorization/
73. OWASP LLM10 (fact 54) lists "Rate Limiting and Quotas" as "rate limiting and user quotas to restrict the number of requests a single source entity can make"; the MCP spec MUSTs are in fact 1. https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/

### 1k. Secrets manager, injection methods, lifecycle and audit (added 2026-12, deepening; page re-opened 2026-12-01)

All from https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html

74. Section 5.1 lists three injection methods. Mounted volumes: "Ensure that these mounts are mounted in by the orchestrator and never built-in" (built-in mounts leak the secret through the container definition). Fetching from a secret store (a remote secret manager). Environment variables: "generally accessible to all processes and may be included in logs or system dumps"; the page says using them "is therefore not recommended unless the other methods are not possible".
75. Section 5.2, short-lived sidecar containers: a sidecar fetches secrets from a remote endpoint and stores them on a shared volume that the main container mounts. "Once the sidecar has fetched the secrets, it terminates." The application then needs no third-party integration of its own. (Difference from a plain mounted file: the sidecar is what talks to the secret manager and writes the file; the application only reads the shared volume. That contrast is the content team's wording.)
76. Creation (lifecycle): "New secrets must be securely generated and cryptographically robust enough for their purpose." Secrets should get only the minimum privileges their role requires.
77. Expiration (2.7.4): "You should create secrets to expire after a defined time where possible." "Applications should verify that the secret is still active before trusting it."
78. Revocation (2.7.3): "When secrets are no longer required or potentially compromised, you must securely revoke them to restrict access."
79. Dynamic secrets (2.4): "Dynamic secrets should be used where possible to reduce the surface area of credential reuse." "Configure a short lease duration and revoke credentials when they are no longer needed." "Restarting the application does not itself revoke stolen credentials; they remain usable until the backing service expires or revokes them."
80. Auditing (2.6): "You must implement auditing securely to be resilient against attempts to tamper with or delete the audit logs." Minimum audited events include who requested a secret and for what system and role, whether the request was approved, when the secret was used and by whom/what, and "Whether there were any attempts to reuse expired secrets." "It is essential that all auditing has correct timestamps." (The "who requested ... system and role" and "when ... used" wordings were reported by the review reader of the page; the 2026-12-01 re-open here confirmed the tamper, approval, expired-reuse and timestamp quotes.)
80b. Re-check 2026-12-02 (page re-opened via WebFetch, a summarising tool; wording differs between fetches, so treat the quotes in facts 74-80 as "seen in at least one fetch" unless repeated here). Seen this run: 5.1 "Mounted volumes (file): With this method, we keep our secrets within a particular config/secret file"; "A sidecar app/container fetches the secrets it needs directly from a secret manager service"; "Using environment variables is therefore not recommended unless the other methods are not possible." 5.2: "you could create short-lived sidecar containers that fetch secrets from some remote endpoint"; "Once the sidecar has fetched the secrets, it terminates." 2.4: "generate ephemeral credentials dynamically on demand for each workload session". 2.6: "Audit logs must capture secrets-specific events:" including "Secret access requests, approvals, and rejections, recording the requesting identity, target secret, and role." The page does not call this a "minimum" list. 2.7 Secret Lifecycle: Creation "Generate secrets using the operating system or runtime platform's cryptographically secure random number generator"; Revocation "Explicitly and immediately revoke secrets when they are no longer required"; Expiration "Enforce explicit validity bounds and time-to-live (TTL) leases where supported", and "a TTL configured in a secrets manager only expires the lease in the vault." CORRECTION: this fetch showed no numbered subsections 2.7.3 or 2.7.4 (revocation and expiration are bullets under 2.7), so the labels "(2.7.3)" and "(2.7.4)" in facts 77-78 are not confirmed. NOT re-confirmed this run: "Ensure that these mounts are mounted in by the orchestrator and never built-in" (fact 74); the fact 76 "minimum privileges" and "cryptographically robust enough" wording; the fact 77 "verify that the secret is still active"; the fact 79 "short lease duration" and "Restarting the application..." quotes; the fact 80 "resilient against tamper" and "Whether there were any attempts to reuse expired secrets" and "correct timestamps" quotes. The fact 80 phrase "when the secret was used and by whom/what" is NOT in the 2.6 list (the page's section 9.2 asks responders "When did they use it?" and "Who had access?"); "for what system" is only partly there (requesting identity, target secret, role). Use the 2.6 wording above in the lesson, not the older audit wording.
81. Not on the page: file permissions for mounted secrets (the page does not discuss them), and any named product (Vault, AWS Secrets Manager, KMS) as verified guidance.

## 2. Setup facts

- Package `mcp` on PyPI. Install: `uv add "mcp[cli]"` or `pip install "mcp[cli]"`. Plain `mcp` if the CLI extra (`mcp dev`, `mcp run`, `mcp install`) is not needed. https://github.com/modelcontextprotocol/python-sdk
- Python version: the GitHub README says "Python 3.11+"; the PyPI page shows `>=3.10`. These differ. Use 3.11 or newer to satisfy both. https://github.com/modelcontextprotocol/python-sdk and https://pypi.org/project/mcp/
- Test dependencies: `uv add --dev pytest inline-snapshot` or `pip install pytest inline-snapshot`. `inline-snapshot` is optional; assert on fields such as `result.content[0].text` instead. https://py.sdk.modelcontextprotocol.io/get-started/testing/
- The `mcp` v2 line uses `from mcp.server import MCPServer`. The older v1 docs use `FastMCP` and a different test helper (`create_connected_server_and_client_session`), from a search-result summary only (not opened). Check which line the learner's 5.3 server uses before copying. https://pypi.org/project/mcp/ and https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Inspector for manual checks: `uv run mcp dev server.py`. https://github.com/modelcontextprotocol/python-sdk
- No model call, API key or paid account is needed for this topic's server and tool tests: the in-memory `Client` talks to the server directly. (If the learner's 2.2/6.x agent is used to demo an attack, that run costs a small amount and needs `ANTHROPIC_API_KEY`; that comes from earlier briefs, not opened here.)
- Standard library only for the fixes: `pathlib`, `subprocess`, `shlex`, `logging`. https://docs.python.org/3/library/subprocess.html

### 2b. Setup facts for the deepening topics (added 2026-11, deepening)

- Scanners: `pip install bandit` (`bandit -r <dir>`), `pip install pre-commit`, `pipx install semgrep` or `uv tool install semgrep`. gitleaks is a Go binary; the README commands are above, but the install methods were not read (see section 8). Sources: https://bandit.readthedocs.io/en/latest/start.html , https://pre-commit.com/ , https://docs.semgrep.dev/getting-started/quickstart , https://github.com/gitleaks/gitleaks
- Accounts and cost: bandit, pre-commit and gitleaks need no account. `semgrep ci` needs a Semgrep account; local `semgrep scan` is described as the command for use without an account. https://docs.semgrep.dev/getting-started/cli
- Standard library only for the new fixes: `sqlite3`, `ipaddress`, `socket`, `unicodedata`, `os`, `os.path`, `resource` (Unix only). https://docs.python.org/3/library/resource.html
- Pydantic: `pydantic` is installed as a dependency of the `mcp` package (the SDK docs use `from pydantic import ...`, for example `AnyHttpUrl` and `Field`); not stated as a separate install step on the pages read. https://py.sdk.modelcontextprotocol.io/v2/run/authorization/
- Middleware and `get_access_token` come from the v2 SDK (`from mcp.server.context import CallNext, HandlerResult, ServerMiddleware`; `from mcp.server.auth.middleware.auth_context import get_access_token`). Middleware is provisional. https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/
- Linux/macOS caveat: `os.O_NOFOLLOW` and `os.O_DIRECTORY` exist only if the C library defines them; `os.supports_dir_fd` must be checked. Windows behaviour was not tested. https://docs.python.org/3/library/os.html

## 3. Reference code

### A. `ToolError` versus an uncaught exception (model-visible vs masked)
Source: https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/ (the tool flattened the code onto single lines; line breaks restored).

```python
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("Bookshop")

CATALOG = {"Dune": "Frank Herbert", "Neuromancer": "William Gibson"}

@mcp.tool()
def get_author(title: str) -> str:
    """Look up the author of a book in the catalog."""
    if title not in CATALOG:
        raise ToolError(f"No book titled {title!r} in the catalog.")
    return CATALOG[title]
```
Changes: Unchanged (apart from restored line breaks). The same page shows that `return CATALOG[title]` with no check (a `KeyError`) gives `result.content == [TextContent(text="Error executing tool get_author")]`.

### B. In-memory test of a server
Source: https://py.sdk.modelcontextprotocol.io/get-started/testing/ (line breaks restored by the fetch tool).

```python
import pytest
from inline_snapshot import snapshot

from mcp import Client
from mcp.types import CallToolResult, TextContent

from server import mcp


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_call_add_tool(client: Client):
    result = await client.call_tool("add", {"a": 1, "b": 2})
    # Drop the server identity stamp in `_meta`; it is not what this test is about.
    result.meta = None
    assert result == snapshot(
        CallToolResult(
            content=[TextContent(type="text", text="3")],
            structured_content={"result": 3},
        )
    )
```
Changes: Unchanged, except that the page's numbered callout markers `# (1)!` and `# (2)!` were dropped. Note for the lesson: the page shows no `is_error` assertion; a security test would assert `result.is_error is True` and check `result.content[0].text` (the `is_error` and `content` fields are shown on the handling-errors page, sample A).

### C. pathlib calls that a path check is built from
Source: https://docs.python.org/3/library/pathlib.html (interactive examples from the page, regrouped).

```python
>>> p = Path('docs/../setup.py')
>>> p.resolve()
PosixPath('/home/antoine/pathlib/setup.py')

>>> p = PurePath('/etc/passwd')
>>> p.is_relative_to('/etc')
True
>>> p.is_relative_to('/usr')
False

>>> PurePath('/etc', '/usr', 'lib64')
PurePosixPath('/usr/lib64')
```
Changes: three separate doc examples joined into one block; the `resolve()` output depends on the working directory in the doc. The docs give no complete "safe path" function; any such function the lesson shows is the team's own (section 7).

### D. Parameterised SQL (added 2026-11, deepening)
Source: https://docs.python.org/3/library/sqlite3.html

```python
# Never do this -- insecure!
symbol = input()
sql = "SELECT * FROM stocks WHERE symbol = '%s'" % symbol
cur.execute(sql)

# Safe: qmark placeholder, values as a tuple
params = (1972,)
cur.execute("SELECT * FROM lang WHERE first_appeared = ?", params)

# Safe: named placeholder, values as a dict
cur.executemany("INSERT INTO lang VALUES(:name, :year)", [{"name": "C", "year": 1972}])
```
Changes: three doc snippets joined; the unsafe block's `print` and the `>>>` prompts removed; the unsafe query is kept as the page's own bad example, and the safe qmark example is shown against `lang` as on the page.

### E. Concurrency-cap middleware (added 2026-11, deepening)
Source: https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/ (provisional API; the fetch tool reformatted the code)

```python
from typing import Any

from mcp import MCPError
from mcp.server import ServerRequestContext
from mcp.server.context import CallNext, HandlerResult, ServerMiddleware

# MCP defines no "busy" error, so this server picks its own code.
SERVER_BUSY = 1

def max_concurrent_tool_calls(limit: int) -> ServerMiddleware[Any]:
    running = 0

    async def middleware(ctx: ServerRequestContext, call_next: CallNext) -> HandlerResult:
        nonlocal running
        if ctx.method != "tools/call":
            return await call_next(ctx)
        if running >= limit:
            raise MCPError(code=SERVER_BUSY, message=f"Server busy: tool call limit reached ({limit} in progress).")
        running += 1
        try:
            return await call_next(ctx)
        finally:
            running -= 1

    return middleware

server.middleware.append(max_concurrent_tool_calls(4))
```
Changes: Unchanged except line breaks restored.

### F. Per-tool scope check with `get_access_token` (added 2026-11, deepening)
Source: https://py.sdk.modelcontextprotocol.io/v2/run/authorization/ (the page shows only `whoami` and `list_notes`; it has no per-tool refusal example, so the `require_scope` code below is the content team's, not official code)

```python
from mcp.server.auth.middleware.auth_context import get_access_token

@mcp.tool()
def whoami() -> str:
    """Report which OAuth client is calling."""
    token = get_access_token()
    if token is None:
        return "anonymous"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"
```
Changes: only the `whoami` tool and its import are kept; the server setup (`StaticTokenVerifier`, `AuthSettings`) is omitted here and is on the source page.

### F2. HTTP server with `StaticTokenVerifier` and `AuthSettings` (added 2026-12, deepening)
Source: https://py.sdk.modelcontextprotocol.io/v2/run/authorization/ (first `server.py` example, re-opened 2026-12-01; the fetch tool reformatted the code)

```python
from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

RESOURCE = "http://127.0.0.1:8000/mcp"

KNOWN_TOKENS = {
    "alice-token": AccessToken(token="alice-token", client_id="alice", scopes=["notes:read"], resource=RESOURCE),
}


class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        return KNOWN_TOKENS.get(token)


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


@mcp.tool()
def list_notes() -> list[str]:
    """List every note in the notebook."""
    return ["Buy milk", "Ship the release"]
```
Changes: Unchanged (line breaks as returned by the fetch tool). 401 path per the page: no token, or a verifier that returns `None`, is rejected before any parsing or tool execution with HTTP 401 and a `WWW-Authenticate` Bearer challenge carrying an `invalid_token` error and a `resource_metadata` URL (a `/.well-known/oauth-protected-resource/...` path). Not stated on the page and so the team's inference (section 7): the in-memory `Client(mcp)` cannot test this path, because authorization applies only to HTTP transports (fact 72).

### G. Constrained tool argument (added 2026-11, deepening)
Source: https://py.sdk.modelcontextprotocol.io/v2/servers/tools/ (a one-line fragment from the page)

```python
limit: Annotated[int, Field(ge=1, le=50, description="Maximum number of results.")] = 10,
```
Changes: Unchanged; it is a parameter line from inside a function signature, and needs `from typing import Annotated` and `from pydantic import Field`.

## 4. Versions (checked 2026-11-25)

- `mcp` (PyPI): latest 2.3.0, released October 2, 2026; 2.0.0 released July 28, 2026; 1.x continued to 1.30.0 (September 7, 2026). https://pypi.org/project/mcp/
- MCP specification: the current pages used here are dated `2026-07-28`; the security page refers to that version. The 2025-06-18 tools page was also opened and has the same four MUST items in "Security Considerations". https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- Python docs pages read are the `/3/` (current) docs. `PurePath.is_relative_to` extra-argument form removed in 3.14. https://docs.python.org/3/library/pathlib.html

### 4b. Versions for the deepening topics (checked 2026-11-27)

- gitleaks pre-commit example shows `rev: v8.24.2` on the README at https://github.com/gitleaks/gitleaks ; this is the page's example, not confirmed as the latest release.
- pre-commit docs example shows `rev: v4.6.0` for `pre-commit-hooks` (example only). https://pre-commit.com/
- Python-version-dependent behaviour: `ipaddress` `is_private`/`is_global` changed in 3.13; `os.path.realpath` `strict` 3.10, `ALLOW_MISSING`/`ALL_BUT_LAST` 3.15; `os.path.isreserved` 3.13; `unicodedata.is_normalized` 3.8. https://docs.python.org/3/library/ipaddress.html , https://docs.python.org/3/library/os.path.html
- Bandit, Semgrep, gitleaks release numbers were not read.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec: Tools (Error Handling, Security Considerations) | https://modelcontextprotocol.io/specification/2026-07-28/server/tools | Two error channels, `isError`, server MUST list | 5.3 | 20 min | Essential |
| MCP Security Best Practices | https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices | Local server compromise, token passthrough, SSRF, handle hijacking, scopes | 10.1 | 30 min (read the sections above) | Essential |
| MCP Python SDK: Handling errors | https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/ | `ToolError`, `MCPError`, masking of uncaught exceptions | 5.3 | 15 min | Essential |
| MCP Python SDK: Testing | https://py.sdk.modelcontextprotocol.io/get-started/testing/ | In-memory `Client`, pytest with anyio, `raise_exceptions` | 1.1 | 15 min | Essential |
| OWASP OS Command Injection Defense, Path Traversal, Error Handling, Secrets Management cheat sheets | https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html (and the three URLs in section 1) | Defences for each fault class | basic Python | 40 min total | Optional |
| Python docs: `subprocess` Security Considerations and `pathlib` | https://docs.python.org/3/library/subprocess.html , https://docs.python.org/3/library/pathlib.html | Shell injection, `resolve`, `is_relative_to` | basic Python | 20 min | Essential |

### 5b. Added resources (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| OWASP SSRF Prevention Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html | Allowlist, redirects, DNS rebinding, unknown destinations | basic HTTP | 20 min | Essential |
| Python `ipaddress` | https://docs.python.org/3/library/ipaddress.html | `is_global`, `is_private`, `ipv4_mapped`, 3.13 changes | basic Python | 10 min | Essential |
| Linux `open(2)` man page (O_NOFOLLOW, O_DIRECTORY, openat) | https://man7.org/linux/man-pages/man2/open.2.html | Symlink and directory-descriptor races | basic Unix files | 15 min (read those flags) | Optional |
| MCP Python SDK: Middleware, Authorization, Tools | https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/ , https://py.sdk.modelcontextprotocol.io/v2/run/authorization/ , https://py.sdk.modelcontextprotocol.io/v2/servers/tools/ | Concurrency cap, `get_access_token`, `Annotated`/`Field` constraints | 5.3, 5.6 | 30 min | Essential |
| Python `sqlite3` placeholders and OWASP Query Parameterization | https://docs.python.org/3/library/sqlite3.html , https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html | Parameterised queries | basic SQL | 15 min | Essential |
| Bandit, gitleaks, pre-commit docs | https://bandit.readthedocs.io/en/latest/start.html , https://github.com/gitleaks/gitleaks , https://pre-commit.com/ | Static and secret scanning in the commit loop | git basics | 25 min | Optional |

## 6. Maturity

Established for the core practices: input validation, allowlists, avoiding shell execution, path containment, keeping secrets out of code and logs, and generic error messages are long-standing application-security practice (OWASP, Python docs). Emerging for the MCP-specific parts: the MCP spec and Python SDK changed in 2026 (spec `2026-07-28`, SDK 2.x with `MCPServer` replacing the `FastMCP` name used in 1.x docs), so class names and import paths may move.

## 7. Team advice, not from the docs

- The lesson's review checklist is the team's own synthesis. Suggested fault classes for a deliberately flawed tool and server: shell string built with `shell=True`; `base / user_path` without resolving; hardcoded or logged API key; exception text (with paths or tokens) returned to the model; no length or allowlist limits; open-ended tools (a "run any command" tool).
- Proving a fix means a regression test that fails on the old code and passes on the new: send `../../etc/passwd`, an absolute path, a symlink inside the base that points outside, `; rm -rf ~` as an argument; then assert `is_error` is true and the file or command was not touched. Use a temporary directory (`tmp_path`) and a harmless marker file, never real system files.
- For the secrets test, set a fake key such as `sk-test-FAKE123` in the environment and assert that it appears in neither the tool result text nor captured logs (`caplog`).
- Resolve then compare: `(base.resolve() / name).resolve().is_relative_to(base.resolve())`. This is our suggestion built from the three documented pathlib facts above; check it works on the learner's OS, since Windows drive and case rules differ. Mention that `resolve()` follows symlinks, so a symlink inside the base is only caught after resolving.
- Prefer an allowlist of commands or, better, no subprocess at all (OWASP's first defence). If a subprocess is unavoidable: list form, `shell=False`, `timeout`, and a fixed executable.
- Schema checks cover types only. Value rules (path inside base, allowlist, length) still need your own code; this is team reasoning, not a statement on the handling-errors page.
- Validation inside the tool is a second line of defence. Per OWASP LLM06 the real permission check belongs in the downstream system, and 10.3, 10.5 and 10.6 cover least privilege, sandboxing and approval. Say so to avoid the learner thinking input checks are enough.
- The SDK masks uncaught exceptions but `ToolError` and `MCPError` messages are passed on, so the lesson should teach: write the model-facing message deliberately, log the detail server-side.
- Everything here is a learning prototype with synthetic data; do not point the vulnerable demo at real files, keys or networks. Keep the SSRF material to a short read-only mention unless the learner's server fetches URLs.

### 7b. Added team advice for the deepening topics (added 2026-11, deepening; none of this is stated by a page)

- Option injection in Python: use list form AND put `--` before untrusted values for programs that honour it; also reject values that start with `-` where `--` is unsupported. OWASP says `--` helps but does not stop extra curl transfers, so also validate the value itself. Test: pass `--help` or `-o /tmp/x` as the argument and assert it is refused or treated as data.
- Containment check: prefer `resolve()` then `is_relative_to` (fact 18) or `commonpath`; do not use `str.startswith` (`/data` vs `/data-evil`, the same prefix trap as `commonprefix` in fact 39). On Windows add case handling; test on the learner's OS.
- TOCTOU: a check followed by a later open is the weak shape; the stronger shape is to open once with `O_NOFOLLOW` (or via a directory fd and `dir_fd`) and read from the descriptor, handling errors EAFP-style. Remember `O_NOFOLLOW` protects only the last path component (man page), so also resolve and compare the parent. A reliable automated test of a race is hard; teach a deterministic proxy (a symlink swapped in before the open) and say it is not a proof against timing races. Unix-only code; mark it so.
- SQL: values go in placeholders; table and column names cannot be placeholders, so map user choice to a fixed allowlist of identifiers. (The OWASP page read says nothing on identifiers; this is general practice.) Test: input `' OR 1=1 --` returns no extra rows on an in-memory `sqlite3` database.
- NoSQL: teach as "reject non-primitive types (dicts, lists) where a string is expected" via the schema; label as unverified from an official source until one is opened.
- SSRF fix shape: parse the URL, allow only `https` and an allowlisted host, resolve with `socket.getaddrinfo`, check every address with `ipaddress` (`is_global` and not `ipv4_mapped` to a private address), connect to that address, and disable redirects. Test with IP literals (`127.0.0.1`, `169.254.169.254`, `::1`, `::ffff:127.0.0.1`, decimal `2130706433`) but never make real outbound calls to internal hosts; inject a fake resolver. Pin the Python version because `is_global` changed in 3.13.
- Pydantic constraints: use `Field(ge=, le=, min_length=, max_length=, pattern=)` in `Annotated` for the syntax checks and keep the semantic checks (path inside base, host on allowlist) in code. Note that `max_length` and `pattern` were not shown on the SDK tools page, so prove by test that the SDK rejects them rather than assuming.
- Output size and limits: cap what a tool returns (truncate with a clear marker), cap bytes read from files and from `subprocess` output, set `timeout`, and on Unix optionally `resource.setrlimit` in the child. Test with a large file in `tmp_path`. This ties to OWASP LLM10.
- Unicode: normalise (NFC or NFKC, chosen deliberately; NFKC can erase distinctions) before validating, then validate the normalised value and use that same value for the operation. Reject mixed-script names where identifiers matter. macOS and Windows filesystems are often case-insensitive by default; this was not verified from a source here, so test, and compare with `samefile` or resolved real paths, not lowercase strings.
- Scanners: bandit flags `shell=True` (B602) and hardcoded secrets (B105); gitleaks catches secrets in history; a pre-commit hook gives the earliest feedback. They find known patterns only and give false positives (Bandit says B105 is noisy). Treat them as a safety net next to the regression tests, not as proof of a fix. Learner should run bandit on the flawed demo and see which faults it misses.
- Rate limiting: the SDK example is a concurrency cap, not a rate limit. A real limiter needs a per-caller key (for example `client_id` from `get_access_token()`) and a time window; middleware is provisional and `get_access_token()` returns `None` on stdio, so write the test for both cases. The lesson can build a small token bucket as the team's own code, labelled so.
- Secrets manager: this brief did not research Secrets Manager, Vault or cloud KMS as products. Source-backed claims are facts 20 and 74-80 (OWASP injection methods, sidecar, lifecycle, dynamic secrets, audit); point forward to 13.7 (Deploying an agent service: configuration, secrets, health checks, rollback) for deployment detail. Ranking mounted files or a secret store above environment variables is the content team's reading of fact 74, not OWASP's wording. Lesson Part 16 (read a key from a mounted file, rotation by re-reading, a no-leak test with `caplog`) is the team's own code and reasoning, labelled as such. Not verified: `Path.read_text`, `monkeypatch.setenv`, `caplog.at_level`/`caplog.text`, file-permission guidance.
- Part 16 swaps `get_api_key` to read `TICKET_API_KEY_FILE`, so the Part 6 tests that set only `TICKET_API_KEY` must be updated (write the fake key to a `tmp_path` file and `monkeypatch.setenv("TICKET_API_KEY_FILE", ...)`), or Part 16 must live in a separate module. This is the team's reasoning about the lesson code.
- Authorization over HTTP: a 401 test needs an HTTP transport and a real request without a token; the in-memory `Client` returns `None` from `get_access_token()` and never consults `token_verifier` (fact 72).

## 8. Could not verify

### 8c. Link re-check 2026-12-02
- Middleware page re-opened: confirmed the provisional note ("its signature and semantics may change in a 2.x minor release"), the SERVER_BUSY prose and code comment, the `async (ctx, call_next)` form, `MCPServer(name, middleware=[...])`, and "A raised `MCPError` goes to the client application, not to the model" / "The connection stays up; the next message goes through." Not re-seen in this fetch: `mcp.middleware` attribute, outermost-first order (fact 69).
- SDK tools page re-opened: confirmed `limit=999` gives a tool error with "Input should be less than or equal to 50", returned to the model as the tool result. The page does not use `is_error`, so that flag is not confirmed by this page (fact 51); `is_error=True` for schema failure rests on the handling-errors page (fact 26 and 23 context).
- OWASP Secrets Management re-opened: see fact 80b for what matched and what did not.

- The v2 SDK testing page at `/v2/testing/` and `/testing/index.md` returned 404; the content used comes from `/get-started/testing/`, which does not state its SDK version number (it appears to be v2, but the page does not confirm it).
- The `mcp` GitHub README does not say how tool errors are reported; that came from the handling-errors page. The README's releases section was empty, so the version comes from PyPI only.
- Python 3.10 vs 3.11 minimum: GitHub and PyPI pages disagree.
- No official source opened that gives a complete "safe path join" function, or an `is_error` assertion example in a test.
- The `shlex.quote` code example the fetch tool produced was the tool's own illustration, not from the page, so it is not used here.
- The v1 `FastMCP` testing helper name comes from a search result summary and was not opened.
- Not opened: MCP Authorization spec, OWASP MCP Top 10 or other community MCP-security lists.

### 8b. Could not verify in the deepening pass (2026-11-27)

- NoSQL injection and its mitigations: the OWASP community URL returned 404 and the WSTG URL redirected to a landing page; only a search-result summary of a non-official tutorial exists. No official fact recorded.
- Python `os` page was truncated (read 0 to 100000 of 273514 characters), so the Python-doc descriptions of `O_NOFOLLOW`, `O_DIRECTORY`, `O_CLOEXEC` were not read; meanings come from the Linux man page, which is Linux-specific (macOS and BSD behaviour not opened).
- Case-insensitive filesystem defaults on macOS and Windows: no source opened; only `os.path.normcase` and `realpath` Windows notes.
- OWASP Query Parameterization page (as read) says nothing about identifiers (table or column names).
- Semgrep `--config` and registry rule packs (`p/python`, `--config auto`): not on either page opened. gitleaks install methods, Bandit/Semgrep/gitleaks current versions, and Bandit `# nosec` and pyproject config: not read.
- The Pydantic page did not show `ge`, `le`, `min_length`, `pattern` examples; the standard-library-types page it points to was not opened. The SDK tools page does not show `max_length`/`pattern` in tool parameters.
- No official source opened for a time-window rate limiter or per-tool access-control example in the MCP SDK; only the concurrency-cap middleware (provisional) and the `get_access_token` hook. How a refused tool call surfaces to the caller was not stated on the authorization page.
- Python `subprocess` docs were not re-read for argument-injection text; the option-injection facts come from OWASP only.
- Named products (AWS Secrets Manager, HashiCorp Vault, cloud KMS) were not researched; no product documentation was opened. File-permission guidance for mounted secrets: the OWASP page does not discuss it. The OWASP page's lifecycle, expiry, revocation, dynamic-secret, sidecar and audit text was read on 2026-12-01 and is now facts 74-80 (the earlier "no web access" note is superseded).
- One OWASP audit wording ("Who requested a secret and for what system and role"; "When the secret was used and by whom/what") came from the review and was not in the 2026-12-01 fetch summary, which listed the approval, expired-reuse and timestamp events; check the page for the exact list before quoting.
