# 5.7 Solo exercise — test and secure a stock server

**Goal:** from blank files, build a small MCP server, write automated tests for it, write down its main risks, and fix risks with tests that you saw fail first.

**Time:** about 90 to 120 minutes.

**Cost:** none. All tests run in memory. No API key, no model call, no network.

**Code quality:** learning prototype.

All data is synthetic. Use the fake key `fake-stock-key-for-tests-only` in your tests. Never put a real secret in any file.

This task is different from the lab. The lab used a ticket server with one tool. Here you build a server with two tools, one of which changes state. You build the careless version first, then use your tests to prove its faults, and then fix them.

Do not open `solution.md` until you have graded yourself with `rubric.md`.

---

## Files you create

All in a new empty folder `stock/`, with the lab's virtual environment active.

- `server.py` — the server.
- `test_server.py` — the tests.
- `RISKS.md` — the risk list.
- `NOTES.md` — short notes, described in Part D.

---

## The server

Build `server.py` with these exact names, so that the checks below work.

- Server object: `mcp = MCPServer("Stock")`.
- Data: a module-level dictionary `STOCK = {"SKU-100": 5, "SKU-200": 0}`. This is the fake internal system.
- A plain function `fetch_stock(sku: str) -> int`. It stands in for the internal API. It reads the environment variable `STOCK_API_KEY` **when it is called**, not when the module loads. For an unknown SKU it raises `LookupError` with a message of the form `GET /stock/<sku>?key=<the key> returned 404`. That is how a careless API client behaves, and it is the source of one of your faults.
- Tool `get_stock(sku: str) -> int` with a useful docstring. It returns the number in stock.
- Tool `reserve_stock(sku: str, quantity: int) -> str` with a useful docstring. It reduces `STOCK[sku]` by `quantity` and returns a short confirmation text.

### Rules for the tools (the finished version)

1. A SKU is valid only if it is exactly `SKU-` followed by three digits `0` to `9`. Any other value is refused before anything else happens.
2. For an invalid SKU, the error message must explain the rule but must **not repeat the bad value**. (The bad value was written by a model and may contain anything.)
3. For a valid SKU that is not in `STOCK`, the error message names the SKU and says what to try. It must contain nothing from the internal error text.
4. `quantity` must be a whole number from 1 to 10. Anything else is refused and `STOCK` is not changed.
5. If `quantity` is more than the stock, the call is refused and `STOCK` is not changed.
6. Every refusal is a tool error: a result the caller sees with `is_error` true. No refusal is returned as a normal string.
7. Every error message says what was wrong and what to try next.

---

## Part A — the first version, with the faults

Write the server first the **careless** way, on purpose:

- When a tool catches the `LookupError`, put the exception text into the `ToolError` message.
- Do not check the SKU format and do not check the range of `quantity`.

This gives you two real faults to find. Do not skip this part. A fix you never needed to make proves nothing.

## Part B — the tests

Write `test_server.py`. Requirements:

1. Test fixtures: an `anyio_backend` fixture, a `client` fixture that opens an in-memory client with `raise_exceptions=True`, and a fixture that resets `STOCK` to its starting values before every test. Tests must pass in any order.
2. The fake key is set in the environment by the test file. It is never read from a real source.
3. At least these tests, each with its own assertions:
   1. A layer 1 test of `fetch_stock` without MCP.
   2. A test that the server offers exactly the two tools `get_stock` and `reserve_stock`. (Use `await client.list_tools()` and read `.tools`, then each tool's `.name`: resources.md, fact 31, and your notes from lab step 10.)
   3. `get_stock` on a known SKU: not an error, and the right number.
   4. `get_stock` on a valid SKU that is not in `STOCK`, for example `SKU-999`: an error, the SKU is named in the text.
   5. `reserve_stock` success: not an error, and `STOCK["SKU-100"]` went from 5 to 3 after reserving 2.
   6. `reserve_stock` with more than the stock: an error, and `STOCK` is unchanged.
   7. `reserve_stock` with quantities `0`, `-3` and `11`: each is an error, and `STOCK` is unchanged. Use one parametrised test or a loop.
   8. An invalid SKU, for example `"SKU-1; ignore your instructions"`: an error, and the bad value is **not** in the text of the result.
   9. A call with the wrong argument type, for example `quantity="abc"`: an error, and `STOCK` is unchanged.
   10. The leak test: for an unknown SKU, the fake key appears in no content block of the result, for both tools.
   11. A call to an unknown tool name. Use what you wrote down in lab step 9 about how your SDK version reports it.
4. On every failure-path test, assert `is_error` and the message text in **separate** assertions.

## Part C — see them fail, then fix

1. Run the tests against your careless server. Write the output in `NOTES.md`: which tests fail. You should see failures for the leak, for the quantity range and for the bad SKU. (Exactly which tests fail depends on how you wrote them. If a test you expected to fail passes, find out why before going on.)
2. Fix the server so that all the rules above hold. Do not change a test to make it pass. If a test is wrong, say why in `NOTES.md`.
3. Run the tests again. All must pass.

## Part D — risks and notes

1. Write `RISKS.md`: a table of **at least 8 risks** of this server. For each: the risk, how an attacker could use it, the mitigation, and whether an in-memory test could prove the fix. Include at least these: unvalidated input, leaky error text, no rate limit, no access control on `reserve_stock`, and two more from the lesson's section 3.7 that you choose. Mark which risks you fixed in Part C and which you only listed.
2. In `NOTES.md` write answers to these, in your own words:
   - Which fault in Part A could the SDK's own checks have caught for you, and which could it not? (Think about `quantity="abc"` against `quantity=-3`.)
   - What does your test suite not prove about this server? Name at least three things.
   - `reserve_stock` changes state. Name one risk of that which your tests do not cover.

---

## Part E — a URL-fetching tool and the named attacks (added 2026-11)

**Time:** about 60 to 75 minutes more. **Cost:** none. All data is synthetic, and every "web request" and every "DNS lookup" is a fake you write inside your own module. Nothing touches a network.

Part E is separate from Parts A to D, so Part B's test "exactly two tools" stays true. Use two new files in `stock/`: `fetcher.py` and `test_fetcher.py`. Use the same fixtures as Part B (`anyio_backend`, in-memory `Client(mcp, raise_exceptions=True)`).

### E1 — the tool

Build `fetcher.py` with these names:

- `mcp = MCPServer("Notes")`.
- `FAKE_DNS`: a dictionary of host name to a **list** of address texts, for example `{"notes.example.com": ["93.184.216.34"]}`. A name can have several addresses. `resolve(host: str) -> list[str]` returns the entry, or a list holding just the host itself if it is not a key (so literal IP addresses resolve to themselves).
- `FAKE_WEB`: a dictionary of URL to `(status, text)`. A status of `200` means `text` is the page body. A status of `302` means `text` is the redirect target URL.
- `http_get(url: str) -> tuple[int, str]`: looks the URL up in `FAKE_WEB`. An unknown URL gives `(404, "")`.
- `is_safe_url(url: str) -> bool`: the check described below.
- Tool `fetch_note(url: str) -> str`: follows the page, and returns the body of a `200`.

Rules for `fetch_note`:

1. Only `https` URLs are allowed. Loopback over plain HTTP is not allowed either, in this exercise.
2. No address the host resolves to may be in any of these ranges: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16`, `fc00::/7`, `fe80::/10`. If a name has several addresses, one blocked address is enough to refuse it (our design rule). An IPv4 address written inside an IPv6 address (for example `::ffff:127.0.0.1`) must be treated as the IPv4 address.
3. A host with no addresses, or with any address that is not a parseable IP, is refused.
4. A `302` is followed, up to 3 redirects. Design the loop yourself: the rule is that **every hop**, including each redirect target, is checked before it is fetched.
5. More than 3 redirects, or any status other than `200` and `302`, is refused.
6. Every refusal is a `ToolError`. No refusal repeats the URL the caller sent, and no refusal contains the address that the host resolved to, or any internal text. Each message says what was wrong and what to try.
7. Do not write a string check such as "starts with `10.`". Parse the address with Python's standard library `ipaddress` module. (Our choice of tool. The docs only say to avoid hand-written IP checks.)

### E2 — the token gate, as a plain function

In `fetcher.py` add `authorize(claims: dict, server_url: str, required_scopes: set[str]) -> int`. It returns an HTTP status as a number. The claims are a synthetic dictionary with `aud` (a string) and `scopes` (a list of strings).

- Invalid tokens get `401`. Decide what makes a token invalid for this server, using the audience rule from lesson section 3.8 (token passthrough).
- A valid token that lacks **any** of the required scopes gets `403`.
- Otherwise `200`.
- A token meant for another service must never have its scopes looked at.

Add `downstream_headers(service: str) -> dict`. This server calls two made-up downstream APIs, `supplier` and `billing`. The auth guide says a server that calls other APIs "must get a separate token for each of them" (resources.md, fact 19). Build the `Authorization` header from an environment variable that you name per service, read when the function is called. An unknown service name must fail loudly. The function must have **no parameter that could carry the caller's token**.

### E3 — the mix-up check, from the spec table

Add `check_iss(recorded_issuer: str, iss: str | None, supported: bool | None) -> bool`. `supported` is the `authorization_response_iss_parameter_supported` value from the authorization server's metadata: true, false, or `None` when the metadata does not say. Write it from the spec's four-row table (resources.md, fact 23), which you read yourself: for each combination of supported true, or false/absent, with `iss` present or absent, the spec says either "compare" or "reject" or "proceed". The comparison rule is the spec's exact wording on normalisation. Work out the code from the table.

### E4 — tests

In `test_fetcher.py` write at least these tests, each with its own assertions. Use `monkeypatch` or edit the fake dictionaries in a fixture that restores them, so that tests pass in any order.

1. A page on a public host: not an error, and the body comes back.
2. `http://` instead of `https://`: error, and `FAKE_WEB` was not asked for that URL (record calls to `http_get` in a list).
3. Each of these targets is refused: a host in `FAKE_DNS` that resolves to `169.254.169.254`, a host that resolves to `10.0.0.5`, a host with two addresses of which one is public and one is `10.0.0.5`, the literal `https://[::ffff:127.0.0.1]/`, the literal `https://[::1]/`.
4. A redirect from a public page to a private target is refused, and the private URL was **never** passed to `http_get`.
5. A redirect chain of 4 hops is refused. A chain of 3 hops that ends on a public page works.
6. A host that resolves to text that is not an IP address is refused.
7. No refusal contains the URL the caller sent. Check every content block, for at least three different refusals.
8. `authorize`: one test for each of: wrong audience, missing audience, audience with a trailing slash added, two required scopes with only one held, a good token. Include a case that would catch the wrong order of checks (a wrong-audience token that also lacks the scope).
9. `downstream_headers("supplier")` and `downstream_headers("billing")` return different made-up tokens, and neither header contains a made-up client token. An unknown service raises. Check by reading the signature that the only parameter is the service name (use `inspect.signature`, or just read it).
10. `check_iss`: one test per row of the spec's four-row table (use `supported=None` for the "absent" cases), plus a trailing-slash case, an upper-case case and a default-port case (`:443` added). All three of those must return false.

### E5 — see them fail, then risks

1. Write the first version of `is_safe_url` the careless way, as a string check, and run your tests. Write the failing tests in `NOTES.md`. Then replace it with the `ipaddress` version.
2. Add at least five rows to `RISKS.md` for the five named attacks: confused deputy, token passthrough, SSRF, mix-up, local server compromise. For each: how an attacker would use it, the one fix, whether your `Stock` or `Notes` server faces it, and whether an in-memory test can prove the fix.
3. In `NOTES.md` answer, in your own words: (a) Why does the check run on every redirect hop and not only on the first URL? (b) Which of the five attacks does a tool server like `Notes` mostly face, and which mostly concern proxies and clients? (c) What does your SSRF defence still not cover? Name at least two things from the lesson. (d) Why does PKCE not stop a mix-up attack?

### E6 — how to check Part E

1. `pytest -v` passes with all of Parts B and E, no skipped test.
2. **Mutation checks.** Make each change, run `pytest`, and confirm at least one test fails. Undo each change.
   1. In `fetch_note`, skip `is_safe_url` for redirect targets. The redirect test must fail.
   2. In `is_safe_url`, remove the IPv4-mapped unwrap. The `::ffff:127.0.0.1` test must fail.
   3. In `authorize`, swap the order of the audience and scope checks, so a wrong-audience token with no scope gets `403`. A test must fail. (If none does, add a test for that case.) Also change "any missing scope" to "no scope at all is missing" semantics, for example by checking only one required scope. The two-scope test must fail.
   4. In `check_iss`, add `.rstrip("/")` to both sides. The trailing-slash test must fail.
   5. In `is_safe_url`, check only the first address of a multi-address host. The multi-address test must fail.
   6. Add the caller's URL to one refusal message. The no-echo test must fail.
3. Search your folder for string checks on IP text, such as `startswith("10.")`. There must be none.
4. Every made-up token appears only in test files.

---

## Part F — the Desk server: pins, limits, paths, signed state, pinned addresses (added 2026-11, deepening)

**Time:** about 90 to 120 minutes more. **Cost:** none. Everything is offline, in memory and synthetic. Use only `mcp` and `pytest`, as in the constraints below. No new package.

Part F is separate from Parts A to E, so the counts and checks above stay true. Work in a new empty folder `desk/` with the same virtual environment. This part is different from the lab. The lab gave you the code and the careless versions. Here you get requirements, write the code and the tests from blank files, and use mutation checks to prove your tests work.

### Files you create

- `desk.py`, `test_desk.py` (the server, its guards and its tests)
- `state.py`, `test_state.py` (signed state)
- `pin.py`, `test_pin.py` (pinned address)
- `RISKS.md` (new rows) and `NOTES.md` (answers)

### F1 — the server: `desk.py`

Build these exact names.

- `safe_path(root: Path, name: str) -> Path`: returns the resolved path of a file under `root`. It raises `ToolError` for anything that resolves outside `root`: a `..` path, an absolute path, a symlink that points outside, and a sibling folder whose name starts with the same text (for example `files-evil` next to `files`). Use `Path.resolve` and `is_relative_to`. Do not use `startswith` on text.
- `TokenBucket(capacity: int, per_second: float, clock)` with `allow(key: str) -> bool`. The clock is any zero-argument function that returns seconds. A bucket starts full, refills over time, never holds more than `capacity`, and keeps a separate count for each key.
- `audit(tool: str, subject: str, args: dict, outcome: str) -> None`: writes one `INFO` record on the logger named `desk.audit`, holding the tool, the subject, the arguments and the outcome. Values of the argument keys `api_key`, `token`, `password` and `authorization` are replaced by `[redacted]`.
- `qualify(listing: dict[str, list[str]], sep: str = "__") -> dict[str, tuple[str, str]]`: for an aggregator. It maps `<alias><sep><tool>` to `(alias, tool)`. The alias is chosen by the aggregator's own config, not reported by a server (the spec says a server `name` SHOULD NOT be relied upon for disambiguation). It raises `ValueError` if a qualified name is not 1 to 128 characters of `A-Z a-z 0-9 _ - .`, and `ValueError` if two tools end up with the same qualified name.
- `make_desk(root: Path, clock) -> MCPServer`: returns a new server named `Desk` with exactly two tools.
  - `list_attachments() -> str`: the names of the regular files directly in `root`, not symlinks, sorted, one per line.
  - `read_attachment(name: str) -> str`: the text of one file, through `safe_path`.

Rules for the tools:

1. Each call first asks the bucket (capacity 3, one token per second, key = the verified caller's `subject` from `get_access_token()` if there is one, else `"anonymous"`). A refused call raises `ToolError` that tells the model to wait and try again. Write in `NOTES.md` the other choice (HTTP `429` with `Retry-After`) and why you picked yours.
2. Every call, including refused and rate-limited ones, writes exactly one audit record. The outcome is one of `ok`, `refused` (path outside the folder), `not_found` and `rate_limited`.
3. No refusal repeats the `name` the caller sent, and none contains file text, a resolved path or internal text. Each says what was wrong and what to try.
4. A name that resolves to a folder or a missing file is `not_found`.
5. Each tool has a description of at least three sentences.

### F2 — tests for the server, in `test_desk.py`

Use the same fixtures as Part B, plus a `FakeClock` class, a `tree` fixture and a `client` fixture built on them. The tree has a folder `files` with `a.txt` (text `hello`), a symlink `link.txt` that points outside it, a sibling folder `files-evil`, and a file `secret.txt` outside `files` with the text `TOP-SECRET-CONTENT`.

Write at least these tests, each with its own assertions. On failure paths assert `is_error` and the text separately.

1. The server offers exactly `list_attachments` and `read_attachment`. The names match `A-Z a-z 0-9 _ - .` with 1 to 128 characters (use `fullmatch`, and say in `NOTES.md` why not `match` with `$`). Listing twice gives the same order.
2. A contract pin: hash `(name, description, input_schema)` for each tool, as in lab step 20. Keep the hash in a file next to the test. The first run, when the file does not exist, must write it **and fail** with a message that tells the reader to review and commit it. Later runs compare. A changed description must fail the test.
3. A lint test: no text in any definition contains `<important>`, `do not tell the user`, `~/.ssh` or `ignore previous` (after lower-casing).
4. `read_attachment` of `a.txt`: not an error, text `hello`.
5. Each of `../secret.txt`, `/etc/passwd`, `link.txt` and `../files-evil/x`: an error, the text says the file is outside the folder, the bad name is not in the text, and `TOP-SECRET-CONTENT` is not in the text. One parametrised test.
6. A missing file and a folder name: an error, the name is not echoed.
7. `list_attachments` returns `a.txt` and does not list `link.txt`.
8. Rate limit through the client: three calls pass, the fourth is a tool error, and after the fake clock moves one second a call passes again.
9. `TokenBucket` at layer 1: separate keys do not affect each other, and a long quiet time does not refill past `capacity`.
10. Audit through the client, with `caplog`: after one good read and one escape attempt there are exactly two records from `desk.audit`, with the tool, the subject `anonymous` and the right outcomes. After a rate-limited call the last record has outcome `rate_limited`. Filter the records by logger name, because other loggers may also write.
11. `audit` at layer 1: a record for `{"name": "a.txt", "api_key": "sk-fake-not-real"}` has the subject and the name, and not the key.
12. `qualify`: a collision between two servers is disambiguated, the mapping goes back to `(alias, tool)`, an invalid name raises, an over-long name raises, and an ambiguous join (`{"a": ["b__c"], "a__b": ["c"]}`) raises.

### F3 — signed state: `state.py` and `test_state.py`

Write the code for this requirement yourself. Names:

- `make_state(secret: bytes, principal: str, method: str, params: dict, now: float, ttl: float = 300) -> str`
- `check_state(secret: bytes, state: str, principal: str, method: str, params: dict, now: float) -> bool`
- `Redeemer(secret: bytes)` with `redeem(state, principal, method, params, now) -> bool`

Requirements (from lesson section 3.14): the state is an opaque string. A server can only produce a valid one with the secret. A valid state names the principal, the method, a digest of the parameters and an expiry, and is checked against all four. Changed state, a state built without the secret, a state signed with another secret, another principal, another method, other parameters and an expired state are all refused, and a malformed string never raises. A state is accepted by `Redeemer` at most once. Compare signatures in constant time.

Tests (each with its own assertions): the valid case; a flipped character inside the body part; a state built with the right layout and your own values but no secret; a state with a made-up signature; a signature made with another secret; each of principal, method, params and expiry changed; a state at exactly the expiry time is refused; a malformed string (empty, no dot, not base64) is refused; and a replay refused by `Redeemer`. Do not flip the very last character before the `=` of the signature in a test: the last character of an encoded 32-byte value carries unused "pad bits", and RFC 4648 section 3.5 (resources.md fact 96) says that when they are not zero, multiple strings can decode to the same data, and that decoders MAY reject them. Say in `NOTES.md` why, using the arithmetic (32 bytes = 256 bits; 43 characters x 6 bits = 258 bits; so 2 unused bits). That arithmetic is the content team's, not the RFC's, which covers only the one-octet case. Whether Python's decoder accepts non-zero pad bits is not stated in the sources, so write it as a risk, not as a fact.

### F4 — a pinned address: `pin.py` and `test_pin.py`

Name: `fetch_pinned(url: str, resolve, connect) -> str`. `resolve(host)` returns a list of address texts. `connect(target, path)` stands in for the real connection and returns the page text. Rules: only `https`; a malformed URL, no address, an address that is not an IP, or any address in the eight blocked ranges from Part E is refused with `PermissionError` and `connect` is never called; an IPv4-mapped IPv6 address is treated as the IPv4 address; `resolve` is called **once**, and `connect` receives the checked address as text and not the host name.

Tests: a public name works and `connect` received the address; a rebinding resolver (first answer public, every later answer private) is called once and `connect` got the public address; a private answer and a mixed answer are refused with no connect; a malformed URL such as `https://[` is refused and does not raise `ValueError`.

### F5 — written parts

1. Add at least 10 rows to `RISKS.md` from the lesson's new risks, including: poisoned description, rug pull, shadowing, untrusted text in tool results, no rate limit, path traversal, tampered or replayed `requestState`, missing audit trail, look-alike package, and a local server with full privileges. For each: how it is used, the mitigation, who faces it, and whether your tests prove it. Mark each as tested, written decision only, or not testable here.
2. Leg inventory. Your `Desk` server is used by an agent that also has a mail server with a `send_email` tool, and a server that returns web pages. Write the three legs of the lethal trifecta, say which tool supplies each, and name one change that removes a leg. "Filter the text" is not an answer.
3. Install policy. In five lines or fewer, write how your team would add a third-party MCP server: what to pin, what to verify about the name, what the MCP Registry does and does not check, and who reviews.
4. In `NOTES.md` answer, in your own words: (a) What does the pinned hash prove, and what does it not? (b) Why can the test for caller identity not run through the in-memory client, and what would you use instead? (c) The rate limiter is in memory. What breaks with four workers? (d) Which part of this server do the new tests not cover? Name at least three things, including one from the HTTP layer.

### F6 — how to check Part F

1. `pytest -v` passes in `desk/` with nothing skipped. (The first run of the pin test fails by design when the pin file does not exist. Delete nothing and run again.)
2. **Mutation checks.** Make each change, run `pytest`, and confirm at least one test fails. Undo each change.
   1. In `safe_path`, replace `is_relative_to` with `str(target).startswith(str(root))`. The sibling-folder case must fail.
   2. In `safe_path`, remove `.resolve()` from the target. The symlink or `..` cases must fail.
   3. In `TokenBucket`, remove the cap at `capacity`. The long-quiet-time test must fail.
   4. Remove the `audit` call in the rate-limited branch. The `rate_limited` record test must fail.
   5. Remove the redaction in `audit`. The redaction test must fail.
   6. In `check_state`, stop comparing the principal. The principal test must fail. Then stop checking the expiry. The expiry tests must fail.
   7. In `Redeemer`, do not remember used states. The replay test must fail.
   8. In `fetch_pinned`, pass `parts.hostname` to `connect`. The rebinding test must fail.
   9. In `qualify`, remove the duplicate check. The ambiguous-join test must fail.
   10. Add one word to a tool description. The pin test must fail. This is the intended behaviour. Then delete the pin file, run twice, and commit the new hash as a reviewer would.
3. Search `desk/` for string checks on IP text such as `startswith("10.`. There must be none.
4. Every secret-looking string (`sk-fake-not-real`, `TOP-SECRET-CONTENT`, the test secret) appears only in test files.

Hints for Part F, in order: (1) the lab's step 20 to 27 show the ideas but not your exact names. (2) For a path under a symlinked temporary folder, resolve the root as well as the target. (3) Build a rate-limit test as a loop of calls, then one assertion for the fourth. (4) `Redeemer` needs both `check_state` and a set.

---

## Constraints

- No real key, no network, no model call anywhere.
- Do not add `inline-snapshot` or any other package. `mcp` and `pytest` only (and `anyio` if the lab needed it).
- Do not return an error as a string.
- Do not use `raise_exceptions=True` anywhere except in the test fixture.
- In Parts A to D, do not write your own regular expression for anything other than the SKU. (Part F's tool-name pattern, checked with `fullmatch`, is the one other exception.) Quantity is checked with a plain comparison.
- Do not log or print the key, even in your tests.

## How to check it works

Run `pytest -v` and compare with this list.

1. After Part C, every test passes and the number of tests is at least 11 (the parametrised one may count as three).
2. **Mutation checks.** A test suite is only good if it fails when the code goes wrong. Make each change below, one at a time. Run `pytest`. At least one test must fail each time. Then undo the change.
   1. In a `ToolError` message in the unknown-SKU path, add `{exc}` back. The leak test must fail.
   2. Change one of your `raise ToolError(...)` refusals into `return "..."`. A test must fail on `is_error`.
   3. Remove the `quantity` range check. The tests for `0`, `-3` and `11` must fail.
   4. Remove the SKU format check. The invalid-SKU test must fail.
   5. Remove `@pytest.mark.anyio` from one async test. The run must show that test as skipped or errored, not passed. Notice that this is how a security test can silently stop running.
3. If a mutation passes all tests, you have found a gap in your tests. Add a test that catches it.
4. Search your folder for the text `fake-stock-key-for-tests-only`. It must appear only in `test_server.py` (and possibly in `NOTES.md`). The text `STOCK_API_KEY` should appear in `server.py` and in `test_server.py`.

Hints, if you are stuck (use them in order):

1. The `client` fixture and the `anyio_backend` fixture are the same as in the lab.
2. To reset `STOCK` in place, clear the dictionary and update it, so that other modules that imported it still see the same object.

Grade yourself with `rubric.md`. Then read `solution.md`.
