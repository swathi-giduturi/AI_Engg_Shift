# Review — 11.1 Measuring cost and latency per task

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 6 (Blockers: 0)
- New problems from the fixes: One small new inconsistency (Minor). In lab.md, Step 15's 'Optional' paragraph (line 631), this sentence is now out of date: 'If the lesson's Part 8 still creates the client with `anthropic.Anthropic()`, change that line yourself.' lesson.md Part 8 (line 788) now uses `anthropic.Anthropic(api_key=os.environ["ANTHROPIC_ADMIN_KEY"])`, so the hedge is no longer needed and may confuse a learner. Fix: delete that sentence.

Also noted, not caused by these fixes. The legacy page https://platform.claude.com/docs/en/manage-claude/usage-cost-api, opened this pass, now says 'Usage data typically appears within about 30 minutes'. That matches the Analytics migration table. So the old '5 minutes versus about 30 minutes' conflict that resources.md line 351 and lesson section 10 still list as unresolved can now be closed on re-read. The same page words the key rule as 'Keys scoped to a single workspace, including workspace keys, don't work'. resources.md fact 31 paraphrases it as 'Workspace API keys don't work'. The meaning is the same, so this is acceptable.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md: Section 5, Part 8 (`AGENT_KEY_ID = "apikey_REPLACE_ME"`) and resources.md section 1a: the Analytics page says an unknown API key or workspace ID 'matches nothing' and returns no error. If the placeholder is left in or the ID is mistyped, the call silently returns zero rows, and the result looks like a fresh window. Neither resources.md nor the lesson records this. FIX: Add a resources.md fact quoting the 'matches nothing' row from the Analytics page migration table. In Part 8, raise an error if AGENT_KEY_ID still starts with 'apikey_REPLACE', and print a warning when `theirs` is empty. Add a bullet: 'an empty result usually means a wrong key or workspace ID, not zero usage'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/interview.md: Question 6, 4th bullet (line 97): says without condition that Analytics counts Claude Code, chats and Cowork. The same unconditional wording is in lab.md Step 15 'Why' and lesson.md 3.12 'How to compare'. The page says this only in its Claude Enterprise migration notes. FIX: In interview Q6, lab Step 15 and lesson 3.12, add 'for Claude Enterprise orgs (per the page's migration notes), where the key and workspace filters are unavailable'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/cheatsheet.md: Line 123: the comment '(attribute paths unverified: print usage first)' also covers `usage.speed`. resources.md fact 61 and lesson 3.8 say that path is documented in the fast-mode Python sample. FIX: Change the comment to say usage.speed is documented (fast-mode sample), while thinking_tokens and server_tool_use.web_search_requests are unverified.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md: Section 8, mistake 20 'How to spot it' (line 1049) says 'a p95 with n under 20', and cheatsheet.md line 173 says 'p95 from under 20 runs'. Both disagree with the rule taught elsewhere: report p95 only from 50 or more runs. FIX: Change both to 'a p95 quoted from fewer than 50 runs (below 20 it is simply the max)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md: Section 10, the 'Could not verify' list (around line 1121) still contains items that are marked verified or resolved, such as 'Resolved 2026-12-01 ... 429 or 529'. A learner cannot tell which items are actually still unverified. FIX: Move the resolved and verified items to a short 'Resolved on re-read' line. Keep only the items that are truly open.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md: Section 3.11, actor bullet (line 240): uses 'Workload Identity Federation' and 'federated cloud identity' without defining them. Neither is in the prerequisites. FIX: Add a one-sentence plain definition, or mark the term as out of scope for this topic.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 13 run, 12 passed, 0 reported failures before fixes; not run: 1 block not run: lesson.md Part 8 (Analytics API, live key and Admin access). Syntax checked with py_compile only. Of the 12 run, 11 are OFFLINE PASS and 1 is a fragment (solution.md Part 4) that ran clean as definitions. Two derived fixed runs (debug Part 2 and debug Part 1 with solution fixes) also PASS and are not counted in the 13. The exercise checker passed 31 of 31 against the reference deep_report.py. Not in scope: cheatsheet.md line 114 heading lacks the literal "(added 2026-11, deepening)" tag, so it was not run. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api: matched. Checked: the freshness sentence ('Data typically refreshes within 4 hours ... up to 24 hours. Values can change later ...'); the migration-table legacy 'about 30 minutes'; limit 1 to 1,000 with default 20, and SDK auto-paging; 31-day span and 24 hours with 1m buckets; model: null on code-execution rows; the default workspace's real workspace_id; the beta header analytics-usage-cost-2026-08-24; the Cowork sentence, which sits in the Enterprise migration notes as resources fact 95 says. Not yet in resources.md: 'An unknown API key or workspace ID ... matches nothing' (item 4). https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost: matched. Checked: thinking 'billed as output tokens'; billing is the same for summarized and omitted; 'The billed output token count does not match the visible token count'; thinking_tokens is <= output_tokens and appears only on the final message_delta; the 25/348/312 example; output_tokens is 'the inclusive, authoritative total'; effort levels, with medium the default on Opus 5.5 and Haiku 5.5 and high on most models; max_tokens 'doesn't bound the whole turn's spend'; 3546/0 after medium->low. https://platform.claude.com/docs/en/api/rate-limits: matched. Checked: token bucket and '60 RPM might be enforced as 1 request per second'; cache-aware ITPM (cache reads excluded); max_tokens does not factor into OTPM; ramp_limit_exceeded, one step per minute, batches exempt, fast mode with its own ramp limits; enforced_spend_limit_reached with no retry-after; header names including anthropic-workspace-id; Start-tier Sonnet 5.5 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM; 'If not set, workspace limits match the organization's limit'.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 6, 'Production additions (added 2026-11, deepening)', first bullet under 'It is reconciled with the invoice side' (line 875): This bullet still says 'A token gap means missing calls'. It also pulls analytics/usage without a key or workspace filter. That contradicts the corrected text in 3.12 'How to compare', the section 4 Reconciliation loop step 4, the cheatsheet and resources.md section 7, which all say: filter to the agent's own api_key_ids[] or workspace_ids[], then rule out other org traffic, then a window that is still filling, and only then missing calls. A learner who reads section 6 last gets the old rule. FIX: Replace the sentence with: 'Filter to your agent's own api_key_ids[] or workspace_ids[] (Console orgs). Compare tokens first, then dollars. Where Anthropic shows more tokens, rule out other keys, users or products in the org first, then a window still filling (up to 24 hours), then calls missing from your log. A dollar gap with equal tokens means the price table.' Keep the existing source link.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/solution.md — Part 3, 'Reasoning for each decision', the token_gap bullet (line 394): The bullet says 'A negative number means the provider counted more than your log. That points to missing calls.' This is the pre-correction rule. It contradicts lesson 3.12, lab Step 15 and interview Q6, which give other org traffic as the first cause. FIX: Change it to: 'A negative number means the provider counted more than your log. First check that the call was filtered to your agent's key or workspace (other org traffic), then whether the window is still filling, and only then look for calls missing from your log.' Keep the closing sentence that the code does not claim a cause.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 5, Part 8 code (`client = anthropic.Anthropic()   # use the separate collector key (3.12)`); also lab.md Step 15 'Optional' paragraph: Section 3.12 names the Admin key as `$ANTHROPIC_ADMIN_KEY` and says 'Workspace API keys don't work.' But `anthropic.Anthropic()` reads ANTHROPIC_API_KEY, which in this lab holds the agent's own key. The lab only says 'with the key set in the environment'. Neither file says which variable the Admin-capable key goes in, so a learner who follows the steps gets an auth failure. FIX: In Part 8, use `client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_ADMIN_KEY"])` with `import os`. Add one line saying the agent's workspace key will be rejected. In lab Step 15, name ANTHROPIC_ADMIN_KEY explicitly and repeat 'never print or commit it'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 5, Part 8 (`AGENT_KEY_ID = "apikey_REPLACE_ME"`) and its bullets; resources.md section 1a: The Analytics page migration table (opened this review) says that on the Analytics API 'An unknown API key or workspace ID ... matches nothing, including a misspelled models[] name.' It returns no error. If the placeholder is left in or the ID is mistyped, Part 8 silently returns zero rows, and every model shows its full own total as a positive gap. That looks like a 'fresh window' rather than a wrong filter. This failure mode is not recorded in resources.md or the lesson. FIX: Add a resources.md fact quoting the 'matches nothing' row (Analytics page, migration table). In Part 8, raise if AGENT_KEY_ID still starts with 'apikey_REPLACE', and print a warning when `theirs` is empty. Add a bullet: 'an empty result usually means a wrong key or workspace ID, not zero usage'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/interview.md — Question 6, 4th bullet ('Analytics counts Claude Code, chats and Cowork'); same unconditional wording in lab.md Step 15 'Why' and lesson.md 3.12 'How to compare': The page makes this statement only in the Claude Enterprise migration notes ('Usage totals: /v1/organizations/usage_report/messages leaves out usage from some Claude products, such as Cowork ...'). For those orgs, workspace_id and api_key_id are null, so the recommended filter cannot isolate the agent. Lesson 3.12's bullet is careful about this, but interview Q6 states it as true for every org. That attributes to the page a broader claim than it makes. FIX: In interview Q6, lab Step 15 and the 3.12 'How to compare' paragraph, add 'for Claude Enterprise orgs (per the page's migration notes), where the key and workspace filters are unavailable'. Keep resources.md fact 95 as it is; it is already accurate.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/cheatsheet.md — Section 4 'Added 2026-11, deepening: extra syntax' code comment (lines 123-124): The comment says '(attribute paths unverified: print usage first)' and lists `usage.speed` among them. Lesson 3.8, Part 7 and resources fact 61 say the `usage.speed` path is documented in the fast-mode Python sample. FIX: Change the comment to: '# usage.speed is documented (fast-mode sample); output_tokens_details.thinking_tokens and server_tool_use.web_search_requests are unverified: print usage first'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 8, mistake 20 'How to spot it' (line 1047); cheatsheet.md section 6 line 173: The symptom is given as 'a p95 with n under 20' and the cheatsheet says 'p95 from under 20 runs -> report max'. The rule taught in 3.15, the lab, exercise Part B (percentile_report returns None below 50) and quiz A15 is p95 only from 50 or more runs. The threshold in the symptom does not match the rule. FIX: Change both to 'a p95 quoted from fewer than 50 runs (below 20 it is simply the max)'.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 10, 'Could not verify (added 2026-11, deepening)' list, bullets at lines 1118-1119: The 'Could not verify' list holds items that are marked verified or resolved ('are verified on the Analytics page, re-opened 2026-12-01'; 'Resolved 2026-12-01 ... 429 or 529'). A learner scanning the list cannot tell what is actually unverified. FIX: Move the verified Analytics figures and the resolved 529 note out of this list, or into a short 'Resolved on re-read' line. Keep only the legacy 5-versus-30-minute conflict and 'how often 529s happen' as open items.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 3.11, actor bullet ('A request with a Workload Identity Federation token ...'): 'Workload Identity Federation' and 'federated cloud identity' are used without a definition. They are not in the prerequisites (9.3, 2.6). FIX: Add one plain sentence, for example: '(Workload Identity Federation lets a cloud workload call the API with a short-lived token from its cloud provider instead of a stored API key; see the Analytics page.)' Or mark it as out of scope for this topic.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/resources.md. Added key facts 29-84 in subsections 1a-1i, tagged "(added 2026-11, deepening)". Also added setup facts, reference code D-F, resources, maturity, team advice and could-not-verify items. Existing facts were not changed. Package versions were not re-checked. No code was run. The pricing page was not re-read.

