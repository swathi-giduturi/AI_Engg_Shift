# 5.7 Rubric — grade your own exercise

Use this on your `stock/` folder from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of test output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `pytest -v` passes, with at least 11 tests and none skipped | Run it |
| M2 | The server uses `MCPServer`, with `mcp`, `STOCK`, `fetch_stock`, and the two tools named as required | Read `server.py` |
| M3 | Tests use the in-memory `Client(mcp, raise_exceptions=True)`, the `anyio_backend` fixture and `@pytest.mark.anyio` on every async test | Read the fixtures; no async test lacks the marker |
| M4 | `STOCK` is reset before every test, and tests pass in any order | Read the fixture; reorder two tests by hand and run again, or run a single test alone with `-k` |
| M5 | All refusals are tool errors with `is_error` true. No refusal is returned as a string | Every `return` in a tool returns a success value |
| M6 | On each failure-path test, `is_error` and the text are asserted separately | Count the assertions |
| M7 | The leak test covers both tools and checks every content block for the fake key | Read the test |
| M8 | The invalid-SKU error does not repeat the bad value, and the test proves it | Read the message and the test |
| M9 | `quantity` outside 1 to 10 is refused and `STOCK` is unchanged, for `0`, `-3` and `11` | Run the test; read the check |
| M10 | The SKU check accepts exactly `SKU-` plus three digits `0`-`9` and nothing else, including no trailing text | Try `SKU-100 ` and `SKU-1000` by hand in a scratch test |
| M11 | You saw the tests fail on the careless version (Part A) and wrote the failing list in `NOTES.md` before you fixed anything | Read `NOTES.md` |
| M12 | All five mutation checks were run, and each one made a test fail (or show as not run) | Read `NOTES.md` or redo them now |
| M13 | `RISKS.md` has at least 8 risks, each with attack, mitigation and an honest "can an in-memory test prove it" column, and marks fixed against listed-only | Read the file |
| M14 | No real secret anywhere, no key in any print, log or error text. The fake key appears only in the test file (and perhaps notes) | Search your folder for the fake key text |
| M15 | The test for an unknown tool name matches what you observed in lab step 9, not a guess | Compare with your lab notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages | Each says what was wrong and what to try next. None is only "failed" or "invalid". None contains internal text |
| Q2 | Tool descriptions | Each has at least 3 sentences: what it does, when to use it and when not, what each parameter means, one caveat (for example, a reservation changes stock) |
| Q3 | One place for each rule | The SKU check is one small function used by both tools, not copied |
| Q4 | Check order | The SKU is checked before the stock lookup; quantity is checked before stock is changed. No state change happens before every check has passed |
| Q5 | Leak defence in depth | Beyond the tool-level message, `fetch_stock` is written so the key is not in its own error text, or your notes say why you did not (the lesson names this as the real cure) |
| Q6 | Test names | Each test name states the behaviour, so that a failure tells you what broke |
| Q7 | Test independence | No test reads a value left by another test. Fixtures own the setup |
| Q8 | Parametrisation | The three quantity cases share one test body |
| Q9 | Mutation discipline | You turned a mutation failure into a better test, where one passed by mistake |
| Q10 | Honest notes | `NOTES.md` names three real limits of the suite (see the list in section 3, under Architecture) and one risk of the state-changing tool that is not covered |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the mutation checks. 10 or below: redo the lab steps that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Do your tests prove the contract (tool list, `is_error`, schema refusal), or only the plain functions? Layer 1 alone misses what the SDK does between caller and function.
- Does any test claim that access control or authentication works? The in-memory client has no HTTP, no header and no token, so it cannot.
- Are the three layers visible in your test file: plain functions, in-memory client, and (in `RISKS.md` or `NOTES.md`) a note about what needs a real transport?
- Real limits of this suite, any of which counts for Q10: no transport, no token, no model (a model may still misuse the tools), one fake key in two error paths proves only those paths, no rate limit test, no concurrency test (two reservations at once), no log test.
- Is `STOCK` mutable global state shared by the server and the tests? That is fine in a prototype. Say so, and say what a real system would use.
- Does the risk table separate "fixed and proven" from "listed only"?

