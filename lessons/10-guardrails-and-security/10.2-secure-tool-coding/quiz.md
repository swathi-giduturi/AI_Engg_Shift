# 10.2 Quiz — secure coding for tools

Ten questions, easy to hard, then eight more (questions 11 to 18, added 2026-11, deepening) on the deepening material. Answer in writing first, then check the answers at the end. Questions are based on `lesson.md`.

---

**1.** A tool argument is typed `name: str` and the SDK accepted the call. Does that prove the value is safe? Give one example value that is a valid `str` and still dangerous.

**2.** What is the difference between a blocklist and an allowlist? Which one does the lesson recommend, and what does OWASP say about trying to clean bad input?

**3.** In `subprocess.run`, what is the difference between passing `["gzip", name]` and passing `f"gzip {name}"` with `shell=True`? Why is `;` harmless in one and dangerous in the other?

**4.** `subprocess.run(["gzip", path])` has no `timeout` and no `check=True`. Name one thing that can go wrong with each omission.

**5.** `base / user_input` where `user_input` is `/etc/passwd`. What path comes out, and which documented `pathlib` behaviour causes it?

**6.** A reviewer writes `(BASE / name).is_relative_to(BASE)` and says "containment is checked". For `name = "../secret.txt"`, what does it return and why? What is the fix?

**7.** A tool catches an exception from an internal API and does `raise ToolError(f"Failed: {exc}")`. The exception text contains a URL and an API key. Does the SDK mask this? What exactly does the model see, and what two things should the code do instead?

**8.** Compare what the client receives in four cases: `raise ToolError("x")`, an uncaught `KeyError`, `raise MCPError(...)`, and `return "Error: x"`. For each, say whether `is_error` is true and whether the message is passed on.

**9.** You wrote a regression test for a path-traversal fix. It has one assertion: `result.is_error is True`. Give two reasons this is weak, and say what to add. Then say what you must do before trusting the test.

**10.** A server has perfectly validated inputs, but its single ticket key can read every customer's tickets. Why is that still a security finding? Name where the real permission check belongs, and name the three later topics that add the other guardrails.

**Added 2026-11, deepening**

**11.** A tool runs `subprocess.run(["gzip", value])` with no shell, and `value` comes from the caller. Explain how a caller can still do harm. What does `--` do, what does it not do, and what second check do you add?

**12.** A reviewer's containment check is `str(target).startswith(str(base))`. The base is `/data`. Give a path that passes the check and is not inside the base. Name two correct ways to test containment.

**13.** A query is `f"SELECT * FROM t WHERE owner = '{owner}'"`. The input is `' OR 1=1 --`. What happens, and what is the fix? A second tool lets the caller choose which column to sort by. Can a `?` placeholder carry the column name? What do you do instead?

**14.** A URL tool allows only the host `tickets.example.com`. Is that enough to stop SSRF? Explain DNS rebinding and say what the code must do to defend against it. Why does a test for `is_global` need the Python version pinned?

**15.** A tool parameter is declared `limit: Annotated[int, Field(ge=1, le=50)] = 10`. What does the SDK do with `limit=999`? A second parameter uses `Field(pattern=...)`. Can you rely on it being enforced? Say what a schema can check and what it cannot.

**16.** The MCP SDK docs show a middleware example for "rate limiting". What does that example actually limit, and what two things does a real per-caller rate limit need? What does `get_access_token()` return over `stdio`, and what follows for the rate limiter's key and for a scope check?

**17.** Explain TOCTOU using `safe_path(name)` followed by `open(target)`. What does opening once with `O_NOFOLLOW` and `dir_fd` change, and what does `O_NOFOLLOW` not protect? Why is a test with a symlink already in place only a stand-in for a real race?

**18.** `bandit -r .` is clean on your server. A teammate says "so the fixes are proven". Give two reasons that is wrong, and say what a scanner is good for. Then say what you do if `gitleaks` finds a real key in a commit.

---

## Answers

**1.** No. The schema proves only the type. `"../../etc/passwd"` is a valid `str`. Other examples: `"notes.txt; touch pwned"`, or an absolute path. Value rules (length, allowlist, containment) are your own code.

**2.** A blocklist names forbidden values ("no `../`") and attackers find a spelling you forgot. An allowlist names permitted values and refuses everything else. The lesson recommends the allowlist. OWASP says "only accepting known good – do not sanitize the data": refuse bad input, do not try to clean it.

**3.** The list form starts the program directly with no shell, so every character, including shell metacharacters, is passed as plain data inside one argument. With `shell=True`, a shell reads the whole string, and in it `;` ends one command and starts another, so an attacker's text becomes a second command. The shell is the difference.

**4.** Without `timeout`, a hung program blocks the tool for ever (with a timeout the child is killed and `TimeoutExpired` is raised). Without `check=True`, a failed program still lets the tool return success, because a non-zero exit does not raise `CalledProcessError`.

**5.** `/etc/passwd`. A path segment that is absolute makes all previous segments ignored (`PurePath('/etc', '/usr', 'lib64')` gives `/usr/lib64`). So the `BASE` part is dropped.

**6.** It returns `True`. `is_relative_to` is string-based and does not treat `..` specially, so `attachments/../secret.txt` still looks like it starts with `attachments`. The fix: resolve both paths first, `target = (BASE.resolve() / name).resolve()`, then `target.is_relative_to(BASE.resolve())`.

**7.** No. `ToolError` messages are passed on as written, so the model sees the tool name plus your message, including the URL and key. Instead: write the message yourself (what went wrong and what to try next, nothing internal), and log the detail on the server, using the exception type rather than its text when the text might carry a secret.