Audit bullets:
- Reconciling with billing (Admin Usage & Cost API): VERIFIED
- Attribution by tenant/user/feature: PARTLY VERIFIED (documented `actor`, `api_key_id`, `workspace_id` only; no per-feature tag)
- Unit economics: NOT VERIFIED (team advice only)
- OTPS and latency vs output length: PARTLY VERIFIED (fast mode OTPS claim only; no official numbers)
- Thinking-token accounting: VERIFIED
- count_tokens pre-flight: VERIFIED
- Observability tooling (OTel GenAI, Langfuse, LangSmith): VERIFIED (OTel GenAI is "Development"; Langfuse latency not covered)
- Latency under concurrency: PARTLY VERIFIED (rate-limit mechanics only; no latency-vs-load data)
- `usage.server_tool_use`: VERIFIED
- `duration_ms` / `duration_api_ms` definitions: NOT VERIFIED (official docs only declare the fields; community claim is labelled as such)
- Tool-loop TTFT: PARTLY VERIFIED (Claude Code `claude_code.llm_request` span has `ttft_ms`; no official definition for a raw tool loop)
- Fast mode and Batch: VERIFIED
- Trials needed for p95: NOT VERIFIED (team arithmetic only)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/. Existing text was kept.

Added, all headed "(added 2026-11, deepening)":
- Sections 3.8-3.16: OTPS, fast mode and batch, thinking tokens, count_tokens, unit economics and attribution, billing reconciliation, server_tool_use, concurrency and ramp limits, tool-loop TTFT and p95 sample size, observability tools.
- Added flows in section 4, Parts 7-8 in section 5, production additions in section 6, new items in section 7, mistakes 15-22, explain-it-back prompts 4-6, sources.
- Cheatsheet updated with the new key facts.

