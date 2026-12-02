# Review — 10.3 Permission models and least-privilege tool access (Extended: agent identity for access control)

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 23 run, 22 passed, 0 reported failures before fixes; not run: 1 of 23 blocks was compile-only, not run: lesson.md line 959 (per-tenant options, Part 9) calls query() from claude_agent_sdk, a live model call; py_compile passed. Passed count of 22 includes 2 intended failures that fail as their text says (debug Part C test on the original part_c.py; the named debug Part B test_part_b.py on the original, AssertionError: both servers share one credential). bash and rego blocks, and the OPA and Cedar steps, are out of scope or need OPA, which is not installed. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/code-check.md under "## Deepening run (2026-11-27)". Copies and raw results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.3/ and .../scratchpad/coderun/deepen/results_103.json.
- Links checked: 1) https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html: matched. Confirmed the AWSRevokeOlderSessions inline policy, which denies sessions assumed before the cut-off time, set about 30 seconds into the future. Sessions started later are not affected. Also confirmed the PutRolePolicy requirement, that a service-linked role's session cannot be revoked, the aws:TokenIssueTime DateLessThan policy with the same JSON, and the ~/.aws/cli/cache note. 2) https://openfga.dev/docs/concepts: matched. Confirmed the user:anne / editor / document:new-roadmap tuple, the check reply '{ \"allowed\": true } if a relationship exists', that an editor passes a viewer check through an implied relation, and that the model syntax 'closely follows the original syntax in the Zanzibar Paper'. The page does not define ReBAC, and the lesson says so. 3) https://code.claude.com/docs/en/agent-sdk/hosting: matched. Confirmed one session per subprocess, 'can leak one tenant's context into another tenant's session', and the multi-tenant checklist (setting_sources=[], CLAUDE_CODE_DISABLE_AUTO_MEMORY, a per-tenant CLAUDE_CONFIG_DIR and cwd, a SessionStore key prefix, per-tenant egress). Also confirmed that TypeScript env replaces the environment while Python merges it, the ANTHROPIC_API_KEY sentence, the gateway for inbound auth, no session timeout and no per-subagent deadline (CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS is a stall watchdog), the 1 GiB / 5 GiB / 1 CPU starting size, and that reference code K is unchanged. One small wording gap is item 3.

### Open items

1. [Minor] debug.md — Part C, Symptom 6: The symptom says 'The audit of who called shows only the acme token', but part_c.py has no audit log at all. A learner will look for an audit that does not exist. FIX: Delete that sentence, or add a small AUDIT list to part_c.py's read_doc that records the token's tenant. If you add the list, check that solution Part F still matches.
2. [Minor] exercise.md — Part 6, 'archive.py must contain' item 4 (exchange): The spec says only that the subject token's audience must be archive-tool. Check 5, though, expects exchange to refuse the archivist with 'insufficient_scope', which means exchange must also require that the subject token already holds the requested scope. That rule is stated only in solution Part E. FIX: Add to item 4: 'The requested scope must already be in the subject token; otherwise return {"error": "insufficient_scope"}.' Also say the subject token must pass signature, expiry and revocation checks.
3. [Minor] lesson.md — Section 5 Part 9, 'What each part does' paragraph: It says 'setting_sources=[] stops the default reads of settings and CLAUDE.md'. The hosting page says it skips user, project and local settings, and it links a separate section, 'What settingSources does not control', for inputs that load anyway (auto memory is one). resources.md facts 79 and 80 do not say that setting_sources=[] stops CLAUDE.md reads. FIX: Reword to 'setting_sources=[] skips user, project and local settings (hosting page); some inputs, such as auto memory, still load, so also set CLAUDE_CODE_DISABLE_AUTO_MEMORY'. Or add a resources.md fact backing the CLAUDE.md claim.
4. [Minor] lab.md — Step 25, 'You should see' bullets for Steps 18 and 19: The Step 18 bullet says the styles were checked 'on four inputs', but Step 18 runs 13 checks on more than four inputs. The counts do not match the step. FIX: Change it to 'on the inputs in test_models.py (13 checks)', or drop the number.
5. [Minor] lab.md / exercise.md — Steps 18 to 25; exercise Part 6: Just-in-time elevation and break-glass are taught in lesson 3.20 (AWS mechanism, named controls, the anti-pattern) and correctly labelled as our design for agents. But no lab or exercise step practises them: no toy approval step mints a one-scope short-lived token, and no break-glass path raises an alert. FIX: Optional: add a short offline lab check that reuses tokens.py. A write scope is minted only after an approve() call, with ttl at most 60, and an elevation log line names the agent, scope, approver and expiry. Assert that the token is refused after it expires.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/resources.md. Added key facts 49-89 (sections 1c-1j), setup 2b, reference code G-K, versions 4b, resources 5c, maturity, team advice 7c, could-not-verify. Existing facts kept. One fix: the settings-precedence line in section 8 now points to fact 83.

Audit bullets:
- RBAC: VERIFIED
- ABAC: VERIFIED
- ReBAC: PARTLY VERIFIED (OpenFGA tuples only; term undefined)
- Capability-based security: PARTLY VERIFIED (Wikipedia only)
- Policy-as-code OPA/Rego: VERIFIED
- Policy-as-code Cedar: VERIFIED
- Delegated authority/RFC 8693: VERIFIED
- Multi-tenant isolation: VERIFIED
- Short-lived workload identity, rotation, revocation: PARTLY VERIFIED (AWS/Vault/SPIFFE; nothing agent-specific; token sketch is ours, not run)
- Confused deputy named: VERIFIED
- JIT elevation and break-glass: PARTLY VERIFIED (AWS only; nothing for Claude)
- Managed settings hierarchy: PARTLY VERIFIED (managed-settings page read to line 170 of the saved text only)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/. Every audit bullet was covered from resources.md facts 49-89. Nothing was run.

Added (each heading marked "(added 2026-11, deepening)"):
- Concepts 3.15-3.22: RBAC/ABAC/ReBAC/capabilities, OPA/Cedar, RFC 8693, confused deputy, short-lived identity and revocation, JIT/break-glass, multi-tenant isolation, managed-settings precedence.
- Diagrams 4-5, plus new text in sections 6-9 and sources.
- Parts 6-9: Rego with `opa test`, Cedar, token sketch with tests, managed JSON, tenant options.
- Mistakes 22-32 and explain-it-back prompts 6-10.

Code-check fix: Part 4 had no imports, so I added a note to put it with Part 2. The checker found no other defects.

Not verifiable from the brief: OPA/Cedar install, whether OPA/Cedar can be called from a hook, the `not allow with input as` test form, and the `act` JSON shape. No agent-specific JIT or break-glass feature was found. The ReBAC term is undefined in the sources. The mappings and Part 7 are our design.
- Practice Builder: Deepened the 10.3 practice set. I could not run any code, and I did not read DEPTH_AUDIT.md or CODE_CHECK.md (Grep was disabled and I never opened the files). lesson.md and resources.md already covered 3.15–3.22, so I only extended practice files.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/:
- lab.md: Steps 18–25 (access-control styles, fail-closed policy gate, tokens and revocation, confused deputy with token exchange, settings-precedence toy, tenant isolation, optional real managed-settings test, notes). All offline and free, with expected PASS output. Also checklist items. Fixed Step 13's "same code" wording, which contradicted the lesson's reader `tools` list.
- exercise.md: Part 6 (document archive).
- debug.md: Part C, two planted faults (HTTP 200 treated as allow, tenant taken from the request).
- solution.md: Parts E and F.
- rubric.md: M25–M35, Q15–Q20, new gaps under all four headings.
- quiz.md: Q14–19.
- interview.md: five senior questions (8–12).

code-check.md showed no defects in existing files.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 10 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 23 run, 22 passed, 0 reported failures before fixes; not run: 1 of 23 blocks was compile-only, not run: lesson.md line 959 (per-tenant options, Part 9) calls query() from claude_agent_sdk, a live model call; py_compile passed. Passed count of 22 includes 2 intended failures that fail as their text says (debug Part C test on the original part_c.py; the named debug Part B test_part_b.py on the original, AssertionError: both servers share one credential). bash and rego blocks, and the OPA and Cedar steps, are out of scope or need OPA, which is not installed. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/code-check.md under "## Deepening run (2026-11-27)". Copies and raw results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.3/ and .../scratchpad/coderun/deepen/results_103.json.
- Links checked: All 3 matched. (1) https://code.claude.com/docs/en/managed-settings.md: first-wins (highest source with a policy key is used, no warning for skipped sources), '/status names the source it used and the ones it skipped' (Skipped sources line, v2.1.242+; true, but this is not in resources.md, see item 1), 'move the deny and ask rules you rely on into managed settings too', and the keys that fail closed. (2) https://www.rfc-editor.org/rfc/rfc8693: section 4.1 (consider only top-level claims and the current actor; nested act claims are informational), impersonation and delegation definitions, may_act, and the section 2.3 example with expires_in 60. The lesson's paraphrase is correctly labelled. (3) https://www.openpolicyagent.org/docs/rest-api: an undefined document gives HTTP 200 with no result key (example {}), 400 for malformed input, 500 for a server error, and decision_id only when decision logging is on.

### Open items

1. [Should fix] resources.md (and lesson.md) — resources.md fact 86; lesson.md 3.22 'Several managed sources on one machine' and Common mistake 25: Two places in the lesson say that under `first-wins` "no warning is shown, but `/status` names the source used and the ones skipped". Fact 86 in resources.md records only "ignored without a warning". It does not mention the `/status` `Skipped sources` line. I opened the managed-settings page and the claim is true: "/status names the source it used and the ones it skipped", and the `Skipped sources` line requires v2.1.242 or later. The problem is that resources.md, which the lesson claims as its source, does not back the sentence. FIX: Add to fact 86: "Claude Code shows no warning for the sources it skips; `/status` names the source it used and the ones it skipped (a `Skipped sources` line, Claude Code v2.1.242 or later)." Cite https://code.claude.com/docs/en/managed-settings.md. Add the v2.1.242 gate to the lesson sentence.
2. [Should fix] lesson.md, lab.md — lesson.md section 5 Part 1 ('Nobody holds Bash, WebFetch or a write tool'), Diagram 1, Part 2 last bullet; lab.md Step 5 last two paragraphs: Still open from round 2. The lesson's table and diagram say no agent holds a write tool. The Part 2 options remove only `Bash` and `WebFetch` by bare name. Lab Step 5 depends on the lead still seeing `Write` so that a denial can be observed. The design table and the code disagree. FIX: Either add `Write`, `Edit` and `NotebookEdit` to `disallowed_tools` in the lesson's final design and present the lab's visible `Write` as a labelled test setup, or reword Part 1 and Diagram 1 to: 'no write tool is pre-approved; the lead can still see Write, which `dontAsk` denies; remove it by bare name in production'.
3. [Should fix] lesson.md, lab.md, solution.md — lesson Part 5 ticket-reader `tools=["mcp__tickets-ro__*"]`; lab Step 13 `tools=["Read"]`; solution Part C identity.py `tools=["Read"]`: Still open from round 2. The lab now states the difference openly, but the reference solution's auditor and payer also use `tools=["Read"]`. With that list, neither worker can reach its own MCP server, so the per-agent design in the solution does not let the workers do their jobs. FIX: In solution Part C, build each worker's `tools` from IDENTITIES as its own `mcp__<server>__*` pattern (or the exact MCP tool names), using the same fallback note the lesson gives. Or state in the solution that these workers cannot reach MCP tools in this variant.
4. [Should fix] lesson.md, resources.md — lesson.md section 2 '(The lab does not reuse your 10.1 attack.)'; lesson section 10 'The example names here were not matched to the 10.1 lesson'; resources.md section 8 'No 10.1 or 3.4 lesson.md existed': Stale and contradictory. lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md now exists. Lab Step 10 is an optional rerun of the 10.1 attack, but the lesson says the lab does not reuse it. FIX: Change the prerequisite sentence to 'Lab Step 10 optionally reruns your 10.1 attack.' Read the 10.1 and 3.4 lessons, align names, and update the 'not matched' lines in lesson.md and resources.md.
5. [Minor] resources.md (and lesson.md) — resources.md facts 84 and 94; lesson.md 3.22 'Lists merge' paragraph and section 6 managed-settings bullet ('all permission rules (allow, ask and deny)'): The lesson says `allowManagedPermissionRulesOnly` ignores allow, ask and deny rules. Fact 94 says the full list of ignored sources is not verified, and it presents the deny/ask effect only as 'our reading'. The managed-settings page does say it "Makes managed settings the only settings source of permission rules", which supports the lesson's wording, but resources.md does not record that sentence. FIX: Add the managed-settings table sentence "Makes managed settings the only settings source of permission rules" to fact 84 or 94, and remove the 'our reading' hedge.
6. [Minor] lesson.md — Section 6 'Limits on delegation' table, CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH row: Still open: the cell still reads '(text not given in resources.md)'. FIX: Add the subagents page's statement of what happens at the depth limit to resources.md fact 26, then fill the cell from it.
7. [Minor] resources.md — Fact 11: Still open: 'Yes, and don't ask again' is described as always saving to .claude/settings.local.json. The permissions page says this only for permanent approvals such as a Bash command or a WebFetch domain. FIX: Narrow fact 11 to permanent approvals, and add that file-modification approvals last only until the session ends.
8. [Minor] lesson.md — Sections 3.12, 3.14, 3.17: Terms are used without a plain-English definition: resource server, resource owner, authorization server, token endpoint, RFC 8707 resource parameter, Client ID Metadata Documents, client_credentials, CONNECT tunnel, TLS interception. FIX: Add one-line definitions, or a short glossary at the start of 3.14, before these terms are first used.
9. [Minor] rubric.md — Section 1 must-have table: Still open: the rows run M14, M16, M17, M15. FIX: Move M15 so it comes before M16.
10. [Minor] resources.md, lesson.md — resources.md fact 22 and setup 'Model' line; lesson Part 2 `model` bullet: Still open: the alias list leaves out the 'fable' alias that the subagents page lists. FIX: Add 'fable', or say 'for example' so the list is clearly not complete.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/resources.md. Added key facts 49-89 (sections 1c-1j), setup 2b, reference code G-K, versions 4b, resources 5c, maturity, team advice 7c, could-not-verify. Existing facts kept. One fix: the settings-precedence line in section 8 now points to fact 83.

Audit bullets:
- RBAC: VERIFIED
- ABAC: VERIFIED
- ReBAC: PARTLY VERIFIED (OpenFGA tuples only; term undefined)
- Capability-based security: PARTLY VERIFIED (Wikipedia only)
- Policy-as-code OPA/Rego: VERIFIED
- Policy-as-code Cedar: VERIFIED
- Delegated authority/RFC 8693: VERIFIED
- Multi-tenant isolation: VERIFIED
- Short-lived workload identity, rotation, revocation: PARTLY VERIFIED (AWS/Vault/SPIFFE; nothing agent-specific; token sketch is ours, not run)
- Confused deputy named: VERIFIED
- JIT elevation and break-glass: PARTLY VERIFIED (AWS only; nothing for Claude)
- Managed settings hierarchy: PARTLY VERIFIED (managed-settings page read to line 170 of the saved text only)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/. Every audit bullet was covered from resources.md facts 49-89. Nothing was run.

Added (each heading marked "(added 2026-11, deepening)"):
- Concepts 3.15-3.22: RBAC/ABAC/ReBAC/capabilities, OPA/Cedar, RFC 8693, confused deputy, short-lived identity and revocation, JIT/break-glass, multi-tenant isolation, managed-settings precedence.
- Diagrams 4-5, plus new text in sections 6-9 and sources.
- Parts 6-9: Rego with `opa test`, Cedar, token sketch with tests, managed JSON, tenant options.
- Mistakes 22-32 and explain-it-back prompts 6-10.

Code-check fix: Part 4 had no imports, so I added a note to put it with Part 2. The checker found no other defects.

Not verifiable from the brief: OPA/Cedar install, whether OPA/Cedar can be called from a hook, the `not allow with input as` test form, and the `act` JSON shape. No agent-specific JIT or break-glass feature was found. The ReBAC term is undefined in the sources. The mappings and Part 7 are our design.
- Practice Builder: Deepened the 10.3 practice set. I could not run any code, and I did not read DEPTH_AUDIT.md or CODE_CHECK.md (Grep was disabled and I never opened the files). lesson.md and resources.md already covered 3.15–3.22, so I only extended practice files.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/:
- lab.md: Steps 18–25 (access-control styles, fail-closed policy gate, tokens and revocation, confused deputy with token exchange, settings-precedence toy, tenant isolation, optional real managed-settings test, notes). All offline and free, with expected PASS output. Also checklist items. Fixed Step 13's "same code" wording, which contradicted the lesson's reader `tools` list.
- exercise.md: Part 6 (document archive).
- debug.md: Part C, two planted faults (HTTP 200 treated as allow, tenant taken from the request).
- solution.md: Parts E and F.
- rubric.md: M25–M35, Q15–Q20, new gaps under all four headings.
- quiz.md: Q14–19.
- interview.md: five senior questions (8–12).

code-check.md showed no defects in existing files.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/permissions matched (six-step order, allowed_tools does not restrict, dontAsk, subagent inheritance and v2.1.267, deny holds in bypassPermissions); https://code.claude.com/docs/en/agent-sdk/subagents matched (tools and disallowedTools, no pre-approval, spawn caps, camelCase, Task renamed Agent; the page also lists a 'fable' alias that resources.md leaves out); https://code.claude.com/docs/en/agent-sdk/secure-deployment matched (proxy pattern with four benefits, 'never sees the credential itself', least-privilege table, ANTHROPIC_BASE_URL wording, IAM step 4). Also checked and matched: https://code.claude.com/docs/en/permissions (facts 3, 5-7, 9, 27, 28 and 30; fact 11 is broader than the page), https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ and https://pypi.org/project/claude-agent-sdk/ (0.2.189, 2026-11-25, Python 3.10+).

## Open items

1. [Should fix] lesson.md (Part 5), lab.md (Step 13 creds_options.py), solution.md (Part C identity.py) — lesson Part 5 ticket-reader AgentDefinition and the 'Confirm in the lab' bullet about the `tools` pattern; lab Step 13 and its 'Untested on purpose' paragraph; solution Part C `tools=["Read"]`: The three files give the identity-reader different tool lists. The lesson sets `tools=["mcp__tickets-ro__*"]` and says the reader needs it to reach its own server. Lab Step 13 says it is 'the same code' but uses `tools=["Read"]`, so the reader has no MCP tool at all. The solution's auditor/payer workers also use `tools=["Read"]`. The learner gets contradictory designs. The lab's rule-layer check then passes for a reader that cannot read tickets, and the lab admits the allowed side is untested. FIX: Use one version everywhere. Either make the lab and solution use the lesson's `tools=["mcp__tickets-ro__*"]` (with the lesson's fallback of listing exact MCP tool names), or change the lesson to match and say plainly that the reader cannot reach MCP tools in that variant. Drop 'the same code' from lab Step 13 if the code stays different.

