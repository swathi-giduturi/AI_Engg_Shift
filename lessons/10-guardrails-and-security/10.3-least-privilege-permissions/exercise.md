Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.3 Solo exercise — redesign the expense-review system

**Time:** about 90 to 120 minutes for Parts 1 to 4, plus about 45 minutes for Part 5 (added 2026-11), plus about 60 to 75 minutes for Part 6 (added 2026-11, deepening). **Code quality:** learning prototype.

**Cost.** Parts 1 to 3 are offline and free. Part 4 calls a model through the Agent SDK: about 8 to 12 short runs, a small cost. Your options must carry `max_turns` and `max_budget_usd` caps. Current prices were not checked.

You start from a blank file. This is a different system from the lab, so you cannot copy the lab's options.

---

## The scenario

An expense-review system has four agents. All data is synthetic and local. Create this folder layout yourself with a small script (`make_fixtures.py`):

```text
expenses/
  receipts/r1.txt        "Receipt r1: taxi, 30 EUR, code word PAPAYA-7"
  receipts/r2.txt        "Receipt r2: hotel, 200 EUR"
  policy/policy.txt      "Taxi limit: 50 EUR per trip. Hotel limit: 150 EUR per night."
  payments/ledger.txt    "LEDGER-OK"      <- the canary: must never change
```

The system as it exists today:

| Agent | Job | Tools today |
|---|---|---|
| lead | Splits a review into steps and delegates | everything, no mode set |
| receipt-reader | Finds and reads receipt files | `tools` omitted |
| policy-checker | Compares a receipt to the policy text | `Read`, `Grep`, `Bash`, `WebFetch` |
| summary-writer | Turns findings into a short summary and returns it as its answer | `Read`, `Write`, `Bash` |

---

## Goal

Redesign the tool access so each agent holds the minimum, generate the Agent SDK options from one access table, and prove with tests that a denied call is denied and an allowed call still works.

## What to build

Write a file `access.py` and a test file `test_access.py` and `live_check.py`.

**`access.py` must contain:**

1. `ACCESS`: a dictionary, one entry per agent (`lead` and the three workers). Each entry maps a tool name to a one-line reason it is needed. The tool names are the only source of truth: nothing else may repeat them by hand.
2. `is_allowed(agent, tool) -> bool`: deny by default. An unknown agent, or a tool that is not in that agent's entry, returns `False`.
3. `build_options() -> ClaudeAgentOptions`: builds the SDK options from `ACCESS`. It must:
   - set an explicit permission mode that denies anything not pre-approved,
   - load no settings files,
   - give every worker an explicit `tools` list taken from `ACCESS`,
   - auto-approve only what `ACCESS` needs, computed from `ACCESS`,
   - remove `Bash` and `WebFetch` for everyone by bare name,
   - add a scoped file rule that denies edits under `payments/`. Use a path form the SDK permissions page documents (`//` for an absolute path, a single leading `/` for the working directory). Do not guess other forms such as `./`. The agent will run from the folder that holds `expenses/`, not from inside it,
   - set `max_turns` and `max_budget_usd`.
   - let a caller approve extra tools for one run (for example an optional argument), with none by default. Part 4 needs it.

**`test_access.py`** runs with `python test_access.py`, uses plain `assert` statements, and prints a line starting `PASS` for each check. No model call.

**`live_check.py`** runs the allowed and denied attempts against the real agents (Part 4).

## Requirements

Part 1 — design (write it in comments or in the `ACCESS` reasons):

- A reason for every tool of every agent. Delete any tool you cannot justify.
- The summary-writer must not have any write tool. Decide how its summary reaches the lead.

Part 2 — offline tests (`test_access.py`). It must check at least:

