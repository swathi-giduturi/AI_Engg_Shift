# 15.2 Rubric — grade your own exercise

Use this on your `route_kit.py` and `comparison.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output or the sentence that proves it. If you cannot, the item is not met.

---

## 1. Must-have items

All must be met.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_routes.py` runs to the end and every line starts with `PASS` | Run it; you did not edit the checks |
| M2 | `load_settings` takes a dict, applies the defaults, and raises `ValueError` naming `ROUTE` or `GCP_PROJECT_ID` | Checks 1a to 1g |
| M3 | No secret, key or real project ID is in any file; `ANTHROPIC_API_KEY` is not read or copied | Check 1h; search your folder for the variable name and for any quoted ID |
| M4 | Model IDs: direct unchanged, Bedrock `anthropic.` prefix, Vertex plain for current models and `@date` for dated ones | Checks 2a to 2d |
| M5 | Endpoint table matches the lesson: global, `us`/`eu` multi-region hosts, regional host pattern, 10 percent premium on the last two | Checks 3a to 3e |
| M6 | Vertex and Bedrock gap lists are separate and differ in web search only | Checks 4a to 4d; read the two tables |
| M7 | An unknown feature name raises instead of passing | Check 4g |
| M8 | `make_client_and_model` builds the client only through the factory, with the right arguments per route, and imports the real classes only inside a function | Checks 5a to 5g; read the imports at the top of your file |
| M9 | `preflight` makes no network call and returns the right problems | Checks 6a to 6e |
| M10 | `comparison.md` has all eight rows and all three columns, a source tag on every cell, and a "not verified" list | Read it against `exercise.md` Part B |
| M11 | No cell of `comparison.md` states a fact that is not in `lesson.md`, `resources.md`, the 2.2 lesson or your 15.1 notes | Check each tag |

**Part D must-haves (added 2026-11, deepening).** Grade `ops_kit.py` from `exercise.md` Part D. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M12 | `check_ops.py` runs to the end and every line says `PASS`, with no edits to the checks | Run it |
| M13 | Credentials follow the ADC order (env variable, gcloud file, attached service account), blank counts as unset, nothing found raises, and a key file or personal login in production warns | Checks D1a to D1i |
| M14 | Cache write tokens count as input tokens in `max_safe_rpm` and cache read tokens do not (the quota tables label the limit "uncached and cache write"; resources.md fact 49) | Checks D2a (487, not 2,000) and D2g (2,000, not 487) |
| M15 | Batch records have no `model` key, keep `anthropic_version` in the body, stay on one line each, and blank prompts raise with their position | Checks D3a to D3i |
| M16 | Cache minimums are a per-model table, and an unknown model or TTL raises | Checks D4a to D4f |
| M17 | `audit_design` keeps conflicts (a stated fact) apart from untested items (a gap the pages leave open) | Checks D5c and D5d; read the strings |
| M18 | No network, clock, randomness or environment read inside `ops_kit.py`; no real project ID or key | Read the imports and the file |

---

## 2. Quality items

Score each 0 (missing), 1 (partly), 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages | Each says what is wrong and which variable or value caused it, and what to use instead where that is known |
| Q2 | Names and constants | Route names, endpoint types and feature names are defined once; no string typed in two places |
| Q3 | Tables as data | Gap lists are data, not an `if` chain; adding a feature or route means editing a table |
| Q4 | Testability | Nothing in `route_kit.py` needs the network, a credential or a global to run its logic |
| Q5 | Separation | Reading settings, translating names, checking features and building clients are separate small functions |
| Q6 | Comments on assumptions | The 8-digit rule, the direct-route inference and the premium note are each marked in a comment |
| Q7 | Comparison clarity | A reader can pick a route from your page in two minutes |
| Q8 | Honesty in the page | "Not in resources.md" is written where the source is missing; inferences are labelled as such |
| Q9 | Residency reasoning | Your page says global is the recommended endpoint (the docs state no default value) and names the cost and model limits of the other two endpoint types |
| Q10 | Loop impact | Your page names the three places the loop changes and gives a number from your own lab or paper count |

**Part D quality items (added 2026-11, deepening).** Score 0, 1 or 2 each. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Assumptions marked | The 0.8 headroom (team advice), blank-as-unset, the cache-reads-excluded quota rule ("tables imply"), and the `>=` cache boundary each have a comment saying they are not from the pages |
| Q12 | Tables as data | Cache minimums and write multipliers sit at the top as data, not in `if` chains |
| Q13 | Honest messages | Errors name the value; the audit text separates "the pages say" from "no page confirms" |
| Q14 | Edge cases | Zero-token kinds skip their limit, results round down, a long prompt with a newline stays on one line |

