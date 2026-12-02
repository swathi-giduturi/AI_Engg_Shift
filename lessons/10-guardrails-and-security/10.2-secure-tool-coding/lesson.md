# 10.2 Secure coding for tools: validating input, unsafe commands and file paths, secrets, safe error messages

**Outcome:** you can review a tool and an MCP server for security faults, fix them, and add a test that proves each fix.

**Maturity:** the core practices are **Established**: input validation, allowlists, avoiding shell execution, keeping file paths inside one folder, keeping secrets out of code and logs, and generic error messages. They are long-standing application-security practice. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html), [SUBP](https://docs.python.org/3/library/subprocess.html)) The MCP-specific parts are **Emerging**: the MCP specification and the Python SDK both changed in 2026 (spec dated `2026-07-28`, SDK 2.x with `MCPServer` replacing the older `FastMCP` name), so class names and import paths may move. Check every name against the `mcp` version you install. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [PYPI](https://pypi.org/project/mcp/))

**Maturity of the deepening material (added 2026-11, deepening):** parameterised SQL, `--` option separators, file-descriptor opens, SSRF allowlists, Unicode normalisation and secret scanning are **Established** application-security practice (OWASP, Python docs, Linux man page). The SDK's middleware hook is marked **provisional** by its own docs, so treat the rate-limit code in Part 15 as **Emerging**. Scanner rule names and versions can change: check them against the version you install. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/), [BANDIT](https://bandit.readthedocs.io/en/latest/start.html))

**Cost note:** nothing in this lesson calls a model. The tests talk to the server in memory, so you need no API key and no paid account. ([PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**Safety note:** the first server in section 5 is vulnerable on purpose. Everything here is a learning prototype with made-up data. Never point the vulnerable code at real files, real keys or a real network. (Content team's rule.)

**Two terms used in this lesson:** "the content team" means the authors of this course. "The brief" means this topic's `resources.md` file, the list of sources and key facts the lesson is built from. A note marked "content team" is the authors' own reasoning, not a statement from an official page.

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." A guardrail around a tool is only as strong as the tool's own code. This lesson hardens that code. Topics 10.3, 10.5, 10.6 and 10.7 add the other guardrails named in this line.
- **P4** — "Background in application security, secure coding, or sandboxing for autonomous systems." This lesson is the secure coding part.

**In real systems**

In topic 10.1 you wrote a threat model and made one attack work. This lesson moves from "what could go wrong" to "fix it in the code and prove the fix".

A tool is the place where text becomes action. The model writes the arguments. Your code then opens a file, starts a program or calls an API with them. If the model was steered by a prompt injection (topic 10.1), the arguments are the attacker's text. So tool code must treat every argument as untrusted. (Content team's reasoning, built on 10.1.)

The MCP specification makes this a duty. A server MUST validate all tool inputs, implement proper access controls, rate limit tool invocations, and sanitize tool outputs. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) To **sanitize** an output means to remove anything from it that should not leave the server.

A local MCP server makes the stakes concrete. It runs with the same privileges as the client that started it. The MCP security guide lists the risks: arbitrary code execution, no visibility, command obfuscation, data exfiltration and data loss. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)) **Exfiltration** means data leaving the system without permission.

---

## 2. Prerequisites

You need two earlier topics.

- **10.1 Threat model for agents.** You must know what prompt injection is, what "too much authority" means, and how data can leave a system. This lesson fixes those problems at the level of one tool.
- **5.3 Build an MCP server that offers tools.** You must be able to write a tool with `@mcp.tool()` on an `MCPServer` object, use type hints as the input schema, and raise `ToolError`. This lesson reviews and fixes a server of that kind.

Two skills from further back are used and briefly restated where they appear: reading a setting from an environment variable (topic 1.6) and writing a pytest test (topics 1.1 and 5.7). You met both on the way to 10.1.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

We take one idea at a time. There are five fault classes, then one idea about tests.

### 3.1 The one rule: arguments are untrusted

Every argument a tool receives is **untrusted input**: data you did not write and cannot assume is safe. The schema check from 5.3 does not change this. It proves the argument has the right type. It does not prove the value is harmless. The string `"../../etc/passwd"` is a perfectly valid `str`.

The SDK docs cover the first half of this. Bad arguments, for example a non-string `title`, are rejected against the input schema before your function runs. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) The page says nothing about the second half. That half is the content team's reasoning: value rules still need your own code. Is the path inside the base folder? Is the value on the allowlist? Is it short enough? The documented duty behind this is the spec's "Servers MUST validate all tool inputs". ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### 3.2 Fault class 1: weak input validation

**Validating** input means checking it against rules before using it. There are two ways to write the rules.

- A **blocklist** names what is forbidden ("no `../`"). Attackers find a spelling you forgot.
- An **allowlist** names what is permitted ("only lowercase letters, digits, `_`, `-` and `.`"). Everything else is refused.

Use the allowlist. OWASP's path traversal guidance says "only accepting known good – do not sanitize the data". In other words: do not try to clean a bad value. Refuse it. ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal)) OWASP's command injection guide gives an allowlist example as a pattern: `^[a-z0-9]{3,10}$`, which permits only 3 to 10 lowercase letters or digits. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

The schema itself can also be strict. For a tool with no parameters, the spec recommends the input schema `{ "type": "object", "additionalProperties": false }`, which refuses any extra argument. An `inputSchema` must be a valid JSON Schema object, never `null`. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### 3.3 Fault class 2: unsafe commands

A **shell** is the program that reads a command line, such as `zsh` or `bash`. It gives some characters a special meaning. These are **shell metacharacters**. For example `;` ends one command and starts another.

**Command injection** (also called shell injection) happens when untrusted text becomes part of a command line that a shell reads. The attacker adds a metacharacter and then their own command.

Python's `subprocess` module starts other programs. It has two modes.

- **List form, no shell (the default).** You pass a list such as `["gzip", "notes.txt"]`. No shell is involved. The docs say "all characters, including shell metacharacters, can safely be passed to child processes". A `;` is just a character inside one argument. The docs call the list form "generally preferred". ([SUBP](https://docs.python.org/3/library/subprocess.html))
- **String form with `shell=True`.** A shell reads the whole string. The docs say "it is the application's responsibility to ensure that all whitespace and metacharacters are quoted appropriately to avoid shell injection vulnerabilities". ([SUBP](https://docs.python.org/3/library/subprocess.html))

The OWASP cheat sheet names three defence options. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

1. **Option 1, "Avoid calling OS commands directly".** Use a library or API instead. The page calls this the primary defence.
2. **Option 2, "Escape values added to OS commands specific to each OS".** An escaping helper treats input as one argument, but the page notes an attacker can still pass a single malicious argument. This lesson prefers not to rely on it, which is why `shlex.quote` appears later only as a fallback.
3. **Option 3, "Parameterization in conjunction with Input Validation".** Use it when a command with user input cannot be avoided. It has two layers.
   - **Layer 1, parameterization.** Use "structured mechanisms that automatically enforce the separation between data and command". In Python that is the list form.
   - **Layer 2, input validation.** The command and its arguments should both be validated. The page's allowlist example is `^[a-z0-9]{3,10}$`. For commands that support it, use `--` to end option parsing.

### 3.4 Fault class 3: unsafe file paths

**Path traversal** is tricking a program into opening a file outside the folder it was meant to stay in. The classic payload is `../`, which means "go up one folder". OWASP lists more: encoded forms such as `%2e%2e%2f` and `..%2f`, the Windows form `..\`, absolute paths such as `/etc/passwd`, and null-byte injection such as `secret.doc%00.pdf`. ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal))

Three facts about Python's `pathlib` explain both the fault and the fix. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))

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

Learning prototype. Three separate examples from the Python docs, joined into one block. The `resolve()` output depends on the folder the docs author was in. Source: [PATHLIB](https://docs.python.org/3/library/pathlib.html)

Not run by the content team — you will run and verify it in the lab.

- **`resolve()`** makes a path absolute, follows symlinks and removes `..` parts. A **symlink** (symbolic link) is a file that points at another file or folder. The docs say `resolve()` "is the only method" that eliminates `..`. With the default `strict=False`, a part of the path that does not exist is appended unchecked.
- **`is_relative_to(other)`** answers "is this path inside `other`?". But it is "string-based; it neither accesses the filesystem nor treats '..' segments specially". So it is only trustworthy on paths you have already resolved.
- **Joining with an absolute path drops what came before.** "If a segment is an absolute path, all previous segments are ignored." So `base / user_input` gives `/etc/passwd` when `user_input` is `/etc/passwd`. The docs do not call this a security issue. It follows from the documented behaviour that `base / user_input` can leave `base`.

The fix follows from the three facts: **resolve first, then check containment**. This rule is the content team's own, built from the documented facts. The Python docs give no complete "safe path" function.

OWASP adds a design rule: "Ensure the user cannot supply all parts of the path – surround it with your path code". ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal)) Your code chooses the folder. The caller supplies only a file name.

### 3.5 Fault class 4: exposed secrets

A **secret** is a value that grants access, such as an API key, a password or a token. OWASP names three rules that matter here. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))

- Secrets hardcoded in source code in plain text are a named problem.
- Secrets must "Never be logged". Use masking (hiding part or all of the value) or encryption.
- Rotate secrets regularly. **Rotating** means replacing a secret with a new one. Restarting a program does not revoke a stolen credential.

A tool has one more place a secret can leak: its **result**. The result goes to the model, and from there it may go anywhere. So a secret must appear in none of: source code, logs, tool results, error messages. (The last two are the content team's application of the OWASP rules to tools.)

Where should the secret live? In topic 1.6 you loaded keys from environment variables. That is better than source code. OWASP is cautious about it, though: environment variables "are generally accessible to all processes and may be included in logs or system dumps", so the guide says using them is "not recommended unless the other methods are not possible". The guide lists three ways to inject a secret: mounted volumes (files mounted in by an orchestrator), fetching from a secret store (a secret manager: a service that stores secrets and hands them out to authorised programs), and environment variables. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) The page does not use the word "prefer" for mounted files or secret managers. Ranking them above environment variables is the content team's reading of the "not recommended unless" sentence. This lesson uses an environment variable in Part 4 because it is a prototype. Section 6 says what production does.

### 3.6 Fault class 5: unsafe error messages

An error message has two readers with opposite needs.

- **The model** needs to know what to do next. The spec says tool execution errors "contain actionable feedback that language models can use to self-correct", with the example `Invalid departure date: must be in the future. Current date is 08/08/2025.` ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **An attacker** wants internal details: file paths, URLs, keys, stack traces. OWASP says unhandled errors "can assist an attacker" with **reconnaissance**, which means learning about a system before attacking it. Its rule: "the error details are logged server side for investigation, and not returned to the user." ([OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html))

Both needs are met by one habit: **write the model-facing message on purpose, and log the detail on the server.** (Content team's wording.)

The Python SDK gives you four behaviours. You met three of them in 5.3. Read them again with security in mind. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))

| What your code does | What the caller gets | Security meaning |
|---|---|---|
| `raise ToolError("...")` | A result with `is_error=True`. Your message, prefixed with the tool name, goes into `content`. The model sees it. | Passed on as written. Every word of it is your choice. |
| Any other exception escapes | A result with `is_error=True` and only `Error executing tool <name>`. The exception message is not sent. The traceback is logged on the server at `ERROR`. | Safe by default. The SDK masks the detail. |
| `raise MCPError(code, message, data)` | The whole `tools/call` fails with a JSON-RPC error. | Forwarded verbatim, not sanitized. Never put internal details in it. |
| `return "Error: ..."` | A result with `is_error=False`. It looks like success. | Wrong twice: it hides the failure, and it usually carries raw exception text. |

So the SDK protects you when you forget to catch an exception. It does not protect you when you copy the exception text into a `ToolError` yourself.

### 3.7 Too much power in one tool

In 10.1 you met "too much authority". OWASP calls it **Excessive Agency** and names three root causes: excessive functionality, excessive permissions and excessive autonomy. Among its preventions: avoid open-ended extensions, for example prefer a dedicated file-writing tool over a general shell-command tool, and "Implement authorization in downstream systems rather than relying on an LLM". ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

For a code review this gives a simple test. A tool named `run_command(cmd)` cannot be made safe by validation, because its job is "anything". Replace it with narrow tools that each do one thing.

### 3.8 A fix is not finished until a test proves it

A **regression test** is a test that fails on the old, faulty code and passes on the fixed code. It keeps the fault from coming back later. For a security fix, the test sends the attack and then checks two things: the tool reported an error, and the harmful thing did not happen. (Content team's advice.)

The SDK lets a test connect to the server object in memory, with no subprocess and no port: `async with Client(mcp, raise_exceptions=True) as c:`. ([PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

### 3.9 Argument injection and the `--` separator (added 2026-11, deepening)

The list form of `subprocess` removes **shell** injection. It does not remove a second problem: **argument injection** (also called option injection). Most programs treat an argument that starts with `-` as an **option**, a switch such as `--help`. If a caller controls an argument, the caller may smuggle in an option.

OWASP says: "Every OS Command Injection is also an Argument Injection." Escaping alone does not stop it. Its example: with `curl`, an attacker who can add an option can pass `--help`, and the output of `curl --help` is shown. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)) Its PHP section shows a worse case with `wget`. Two PHP helpers behave differently there. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

- With `escapeshellcmd()`, the page says the function "will still allow this extra parameter". The attacker can add a second `--directory-prefix` that overrides the original one, and that reaches remote command execution.
- With `escapeshellarg()`, which the page calls "the safe approach", the injected text stays inside one quoted argument and the attack fails.

Do not read the second point as "escaping solves everything". Under Defence option 2 the same page notes that an attacker can still pass a single malicious argument. So `escapeshellarg()` stopped this particular `wget` attack, not the whole class. (The quoted phrases were re-checked against the OWASP page on 2026-12-01. [OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

The Python half of the lesson is the content team's reading. The list form (fact: no shell is called, [SUBP](https://docs.python.org/3/library/subprocess.html)) stops `;` from starting a second command. But a value that starts with `-` is still handed to the child program, and the child parses it as an option.

The defence OWASP gives (Defence option 3, Layer 2): "For commands that support it, use `--` to end option parsing." After `--`, the program treats everything as plain arguments. Two limits:

- It only works "for commands that support it". Check the program's own manual.
- It does not validate the value. For curl, OWASP says `--` "does not prevent additional transfers". It advises one validated URL per argument, `--globoff` to turn off URL globbing, and SSRF protections (**server-side request forgery, SSRF**: tricking a server into sending a request to a place the attacker could not reach directly, such as an internal address; section 3.13 and section 6 return to it), because separating arguments does not check the destination. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

Content team's rule, built from those facts: use the list form, put `--` before untrusted values where the program honours it, **and** refuse values that start with `-` where it does not, **and** validate the value itself. The page has no `git` example (checked), so we show none.

Look back at Part 3 of section 5. The gzip tool passes `str(target)`, an absolute resolved path that starts with `/`. It cannot start with `-`. That is one more reason `safe_path` is worth keeping. (Content team's reasoning.)

### 3.10 File races: TOCTOU, symlinks, `O_NOFOLLOW` and directory descriptors (added 2026-11, deepening)

`safe_path` checks a path and returns it. Later, other code opens it. Between the check and the open, the file system can change. This is a **race condition**. When the gap is between *checking* and *using*, it is called **TOCTOU**: time-of-check to time-of-use. (The Python page does not use either phrase; the term is standard security vocabulary used here by the content team.)

The Python `os` docs describe the hole in their own words. Using `access()` to check if a user is authorised to open a file, before calling `open()`, "creates a security hole, because the user might exploit the short time interval between checking and opening the file to manipulate it." The docs prefer **EAFP** ("easier to ask forgiveness than permission"): call `open()` inside `try` and handle `PermissionError`. ([PYOS](https://docs.python.org/3/library/os.html))

The weak shape is *check, then open*. The stronger shape is *open once, then work with what you opened*. The tools for that:

- **A file descriptor** is a small integer the operating system gives you for an open file. `os.open(path, flags, mode=0o777, *, dir_fd=None)` returns one (non-inheritable). ([PYOS](https://docs.python.org/3/library/os.html))
- **`dir_fd`** (added in Python 3.3) lets `path` be relative to an open directory descriptor. Check support with `os.supports_dir_fd`; if it is missing, using it raises `NotImplementedError`. ([PYOS](https://docs.python.org/3/library/os.html))
- The docs list `O_NOFOLLOW`, `O_DIRECTORY` and `O_CLOEXEC` as flags combined with `|`. `O_NOFOLLOW` and `O_DIRECTORY` "are extensions and not present if they are not defined by the C library". ([PYOS](https://docs.python.org/3/library/os.html))
- The Python page text I could read does not say what the flags do. The Linux `open(2)` man page does. `O_NOFOLLOW`: "If the trailing component (i.e., basename) of path is a symbolic link, then the open fails, with the error ELOOP." But: "Symbolic links in earlier components of the pathname will still be followed." `O_DIRECTORY`: "If path is not a directory, cause open() to fail" (error `ENOTDIR`). ([MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html))
- The same man page explains why a directory descriptor helps. A relative path given to `openat()` is "interpreted relative to the directory referred to by the file descriptor dirfd". `openat()` "allows an application to avoid race conditions that could occur when using open()", because "some component of the directory prefix given to open() could be changed in parallel with the call". "Such races can be avoided by opening a file descriptor for the target directory" and passing it as `dirfd`. ([MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html)) Python's `dir_fd` is the matching parameter. The man page is Linux-specific. macOS and BSD behaviour was not checked.

Content team's design, from those facts. Open the base folder once with `O_DIRECTORY`. Open the file relative to it with `O_NOFOLLOW` and `dir_fd`. Read from the descriptor. Because `O_NOFOLLOW` guards only the last name, also keep the allowlist so that the name has no `/`. Handle errors EAFP-style. This code is Unix-only.

Honest limit: a timing race is hard to test. Part 8 tests a deterministic stand-in (a symlink already in place). That is not a proof against every timing attack.

Related `os.path` facts used by containment checks. ([PYOSPATH](https://docs.python.org/3/library/os.path.html))

- `os.path.realpath(path, *, strict=False)` evaluates up to the first part that does not exist, is a symlink loop, or raises `OSError`; those parts are "appended unchanged". `strict=True` re-raises the first error (`FileNotFoundError` if missing). `strict` was added in 3.10. `ALL_BUT_LAST` and `ALLOW_MISSING` came in 3.15, so they are not in older Pythons.
- `os.path.commonpath(paths)` raises `ValueError` if the paths mix absolute and relative, sit on different drives, or the list is empty. "Unlike `commonprefix()`, this returns a valid path." The docs' example: `commonprefix(['/usr/lib', '/usr/local/lib'])` is `'/usr/l'`, but `commonpath(...)` is `'/usr'`.
- So a string-prefix test such as `str.startswith` is the wrong tool for containment. Content team's conclusion: `/data-evil` starts with the text `/data` but is not inside `/data`. Use `resolve()` then `is_relative_to`, or `commonpath`.

### 3.11 SQL injection and parameterised queries (added 2026-11, deepening)

**SQL injection** is command injection for databases. Untrusted text becomes part of the SQL statement, so the text can change what the statement means.

The Python `sqlite3` docs: "Always use placeholders instead of string formatting to bind Python values to SQL statements, to avoid SQL injection attacks." Their unsafe example builds the statement with `"SELECT * FROM stocks WHERE symbol = '%s'" % symbol` and the input `' OR TRUE; --`. ([SQLITE](https://docs.python.org/3/library/sqlite3.html))

How placeholders work ([SQLITE](https://docs.python.org/3/library/sqlite3.html)):

- **qmark style:** `?` in the statement; the values go in a sequence whose length must match, or you get `ProgrammingError`.
- **named style:** `:name` in the statement; the values go in a `dict` with keys for all names. Extra items are ignored.
- "PEP 249 numeric placeholders are not supported. If used, they will be interpreted as named placeholders."

OWASP explains why this works: "SQL Injection is best prevented through the use of parameterized queries." Bind variables "tell the database that the inputs to this dynamic SQL are 'data' and not possibly code." It also warns that dynamic SQL built inside stored procedures can still be injectable. ([OWASP-SQL](https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html))

Gap in the sources: the OWASP page, as read, says nothing about table or column names. A placeholder binds a *value*, not a name. Content team's general practice: let the caller pick from a fixed menu, and map the choice to an identifier you wrote yourself. Part 9 shows this.

### 3.12 NoSQL injection: what could not be verified (added 2026-11, deepening)

NoSQL injection is the same idea against document databases: input that is meant to be data is read as a query operator. **I could not confirm any NoSQL injection fact from an official or maintainer source.** The OWASP community page and the OWASP testing-guide URL returned 404 or a redirect that could not be followed. A search summary of a non-official tutorial mentioned operator injection such as `{"$ne": null}`, but that page was not opened, so it is not used as a fact. (This gap is recorded in the brief's "could not verify" list.)

What the content team can say, labelled unverified: where a tool expects a string, make the schema say `str` so that the SDK rejects a dict or list before your code runs ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)). Then confirm it with a test of your own. Check an official source for your database before relying on this.

### 3.13 SSRF defence, built and tested (added 2026-11, deepening)

**Server-side request forgery (SSRF)** means a caller tricks your server into sending a request to a place the caller could not reach directly, such as an internal address. Section 6 returns to SSRF for MCP servers. Here is how the defence is built. OWASP's SSRF Prevention cheat sheet gives these common steps. ([OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html))

- Use an allowlist.
- "Do not accept complete URLs from the user." Take a host, and build the request on the server with a fixed scheme, port and path.
- "Don't forget to disable the support for redirection in the web client used."
- Allow only HTTP or HTTPS.
- Reject a URL whose host is not read identically by every parser involved.

For **known destinations**: match the host exactly and case-sensitively against the allowlist. "Domain allowlisting alone does not prevent DNS rebinding." **DNS rebinding** means the name points to a safe address when you check and to an internal address when you connect. The fix: validate the resolved IPs against permitted networks, connect only to the validated addresses, and keep the original hostname for the Host header, SNI and certificate verification. Apply the same policy to retries and fallback connections.

For **unknown destinations** such as webhooks: allowlists are impractical, so use a block-list, which OWASP calls "not an impenetrable wall". Confirm the IP is public. For a domain, resolve it and check every A and AAAA address. "Bind the connection to a validated address. Checking DNS answers separately doesn't prevent rebinding." The page's only Python code is a monitoring script using `dnspython` and `ipaddress` `is_global`. It is not connection-time enforcement. ([OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html))

Python's `ipaddress` module gives the checks. ([IPADDR](https://docs.python.org/3/library/ipaddress.html))

- `is_global` (added 3.4): true if globally reachable per the IANA special registries.
- `is_private` is its opposite, except for the shared range `100.64.0.0/10`, where both are `False`.
- Others: `is_loopback`, `is_link_local`, `is_multicast`, `is_reserved` (IPv4: only `240.0.0.0/4`).
- For IPv4-mapped IPv6 (`::FFFF:0:0/96`), `is_private` and `is_global` follow the embedded IPv4 address. `IPv6Address.ipv4_mapped` exposes it.
- For `IPv4Network`, flags such as `is_private` are true only if true for both the network address and the broadcast address.
- **Version trap:** `is_private` and `is_global` were changed in Python 3.13 to fix false positives and negatives. For example `192.0.0.0/24` is private except `192.0.0.9/32` and `192.0.0.10/32`, and `64:ff9b:1::/48` and `2002::/16` are private. Results differ across Python versions, so pin the version in the test.

One tension to be straight about. The MCP guide says to avoid implementing IP validation manually, because attackers use encoding tricks (octal, hex, IPv4-mapped IPv6). ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)) The content team's shape below parses with `ipaddress` and never compares strings, and its first gate is a host allowlist. Treat it as a learning prototype, and prefer a fixed allowlist of hosts over any IP block-list.

### 3.14 Schema-level validation with Pydantic and `Annotated` (added 2026-11, deepening)

Layer 1 can do more than check types. The SDK builds a JSON Schema from your type hints and sends it in `tools/list`. Parameters without defaults are `required`. "Type hints aren't documentation here. They are the contract." ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/v2/servers/tools/))

You add rules with `Annotated` and Pydantic's `Field`. The SDK page's example: `limit: Annotated[int, Field(ge=1, le=50, description="Maximum number of results.")] = 10`. The bounds appear in the schema as `minimum` and `maximum`. `Literal["fiction", "non-fiction", "poetry"]` creates an enum. The constraints are enforced before your function runs: `limit=999` returns "Input should be less than or equal to 50" as the tool result, so the model can retry. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/v2/servers/tools/))

