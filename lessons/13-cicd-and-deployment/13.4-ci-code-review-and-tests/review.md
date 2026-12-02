# Review — 13.4 Claude Code in a CI pipeline: code review and test generation

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 3 (Blockers: 0)
- New problems from the fixes: One Minor problem. In lab.md Step 13 Part B, the 'Why' paragraph (line 759) ends with: 'If the Sample 4 in your lesson shows a limit of 200000, note that it would let the 120KB case through ... use a lower number like the one here.' lesson.md Sample 4 now uses 60000 (lines 622, 626 and 635), so this sentence describes a lesson version that no longer exists and may make the learner think there are two versions of the lesson. Fix: delete that last sentence, or replace it with 'Lesson Sample 4 uses the same 60000 placeholder.' No other contradictions found. The 60000 limit is the same in lesson.md and lab.md, the lab's expected output and arithmetic are correct (40,000 lines x 3 bytes = 120,000 bytes, which is over 60000), and the issue #25662 figures (~120KB / ~41K tokens; '<25K tokens / <75KB diff', an estimate) match the issue page. resources.md 15.13 quotes both pages exactly. I re-opened the cloud-providers page and it contains 'only the three permissions the Claude Code GitHub Action uses' under step '1. Choose a GitHub identity'. resources.md 15.5 now matches the softer caveat in lesson 3.15 and lab Step 17 answer 4.

### Open items

1. [Minor] lesson.md and resources.md: Section 3.16 'Version warning' bullet and resources.md fact 12.9 still list actions/create-github-app-token@v2 and aws-actions/configure-aws-credentials@v4 as outdated contents of the old docs/cloud-providers.md. The official cloud-providers page, re-opened 2026-12-02, uses those same versions in its workflows, so a learner cannot tell what is actually old. Left alone on purpose because it is Minor. FIX: Keep only the old model IDs (anthropic.claude-4-0-sonnet-20250805-v1:0, claude-4-0-sonnet@20250805) in the warning. Either drop the two action versions or say they match the official page.
2. [Minor] lesson.md and resources.md: Lesson sections 3.5 and 3.14, the Sample 2 dontAsk bullet, and resources fact 15 still leave out the headless page's caveat that 'a mod you installed can still approve some of those calls' under dontAsk. Left alone on purpose because it is Minor. FIX: Add the mod caveat, with its quote, to resources.md fact 15. Add one clause to lesson sections 3.5 and 3.14.
3. [Minor] lesson.md: Section 3.14 (PreToolUse hook, line 261), section 3.16 (Zero Data Retention, HIPAA configuration, CMEK, line 309) and section 3.17 (TUI, line 361) still use these terms without defining them. Left alone on purpose because it is Minor. FIX: Add a one-line plain-language definition for each term, or say that ZDR and HIPAA are covered in 15.3.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 7 passed, 0 reported failures before fixes; not run: 1 block not run: b04 (exercise.md "Checks for Parts 4 and 5") imports workflow_audit, which needs pyyaml; pyyaml is not installed in the venv and was not installed. py_compile passed. Two PASS results are import-only (b06 audit_extra, b07 review_quality) with no driver code, so their behaviour is not exercised. No named failure blocks existed in code-check.md. cheatsheet.md and debug.md have no Python blocks under deepening headings.
- Links checked: https://code.claude.com/docs/en/headless: matched. The dontAsk text 'useful for locked-down CI runs' is there, along with --bare 'recommended mode for scripted and SDK calls' / 'will become the default for -p', --permission-prompts none needing v2.1.259+, total_cost_usd as a client-side estimate, and the Bash(git diff *) space rule. The page also adds a 'mod' exception for dontAsk that the lesson leaves out (item 4). https://code.claude.com/docs/en/github-actions: matched. It confirms the skip list, that the inline-comment MCP server starts only when --allowedTools names it, that claude_args 'accepts any Claude Code CLI argument', automation-mode posting 'when the prompt directs it to and it has a tool that can post', the workload identity federation inputs with id-token: write, and 'relies on three of the app's permissions' (that last quote is not yet recorded in resources.md, item 2). https://github.com/anthropics/claude-code/issues/25662: matched. Closed as duplicate of #18095, locked; plugins 'code-review@claude-code-plugins', no --comment, --max-turns 25, show_full_output true; error 'File content (41722 tokens) exceeds maximum allowed tokens (25000)'; subagents ran out of turns; exit 0; no maintainer reply. The page also gives a ~120KB diff size that the Sample 4 threshold does not cover (item 1).

