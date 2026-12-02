# Review — 13.2 CI pipeline basics: running tests and Claude in GitHub Actions

## Current status (fix round 6, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 7 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] lesson.md 3.12 (line 188), exercise.md B2 req 4, quiz.md Q13, solution.md (~276), resources.md fact 45: Still says `github.event.pull_request.title` is not confirmed on a page, but the secure-use page uses exactly `TITLE: ${{ github.event.pull_request.title }}`. FIX: Add the path to resources fact 45 and remove the hedges.
2. [Minor] lesson.md mistake 20 (line 917), quiz.md Q15 answer: Says a step using `github.base_ref` 'fails on queued merges'. In Sample 4 an empty BASE_REF makes git diff exit non-zero, `||` writes code=true, so tests always run. FIX: Say the diff cannot work and the error path marks code as changed, so tests always run (unverified).
3. [Minor] lesson.md section 4 item 3 (line 334), resources.md fact 31: 'Do not use path or branch filtering to skip a workflow that is required' is presented as GitHub advice. The page says only 'Avoid requiring workflows that can be skipped'. FIX: Mark the second sentence as a paraphrase.
4. [Minor] solution.md line 396, code-check.md rows 6-7: Says the summary line is the only change, but the symptom-4 check was added too. code-check.md still records the old five-check run. FIX: Say there are two changes, mark rows 6-7 as superseded, and note that the six-check version has not been run.
5. [Minor] debug.md line 19: Suggests copying the lab project, but the lab has no `test_discount_never_negative` and no src/ or tests/ folders, so symptom 4 cannot be seen. FIX: Tell the learner to add that failing test and put the code under src/ and tests/.
6. [Minor] quiz.md answer 2 (line 50): Still says `schedule` runs 'in UTC'. UTC is only the default, because a `timezone` key exists. The lesson and cheatsheet now say 'UTC by default'. FIX: Write 'UTC by default'.
7. [Minor] lesson.md Sample 6 caller (line 597), Sample 4, solution.md gate workflow: Sample 6 uses `secrets: inherit` for a workflow that needs no secrets, against the least-access advice. Sample 4 and the solution gate set no `permissions`. FIX: Drop `secrets: inherit` or say why it is there. Add `permissions: contents: read` to Sample 4 and the solution gate workflow.

## History

### fresh review after a misfiled record, 2026-12-02 (superseded)

- Status: USABLE (items open, no blockers)
- Open items: 10 (Blockers: 0; Should fix: 3)
- Why this block exists: the review file of this topic had been overwritten on 2026-11-27 with the record of topic 13.9. A fresh read-only review of the current files was done on 2026-12-02. The misfiled record is kept below under History.
- Links checked: GitHub troubleshooting-required-status-checks, secure-use and events pages: matched, one wording point noted

### Open items

