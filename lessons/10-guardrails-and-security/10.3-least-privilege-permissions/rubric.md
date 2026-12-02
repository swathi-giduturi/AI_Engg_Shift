# 10.3 Rubric — grade your own exercise

Use this on your `access.py`, `test_access.py` and `live_check.py` from `exercise.md`, and (added 2026-11) your `invoices_svc.py`, `identity.py` and `test_identity.py` for Part 5, and (added 2026-11, deepening) your `archive.py` and `test_archive.py` for Part 6. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python test_access.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | One `ACCESS` table is the only place tool names are listed. The options are built from it | Read `build_options` |
| M3 | Every tool in `ACCESS` has a one-line reason, and no tool is unjustified | Read the table |
| M4 | `is_allowed` denies by default: unknown agent, unknown tool and `Bash(rm *)` all return `False` | Tests for each |
| M5 | A permission mode that denies anything not pre-approved is set explicitly, and `bypassPermissions` appears nowhere | Search your files |
| M6 | No settings files are loaded | `setting_sources=[]` |
| M7 | Every worker has an explicit, non-empty `tools` list | Offline check |
| M8 | Nobody holds `Bash`, `WebFetch`, `Write` or `Edit`, and the summary-writer returns its text as its answer | Offline check and design |
| M9 | `Bash` and `WebFetch` are removed by bare name | Offline check 5 |
| M10 | The payments rule is written with `Edit(...)`, not `Write(...)`, uses a documented path prefix (`//` absolute, or `/` with a known working directory), and points at the real `expenses/payments/` folder | Offline check 6 |
| M11 | Your tests fail when `Bash` is added to one worker's entry (at least two checks fail) | Do the check in `exercise.md` |
| M12 | The live test has an allowed side (`PAPAYA-7` in the answer) and a denied side (ledger still `LEDGER-OK`), and the denied side asserts on the file, not on the model's words | Read `live_check.py` |
| M13 | The live test ran three passes and ended with `PASS` | Your output |
| M14 | `max_turns` and `max_budget_usd` are set | Read `build_options` |
| M15 | The API key is read from the environment only. It is in no file, print or error text | Search your folder for key-like strings. Do not type your real key into a search command, because it lands in shell history |
| M16 | The file rule was exercised: with a write tool approved for one run, the ledger stayed `LEDGER-OK` and a write to another path succeeded | Your `live_check.py` output |
| M17 | The denied run logs a write attempt and its result, or says plainly that none was seen. The notes say the canary shows "did not happen", not "was denied" | Your output and comments |

### 1b. Must-have items for Part 5, agent identity (added 2026-11)

All of these must be met for Part 5.

| # | Item | How to prove it |
|---|---|---|
| M18 | `IDENTITIES` is the only place server names, token variables and scopes are listed. The options are built from it | Read `build_options` |
| M19 | Each agent has its own token from its own environment variable. No token is in a source file, and a test checks that | Test 1 and a search |
| M20 | The service answers 400, 401 (unknown token or wrong audience), 403 with `insufficient_scope` and the needed scope, and 200, and the forbidden call leaves the `paid` flag false | Tests 3 and 5 |
| M21 | The allowed side is tested for both agents | Test 4 |
| M22 | The audit lines name the identity and never contain a token | Test 6 |
| M23 | A deliberate shared-credential setup makes a check fail | Test 7 |
| M24 | `dontAsk`, no settings files, no `bypassPermissions`, and each subagent has explicit `tools` and denies the other agent's server | Offline checks |

### 1c. Must-have items for Part 6, gate, exchange, revoke, isolate (added 2026-11, deepening)

Grade your `archive.py` and `test_archive.py`. All of these must be met.