### Code

- `except Exception` around the lookup. It catches more than you meant, and it hides faults in your own code. Catch `LookupError`.
- A regular expression with `\d`, which in Python also matches digits from other scripts, or with `match` instead of `fullmatch`, which accepts trailing text.
- `quantity` checked after `STOCK` was changed.
- `bool` is a subtype of `int` in Python. Did you think about `True` as a quantity? The lesson does not cover how the SDK treats it, so note it as an open question if you did not test it.
- A test that wraps `call_tool` in `pytest.raises(ToolError)` for a tool error. It cannot work, because a tool error is a result.
- A test with one assertion on a failure path.
- An async test without `@pytest.mark.anyio`.
- A reset fixture that rebinds (`STOCK = {...}` inside the fixture) instead of changing in place. The server keeps using the old object.
- A mutation that no test caught.

### Security

- The key in a `ToolError` message, a print, a test assertion message or a log line.
- The bad SKU repeated in an error message. It is model-written text and may carry anything. Repeating it also puts it back into the context.
- Input checked for shape only. `-3` has the right shape. The schema cannot refuse it.
- `reserve_stock` has no access control, no rate limit and no limit per caller. List them in `RISKS.md` even though you cannot test them here.
- A state-changing tool with fewer checks than the read tool. It needs more.
- A real key in a test file, a shell command or notes.
- Treating a passing in-memory suite as evidence that authentication works.

### Performance

- Long error messages or long tool descriptions. Both are sent to the model, and tool definitions are paid for on every request. Detail that helps is good. Repetition is not.
- Tests that start a subprocess, open a port or call a network service. They should not be needed here, and they make the suite slow and flaky.
- A new client created inside each test body instead of the fixture. It adds work and hides the shared setup.
- Rate limiting: the spec says servers MUST rate limit tool invocations. The risk table should say it is unmitigated here, and that the content team found no official doc on how to test it in a Python MCP server.
- `reserve_stock` accepting a very large `quantity` before the range check, for example in a loop. A single comparison is cheap, and it comes first.

---

## 3b. Part E: the named attacks (added 2026-11)

Grade Part E of `exercise.md` (`fetcher.py`, `test_fetcher.py`, `RISKS.md`, `NOTES.md`) separately. It does not change the scores above.

### Part E must-have items (all required)

| # | Item | How to prove it |
|---|---|---|
| E-M1 | `pytest -v` passes with Parts B and E together, nothing skipped | Run it |
| E-M2 | `is_safe_url` parses the resolved address with a library and has no string checks on IP text | Search for `startswith("10.` and similar |
| E-M3 | All eight blocked ranges from the exercise are covered, and `::ffff:127.0.0.1` is treated as `127.0.0.1` | Read `BLOCKED` and the unwrap; run the mapped-address test |
| E-M4 | Every hop, including each redirect target, is checked before `http_get` is called for it | Read the loop; the redirect test asserts the private URL is not in the recorded calls |
| E-M5 | Only `https`; more than 3 redirects refused; unparseable address refused | Run the tests |
| E-M6 | Every refusal is a `ToolError` that does not echo the caller's URL or any resolved address, and a test checks every content block | Read messages and the no-echo test |
| E-M7 | `authorize` checks audience first, exactly, and returns `401` for wrong, missing or trailing-slash audience and `403` for a missing scope | Run the five tests; check the wrong-audience test uses an empty scope list |
| E-M8 | `downstream_headers` takes no parameter and uses only the server's own made-up token | Read the signature |
| E-M9 | `check_iss` matches the table and does no normalisation, with tests for trailing slash and upper case | Read the function and tests |
| E-M10 | All five Part E mutation checks were run and each made a test fail | Read `NOTES.md` or redo them |
| E-M11 | `RISKS.md` has the five attack rows, each saying whether your servers face it and whether an in-memory test can prove the fix | Read the file |
| E-M12 | No real secret, no network, no model call. Made-up tokens appear only in test files | Search the folder |

### Part E quality items (0, 1 or 2 each, maximum 8)