1. [Should fix] lesson.md Sample 4 gate job and the note under it (~lines 511-526): the lesson gate uses `test "$TEST_RESULT" != "failure"`, so a cancelled test passes the gate; the prose says it fails if test failed; the solution gate and lab B4 reject cancelled. The note also says the solution accepts `skipped` for `changes`, which is no longer true. FIX: use `case "$TEST_RESULT" in success|skipped) ;; *) exit 1 ;; esac` as the solution does and delete the stale note sentence.
2. [Should fix] cheatsheet.md line 156, interview.md Q8 (line 140): both say the behaviour for a missing or misspelled environment name is "not verified", but lesson 3.13, resources fact 50d and lab B6 quote the managing-environments page: it creates a new environment. Interview line 140 repeats a caveat twice. FIX: replace both with the sourced behaviour (a typo makes a new, unprotected environment, so the job runs with no reviewer) and delete the duplicated sentence.
3. [Should fix] lesson.md "Not run by the content team - you will run and verify it in the lab" lines under 3.15 (merge_group), Samples 6, 6b, 7, 8 and the self-hosted runs-on blocks: no lab step runs any of these; Sample 7 says "treat it as read-only", contradicting the line; Sample 6b says to remove the checkout and read the error but no lab step does that. FIX: change the line to "Not run by the content team - read-only, no lab step" for these blocks, or add lab steps for 6b and 8.
4. [Minor] lesson.md 3.12 (~188), exercise.md B2 requirement 4, quiz.md Q13, solution.md (~276), resources fact 45: all say `github.event.pull_request.title` is "not confirmed on a page"; the secure-use page uses exactly `TITLE: ${{ github.event.pull_request.title }}`. FIX: add it to resources fact 45 and remove the hedges.
5. [Minor] lesson.md mistake 20, quiz.md Q15 answer: says a step using `github.base_ref` "fails on queued merges"; in Sample 4 an empty BASE_REF makes `git diff` exit non-zero, `||` writes `code=true`, so tests always run (reviewer reading of git, unsourced). FIX: say the diff cannot work and the error path marks code as changed so tests always run (unverified).
6. [Minor] lesson.md section 4 item 3 (~334), resources fact 31: "Do not use path or branch filtering to skip a workflow that is required" is presented as GitHub advice; the page says only "Avoid requiring workflows that can be skipped". FIX: mark the second sentence as a paraphrase.
7. [Minor] solution.md line 396, code-check.md rows 6-7: says the summary line is the only change but the symptom-4 check was added too; code-check still records the old five-check run. FIX: say two changes, mark rows 6-7 superseded and note the six-check version has not been run.
8. [Minor] debug.md line 19: suggests copying the lab project but the lab has no `test_discount_never_negative` and no `src/` or `tests/` folders, so symptom 4 can never be seen. FIX: say the learner must add that failing test and put the code under `src/` and `tests/`.
9. [Minor] quiz.md answer 2, cheatsheet.md Triggers line: say `schedule` runs "in UTC"; UTC is only the default (a `timezone` key exists). FIX: write "UTC by default".
10. [Minor] lesson.md Sample 6 caller and Sample 4, solution gate workflow: Sample 6 uses `secrets: inherit` for a workflow that needs no secrets, contradicting the least-access advice; Sample 4 and the solution gate set no `permissions`. FIX: drop `secrets: inherit` or say why; add `permissions: contents: read` to Sample 4 and the solution gate workflow.

