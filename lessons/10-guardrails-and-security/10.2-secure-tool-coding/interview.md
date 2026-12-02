# 10.2 Interview questions — secure coding for tools

Five questions an interviewer may ask for an agent engineering role, followed by four senior-level questions (6 to 9, added 2026-11, deepening). They map to JD lines R5 (guardrails, least-privilege tool access) and P4 (application security and secure coding for autonomous systems).

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab and exercise as examples: "in my reports server I ..." is stronger than a general statement.

---

## Question 1 — A model can only send text to your tool. Why does tool code still need to be secure?

**A strong answer contains**

- A tool is where text becomes action: the arguments are written by the model, and the code opens a file, starts a program or calls an API with them.
- If the model was steered by prompt injection (10.1), the arguments are the attacker's text. So every argument is untrusted input.
- The schema proves the type, not that the value is harmless. `"../../etc/passwd"` is a valid string.
- The MCP spec says servers MUST validate all tool inputs, implement access controls, rate limit and sanitize outputs.
- A local MCP server runs with the client's privileges, so the stakes are real.

**A common weak answer**

"The model is trained to be safe, so it will not send bad input." This puts trust in the one component that can be steered. A strong candidate treats the model's output like any other untrusted user input.

---

## Question 2 — Review this tool: it does `open(BASE / name)`. Walk me through what is wrong and how you would fix and test it.

**A strong answer contains**

- Two inputs that escape: `../secret.txt` (goes up a folder) and an absolute path (an absolute segment makes earlier segments ignored).
- The fix in order: allowlist and length-limit the name, then resolve the joined path, resolve the base, and check `is_relative_to`. Resolve first because `is_relative_to` is string-based and ignores `..`.
- Symlinks: a link inside the folder can pass the allowlist and still point outside. `resolve()` follows it.
- The caller supplies only a file name. The code chooses the folder.
- The test: a temporary folder, a marker file outside, the attack sent, and two assertions: `is_error` is true and the marker text is not returned. Run it against the old code first and watch it fail.
- Honest limits: the function is your own, not from the docs; test on the target OS.

**A common weak answer**

"I would strip `../` from the name." This is cleaning, which OWASP warns against, and it misses absolute paths and symlinks. A second weak habit is to check `is_relative_to` without resolving first.

---

## Question 3 — When is it acceptable to start a subprocess from a tool, and how do you do it safely?

**A strong answer contains**

- OWASP's primary defences, as the page lists them: Option 1, avoid calling OS commands directly (use a library); Option 2, escape values added to OS commands, specific to each OS (the lesson prefers not to rely on this, which is why `shlex.quote` is a weaker choice); Option 3, parameterization together with input validation. Option 3 Layer 1 is parameterization (the list form, which keeps data separate from the command). Option 3 Layer 2 is input validation (an allowlist such as `^[a-z0-9]{3,10}$`, and `--`).
- In Python: list form, `shell` left at `False`, the program name fixed in code, a `timeout`, and `check=True` with `TimeoutExpired` and `CalledProcessError` handled.
- Why: with `shell=True` a shell reads the string, so metacharacters such as `;` become commands.
- `shlex.quote` is a weaker option: it works only "on some platforms" and one missed value reopens the hole.
- An open-ended `run_command(cmd)` tool cannot be made safe by validation. Replace it with narrow tools.
- The proof: a test that sends `name; touch marker` and asserts the marker file does not exist.

**A common weak answer**

"Use `shlex.quote` and keep `shell=True`." It sounds safe, but it keeps the shell in the path and depends on quoting being right every time. Another weak answer forgets the timeout and the exit status, so the tool reports success after a failure.

---

## Question 4 — How do you keep secrets and internal details out of a tool's results, errors and logs?

**A strong answer contains**

- Four places a secret can leak: source, logs, tool results, error messages.
- Keys come from outside the code (an environment variable in a prototype; a secret manager or mounted file in production, since OWASP rates env vars as second-best). Rotate an exposed key, because a restart does not revoke it.
- Never log a key. When an exception comes from another system, log its type, not its text, because the text may carry the key.
- Error messages: write the model-facing text yourself (what was wrong, what a valid value looks like) and log the detail on the server.
- SDK behaviour: `ToolError` text is passed on as written; an uncaught exception is masked to `Error executing tool <name>`; `MCPError` is forwarded verbatim; a returned error string looks like success.
- The proof: a fake key set in the environment, asserted absent from the result text and from `caplog`.