**8.** `raise ToolError("x")`: `is_error` true, message (prefixed with the tool name) passed on. Uncaught `KeyError`: `is_error` true, only `Error executing tool <name>` sent, traceback logged on the server. `raise MCPError(...)`: not a tool result at all; the whole call fails with a JSON-RPC error, and the message is forwarded verbatim, not sanitized. `return "Error: x"`: `is_error` is false, so it looks like success, and it often carries raw exception text.

**9.** (a) It would pass even if the tool wrote or returned the outside file and then raised an error afterward. (b) It does not show that the harm was prevented. Add an assertion that the harm did not happen: the outside text is not in the result, or the planted file does not exist. Before trusting it, run it against the vulnerable or deliberately broken version and watch it fail; a security test that never failed proves nothing.

**10.** Input checks do not grant or deny authority. A tool with an all-powerful key is excessive permissions (OWASP LLM06). The real permission check belongs in the downstream system (the ticket API), not in the model. The outer guardrails come in 10.3 (least privilege), 10.5 (sandboxing) and 10.6 (human approval).

**Answers to questions 11 to 18 (added 2026-11, deepening)**

**11.** The list form removes shell injection, but a value that starts with `-` is still handed to the child program, which may parse it as an option. OWASP: "Every OS Command Injection is also an Argument Injection", and its example is `curl` showing `--help` output. `--` ends option parsing for programs that support it, so everything after it is plain data. It works only "for commands that support it" (check the manual), and it does not validate the value (for curl, OWASP says it "does not prevent additional transfers"). The second check: refuse values that start with `-` where `--` is unsupported or as a second layer, and validate the value itself (allowlist, containment).

**12.** `/data-evil/x.txt` starts with the text `/data` but is not inside `/data`. Correct tests: `resolve()` both paths and then `is_relative_to`, or `os.path.commonpath`. (The docs show `commonprefix(['/usr/lib', '/usr/local/lib'])` is `'/usr/l'`, a string-prefix result, while `commonpath` gives `'/usr'`.)

**13.** The statement becomes `... WHERE owner = '' OR 1=1 --'`, which matches every row. The fix: a placeholder, `cur.execute("... WHERE owner = ?", (owner,))`, so the database treats the text as data. No, a placeholder binds a value, not a name. Let the caller pick a key from a fixed menu and map it to a column text you wrote (`{"title": "title", "author": "author"}`), refusing any other key before any SQL runs. (The OWASP page read says nothing about names, so the menu is general practice.)

**14.** No. "Domain allowlisting alone does not prevent DNS rebinding": the name can point to a safe address when you check and to an internal one when you connect. The code must resolve the host, check every returned address (`ipaddress`, `is_global`, unwrap IPv4-mapped IPv6), then connect only to the validated addresses, keep the original host name for the Host header, SNI and certificate verification, apply the same policy to retries, and disable redirects. Checking the DNS answer separately from the connection does not prevent rebinding. The Python version matters because `is_private` and `is_global` were changed in 3.13 to fix false positives and negatives, so results differ between versions.

**15.** The SDK enforces the bound before your function runs: `limit=999` comes back as a tool result with "Input should be less than or equal to 50", so the model can retry. Do not rely on `pattern` or `max_length` without a test: the pages the lesson read do not show them in tool parameters. Prove it with a test that sends a bad value (lab Step 15). A schema checks syntax: type, range, menu (`Literal`), required or optional. It cannot check semantics: that a path is inside the base folder, that a host is on your allowlist, or that the caller may see this record. Those stay in your code.

**16.** The docs' example is a concurrency cap: it refuses a new `tools/call` when `running >= limit` calls are in progress, with its own error code, and decrements in `finally`. It has no per-caller key and no time window. A real rate limit needs both: a key such as the token's `client_id` and a window (a token bucket or fixed window). Over `stdio`, `get_access_token()` returns `None` (as in the in-memory client), so all callers fall back to one shared key such as `"anonymous"`, and a scope check that requires a token fails closed and makes the tool unusable there. Decide that on purpose. The middleware API is also marked provisional, so re-check it after an `mcp` upgrade.

**17.** `safe_path` checks, and `open` uses the path later. In the gap, the file system can change, for example a file replaced by a symlink to somewhere else, so the check no longer describes what is opened. That is a time-of-check to time-of-use race. Opening the base folder once with `O_DIRECTORY` and then opening the file with `dir_fd` and `O_NOFOLLOW` removes the gap between check and open: you open once and read from the descriptor, handling failure EAFP-style. `O_NOFOLLOW` guards only the last name: symlinks in earlier components are still followed (Linux man page), so the allowlist that forbids `/` stays. A symlink already in place is deterministic and repeatable. A real race depends on exact timing, which a unit test cannot reliably reproduce, so the test shows the final link is refused, not that no race exists.

**18.** (a) A scanner finds known patterns only. Bandit's B105 lists names like password, secret and token; `API_KEY` is not on the list, and a path escape or an error message that leaks text is not a pattern it looks for. (b) Scanners give false positives and false negatives, so "clean" proves nothing about a fix. Regression tests prove the attacks you thought of. Scanners are a safety net: a pre-commit hook gives the earliest feedback, and `gitleaks git` scans history. If gitleaks finds a real key, rotate it. OWASP says a restart does not revoke a stolen credential. Deleting the commit does not revoke it either, but that half is the content team's reasoning, not an OWASP statement: anyone who already copied the key still holds a working one, so only rotation ends its use.