### Misfiled record (belongs to topic 13.9; written here by mistake on 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 10 passed, 0 reported failures before fixes; not run: 2 samples (13 blocks found; S09 runs two blocks together) were compile-only because they make live Anthropic or Agent SDK calls: lesson.md Part 4 (line 641) and Part 5 (line 684). Not executed. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/code-check.md under "## Deepening run (2026-11-27)". Sample folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.9/runs/. Three samples use constructed files (S03 lesson JSON input, S09 and S10 fleet.py copied from solution 1.6, S12 fixed should_retry applied to the debug file).
- Links checked: https://platform.claude.com/docs/en/api/handle-errors matched: the catch-by-kind sample, the order EnforcedSpendLimitReachedError > RateLimitError > APIConnectionError > APIStatusError, the attributes status_code/type/api_message/error_code/details/request_id, TypeScript err.requestID, 'need the latest version of the SDK', and stream errors arriving as APIStatusError with status 200 or missing. https://code.claude.com/docs/en/agent-sdk/agent-loop matched: max_turns and max_budget_usd default to 'No limit', the five result subtypes with no result field except on success, the fields every result carries, the budget checked after each response, subagent spend and 'Budget limit reached' needing v2.1.217, usage vs model_usage, compact_boundary, PreCompact trigger manual/auto, the max_turns=30 'Prevent runaway sessions' sample, and single-shot query() raising. https://opentelemetry.io/docs/concepts/sampling/ matched: the head and tail definitions, 'almost always necessary to use Tail Sampling', the three disadvantages, and the error and latency example criteria.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 5, Part 5, the 'Source ... What we changed' paragraph: The change note says only that comments were removed on three options, one print message was shortened and max_budget_usd was added. Comparing it with the agent-loop page shows more changes. The '# Handle the final result', '# Save for potential resumption' and '# Agent ran out of turns. Resume with a higher limit.' comments were also removed, along with the three-line comment block in the except. resources.md 3.D lists the except-block removal, but the lesson does not. FIX: Extend the sentence to: 'we removed all inline comments except the max_turns one, including the comment block in the except, shortened one print message, and added max_budget_usd=1.00.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lab.md — Step 12, the sentence 'It is the lesson's Part 2, with one extra call': The lab script differs from lesson Part 2 in two more ways. call_and_log takes a model parameter, and the APIStatusError branch prints request_id={exc.request_id}. Lesson Part 2's 'does not do' list says Part 2 does not read the request ID of a failed call, so the learner sees two versions with no explanation. FIX: Change the sentence to: 'It is the lesson's Part 2 with three changes: a model parameter, the request ID printed in the APIStatusError branch (e.request_id, as in Part 4), and one extra call you expect to fail.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 4 under the TraceQL block, and Section 5 Part 6 under the YAML (the 'Not run by the content team...' line): The line 'Run it yourself only if you have a Tempo backend, a contrib Collector, or an API key and budget' is the same boilerplate in both places. An API key and budget are not relevant to a TraceQL query or a Collector config, and the 'or' suggests any one of the three is enough. FIX: For TraceQL, write 'Run it only if you have a Grafana Tempo backend that holds your traces.' For Part 6, write 'Run it only in an OpenTelemetry Collector build that includes the contrib tail_sampling processor.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 5, Part 7, the bullet 'A parent span that is ok but has a failed child is still reported.': The wording is ambiguous. walk() returns the failed child, not the ok parent. A learner could read the bullet as saying the parent span is the one reported. FIX: Reword to: 'If a parent span is ok but one of its children failed, the failed child is reported. That covers a failure the parent handled.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 4, 'Where traces live', the Queries paragraph ('Tempo needs the Parquet block format') and the Logs paragraph ('trace_flags (W3C traceflags)'): Two terms are used without a definition: 'Parquet block format' and 'W3C traceflags'. The 'from zero' rule says to define every new term on first use. FIX: Add one plain-language clause for each. Parquet is a column-based file format that Tempo uses to store trace blocks on disk. W3C traceflags is the sampled/not-sampled flag carried in the W3C trace-context header.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md. I added 41 key facts (31-71) in sections 1b-1g, plus setup, three reference samples (C-E), versions, resources, maturity, advice and could-not-verify. I corrected existing fact 24 (four SDK classes were missing). No code was run.

  Audit bullets (13.9 section):
  - Agent-specific failure modes: PARTLY VERIFIED. Silent degradation, runaway loops, context overflow, model deprecation and tool schema drift are sourced. Injection incidents are NOT VERIFIED (no incident source opened).
  - "All spans OK but answer wrong": VERIFIED (Anthropic evals article, Anthropic postmortem, Hamel Husain guide).
  - Incident management: PARTLY VERIFIED. Roles, severity and mitigate-first are sourced. MTTD is not defined on any page I opened.
  - Real trace backends and queries: PARTLY VERIFIED (Grafana TraceQL only).
  - Log-based investigation: PARTLY VERIFIED (OTel log fields and Claude Code events; no log query language).
  - Tail sampling and retention: PARTLY VERIFIED. Sampling is sourced; retention is NOT.
  - Request ID from a failed call's exception: VERIFIED.
  - Game days and chaos testing: PARTLY VERIFIED. Chaos principles are sourced; the term "game day" was not found.
  - Invented trace schema (shallow): PARTLY VERIFIED. Real span names are sourced; the OTLP layout and span attribute names are NOT.
  - Subagent nested spans (shallow): VERIFIED.
  - Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md and cheatsheet.md.
  
  Closed all audit bullets with new sections marked "(added 2026-11, deepening)": agent failure modes, incident management, "all spans OK" at scale, sampling/TraceQL/logs, request ID from failed calls, game days/chaos, nested spans. Added Parts 4 to 7 code, mistakes 19 to 30, explain-it-back 4 to 6, sources.
  
  I did not verify the audit bullets against the web, since no web search was available. I checked them against resources.md, which records the official pages read on 2026-11-27.
  
  Not found in any source: injection-incident procedure, MTTD, retention, other backends, "game day" as a named practice. Listed in section 10.
  
  code-check.md had no failures. Replaced the stale "unverified import and request-ID" text.
  
  Part 7 code is unrun.
  - Practice Builder: Edited the practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/. I could not run any code, so every expected output was worked out by hand.
  
  - **lesson.md and resources.md:** already carried all the DEPTH_AUDIT 13.9 additions, so I left them alone. Grep was disabled, so I read the audit with Read and found the 13.9 row there. I did not read CODE_CHECK.md. code-check.md reports 0 failures.
  - **lab.md:**
    - Step 12 contradicted the lesson on the failed-call request ID. It now prints `exc.request_id`.
    - New steps 13 to 17, all offline: nested spans, a sampling simulation, result subtypes, catch order, label counting with a triage lookup.
  - **exercise.md:** Part D (`ex_kit_d.py`, `check_part_d.py`, `fleet.py` spec, `notes-d.md`).
  - **debug.md:** Part 2 with a fourth fault (`RateLimitError` caught before `EnforcedSpendLimitReachedError`), in a separate file so the original 3 faults are unchanged.
  - **solution.md:** reference `fleet.py`, `notes-d.md` answers, and fault 4.
  - **rubric.md:** M13 to M15, Q11 to Q13, and gap bullets under architecture, code, security and performance.
  - **quiz.md and interview.md:** quiz questions 11 to 16 and interview questions 6 to 9.
  
  The sampling step is a plain-Python stand-in, not the real Collector. The `anthropic` check in lab step 16 is optional and was not verified.