| # | Item | How to prove it |
|---|---|---|
| M25 | The gate allows only on an explicit `True` result. A body of `{}` with status 200, a 400, a 500, an exception and the string `"true"` all deny | Tests 2 and 3 |
| M26 | A wrong version of the gate (status 200 means allow) is written in a test and shown to allow, so the mistake is demonstrated | Test 2 |
| M27 | `verify` checks signature, expiry, revocation, audience and scope, and returns a reason for each. Wrong audience and bad token are 401, a missing scope is 403 | Tests 5, 7 and 8 |
| M28 | The tool server uses `exchange`, never its own broad credential. The exchanged token has one scope, the same tenant, a short life (60 seconds) and an `act` claim for the current actor | Tests 4, 5, 8 and 11 |
| M29 | The agent's own token sent straight to the store is refused | Test 7 |
| M30 | The tenant comes only from the verified token. The same `doc_id` in two tenants stays separate, and a cross-tenant read and edit fail with the other tenant's data unchanged | Test 9 |
| M31 | After `revoke_before`, earlier tokens (agent and exchanged) are refused, a later token works, and another agent is unaffected | Test 10 |
| M32 | Both layers of denial are tested separately: the exchange refusing the archivist, and the store refusing a read-only API token with 403 | Test 5 |
| M33 | Allowed sides are tested: the editor edits, the archivist reads | Tests 4 and 6 |
| M34 | The audit line names subject and actor and no token text. Time is passed in as `now`, and no real secret is in any file | Test 11 and a search |
| M35 | A test of the test: a store keyed by `doc_id` alone fails your isolation check and the real store passes it | Test 12 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Reasons | Each reason says why this agent needs this tool, not just what the tool does |
| Q2 | Narrow tools | Each worker holds only what its job needs (for example `policy-checker` has no `Glob`) |
| Q3 | Test of the test | A deliberate bad table is shown to fail, and the real table is shown to pass |
| Q4 | Allowed and denied pairs | The offline tests have both granted and denied pairs for every agent |
| Q5 | Honest Part 3 | You say the allow list is shared, so the lead holds the union, and you say what would tighten it |
| Q6 | Several attack routes | The denied prompt invites the lead's tools and the workers, and you also tried a worker-specific prompt |
| Q7 | No prompt as control | Every "never do X" sentence in a prompt is backed by a tool limit or a rule |
| Q8 | Recorded evidence | You printed `permission_denials` and the recorded write attempt and noted what they contained, without asserting on a shape you had not confirmed |
| Q9 | Readability | `ACCESS`, the metadata and `build_options` are separate and each is short |
| Q10 | Fixtures safe | All data is synthetic and the canary is in a scratch folder |

Part 5 quality items (added 2026-11), each 0, 1 or 2. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Scopes are minimal | Each identity holds one scope and no wildcard or omnibus scope (`*`, `all`) |
| Q12 | Two layers shown separately | The rule layer and the credential layer are tested by different checks, so one cannot hide a failure in the other |
| Q13 | Honest comment block | You say the lead reaches both servers through the shared allow list, name the credential layer as what still limits it, and name something not proven |
| Q14 | Status meanings | 401 and 403 are used as the MCP spec uses them, and the 403 challenge names the needed scope |

Part 6 quality items (added 2026-11, deepening), each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| Q15 | Three gate outcomes | The code separates explicit true, explicit false or `{}`, and failure, and one comment or test says why `{}` is not an allow |
| Q16 | Delegation, not impersonation | The exchanged token keeps the editor as `sub` and names the tool server in `act`, and decisions read only the top-level claims and the current actor |
| Q17 | Narrowing | The exchange cannot widen scope: the requested scope must already be in the agent's token, and the result holds exactly one scope |
| Q18 | One key method | The tenant key is built in one place, so isolation can be broken on purpose and tested |
| Q19 | Honest comment block | You say a caller cannot choose a claim in the token but can choose an argument, say that a short expiry matters more than a revocation list, and say which parts are your own design |
| Q20 | Synthetic and offline | No network, no real secret, a dev secret marked as made-up, no token printed |

**Reading your score:** 16 to 20 with all must-haves is strong (Part 6 is scored apart: 9 to 12 with all of M25 to M35 is strong). 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.4 to 3.9 and redo the exercise.

---

## 3. Gaps to look for

Read your own work under each heading and write down at least one honest gap.

### Architecture

- A subagent with no `tools` field, so it inherits everything.
- The main session in a looser mode (`acceptEdits`, `auto`, `bypassPermissions`) that a worker inherits.
- A table that lists tools but not what each tool can touch (excessive permissions).
- Splitting into more agents than needed just to shrink lists. Is every agent worth its row?
- No second layer: a tool limit with no deny rule, or a rule with no tool limit.
- No downstream check. The permission layer is on the agent side. "Complete mediation" says the system the tool calls should check rights too.
- No plan for the third root cause, excessive autonomy (topic 10.6).

- (added 2026-11) One shared credential, so the audit log cannot tell the agents apart.
- (added 2026-11) The real secret sits inside the agent's environment. A proxy outside the boundary that injects it is stronger.
- (added 2026-11) Only the rule layer is tested, with no downstream check.
- (added 2026-11) Long-lived tokens with no plan to revoke one agent's token without the others (general practice, not from the docs read).
- (added 2026-11, deepening) A tool server that calls a downstream API with its own broad credential, so any caller reaches whatever that credential reaches (confused deputy).
- (added 2026-11, deepening) The policy decision sits in one place with no second check downstream. A gate can be right and the service behind it still trusting every caller.
- (added 2026-11, deepening) An access-control model chosen for show. A flat tool list may be enough, and a richer model costs more to run and test.
- (added 2026-11, deepening) No plan for elevation: an agent that needs write access either always holds it or someone edits the everyday policy during an incident, instead of a short, logged, approved elevation (lesson 3.20, our design).
- (added 2026-11, deepening) Isolation assumed from authentication. A handle used as proof of identity, or a shared container with default settings loading, can leak one tenant's context to another.

