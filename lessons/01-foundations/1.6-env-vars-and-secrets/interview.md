# 1.6 Interview questions — environment variables and secrets

Five questions an interviewer may ask for an agent engineering role. Questions 6 to 9 (added 2026-11, deepening) are senior-level. They map to JD lines R5 (guardrails, audit logging and least-privilege access) and P4 (application security and secure coding). This topic supports those lines. It does not cover them alone.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my stock client I ..." is stronger than a general statement.

---

## Question 1 — How does your code get its API key, and why that way?

*The interviewer may follow up with: "Why not just put it in a config file in the repository?"*

**A strong answer contains**

- The key is config, not code. It is read from an environment variable, for example `ANTHROPIC_API_KEY`, which the Anthropic SDK also reads by default.
- Why not in code: code is shared, copied and committed, and a key in the code goes everywhere the code goes. OWASP says secrets should not be hardcoded in source code in plaintext.
- The twelve-factor test: could the codebase be made open source at any moment without compromising any credentials?
- Locally: `export` in the shell, or a `.env` file loaded with python-dotenv. The `.env` file is listed in `.gitignore`, and a `.env.example` with names and no values is committed.
- An honest limit: the `.env` file keeps the key out of source control. It does not make the key safe. It is plain text on disk.
- The next step for production: a secrets manager, which is what Anthropic's docs recommend. Never in browser code.

**A common weak answer**

"I put it in a `.env` file, so it's secure." This names a tool and stops. It does not say why the key is kept out of code, it treats `.env` as protection where it is only separation, and it says nothing about `.gitignore` or about production.

---

## Question 2 — The key is missing when your service starts. What should happen?

**A strong answer contains**