## Current status (blocker fix round 1, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 8
- Open items: 1 (Blockers: 0)
- New problems from the fixes: 1) [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/solution.md line 396: the new parenthetical says 'Its one added line, the summary, is the only change from the earlier version.' That is false. The symptom-4 `paths` check (line 380-381) was also added, which is why the script went from 5 checks to 6. Fix: say 'Two changes from the earlier version: the symptom-4 check and the summary line.'
2) [Minor] How much of the contexts page was read now contradicts itself. resources.md fact 42b says the page was read from character 90,000 onward, past the old 100,000 cut-off, and cites the `needs.<job_id>.result` row from that tail. But four places still say the last 13,682 characters were not read: lesson.md line 174 ('The last 13,682 characters of the contexts page were not read'), lesson.md line 916, resources.md line 346 ('read only to character 100,000 of 113,682') and resources.md line 353. Fix: remove or update those four statements to match fact 42b.
3) [Minor] resources.md section 8 contradicts itself on the workflow-syntax tail. Line 345 says 'the tail from 200,000 contains no permissions or concurrency section', which implies it was read. Line 352 says 'The workflow-syntax tail (characters 200,000 onward) was still not read.' Fix: keep one statement and make the other match it.
Checked against the live pages: (a) the runner-pricing page says 'GitHub rounds the minutes and partial minutes each job uses up to the nearest whole minute.', which matches the new resources.md wording. (b) The contexts page quotes for `needs.<job_id>.result` and for continue-on-error outcome/conclusion match. Only the first sentence of the `github.base_ref` row came back verbatim; the 'only pull_request/pull_request_target' part came back as a paraphrase again, so the lesson's 'paraphrase, not a quote' hedge is honest. (c) The workflow-syntax page documents `jobs.<job_id>.environment` with a name form and a name-plus-url form. In the text read, it says nothing about a missing or misspelled environment name.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/code-check.md: Rows 6-7 still record the old five-check debug_check.py ('three FAIL lines and two PASS lines', then 'All five lines PASS'). The current script in solution.md (lines 364-394) has six checks and a summary line, and was not re-run. So the claim in solution.md line 396 ('four FAIL lines and two PASS lines... After the fix, six PASS lines') is still untested. solution.md now admits 'The content team did not run this script', but code-check.md was not updated. FIX: Re-run solution.md's debug_check.py against debug.md's bad-ci.yml and against the fixed file in solution.md (lines 329-356). Record both results in code-check.md as a new dated run, and mark rows 6-7 as superseded. If it cannot be run, add a code-check.md line saying the six-check version has not been run.


### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 9 (Blockers: 2)
- Audit gaps still open: 0
- Offline code run: 5 run, 4 passed, 0 reported failures before fixes; not run: 1 of 5 blocks not exercised: exercise.md B3 check_gate.py. It compiles and runs, but it checks a learner-written .github/workflows/pr-gate.yml, which does not exist in the lesson folder, so it printed the missing-file FAIL and exited 1 without checking any workflow. The solution's test_gate_model.py was not run because its heading lacks the deepening marker. GitHub behaviour and the YAML blocks were not checked. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: 1) https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks: matched. It confirms that a workflow skipped by a path, branch or commit-message filter leaves its check Pending, with 'Waiting for status to be reported.'. It also confirms that a job skipped by a conditional reports 'Success', that a dependent job 'is skipped and may not block merging', the advice 'Use always() with needs', and the rule for a check and a commit status with the same name. 2) https://docs.github.com/en/actions/reference/workflows-and-actions/contexts: matched. It confirms the outcome and conclusion definitions, their values, and the failure/success example. It also confirms that github.base_ref exists only for pull_request and pull_request_target. Past character 100,000 it lists needs.<job_id>.result, which the brief does not record (items 1 and 5). 3) https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax: matched, in that the page does document jobs.<job_id>.environment in a name form and a name-plus-url form. The brief lists that syntax as unverified while lab B6 uses it (item 2). The page says nothing about an environment that does not exist.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/solution.md — 'Always-reporting gate job' (lines 398-454), and lab.md Step B4 (line 523): The gate job's code depends on `needs.changes.result` and `needs.test.result`, and lab B4 describes the gate's step as checking `needs.<job>.result`. resources.md has no fact for this property: fact 41 describes `needs` only as 'outputs of jobs this job depends on'. lesson.md Sample 4 says no code is given 'because reading the other jobs' results needs a context value the brief did not verify', and lesson section 10 (line 888) repeats that. So the practice files ship code the brief does not support, and that contradicts the lesson. I opened the contexts page (offset 100000): it does list `needs.<job_id>.result` as 'The result of a job that the current job depends on. Possible values are success, failure, cancelled, or skipped.' FIX: Add a resources.md fact quoting the contexts page's `needs.<job_id>.result` row and noting it sits past character 100,000. In lesson.md Sample 4, replace the 'No code is given' bullet with a short gate-job example or a pointer to solution.md. Delete line 888 under 'Still not verified'. Remove the hedge in solution.md line 400 ('if the lesson and resources.md do not list it').
2. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lab.md — Step B6, YAML line 596 `environment: prod` and line 604 ('The full key forms (the name and url form) are in the jobs.<job_id>.environment section'): The lab teaches the `environment:` job key and says a name-and-url form exists. resources.md fact 50 and section 8 call that syntax unverified. lesson.md 3.13 says 'no YAML is shown here, because it would come from memory', and cheatsheet.md line 156 says the key is 'not verified'. The lab's claim has no source in the brief and contradicts three other files. I opened the workflow-syntax page (offset 100000-200000). It does document `jobs.<job_id>.environment` as either a name (`environment: staging_environment`) or an object with `name` and `url`. It says nothing about an environment that does not exist. FIX: Replace resources.md fact 50 with the verified `jobs.<job_id>.environment` fact and its two examples. Remove the item from section 8 and from lesson.md line 885. Add the two-form YAML to lesson.md 3.13 in place of the 'Could not verify' paragraph. Update cheatsheet.md line 156. Keep the lab's note that the behaviour for a misspelled environment name (`prd`) is the content team's expectation, because the page is silent on it.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/interview.md — Line 140 (environments model answer): It says 'A job opts in with the `environment:` key (lesson 3.13 shows the form)'. Lesson 3.13 explicitly shows no YAML. The cross-reference is false and sends the learner to a section that does not have the form. FIX: After the item 2 fix adds the YAML to lesson 3.13, keep the reference. If lesson 3.13 is not changed, reword to 'the form is in the jobs.<job_id>.environment section of the workflow-syntax page'.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md — Section 2 Setup facts, Cost bullet (line 108): 'partial minutes are rounded up': The brief attributes this to the runner-pricing page. The round-2 reviewer opened that page and reported that it says minutes are rounded to the 'nearest whole minute'. This item was already open in review.md and is still unchanged. It is a statement attributed to a page that the page does not make. FIX: Change it to 'partial minutes are rounded to the nearest whole minute (page wording)', or delete the phrase.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lesson.md — 3.11 'outcome versus conclusion' (line 174), Sample 4 'Known hole' (line 464), section 10 lines 886-887; quiz.md answers 14 and 15; lab.md B5 line 573: Two facts are hedged as the team's own reading or 'the brief's own note, not a sourced fact', but the contexts page states both. That page says outcome and conclusion take the values success, failure, cancelled or skipped, and that a failed continue-on-error step has outcome failure and conclusion success. It also says `github.base_ref` is 'only available when the event ... is either pull_request or pull_request_target'. The hedges make sourced facts look shaky. FIX: Add both quotes to resources.md section 1c. Then replace the hedges in the lesson, quiz and lab with citations to the contexts page.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/exercise.md — Part B2 requirement 7 (no `if:`) vs solution.md pr-gate 'Decisions' last bullet (line 280): The solution names `if: ${{ always() }}` on `tests` as the documented remedy for the needs risk. But exercise B2 forbids any `if:`, and check_gate.py fails on one. A learner who applies the solution's remedy in the file fails the checker. FIX: In solution.md, say the remedy belongs in the learner's notes for this exercise, because B2 forbids `if:`. Or let check_gate.py accept the exact line `if: ${{ always() }}`.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/code-check.md — First run, rows 6-7: The record says debug_check.py gives 'three FAIL lines and two PASS lines', then 'five PASS'. The current script in solution.md has 6 checks: a symptom-4 check and a summary line were added. It was not re-run after the deepening, so the 'four FAIL / two PASS, then six PASS' claim in solution.md line 396 is untested. FIX: Re-run debug_check.py against debug.md's bad-ci.yml and against the fixed file in solution.md, and record the results in code-check.md.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md — Key fact 27: 'A skipped check counts as passing' is still worded as a statement from the page. The page only lists 'successful, skipped, or neutral' as acceptable statuses. This round-2 item is still open. FIX: Reword to 'required checks must be successful, skipped or neutral (page); that a skipped check does not block is a direct reading of that list'.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lesson.md — Section 3.6, definition of an action: The lesson's wording ('pre-defined, reusable piece of work ... such as fetch the repository's code') drifts from brief fact 6 ('pre-defined reusable set of jobs or code'). The example is not from the page. This round-2 item is still open. FIX: Use the brief's wording, or label the checkout example 'content team's example'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md. I added key facts 30-72 (sections 1b-1g, each marked "added 2026-11, deepening") and reference code D-G. The existing facts are unchanged, except that I updated the stale `act` mentions. I also added a versions note, a table of 8 resources, team advice, and "could not verify" items. Sample D is my own design and untested, so it is not an official sample.