Not verifiable, stated plainly in the lesson: official duration_ms and duration_api_ms definitions; any TTFT, OTPS or load numbers; a documented per-tenant or per-feature dimension; the Python attribute paths for thinking_tokens, speed and server_tool_use.

Two things I could not do:
- Grep was disabled. I read only the 11.1 section of DEPTH_AUDIT.md, by paging through the file.
- I did not read CODE_CHECK.md.

code-check.md showed no defect in lesson.md. Its one failure is a debug.md/solution.md figure mismatch ($0.005530 vs $0.005630), which is not in my files.
- Practice Builder: Extended the 11.1 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/. Nothing was run.

- lab.md: Steps 12-18, offline mock scripts with expected output.
- exercise.md: Part B (`deep_report.py` plus `check_deep.py`).
- debug.md: Part 2, thinking tokens added to output.
- solution.md: Parts 3 and 4.
- rubric.md: M15-M18, Q11-Q14, new gap bullets.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q9, senior level.

Gaps:
- Grep was disabled and I never located the 11.1 section in DEPTH_AUDIT.md. I used the already-deepened lesson.md sections 3.8-3.16 as the work list.
- I did not edit lesson.md or resources.md.
- code-check Failure 1 (the debug.md and solution.md expected $0.005530): both files already say $0.005630, and my hand check agrees, so I changed nothing.