### Open items

1. [Should fix] lesson.md and lab.md (data gap in resources.md) — lesson.md Sample 4 (the `200000` threshold and the bullet 'Issue #25662 ... is why this guard is worth having'); lab.md Step 13 Part B; resources.md fact 11.2: The size guard's only stated reason is issue #25662, but its placeholder limit would not catch that case. I opened the issue page: the failing diff was 'roughly 120KB unified diff (about 41K tokens)', and the reporter estimated the plugin works only below about 25K tokens (about 75KB). A 200,000-byte limit lets a 120KB diff through to the model, so a learner who copies the guard gets one that misses the one documented failure. resources.md 11.2 does not record the byte figures, so the lesson cannot show the mismatch. FIX: Add to resources.md 11.2: 'about 120KB unified diff; reporter estimated the plugin works below about 25K tokens (about 75KB)' (source: ISS). Then either lower the placeholder in Sample 4 and lab Step 13 below the reported failing size (for example 60000), or add one sentence saying 200000 would not catch the reported 120KB case and the learner must set the limit from their own runs. If the number changes, update the Step 13 expected output and its 'Why' arithmetic.
2. [Should fix] resources.md — Section 15 (custom GitHub App), facts 15.1 to 15.5; used by lesson.md section 3.15 'Limits' bullet and lab.md Step 17 key answer 4: The lesson quotes the GitHub Actions page ('relies on three of the app's permissions') and the cloud-providers page ('only the three permissions the Claude Code GitHub Action uses'). Neither quote is recorded in resources.md. Fact 15.5 still says only that it was 'not confirmed' whether three permissions are enough. I confirmed the first quote on the GitHub Actions page (Manual setup, step 1). I did not open the second. FIX: Add a fact 15.13 with both quotes and their page sections. Re-open the cloud-providers page to confirm the second quote or remove it. Reword 15.5 so it matches the lesson's softer caveat: the inline-comment tool has not been shown working with a custom app.
3. [Minor] lesson.md and resources.md — lesson.md section 3.16, 'Version warning' bullet; resources.md fact 12.9: The warning lists `actions/create-github-app-token@v2` and `aws-actions/configure-aws-credentials@v4` as outdated contents of the old docs/cloud-providers.md. But Sample 5 and resources.md section 18 take those same versions from the official cloud-providers page. A learner cannot tell what is actually old. Only the model IDs differ. FIX: Keep only the old model IDs (`anthropic.claude-4-0-sonnet-20250805-v1:0`, `claude-4-0-sonnet@20250805`) as the warning. Either drop the two action versions or say they match the official page.
4. [Minor] lesson.md and resources.md — lesson.md section 3.5 third bullet, Sample 2 `--permission-mode dontAsk` bullet, section 3.14; resources.md fact 15: The headless page's 'Auto-approve tools' section (opened today) qualifies `dontAsk`: it 'denies every call that would otherwise prompt ... though a mod you installed can still approve some of those calls'. It also says calls covered by `--allowedTools` still run. The lesson says `dontAsk` 'denies every call that would otherwise prompt' and leaves out the mod exception. FIX: Add the mod caveat to resources.md fact 15 with the quote, and add one clause to lesson section 3.5 and section 3.14.
5. [Minor] lesson.md — Section 3.14 ('PreToolUse hook'), section 3.16 ('Zero Data Retention, HIPAA configuration or CMEK'), section 3.17 ('interactive TUI'): These terms are used without a definition, and none is among the listed prerequisites (13.2, 3.5, 3.4). Every other new term in the deepening is defined. FIX: Add one plain-language definition for each: a hook that runs before a tool call and can allow or block it; customer-managed encryption keys; a terminal user interface. For ZDR and HIPAA, either define them or say they are covered in 15.3.

### Audit gaps still open

None.

### Notes

- Researcher: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/resources.md. I kept the existing content, made two small edits (fact 15 and the examples-directory bullet in section 8), and appended sections 9-21, each marked "(added 2026-11, deepening)". They hold about 60 new facts, samples D-G, setup facts, versions, resources, maturity, team advice and could-not-verify. No code was run.

Audit bullets:
- Measuring review quality: PARTLY VERIFIED. There is no official precision/recall method for the Action.
- Customising guidance, severity tiers, top-N: VERIFIED for managed `REVIEW.md` and the plugin's confidence threshold of 80. PARTLY VERIFIED for the Action, where it is prompt-level only.
- Large PRs: PARTLY VERIFIED. Sources are cost drivers and one closed bug report. There is no official guidance.
- Bedrock/Vertex with OIDC: VERIFIED.
- Interactive @claude mode: VERIFIED.
- Test proposals, test PR, running generated tests in CI: PARTLY VERIFIED. No official test-generation example exists.
- Mutation testing and coverage-guided generation: PARTLY VERIFIED. I opened mutmut, Stryker and diff-cover. PIT was an index page only.
- Custom GitHub App: VERIFIED.
- Test generation labelled Experimental: kept as Experimental. No official source found.
- `dontAsk` inside the action: PARTLY VERIFIED. The docs describe `dontAsk` for CI, but no page shows it in the action.
- Job result for draft and trivial skips: NOT VERIFIED. Only the fork-PR skip is documented.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/. I could not read the DEPTH_AUDIT section because Grep was disabled. I used the audit bullet status in resources.md section 21 as the work list.

Added to lesson.md (each heading marked "added 2026-11, deepening"):
- Concept sections 3.9–3.17 covering review quality, guidance and top-N, large PRs, @claude mode, dontAsk and skips, custom app, Bedrock/Vertex OIDC, and test tools.
- Samples 4–6: a draft/diff-size guard, Bedrock OIDC, and diff-cover/mutmut.
- Limits rows, mistakes 15–20, explain-it-back prompts 4–6, and new sources.
- I also updated the older dontAsk and "not verified" statements that would have contradicted the new material.

The cheatsheet has a new quick-reference block.

Not verifiable from the sources, and stated as such in the lesson:
- Job result for draft, trivial and already-reviewed skips.
- Whether `dontAsk` or `--max-budget-usd` works inside the action.
- A per-PR cost figure.
- Any official method for measuring the action's review quality.
- Whether a custom app with three permissions can post inline comments.

CODE_CHECK has no 13.4 failures. I made no code fixes.
- Practice Builder: Deepening of the 13.4 practice set is done. I could not run any code, and I did not touch lesson.md or resources.md. I used Read and Edit only, because Grep was disabled, so I read DEPTH_AUDIT.md only up to line 80. I did not find its 13.4 section or the CODE_CHECK.md rows. The lesson and resources already held the deepened material, so I worked from them.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/:
- lab.md: new steps 12-17. Steps 12, 13, 14 and 17 are free and run offline:
  - 12: precision/recall scoring on a labelled set.
  - 13: findings-cap check and diff-size guard.
  - 14: diff-cover and mutmut.
  - 17: paper design for cloud, OIDC, custom app and dontAsk.
  - 15 and 16 are optional, paid and approval-gated: a draft guard, and an `@claude` test request.
  Expected output is shown for 12 and 13. Also fixed the stale "three Explain it back" and "once it is updated" wording.
- exercise.md: Parts 4 and 5 and a new `check_extra.py`.
- debug.md: fault 4, a missing `id-token: write` in a Bedrock workflow.
- solution.md: reference code for the new parts and the fault 4 answer.
- rubric.md: new must-have items, quality items and gaps.
- quiz.md: questions 11-16.
- interview.md: questions 6-9.

CODE_CHECK: the code-check.md I read lists no failures. Its exercise and debug checks were skipped only because pyyaml was missing, so I made no code fixes.

Not verified: mutmut configuration and its exact output, diff-cover exact numbers, and `@claude` test behaviour. These are marked in the lab as things to observe.


## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 7 passed, 0 reported failures before fixes; not run: 1 block not run: b04 (exercise.md "Checks for Parts 4 and 5") imports workflow_audit, which needs pyyaml; pyyaml is not installed in the venv and was not installed. py_compile passed. Two PASS results are import-only (b06 audit_extra, b07 review_quality) with no driver code, so their behaviour is not exercised. No named failure blocks existed in code-check.md. cheatsheet.md and debug.md have no Python blocks under deepening headings.
- Links checked: https://code.claude.com/docs/en/permission-modes: matched on the dontAsk CI wording, the denial of ask rules and AskUserQuestion, the rm/rmdir critical-path and network-path limits, and the auto-mode -p thresholds (3 in a row, 20 total, not configurable, run not stopped). The page also says nothing on whether a dontAsk denial stops a run, which agrees with the lesson. Partial mismatch: the page says read-only Bash commands still run under dontAsk, which resources 15.6 and lesson 3.14 leave out (item 1). https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review: matched (0/25/50/75/100 scale, threshold 80, 'Issues ≥80 are usually correct', editing commands/code-review.md, 4 parallel agents with their roles, skip list, false-positive categories, version 1.0.0). https://code.claude.com/docs/en/github-actions: matched (workload identity federation inputs and id-token: write, anthropic_api_key not required with federation, 'relies on three of the app's permissions', automation-mode posting rule, skill skip list, claude_args 'accepts any Claude Code CLI argument', GITHUB_TOKEN commits do not trigger workflows, custom_instructions becomes --append-system-prompt, cost levers). Also tried https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md, but it returned HTTP 503 and could not be checked.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lab.md — Step 9, third bullet under 'You should see' ('A second way to run the same test ... ask the agent to run `git status` ... so `dontAsk` should deny it'). Same omission in lesson.md section 3.14 first paragraph and resources.md fact 15.6.: The permission-modes page says dontAsk still runs 'actions that need no approval in Manual mode, such as file reads inside your working directories and read-only Bash commands'. `git status` is a read-only command, so under dontAsk it may run without being denied. A learner who follows this optional variant would wrongly record that dontAsk 'did not act as documented'. resources.md 15.6 and lesson 3.14 paraphrase the 'what still runs' list but leave out read-only Bash commands, so the source is misreported. FIX: In resources.md 15.6 and lesson.md 3.14, add 'and read-only Bash commands' to the list of what dontAsk still runs, quoting the page. In lab step 9, change the alternative test to use a Bash command that changes something and that no rule covers. For example: allow `Bash(ls)`, then ask the agent to run `touch dontask-probe.txt`, and check afterwards that the file does not exist. Add one sentence explaining why `git status` is a bad probe.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/exercise.md — Part 5, check_cap spec ('NO_LOCATION (a finding whose `file` is not a non-empty string ...)') against check 5o in check_extra.py (`finding(file=" ")` expects NO_LOCATION): The spec flags only an empty string, but the check expects a whitespace-only name (" ") to be flagged too. A learner who codes exactly to the spec fails 5o. solution.md uses `.strip()`, which the spec never asks for. FIX: Change the spec to: 'a finding whose `file` is not a string, or is empty or only whitespace'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/solution.md — Section 'The permission mode: `dontAsk` is unconfirmed in the action': This section is out of date compared with the deepened lesson. It gives the only reason as 'the security guide does not mention it' and cites only the headless page. It leaves out that the permission-modes page documents dontAsk for CI and that the usage page shows only acceptEdits and default. That is the reasoning debug.md, lesson 3.14 and the cheatsheet now use. FIX: Replace the reason with the same wording as debug.md's note: the permission-modes page documents dontAsk for CI, `claude_args` accepts any CLI argument, the usage page shows only acceptEdits and default, and no page shows dontAsk working inside the action, so lab step 9 tests it.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lesson.md — Section 3.17, second bullet under the 'Tests' YAML ('use section 3.17's mutation and diff-coverage tools'): The text is inside section 3.17 but refers to 'section 3.17' as if it were another section, which reads like a broken cross-reference. FIX: Change it to 'use the mutation and diff-coverage tools below (and Sample 6)'.

### Audit gaps still open

None.

### Notes

- Researcher: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/resources.md. I kept the existing content, made two small edits (fact 15 and the examples-directory bullet in section 8), and appended sections 9-21, each marked "(added 2026-11, deepening)". They hold about 60 new facts, samples D-G, setup facts, versions, resources, maturity, team advice and could-not-verify. No code was run.

Audit bullets:
- Measuring review quality: PARTLY VERIFIED. There is no official precision/recall method for the Action.
- Customising guidance, severity tiers, top-N: VERIFIED for managed `REVIEW.md` and the plugin's confidence threshold of 80. PARTLY VERIFIED for the Action, where it is prompt-level only.
- Large PRs: PARTLY VERIFIED. Sources are cost drivers and one closed bug report. There is no official guidance.
- Bedrock/Vertex with OIDC: VERIFIED.
- Interactive @claude mode: VERIFIED.
- Test proposals, test PR, running generated tests in CI: PARTLY VERIFIED. No official test-generation example exists.
- Mutation testing and coverage-guided generation: PARTLY VERIFIED. I opened mutmut, Stryker and diff-cover. PIT was an index page only.
- Custom GitHub App: VERIFIED.
- Test generation labelled Experimental: kept as Experimental. No official source found.
- `dontAsk` inside the action: PARTLY VERIFIED. The docs describe `dontAsk` for CI, but no page shows it in the action.
- Job result for draft and trivial skips: NOT VERIFIED. Only the fork-PR skip is documented.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/. I could not read the DEPTH_AUDIT section because Grep was disabled. I used the audit bullet status in resources.md section 21 as the work list.

Added to lesson.md (each heading marked "added 2026-11, deepening"):
- Concept sections 3.9–3.17 covering review quality, guidance and top-N, large PRs, @claude mode, dontAsk and skips, custom app, Bedrock/Vertex OIDC, and test tools.
- Samples 4–6: a draft/diff-size guard, Bedrock OIDC, and diff-cover/mutmut.
- Limits rows, mistakes 15–20, explain-it-back prompts 4–6, and new sources.
- I also updated the older dontAsk and "not verified" statements that would have contradicted the new material.

The cheatsheet has a new quick-reference block.

Not verifiable from the sources, and stated as such in the lesson:
- Job result for draft, trivial and already-reviewed skips.
- Whether `dontAsk` or `--max-budget-usd` works inside the action.
- A per-PR cost figure.
- Any official method for measuring the action's review quality.
- Whether a custom app with three permissions can post inline comments.

CODE_CHECK has no 13.4 failures. I made no code fixes.
- Practice Builder: Deepening of the 13.4 practice set is done. I could not run any code, and I did not touch lesson.md or resources.md. I used Read and Edit only, because Grep was disabled, so I read DEPTH_AUDIT.md only up to line 80. I did not find its 13.4 section or the CODE_CHECK.md rows. The lesson and resources already held the deepened material, so I worked from them.

Files edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/:
- lab.md: new steps 12-17. Steps 12, 13, 14 and 17 are free and run offline:
  - 12: precision/recall scoring on a labelled set.
  - 13: findings-cap check and diff-size guard.
  - 14: diff-cover and mutmut.
  - 17: paper design for cloud, OIDC, custom app and dontAsk.
  - 15 and 16 are optional, paid and approval-gated: a draft guard, and an `@claude` test request.
  Expected output is shown for 12 and 13. Also fixed the stale "three Explain it back" and "once it is updated" wording.
- exercise.md: Parts 4 and 5 and a new `check_extra.py`.
- debug.md: fault 4, a missing `id-token: write` in a Bedrock workflow.
- solution.md: reference code for the new parts and the fault 4 answer.
- rubric.md: new must-have items, quality items and gaps.
- quiz.md: questions 11-16.
- interview.md: questions 6-9.

CODE_CHECK: the code-check.md I read lists no failures. Its exercise and debug checks were skipped only because pyyaml was missing, so I made no code fixes.

Not verified: mutmut configuration and its exact output, diff-cover exact numbers, and `@claude` test behaviour. These are marked in the lab as things to observe.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: 1) https://code.claude.com/docs/en/github-actions: matched. It covers the --comment behaviour, the --allowedTools line that starts the MCP server, the skipped PRs, the permissions block, the cost controls and the trigger checks that make the run fail. 2) https://github.com/anthropics/claude-code-action/blob/main/docs/security.md: matched. It covers 'a review, not a boundary', the acceptEdits or default advice, the fork skip where the step succeeds, 'new bypass techniques may emerge', Bash(git push:*), --add-dir pr-head, and the Write and Bash(git:*) warnings. 3) https://code.claude.com/docs/en/headless: matched, except the 'locked-down CI runs' quote, which the lesson credits to the CLI reference instead. Also opened https://code.claude.com/docs/en/cli-reference: it matched for --max-turns, --max-budget-usd, v2.1.217, 'Budget limit reached' and the --disallowedTools bare-name wording. The phrase 'locked-down' is not on it.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lesson.md — Section 3.5 (dontAsk bullet) and Section 5 Sample 2 (dontAsk bullet): The quote 'useful for locked-down CI runs' is credited to the CLI reference page. I fetched that page and the phrase is not on it. It appears on the headless page (https://code.claude.com/docs/en/headless, section 'Auto-approve tools'). The CLI reference only lists dontAsk as a --permission-mode value. FIX: Change the citation on both bullets to [headless](https://code.claude.com/docs/en/headless). Keep the CLI reference as the source only for the list of mode names.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/quiz.md — Answer 9: It says dontAsk is described as 'useful for locked-down CI runs' in the CLI reference. That phrase is on the headless page, not the CLI reference. FIX: Replace 'CLI reference' with 'headless page'.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/resources.md — Key fact 15 and Source keys: The 'locked-down CI runs' quote and the acceptEdits and auto descriptions are all credited jointly to '(CLI, HL)'. Only HL contains the quote. A reader following CLI alone will not find it, which is how the lesson got the wrong citation. FIX: Split the attribution: mode names to CLI, and the dontAsk 'locked-down CI runs' text, the acceptEdits text and the auto text to HL section 'Auto-approve tools'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lesson.md — Section 5 Sample 2, '--disallowedTools' bullet: 'The agent cannot edit a file, create a file or run a command.': This claim is stronger than the sources support. The security guide (resources fact 26) says the action lets Claude commit to branches through wrapper scripts. Removing Edit, Write and Bash does not obviously remove those action-provided tools in automation mode. FIX: Soften it to say the three built-in tools are removed from context. Add that whether the action's own commit tools are available to a plain-text prompt is not confirmed, and that lab step 8 is the check. Add the same item to the 'Not verified' list in section 10.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/review.md — Header: The record still reads 'NOT REVIEWED', 'Review rounds: 1' and 'Links checked by reviewer: none'. It is stale for round 3. FIX: The orchestrator should update the status, round count and links-checked line after this round.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/resources.md. It has all 8 sections and 30 key facts. This is 15 to 30 as specified, at the upper limit.

  Could not verify:
  - No official AI test-generation CI example or doc was found. The examples directory was not opened.
  - The exact `claude-code-review.yml` that quick setup writes was not opened.
  - The current CLI version number and the models overview page were not opened.
  - The JSON a `--max-budget-usd` stop produces is unconfirmed.
  - Pricing was not looked up.
  - Model IDs in the docs are inconsistent: `claude-sonnet-5` and `claude-opus-5-5` appear in one page, an older `claude-4-0-sonnet-20250805` in another.
  - The CLI reference page was only partly read, up to the `--tmux` flag.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lesson.md

  Missing from brief (flagged in lesson, not filled from memory): no official test-generation workflow (Sample 2 is our design, labelled Experimental); PR context given to a plain-text prompt; semantics of `concurrency`/`timeout-minutes`; prices; valid model IDs; 13.2 lesson not yet written.

  Unsure: whether `--max-budget-usd` and `--permission-mode dontAsk` work inside the action (SEC names `acceptEdits`/`default`); multi-flag `claude_args: |` line; the `env:`+`echo` glue step. Sample 2 posts nothing, only logs proposals.
- Practice Builder: Wrote all seven files for 13.4 in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. None of it was run.

  - **Lab:** approval gates before anything is pushed, posted or published, with cost notes.
  - **Exercise:** an offline workflow auditor (workflow_audit.py) plus a validator for agent test proposals.
  - **Debug task:** three faults (missing `--comment`, no `structured_output` fallback, no limits).
  - **Could not confirm from inputs:** whether `dontAsk` works inside the action, what a turn-limit stop looks like, and how the action finds changed files. The lab asks the learner to record these. No prices were available, so the dollar caps are placeholders.
  - **Not done:** the 13.2 lesson didn't exist, so I relied on its TOPICS.md row only.