Audit bullets:
- Path/branch-filtered required checks Pending: VERIFIED
- GITHUB_OUTPUT, GITHUB_ENV, job outputs, expressions, contexts: VERIFIED. The contexts page was read only to character 100,000 of 113,682.
- Environments: PARTLY VERIFIED. The `environment:` YAML key was not shown.
- Reusable workflows, composite actions, actions/cache: VERIFIED
- Merge queue and merge_group: PARTLY VERIFIED. Plan availability was not stated.
- Self-hosted runner risks: VERIFIED
- Action supply chain (Dependabot, allowed actions): VERIFIED. Dependabot's handling of SHA-pinned actions was not stated.
- GITHUB_TOKEN events not triggering workflows: VERIFIED. This rests on a short summary.
- Other CI systems: PARTLY VERIFIED. GitLab was opened; CircleCI returned 404.
- OIDC example: VERIFIED
- Rulesets: VERIFIED
- act: PARTLY VERIFIED. Its limitations list and the `brew install act` command were not found.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lesson.md and cheatsheet.md. Every audit bullet is now covered.

Added, each marked "(added 2026-11, deepening)":
- Concept: outputs and env files, contexts and expressions, script injection, environments, reuse and cache, merge queue, GITHUB_TOKEN events.
- Architecture: why a required check stays Pending.
- Samples 4-8: path logic inside a job, job outputs, reuse and cache shapes, OIDC and Dependabot, act.
- Real-world, alternatives, mistakes 14-20, explain-it-back prompts 4-6, sources.