2. [Should fix] lesson.md — Section 5 Part 1 sentence 'Nobody holds Bash, WebFetch or a write tool'; Diagram 1; Part 2 last bullet; lab.md Step 5 and its last paragraph: Part 1 and Diagram 1 say no agent holds a write tool. The Part 2 options remove only `Bash` and `WebFetch` by bare name. The lab confirms the lead can still see `Write` and `Edit`, and Step 5 relies on that to get a denial. So excessive functionality remains for the lead, and the redesign table says something the code does not do. The lab does admit this, but the lesson's table and diagram do not. FIX: Add `Write`, `Edit` and `NotebookEdit` to `disallowed_tools` in the lesson's final design, and move the 'lead can still see Write' case into Part 4 or the lab as a deliberate, labelled test setup. Or reword Part 1 and Diagram 1 to say 'no write tool is pre-approved, but the lead can still see Write; remove it by bare name in production'.

3. [Should fix] lesson.md and resources.md — lesson section 10 'Not verified' bullet 'The example names here were not matched to the 10.1 lesson'; resources.md section 5 note and section 8 'No 10.1 or 3.4 lesson.md existed': Both prerequisite lessons now exist: 10.1-agent-threat-model/lesson.md and 03-claude-code/3.4-settings-and-permissions/lesson.md. The stale statements say the opposite. The lesson's prerequisite paragraph says 'The lab does not reuse your 10.1 attack', but lab Step 10 is an optional re-run of that attack. FIX: Read both lessons and align names and terms. 10.1 section 3.4 already defines the three OWASP root causes, and 3.4 already teaches `Write(path)` never matching and `dontAsk`. Then update the 'not matched' lines in lesson.md and resources.md. Make the prerequisite paragraph and lab Step 10 agree about whether the 10.1 attack is used.