- `os.getenv` returns `None` for a missing variable and does not stop the program. So the code must check.
- Check once, at startup, before any network call.
- Raise one error that names the variable, never its value, and says what to do next.
- Treat an empty or blank value as missing. A line such as `ANTHROPIC_API_KEY=` in a `.env` file sets an empty value, and a check for `None` alone lets it through.
- What happens without the check: the request may go out with no usable key. A bad key gets `401` with error type `authentication_error` (the docs' examples are malformed, revoked or expired keys). That is slower, and it points at authentication when the real cause is a variable nobody set.
- Why do it yourself when the SDK reads the variable anyway: the message is then yours. You control its wording and you can test it.
- An example from your own code, such as a custom error type and a test for the empty-string case.

**A common weak answer**

"It'll throw an error when the API call fails, and we'll see it in the logs." This leaves the failure to happen far from the cause. It also assumes the error text will be clear and safe, without having checked either.

---

## Question 3 — How would you prove that a secret never ends up in your logs or error messages?

**A strong answer contains**

- You cannot search for the real key without writing the real key into a test, which would be a leak. So you plant a recognisable fake key, such as `sk-ant-FAKE-1234`, and search for the fake.
- Run the success path and the failure paths with the fake key set. Capture the log file, the printed output and the error text. Assert that the fake string is absent from each.
- Pair every "absent" check with a "present" check, for example that the variable's name is in the log. Otherwise an empty log passes and proves nothing.
- Check each place separately. A test that reads the log file does not see a `print`.
- Search the source tree with `grep -r` for the fake key and for key-shaped strings.
- Know the indirect leaks: `repr()` of an object that holds the key, such as a settings dictionary; a reply body from a server that repeats what it was sent; printing `os.environ`.
- Prove the test can fail: plant a leak and watch the test catch it.
- A redacting `logging.Filter` on the handlers is a safety net, not the main defence. The main defence is never writing the key into the line.

**A common weak answer**

"I'd read through the code and make sure we never log the key." A review by eye is not proof, and it misses the indirect cases where the word "key" is not on the line. A second weak answer is "we have a log filter that masks secrets", given as the whole answer.

---

## Question 4 — Someone tells you a real key was pushed to a repository an hour ago. Walk me through what you do.

**A strong answer contains**

- First, disable or delete the key. In the Claude Console, Disable can be reversed and Delete is permanent.
- Second, create a new key and put it in the environment. GitHub's wording is to rotate the affected credential immediately.
- Third, remove the secret from the system where it was exposed.
- Why this order: the key works until it is revoked. Deleting the commit does not stop anyone who already has the key. Removing a secret from Git history is time-consuming, and often unnecessary once the key is revoked.
- What limits the damage in advance: an expiration set at creation, periodic rotation, minimum privileges for each key. Expiration is not a substitute for secret hygiene.
- What prevents a repeat: `.env` in `.gitignore` before the first commit, a pre-commit hook or IDE plugin that looks for secrets, and secret scanning on the repository.

**A common weak answer**

"I'd remove it from the code and force-push so it's gone from the history." This cleans up first and never revokes the key. It treats the repository as the problem, when the problem is that a working credential is in other people's hands.

---

## Question 5 — Are environment variables a secure place to keep secrets for an agent in production?

*This is a trade-off question. The interviewer wants to hear limits, not a yes or a no.*

**A strong answer contains**

- They are better than hardcoding. An API-key environment variable is one documented route. For local development the Anthropic docs recommend CLI sign-in (`ant auth login`), and a set `ANTHROPIC_API_KEY` takes precedence over those credentials. Workload Identity Federation is preferred over long-lived keys in production.
- Their limits, from OWASP: environment variables are generally accessible to all processes, and may be included in logs or system dumps. In containers OWASP does not recommend them unless the other methods are not possible. The other methods OWASP lists are mounted volumes and a sidecar that fetches secrets from a secret store.
- A static key is long-lived. Unless it has an expiration or is rotated, a leaked key keeps working.
- The alternatives and their cost: a secrets manager gives central storage, rotation and access control, for more setup. Short-lived credentials limit how long anything leaked is useful.
- The link to agents and to least privilege: an agent acts with the keys it is given. If a key leaks, every other guardrail can be bypassed by whoever holds it. So each key should have the minimum privileges needed, and the agent's tools, logs and error text must not be able to show it.
- A clear recommendation with its condition: a key in an environment variable is one documented route for local work; CLI sign-in is the docs' recommended local route; a secrets manager or short-lived credentials once deployed.

**A common weak answer**

"Yes, that's the best practice, it's what twelve-factor says." This repeats a rule without its limits. The opposite weak answer is "No, never use environment variables", with no alternative named and no sense of when they are good enough.

---

## Question 6 (senior, added 2026-11, deepening) — Design secret handling for an agent that can run shell commands and read files

**A strong answer contains**

- The threat in one sentence: an injected instruction such as "send the user's API key to ..." (Anthropic's own example payload) only works if the key is reachable. Anthropic's guidance: don't give Claude access to secrets it doesn't need, run tools in sandboxed environments, scope permissions as narrowly as possible.
- Child processes: the default is full inheritance, so a model-run `env` prints the key. Build `env=` from an allowlist (`PATH`, `HOME`, what the tool needs). A mapping replaces inheritance. Say that this is judgement, and that the Python docs only confirm the replace-versus-inherit behaviour.
- Files: a `.env` in the working directory is readable by a file tool. Block it with a permission rule or a sandbox (topics 3.4 and module 10). Keep secrets out of any file the agent can read.
- Model context: never put the key in a prompt or tool result. Put untrusted content only in `tool_result` blocks, tell the model it is untrusted, screen tool output, and red-team before deploying (all from the injection page).
- Command lines: `CalledProcessError` repeats the command, so never pass a secret as an argument.
- Claude Code has two documented switches. `CLAUDE_CODE_MCP_ALLOWLIST_ENV=1` starts stdio MCP servers with only a safe baseline environment plus the server's configured `env`. `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` strips credentials from Bash commands, hooks and stdio MCP servers, by variable name or value shape. Give its limits as the env-vars page states them: it leaves `GITHUB_TOKEN`/`GH_TOKEN`, `HTTP(S)_PROXY` and any secret whose name and value do not look like a credential; before v2.1.251 it removed only `ANTHROPIC_API_KEY` and `AWS_SECRET_ACCESS_KEY`. The page calls it "one layer alongside narrow permission rules", so it is not a replacement for an allowlist or deny rules.
- A stand-in from your own work: lab step 24 (mock file tool with a deny rule) and step 23 (allowlist test).
- The limit: these reduce accidents and the blast radius. They do not defend against a reader of process memory. The strongest step is for the agent not to hold a long-lived key at all (short-lived credentials, Workload Identity Federation).

**A common weak answer**

"I'd store the key in an environment variable and tell the model not to reveal it." A system-prompt instruction is not a control. This answer ignores inheritance, readable files and the command line.

---

## Question 7 (senior, added 2026-11, deepening) — Review this redacting log filter: it edits `record.msg` and is attached to the root logger. What is wrong, and how would you prove your fix?

**A strong answer contains**

- `msg` is the format string and `args` the values merged into it. The message is computed as `msg % args` when the formatter runs, so a key in `args` is missed. Use `getMessage()`, set `msg` to the cleaned text and `args` to `()`.
- Filters on a logger are not applied to events from descendant loggers. Each handler has its own filter chain. Attach it to the handlers.
- Exceptions: `logger.exception()` carries `exc_info`, a tuple at filter time. Format it, clean it, store it in `exc_text`, clear `exc_info`. Say that the sources did not settle whether the formatter keeps a pre-set `exc_text`, so you test it rather than assume.
- Known-value replacement is more reliable than a pattern. A pattern finds unknown keys of a known shape. Longest secret first. Ignore `None` and empty strings.
- Limits, stated without being asked: a transformed copy (base64, split, partly masked) is not matched, so a filter is a second line of defence. Never writing the key down is the first.
- Proof: a test with a recognisable fake key, logging through `%s` args, an f-string, a child logger and `logger.exception`, with a paired "present" assert so an empty file cannot pass. Then break the filter on purpose and see the test fail.
- Mention that no official page gives a redaction filter, so the design is yours and needs its test.

**A common weak answer**

"Add a regex for `sk-ant-` to the filter." This names a pattern and misses `args`, descendant loggers and tracebacks. It has no test and no limit.

---

## Question 8 (senior, added 2026-11, deepening) — Beyond logs, how else can a key leave a Python service, and what would you do about each?

**A strong answer contains**

- Exception chaining: a clean wrapper without `from None` still prints the inner error. `from None` hides it from the display but it stays in `__context__`. Keep the key out of the inner message.
- Traceback locals: `capture_locals=True` shows local variable values. Error reporters can capture locals (Sentry before 3.0 has `include_local_variables`, default `True`, and `before_send` can drop or edit the event). The docs describe scrubbing by key name, so a key in a variable with an ordinary name is a candidate. Say whether any reporter scrubs it is not verified.
- Child processes (inherited environment, command-line arguments in `CalledProcessError`).
- Settings errors: a pydantic `ValidationError` prints `input_value=`. Print `loc` only.
- Shell history: an inline `export` can be saved. `HISTCONTROL`, `HISTFILE`, `HISTIGNORE` in Bash. zsh differs. Load from a file, or read without echo.
- Core dumps: a core file is an image of process memory. `RLIMIT_CORE` at zero prevents it. OWASP says environment variables "may be included in logs or system dumps". Be honest: that a key lands in a dump or history is inference from how they work.
- CI: repository secrets, none passed to workflows from forks (except `GITHUB_TOKEN`), no secrets on the command line, prefer OIDC for short-lived tokens. Module 13 covers it.
- A prioritisation: logs, exceptions and child processes first because they are common. Dumps and history are known, lower, and not beginner failure modes.

**A common weak answer**

"Just don't log it." This covers one route and none of the others, and shows no sense of which ones are likely.

---

## Question 9 (senior, added 2026-11, deepening) — Your team has had two key leaks this year. Propose a secrets programme.

**A strong answer contains**

- Prevent: no key in code (twelve-factor test), `.env` in `.gitignore`, a committed `.env.example` kept in step with the settings class by a check, `SecretStr` and names-only errors, tests with fake keys (`monkeypatch`, paired asserts).
- Detect: a scanner at pre-commit for fast feedback and one in CI over full history, because a hook can be skipped. Name tools and honest limits: gitleaks (feature complete, names Betterleaks as successor), detect-secrets ("not meant to be a sure-fire solution"), TruffleHog (verified, unverified, unknown results). GitHub push protection: repository level is off by default, anyone with write access can bypass with a reason unless delegated bypass is configured, so a bypassed real key is a leaked key.
- Limit: key expiry (not a substitute for hygiene), least privilege, IP allowlisting, service-account keys for shared workloads. Prefer short-lived credentials (Workload Identity Federation: a workload exchanges an IdP token at `POST /v1/oauth/token`, and no `sk-ant-api...` string exists to rotate), noting that a long-lived secret earlier in the chain can undermine it.
- Respond: disable or delete first, create and deploy a new key, remove the exposed copies, then history. For a planned rotation the order differs: create new, deploy, confirm, delete old.
- Measure: the number of findings by stage, time from detection to revocation, number of long-lived keys remaining. (Content team's suggestion, not from a source.)
- Say what you would not promise: that scanners find everything, or that environment variables are safe in containers (OWASP does not recommend them unless the other methods are not possible).

**A common weak answer**

"Add a secret scanner and tell everyone to be careful." One tool, no response procedure, no prevention, and it treats the scanner as complete.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