Fixed: the "act untested" sentence and the old "not covered" rows.

code-check.md and CODE_CHECK.md: I read code-check.md only. It had no failures. I did not open CODE_CHECK.md, because Grep was unavailable and I did not search it by other means.

Still unverified, listed in the lesson:
- the `environment:` YAML key
- merge queue plan availability
- CircleCI
- act's unsupported features
- Sample 4's `merge_group` handling (untested)
- a gate-job pattern (no code given)

The audit's "13.10 contradicts" note was not checked.
- Practice Builder: 13.2 deepening: practice set extended. Nothing was run.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/:
- lab.md: Part B, steps B1-B5.
- exercise.md: Part B.
- debug.md: fourth fault, a `paths` filter on a required workflow.
- solution.md, rubric.md: Part B added.
- quiz.md: questions 11-15.
- interview.md: senior questions 6-8.

Not done or unverified:
- Grep was disabled, so I could not open the "#### 13.2" audit section. I worked from lesson.md and resources.md, which already carry the deepening content.
- code-check.md showed no failures, so I changed no existing code.
- The debug check script was updated to match the new fault. The new Python and YAML were only traced by hand.
- GitHub behaviour, such as the Pending text, is documented but unobserved.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: 1) https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches - matched. It confirms the successful/skipped/neutral statuses, that failed required checks block even people with push access, the unique job names, the single-rule limit with rulesets exempt, the admin bypass, and the 'no merge restrictions' row. It does not say in words that skipped 'counts as passing'. 2) https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions - matched. It confirms the unset-secret empty string, no secrets to forks except GITHUB_TOKEN, no secrets for Dependabot, no secrets directly in if:, gh secret set and list, avoiding the command line, ::add-mask::, and OIDC recommended. 3) https://docs.github.com/en/billing/reference/actions-runner-pricing - mostly matched. $0.006 per minute for Linux 2-core and $0.062 per minute for macOS 3-core or 4-core are correct. The page says partial minutes round to the 'nearest whole minute', but resources.md says 'rounded up', so that part did not match.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/debug.md — 'Offline proof' script, the `checks` list: The script's labels and logic hand over all three answers before the learner has found them. They name `continue-on-error`, the `if:` line and the `sk-ant-` string. The labels also say 'job runs on pull_request' and 'file holds no secret-looking value'. This breaks the rule that no answer leaks into debug.md. FIX: Make the proof script generic. For example, run `pytest` against a known failing test and check that the workflow's pull-request job is not skipped. Or print only 'N of 5 checks passed' with neutral labels. Keep the exact pattern checks in solution.md.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lesson.md — Section 6 (Secrets bullet on forks) and section 3.8; also used in section 7, mistake 9, quiz Q10: 'Fork' and 'forked repository' are used without being defined. The lesson's own prerequisite list (13.1) does not guarantee the learner knows the term. This breaks the from-zero rule. 'Through `ps`' is also used without explanation. FIX: Add a one-sentence definition at first use, for example: 'a fork is a personal copy of someone else's repository, from which people send pull requests'. Add 'ps (a command that lists running processes)' to the secrets bullet.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md — Section 2 Setup facts, Cost bullet: 'partial minutes are rounded up': The runner-pricing page, which I opened, says each job's minutes and partial minutes are rounded to the 'nearest whole minute'. The brief says 'rounded up' and attributes that to the page. The page does not say that. FIX: Change the text to 'partial minutes are rounded to the nearest whole minute (page wording)', or drop the claim. Do not use 'rounded up' unless a source says it.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md — Key fact 27 ('A skipped check counts as passing'): The protected-branches page lists 'successful, skipped, or neutral' as acceptable statuses. It does not say in words that a skipped check 'counts as passing'. The brief presents this as a page statement. The lesson builds mistake 5, debug fault 2 and quiz Q9 on it. FIX: Reword fact 27 to 'required checks must have a successful, skipped or neutral status (page); that a skipped check therefore does not block is a direct reading of that list'. The lesson text already quotes the list correctly.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md — Key fact 6 (Action definition) versus lesson.md section 3.6: The brief says an action is a 'pre-defined reusable set of jobs or code'. The lesson says 'a pre-defined, reusable piece of work ... such as fetch the repository's code' and cites the same page. The wording drifts from the source, and the example is not from the page. FIX: Use the brief's wording in lesson.md 3.6, or mark the example 'content team's example'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/review.md — Header lines (Status, Review rounds, Open items): The record says 'NOT REVIEWED', 'Review rounds: 1' and 'Practice Builder: no reply'. This is stale at round 3, since all the practice files exist. It could mislead the next reader. FIX: Update the status, round count and open items to match this review. Remove the 'no reply' note.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/resources.md with all 8 sections and 28 key facts. Tool chosen is GitHub Actions; TOPICS.md names no CI tool, so confirm that choice. The brief carries the "leaves the workspace" approval note for 13.2 and a local-only route.