**Reading your score:** 16 to 20 with all must-haves is strong. (Part D is scored on its own: 7 to 8 is strong.) 11 to 15: fix the zeros and rerun. 10 or below: redo the lesson sections that match your zeros.

---

## 3. Gaps to look for

Write down every gap you find in your own work under each heading.

### Architecture

- Does the loop file still contain `if route == ...` or a project ID? The choice of route should live in one place.
- Is the real client built at import time, so nothing can be tested without a cloud account?
- Does each cloud have its own gap table, built from its own list, rather than one derived from or aliased to the other?
- Is the "newer than Sonnet 4.6" decision hidden inside the code? resources.md gives no rule for it, so it should be an explicit input.
- Is there a route-specific code path in the loop itself? The lesson says the loop should not change.
- Did you plan for the other Google offering (Anthropic managed)? It is a different client and host; mixing them is common mistake 8.
- (Added 2026-11, deepening.) Does your design say where the identity comes from in production (attached service account) and where it comes from on a laptop (gcloud login), and does it stop a laptop login or key file reaching a server?
- Does your audit design promise something no page confirms (for example Claude inside a VPC Service Controls perimeter, CMEK for online prediction, Claude-specific retention)? Unverified items belong in a separate list.
- Is batch treated as "not available" because the unsupported list names the Message Batches API? Google's own batch job exists, with its own limits (no global endpoint, same-region table).

### Code

- A default that silently picks a route when `ROUTE` is missing.
- A blank string accepted as a project or a region.
- Feature checks that return `[]` for an unknown name.
- Any string compared against a literal that is typed separately from where the value is produced, so the two can drift apart.
- A final fall-through branch that returns one route's format for any route it did not explicitly handle.
- A model-ID rule that only handles the case you tested.
- Mutating a shared table or dict.

### Security

- A project ID, token or key in code, comments, tests or the comparison page.
- Printing settings or the environment in an error message.
- Reading `ANTHROPIC_API_KEY` in code for the Vertex route, or telling a reader to look for one. There is no Anthropic organization on this route (overview page); that no Anthropic key is needed is the team's inference from the google-managed setup steps.
- Skipping the IAM point on your page: the caller needs a role with `aiplatform.endpoints.predict`, and it should be narrow, not an owner role. (The narrow-role advice is the content team's judgement, not from the docs.)
- Ignoring logging: prompts and completions are only logged if you turn on request-response logging, and Anthropic recommends keeping at least 30 days.
- A throwaway project left alive after the lab, with a live billing account.
- (Added 2026-11, deepening.) A service account key file in a repository or image, or `GOOGLE_APPLICATION_CREDENTIALS` set on a server without checking what the file is.
- Turning on request-response logging with a wide-open BigQuery dataset: it stores full prompts and responses. Restrict `aiplatform.endpoints.setPublisherModelConfig` and the dataset first.
- Assuming Data Access audit logs are on. They are off by default.
- Forgetting that `vertexai.allowedModels` also blocks the token counting endpoint until `count-tokens:predict` is allowed, and that `web_search` is denied by default in an organization.

### Performance

- Choosing `us`, `eu` or a single region with no residency rule behind it: a 10 percent premium on 4.5 and later models for nothing.
- Choosing a regional endpoint and expecting newer models to work.
- No budget alert before the lab.
- A preflight that is skipped, so an unsupported feature is found by a failed paid call instead of a free check.
- Forgetting the limits that shape big agents: the 30 MB request payload limit, quotas owned by Google Cloud, and the context window (1M for the listed newer models, 200k for others).
- Comparing on price without a source: resources.md records no pricing page, so any cost claim beyond the 10 percent premium is unsupported.
- (Added 2026-11, deepening.) Counting only `input_tokens` against the input quota: cache write tokens count too (the tables label the limit "uncached and cache write"), so capacity is overestimated. The opposite gap: adding cache read tokens, which the tables imply are excluded, so capacity is underestimated. Mark the rule "tables imply" in a comment.
- Retrying 429 at full speed or without a cap and jitter, or retrying 400-class errors that waiting cannot fix.
- Using one cache minimum for all models, or expecting a cache hit from a prompt below the minimum (no error is raised).
- Planning on Provisioned Throughput with the global endpoint: it needs a regional endpoint, so firm capacity conflicts with the recommended endpoint.
- Planning at 100 percent of quota with no headroom for bursts.

---

## 4. After grading

1. Fix every must-have gap and rerun `check_routes.py`.
2. Pick the two lowest quality scores and fix them.
3. Write three lines in your notes: one thing right first time, one gap found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