**A common weak answer**

"I catch the exception and return its message so the model can fix it." That hands internal URLs and keys to the model, and returns the error as a normal result. A second weak answer is "I let everything escape", which is safe but gives the model nothing to recover with.

---

## Question 5 — You have fixed five faults in a tool. How do you prove each fix, and what do you still not know?

**A strong answer contains**

- A regression test per fix: it sends the attack, then asserts the refusal (`is_error` true) and that the harm did not happen (marker file absent, outside text absent, key absent).
- Fail first on the old code, then pass on the fix. A test that never failed proves nothing. A mutation check (remove the resolve step, watch the test fail) shows the same thing.
- A good-calls test, so the fix did not make the tool useless.
- In-memory testing with the SDK's `Client`, a temporary folder, a marker file and a fake key. No model, no cost, no real data.
- What is still unknown: tests prove only the attacks you thought of. Input checks are one layer: real authorization belongs in the downstream system, and 10.3, 10.5 and 10.6 add least privilege, sandboxing and human approval. The prototype still lacks access control and rate limits.

**A common weak answer**

"I ran it by hand and it looked fine", or a single test with only an `is_error` assertion. An interviewer hears someone who cannot show that a fix works or that it will keep working.

---

# Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior target. A strong answer names mechanisms, limits and what you could not verify. Say what you would test, and be honest where a claim comes from the content team's reasoning and not from a source.

## Question 6 — Your tool starts a subprocess in list form with no shell. A reviewer says it is still injectable. Are they right? What else do you check about file access in the same tool?

**A strong answer contains**

- Yes, possibly. The list form removes shell injection, but a caller value that starts with `-` is still parsed as an option by the child program. OWASP: every OS command injection is also an argument injection; its curl example shows `--help` output, and its wget example shows how `escapeshellcmd()` "will still allow this extra parameter", so an attacker can add a second `--directory-prefix` and reach remote command execution. With `escapeshellarg()` (the page calls it "the safe approach") the injected text stays inside one quoted argument and the attack fails, but per Option 2 an attacker can still pass a single malicious argument.
- The defence: put `--` before untrusted values for programs that support it, refuse a leading `-` where they do not (and as a second layer), and validate the value itself. `--` is not universal and does not validate (for curl, it "does not prevent additional transfers").
- The test: send `--help` and `-o x` and assert refusal and that no program was started (use an injected fake runner).
- File access in the same tool: resolve then `is_relative_to` (not `startswith`, because `/data-evil` starts with `/data`); symlinks; and the gap between check and use (TOCTOU). The stronger shape is to open once, with `O_NOFOLLOW` and `dir_fd`, and read from the descriptor, EAFP-style. `O_NOFOLLOW` guards only the last name, so keep the allowlist that forbids `/`.
- Honesty: the race itself is hard to test. A symlink already in place is a deterministic stand-in, not proof. The flags are documented on the Linux man page. macOS and BSD behaviour was not checked, and the code is Unix only. Better still: remove the subprocess and use a library.

**A common weak answer**

"No, list form is safe because there is no shell." This misses argument injection. A second weak answer is "I check that the path starts with the base folder", which is the prefix trap, with no mention of symlinks or races.

---

## Question 7 — Design the check for a tool that fetches a URL the model supplies. Where does it stay weak?

**A strong answer contains**