Could not verify:
- The last 37k characters of the workflow-syntax page were not read.
- The exact merge-box error text for a failed required check.
- The branch protection UI screens.
- Exact action patch versions (only the major tags @v6 and @v5 are shown in the docs).
- The 13.1 lesson, which is not built yet.
- The `act` local runner, which I did not open.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/lesson.md (Established; approval gate and local-only route included).

Missing from brief: a YAML syntax reference (I explained four rules as team reading); other CI tools (alternatives row left empty); exact text of JD line R4 (not quoted); branch-protection UI steps and blocked-merge wording.

Unsure: Sample 1's `on:` block (push to `main` plus bare `pull_request`) is built from documented key names, not a docs sample; the `secrets`-in-`env` placement on the pytest step; required check = job name (team inference); `@v6`/`@v5` currency. GitHub Actions tool choice still needs Team Lead confirmation.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.2-ci-pipeline-basics/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- The lab has three approval gates (push, secret, branch protection) and a local-only route.
- The exercise includes a stdlib `check_workflow.py` that reads the workflow as text.
- Debug faults are continue-on-error, a job-level `if` that skips pull requests, and a hard-coded fake key.
- Not run, and GitHub UI wording and screens are unverified, as the lesson says.
- There was no 13.1 lesson to match naming.
- No notes in TOPICS.md named 13.2 beyond the approval note, which is applied.