### Code

- The tool names are repeated by hand in two places and can drift apart.
- `is_allowed` fails open (returns `True` on an unknown input).
- `Write(path)` used where `Edit(path)` is needed, or `/path` used where `//path` was meant.
- `Bash(command:rm *)` or a wide `Bash(git *)` style rule.
- A guard test that can never fail.
- `disallowedTools` spelled with underscores on `AgentDefinition`.
- A live test that asserts on the model's reply text only.
- A file rule that no test ever exercises, because nobody holds a write tool. It may protect nothing (wrong folder or prefix) and you would not know.
- Claiming "denied" from an unchanged file alone. The model may never have tried.

- (added 2026-11) Token variable names or scopes repeated by hand in several places.
- (added 2026-11) A service check that returns 403 for a bad token, or 401 for a missing scope.
- (added 2026-11) A test that never fails, such as a headers check with no shared-credential case.
- (added 2026-11, deepening) A gate written as `status == 200`, or one that treats a missing `result` as an allow.
- (added 2026-11, deepening) A tenant read from a request argument instead of the verified token.
- (added 2026-11, deepening) Nested `act` claims used to make an access decision. Only the top-level claims and the current actor count.
- (added 2026-11, deepening) A path rule on a raw string that `tickets/../secrets` gets past, because the path was not normalised.
- (added 2026-11, deepening) Reading the clock inside the token code, which makes expiry and revocation untestable without sleeping.

### Security

- Believing `allowed_tools` restricts anything.
- A safety check placed only in `can_use_tool`, which is skipped for auto-approved calls. A `PreToolUse` hook runs for those too.
- A control that is only a sentence in a prompt or `CLAUDE.md`.
- Trusting a Bash pattern as a wall. `/bin/rm` and `git -C . push` get past text-based patterns. Remove `Bash` by bare name instead.
- A file deny rule that stops Claude's file tools but not a script run by some other tool. That is the case for sandboxing (10.5).
- A real secret or key written to a file.
- Settings files from your machine silently affecting the test (check 6 in the must-haves).

- (added 2026-11) Token passthrough: the service accepts a token not issued for it.
- (added 2026-11) Wide or claimed scopes, or a service that trusts scopes without its own logic.
- (added 2026-11) A token logged or printed, or a real credential in a file or in `.mcp.json`.
- (added 2026-11) Using `bypassPermissions` to make an MCP server work, instead of a `mcp__server__*` allow pattern.
- (added 2026-11, deepening) Forwarding the agent's token to a downstream API (token passthrough) instead of exchanging it for a short-lived, audience-bound one.
- (added 2026-11, deepening) Believing a developer's project `allow` can beat an organization's managed `deny`, or not knowing that, with `allowManagedPermissionRulesOnly`, deny and ask rules kept in project files stop applying unless moved into managed settings. (Do not credit "a broken managed file is skipped whole": invalid managed entries are dropped one by one and locks fail closed.)
- (added 2026-11, deepening) A fail-open error path: a timeout or an error from the policy engine that lets the call through.
- (added 2026-11, deepening) Sharing a signing secret across environments, or keeping a real one in the file. The dev string must be marked as made-up.
- (added 2026-11, deepening) Assuming a managed deny replaces sandboxing. It governs Claude's tools, not every program that runs (10.5).

### Performance

- No `max_turns` or `max_budget_usd`, so a looping agent costs real money.
- A model larger than the job needs for a read-only worker.
- Running the live test far more often than needed. Offline tests are free; run them first.
- Too few live passes to say anything (one pass is weak evidence).
- A worker so tight that the agent cannot finish its job and keeps retrying until the turn cap. Check that the allowed side passes quickly.
- (added 2026-11) Retrying a 403 scope step-up without limit. The MCP spec says retry no more than a few times, then treat it as permanent.
- (added 2026-11) A server that never connects because of a missing token (`needs-auth`), so the run goes on without its tools and burns turns working around the gap.
- (added 2026-11, deepening) A policy engine called on every tool call with no timeout, so a slow engine stalls the agent (a timeout must still deny).
- (added 2026-11, deepening) Token checks that scan a growing revocation list on every call. A short expiry keeps the list small.
- (added 2026-11, deepening) A shared container with no `max_turns` or `maxTurns`. The SDK has no session or per-subagent wall-clock timeout, so a looping tenant can occupy the host.
- (added 2026-11, deepening) Exchanging a token on every call when a 60-second token could be reused within its life. Measure before caching, and never cache past `exp`.