| # | Item | What "fully" looks like |
|---|---|---|
| E-Q1 | Honest scope | `RISKS.md` says confused deputy and mix-up concern proxies and clients, and does not claim `Notes` needs a consent registry |
| E-Q2 | SSRF limits named | `NOTES.md` names at least two gaps (DNS pinning, egress proxy, real redirect handling, and so on) |
| E-Q3 | Test first | `NOTES.md` lists the tests that failed on the string-check version before the fix |
| E-Q4 | Clear PKCE answer | Explains that the `code_verifier` goes to the attacker's token endpoint, so PKCE does not stop mix-up and `iss` does |

Reading your score: 6 to 8 with all Part E must-haves is a strong answer. Below 6, redo the lab steps 14 to 19 that match your zeros.

### Part E gaps to look for

**Architecture**
- Does your note say which attacks a tool server faces and which concern proxies and clients? Building defences for an attack your server cannot face is a gap.
- Is the redirect check inside the loop, so that no code path fetches a URL that was not checked?
- Does any test claim that the `Host` check, the consent page, cookies or a real token verifier work? The in-memory suite cannot show them. Is that written in `RISKS.md`?

**Code**
- A check on the first URL only.
- No unwrap of IPv4-mapped IPv6 addresses.
- `claims["aud"]` instead of `claims.get("aud")` (a missing audience raises an error instead of giving `401`).
- A missing registry entry or missing audience treated as a match because `None == None` or an empty prefix matches everything.
- `.lower()` or `.rstrip("/")` in `check_iss`.
- A test that never fails when its target code is broken (run the mutation checks).

**Security**
- A string-based IP filter.
- The caller's URL or the resolved address echoed in an error.
- A function that can reach the caller's token when building a downstream call.
- A wrong-audience token that is judged on its scopes before its audience.
- Scope claims trusted without a server-side check.
- Forgetting that DNS can change between the check and the fetch (TOCTOU).

**Performance**
- Unbounded redirect following. Keep a hop limit.
- A real DNS lookup or HTTP call inside a test. Part E must stay offline.
- Repeating the resolver call for the same host in a loop in production. A cache is useful, but it must not break DNS pinning. Say how you would handle it, in a sentence.

---

## 3c. Part F: the Desk server (added 2026-11, deepening)

Grade Part F of `exercise.md` (`desk/`) separately. It does not change the scores above.

### Part F must-have items (all required)

| # | Item | How to prove it |
|---|---|---|
| F-M1 | `pytest -v` passes in `desk/` with nothing skipped, after the pin file has been written and reviewed | Run it twice |
| F-M2 | `safe_path` resolves the target and calls `is_relative_to` on the resolved root and target. No `startswith` on path text | Read it; run the `../files-evil/x` case |
| F-M3 | Escapes (`..`, absolute, symlink, sibling folder) are refused; each refusal asserts `is_error`, the word for "outside", no echo of the name and no secret text, separately | Read the parametrised test |
| F-M4 | `TokenBucket` takes an injected clock, keeps one count per key, never exceeds `capacity`, and no test calls `sleep` | Read the class and search for `sleep` |
| F-M5 | A limit hit is a `ToolError` through the client, and the bucket refills when the fake clock moves | Read the test |
| F-M6 | Exactly one audit record per call, including refused and rate-limited ones, filtered by logger name, with tool, subject and outcome; secrets redacted | Read the two audit tests |
| F-M7 | The pin test writes the hash and **fails** on the first run, compares on later runs, and fails when a description changes | Delete the pin file; change a docstring |
| F-M8 | `qualify` uses an alias from the caller, validates with `fullmatch`, refuses duplicates after joining, and tests include the ambiguous join | Read the function and the test |
| F-M9 | `check_state` covers principal, method, params digest, expiry (including the exact boundary) with an HMAC and constant-time compare; malformed input never raises | Read the function and the junk test |
| F-M10 | Tests include a state built without the secret and a made-up signature, not only a flipped character | Read `test_state.py` |
| F-M11 | `Redeemer` refuses a replay, and a refused attempt does not use up the state | Read both tests |
| F-M12 | `fetch_pinned` looks the name up once, passes the checked address text to `connect`, refuses mixed, empty, unparseable and malformed cases without connecting | Run the rebinding and refusal tests |
| F-M13 | All ten mutation checks in F6 were run and each made a test fail | Read `NOTES.md` or redo them |
| F-M14 | `RISKS.md` has at least 10 new rows, each marked tested, written decision only, or not testable here | Read the file |
| F-M15 | A leg inventory that names a concrete leg to remove or a concrete gate, not "filter the text" | Read the notes |
| F-M16 | No real secret, no network, no model call. Made-up secrets appear only in test files | Search the folder |