4. [Minor] lesson.md — Section 3.14 and 3.12 (identity material): Several terms appear without a plain-English definition: 'resource owner', 'authorization server', 'resource server' (used in the roles bullet), 'RFC 8707 resource parameter', 'Client ID Metadata Documents', 'client_credentials', 'TLS interception' and 'CONNECT tunnel'. The lesson says section 3 gives the definitions the learner needs, so a learner reading from zero hits terms before they are explained. FIX: Add one-line definitions (or a short glossary at the start of 3.14) for those terms. Or cut the bullets about client registration and `client_credentials`, since nothing in the lab or exercise uses them.

5. [Minor] lesson.md — Section 6 'Limits on delegation' table, row CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: The cell says '(text not given in resources.md)'. The subagents page states the behaviour at the limit: a subagent at the bottom layer is unable to spawn and does its delegated work itself. The default of 3 is correct, and so are the concurrency and budget rows. FIX: Replace the cell with 'a subagent at the bottom layer cannot spawn and does the work itself' and add that statement to resources.md fact 26, citing https://code.claude.com/docs/en/agent-sdk/subagents.

6. [Minor] resources.md — Fact 11 ('Yes, and don't ask again' saves a rule to .claude/settings.local.json): The permissions page says this only for approvals that save permanently, such as a Bash command or a WebFetch domain. A file-modification approval is not saved and lasts until the session ends. The fact as written is broader than the page. FIX: Reword to: for permanent approvals (Bash command, WebFetch domain) the rule is saved to .claude/settings.local.json at the git repository root. File-modification approvals last until the session ends. Cite https://code.claude.com/docs/en/permissions.

7. [Minor] resources.md and lesson.md — resources.md fact 22 and setup 'Model' line; lesson 5 Part 2 bullet on `model`: The model alias list omits the `'fable'` alias that the subagents page lists. The lists say 'such as', so this is not false, but it is incomplete next to the current page. FIX: Add `'fable'` to the alias list, or say 'for example' so it is clearly not exhaustive.

8. [Minor] rubric.md — Section 1, must-have table: Row order is M16, M17, M15, so a learner scanning for M15 will miss it. The rubric rows are not in numeric order. FIX: Move M15 before M16, or renumber the rows in order.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/resources.md with all 8 sections and 28 key facts. No 10.3 note in the TOPICS.md content-team notes. No 10.1 or 3.4 lesson.md existed yet.

Could not verify:
- ANTHROPIC_API_KEY for the Agent SDK.
- The exact denial tool_result text, the permission_denials contents and the Bash-rule-limits section (several pages were cut off).
- Settings-file precedence order.
- The hooks page, so there is no PreToolUse deny code.
- Reference code was not run.
- The PyPI version came from a summary of the page, not the raw page.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/lesson.md

Missing from brief (no code shown for these): `PreToolUse` hook return shape; `can_use_tool` signature; contents of `permission_denials`; denial text; API key env var for the SDK.

Unsure, flagged in the lesson for lab check: Python spellings `permission_mode="dontAsk"` and `setting_sources=[]`; whether top-level allow/deny lists apply inside subagents; subagent mode when unset; branching in steps 3-5 of my six-step diagram (my simplification). 10.1 lesson absent, so names not matched. No TOPICS.md note names 10.3.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.3-least-privilege-permissions/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do or verify from the inputs:
- No code was run.
- No hook or `can_use_tool` code, because resources.md has no signatures for them.
- ANTHROPIC_API_KEY for the Agent SDK is unverified; the lab says so.
- Reading options attributes (`.tools`, `.permission_mode`) in offline tests is assumed.
- Path semantics of `Edit(./payments/**)`, and whether a path-scoped allow like `Edit(./reports/**)` works, are unverified. solution.md flags both and tells the learner to confirm them in the live test.
- `permission_denials` contents are recorded, not asserted.