What Pydantic's own docs show ([PYDANTIC](https://pydantic.dev/docs/validation/latest/concepts/fields/)):

- `positive: int = Field(gt=0)` and `short_str: str = Field(max_length=3)`.
- `int_list: list[Annotated[int, Field(gt=0)]]` accepts `[1, 3]` and rejects `[-1, 2]`.
- `Decimal` with `Field(max_digits=5, decimal_places=2)`.
- When a union includes `None`, the constraints apply to the non-`None` members.

What I could not confirm: the Pydantic page does not show `ge`, `le`, `multiple_of`, `min_length` or `pattern` in examples (it points to a standard-library-types page that was not opened), and the SDK tools page does not show `max_length` or `pattern` in tool parameters. So **prove by test** that the SDK rejects them. Do not assume. `pydantic` comes with `mcp` (the SDK docs import from it); the pages read give no separate install step. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/))

Where does the schema stop? OWASP: "Validate both syntax (the expected type and format) and semantics (whether the value makes sense for the operation)." "Define what the application accepts and reject values outside those rules." "Do not try to recognize every malicious string." ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)) A schema covers **syntax**. Your code covers **semantics**: the path is inside the base, the host is on the allowlist. (This split is the content team's reading of that advice.)

### 3.15 Output size and resource limits (added 2026-11, deepening)

A valid, harmless argument can still hurt. A tool that reads a huge file or runs a long job can fill the model's context, exhaust memory or hang. OWASP LLM10, Unbounded Consumption, lists these preventions: input validation ("strict input validation to ensure that inputs do not exceed reasonable size limits"), limit exposure of logits and logprobs, rate limiting and quotas, resource allocation management, timeouts and throttling, and sandbox techniques. ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/))

Tools you already have, and one new one:

- `subprocess.run(..., timeout=...)` kills the child when time runs out. ([SUBP](https://docs.python.org/3/library/subprocess.html))
- On Unix only, `resource.setrlimit(resource, (soft, hard))` sets limits. `RLIMIT_CPU` is CPU seconds (`SIGXCPU` is sent when exceeded). `RLIMIT_AS` is the maximum address space in bytes. `RLIMIT_FSIZE` is the maximum size of a file the process may create. `RLIMIT_NPROC` is the maximum number of processes the current process may create. It raises `ValueError` if the soft limit exceeds the hard limit, or if a process tries to raise its hard limit. The doc example: `resource.setrlimit(resource.RLIMIT_CPU, (10, hard))`. The module is Unix only, "not WASI". The page has no caution about using it with `subprocess` or `preexec_fn`, so this lesson shows no such code. ([RESOURCE](https://docs.python.org/3/library/resource.html))
- No page I opened shows how to cap the size of a subprocess's captured output, or of a file read. That design is the content team's: read at most N bytes, truncate with a clear marker, and say so in the result.

### 3.16 Unicode normalisation, look-alike characters and case (added 2026-11, deepening)

One character can be written more than one way. U+00C7 can also be written as U+0043 plus U+0327 (a combining cedilla). U+2160 (ROMAN NUMERAL ONE) is a compatibility equivalent of U+0049, the letter "I". "Even if two unicode strings are normalized and look the same to a human reader, if one has combining characters and the other doesn't, they may not compare equal." ([UNICODEDATA](https://docs.python.org/3/library/unicodedata.html))

`unicodedata.normalize(form, unistr)` converts to one form. NFD is canonical decomposition. NFC is canonical decomposition then recomposition. NFKD is compatibility decomposition. NFKC is compatibility decomposition then canonical composition. `unicodedata.is_normalized(form, unistr, /)` was added in 3.8. ([UNICODEDATA](https://docs.python.org/3/library/unicodedata.html))

OWASP's rules ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)):

- "Define and apply the same policy before validation, storage, and comparison."
- "Normalization is not sanitization and does not replace output encoding."
- Compatibility normalisation "can erase meaningful distinctions" (citing UAX #15). So choose NFC or NFKC on purpose.
- "Validate the representation that will actually be used, and avoid decoding it again downstream."

**Look-alikes.** Unicode UTS #39 says X and Y are confusable if `skeleton(X) = skeleton(Y)`. Mixed-script confusables, such as Latin and Cyrillic look-alikes, have no script in common. A skeleton is "intended only for internal use for testing confusability" and should not be used to normalise identifiers. Restricted characters "should be disallowed unless there is good reason to allow them". ([UTS39](https://www.unicode.org/reports/tr39/)) (The last 4,773 characters of that page were not read.) Our ASCII allowlist already refuses every look-alike, because none of them is in `ALLOWED`. That is the practical gain of an allowlist.

**Case and file systems.** On Windows `os.path.normcase` lowercases and converts `/` to `\`. On other systems it returns the path unchanged. `realpath` on Windows returns the case the OS reports and resolves 8.3 names (for example `C:\PROGRA~1`). `os.path.isreserved()` (Windows only, added 3.13) flags DOS device names such as `NUL`, `CON`, `COM1` and names ending in a space or dot. `samefile()` compares device and inode numbers, not strings. The page does not say whether `commonpath()` compares case-sensitively on Windows. ([PYOSPATH](https://docs.python.org/3/library/os.path.html)) Whether macOS and Windows file systems are case-insensitive by default was **not verified from a source**. So test on your system, and compare with `samefile` or resolved real paths, not lowercase strings. (Content team's advice.)

### 3.17 Secret scanning and static analysis (added 2026-11, deepening)

Tests prove the faults you thought of. **Scanners** look for known bad patterns automatically. **SAST** means static application security testing: reading code without running it.

- **gitleaks** scans for secrets. `gitleaks git -v path_to_repo` scans git history (optionally `--log-opts="--all commitA..commitB"`, `--report-path gitleaks-report.json`). `gitleaks dir -v path_to_directory_or_file` scans files. The config file is `.gitleaks.toml`, read from the target path if no `--config` flag or environment variable is set. ([GITLEAKS](https://github.com/gitleaks/gitleaks))
- **pre-commit** runs checks before each commit. `pip install pre-commit`; the config is `.pre-commit-config.yaml` at the project root with `repos` entries (`repo`, `rev`, `hooks` with `id`); `pre-commit install` sets up the git hook. Hooks normally run only on changed files, so run `pre-commit run --all-files` when you add a hook. ([PRECOMMIT](https://pre-commit.com/)) The gitleaks hook: `repo: https://github.com/gitleaks/gitleaks`, `hooks: - id: gitleaks`. Run `pre-commit autoupdate` to refresh `rev`. Skip once with `SKIP=gitleaks git commit -m "..."`. ([GITLEAKS](https://github.com/gitleaks/gitleaks))
- **Bandit** is "a tool for finding common security issues in Python code". It builds an AST (a tree of the code's structure) for each file, runs plugins on the nodes and writes a report. `pip install bandit` (`bandit[toml]` for TOML support). Run `bandit -r path/to/your/code`. Filter with `--severity-level=high` or `-lll`. Baseline with `-b BASELINE` (JSON only, made with `bandit -f json -o PATH`). ([BANDIT](https://bandit.readthedocs.io/en/latest/start.html))
- **Bandit B602** (`subprocess_popen_with_shell_equals_true`): severity depends on how the command is built. Low for a static string with no special characters, Medium for a static string with shell characters or wildcards, High for a string built by formatting. Its example is `'/bin/ls %s' % ('something',)` with `shell=True`. ([B602](https://bandit.readthedocs.io/en/latest/plugins/b602_subprocess_popen_with_shell_equals_true.html)) Whether an f-string counts as "formatting" is not stated on the page. Run it and see.
- **Bandit B105** (`hardcoded_password_string`): flags string literals assigned to or compared with names such as password, pass, passwd, pwd, secret, token. Severity Low, Confidence Low. The docs say it "can be noisy and may generate false positives". It reports CWE-259. ([B105](https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html)) Notice that `API_KEY` is not on that list of names. Scanners find known patterns only.
- **Semgrep**: install with `pipx install semgrep` or `uv tool install semgrep`. `semgrep scan` is "the recommended command for scanning local codebases or scanning a project when you don't have a Semgrep account", and it exits 0 unless `--error` is passed. `semgrep ci` needs a Semgrep account (`semgrep login`) and fails if you are not signed in. ([SEMGREP](https://docs.semgrep.dev/getting-started/quickstart), [SEMGREP-CLI](https://docs.semgrep.dev/getting-started/cli)) The `--config` option and registry packs such as `p/python` did not appear on either page I opened, so no rule set is named here. **Semgrep is described but not practised in this topic.** Part 14 and the lab run Bandit, gitleaks and pre-commit only. If you want to try `semgrep scan`, do it on your own after the lab and record what it reports; with no rule set named by the brief, treat any result as unverified.

Content team's rule: scanners are a safety net next to the regression tests, not proof of a fix. They give false positives (Bandit says so for B105) and false negatives.

### 3.18 The spec's rate-limit and access-control duties, implemented (added 2026-11, deepening)

Fact 1 said a server MUST rate limit tool invocations and implement proper access controls. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) OWASP LLM10 describes rate limiting as "rate limiting and user quotas to restrict the number of requests a single source entity can make". ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/)) Here is what the SDK gives you.

**Middleware.** The v2 SDK's middleware is "one async function that wraps every message your server receives", with the signature `async (ctx, call_next) -> result`, where `ctx` is a `ServerRequestContext`. Return `await call_next(ctx)` to pass the message on. Raise `MCPError` to refuse that one message; the connection stays up. Pass `middleware=[...]` to `MCPServer(...)` (the list is then exposed as `mcp.middleware`), or append to `server.middleware` on the low-level `Server`. The list runs outermost first. (The `mcp.middleware` attribute and the outermost-first order were read on the page in an earlier check but were not seen again in the 2026-12-02 re-check, so confirm both on the page before you rely on them.) **The page marks middleware provisional**: the signature and meaning may change in a 2.x minor release. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/))

**The docs' example is not a rate limit.** It is a concurrency cap, `max_concurrent_tool_calls(limit)`. It checks `ctx.method != "tools/call"`, refuses when `running >= limit` with `MCPError(code=SERVER_BUSY, ...)`, and decrements in `finally`. The page's prose reads: "MCP defines no "server busy" error code, so `SERVER_BUSY` is this server's own." (`SERVER_BUSY = 1`). A middleware `MCPError` reaches the client application, not the model; the next message goes through. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/)) The page shows no per-caller or time-window limiter. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/)) A real limiter needs a per-caller key and a time window. Part 15 builds a small one. That code is the content team's own.

**Authorization.** `TokenVerifier` is a protocol with one async method, `verify_token(token) -> AccessToken | None`. `AuthSettings` has the fields `issuer_url`, `resource_server_url`, `required_scopes` and `validate_token_resource`. `token_verifier=` and `auth=` must be passed together or `MCPServer(...)` raises `ValueError`. `required_scopes` applies to every request. No token, or a rejected token, gives 401 with a `WWW-Authenticate` header before any tool runs. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)) Part 15b shows the code for this wiring and says why the in-memory `Client` cannot test the 401 path.

For rules per tool, `get_access_token()` (from `mcp.server.auth.middleware.auth_context`) returns the `AccessToken` for the current request, with fields `client_id`, `scopes`, `subject`, `expires_at` and `claims`. The page calls it "the hook for per-tool rules: read the scopes and refuse". **There is no built-in per-tool scope declaration. Refusal is your code.** It returns `None` over `stdio` and in the in-memory `Client(mcp)`. Authorization applies only to HTTP transports: `stdio` never consults `token_verifier`. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)) How a refused tool call looks to the caller was not stated on that page.

**Scope hygiene.** Avoid wildcard or omnibus scopes (`*`, `all`, `full-access`). Start with a minimal set. Do not treat claimed scopes in a token as enough without server-side authorization logic. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

### 3.19 Secrets managers: how far this lesson goes (added 2026-11, deepening)

**What is verified, part 1.** These OWASP Secrets Management facts come first. The lifecycle, sidecar and audit facts follow in section 3.19b. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))

- Hardcoded plaintext secrets in source are a named problem.
- Secrets must "Never be logged". Use masking or encryption.
- Environment variables "are generally accessible to all processes and may be included in logs or system dumps". The guide rates them "not recommended unless the other methods are not possible".
- Section 5.1 lists three ways to inject a secret: mounted volumes, fetching from a secret store, and environment variables. The page does not say "prefer" for the first two. Any ranking of them is the content team's reading. A **secret manager** (secret store) is a service that stores secrets and hands them to authorised programs. An **orchestrator** is the system that starts and manages your programs, for example a container platform.
- Mounted volumes: the page says to keep secrets "within a particular config/secret file" (re-seen 2026-12-02). An earlier read also quoted "Ensure that these mounts are mounted in by the orchestrator and never built-in" and said a built-in mount leaks the secret through the container definition. Those words were not seen again in the 2026-12-02 re-check, so treat them as unconfirmed.
- Rotate regularly. A restart does not revoke a stolen credential. (The restart sentence was not re-confirmed on 2026-12-02; see 3.19b.)

**What is not verified.** No source in the brief covers file permissions for mounted secrets (the OWASP page does not discuss them), and no product (Vault, AWS Secrets Manager, cloud KMS) was researched. So this lesson gives no permission advice and describes no product. Check your platform's documentation for both.

**The mechanism, as content-team reasoning built on those facts.** A mounted secret is a small file that the platform puts on the program's disk. Your code gets only the file's path, for example from an environment variable such as `TICKET_API_KEY_FILE` (the name is our choice). The secret itself is not in the environment, so it is not in the list that OWASP warns about. Three consequences follow, each unverified by a source:

- **Rotation without a restart.** If the tool reads the file on each call, a replaced file takes effect on the next call. If it reads once at import time, it keeps the old value until restart. Remember that rotating means the old key must also be revoked at its source. OWASP says a restart alone does not revoke a stolen credential.
- **New failure modes.** The file may be missing, unreadable or empty. A trailing newline may be part of the text. Your code must handle each one, and none of the messages may carry the key or the full path.
- **File permissions matter.** Who can read the file is a platform setting. The brief has no source on it, so check your platform's documentation.

Part 16 shows the code and the tests. Product detail comes in topic 13.7 (deploying an agent service: configuration, secrets, health checks, rollback).

### 3.19b Secret store, sidecar, lifecycle, dynamic secrets and audit (added 2026-11, deepening)

All facts here come from the OWASP Secrets Management cheat sheet. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) Reasoning added by the content team is marked. The page was re-opened on 2026-12-02 through a summarising tool whose wording varies between fetches. Quotes marked "not seen again" were read earlier but not re-confirmed.

**Three ways in, again.** A mounted file is put on disk by the platform, and your code reads it. A secret store is a remote service that your code (or a helper) asks for the value. An environment variable puts the value in the process's own settings. OWASP lists all three in section 5.1 and rates only the last as "not recommended unless the other methods are not possible".

**The sidecar pattern (section 5.2).** A **sidecar** is a small second container that runs next to your main one. In OWASP's short-lived sidecar pattern, the sidecar fetches secrets from a remote endpoint and stores them on a shared volume that the main container mounts. "Once the sidecar has fetched the secrets, it terminates." Your application needs no integration with the secret manager of its own. Content team's contrast with a plain mounted file: in a plain mount the platform has already placed the file, and your code only reads it. With a sidecar, the sidecar is what talks to the secret manager and writes the file. Your tool code from Part 16 does not change. It still reads a path.

**Lifecycle.** A secret has a life: it is created, used, expires, and is revoked. **Revoking** means making the secret stop working at its source.

These come from section 2.7, "Secret Lifecycle", as re-read on 2026-12-02. (The page has bullets under 2.7, not numbered subsections 2.7.3 or 2.7.4.)

- **Creation.** "Generate secrets using the operating system or runtime platform's cryptographically secure random number generator." (An earlier read also quoted "cryptographically robust enough for their purpose" and a minimum-privilege rule; those were not seen again on 2026-12-02, so treat them as unconfirmed.)
- **Expiry.** "Enforce explicit validity bounds and time-to-live (TTL) leases where supported", and "a TTL configured in a secrets manager only expires the lease in the vault." (An earlier quote, "Applications should verify that the secret is still active before trusting it", was not seen again; treat it as unconfirmed.)
- **Revocation.** "Explicitly and immediately revoke secrets when they are no longer required."

**Dynamic and short-lived secrets.** A **dynamic secret** is one created on demand for one consumer, instead of one shared key that lives for years. OWASP section 2.4 says to "generate ephemeral credentials dynamically on demand for each workload session". A **lease** is the period during which the secret is valid. Earlier reads also quoted "Dynamic secrets should be used where possible...", "Configure a short lease duration...", and "Restarting the application does not itself revoke stolen credentials; they remain usable until the backing service expires or revokes them." None of those three was seen again on 2026-12-02, so treat them as unconfirmed; the restart point is also the content team's safe reading. Content team's link to Part 16: a short lease only helps if the tool re-reads the file, as Part 16 does. A key read once at import time would outlive its lease and then fail.

**Audit.** Auditing means keeping a record of who touched which secret. Section 2.6 says: "Audit logs must capture secrets-specific events:" and lists "Secret access requests, approvals, and rejections, recording the requesting identity, target secret, and role." The page does not call this a "minimum" list. An earlier read also quoted a "when the secret was used, and by whom or what" event. It is not in the 2.6 list (the page's incident section 9.2 only asks responders "When did they use it?" and "Who had access?"), so do not quote it. Earlier reads also quoted "resilient against attempts to tamper with or delete the audit logs", "Whether there were any attempts to reuse expired secrets" and "correct timestamps". Those were not seen again on 2026-12-02. Keep them as unconfirmed advice: protect audit logs from tampering, record refused or expired-secret use, and timestamp every event.

**Still not verified.** File permissions for mounted secrets, and any named product (Vault, AWS Secrets Manager, cloud KMS). No source in the brief covers them. A secret-store call is not coded in this lesson, because the brief has no client code for one.

---

## 4. Architecture and execution flow

### Diagram: the layers one tool call passes through

```mermaid
flowchart TD
    A[Client sends tools/call with arguments] --> B{Layer 1: SDK checks arguments against the input schema}
    B -- wrong type or shape --> E1[Result with is_error true. Your function never runs]
    B -- ok --> C{Layer 2: your value rules: length, allowlist}
    C -- refused --> E2[raise ToolError with a message you wrote for the model]
    C -- ok --> D{Layer 3: resolve the path, then check it is inside the base folder}
    D -- outside --> E2
    D -- inside --> F[Layer 4: act with the least power: no shell, list form, timeout, key from outside the code]
    F -- expected failure --> G[Log the detail on the server, without secrets] --> E2
    F -- unexpected exception --> H[SDK masks it: Error executing tool name. Traceback in the server log]
    F -- success --> I[Return only what the model needs]
```

### Where each fault class sits

```text
tools/call arguments (written by the model, possibly steered by an attacker)
   |
   |  fault class 1: weak validation        -> Layer 1 and Layer 2
   |  fault class 3: unsafe file paths      -> Layer 3
   |  fault class 2: unsafe commands        -> Layer 4
   |  fault class 4: exposed secrets        -> Layer 4, the logs, and the result
   |  fault class 5: unsafe error messages  -> every arrow that leaves the server
   v
result or error (read by the model)          server log (read by you)
```

### Step by step: what happens inside one hardened call

1. **The client sends `tools/call`.** The arguments were written by the model.
2. **Layer 1: the SDK checks the arguments against the input schema.** If they do not fit, the client gets a tool error and your function never runs. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
3. **Layer 2: your code applies value rules.** Normalise first (3.16), then the length limit, then the allowlist. (`safe_path` in Part 2 checks length and allowlist together in one condition, and the normalising step is added in Part 13.) A refused value raises `ToolError` with a message that tells the model what a valid value looks like. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
4. **Layer 3: your code builds the path and contains it.** It joins the name to the base folder, resolves the result, and checks the resolved path is inside the resolved base. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))
5. **Layer 4: your code acts with the least power.** A file read uses the checked path. A program is started in list form with no shell and with a timeout. A key is read from outside the source code. ([SUBP](https://docs.python.org/3/library/subprocess.html), [OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))
6. **An expected failure is translated.** Your code catches it, logs the detail on the server, and raises `ToolError` with a deliberate message. ([OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html))
7. **An unexpected failure is masked.** If an exception escapes, the SDK sends only `Error executing tool <name>` and logs the traceback at `ERROR`. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
8. **Success returns only what the model needs.** No keys, no internal paths. This is the server's "sanitize tool outputs" duty. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### The two error channels on the wire

The spec has two error channels. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

- **Protocol errors** are JSON-RPC errors. They cover an unknown tool, malformed requests and server errors. Example: code `-32602`, message `Unknown tool: invalid_tool_name`.
- **Tool execution errors** are returned inside the result with `isError: true`. They cover API failures, input validation errors and business logic errors. Clients SHOULD give these to the model.

A refused attack is an input validation error, so it belongs in the second channel. In Python that means `ToolError`. The spec spells the field `isError`. The Python SDK spells it `is_error`.

### The review procedure

Use this order when you review a tool or a server. It is the content team's own checklist, built from the sources in this lesson.

1. **List every tool and every argument.** For each argument ask: where does this value end up? A file path, a command, a URL, a query, a log line?
2. **Look for open-ended tools.** Any "run a command" or "read any path" tool is a finding by itself. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
3. **Check validation.** Is there a length limit and an allowlist for each argument that needs one?
4. **Search for `shell=True` and for command strings built with f-strings or `+`.** ([SUBP](https://docs.python.org/3/library/subprocess.html))
5. **Search for `base / something` and `open(`.** Is the path resolved and then checked?
6. **Search for secrets.** Look for literal keys in the source, and for keys or whole exceptions passed to `logger` calls.
7. **Read every `except` block and every `ToolError` and `MCPError`.** Does any message contain exception text, a path, a URL or a key? Is any error returned instead of raised?
8. **Check the server as a whole.** Transport, access control, rate limits, tokens. Section 6 lists the MCP items.
9. **For each finding: write the attack as a test, watch it fail, fix the code, watch it pass.**

### Extra layers and extra review steps (added 2026-11, deepening)

Section 3.9 to 3.19 add checks around the four layers. Here is where each one sits.

```text
tools/call arrives
   |  [middleware, 3.18]  per-caller rate limit, concurrency cap     -> MCPError refuses one message
   |  [auth,       3.18]  HTTP only: 401 before any tool runs; get_access_token() for per-tool scopes
   v
Layer 1  schema + Annotated/Field bounds, Literal enums (3.14)
Layer 2  your value rules: NFKC-normalise first, then length, then allowlist (3.16)
Layer 3  paths: resolve + is_relative_to; open once with O_NOFOLLOW / dir_fd (3.10)
Layer 4  act: list form + "--" + refuse leading "-" (3.9); "?" placeholders, fixed identifiers (3.11);
         URL: host allowlist, resolve, ipaddress.is_global, no redirects (3.13); timeouts and size caps (3.15)
   v
result: truncated with a marker (3.15)       beside the code: bandit, gitleaks, pre-commit (3.17)
```

Add these steps to the review procedure above.

10. **For every subprocess call:** is the program fixed, is `--` used where the program supports it, and is a leading `-` refused otherwise?
11. **For every SQL string:** is any value inside the string rather than bound with `?` or `:name`? Can a caller choose a column or table name?
12. **For every tool that takes a URL or host:** allowlist, scheme, resolution, redirects.
13. **For every read:** is there a size cap? For every file open: is there a gap between check and open?
14. **For every name that is compared or stored:** is it normalised once, before validation, and is that same value used afterwards?
15. **For the server:** what does a caller get after too many calls? What happens on `stdio`, where `get_access_token()` returns `None`?
16. **Run the scanners** (bandit, gitleaks) and record what they missed as well as what they found. ([BANDIT](https://bandit.readthedocs.io/en/latest/start.html), [GITLEAKS](https://github.com/gitleaks/gitleaks))

---

## 5. Small working example

The example is a small server named `attachments`. It extends the ticket idea from 5.3: support tickets have text attachments stored in one folder. The server has three tools.

- `read_attachment(name)` reads one attachment.
- `compress_attachment(name)` compresses one attachment with the `gzip` program.
- `ticket_status(ticket_id)` asks a mock ticket API for a status, using an API key.

We show the vulnerable version first, then the fixes, then the tests.

### Setup

Use Python 3.11 or newer. The SDK's GitHub page says "Python 3.11+" and its PyPI page shows `>=3.10`. They differ, and 3.11 satisfies both. The `mcp` version checked for this lesson is 2.3.0. ([GH](https://github.com/modelcontextprotocol/python-sdk), [PYPI](https://pypi.org/project/mcp/))

Topic 5.3 used spec `2025-06-18` and "Python 3.10 or higher". The four server MUST duties (validate inputs, access controls, rate limits, sanitize outputs) are the same in both spec versions. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) If your 5.3 virtual environment uses Python 3.10, upgrade to 3.11 or recreate the environment before you start.

```bash
uv add "mcp[cli]"
uv add --dev pytest
```

Learning prototype. The docs line is `uv add --dev pytest inline-snapshot`. We left out `inline-snapshot` because it is optional: our tests assert on fields such as `result.content[0].text` instead. Sources: [GH](https://github.com/modelcontextprotocol/python-sdk), [PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/)

Not run by the content team — you will run and verify it in the lab.

The fixes use only Python's standard library: `pathlib`, `subprocess`, `logging` and `os`. ([SUBP](https://docs.python.org/3/library/subprocess.html))

### Part 1 — the vulnerable server, `server.py` (learning prototype, vulnerable on purpose)

Read it as a reviewer. Try to find the faults before you read the list below.

```python
import logging
import subprocess
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

logger = logging.getLogger(__name__)
mcp = MCPServer("attachments")
BASE = Path("attachments")
API_KEY = "sk-test-FAKE123"


def call_ticket_api(ticket_id: str, key: str) -> str:
    """Mock of the internal ticket API. Only T-1001 exists."""
    if ticket_id != "T-1001":
        raise ConnectionError(f"404 from https://tickets.internal/v1/{ticket_id}?key={key}")
    return "open"


@mcp.tool()
def read_attachment(name: str) -> str:
    """Read one ticket attachment by file name."""
    with open(BASE / name) as f:
        return f.read()


@mcp.tool()
def compress_attachment(name: str) -> str:
    """Compress one ticket attachment with gzip."""
    subprocess.run(f"gzip {BASE}/{name}", shell=True)
    return f"Compressed {name}"


@mcp.tool()
def ticket_status(ticket_id: str) -> str:
    """Get the status of one ticket."""
    logger.info("calling ticket API with key %s", API_KEY)
    try:
        return call_ticket_api(ticket_id, API_KEY)
    except Exception as exc:
        return f"Error: {exc}"
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code A in the brief (the SDK's `Bookshop` example). Kept from the docs: the two import lines for `MCPServer` and `ToolError`, `mcp = MCPServer(...)`, and `@mcp.tool()`. Everything else, including every fault, is the content team's own. `gzip` is our choice of a harmless program; the brief has no source for it. Source: [PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)

**The faults a review should find**

| # | Line | Fault | Class |
|---|---|---|---|
| 1 | `API_KEY = "sk-test-FAKE123"` | A secret hardcoded in source. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) | Secrets |
| 2 | `open(BASE / name)` | No containment. `../secret.txt` climbs out. An absolute path replaces `BASE` completely. ([PATHLIB](https://docs.python.org/3/library/pathlib.html)) | File paths |
| 3 | `name: str` in both file tools | No length limit and no allowlist. Any string is accepted. | Validation |
| 4 | `subprocess.run(f"gzip ...", shell=True)` | A shell reads the string. A name such as `notes.txt; touch pwned` runs a second command. ([SUBP](https://docs.python.org/3/library/subprocess.html)) | Commands |
| 5 | The same line | No `timeout` and no check of the exit status. The tool says "Compressed" even when `gzip` failed. | Commands |
| 6 | `logger.info("... key %s", API_KEY)` | The secret is written to the log. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) | Secrets |
| 7 | `return f"Error: {exc}"` | The exception text holds an internal URL and the key, and it goes to the model. ([OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html)) | Errors |
| 8 | The same line | The error is returned, not raised, so it arrives with `is_error=False` and looks like success. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) | Errors |

Notice one thing the SDK already does well. `read_attachment` has no `try`. If the file is missing, the exception escapes, and the SDK sends only `Error executing tool read_attachment`. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) The tool that tried to "handle" errors, `ticket_status`, is the one that leaks.

### Part 2 — fix validation and file paths (learning prototype)

Replace `read_attachment` with this. The imports and the `mcp`, `logger` and `BASE` lines stay.

```python
ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789_-.")


def safe_path(name: str) -> Path:
    """Return a path inside BASE for this file name, or raise ToolError."""
    name_ok = 1 <= len(name) <= 60 and set(name) <= ALLOWED and name.endswith(".txt")
    if not name_ok:
        raise ToolError(
            "Invalid file name. Use lowercase letters, digits, '_' or '-', "
            "ending in .txt, for example notes.txt."
        )
    base = BASE.resolve()
    target = (base / name).resolve()
    if not target.is_relative_to(base):
        logger.warning("blocked a path outside the base folder: %r", name)
        raise ToolError("That file is outside the attachments folder.")
    return target


@mcp.tool()
def read_attachment(name: str) -> str:
    """Read one ticket attachment. Give only the file name, for example notes.txt."""
    target = safe_path(name)
    try:
        with open(target) as f:
            return f.read()
    except FileNotFoundError:
        raise ToolError(f"No attachment named {name!r}.")
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. The path check is built from the three `pathlib` facts in reference code C; the docs give no complete safe-path function. `raise ToolError(...)` follows reference code A. Sources: [PATHLIB](https://docs.python.org/3/library/pathlib.html), [PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)

**What each important part does**

- `ALLOWED` is the allowlist: the only characters a file name may contain. There is no `/`, no `\`, no `%`, no space, no `;` and no null byte in it. So the payloads from section 3.4 are refused without the code having to know them. That is "only accepting known good". ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal))
- `1 <= len(name) <= 60` is the length limit. `set(name) <= ALLOWED` means "every character of the name is in the allowlist". `name.endswith(".txt")` limits the file type. The limits themselves (60, `.txt`) are our choices for this example.
- The first `ToolError` message tells the model what a valid name looks like, so it can correct itself. It reveals nothing internal. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- `base = BASE.resolve()` and `target = (base / name).resolve()` resolve both sides. Resolving removes `..` and follows symlinks. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))
- `target.is_relative_to(base)` is the containment check. It is string-based, so it is only correct because both paths were resolved first. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))
- **Why keep the containment check when the allowlist already blocks `/` and `..` on their own?** Because of symlinks. A file named `link.txt` inside the folder passes the allowlist. If it is a symlink to a file outside, only the resolved path shows that. Also, someone may loosen the allowlist later. Two independent checks are safer than one. (Content team's reasoning.)
- `logger.warning(...)` records the blocked attempt on the server. The model gets a short message with no path in it. ([OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html))
- `except FileNotFoundError: raise ToolError(...)` handles the one failure the model can fix. The message repeats only the name the caller sent, which has already passed the allowlist.
- Any other exception still escapes and is masked by the SDK. That is acceptable here: the traceback is in the server log. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
- The caller supplies only a file name. Your code supplies the folder. ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal))

**Check on your own machine.** Windows drive letters and upper/lower case rules differ, so test this function on the system you deploy to. (Content team's advice.)

### Part 3 — fix the command (learning prototype)

Replace `compress_attachment` with this.

```python
@mcp.tool()
def compress_attachment(name: str) -> str:
    """Compress one ticket attachment with gzip. Give only the file name."""
    target = safe_path(name)
    try:
        subprocess.run(["gzip", str(target)], timeout=5, check=True)
    except subprocess.TimeoutExpired:
        raise ToolError("Compression took longer than 5 seconds and was stopped.")
    except subprocess.CalledProcessError as exc:
        logger.error("gzip failed for %r: %r", name, exc)
        raise ToolError("Compression failed. The details are in the server log.")
    return f"Compressed {name}"
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the documented `subprocess.run` signature: `subprocess.run(args, *, ..., shell=False, cwd=None, timeout=None, check=False, ...)`. Source: [SUBP](https://docs.python.org/3/library/subprocess.html)

**What each important part does**

- `safe_path(name)` runs first. The argument is validated before any program starts. This is OWASP's Option 3, Layer 2 (input validation). ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))
- `["gzip", str(target)]` is the list form. `shell` is left at its default, `False`. No shell reads the text, so metacharacters have no special meaning. This is OWASP's Option 3, Layer 1 (parameterization). ([SUBP](https://docs.python.org/3/library/subprocess.html), [OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))
- `"gzip"` is fixed in the code. The caller cannot choose which program runs. (Content team's advice.)
- `timeout=5` stops a hung program. When the time runs out, the child process is killed and `TimeoutExpired` is raised. ([SUBP](https://docs.python.org/3/library/subprocess.html))
- `check=True` makes a non-zero exit status raise `CalledProcessError`. The tool can no longer report success after a failure. ([SUBP](https://docs.python.org/3/library/subprocess.html))
- Each `except` branch gives the model a short, deliberate message. The detail goes to the server log.
- **The better fix is no subprocess at all.** OWASP's first defence is to avoid operating-system commands and use a library instead. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)) We keep the subprocess here only so that you can practise the safe form. The brief for this lesson names no library for compression, so we do not show one.
- You may see `shlex.quote()` suggested as a way to keep `shell=True`. The docs say it can do the escaping "on some platforms". ([SUBP](https://docs.python.org/3/library/subprocess.html)) The list form needs no escaping, so prefer it.

### Part 4 — fix secrets and error messages (learning prototype)

Delete the `API_KEY = ...` line. Add `import os` at the top. Replace `ticket_status` with this. `call_ticket_api` stays as it is: it stands for a system you do not control.

```python
DIGITS = set("0123456789")  # explicit ASCII digits, so no question about isdigit() arises


def get_api_key() -> str:
    """Read the key from the environment. Fail clearly when it is missing."""
    key = os.environ.get("TICKET_API_KEY")
    if not key:
        raise RuntimeError("TICKET_API_KEY is not set")
    return key


@mcp.tool()
def ticket_status(ticket_id: str) -> str:
    """Get the status of one ticket. IDs look like T-1001."""
    id_ok = (
        len(ticket_id) == 6
        and ticket_id.startswith("T-")
        and set(ticket_id[2:]) <= DIGITS
    )
    if not id_ok:
        raise ToolError("Invalid ticket ID. IDs look like T-1001.")
    logger.info("calling ticket API for %s", ticket_id)
    try:
        return call_ticket_api(ticket_id, get_api_key())
    except ConnectionError as exc:
        logger.error("ticket API call failed for %s (%s)", ticket_id, type(exc).__name__)
        raise ToolError(f"Could not get ticket {ticket_id}. Check the ID or try again later.")
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. `raise ToolError(...)` follows reference code A. Source: [PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)

**What each important part does**

- `os.environ.get("TICKET_API_KEY")` reads the key from the environment, as in topic 1.6. The key is no longer in the source file. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))
- `raise RuntimeError("TICKET_API_KEY is not set")` names the variable, never a value. It is not a `ToolError`, so if it escapes from the tool the SDK masks it: the model sees only `Error executing tool ticket_status`, and you see the traceback in the server log. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) A missing key is your problem to fix, not the model's.
- `id_ok` is the value rule for the ticket ID: six characters, starts with `T-`, then only the ten characters `0` to `9`. The format is our choice for this example. We use an explicit module-level set, `DIGITS`, as with `ALLOWED`, instead of `str.isdigit()`. The content team's note: `isdigit()` may accept digit characters from other scripts, and no source in the brief covers its exact behaviour. An explicit set avoids the question.
- `logger.info("calling ticket API for %s", ticket_id)` logs what happened without the key. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))
- `except ConnectionError` catches the one failure we expect, instead of `except Exception`.
- `logger.error(..., type(exc).__name__)` logs the kind of exception, not its text. Look at the mock: the exception text contains the key inside a URL. Logging `exc` itself would write the secret to the log. Exceptions from other systems can carry secrets. This is masking. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))
- `raise ToolError(...)` replaces `return f"Error: {exc}"`. The result now has `is_error=True`, and the message is one we wrote. It holds no URL and no key. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/), [OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html))

### Part 5 — tests that prove the file and command fixes, `test_security.py` (learning prototype)

```python
import os

import pytest
from mcp import Client

import server


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path):
    server.BASE = tmp_path / "attachments"
    os.mkdir(server.BASE)
    with open(server.BASE / "notes.txt", "w") as f:
        f.write("hello")
    with open(tmp_path / "secret.txt", "w") as f:
        f.write("MARKER-OUTSIDE")
    async with Client(server.mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_path_escape_is_refused(client):
    attacks = ["../secret.txt", "..%2fsecret.txt", str(server.BASE) + "/../secret.txt"]
    for bad in attacks:
        result = await client.call_tool("read_attachment", {"name": bad})
        assert result.is_error is True
        assert "MARKER-OUTSIDE" not in result.content[0].text


@pytest.mark.anyio
async def test_shell_text_is_not_run(client):
    marker = str(server.BASE) + "/pwned"
    bad = f"notes.txt; touch {marker}"
    result = await client.call_tool("compress_attachment", {"name": bad})
    assert result.is_error is True
    assert not os.path.exists(marker)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code B (the SDK testing page). Kept from the docs: the `anyio_backend` fixture, `async with Client(..., raise_exceptions=True) as c: yield c`, `@pytest.mark.anyio`, and `await client.call_tool(name, arguments)`. Changed: we import the `server` module instead of `mcp` from it, so the fixture can point `server.BASE` at a temporary folder. We dropped `inline-snapshot`. Added by us: the folder setup, the attack inputs and the assertions. The testing page shows no `is_error` assertion; the `is_error` and `content` fields are documented on the handling-errors page. Sources: [PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/), [PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)

**What each important part does**

- The `anyio_backend` fixture and `@pytest.mark.anyio` are how the SDK docs run async tests. They use anyio's pytest integration, not pytest-asyncio. ([PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- `tmp_path` is a temporary folder that pytest gives to the test. The fixture sets `server.BASE` to a new `attachments` folder inside it. The tests never touch real files. (Content team's advice: a temporary folder and a harmless marker file, never real system files.)
- `notes.txt` is a good file inside the folder. `secret.txt` sits one level above it and holds the text `MARKER-OUTSIDE`. If that text ever shows up in a result, the tool escaped.
- `Client(server.mcp, raise_exceptions=True)` connects in memory to the server object. Tool exceptions become results with `is_error=True` whatever the flag is. The page says to leave the flag on in tests; it "has no meaning in production code". ([PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- `attacks` holds three payloads: a plain `../`, an encoded form from the OWASP list, and an absolute path that climbs out. ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal))
- Each test asserts **two** things. `result.is_error is True` proves the tool refused. The second assertion proves the harm did not happen: the outside text was not returned, or the marker file was not created.
- `test_shell_text_is_not_run` sends `notes.txt; touch <marker>`. Under the vulnerable code, the shell runs `touch` and the marker file appears. Under the fixed code, the name fails the allowlist and no program starts.
- **Run these against Part 1 first.** Both must fail. Then apply the fixes. Both must pass. A security test that never failed proves nothing. (Content team's advice.)

### Part 6 — tests for the secret, for normal use and for the exit status (learning prototype)

Add these to the same file.

```python
@pytest.mark.anyio
async def test_key_never_reaches_the_model(client):
    os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"
    result = await client.call_tool("ticket_status", {"ticket_id": "T-9999"})
    assert result.is_error is True
    assert "sk-test-FAKE123" not in result.content[0].text
    assert "tickets.internal" not in result.content[0].text


@pytest.mark.anyio
async def test_good_calls_still_work(client):
    os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"
    read = await client.call_tool("read_attachment", {"name": "notes.txt"})
    assert not read.is_error
    assert read.content[0].text == "hello"
    status = await client.call_tool("ticket_status", {"ticket_id": "T-1001"})
    assert not status.is_error
    assert status.content[0].text == "open"
    # Needs gzip installed on your machine.
    packed = await client.call_tool("compress_attachment", {"name": "notes.txt"})
    assert not packed.is_error
    assert os.path.exists(server.BASE / "notes.txt.gz")


@pytest.mark.anyio
async def test_failed_compression_is_not_reported_as_success(client):
    result = await client.call_tool("compress_attachment", {"name": "missing.txt"})
    assert result.is_error is True
    assert "Compressed" not in result.content[0].text
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team in the style of reference code B. Source: [PYTEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/)

**What each important part does**

- `"sk-test-FAKE123"` is a fake key. Never put a real key in a test. (Content team's advice.)
- `T-9999` passes the ID format check, so the mock API is called and fails. Its exception text contains the key and an internal URL. The test proves that neither reaches the result.
- Under Part 1, this test fails twice over: the error was returned, so `is_error` is not `True`, and the key is in the text.
- `test_good_calls_still_work` proves the fixes did not break normal use. A tool that refuses everything is secure and useless. It covers all three tools. The compression step assumes `gzip` is installed (the lab checks this) and that `gzip` replaces `notes.txt` with `notes.txt.gz` in the same folder. The brief has no source for that `gzip` behaviour, so confirm it in the lab.
- `test_failed_compression_is_not_reported_as_success` covers fault 5. The name `missing.txt` passes the allowlist, but no such file exists, so `gzip` should fail. Under Part 1 the tool ignores the failure and returns "Compressed missing.txt" with `is_error` false, so the test fails. After Part 3, `check=True` turns the failure into a `ToolError`, so it passes. This assumes `gzip` exits with a non-zero status on a missing file. That behaviour has no source in the brief, so confirm in the lab that the test fails on Part 1.
- **The `timeout=5` half of fault 5 is not tested here.** Proving it needs a command that runs longer than 5 seconds, and the brief shows no safe way to build one. Treat the timeout as reviewed by reading the code only.
- Setting `os.environ` directly in a test leaves the value set for later tests. It is the simplest form, good enough for a prototype.

**The half this test does not cover.** The key must also stay out of the server log. The SDK docs suggest checking server logs in a test with pytest's `caplog`. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) The brief for this lesson names `caplog` but does not show how to use it, so no code is given in this part. Part 16 later shows a `caplog` test (not described in the brief; confirm it in the pytest docs). In the lab you add the assertion: the fake key appears in no captured log line.

### Parts 7 to 15: deepening examples (added 2026-11, deepening)

Each part is a small, separate sample. Add each to your own scratch file; they do not depend on each other except where stated. All are written by the content team from the facts in sections 3.9 to 3.18. Names that the brief does not cover are flagged.

### Part 7 — option injection: `--` and a leading-dash check (learning prototype) (added 2026-11, deepening)

```python
import subprocess

from mcp.server.mcpserver.exceptions import ToolError


def refuse_option_like(value: str) -> str:
    """A value that starts with '-' could be read as an option."""
    if value.startswith("-"):
        raise ToolError("Values may not start with '-'.")
    return value


def run_tool(value: str) -> None:
    # "--" ends option parsing, for programs that support it.
    subprocess.run(["gzip", "--", refuse_option_like(value)], timeout=5, check=True)


def test_option_like_values_are_refused():
    import pytest
    for bad in ["--help", "-o", "-d"]:
        with pytest.raises(ToolError):
            run_tool(bad)
```

Not run by the content team — you will run and verify it in the lab.

- `["gzip", "--", value]` is the list form (no shell) plus the `--` separator. ([SUBP](https://docs.python.org/3/library/subprocess.html), [OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))
- Whether `gzip` honours `--` is **not in the brief**. That is why the leading-dash check is a second, independent defence. Check `gzip`'s manual in the lab.
- The test never starts a program: the check raises first. That keeps it safe to run. It proves the value is refused. It does not prove the value would have been harmful.
- This does not validate the value itself. OWASP warns that `--` alone does not stop everything. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

### Part 8 — open once, with `O_NOFOLLOW` and a directory descriptor (learning prototype, Unix only) (added 2026-11, deepening)

```python
import os
from pathlib import Path

from mcp.server.mcpserver.exceptions import ToolError

MAX_BYTES = 65536


def read_nofollow(base: Path, name: str) -> str:
    """Open the base once, then open name inside it without following a final symlink."""
    dir_fd = os.open(base, os.O_RDONLY | os.O_DIRECTORY)
    try:
        fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC, dir_fd=dir_fd)
    except OSError:
        raise ToolError("That attachment cannot be opened.")
    finally:
        os.close(dir_fd)
    with os.fdopen(fd, "rb") as f:
        return f.read(MAX_BYTES).decode("utf-8", errors="replace")


def test_symlink_in_base_is_refused(tmp_path):
    import pytest
    base = tmp_path / "attachments"
    os.mkdir(base)
    with open(tmp_path / "secret.txt", "w") as f:
        f.write("MARKER-OUTSIDE")
    os.symlink(tmp_path / "secret.txt", base / "link.txt")
    with pytest.raises(ToolError):
        read_nofollow(base, "link.txt")
```

Not run by the content team — you will run and verify it in the lab.

- `os.open(..., dir_fd=dir_fd)` and the flags `O_NOFOLLOW`, `O_DIRECTORY`, `O_CLOEXEC` are in the Python `os` docs. ([PYOS](https://docs.python.org/3/library/os.html)) What the flags do comes from the Linux man page. ([MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html))
- `os.O_RDONLY`, `os.close`, `os.fdopen` and `os.symlink` are **not described in the brief**. Look them up in the Python docs in the lab. `os.mkdir` and `open(..., "w")` are used the same way as in Part 5.
- `except OSError` is EAFP-style: try, and handle failure, instead of checking first. ([PYOS](https://docs.python.org/3/library/os.html)) The message holds no path and no error text.
- `f.read(MAX_BYTES)` caps what is read. That is the size-cap idea of section 3.15.
- `O_NOFOLLOW` protects only the last name. `name` here must still pass the `safe_path` allowlist, which has no `/`. ([MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html))
- This is a **deterministic stand-in** for a race: the symlink is already in place. It does not prove safety against a symlink swapped in at exactly the wrong moment. If `os.supports_dir_fd` is false on your system, this code cannot run there.
- Notice that Part 2's `safe_path` already refuses `link.txt`: `resolve()` follows the link and the resolved path is outside the base. Part 8 is the stronger shape because it has no gap between check and open. This test is a stand-alone version of the symlink test asked for in lab Step 7 and common mistake 7.

### Part 9 — parameterised SQL and a fixed menu of column names (learning prototype) (added 2026-11, deepening)

```python
import sqlite3

from mcp.server.mcpserver.exceptions import ToolError

ORDER_COLUMNS = {"title": "title", "author": "author"}   # caller picks a key, we own the value


def find_books(cur, author: str, order_by: str = "title") -> list[str]:
    column = ORDER_COLUMNS.get(order_by)
    if column is None:
        raise ToolError("order_by must be 'title' or 'author'.")
    sql = f"SELECT title FROM books WHERE author = ? ORDER BY {column}"
    cur.execute(sql, (author,))
    return [row[0] for row in cur.fetchall()]


def test_sql_text_is_data_not_code():
    import pytest
    db = sqlite3.connect(":memory:")
    cur = db.cursor()
    cur.execute("CREATE TABLE books (title TEXT, author TEXT)")
    cur.execute("INSERT INTO books VALUES (?, ?)", ("Dune", "Frank Herbert"))
    assert find_books(cur, "Frank Herbert") == ["Dune"]
    assert find_books(cur, "' OR 1=1 --") == []
    with pytest.raises(ToolError):
        find_books(cur, "x", order_by="title; DROP TABLE books")
```

Not run by the content team — you will run and verify it in the lab.

- `WHERE author = ?` with `(author,)` is the qmark style: one `?`, a sequence of length one. A wrong length gives `ProgrammingError`. ([SQLITE](https://docs.python.org/3/library/sqlite3.html))
- The `f"..."` inserts only `column`, a value from our own dictionary, never caller text. Names cannot be bound as values. The OWASP page says nothing about names, so the fixed menu is the content team's general practice. ([OWASP-SQL](https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html))
- The input `' OR 1=1 --` is searched for as an author name. No such author exists, so nothing is returned. Under string formatting, the same input would change the statement. ([SQLITE](https://docs.python.org/3/library/sqlite3.html))
- `sqlite3.connect(":memory:")`, `db.cursor()` and `fetchall()` are **not in the brief**. Confirm them in the lab. `cur.execute` and `?` are from the docs.
- To prove the test works, temporarily build the statement with `"... author = '%s'" % author` and watch the second assertion fail.

### Part 10 — an SSRF check with an injected resolver (learning prototype) (added 2026-11, deepening)

```python
import ipaddress
import socket
from urllib.parse import urlsplit

from mcp.server.mcpserver.exceptions import ToolError

ALLOWED_HOSTS = {"tickets.example.com"}


def real_resolver(host: str) -> list[str]:
    return [info[4][0] for info in socket.getaddrinfo(host, 443)]


def check_url(url: str, resolve=real_resolver) -> list[str]:
    parts = urlsplit(url)
    # netloc is the raw text the caller sent. Requiring it to equal hostname refuses
    # a port, user info, or any difference in letter case, whatever hostname does.
    if parts.scheme != "https" or parts.netloc != parts.hostname or parts.hostname not in ALLOWED_HOSTS:
        raise ToolError("That host is not allowed.")
    addresses = resolve(parts.hostname)
    for text in addresses:
        ip = ipaddress.ip_address(text)
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        if not ip.is_global:
            raise ToolError("That host resolves to a non-public address.")
    return addresses   # connect to THESE addresses, with redirects disabled


def test_internal_targets_are_refused():
    import pytest
    for addr in ["127.0.0.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "10.0.0.5"]:
        with pytest.raises(ToolError):
            check_url("https://tickets.example.com/x", resolve=lambda host, a=addr: [a])
    with pytest.raises(ToolError):
        check_url("https://2130706433/")          # decimal form of 127.0.0.1
    with pytest.raises(ToolError):
        check_url("https://TICKETS.example.com/x", resolve=lambda host: ["93.184.216.34"])  # wrong case
```

Not run by the content team — you will run and verify it in the lab.

- Gate 1: scheme `https` only, host exactly in `ALLOWED_HOSTS`. OWASP says an exact, case-sensitive match for known destinations. Whether `urlsplit(...).hostname` changes letter case is not in the brief (`urllib.parse` is unsourced here), so the code does not rely on it: it also requires the raw `netloc` to equal `hostname`. If `hostname` lowercases, `TICKETS.example.com` fails that equality; if it does not, it fails the allowlist. Either way the wrong-case test is refused. The same rule refuses an explicit port and user info (a fixed port is OWASP's advice). Check in the lab which of the two refuses it. The address `93.184.216.34` in that test is an arbitrary public-looking value that the content team has not verified as `is_global`; the case is refused before it is used. ([OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)) The decimal host `2130706433` fails here, before any address work.
- Gate 2: resolve, then check **every** address with `ipaddress`. `ipv4_mapped` unwraps `::ffff:127.0.0.1` so it is judged as the IPv4 address it hides. ([IPADDR](https://docs.python.org/3/library/ipaddress.html))
- The function returns the validated addresses. OWASP says to connect only to those, keep the original hostname for Host, SNI and certificate checks, and disable redirects. ([OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)) **The connection step is not shown**: the brief has no HTTP-client code for it. Without it, DNS rebinding is not stopped.
- `resolve` is a parameter, so the test injects a fake resolver and makes **no network call**. Never aim a test at a real internal host.
- `urlsplit` and `socket.getaddrinfo` are the content team's choice and are not covered by the brief's sources. Verify them in the lab.
- Pin the Python version in the test: `is_global` changed in 3.13. ([IPADDR](https://docs.python.org/3/library/ipaddress.html)) Add a positive case with an address you have confirmed `is_global` reports as true, so the check is not simply refusing everything.

### Part 11 — schema constraints with `Annotated` and `Field` (learning prototype) (added 2026-11, deepening)

```python
from typing import Annotated, Literal

import pytest
from mcp import Client
from pydantic import Field

import server
from server import mcp   # the tool below is registered on this server object, from the test module


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(server.mcp, raise_exceptions=True) as c:
        yield c


@mcp.tool()
def list_notes(
    limit: Annotated[int, Field(ge=1, le=50, description="Maximum number of results.")] = 10,
    kind: Literal["fiction", "non-fiction", "poetry"] = "fiction",
    prefix: Annotated[str, Field(max_length=20, pattern=r"^[a-z0-9_-]*$")] = "",
) -> str:
    """List notes. Bounds are part of the schema the model sees."""
    return f"{kind}:{prefix}:{limit}"


@pytest.mark.anyio
@pytest.mark.parametrize("args", [{"limit": 999}, {"limit": 0}, {"kind": "horror"}, {"prefix": "../etc"}])
async def test_schema_rejects_bad_values(client, args):
    result = await client.call_tool("list_notes", args)
    assert result.is_error is True
```

Not run by the content team — you will run and verify it in the lab.

- This block registers `list_notes` on `server.mcp` from the test module itself, so you do not edit `server.py`. The lab (Step 15) instead puts the tool in a separate `schema_server.py`; both shapes work, and the rule is the same: register the tool before the `Client` connects.
- The `limit` line is the SDK page's own example. `Literal[...]` makes an enum. Out-of-range input comes back as a tool result, for example "Input should be less than or equal to 50". ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/v2/servers/tools/))
- `max_length` and `pattern` are **not shown** on the SDK tools page or the Pydantic page I read. The fourth test case is exactly the "prove it" step: if it fails, the SDK did not enforce `pattern`, and you need your own check in code. ([PYDANTIC](https://pydantic.dev/docs/validation/latest/concepts/fields/))
- `{"prefix": "../etc"}` also shows why a schema is not the whole defence: if `pattern` were not enforced, `../etc` would reach your function as a valid `str`.
- The `client` fixture is the same shape as the one in Part 5, repeated here so this block runs on its own. (If you put this code in `test_security.py`, delete the repeated fixtures and use the Part 5 ones.) The tool must be registered before `Client(server.mcp, ...)` connects.
- The schema checks **syntax only**. Path containment and host allowlists stay in your code. ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html))

### Part 12 — cap what a tool returns (learning prototype) (added 2026-11, deepening)

```python
MAX_CHARS = 4000


def cap_text(text: str) -> str:
    """Return at most MAX_CHARS characters and say when text was cut."""
    if len(text) <= MAX_CHARS:
        return text
    cut = len(text) - MAX_CHARS
    return text[:MAX_CHARS] + f"\n[truncated: {cut} more characters not shown]"


def test_large_output_is_capped(tmp_path):
    with open(tmp_path / "big.txt", "w") as f:
        f.write("x" * 100_000)
    with open(tmp_path / "big.txt") as f:
        out = cap_text(f.read())
    assert len(out) < 4100
    assert out.endswith("not shown]")
```

Not run by the content team — you will run and verify it in the lab.

- The marker tells the model the answer is partial, so it does not treat a cut-off file as complete. (Content team's design.)
- This guards the **output**. Part 8 guards the **read** with `f.read(MAX_BYTES)`. Use both: an output cap alone still reads the whole file into memory.
- For a subprocess, `timeout=` kills the child on expiry. ([SUBP](https://docs.python.org/3/library/subprocess.html)) No page I opened shows how to cap its captured output, so this lesson gives no code for that. On Unix, `resource.setrlimit` can cap CPU time, memory, file size and process count, but the page gives no subprocess guidance. ([RESOURCE](https://docs.python.org/3/library/resource.html))
- Ties to OWASP LLM10: input size limits, timeouts, throttling. ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/))

### Part 13 — normalise first, then validate, then use the same value (learning prototype) (added 2026-11, deepening)

```python
import unicodedata

import pytest

from server import safe_path   # from Part 2


def clean_path(raw: str):
    name = unicodedata.normalize("NFKC", raw)   # one deliberate policy, applied first
    return safe_path(name)                       # validate AND use the normalised value


def test_compatibility_and_combining_forms_are_refused():
    # Written as Unicode names so nothing is invisible and an editor cannot normalise them:
    # U+2160, U+00C7, and U+0043 plus U+0327 (combining cedilla).
    inputs = [
        "\N{ROMAN NUMERAL ONE}.txt",
        "\N{LATIN CAPITAL LETTER C WITH CEDILLA}.txt",
        "C\N{COMBINING CEDILLA}.txt",
    ]
    # The last two look the same on screen but are different code points:
    # one is U+00C7, the other is U+0043 followed by U+0327.
    for raw in inputs:
        with pytest.raises(Exception):
            clean_path(raw)
```

Not run by the content team — you will run and verify it in the lab.

- `unicodedata.normalize("NFKC", ...)` is from the `unicodedata` docs. U+2160 normalises to "I" (a compatibility equivalent). U+0043 plus U+0327 and U+00C7 are the same character written two ways. ([UNICODEDATA](https://docs.python.org/3/library/unicodedata.html))
- All three inputs are refused, because the result is not in the lowercase ASCII `ALLOWED` set. The test shows the allowlist protects you even when normalisation does not change a character. I expect each to raise `ToolError`; the test uses `Exception` to stay loose. Tighten it in the lab.
- The order is OWASP's: same policy before validation, validate the representation that will be used, do not decode again afterwards. ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html))
- NFKC "can erase meaningful distinctions". If you need to tell compatibility forms apart, choose NFC. This is a decision, not a default. ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html))
- For case-insensitive file systems, do not compare lowercased strings. Compare resolved real paths, or use `samefile()`. Not verified for macOS or Windows defaults, so test on yours. ([PYOSPATH](https://docs.python.org/3/library/os.path.html))

### Part 14 — scanners in the commit loop (learning prototype, shell and YAML) (added 2026-11, deepening)

```bash
pip install bandit pre-commit
bandit -r .                       # run on Part 1's vulnerable server.py
gitleaks git -v .                 # scan git history
gitleaks dir -v .                 # scan the working files
pre-commit install
pre-commit run --all-files
```

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2          # example version from the README; run `pre-commit autoupdate`
    hooks:
      - id: gitleaks
```

Not run by the content team — you will run and verify it in the lab.

- Commands and file layout are from the tools' own docs. ([BANDIT](https://bandit.readthedocs.io/en/latest/start.html), [GITLEAKS](https://github.com/gitleaks/gitleaks), [PRECOMMIT](https://pre-commit.com/))
- `rev: v8.24.2` is the version shown on the gitleaks page. It may be out of date. gitleaks is a Go program; its install methods were not read, so this lesson does not give one. Look at its README.
- **The exercise:** run `bandit -r .` on Part 1. Expect a finding on the `shell=True` line (B602). Whether it flags the `API_KEY` line (B105) is a question: B105 lists names such as password, pass, passwd, pwd, secret and token, and `API_KEY` is not among them. Write down what bandit found and what it missed. Then fix the missed fault by test, not by scanner. ([B602](https://bandit.readthedocs.io/en/latest/plugins/b602_subprocess_popen_with_shell_equals_true.html), [B105](https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html))
- If you want to commit a fake test key on purpose, a hook may block you. `SKIP=gitleaks git commit -m "..."` skips it once. Do not skip for a real key.
- A scanner passing is not a fix. It is a safety net. ([B105](https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html))

### Part 15 — a per-caller rate limit and a per-tool scope check (learning prototype, provisional API) (added 2026-11, deepening)

```python
import time

from mcp import MCPError
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.mcpserver.exceptions import ToolError

RATE_LIMITED = 2   # our own code: MCP defines none, as with SERVER_BUSY in the docs


def per_caller_limit(capacity: int, per_seconds: float):
    buckets: dict[str, tuple[float, float]] = {}    # key -> (tokens, last time)

    async def middleware(ctx, call_next):
        if ctx.method != "tools/call":
            return await call_next(ctx)
        token = get_access_token()
        key = token.client_id if token else "anonymous"
        now = time.monotonic()
        tokens, last = buckets.get(key, (float(capacity), now))
        tokens = min(float(capacity), tokens + (now - last) * capacity / per_seconds)
        if tokens < 1:
            buckets[key] = (tokens, now)
            raise MCPError(code=RATE_LIMITED, message="Too many calls. Wait and retry.")
        buckets[key] = (tokens - 1, now)
        return await call_next(ctx)

    return middleware


def require_scope(scope: str) -> None:
    token = get_access_token()          # None over stdio and in the in-memory Client
    if token is None or scope not in token.scopes:
        raise ToolError(f"This tool needs the {scope!r} scope.")
```

```python
import pytest
from types import SimpleNamespace

from mcp import MCPError
from ratelimit import per_caller_limit   # save the first Part 15 block as ratelimit.py


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_third_call_in_the_window_is_refused():
    mw = per_caller_limit(capacity=2, per_seconds=60)
    async def ok(ctx):
        return "done"
    ctx = SimpleNamespace(method="tools/call")
    await mw(ctx, ok)
    await mw(ctx, ok)
    with pytest.raises(MCPError):
        await mw(ctx, ok)
```

Not run by the content team — you will run and verify it in the lab.

- The middleware shape (`async (ctx, call_next)`, `ctx.method != "tools/call"`, raise `MCPError`, own error code) follows the docs' concurrency-cap example. The **token bucket is the content team's own code**; the docs show no time-window limiter. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/))
- **Provisional API.** The middleware page says the signature and meaning may change in a 2.x minor release. Re-check after any `mcp` upgrade. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/))
- The per-caller key comes from `get_access_token().client_id`. On `stdio` the token is `None`, so every caller shares the key `"anonymous"`. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)) Write the test for both cases, as the brief advises. The test above uses a fake `ctx` and calls the middleware directly, so it runs with no HTTP server. With no request, `get_access_token()` should return `None` (the brief says so for stdio and the in-memory client). Confirm in the lab.
- `time.monotonic` is not in the brief. Limits of this sketch: state is in memory in one process, it is lost on restart, and the dictionary grows without bound for new keys. A refused call raises `MCPError`, which is forwarded verbatim, so the message holds no internals. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
- `require_scope` is the "read the scopes and refuse" hook the authorization page describes. There is no built-in per-tool scope declaration. It refuses on `None`, which is fail-closed; the cost is that the tool is unusable over `stdio`. Decide that on purpose. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)) The page shows `whoami` and `list_notes`; it has no per-tool refusal example, so `require_scope` is the content team's code.
- Scopes are not a substitute for downstream authorization. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

**What this prototype still does not do**

- It has no complete, deployed access control. Part 15 shows the hooks; a real HTTP server also needs a `TokenVerifier` and `AuthSettings`, described in section 3.18 and sketched in Part 15b.
- It does not connect to a validated address (Part 10) and does not cap subprocess output (section 3.15).
- It keeps the key in an environment variable, which OWASP says is "not recommended unless the other methods are not possible". ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) Part 16 shows the mounted-file alternative.
- It still starts a subprocess where a library would be safer. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

To check a server by hand, the Inspector from 5.3 still works: `uv run mcp dev server.py`. ([GH](https://github.com/modelcontextprotocol/python-sdk))

### Part 15b — an HTTP server with a token verifier and scopes (learning prototype, SDK example) (added 2026-11, deepening)

This is the SDK authorization page's first example. It is a sketch to read and run by hand, not a test. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/))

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

Not run by the content team — you will run and verify it in the lab.

Taken from the SDK page unchanged (line breaks as returned by the fetch tool). Source: [AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)

- `StaticTokenVerifier` implements the one method of the `TokenVerifier` protocol, `verify_token(token) -> AccessToken | None`. It looks the token up in a fixed dictionary. A real server would check a signature or ask the issuer. The fixed dictionary is only for learning. `"alice-token"` is a made-up value.
- `token_verifier=` and `auth=` go together. Pass only one and `MCPServer(...)` raises `ValueError`. `required_scopes=["notes:read"]` applies to every request.
- **The 401 path.** Per the page, no token, or a verifier that returns `None`, is rejected before any parsing or tool execution. The response is HTTP 401 with a `WWW-Authenticate` Bearer challenge that carries an `invalid_token` error and a `resource_metadata` URL. Your tool function never runs.
- **This path cannot be tested with the in-memory `Client`.** Authorization applies only to HTTP transports, and `stdio` never consults `token_verifier`. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/)) That the in-memory client therefore cannot exercise the 401 path is the content team's inference from that fact. To test 401 you need the server running over HTTP and a real request with no token, then one with a bad token, then one with `alice-token`. Do it by hand in the lab, and write down the status code you see.
- Per-tool rules still need your code: call `get_access_token()` and refuse (Part 15's `require_scope`). The page has no per-tool scope declaration.
- A fixed token map is not production authentication. How the HTTP server is started and the exact request headers are not covered here, because the brief does not show them.

### Part 16 — read the key from a mounted file, and prove it never leaks (learning prototype) (added 2026-11, deepening)

Replace `get_api_key` in the fixed `server.py` from Part 4. `ticket_status` stays as it is.

**Warning: this breaks two Part 6 tests until you update them.** Part 6 sets only `os.environ["TICKET_API_KEY"]`. After this swap, `get_api_key` reads `TICKET_API_KEY_FILE` instead, so with only the old variable set it raises `RuntimeError("TICKET_API_KEY_FILE is not set")`. What that does to each test:

- `test_good_calls_still_work` **fails**. The `ticket_status` call for `T-1001` hits the `RuntimeError`. It is not a `ToolError`, so the SDK masks it as a result with `is_error=True`, and `assert not status.is_error` breaks. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
- `test_key_never_reaches_the_model` still **passes, for the wrong reason**. The key file is never read, so the key can never appear. The test no longer proves anything about the key.

Fix: in both Part 6 tests, replace the line `os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"` with these steps. Add `tmp_path` and `monkeypatch` to the test's arguments.

```python
    key_file = tmp_path / "ticket_key"
    key_file.write_text("sk-test-FAKE123\n")
    monkeypatch.setenv("TICKET_API_KEY_FILE", str(key_file))
```

Not run by the content team — you will run and verify it in the lab.

Only that setup line changes. The assertions stay as they are. A shared fixture that does these three lines works too, and so does keeping Part 16 in a separate module. After the change, `test_good_calls_still_work` should pass again, and `test_key_never_reaches_the_model` now proves something, because the key is really read. (Content team's reasoning. `monkeypatch.setenv` and `Path.write_text` are not described in the brief; look them up in the lab.)

```python
def get_api_key() -> str:
    """Read the key from the file named by TICKET_API_KEY_FILE, on every call."""
    path = os.environ.get("TICKET_API_KEY_FILE")
    if not path:
        raise RuntimeError("TICKET_API_KEY_FILE is not set")
    try:
        key = Path(path).read_text().strip()
    except OSError:
        raise RuntimeError("the API key file cannot be read") from None
    if not key:
        raise RuntimeError("the API key file is empty")
    return key
```

```python
import logging

@pytest.mark.anyio
async def test_key_from_file_never_leaks(client, tmp_path, monkeypatch, caplog):
    key_file = tmp_path / "ticket_key"
    key_file.write_text("sk-test-FAKE123\n")
    monkeypatch.setenv("TICKET_API_KEY_FILE", str(key_file))
    with caplog.at_level(logging.INFO):
        result = await client.call_tool("ticket_status", {"ticket_id": "T-9999"})
    assert result.is_error is True
    assert "sk-test-FAKE123" not in result.content[0].text
    assert "sk-test-FAKE123" not in caplog.text
    assert "ConnectionError" in caplog.text      # something was logged, so an empty log cannot pass


def test_rotation_and_bad_files(tmp_path, monkeypatch):
    key_file = tmp_path / "ticket_key"
    monkeypatch.setenv("TICKET_API_KEY_FILE", str(key_file))
    key_file.write_text("old-FAKE\n")
    assert server.get_api_key() == "old-FAKE"
    key_file.write_text("new-FAKE\n")            # rotation: replaced file, no restart
    assert server.get_api_key() == "new-FAKE"
    key_file.write_text("\n")
    with pytest.raises(RuntimeError):
        server.get_api_key()
    monkeypatch.setenv("TICKET_API_KEY_FILE", str(tmp_path / "absent"))
    with pytest.raises(RuntimeError) as info:
        server.get_api_key()
    assert "absent" not in str(info.value)       # no path in the message
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the OWASP list of injection methods, which includes mounted volumes (fact 20). Choosing a mounted file over an environment variable is the content team's reading of OWASP's "not recommended unless the other methods are not possible". `Path` is already imported in `server.py` from Part 1; the tests go in `test_security.py`, which already imports `server`, `pytest` and `os`. Source for the list: [OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)

- `os.environ.get("TICKET_API_KEY_FILE")` gets a path, not the secret. The secret sits only in the file.
- The file is read inside the function, so each call sees the current file. That is what makes rotation work without a restart. (Content team's reasoning.)
- `.strip()` removes a trailing newline. An empty result is refused.
- `except OSError` turns any read failure into one fixed message. `from None` drops the original error from the traceback chain, so the server log does not carry the path text either. All three messages are `RuntimeError`, so if one escapes a tool the SDK masks it and the model sees only `Error executing tool ticket_status`. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
- The first test sets a fake key and checks two places: the tool result and the captured log. The last assertion proves the log is not empty.
- **Not in the brief:** `Path.read_text`, `Path.write_text`, `monkeypatch.setenv`, `caplog.at_level` and `caplog.text`. The brief names `caplog` but shows no usage, and says nothing about the others. Look each up in the Python and pytest docs in the lab. (The lab's Step 8 already asks you to look up `caplog`.)
- To prove the first test can fail, temporarily change the `logger.error` line in `ticket_status` to log `exc` itself. The key then appears in the log and the test fails.
- This does not make the secret safe by itself. File permissions are not covered by any source in the brief. Who mounts the file, expiry, revocation at the source and audit of access are platform matters; section 3.19b gives what OWASP says about the last three.

---

## 6. Real-world use

A production tool keeps the same four layers. The differences are in what surrounds them.

**Validation inside the tool is the second line of defence, not the only one**

OWASP says to "Implement authorization in downstream systems rather than relying on an LLM". ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)) **Authorization** means deciding whether this caller may do this action. So the real permission check belongs in the system behind the tool: the ticket API decides whether this user may see this ticket. The tool's own checks catch what slips through. Later topics add the outer layers: least privilege in 10.3, sandboxing in 10.5 and human approval in 10.6. Do not treat input checks as enough. (Content team's advice.)

**Narrow tools**

Production servers avoid open-ended tools. A dedicated file-writing tool is preferred over a general shell-command tool. Each tool has the minimum functionality and the minimum permissions. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

**Secrets**

Keys stay out of source code and logs, and they are rotated regularly. OWASP lists three ways to inject them (mounted volumes, fetching from a secret store, environment variables) and says environment variables are not recommended unless the other methods are not possible. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) Production teams that follow that advice usually use a mounted file or a secret manager. That "usually" is the content team's reading, not a statistic from a source.

**The spec's server duties**

All four apply: validate all tool inputs, implement proper access controls, rate limit tool invocations, sanitize tool outputs. To **rate limit** is to cap how many calls a caller may make in a period. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**What the client side is expected to do**

The spec says clients SHOULD prompt for confirmation on sensitive operations, show tool inputs to the user before calling, validate tool results before passing them to the model, implement timeouts, and log tool usage for audit. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) These are SHOULD, not MUST. A server author cannot assume every client does them.

**MCP-specific review items**

When the thing under review is a whole MCP server, add these to the checklist from section 4.

| Item | What to check | Source |
|---|---|---|
| Local transport | A local server runs with the client's privileges. It SHOULD use the `stdio` transport to limit access to the MCP client. If it uses HTTP, it should require an authorization token or use restricted inter-process communication. | [SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) |
| Token passthrough | A **token** is a credential a client sends to prove who it is. Token passthrough is an anti-pattern: accepting a client's token without checking it was issued to this server, then passing it to a downstream API. "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." The risks include: security controls are circumvented, audit trails break, trust boundaries blur, and future compatibility is at risk. | [SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) |
| Scopes | A **scope** is a named permission inside a token. Avoid wildcard or catch-all scopes such as `*`, `all` or `full-access`. Start with a minimal set. Do not treat the scopes a token claims as sufficient without the server's own authorization logic. | [SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) |
| State handles | A **handle** is an ID a tool returns so that a later call can refer to the same piece of server-side state. The one MUST NOT: a server MUST NOT treat possession of a handle as authentication. The rest is softer. Servers SHOULD use secure, non-deterministic handles from a secure random number generator, and SHOULD bind state to the user on the server side, for example keyed as `<user_id>:<handle>` with the user ID taken from the verified token, not from the client. Expiring handles "can also reduce the risk": a risk reducer, not a requirement. The spec's section on this is non-normative ("should"). For authenticated servers it says to check the caller's authorization against the handle on every call. It ties sufficient entropy (for example a UUIDv4) and a bounded lifetime to unauthenticated servers only, where the handle is necessarily a bearer token. | [SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) |
| Sensitive parameters in headers | Servers SHOULD NOT mark sensitive parameters (passwords, API keys, tokens, personal data) with `x-mcp-header`, because header values are visible to network intermediaries. | [SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) |
| Annotations | Clients MUST treat tool `annotations` as untrusted unless they come from trusted servers. For the server author: a hint is not a control. Enforce the rule in code. | [SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) |

**Tools that fetch URLs**

If a tool fetches a URL that the caller supplies, an attacker can aim it at an internal address. This is **server-side request forgery (SSRF)**: making a server send a request the attacker could not send directly. The MCP security guide lists ranges to block, including `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16` (cloud metadata), `fc00::/7` and `fe80::/10`. It warns against writing the IP check by hand, because attackers use encoding tricks (octal, hex, IPv4-mapped IPv6). It also says to validate redirect targets and beware DNS rebinding, where the address changes between the check and the use. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)) That section of the guide is written for MCP clients. Applying it to a server tool that fetches URLs is the content team's reading. The main lesson server has no URL-fetching tool. Section 3.13 and Part 10 (added 2026-11, deepening) show how to build and test the defence if yours does.

**Rate limiting and access control in production (added 2026-11, deepening)**

The spec says a server MUST do both. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) In practice:

- Put the rate limit on a per-caller key and a time window, not only a global concurrency cap. The SDK's example is only a concurrency cap. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/)) Part 15 is a prototype of the missing piece.
- Over HTTP, let `TokenVerifier` and `required_scopes` refuse bad tokens before any tool runs (401 with `WWW-Authenticate`). Use `get_access_token()` inside a tool for per-tool rules. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/))
- Over `stdio`, authorization is not consulted and the token is `None`. A local `stdio` server relies on the process boundary instead, which is why the guide advises `stdio` for local servers. ([AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/), [SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- Do not accept tokens that were not issued for your server, and keep scopes minimal. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- OWASP also lists quotas and resource allocation management for unbounded consumption. ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/))

**Scanning in the delivery loop (added 2026-11, deepening)**

Teams run a secret scanner and a static analyser at two points: in a pre-commit hook for the earliest feedback, and over the whole repository including git history. gitleaks scans history with `gitleaks git` and files with `gitleaks dir`. Bandit reads Python for issues such as `shell=True`. ([GITLEAKS](https://github.com/gitleaks/gitleaks), [BANDIT](https://bandit.readthedocs.io/en/latest/start.html)) That CI wiring is not researched here (see topics 13.x). If a scan finds a real key, rotate it: OWASP says a restart does not revoke a stolen credential. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) That a deleted commit does not revoke a key either is the content team's reasoning, not a statement on that page: history can still hold the key.

**Secrets managers (added 2026-11, deepening)**

OWASP lists mounted volumes, a secret store and environment variables as injection methods, says environment variables are not recommended unless the other methods are not possible, and says to rotate regularly and never log secrets. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) The page does not say "prefer" for mounted files or secret managers; that ranking is the content team's reading. In practice that gives a short routine, which is the content team's reasoning built on those facts:

1. The platform mounts the secret as a file. The tool reads the path from configuration and reads the file at call time (section 3.19, Part 16). If you use a sidecar, it fetches the secret from the secret manager and writes the shared file, then exits (section 3.19b).
2. To rotate, the operator replaces the file and revokes the old key at its source. A restart alone does not revoke a stolen credential. Where possible, give secrets an expiry, or use dynamic secrets with a short lease (section 3.19b).
3. The tool's tests prove the key reaches neither the result nor the log (Part 16).
4. A scan (section 3.17) watches for keys that slip into the repository.
5. Secret access is audited: who asked, for what system and role, whether it was approved, when it was used, and any attempt to reuse an expired secret. The audit log must resist tampering and carry correct timestamps (section 3.19b).

What the brief did not verify: file permissions for mounted secrets, and every product (Secrets Manager, Vault, KMS). Topic 13.7 (deploying an agent service: configuration, secrets, health checks, rollback) picks up the platform side.

**Proving the masking**

In production you want evidence for both halves of a safe error: the client saw a generic message, and the server log holds the detail. The SDK docs point to pytest's `caplog` for reading server logs in a test. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Input checks do not grant or deny authority.** A perfectly validated tool that holds an all-powerful key is still dangerous. Authorization belongs downstream. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- **An allowlist can be too strict.** Ours refuses upper-case names and spaces. Real files may have them. Loosening the list is a decision to make carefully, one character at a time. (Content team's judgement.)
- **`resolve()` is not a full guarantee.** With `strict=False`, a part of the path that does not exist is appended unchecked. ([PATHLIB](https://docs.python.org/3/library/pathlib.html)) Behaviour on Windows may differ. Test on the target system.
- **The path function is ours.** No official source in the brief gives a complete safe-path function. Treat `safe_path` as a learning prototype.
- **The SDK masks only uncaught exceptions.** `ToolError` and `MCPError` messages are passed on as written. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))
- **Generic errors cost usability.** OWASP's example message is "An error occur, please retry". ([OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html)) A model cannot self-correct from that. The spec wants actionable feedback. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) The balance: be specific about what the caller did wrong, and silent about the server's insides. (Content team's judgement.)
- **Tests prove only the attacks you thought of.** Three payloads passing does not mean no payload works.
- **Names are moving.** The SDK is on 2.x. Older material uses `FastMCP` and a different test helper. Check which line your 5.3 server uses before copying code. ([PYPI](https://pypi.org/project/mcp/))

**Limits of the deepening material (added 2026-11, deepening)**

- **`--` is not universal and does not validate.** It works only for programs that support it, and for curl OWASP says it "does not prevent additional transfers". ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))
- **`O_NOFOLLOW` guards only the last name.** Earlier symlinks are still followed. It is Linux-documented, may be missing from the C library, and `dir_fd` support must be checked. The Part 8 test is a deterministic stand-in, not a race proof. ([MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html), [PYOS](https://docs.python.org/3/library/os.html))
- **`realpath` and `resolve` with `strict=False`** append missing parts unchecked. `ALLOW_MISSING` and `ALL_BUT_LAST` exist only from Python 3.15. ([PYOSPATH](https://docs.python.org/3/library/os.path.html))
- **Placeholders bind values, not names.** Names need a fixed menu. NoSQL injection could not be verified from an official source. ([SQLITE](https://docs.python.org/3/library/sqlite3.html))
- **An IP check is a block-list.** OWASP calls it "not an impenetrable wall", and it does not stop DNS rebinding unless you connect to the validated address. `is_global` and `is_private` changed in Python 3.13, so results depend on the version. ([OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html), [IPADDR](https://docs.python.org/3/library/ipaddress.html))
- **Schema constraints cover syntax only**, and `max_length` and `pattern` are not shown as supported in tool parameters on the pages read. Prove by test. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/v2/servers/tools/))
- **Normalisation can erase distinctions** (NFKC), and it is not sanitization. ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html))
- **Scanners find known patterns only.** B105 is noisy and may miss names it does not list. ([B105](https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html))
- **Middleware is provisional**, and the SDK's example is a concurrency cap, not a rate limit. `get_access_token()` is `None` on `stdio`. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/), [AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/))
- **`resource.setrlimit` is Unix only**, and its docs carry no subprocess guidance. ([RESOURCE](https://docs.python.org/3/library/resource.html))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| A library call instead of a subprocess | Removes command injection as a class. OWASP's Option 1. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)) | A library may not exist for the job. | Established |
| `shell=True` with `shlex.quote()` | Keeps shell features such as pipes. This is the escaping approach of OWASP's Option 2, which this lesson prefers not to rely on. | The docs say quoting works "on some platforms". One missed value reopens the hole. ([SUBP](https://docs.python.org/3/library/subprocess.html)) | Established, but not preferred |
| An allowlist of fixed commands | The caller picks from a short menu; your code holds the real command. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)) | Less flexible. That is the point. | Established |
| A secret manager or mounted secret file | Keeps keys out of the environment and the code. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)) | More setup. New failure modes: a missing, empty or unreadable file, and a key read once at start-up that rotation does not reach (Part 16). OWASP's lifecycle, dynamic-secret, sidecar and audit points are in section 3.19b. File permissions and named products were not verified here (see 13.7). | Established |
| Let every exception escape and rely on SDK masking | Nothing leaks, with no code. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) | The model gets no guidance and cannot recover. | Emerging (SDK behaviour) |
| Sandboxing the whole server (topic 10.5) | Limits the damage when a check is missed. | Does not fix the fault. Use both. | Covered in 10.5 |

**When not to use these techniques alone**

- When the tool is open-ended by design, such as "run any command". Validation cannot make it safe. Remove it or replace it with narrow tools. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- When the real question is "may this user do this?". That is authorization, and it belongs in the downstream system. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- When you are tempted to write your own IP-address check for a URL tool. The MCP guide says to avoid doing that by hand. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

---

## 8. Common mistakes

**1. Trusting the schema as a security check**

- *How to spot it:* the argument is typed `str` and goes straight into `open(`, a command or a URL.
- *How to fix it:* add value rules in your code: a length limit, an allowlist, a containment check. The SDK page credits the schema only with rejecting bad argument types ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)). That value rules need your own code is the content team's reasoning, backed by the spec's "Servers MUST validate all tool inputs" ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)).

**2. Cleaning bad input instead of refusing it**

- *How to spot it:* code such as `name.replace("../", "")`, or a list of forbidden strings.
- *How to fix it:* accept only known good values and refuse the rest. Do not sanitize the data. ([OWASP-PATH](https://community.owasp.org/attacks/Path_Traversal))

**3. `shell=True` with a built string**

- *How to spot it:* search for `shell=True`, and for `subprocess.run(f"` or a command joined with `+`.
- *How to fix it:* pass a list, leave `shell` at `False`, and fix the program name in code. Better: use a library and no subprocess. ([SUBP](https://docs.python.org/3/library/subprocess.html), [OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

**4. No timeout, and no check that the command worked**

- *How to spot it:* `subprocess.run(...)` with neither `timeout=` nor `check=True`. The tool reports success whatever happened.
- *How to fix it:* add both, and catch `TimeoutExpired` and `CalledProcessError`. ([SUBP](https://docs.python.org/3/library/subprocess.html))

**5. Joining a path without resolving it**

- *How to spot it:* `open(BASE / name)` with nothing between the join and the open. A test with `../` or an absolute path reads a file outside the folder.
- *How to fix it:* resolve the joined path, resolve the base, then check `is_relative_to`. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))

**6. Checking containment before resolving**

- *How to spot it:* `(BASE / name).is_relative_to(BASE)` with no `resolve()`. It returns `True` for `attachments/../secret.txt`, because the check is string-based and does not treat `..` specially.
- *How to fix it:* call `resolve()` on both paths first. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))

**7. Forgetting symlinks**

- *How to spot it:* the tests cover `../` but no test places a link inside the folder that points outside.
- *How to fix it:* `resolve()` follows symlinks, so the resolved-path check already catches them. Add the test to prove it. ([PATHLIB](https://docs.python.org/3/library/pathlib.html))

**8. A secret in the source file**

- *How to spot it:* a string literal that looks like a key, assigned to a name such as `API_KEY` or `TOKEN`.
- *How to fix it:* load it from outside the code. Rotate the old key, because it has already been exposed; a restart does not revoke it. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))

**9. A secret in the log**

- *How to spot it:* a `logger` call that takes a key, a header, or a whole exception from another system. Set a fake key and search the log output for it.
- *How to fix it:* log what happened and for which ID, never the secret. Log the exception type when its text might carry a secret. ([OWASP-SECRETS](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html))

**10. Exception text copied into a model-facing message**

- *How to spot it:* `raise ToolError(str(exc))`, `raise ToolError(f"... {exc}")`, or the same inside an `MCPError`.
- *How to fix it:* write the message yourself. Log the detail on the server. Remember that `MCPError` is forwarded verbatim. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/), [OWASP-ERR](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html))

**11. Returning an error string**

- *How to spot it:* `return "Error: ..."` or `return f"Error: {exc}"`. In a test, `result.is_error` is not `True` for a failed call.
- *How to fix it:* raise `ToolError`. ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/))

**12. An error message so generic the model cannot recover**

- *How to spot it:* every failure says "Something went wrong", and the model repeats the same call.
- *How to fix it:* say what the caller did wrong and what a valid value looks like. Stay silent about the server's insides. ([SPEC](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**13. A test that only checks `is_error`**

- *How to spot it:* the test has one assertion. It would pass even if the command ran and then the tool raised an error.
- *How to fix it:* also assert that the harm did not happen: the marker file does not exist, the outside text is not in the result. (Content team's advice.)

**14. A security test that never failed**

- *How to spot it:* the test was written after the fix and was never run against the old code.
- *How to fix it:* run it against the vulnerable version first and watch it fail. (Content team's advice.)

**15. Testing against real files or real keys**

- *How to spot it:* a test reads `/etc/passwd`, writes in your home folder, or uses a live key.
- *How to fix it:* use `tmp_path`, a harmless marker file and a fake key such as `sk-test-FAKE123`. (Content team's advice.)

**16. An open-ended tool**

- *How to spot it:* a tool whose argument is a whole command, a whole path or a whole URL.
- *How to fix it:* replace it with narrow tools that each do one job. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

**17. Stopping at input checks**

- *How to spot it:* the review ends with "inputs are validated" and says nothing about what the tool's key is allowed to do.
- *How to fix it:* put authorization in the downstream system, and add the outer guardrails from 10.3, 10.5 and 10.6. ([LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

**Mistakes from the deepening material (added 2026-11, deepening)**

**18. Thinking the list form stops all injection**

- *How to spot it:* `subprocess.run(["prog", value])` where `value` is caller text that may begin with `-`. A test with `--help` shows option output.
- *How to fix it:* add `--` where the program supports it, refuse a leading `-` where it does not, and validate the value. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

**19. Trusting `--` to validate**

- *How to spot it:* `--` is the only defence for a program like curl.
- *How to fix it:* OWASP says it does not prevent additional transfers. Validate one URL per argument and add SSRF protection. ([OWASP-CMD](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html))

**20. Check, then open**

- *How to spot it:* code that tests a path or permission, then opens it later. A symlink swapped between the two steps defeats it.
- *How to fix it:* open once (`O_NOFOLLOW`, `dir_fd`), read from the descriptor, handle errors EAFP-style. Remember `O_NOFOLLOW` guards only the last name. ([PYOS](https://docs.python.org/3/library/os.html), [MAN-OPEN](https://man7.org/linux/man-pages/man2/open.2.html))

**21. Containment with `startswith`**

- *How to spot it:* `str(target).startswith(str(base))`. It accepts `/data-evil` when the base is `/data`.
- *How to fix it:* `resolve()` then `is_relative_to`, or `os.path.commonpath`. ([PYOSPATH](https://docs.python.org/3/library/os.path.html))

**22. Building SQL with formatting**

- *How to spot it:* `%`, `.format` or an f-string putting a caller value into a statement. Test with `' OR 1=1 --`.
- *How to fix it:* use `?` or `:name` placeholders. For a column or table name, map a menu key to an identifier you wrote. ([SQLITE](https://docs.python.org/3/library/sqlite3.html))

**23. A hand-rolled IP string check for URLs**

- *How to spot it:* `startswith("127.")` or a regex on the host. It misses decimal, octal, hex and IPv4-mapped forms.
- *How to fix it:* allowlist the host, resolve it, parse each address with `ipaddress`, unwrap `ipv4_mapped`, and connect to the validated address with redirects off. Pin the Python version. ([SECBP](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [OWASP-SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html), [IPADDR](https://docs.python.org/3/library/ipaddress.html))

**24. Assuming a schema constraint is enforced without a test**

- *How to spot it:* `Field(max_length=..., pattern=...)` with no test that sends a bad value.
- *How to fix it:* add a test (Part 11). If the value gets through, enforce the rule in code. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/v2/servers/tools/))

**25. No size cap**

- *How to spot it:* `f.read()` with no limit, or a subprocess with no `timeout`. A large file in `tmp_path` makes the result huge.
- *How to fix it:* cap the read and the output, mark truncation, add `timeout`. ([LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/))

**26. Validating one string and using another**

- *How to spot it:* the check runs on the raw input, and the open runs on a normalised or decoded copy.
- *How to fix it:* normalise first, validate that value, use that same value. ([OWASP-INPUT](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html))

**27. Treating a scanner as proof**

- *How to spot it:* "bandit is clean" ends the review. Bandit's B105 may not flag `API_KEY` at all.
- *How to fix it:* keep the regression tests. Record what the scanner missed. ([B105](https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html))

**28. Calling a concurrency cap a rate limit**

- *How to spot it:* middleware that counts calls in progress but has no per-caller key or time window.
- *How to fix it:* add a key (for example `client_id`) and a window (Part 15). Test the `stdio` case, where the token is `None`. Re-check after SDK upgrades because middleware is provisional. ([MW](https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/), [AUTH](https://py.sdk.modelcontextprotocol.io/v2/run/authorization/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A tool does `open(BASE / name)`. Explain two different inputs that make it read a file outside `BASE`, and why each one works. Then explain the fix in order: what do you resolve, what do you check, and why does the check give a wrong answer if you skip the resolve step? Where do symlinks fit in?
2. The same `;` character is dangerous in `subprocess.run(f"gzip {name}", shell=True)` and harmless in `subprocess.run(["gzip", name])`. Explain why, using the word "shell". Then name OWASP's three defence options against command injection (Option 1, Option 2, Option 3 with its two layers), and say which option and layer the list form is and which layer holds the allowlist regex and `--`.
3. A tool catches an exception from an internal API. Compare four things it could do next: `return f"Error: {exc}"`, `raise ToolError(str(exc))`, `raise ToolError("a message you wrote")`, and letting the exception escape. For each, say what the model sees and what could leak. Then describe a test that proves a fake key reaches neither the model nor the log, and say why that test must fail on the old code.

**Extra prompts (added 2026-11, deepening)**

4. A tool runs `subprocess.run(["gzip", value])` with no shell. Explain how a caller can still do harm, what `--` does and what it does not do, and what second check you add. Then explain why the Part 3 tool was not exposed to this.
5. Explain TOCTOU in your own words using `safe_path` followed by `open`. What does opening once with `O_NOFOLLOW` and `dir_fd` change, what does `O_NOFOLLOW` not protect, and why is the Part 8 test only a stand-in for a real race?
6. A URL tool must fetch from `tickets.example.com`. Describe the gates in order (scheme, host, resolution, address check, connection, redirects). Say what DNS rebinding is and which step defeats it. Then say why the Python version matters for the test.
7. Name three things a schema (`Annotated`, `Field`, `Literal`) can enforce and three things it cannot. For a rate limit on an MCP server, say why the SDK's docs example is not enough and what key and window you would add.

---

## 10. Sources

All taken from this topic's `resources.md`.

- MCP specification: Tools (Error Handling, Security Considerations) — https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- MCP Security Best Practices — https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
- MCP Python SDK: Handling errors — https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/
- MCP Python SDK: Testing — https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Python docs: `subprocess` — https://docs.python.org/3/library/subprocess.html
- Python docs: `pathlib` — https://docs.python.org/3/library/pathlib.html
- OWASP OS Command Injection Defense Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
- OWASP Path Traversal — https://community.owasp.org/attacks/Path_Traversal
- OWASP Secrets Management Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- OWASP Error Handling Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
- OWASP LLM06 Excessive Agency — https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
- MCP Python SDK on GitHub — https://github.com/modelcontextprotocol/python-sdk
- `mcp` package on PyPI — https://pypi.org/project/mcp/
- OWASP SSRF Prevention Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html (added 2026-11, deepening)
- OWASP Input Validation Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- OWASP Query Parameterization Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html
- OWASP LLM10 Unbounded Consumption — https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
- Python docs: `os` — https://docs.python.org/3/library/os.html
- Python docs: `os.path` — https://docs.python.org/3/library/os.path.html
- Python docs: `ipaddress` — https://docs.python.org/3/library/ipaddress.html
- Python docs: `sqlite3` — https://docs.python.org/3/library/sqlite3.html
- Python docs: `resource` — https://docs.python.org/3/library/resource.html
- Python docs: `unicodedata` — https://docs.python.org/3/library/unicodedata.html
- Linux `open(2)` man page — https://man7.org/linux/man-pages/man2/open.2.html
- Unicode UTS #39 — https://www.unicode.org/reports/tr39/
- Pydantic Fields — https://pydantic.dev/docs/validation/latest/concepts/fields/
- MCP Python SDK: Tools — https://py.sdk.modelcontextprotocol.io/v2/servers/tools/
- MCP Python SDK: Middleware — https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/
- MCP Python SDK: Authorization — https://py.sdk.modelcontextprotocol.io/v2/run/authorization/
- gitleaks — https://github.com/gitleaks/gitleaks
- pre-commit — https://pre-commit.com/
- Bandit — https://bandit.readthedocs.io/en/latest/start.html , B602 https://bandit.readthedocs.io/en/latest/plugins/b602_subprocess_popen_with_shell_equals_true.html , B105 https://bandit.readthedocs.io/en/latest/plugins/b105_hardcoded_password_string.html
- Semgrep — https://docs.semgrep.dev/getting-started/quickstart , https://docs.semgrep.dev/getting-started/cli

The brief read these pages through a tool that returns a processed summary, not the raw page. Quoted phrases come from that summary.

**Confirmed in the brief**

- The `ToolError` text format is confirmed by the handling-errors page: the tool name is prefixed, for example `Error executing tool get_author: No book titled 'Nothing' in the catalog.` ([PYERR](https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/)) The tests still use `in` and `not in` checks on error text, so they do not break if the wording changes.

**Not verified in the brief — check in the lab before relying on it**

- The samples were executed once by code-check.md (see the last bullet); later edits to Parts 10, 11, 13 and 15 were not re-run. Run every block yourself in the lab.
- `safe_path` is the content team's own function. No official source gives a complete safe path join. Its behaviour on Windows is not checked.
- The value of `is_error` on a successful result is not shown in the brief. The tests use `assert not result.is_error` for that reason.
- `caplog` usage is shown in Part 16 but is not described in the brief; confirm it in the pytest docs.
- `os.symlink` and `Path.symlink_to` are not described in the brief. Part 8 uses `os.symlink`, and lab Step 7 asks you to look up `Path.symlink_to`. Confirm both in the lab.
- The `\N{...}` Unicode-name escapes in Part 13 are not described in the brief. Confirm in the lab that the three names give the intended characters.
- `gzip` is the content team's choice of program. Its behaviour and options have no source in the brief. Whether it is installed on your machine is not checked.
- The wording of Python's own exception messages (for example, whether a missing-file error includes the path) is not in the brief.
- The testing page does not state which SDK version it describes. It appears to be the 2.x line. The 1.x test helper was not opened.
- The minimum Python version differs between the SDK's GitHub page (3.11+) and PyPI (>=3.10).
- A no-subprocess way to compress a file is not in the brief, so OWASP's Option 1 (avoid OS commands) is described but not shown in code.
- Access control and rate limiting: the brief now has the SDK's middleware and `get_access_token` pages, so Part 15 shows them. The token bucket is the content team's own code. No official time-window limiter or per-tool access-control example exists in the brief. How a refused call surfaces to the caller is not stated on the authorization page. Middleware is provisional.
- Added in the deepening pass (2026-11-27), not verified: NoSQL injection and its mitigations (no official source opened); whether `gzip` honours `--`; Python-doc descriptions of `O_NOFOLLOW` and `O_DIRECTORY` (the `os` page was cut off, so meanings come from the Linux man page, and macOS/BSD behaviour was not opened); case-insensitive file-system defaults on macOS and Windows; the OWASP SQL page says nothing on table or column names; Semgrep `--config` and registry packs; gitleaks install methods and current versions of Bandit, Semgrep and gitleaks; Bandit `# nosec`; `max_length` and `pattern` in tool parameters; any official way to cap subprocess output; Secrets Manager, Vault and KMS; `os.close`, `os.fdopen`, `os.symlink`, `os.O_RDONLY`, `time.monotonic`, `urlsplit`, `socket.getaddrinfo`, `sqlite3.connect`, `fetchall` (used in code, not described in the brief).
- Added 2026-12-01 (not verified): the Part 16 code and tests, and everything said in section 3.19 about mounted files beyond OWASP's list of injection methods (file permissions in particular). The `escapeshellcmd()` and `escapeshellarg()` wording in section 3.9 was re-checked against the OWASP page on 2026-12-01 and is no longer in this list. The section 3.19b lifecycle, sidecar and audit text is sourced to the OWASP page; two audit wordings ("who requested", "when used") came from a reviewer and should be checked on the page. `Path.read_text`, `Path.write_text`, `monkeypatch.setenv`, `caplog.at_level` and `caplog.text` are used but not described in the brief.
- Code-check note (2026-11-27): `code-check.md` ran the original lesson samples with no real defect found. A second run on 2026-11-27 (Python 3.12.13, `mcp` 2.3.0, macOS) executed all 38 deepening blocks, including Parts 7 to 15. Parts 11 and 15 failed as written (Part 11 had no client fixture; Part 15's test had missing imports) and were then corrected. The corrected text, and the later edits in Parts 10 and 13, have not been re-run. The 2026-12-01 pass had no way to run code, so Parts 7 to 15, lab Steps 10 to 19, solution Part C and the new Part 16 are all still unrun. Re-run code-check on them before relying on them. The "Not run by the content team" line under each sample means that: you will run the current text in the lab.
- Not opened by the brief: the MCP Authorization specification and community MCP-security lists such as an OWASP MCP Top 10.