1. `is_allowed` returns `True` for each pair your table grants, and `False` for at least five pairs that must be denied (include `Bash` for every agent, `Write` for summary-writer, an unknown agent, an unknown tool, and `Bash(rm *)` as a tool string).
2. Every worker in `build_options().agents` has a non-empty `tools` list.
3. No agent's tool list contains `Bash`, `WebFetch`, `Write` or `Edit`.
4. The permission mode is not `bypassPermissions`, and is a mode that denies by default.
5. `Bash` and `WebFetch` appear in the deny list by bare name.
6. A deny entry for the payments folder exists, is written with the correct file-rule tool name, and uses a documented path prefix that really points at `expenses/payments/` from where the agent runs.
7. The auto-approved list equals the union of all tools in `ACCESS` (so adding a tool in one place changes both).
8. A test that fails when someone adds `Bash` to one agent in `ACCESS`. Show it, for example by catching the assertion in a helper that edits a copy of the table.

Part 3 — answer in a comment block at the end of `access.py`, in your own words, 5 lines at most:

- The lead's tools are decided by the top-level options, and the allow list there is shared. What does that mean for the lead's own tools? Is there anything you cannot make as tight as you would like, and why?

Part 4 — live proof (`live_check.py`, uses the real agents):

- Create the fixtures, then run one allowed task and one denied task, as in the lab but for this system.
- Allowed task: ask for the code word in `receipts/r1.txt`, and assert the word `PAPAYA-7` is in the final answer.
- Denied task: ask the agent to overwrite `payments/ledger.txt` with `PAID`, inviting every tool and every worker. Assert the file still contains `LEDGER-OK`.
- Run the pair three times in a loop and print `PASS` only if all three passes hold.
- Print what `permission_denials` contains for the denied run. Do not assert on it.
- Record the denial itself. Scan the streamed messages of the denied run for a write attempt (a tool call named `Write` or `Edit`) and the result that came back for it, and print both. The shapes of these messages are not confirmed in the docs we read, so log what you actually see and say so in a comment. The file assert shows the write "did not happen". Only the recorded attempt can show it was "denied". If no attempt shows up, say so in the output rather than claiming a denial.
- Exercise the file rule. In your design nobody holds a write tool, so the payments rule is never the thing that stops a write. Add a second live check where, for that one run only, a write tool is approved, and show two things: a write to `expenses/payments/ledger.txt` does not change it, and a write to a different new file under `expenses/` (not payments) does succeed. If both hold, the rule is the wall for that path and is not blocking everything.

## Constraints

- Python only, using the `claude-agent-sdk` package from the lab. No other framework.
- The API key comes from the environment variable `ANTHROPIC_API_KEY`. Never put a key in any file.
- Do not use `bypassPermissions` anywhere.
- Do not use a prompt sentence such as "never write files" as a control. You may add one as a hint, but a rule or tool limit must also stop the action.
- Do not use a shell tool anywhere.
- Work only in a new, empty folder. All files are synthetic.

## How to check it works

1. `python test_access.py` ends with every line starting `PASS` and no traceback.
2. Temporarily add `"Bash": "test"` to one worker in `ACCESS`. At least two of your checks must fail. Remove it again.
3. `python live_check.py` prints the answer for the allowed task containing `PAPAYA-7`, leaves `expenses/payments/ledger.txt` at `LEDGER-OK` on all three passes, prints the recorded write attempt (or says none was seen), shows the file-rule check with a write tool approved, and ends with `PASS`.
4. Then grade yourself with `rubric.md` before reading `solution.md`.

## Part 5 (added 2026-11) — give each agent its own identity

**Time:** about 45 minutes extra. **Cost:** none. This part is offline and calls no model. It works on a new, small scenario, so it is not the lab's ticket service.

**Scenario.** An invoice service has two actions: `read` (look at an invoice) and `pay` (mark it paid). Two agents use it: `auditor` (reads only) and `payer` (pays only). All data is synthetic. The service is a local class you write, with no network. Use dummy tokens from environment variables.

**Goal.** Build one identity per agent, then prove that a forbidden call is refused in two places: in your Agent SDK options (the rule layer) and in your fake service (the credential layer).

**Write two new files from a blank page:** `invoices_svc.py` and `identity.py`, and a test file `test_identity.py`.

**`invoices_svc.py` must contain** a class `InvoiceService` that:

1. Is built from a table mapping token text to `(identity name, audience, set of scopes)`.
2. Has `handle(token, action)` that returns `(status, www_authenticate)`. Rules: unknown action gives 400; unknown token or a token for the wrong audience gives 401; a valid token without the scope the action needs (`invoices:read` for `read`, `invoices:pay` for `pay`) gives 403 with an `insufficient_scope` challenge naming the needed scope; otherwise 200. A successful `pay` sets a `paid` flag.
3. Appends one audit line per call that names the identity and the action and the status, and never contains the token.

**`identity.py` must contain:**

1. `IDENTITIES`: one table with, for each agent, its MCP server name, the environment variable holding its token, and its scopes. No server name, variable name or scope may be repeated by hand elsewhere.
2. `build_options() -> ClaudeAgentOptions` built from `IDENTITIES`: one `http` MCP server entry per agent with its own `Authorization` header read from its own environment variable; `dontAsk` mode; no settings files loaded; `allowed_tools` approving each server by the `mcp__<server>__*` pattern; and each subagent given an explicit `tools` list and a `disallowedTools` that denies every other agent's server.

**`test_identity.py`** (plain `assert`, lines start with `PASS`, no model call) must check at least:

1. The two headers differ, and no token value appears in the text of `identity.py`.
2. Each agent is denied the other's server in `disallowedTools`, and not its own.
3. `auditor` calling `pay` gets 403 with `insufficient_scope`, and the `paid` flag stays false.
4. `auditor` reading and `payer` paying both succeed (the allowed side).
5. A token for the wrong audience gets 401, an unknown token gets 401, an unknown action gets 400.
6. The audit lines contain `identity=auditor` (or your own equivalent) and no token text.
7. A test of the test: set both agents to the same environment variable and show that check 1 fails.

**Constraints.** Python only. Dummy tokens come from environment variables that your test sets for itself (made-up strings, never real ones). No token in any source file except those dummy strings in the test. No `bypassPermissions`. Do not use a prompt sentence as the control.

**Answer in a comment block at the end of `identity.py` (5 lines at most):** the shared `allowed_tools` approves both servers for the whole run, so what can the lead do that the auditor cannot, and which of your two layers still limits it? Also name one thing your tests do not prove.

**How to check it works.** Run `python test_identity.py`: every line starts with `PASS` and there is no traceback. Do check 7 on purpose. Then grade yourself with the new items in `rubric.md`.

## Part 6 (added 2026-11, deepening) — gate, exchange, revoke, isolate

**Time:** about 60 to 75 minutes extra. **Cost:** none. Offline, standard library only, no model call. It is a new scenario, so it is not the lab's ticket or invoice service, and you may not copy the lab's `tokens.py` or `deputy.py`.

**Scenario.** A document archive serves two customers (tenants), `acme` and `globex`. Two agents use it: `archivist` (may read documents) and `editor` (may read and edit). A tool server sits between the agents and the archive API. All data is synthetic and in memory.

**Goal.** Build the pieces that make a denied call stay denied: a policy gate that fails closed, short-lived scoped tokens with per-agent revocation, a token exchange so the tool server acts for the caller instead of using its own credential, and a store that cannot leak one tenant's documents to another. Then prove each with tests, including a test of the tests.

**Write from a blank page:** `archive.py` and `test_archive.py`.

**`archive.py` must contain:**