## Current status (fix pass, 2026-12-01)

- Status: PASS with minor items (fix pass applied 2026-12-01; awaiting re-review of the round-4 items below)
- Review rounds: 4
- Open items: 1 carried (legacy freshness 5 versus 30 minutes, unresolved) plus round-4 items 5 to 12 below, all applied in the files and awaiting confirmation (Blockers: 0)
- Closed since the 2026-11-27 pass: former items 1, 2 and 3 (cheatsheet Opus 4.8 fast-mode line; exercise/solution subagent filter in `dedupe_steps`; Sources prompt-caching note). The 529 item (former item 4) is now applied, see item 8.
- Audit gaps still open: 0
- Offline code run: 13 run, 12 passed, 0 reported failures before fixes; not run: 1 block not run: lesson.md Part 8 (Analytics API, live key and Admin access). Syntax checked with py_compile only. Of the 12 run, 11 are OFFLINE PASS and 1 is a fragment (solution.md Part 4) that ran clean as definitions. Two derived fixed runs (debug Part 2 and debug Part 1 with solution fixes) also PASS and are not counted in the 13. The exercise checker passed 31 of 31 against the reference deep_report.py. Not in scope: cheatsheet.md line 114 heading lacks the literal "(added 2026-11, deepening)" tag, so it was not run. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://platform.claude.com/docs/en/build-with-claude/fast-mode: matched. Opus 5.5, Fable 5.2 and Mythos 5.2 available; Opus 5 research preview; beta header for Opus 5 only; $8/$40, $10/$50, $16/$80; OTPS not TTFT; fast-input/output headers; SDK retries twice; ramp-limit sentence; no shared cache across speeds; not with Batch or Priority Tier; `response.usage.speed` Python sample. https://code.claude.com/docs/en/agent-sdk/cost-tracking: matched. "counting each unique main-loop message ID only once and skipping subagent messages"; `!message.parent_tool_use_id` filter in TypeScript only; output_tokens placeholder; usage/total_cost_usd/model_usage subagent table; "Don't bill end users"; costBasis list/managed/unknown on v2.1.246+; `duration_api_ms` mentioned only in the background-subagent wait note; links to costs.md. https://platform.claude.com/docs/en/build-with-claude/token-counting: matched. Count is an estimate; system-added tokens not billed; invalid_request_error for server tools (advisor tool excepted), MCP connector, and url/file sources; no prompt caching; tokenizer of the model you pass; prior-turn thinking rule; RPM 5,000/10,000/20,000; separate and independent limits; output `{ "input_tokens": 14 }`.

### Open items

Round-4 items (2026-12-01), all applied in the files, re-check on the next pass:

5. [Should fix, applied] Reconciliation gap cause: the Analytics call is now filtered to the agent's own `api_key_ids[]` or `workspace_ids[]` (Console orgs) in lesson 3.12, Part 8 code and bullets, the Reconciliation loop step 3, lab Step 15, interview Q6 and the cheatsheet. "Other keys, users or products in the org (Analytics counts Claude Code, chats and Cowork)" is the first cause for a gap where Anthropic shows more. The quoted Cowork sentence is in resources.md fact 95 (it sits in the Enterprise migration notes on the page).
6. [Should fix, applied] "Default workspace has `workspace_id` null" is labelled legacy only; the Analytics API returns a real `wrkspc_` ID (filter with `workspace_ids[]`), and Enterprise orgs get `null` for `workspace_id` and `api_key_id`. resources.md fact 34 relabelled; new fact 94.
7. [Should fix, applied] Part 8 uses `row.group.model or NO_MODEL` so a null model (code-execution usage) cannot cause a `TypeError` in `sorted`. New bullet in 3.12 and Part 8; mentioned in lab Step 15's optional live run; resources.md fact 96.
8. [Should fix, applied] Fast mode 529: resources.md fact 60 now has the page sentence ("...returns a `429` or `529` error"); lesson 3.8 and 3.14, lab Step 16, the cheatsheet load-test line and section 10 now count 529 in its own column and no longer list it as unverified.
9. [Minor, applied] Provenance labels for Analytics freshness, paging, `limit` (1 to 1,000, default 20), 31-day window and the 5,590,800 sample row changed to "verified on the Analytics page, re-opened 2026-12-01" (facts 92, 93; lesson 3.12, Part 8, section 10). The legacy 5-minute versus about-30-minute conflict stays unresolved because the legacy page was not re-opened.
10. [Minor, applied] Per-user Claude Code cost bullet (lesson 3.11, fact 42) now cites the Analytics page FAQ.
11. [Minor, applied] Lab cost paragraph now says roughly 25 to 40 requests, with a per-step count.
12. [Minor, applied] This file updated.

Closed from the earlier list (kept for the record, no longer open):

1. [Minor, closed] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/cheatsheet.md — line 201 (added 2026-11 fast-mode bullet): The bullet ends with "Opus 4.8 fast removal 2026-11-30". That date has passed. Lesson 3.8 and resources.md fact 59 now say Opus 4.8 is no longer listed and should be treated as removed, and that Opus 5 is a research preview needing the `fast-mode-2026-02-01` beta header. The live fast-mode page I opened agrees with the lesson. So the cheatsheet is the one place still carrying the old 2026-11-27 reading. FIX: Replace "Opus 4.8 fast removal 2026-11-30" with "Available on Opus 5.5, Fable 5.2, Mythos 5.2; research preview on Opus 5 (beta header `fast-mode-2026-02-01`, Opus 5 only); Opus 4.8 no longer listed (page re-opened 2026-12-01)."
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/exercise.md — Part A, requirement 9 `dedupe_steps(messages)`; matching code in solution.md Part 1: Since the round-2 fix, lesson 3.7, Part 6 and lab Step 10 all filter out subagent messages (`parent_tool_use_id is None`) before deduplicating. The exercise's Route B function and its reference answer only deduplicate by `message_id` and say nothing about subagent messages. That is out of step with the lesson's own rule. FIX: Add one sentence to requirement 9: messages may have `parent_tool_use_id`; skip any where it is set. Add a check in check_offline.py, e.g. `am("d", {...})` with `parent_tool_use_id="tu1"` must not produce a row. Add the filter to `dedupe_steps` in solution.md, using `getattr(m, "parent_tool_use_id", None) is None` so the existing fakes still pass.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 10 Sources, prompt-caching bullet (line 1079): The bullet says the usage field meanings were "carried from the 2.6 brief, not reopened for this topic". resources.md fact 13 and section 8 say the prompt-caching page was re-read on 2026-11-26 and confirmed the three input fields and the total-input formula. The two files contradict each other. FIX: Change the parenthesis to: "(re-read 2026-11-26: confirms the three input fields and the total-input formula; `output_tokens` and 'non-streaming' rest on the 2.6 brief)".
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 3.8, fast-mode rate-limit bullet (line 183): The lesson says that going over the fast-mode limit gives a 429. That is correct, but the live fast-mode page also says a request that exceeds fast mode's "rate limits, ramp limits, or capacity returns a `429` or `529` error". A load test that counts only 429s will miss 529 capacity errors. This is not in resources.md, so it cannot be taught until the brief records it. FIX: Add the `429` or `529` sentence to resources.md fact 60, citing the fast-mode page. Then in 3.8 (and 3.14's load-measurement advice), count 529s as their own column next to 429s.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/resources.md. Added key facts 29-84 in subsections 1a-1i, tagged "(added 2026-11, deepening)". Also added setup facts, reference code D-F, resources, maturity, team advice and could-not-verify items. Existing facts were not changed. Package versions were not re-checked. No code was run. The pricing page was not re-read.

