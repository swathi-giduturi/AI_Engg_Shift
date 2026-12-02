Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 15 — Milestones

You build this alone. Each milestone gives requirements, hints (not answers) and a way to check your work. If you are stuck after a real try, `starter.md` has a fallback for each part. `solution.md` is for after the lab.

Read `README.md` first for setup, cost and the spending limit. Never put a secret in a file. Use environment variables.

**Code quality:** learning prototype, not production.

## The made-up company

Everything here is invented.

- **Northgate Mutual** is an insurer in the EU. Claims staff use an assistant to look up a claim's status and to add a note to a claim.
- The company runs on AWS today. Identity, billing and logs are in AWS. A small analytics team has a Google Cloud project.
- Company policy (made up): claim data is processed in an EU geography where possible. No real customer data in development. Zero retention is preferred for claim text, and compliance decides.
- The business wants these features. Only the first three are must-haves.
  1. tool use (the assistant calls tools)
  2. prompt caching
  3. structured outputs
  4. the Files API (upload claim PDFs)
  5. web search (check a garage's details)
  6. Message Batches (overnight bulk runs)
- The assistant makes no payout decision. A human adjuster decides. This is an assumption legal must confirm.

---

## Setup check

**Do this.** Make the working folder and virtual environment from `README.md`. Write `check_env.py` that prints, for each variable named in the README table, only "set" or "not set". It must never print a value.

**Hints**
- `os.environ.get(name)` returns `None` when a variable is missing.
- You met this idea in topic 1.6 and in the 15.1 lab.

**Check it works.** Run it once with nothing exported. Every line says "not set". Export a fake value such as `ANTHROPIC_API_KEY=not-a-real-key`, run again, and see one "set". Then unset it. No value appears in the output.

---

## Milestone 1 — One agent, one config function, a fake route

**Goal.** Your agent loop runs on any route by changing one setting. You prove it with no account.

**Requirements**
1. A `company.py` with two client tools: `get_claim_status(claim_id)` and `add_claim_note(claim_id, note)`. Use the synthetic claims in the table below. An unknown claim ID must produce an error result, not a crash.
2. An agent loop in `agent.py` that works on the 2.2 pattern: loop on `stop_reason`, run each `tool_use` block, send `tool_result` blocks back, stop at `end_turn`, and stop after at most 10 turns. It returns a record with the answer, the turns, the stop reasons and the total input and output tokens.
3. A `routes.py` with one function, `make_client_and_model(route)`. It handles `"direct"`, `"bedrock"`, `"vertex"` and `"fake"`. A mistyped route raises `ValueError`.
4. A `fake_client.py` whose `FakeClient` has a `messages.create(**kwargs)` method that returns a scripted three-step conversation.
5. A `run_routes.py` that takes route names on the command line, runs the agent on each, and writes one record per route to `route_evidence.json`. A route that fails records the error type and message instead of crashing the whole run.

Synthetic claims:

| claim_id | status |
|---|---|
| C-1001 | awaiting documents |
| C-1002 | approved |

Task text for every run: `Claim C-1001: tell me its status, then add the note "Customer called today."`

**Hints**
- Pass the client into `run_agent(task, client, model)`. Do not build it inside the loop. This is the same idea as in 15.1 step 8 and 15.2 Part 1.
- Import each cloud client inside its own branch. Then a missing extra only breaks that route.
- Direct route: `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY`. Bedrock route: `AnthropicBedrockMantle(aws_region=...)` and a model ID with the `anthropic.` prefix. Vertex route: `AnthropicVertex(project_id=..., region=...)` and a plain model ID. See 15.1 lesson sections 3.7 and 5, and 15.2 lesson section 5, Part 1.
- For Bedrock, `anthropic.claude-sonnet-5` is listed as open to all Bedrock customers. `anthropic.claude-sonnet-5-5` says "See Access". Let an environment variable override the model so you can follow your own console.
- When a variable is missing, raise an error that names the variable. Never include its value.
- Reading usage: use `getattr` so a client with no `usage` does not crash.

**Check it works**
- `python run_routes.py fake` prints one line for the fake route and writes the JSON. For the starter fake script you should see 3 turns, stop reasons `['tool_use', 'tool_use', 'end_turn']`, and 300 input and 60 output tokens. If your own fake script differs, your numbers differ. Say which.
- `python -c "from routes import make_client_and_model as m; m('typo')"` fails with a clear `ValueError`.
- Ask for `bedrock` with no `AWS_REGION` set. The run records a failure that names the missing variable. It does not print a secret.
- Search your files for any token or key: none.

---

## Milestone 2 — Run the routes you can reach and record the evidence

**Goal.** For each of the three routes, you have a record of what ran, or a paper record of what would change. You list what had to change, as in 15.1 and 15.2.

**Requirements**
1. Run `fake` (free). Then run each live route you have access to, at most 3 live runs per route.
2. For each live route, record: client class, model ID, region value, stop reasons, turns, input and output tokens, and the real error text of any failure.
3. For each route you cannot reach, fill the same fields from the docs and mark every cell "paper".
4. Write `what-changed.md` with the headings Code, Environment, Console and IAM, Did not change, and Real error messages. Write one row per route for Code and Environment.
5. Break one thing on purpose on one live route, record the real error text, then fix it. Pick from the lessons' common mistakes: a direct-API model ID on Bedrock, a missing Region, a leftover bearer token overriding a role (Bedrock), or a Bedrock model ID on Vertex.
6. Add a comparison table with at least these rows: client, install, auth, model ID form, region and residency, billing, who sets quotas, web search, other unsupported features, logging. Every cell has a source name and a "Checked:" date.

**Hints**
- Two gates on Bedrock: model access in the console, and IAM permission. A third thing on Vertex: the model is enabled for the project. On Vertex, the SDK login is not the same login as `gcloud auth print-access-token`.
- The loop code should not change between routes. If you had to change it, write down exactly what.
- Do not work out money from token counts. No price was verified in the topics. Report tokens only.
- Copy error text only after you read it for anything secret.

**Check it works**
- `route_evidence.json` has one record per route you ran, each with `ok` true or false.
- Your `what-changed.md` covers at least these points for each cloud route: client class changed; no `ANTHROPIC_API_KEY` used; AWS credentials or Google login instead; a region is needed; model ID form; what must be enabled in the console; tools and stop-reason handling unchanged (or exactly what changed); features missing; billing, quotas and support belong to the cloud.
- Each "paper" cell can be traced to a lesson section.

---

## Milestone 3 — Check the agent's features against every route

**Goal.** A small program says which wanted features a route cannot give you. A plain "hello" call would not show this.

**Requirements**
1. A `features.py` data module holding, per route, the set of unsupported features. Take it from 15.1 lesson section 3.9 and 15.2 lesson section 3.8. The direct route has an empty set. That is an inference from the two cloud pages, not a direct-API page. Write a comment that says so.
2. A `route_check.py` with `gaps(wanted, route)`. It returns the sorted wanted features that the route does not support.
3. A feature name that is not in your data raises `ValueError`. A typo must not pass as "supported".
4. At least four `pytest` tests. They must cover: Bedrock flags the Files API and web search; Vertex flags the Files API but allows web search; direct has no gaps; a typo is rejected.
5. A short `redesign.md`: for every gap the company's six wanted features hit on the route you lean towards, write what you would do (drop it, or rebuild it as a client tool your code runs).

**Hints**
- Names like `files_api` and `web_search` are your own labels. Keep one spelling.
- The two cloud lists are not identical. Compare them line by line. 15.2 lesson mistake 11 is about this.
- A server tool runs on the provider's side. A client tool runs in your code. The gap is on the server-tool side (15.1 lesson section 3.9).
- Message Batches and the Files API are missing on both clouds.

**Check it works**
- `pytest` passes.
- For the six wanted features, the Bedrock result has gaps and the Vertex result has fewer. Your two results differ in exactly one feature.
- Change one test to expect a wrong answer. It fails. Restore it.

---

## Milestone 4 — The data-handling review

**Goal.** A written review of the Northgate assistant that a compliance reviewer could sign off or reject. Every claim has evidence, or is marked OPEN with an owner and a date.

**Requirements**

Write `review.md` with these parts, in this order.

0. **Frameworks.** A table with columns Question, Answer, Status, Owner. Rows: EU AI Act tier (assumed), your role (assumed), users told they talk to a machine, activity logging, and versions and dates checked. Add the Govern, Map, Measure and Manage table, pointing at parts of your review. Say plainly this is an assumption for legal to confirm.
1. **System and data flow.** One paragraph and one diagram. Name every store and every outside company.
2. **Data inventory.** One row per data type, with these columns: field, personal data (yes or no and why), source, purpose, stored in, who can read, retention, deletion method. Cover at least: claim text, the note text, memory, traces, audit record, an evaluation set, error reports, backups, and what the model vendor keeps.
3. **Legal basis and purpose.** Written as an assumption, owner legal.
4. **Processors.** For each of the three routes, who is the processor. Say whether a contract exists.
5. **Route lines.** For each route: retention (route, model, and every feature you use), and residency (what you can show and what you cannot). Keep inference geography and storage geography as two lines.
6. **Access control.** Point to a test where a user is refused a document. Use your own, or the stores in `starter.md`.
7. **Audit evidence.** A short sample, with ids only.
8. **Deletion test.** A scan of every store for one fake person, an erasure that you run, and a second scan. Report the result honestly.
9. **Conflicts and open items.** At least the erasure against audit-log conflict.
10. **Sign-off checklist.** A table with columns `#`, `Criterion`, `Status`, `Evidence`, `Owner and date`. Status is only PASS, FAIL or OPEN. End with a `Reject if:` line.

Also write `review_check.py`. It reads `review.md` and reports problems: a status that is not PASS, FAIL or OPEN; a PASS with no evidence; an OPEN with no owner or no date in `YYYY-MM-DD` form; no `Reject if:` line.

For the deletion test, write `scan.py` with `find_text(terms)` (which stores contain the person) and `erase_subject(...)`. Use the stores in `starter.md`, or your real Project 3 stores if they are usable.

**Hints**
- Lesson 15.3 section 4 has the steps in order, and section 5 has a fragment. Use its structure, not its words.
- The audit record holds ids, not names, so the scan should not find the person there. Pseudonymised ids can still be attributed with extra information, so ask legal. Do not claim they are anonymous.
- A document delete is not an erasure. Think about every place data lands, including the ones you forgot in 15.3 (evaluation data, error reports, backups, the vendor side).
- A PASS on the stores you scanned says nothing about stores you did not scan.
- Who is the processor depends on the route (15.3 lesson section 3.4).
- Retention depends on route, model and feature. Under zero retention, check each feature you use against the eligibility table. The Files API and Batch are not eligible. Under Legacy ZDR the API accepts a "Not eligible" feature, so acceptance is not evidence.
- Covered Models need 30-day retention. Check whether your model is one.
- On Bedrock, retention is a mode set per Region, per account or project. Set it as OPEN unless you checked. Both printed policy statements are needed to claim the whole organisation is locked to `none`, and that reading is team inference.
- The retention period is for the compliance owner to set. Write PROPOSED with a number and a reason, never "the law requires".
- For the AI Act, use the four tiers as a classification exercise. Your tier and role are OPEN assumptions with an owner. Read the European Commission page yourself and write the date you read it. Dates moved once already.
- Do not list any NIST AI 600-1 risk. The 15.3 lesson could not read it.
- Under Art. 9(1), data concerning health is special-category data. Claim notes might hold some. Raise it as an open question for legal.
- Use synthetic data in every screenshot and sample.

**Check it works**
- `python scan.py` (or your own driver) shows the person found in several stores, then, after a naive document delete, still found in other stores, then clean after your full erasure. It must not say "erasure works everywhere".
- `python review_check.py review.md` prints no problems on your finished review.
- Change one PASS row to an empty Evidence cell. The checker reports it. Change one OPEN row to have no date. The checker reports it. Restore both.
- Read your inventory: no store from the data flow diagram is missing from it.
- Search `review.md` for the words "vendor keeps nothing" and "the law requires". Neither appears as a fact.

---

## Milestone 5 — The decision record that picks a route

**Goal.** One decision record, in the 15.4 style, that picks a route for Northgate. It uses evidence from milestones 2 to 4.

**Requirements**
1. Create `adr/ADR-001-route-choice.md`. Use the MADR headings as 15.4 does: Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome, Consequences, and Confirmation. Add a `Status:` line (Proposed, Accepted or Superseded by ADR-nnn) and a `Confidence:` line (Low, Medium or High) under the title.
2. At least three options: direct, Bedrock and Vertex. A fourth "direct for development only" is allowed.
3. At least four numbered quality requirements (`QR-1` and so on) that are testable statements. Put them in `qr.md`. Each has a pillar, evidence and the ADR it drives. The Decision Drivers section cites them.
4. Every claim in the record points to evidence from your lab (a file, a number, a test) or says "assumed".
5. Consequences include at least two bad ones. Confirmation names a trigger that reopens the decision.
6. A short `evidence.md` with one row per fact you used.
7. Write one more paragraph, `supersede.md`: a made-up future event that would force a new record, and exactly how you would record it without editing ADR-001.

**Hints**
- Start from the company's constraints: AWS today, EU geography, zero retention preferred, three must-have features, three nice-to-have features.
- Your milestone 3 gaps and milestone 4 route lines are decision drivers.
- Use the "lowest level of complexity that reliably meets your requirements" rule for the pattern question too.
- Status does not change after Accepted, except to say it is superseded. 15.4 lesson section 3.4 and the 6.5 decision records.
- Do not write a design guide inside the record. Link to your other files.
- Low confidence is allowed, and useful. Use it where you did not measure.
- Several routes can be defended. A weak record is one with no evidence, one option, or hidden bad consequences.

**Check it works**
- Open the record cold, as a stranger would. You can find the decision in the title, the options, the evidence for each driver and the reopen trigger in under two minutes.
- Count: three or more options; at least two bad consequences; every QR is something a test or a count can pass or fail ("secure" does not qualify); the word "assumed" appears wherever you did not measure.
- Nothing in the record contradicts `review.md` or `route_evidence.json`.

---

## Milestone 6 — Review a route proposal and teach one pattern

**Goal.** Practise the leadership half of the module. You review a flawed proposal from a made-up colleague, in writing. Then you teach one pattern to a person.

**Requirements**
1. Read the proposal in `starter.md` ("Route proposal: claims assistant to Bedrock"). Write `proposal-review.md`.
2. Open with a "Good:" comment. Label every other comment `Required:`, `Optional:`, `Nit:` or `FYI:`. Every comment gives a reason (a fact or a principle, not a taste).
3. Ask a question before dictating a fix wherever you are unsure of the author's reason.
4. Comment on the design, never on the author.
5. End with a verdict and the top required changes.
6. Teach one pattern to one person. Use one diagram and one tiny example. Ask them to restate it and to try a new question. Write `teaching-log.md` with: pattern, listener, what they restated, the new question you asked, what they got wrong, and revision items.
7. If no person is available, use a stand-in (your written explanation plus a model playing a novice). State clearly in the log that it is a stand-in. This is a weaker substitute.

**Hints**
- The proposal has six planted flaws. Find them by checking it against your own lab evidence: milestone 2 (what changed), milestone 3 (gaps), milestone 4 (retention and secrets) and milestone 5.
- Approve when a design is definitely an improvement, not when it is perfect. Say what would make it ready.
- A Nit is not ignorable. Optional is the label for what is not required.
- Choose a pattern from 15.5 lesson section 3.2. A good fit is the question "is the claims assistant's task a prompt chain or an agent?" Use your own tools to decide.
- Anything the listener got wrong is a revision item, not a mark against them.

**Check it works**
- Count the labels: at least one "Good:", at least three Required comments, and a verdict.
- Each Required comment cites evidence or a lesson principle.
- No sentence starts "you" and judges.
- You can name the six flaws in the proposal. If you found fewer than five, re-read it against milestones 2 to 4.
- `teaching-log.md` has a non-empty "what they got wrong" line, or an honest note that you did not learn what they misunderstood and why.

---

## Finish

1. Run `pytest` and `python review_check.py review.md` one last time.
2. Unset every token you exported. Close the shell where you exported credentials.
3. If you used a Google Cloud project for this lab, delete or disable it.
4. Search your folder for any key, token or password. Remove it. Rotate it if it was real.
5. Write, in your own words, answers to the "Explain it back" questions of 15.1 to 15.5 that you could not answer on the first try. Add them to your revision list.
6. Grade yourself with `rubric.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] The agent loop ran on the fake route with no account, and the route came from one function.
- [ ] A record for each route: a live run, or a paper record marked "paper".
- [ ] A real error text from one deliberate break, with its fix.
- [ ] A passing feature check that treats a typo as an error.
- [ ] A scan that found a person in several stores, a naive delete that left some, and a full erasure that cleared them, with the limits written down.
- [ ] A checker that rejects a bare PASS and an OPEN with no owner or date.
- [ ] A decision record with three options, bad consequences, a confidence level and a reopen trigger.
- [ ] A labelled written review with a verdict.
- [ ] A teaching log, or a note that it was a stand-in.
- [ ] No secret in any file.