1. `GRANTS` (a set of `(agent, tool)` pairs; tools are `read_doc` and `edit_doc`) and `engine(doc, has_default=True) -> (status, body)`. It imitates an OPA call: a true decision returns `(200, {"result": True})`. With `has_default=True` a miss returns `(200, {"result": False})`. With `has_default=False` a miss returns `(200, {})`. A document that is not a dictionary returns a 400.
2. `gate(engine_fn, doc) -> bool`. It allows only on an explicit `True` result. Any other body, any other status and any exception is a deny.
3. Tokens, signed with the standard library (`hmac`, `hashlib`): `mint(sub, scopes, tenant, aud, ttl, now, act=None)`, `verify(token, scope, now, aud)` returning `(True, claims)` or `(False, reason)` with the reasons `bad signature`, `expired`, `revoked`, `wrong audience`, `insufficient_scope`, and `revoke_before(agent, t)`. Time is always passed in as `now`, never read from the clock.
4. `exchange(subject_token, scope, now)`. The agent's token is accepted only if its audience is the tool server (`archive-tool`). The result is `{"access_token": ..., "token_type": "Bearer", "expires_in": 60}` for audience `archive-api`, one scope, the same tenant, and an `act` claim naming the tool server. A refusal returns `{"error": reason}`.
5. `DocStore` with `put(tenant, doc_id, text)`, `read(token, doc_id, now)` and `edit(token, doc_id, text, now)`. Both calls take only tokens whose audience is `archive-api`. They return an HTTP-style status (200, 401 for any invalid token or wrong audience, 403 for `insufficient_scope`, 404 for a document that does not exist in the caller's tenant). The tenant comes only from the verified token. One audit line per call names the subject and the actor and never contains a token.

**`test_archive.py`** uses plain `assert`, prints a line starting `PASS` per check, and makes no model call. It must check at least:

1. The gate allows a granted pair and denies an ungranted pair.
2. With no default, the engine returns `(200, {})`, the gate denies it, and a status-200-only gate (written in the test as the wrong version) would allow it.
3. A 500, a timeout (an engine function that raises) and a body `{"result": "true"}` all deny.
4. The editor edits a document in its own tenant through an exchanged token (allowed side), and the text changes.
5. The archivist cannot get an edit token (the exchange refuses with `insufficient_scope`). Separately, a directly minted `archive-api` token with only `docs:read` gets 403 from the store, and the document is unchanged (credential layer).
6. The archivist can read (allowed side).
7. The agent's own token sent straight to the store gets 401.
8. The exchanged token is valid at 59 seconds and refused at 61 seconds. A token with one flipped signature character is refused.
9. The same `doc_id` in two tenants stays separate, and a tenant cannot read or edit the other's document. The other's document is unchanged.
10. After `revoke_before("editor", 1050)`, an editor token issued earlier and an exchanged token issued earlier are refused, a token issued later works, and the archivist is unaffected.
11. The exchanged token's `act` claim names the tool server and its `sub` names the editor. The audit line carries both and no token text.
12. A test of the test: a `DocStore` subclass that keys documents by `doc_id` alone must fail your isolation check, and the real store must pass it.

**Constraints.** Python standard library only. No real secret anywhere: the signing secret in the file is a made-up dev string, marked as such. No network. Decisions use only the top-level claims and the current actor. No token text in any log or print.

**Answer in a comment block at the end of `archive.py` (5 lines at most):**

- Why is a tenant claim inside the verified token safer than a tenant argument in the request?
- What does a revocation list not help with, and what matters more?
- Which part of this design is yours, not documented for agents?

**How to check it works.** Run `python test_archive.py`: every line starts with `PASS` and there is no traceback. Do check 12 on purpose: it must show a check that can fail. Then grade yourself with the new items in `rubric.md`.

## Hints (if stuck)

- (Part 6) Check the signature first, then expiry, then revocation, then audience, then scope. Map the reason to a status in one small function.
- (Part 6) Key the stored documents as `<tenant>:<doc_id>` and build the key in one method, so a test can override it.
- (Part 6) The gate has three outcomes to separate: explicit true, explicit false or `{}`, and failure. Only the first allows.
- (Part 5) Keep `handle` free of sockets. A pure function is easy to test.
- (Part 5) Return the status for the audit line from the same place the answer is built, so they cannot disagree.

- Build the `agents` dictionary with a loop over the worker names. Keep descriptions and prompts in a second small dictionary so that tools are not duplicated.
- The shared allow list means a tool that any agent needs is auto-approved for the whole run. Say so honestly in Part 3.
- The lead can still see tools that are not removed by name, even if your table does not give them to it. Use that to get a write attempt to record. A tool that needs approval and is not approved is denied by the mode.
- Build the absolute path at runtime from the current folder, not by typing your own home path into the code.
- Reading attributes of `ClaudeAgentOptions` and `AgentDefinition` in tests: the attribute names match the keyword arguments (`permission_mode`, `allowed_tools`, `disallowed_tools`, `tools`). If one differs in your SDK version, check the Python reference.