Audit bullets:
- Reconciling with billing (Admin Usage & Cost API): VERIFIED
- Attribution by tenant/user/feature: PARTLY VERIFIED (documented `actor`, `api_key_id`, `workspace_id` only; no per-feature tag)
- Unit economics: NOT VERIFIED (team advice only)
- OTPS and latency vs output length: PARTLY VERIFIED (fast mode OTPS claim only; no official numbers)
- Thinking-token accounting: VERIFIED
- count_tokens pre-flight: VERIFIED
- Observability tooling (OTel GenAI, Langfuse, LangSmith): VERIFIED (OTel GenAI is "Development"; Langfuse latency not covered)
- Latency under concurrency: PARTLY VERIFIED (rate-limit mechanics only; no latency-vs-load data)
- `usage.server_tool_use`: VERIFIED
- `duration_ms` / `duration_api_ms` definitions: NOT VERIFIED (official docs only declare the fields; community claim is labelled as such)
- Tool-loop TTFT: PARTLY VERIFIED (Claude Code `claude_code.llm_request` span has `ttft_ms`; no official definition for a raw tool loop)
- Fast mode and Batch: VERIFIED
- Trials needed for p95: NOT VERIFIED (team arithmetic only)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/. Existing text was kept.

Added, all headed "(added 2026-11, deepening)":
- Sections 3.8-3.16: OTPS, fast mode and batch, thinking tokens, count_tokens, unit economics and attribution, billing reconciliation, server_tool_use, concurrency and ramp limits, tool-loop TTFT and p95 sample size, observability tools.
- Added flows in section 4, Parts 7-8 in section 5, production additions in section 6, new items in section 7, mistakes 15-22, explain-it-back prompts 4-6, sources.
- Cheatsheet updated with the new key facts.

Not verifiable, stated plainly in the lesson: official duration_ms and duration_api_ms definitions; any TTFT, OTPS or load numbers; a documented per-tenant or per-feature dimension; the Python attribute paths for thinking_tokens, speed and server_tool_use.

Two things I could not do:
- Grep was disabled. I read only the 11.1 section of DEPTH_AUDIT.md, by paging through the file.
- I did not read CODE_CHECK.md.

code-check.md showed no defect in lesson.md. Its one failure is a debug.md/solution.md figure mismatch ($0.005530 vs $0.005630), which is not in my files.
- Practice Builder: Extended the 11.1 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/. Nothing was run.

- lab.md: Steps 12-18, offline mock scripts with expected output.
- exercise.md: Part B (`deep_report.py` plus `check_deep.py`).
- debug.md: Part 2, thinking tokens added to output.
- solution.md: Parts 3 and 4.
- rubric.md: M15-M18, Q11-Q14, new gap bullets.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q9, senior level.