- Start with what is known. If the destinations are known, take a host, not a whole URL, build the request on the server with a fixed scheme, port and path, and match the host exactly against an allowlist. Allow only http or https. Disable redirects.
- A domain allowlist alone does not prevent DNS rebinding. Resolve, check every returned A and AAAA address (with `ipaddress`, `is_global`, unwrapping IPv4-mapped IPv6), then connect only to the validated addresses, keeping the host name for the Host header, SNI and certificate checks. Apply the same to retries.
- For unknown destinations such as webhooks, an allowlist is impractical, so a block-list ("not an impenetrable wall") plus the same address checks. The MCP guide warns against hand-written IP checks, because of octal, hex and IPv4-mapped tricks, so parse with a library and never compare strings. Mention the decimal host form.
- Test with a fake resolver and IP literals (`127.0.0.1`, `169.254.169.254`, `::1`, `::ffff:127.0.0.1`), a mixed answer, an empty answer, and a positive case. Never call a real internal host. Pin the Python version, because `is_global` changed in 3.13.
- Where it stays weak: a check that returns addresses without a connection step does not stop rebinding. A block-list can miss ranges. The MCP guide's SSRF section is written for clients, and applying it to a server tool is a reading, not a quote. The best control is a fixed host allowlist plus network-level egress rules (10.5).

**A common weak answer**

"Block `localhost` and `127.0.0.1`." That misses the metadata address, IPv6, IPv4-mapped forms, decimal forms, redirects and rebinding. Another weak answer claims the problem is solved after a resolve-then-check that connects by name.

---

## Question 8 — The MCP spec says a server MUST rate limit and implement access controls. Show how you would do that in the Python SDK, and where it breaks.

**A strong answer contains**

- Middleware (`async (ctx, call_next)`), registered with `MCPServer(name, middleware=[...])`. Raise `MCPError` to refuse one message while the connection stays up. The API is provisional, so pin and re-check on upgrade.
- The SDK's example is a concurrency cap, not a rate limit. A real limiter needs a per-caller key (the token's `client_id` from `get_access_token()`) and a time window (a token bucket or fixed window). A sketch: state is in-process, lost on restart, grows with keys, and a fixed window allows a burst at the boundary. A shared store is the production answer.
- Access control: over HTTP, `TokenVerifier` and `AuthSettings` (`required_scopes`) refuse bad tokens with 401 before any tool runs. For per-tool rules, read `get_access_token()` and refuse in your code, because there is no built-in per-tool scope declaration. Scopes minimal, no wildcard, and claimed scopes are not enough without server-side authorization logic.
- The `stdio` case: no token, `get_access_token()` returns `None`, authorization is not consulted. All callers share one limiter key. A fail-closed scope check makes the tool unusable there, which is a decision to make deliberately.
- Real authorization stays in the downstream system, and the rest of module 10 adds the outer layers. Say what the SDK docs did not state: how a refused tool call surfaces to the caller, so you would test and record it.

**A common weak answer**

"I add the concurrency-cap example from the docs." That caps calls in progress and has no per-caller key or window. Another weak answer checks scopes in the model prompt, or trusts the scopes a token claims.

---

## Question 9 — Your server passes a scanner and your schema has `pattern` and `max_length`. Why is that not enough, and how do you handle claims you cannot verify?

**A strong answer contains**

- Scanners find known patterns only. Bandit flags `shell=True` (B602, severity by how the string is built) and may or may not flag an `API_KEY` literal, because B105 lists names such as password, secret and token. Scanners produce false positives and false negatives. They do not find path escapes, leaked error text or missing authorization. A scanner is a safety net beside regression tests. gitleaks and a pre-commit hook give early feedback on secrets, and a real exposed key is rotated, not just deleted.
- A schema covers syntax: types, ranges, enums. It cannot cover semantics (containment, host allowlists, who may see what). OWASP: validate both syntax and semantics, define what is accepted, do not try to recognise every malicious string.
- Do not assume `pattern` and `max_length` are enforced on tool parameters: the SDK pages show `ge`, `le` and `Literal`, not those two. Prove it with a test, and add your own check if it fails.
- Normalise first, validate that value, use that value. Normalisation is not sanitisation. NFKC can erase meaningful distinctions, so choose it on purpose. An ASCII allowlist already refuses look-alikes.
- Handling the unverifiable: say plainly what you could not confirm (for example NoSQL injection mitigations had no official source in this course), cover what you can verify, mark the rest as a hypothesis to test, and never present a guess as a fact.

**A common weak answer**

"We run bandit and gitleaks in CI, so we are covered", and no regression tests. Another weak answer states NoSQL or `pattern` behaviour confidently with no source and no test.