### Part F quality items (0, 1 or 2 each, maximum 12)

| # | Item | What "fully" looks like |
|---|---|---|
| F-Q1 | Honest limits | `NOTES.md` says the hash proves "same as reviewed", not "safe", and protects only what you pin |
| F-Q2 | Identity at the right layer | The notes say why caller identity cannot be tested in memory and name an HTTP-layer alternative |
| F-Q3 | Rate-limit design written down | The notes name the error-channel choice and its alternative, and that four workers break an in-memory bucket |
| F-Q4 | Test first | `NOTES.md` lists which tests failed on a careless version before the fix, for at least the path guard and the state |
| F-Q5 | Fail closed, with a small `try` | The broad `except` in `check_state` is deliberate and its body is small, and the notes say so |
| F-Q6 | The right tamper test | The notes explain why a flipped character alone does not prove the signature is checked |

Reading your score: 9 to 12 with all Part F must-haves is a strong answer. Below 9, redo the lab steps 20 to 31 that match your zeros.

### Part F gaps to look for

**Architecture**
- A module-level server and bucket, so tests share state and pass only in one order. The factory with an injected folder and clock avoids it.
- A caller identity test through the in-memory client. It can only ever see `"anonymous"`.
- An aggregator that prefixes names with a name the server reported about itself. The spec says not to rely on it.
- A pin that is written silently on the first run. Nobody reviewed it.
- No statement of which deployment legs are held by which server. A leg inventory for one server is not an inventory for the agent.
- One in-process dict as the limiter, with no note about several workers.

**Code**
- `startswith` on a path, or `is_relative_to` on a path that was not resolved.
- `re.match` with `^...$` instead of `fullmatch`: a trailing newline passes.
- `==` to compare signatures instead of `hmac.compare_digest`.
- `now <= exp` where the test expects the boundary to be refused, or no boundary test at all.
- A redeem that adds the state to the used set before it has been verified, so an attacker can burn a victim's state.
- A test that flips the last character before `=` in a base64 signature. Its pad bits may be unused (RFC 4648 section 3.5, resources.md fact 96), so the test can pass for the wrong reason. Accept NOTES.md that gives the 256-bit / 258-bit arithmetic and calls it a risk. Do not credit a claim that Python's decoder is known to accept such input: the sources do not say.
- `urlsplit` outside a `try`, so `https://[` raises `ValueError`.
- Connecting by host name after checking an address, which is a second lookup.
- Checking only the first address of a multi-address name.

**Security**
- The caller's name, a resolved path, file text or an address in an error message.
- A secret in an audit line, or a key-name filter treated as complete: a secret inside free text passes it.
- A state that is only base64, or a signature that does not cover the principal, method, parameters and expiry.
- Treating a label such as "untrusted" as the fix for injection. It lowers risk and removes no leg.
- `shell=True` anywhere in code that handles caller text.
- Believing a verified Registry namespace means the code is safe.
- Believing Claude Code's sandbox covers a local MCP server. It does not.

**Performance**
- A rate limiter that keeps a state entry for every key forever. Note how you would expire idle keys.
- A tool that reads a whole large file into the model's context. Say what limit you would add.
- Hashing the tool list on every request instead of in a test.
- Property tests with huge generated inputs inside a unit-test run, which makes the suite slow. Keep Hypothesis on plain, quick functions.
- A real sleep, DNS lookup or HTTP call in a test.

---

## 4. After grading

1. Fix every must-have gap and re-run the five mutation checks.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