Gaps:
- Grep was disabled and I never located the 11.1 section in DEPTH_AUDIT.md. I used the already-deepened lesson.md sections 3.8-3.16 as the work list.
- I did not edit lesson.md or resources.md.
- code-check Failure 1 (the debug.md and solution.md expected $0.005530): both files already say $0.005630, and my hand check agrees, so I changed nothing.

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: 1) https://code.claude.com/docs/en/agent-sdk/cost-tracking - matched. Confirmed: dedupe by message ID, per-step output_tokens is a placeholder, usage excludes subagents while total_cost_usd and model_usage include them, the 'Don't bill end users' quote, the error_max_budget_usd behaviour, resume totals, costBasis with v2.1.246, v2.1.277, and the single-shot raise. 2) https://platform.claude.com/docs/en/about-claude/pricing - matched. Confirmed: Sonnet 5.5, Opus 5.5, Haiku 4.5 and Haiku 5.5 prices and the 0.05x cache read rate, Haiku 5.5 prompt-length pricing, 286 and 496 tool tokens, the ~30% tokenizer claim, batch 50%, fast mode, web search $10 per 1,000, and Opus 5.5 40,000 cache reads = $0.008. 3) https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency - matched. Confirmed: latency, baseline latency and TTFT definitions, the premature-optimisation sentence, max_tokens cut-off 'mid-sentence or mid-word', the cookbook notebook description, and the Haiku 5.5 low-effort sample.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lab.md — Step 9, 'You should see': It says the three-row trial 'adds up to $0.006860 and 4.20 seconds'. report() prints only step rows and a per-task summary of medians and p95 over the 2 trials. No per-trial total is printed, so the learner cannot see these numbers. The summary medians come from trials costing $0.006860 and $0.013880, so they will not match the stated figure. FIX: Tell the learner to add the three printed step costs and the model and tool seconds by hand and compare with 0.006860 and 4.20. Or print summarise(runs[0]) in offline.py. Also state the expected summary line values for the median and p95 across the two trials.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lab.md — Cost paragraph at the top: It says the lab is 'roughly 40 to 60 requests'. Adding up the steps gives about 25 to 40: step 1 is 1 request, step 4 is 2 to 4, step 5 is 12 to 24 (stated in step 5 itself), step 7 is a few, step 8 is 2, and step 10 is up to 3 turns. The figure disagrees with step 5. FIX: Change the estimate to roughly 25 to 40 requests, or show the per-step count. Keep the 'cents, not dollars' warning.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md — Section 10, Prompt caching bullet: It says the usage field meanings were 'carried from the 2.6 brief, not reopened for this topic'. resources.md facts 5 and section 8 say the prompt-caching page was re-read on 2026-11-26 and confirmed the three input fields and the total-input formula. The two files disagree about what was verified. FIX: Change the lesson note to match resources.md: the input fields and the total formula were re-read on 2026-11-26. Only the output_tokens definition and the 'non-streaming' point are unsourced.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/review.md — Status and Notes from the team: The file is stale. It says 'Review rounds: 1', 'NOT REVIEWED' and 'Practice Builder: no reply'. It says the max_budget_usd text and the cache-field meanings were not reopened, but resources.md says both were confirmed on re-read. It does not record this round-3 review. FIX: Update the status and round count. Remove or correct the lines that resources.md has since overtaken.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lab.md — Step 0 and Step 10 (Agent SDK setup): Step 10 runs claude-agent-sdk after only 'pip install' and ANTHROPIC_API_KEY. resources.md gives no source on whether the SDK needs anything else to authenticate or run. The lab assumes it works, and its 'not run' header only partly covers that. FIX: Add a line to step 10: if query() fails to start or authenticate, follow the claude-agent-sdk PyPI and 6.1 setup notes. Say that this setup is not verified here.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/resources.md with all 8 sections and 28 key facts.

Could not verify:
- What `duration_ms` and `duration_api_ms` mean. The Python SDK reference page was cut off, and its read part does not define them.
- The `max_budget_usd` option text and the `usage` field meanings for the cache fields. I took both from the 9.3 and 2.6 briefs; I did not reopen those pages.
- The streaming page's `message_start` usage details.
- The cookbook latency notebook, which I did not open.
- The code samples, which I did not run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md

Missing from the brief (taught without, listed in the lesson):
- Definitions of `duration_ms` / `duration_api_ms`.
- A definition of "subagent" (4.3 is not a prerequisite); I added a one-line gloss, flagged as ours.
- Streaming is not a prerequisite (2.5); explained minimally from the brief.
- No source for the Python stdlib calls used.

Unsure:
- `AssistantMessage` import path, and `ModelUsage` supporting `.get`.
- Whether `text_stream` yields nothing on tool-only responses.
- Part 4 is about 40 lines; the raw loop does not catch API errors (2.4 is not a prerequisite).
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

The exercise and debug task run offline, using a fake client and a fake clock, so they cost nothing. The lab has costed steps (cents) and says which are free.

Could not do or verify from the inputs:
- Nothing was run.
- The lab assumes the 2.2 script defines `client`, `tools`, `run_tool` and `MAX_TURNS`. I did not read 2.2's code.
- Lab step 10 depends on the Agent SDK names that resources.md lists as unverified: the `AssistantMessage` import, a non-None `usage`, and `.get` on `ModelUsage`.
- The lab does not define `duration_ms` and `duration_api_ms`.
