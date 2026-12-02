# Review — 1.6 Environment variables and secrets

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 26 Python blocks are in scope (lesson.md 4, lab.md 16, exercise.md 1, solution.md 5; cheatsheet.md and debug.md have none under marked headings). 16 ran offline and passed. 10 were not run: 9 import pydantic_settings, which is not in the check venv and was not installed (all 9 pass py_compile), and 1 (solution.md line 438) is a fragment that is not standalone Python. A supplementary debug repro (debug.md line 120, Symptom 4, outside the heading rule) ran and matched the debug table for scenarios 1 to 4. No block was LIVE and no network call was made. Results are appended as "## Deepening run (2026-11-27)" in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/code-check.md. Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.6/
- Links checked: 1) https://code.claude.com/docs/en/env-vars matched. The 'What the subprocess environment scrub removes' section says exactly what the lesson says: removed and kept variables, 'one layer alongside narrow permission rules', the PID namespace side effect, the note 'Before v2.1.251', and claude-code-action with allowed_non_write_users. The CLAUDE_CODE_MCP_ALLOWLIST_ENV row also matches. 2) https://pydantic.dev/docs/validation/2.11/api/pydantic/types/ matched. A non-empty SecretStr shows as '**********', SecretBytes as b'**********', and an empty secret shows as '' or b''. The page says nothing about equality, as the lesson states. 3) https://pydantic.dev/docs/validation/latest/concepts/pydantic_settings/ matched. Confirmed: the env-over-dotenv quote, env_ignore_empty, extra='forbid' raising ValidationError, env_file tuple order, _env_file overriding model_config, the 'Field required ... input_value=' example on nested redis.host, the secrets_dir warning, SecretStr shown only on nested models, and case-insensitive by default. One small gap: the page's 'Field value priority' list also puts CLI arguments first when cli_parse_args is enabled, and the lesson leaves that out (item 1, Minor).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — Section 3.10 'Priority' bullet and Section 4 'Where settings come from, in priority order (added 2026-11, deepening)': The lesson says 'Items 1 to 4 are the order the pydantic-settings docs give', starting with init arguments. The page's 'Field value priority' section actually puts one source first: 'If cli_parse_args is enabled, arguments passed in at the CLI', then initialiser arguments, environment variables, dotenv, secrets directory and defaults. The list is not wrong for a class that does not parse CLI arguments, but it is incomplete as a description of the docs' order. Resources fact 37 does not cite the 'Field value priority' section either. FIX: Add one line: 'If cli_parse_args is enabled, CLI arguments rank above everything else; this lesson does not use them.' In resources.md fact 37, cite the page's 'Field value priority' list (CLI, initialiser, env vars, dotenv, secrets dir, defaults).
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lab.md — Step 16, start (after Step 15 told the learner to close Terminal A): Step 15 ends with 'Close Terminal A and open a new one when you next work'. Step 16 then runs pip and pytest in 'Terminal A' without telling the learner to cd into work/lab and re-activate the venv. A learner who followed Step 15 will be in the wrong folder with no venv. FIX: At the start of Step 16, add `cd <path to this topic folder>/work/lab` and `source ../.venv/bin/activate` before the pip install line, as Step 5 does for Terminal B.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lab.md — Line 5, 'What you build': The summary still says 'You finish with a .env file and the snapshot rule'. The lab now runs to step 26 (settings, redaction, chaining, child processes, mock tool, scanners), so the summary contradicts the added steps. FIX: Change the last sentence to: 'Steps 12 to 15 cover .env files and the snapshot rule; steps 16 to 26 (added 2026-11) add typed settings, a redacting filter, exception and child-process leaks, a mock agent tool and scanners.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — Section 3.10, end of the SecretStr paragraph: The sentence 'The masking and JSON statements in this paragraph are in the resources brief under the same two types pages, and the equality clause comes only from the latest page, not from the 2.11 page' is an internal sourcing note written as learner text. It confuses a beginner. Its substance is correct: the 2.11 page has no equality statement. FIX: Replace it with a short source note in brackets, for example '(Equality and constant-time comparison: latest types page only.)', and drop the reference to 'the resources brief'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/resources.md. Existing content kept. Added key facts 33-68 (section 1b), setup facts, reference code D/E/F, versions, 6 resource rows, advice 7b and unverified items. Section headings are marked "(added 2026-11, deepening)".

Audit bullets (Missing):
- monkeypatch.setenv/delenv: VERIFIED
- pydantic-settings BaseSettings and SecretStr: PARTLY VERIFIED (SecretStr mask text and BaseSettings-level SecretStr not shown on the pages)
- working redaction filter: PARTLY VERIFIED (the mechanics are verified; no official recipe exists, so the design is team advice)
- secret scanners (gitleaks, detect-secrets, trufflehog, push protection): VERIFIED
- child-process env inheritance and least-privilege env: PARTLY VERIFIED (subprocess env behaviour verified; least-privilege design is judgement; no Claude Code scrub variable found)
- secrets in model context / prompt-injection exfiltration: VERIFIED
- exception chaining, traceback locals, Sentry: VERIFIED
- core dumps, shell history: PARTLY VERIFIED (how each works; the link to API-key leaks is inference)
- CI secrets: VERIFIED as pointers (OIDC `id-token: write` not confirmed)
- config layering and .env.example validation: PARTLY VERIFIED (layering verified; the .env.example check is team advice)
- os.environ['X'] KeyError: PARTLY VERIFIED (inferred from two pages; lab should run it)

Shallow items:
- redacting filter implemented: PARTLY VERIFIED
- secrets managers and workload identity: VERIFIED
- "Catching leaks early" tools and config: VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md and cheatsheet.md. Every addition is headed "(added 2026-11, deepening)".

Lesson additions:
- Sections 3.9-3.12: KeyError on a bare lookup, pydantic-settings and SecretStr, monkeypatch, and other leak routes (chaining, traceback locals, Sentry, subprocess env, history, core dumps, model context).
- Section 4: log-record internals and settings priority.
- Section 5: Parts 3-6 (monkeypatch tests, settings loader, redaction filter with test, scanner commands).
- Section 6: scanners, push protection, CI, key types, rotation, workload identity federation.
- Section 7: table rows and leak surface.
- Section 8: mistakes 13-23.
- Sections 9 and 10: extra prompts and new sources.

I replaced the "not covered" lines that resources.md now answers. code-check.md had no failures, so I made no fixes from it.

Not verified:
- The redaction filter is the team's own design. Its exc_text handling is unproven.
- A flat SecretStr field, the SecretStr mask text, and the empty-key case with env_ignore_empty.
- The SDK debug-log key masking.

I had no Grep, so I read DEPTH_AUDIT.md and the 1.6 CODE_CHECK rows by Read. I found no CODE_CHECK.md rows.
- Practice Builder: Edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/. I did not edit lesson.md, resources.md or code-check.md. Nothing was run.

- **lab.md:** steps 16 to 26 added, all offline with fake keys. They cover monkeypatch, SecretStr and settings, the redaction filter and where it still leaks, exception chaining and locals, child processes, a mock agent tool, scanners (optional) and history/core dumps.
- **exercise.md:** Part 2 added, with a 22-line check script.
- **debug.md:** a fourth planted fault (inherited child environment) and a scenario 5.
- **solution.md and rubric.md:** matching answers and Part 2 grading.
- **quiz.md:** questions 11 to 17.
- **interview.md:** senior questions 6 to 9.

code-check.md and the CODE_CHECK.md rows needed no fixes: there were no failures. I could not read CODE_CHECK.md, because the Grep tool was off. The lesson and resources already held the audit's content.

Where the sources are silent, the steps say "write down" and give no expected output. That covers the SecretStr mask text, empty-variable behaviour, and what scanners flag.

## History

## Current status (blocker fix round 1, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 8
- Open items: 1 (Blockers: 0)
- New problems from the fixes: One minor problem came from the fixes. In /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md §6 (about line 645), the new .pre-commit-config.yaml block says 'you will run and verify it in the lab'. lab.md has no pre-commit step: Step 25 runs the scanners directly. All 8 listed items are closed. Item 1: resources.md now has facts 69 and 70. lesson Part 4 defines SystemExit and cites the exceptions and sys pages. lab Step 17 and solution A.6 cite them too. lab Step 16 now says the run order is unverified and asks the learner to write down what they see. Item 2: fact 43, lesson §3.10 and the §10 bullet now credit the equality and constant-time clauses to the `latest` page and withdraw the 'blocked' note. Items 3 to 8: the terms are defined before use (child process, subprocess, stdio MCP server, hook, PID namespace, /proc, CI, regex, OIDC). The YAML block is added and matches fact 58 and fact 59. The cheatsheet Q5 is reworded. The diagram note is added at line 241. The Finish checklist has lines for Steps 18, 19, 25 and 26. review.md now has a current status block. LINKS CHECKED: https://docs.python.org/3/library/exceptions.html matched (SystemExit: 'no stack traceback is printed'; a string value 'is printed and the exit status is one'; the page does not name the stream). https://docs.python.org/3/library/sys.html matched (any other object 'is printed to stderr and results in an exit code of 1'; the 'quick way' sentence; zero means successful termination). https://pydantic.dev/docs/validation/latest/api/pydantic/types/ matched (equality and constant-time comparison via secrets.compare_digest(); the '**********' mask).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md: Section 6, the line under the new .pre-commit-config.yaml block (about line 645), says 'Not run by the content team — you will run and verify it in the lab.' No lab step uses this file. Lab Step 25 (optional) runs gitleaks, detect-secrets and trufflehog directly, and no lab step installs pre-commit or runs `pre-commit install`. The learner is promised a check that never comes. This is a new problem introduced by the fix for item 4. FIX: Change the line to 'Not run by the content team, and not part of the lab. If you try it, follow the gitleaks README steps (install pre-commit, `pre-commit autoupdate`, `pre-commit install`) with fake keys only.' Or add an optional sub-step to lab Step 25 that installs pre-commit, adds this file and records whether a commit containing `sk-ant-FAKE-1234` is blocked.


### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 26 Python blocks are in scope (lesson.md 4, lab.md 16, exercise.md 1, solution.md 5; cheatsheet.md and debug.md have none under marked headings). 16 ran offline and passed. 10 were not run: 9 import pydantic_settings, which is not in the check venv and was not installed (all 9 pass py_compile), and 1 (solution.md line 438) is a fragment that is not standalone Python. A supplementary debug repro (debug.md line 120, Symptom 4, outside the heading rule) ran and matched the debug table for scenarios 1 to 4. No block was LIVE and no network call was made. Results are appended as "## Deepening run (2026-11-27)" in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/code-check.md. Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.6/
- Links checked: LINKS CHECKED: (1) https://code.claude.com/docs/en/env-vars matched. Read from character 100,000 on: CLAUDE_CODE_SUBPROCESS_ENV_SCRUB section matches word for word (example-variable table, 'one layer alongside narrow permission rules', GITHUB_TOKEN/sandbox.credentials, Linux PID namespace, 'Before v2.1.251...'). CLAUDE_CODE_MCP_ALLOWLIST_ENV row also matched. (2) https://pydantic.dev/docs/validation/2.11/api/pydantic/types/ partly matched. The mask '**********', b'**********' and empty-shown-as '' / b'' all match. The page says nothing about equality or constant-time comparison, so that clause of resources.md fact 43 is misattributed. I then opened the latest types page, which does state constant-time comparison via secrets.compare_digest(). (3) https://docs.cloud.google.com/secret-manager/docs/access-secret-version matched: client, name format, access_secret_version(request={'name': name}), CRC32C check, 'latest' as version id, roles/secretmanager.secretAccessor, cloud-platform scope, IAM eventual consistency, and strong consistency by version number but not by alias or latest. Also opened https://docs.sentry.io/platforms/python/configuration/options/ (matched: include_local_variables default True, pre-3.0 only; data_collection denylist wording; before_send).

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md (also lab.md and solution.md) — lesson.md §5 Part 4 last bullet ('exits with our one-line message'); lab.md Step 17 'You should see' (lines ~744-751: message on the error stream, `echo $?` prints 1) and 'Why' (line ~779: 'a SystemExit with a text message does not print a traceback in any case'); solution.md A.6 reasoning ('A SystemExit with a text message exits without a traceback anyway'); lab.md Step 16 line ~661 ('pytest runs tests in file order by default'): The added material relies on claims that no fact in resources.md backs. (a) How `SystemExit("text")` behaves: the text goes to stderr, the exit status is 1, and no traceback is printed. This sets lab Step 17's expected output and the solution's reasoning, and `SystemExit` is never introduced to the learner. (b) pytest running tests in file order by default. Step 16's `test_restore.py` expectation depends on it. Under the review rules, a claim with no source in resources.md is a Blocker. FIX: Add a resources.md fact for SystemExit from https://docs.python.org/3/library/exceptions.html, a page already in the brief. Quote what it says about a non-integer argument (it is printed, and the exit status is 1) and say whether a traceback is printed. Cite that fact in lesson Part 4, lab Step 17 and solution A.6. Define `SystemExit` in one sentence where it is first used (lesson §5 Part 4). For pytest order, either source it from a pytest docs page and add the fact, or rewrite Step 16 so it does not claim an order. For example, put both checks in one test, or mark the order as the content team's expectation and have the learner confirm it with `-v`.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/resources.md — §1b fact 43 (SecretStr), and lesson.md §10 'Not verified' bullet on SecretStr: Fact 43 includes 'equal secrets compare equal using constant-time comparison' and gives the 2.11 types page as its only URL. I opened the 2.11 page, and it says nothing about equality or constant-time comparison. The `latest` page does ("constant-time comparison is achieved (using `secrets.compare_digest()`)"). Fact 43 also says the `latest` URL is blocked, but it fetched fine today. The resources file credits a page with a statement that page does not make. FIX: In fact 43, cite https://pydantic.dev/docs/validation/latest/api/pydantic/types/ for the equality and constant-time clause. Keep 2.11 as the source for the mask quotes. Optionally add the `secrets.compare_digest()` detail. Update the 'latest could not be fetched' notes in fact 43, lesson §3.10 and the lesson §10 bullet, or date them.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — §3.12 'Child processes' and the CLAUDE_CODE_SUBPROCESS_ENV_SCRUB block (stdio MCP server, hooks, PID namespace, /proc); §5 Part 5 bullet 'The regex `sk-ant-...`'; §6 'Secret scanners' (CI, pre-commit framework) and 'Keys in CI' (OIDC): From-zero failure in the added sections. The prerequisites are 1.5 plus basic Python, yet these terms are used without definition: CI, regex (`re.compile` and `.sub` are used in Part 5 code), OIDC, stdio MCP server, hook (Claude Code hooks), PID namespace, `/proc`, and the `pre-commit` framework. 'Child process' and `subprocess` are also never introduced. Section 2 says nothing else is assumed beyond basic Python. FIX: Define each term in one sentence where it is first used. For example: 'CI (continuous integration): a service that runs your checks on every push'; 'a regular expression (regex) is a text pattern; `re.sub` replaces every match'; 'a child process is a program your program starts; `subprocess` is the standard module for that'; 'OIDC is a standard way for a service to prove who it is with a signed token'. For MCP server, hook and PID namespace, say in one line that they are Claude Code features taught in 3.x/5.x and give a one-line meaning. Or list them in Section 2 as named-only terms.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — §6 'Secret scanners and push protection', paragraph starting 'Pre-commit hooks use the `pre-commit` framework': The pre-commit configuration is given only as prose fragments (`id: gitleaks`, `rev: v1.5.0`, ...). There is no complete `.pre-commit-config.yaml` block, and the gitleaks hook's `repo:` URL is missing. The audit's shallow bullet asked for config, and a learner cannot assemble a working file from these fragments. FIX: Add a small `.pre-commit-config.yaml` code block. Use the detect-secrets entry (repo, rev, id, args, all in fact 59) and the gitleaks entry exactly as the gitleaks README shows it (add the repo URL to fact 58). Mark it 'Not run by the content team' and say the rev pins are README examples.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/cheatsheet.md — 'Interview one-liners' item 5: 'Use them locally; use a secrets manager when deployed' drops the docs' statement that CLI sign-in is the recommended local route. That conflicts with lesson §7 'When they are the right choice' and interview Q5, which were corrected earlier. FIX: Reword to: 'An env-var key is one documented local route (the docs recommend CLI sign-in for local work); use a secrets manager or Workload Identity Federation when deployed, with least-privilege keys.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — §4 Diagram, node E `load_api_key(): os.getenv + check`: Forward reference: the diagram names `load_api_key()` before §5 defines it. This was flagged in the earlier review record and is still open. FIX: Add one line under the diagram: '`load_api_key()` is the function you write in section 5, Part 1.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lab.md — 'Finish' checklist: The checklist has no items for Step 19 (`.env.example` drift check), Step 25 (scanner run), Step 26 (history and core-dump limits) or Step 18's unknown-entry `ValidationError`. A learner can tick every box without doing them. FIX: Add three '(added 2026-11)' checklist lines: the drift check printing `['LOG_LEVEL']` and then `[]`; whether each scanner flagged the fake key (optional step); the three values recorded in Step 26.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/review.md — Header and 'Open items': The review record dates from before the deepening. It says 'Review rounds: 3, PASS' and lists 5 open items, several of them now fixed (the interview Q5 wording, the 1.1 chain wording, 'item 3 above'). It does not reflect the current state of the topic. FIX: Update the status, the round count and the open items after this round, and remove the items that are already fixed.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/resources.md. Existing content kept. Added key facts 33-68 (section 1b), setup facts, reference code D/E/F, versions, 6 resource rows, advice 7b and unverified items. Section headings are marked "(added 2026-11, deepening)".

Audit bullets (Missing):
- monkeypatch.setenv/delenv: VERIFIED
- pydantic-settings BaseSettings and SecretStr: PARTLY VERIFIED (SecretStr mask text and BaseSettings-level SecretStr not shown on the pages)
- working redaction filter: PARTLY VERIFIED (the mechanics are verified; no official recipe exists, so the design is team advice)
- secret scanners (gitleaks, detect-secrets, trufflehog, push protection): VERIFIED
- child-process env inheritance and least-privilege env: PARTLY VERIFIED (subprocess env behaviour verified; least-privilege design is judgement; no Claude Code scrub variable found)
- secrets in model context / prompt-injection exfiltration: VERIFIED
- exception chaining, traceback locals, Sentry: VERIFIED
- core dumps, shell history: PARTLY VERIFIED (how each works; the link to API-key leaks is inference)
- CI secrets: VERIFIED as pointers (OIDC `id-token: write` not confirmed)
- config layering and .env.example validation: PARTLY VERIFIED (layering verified; the .env.example check is team advice)
- os.environ['X'] KeyError: PARTLY VERIFIED (inferred from two pages; lab should run it)

Shallow items:
- redacting filter implemented: PARTLY VERIFIED
- secrets managers and workload identity: VERIFIED
- "Catching leaks early" tools and config: VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md and cheatsheet.md. Every addition is headed "(added 2026-11, deepening)".

Lesson additions:
- Sections 3.9-3.12: KeyError on a bare lookup, pydantic-settings and SecretStr, monkeypatch, and other leak routes (chaining, traceback locals, Sentry, subprocess env, history, core dumps, model context).
- Section 4: log-record internals and settings priority.
- Section 5: Parts 3-6 (monkeypatch tests, settings loader, redaction filter with test, scanner commands).
- Section 6: scanners, push protection, CI, key types, rotation, workload identity federation.
- Section 7: table rows and leak surface.
- Section 8: mistakes 13-23.
- Sections 9 and 10: extra prompts and new sources.

I replaced the "not covered" lines that resources.md now answers. code-check.md had no failures, so I made no fixes from it.

Not verified:
- The redaction filter is the team's own design. Its exc_text handling is unproven.
- A flat SecretStr field, the SecretStr mask text, and the empty-key case with env_ignore_empty.
- The SDK debug-log key masking.

I had no Grep, so I read DEPTH_AUDIT.md and the 1.6 CODE_CHECK rows by Read. I found no CODE_CHECK.md rows.
- Practice Builder: Edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/. I did not edit lesson.md, resources.md or code-check.md. Nothing was run.

- **lab.md:** steps 16 to 26 added, all offline with fake keys. They cover monkeypatch, SecretStr and settings, the redaction filter and where it still leaks, exception chaining and locals, child processes, a mock agent tool, scanners (optional) and history/core dumps.
- **exercise.md:** Part 2 added, with a 22-line check script.
- **debug.md:** a fourth planted fault (inherited child environment) and a scenario 5.
- **solution.md and rubric.md:** matching answers and Part 2 grading.
- **quiz.md:** questions 11 to 17.
- **interview.md:** senior questions 6 to 9.

code-check.md and the CODE_CHECK.md rows needed no fixes: there were no failures. I could not read CODE_CHECK.md, because the Grep tool was off. The lesson and resources already held the audit's content.

Where the sources are silent, the steps say "write down" and give no expected output. That covers the SecretStr mask text, empty-variable behaviour, and what scanners flag.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: LINKS CHECKED: (1) https://platform.claude.com/docs/en/manage-claude/authentication matched. It confirmed CLI sign-in precedence "as long as ANTHROPIC_API_KEY isn't set", the expiration presets and "not a substitute for secret hygiene", Disable versus Delete, WIF "preferred over long-lived keys", the browser warning, and the secrets-manager and rotate advice. (2) https://github.com/theskumar/python-dotenv matched. It confirmed the .gitignore quote, override=False, dotenv_values, FOO= as an empty string, ${DOMAIN} expansion versus bare $DOMAIN, and the parent-directory search. (3) https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html matched. It confirmed the environment-variable quotes, "Never be logged", the plaintext hardcoding quote, minimum privileges, the 9.2 revocation text and the 8.3 detection-rules text, plus a pre-commit hook mention in 8.1 that the lesson understates. I also opened https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (matched: ANTHROPIC_LOG debug/info with no redaction statement, the dotenv tip, APIError/APIStatusError/APIConnectionError, _request_id, Python 3.10+) and https://platform.claude.com/docs/en/get-started (matched: "Signing in with the CLI is recommended for local development", ant auth login, brew install, export ANTHROPIC_API_KEY). All five matched.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — Section 6, 'Catching leaks early', first bullet; and resources.md fact 29: The lesson labels pre-commit hooks as content-team advice and says OWASP's section 8.3 'only says' to create detection rules. The OWASP page I opened does name pre-commit hooks as a developer-level detection step, in section 8.1. resources.md fact 29 repeats the gap because it only re-checked 9.2. The lesson therefore understates what the source says. It is not a false claim. FIX: In resources.md fact 29, add that OWASP section 8.1 mentions secrets detection at developer level 'or via pre-commit hook'. In lesson.md section 6, cite OWASP 8.1 for the pre-commit hook and drop the 'only says' wording.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/interview.md — Question 5, last bullet of 'A strong answer contains': It recommends 'environment variables for local work and learning'. The same answer, and the get-started page, say CLI sign-in is the recommended local route. The lesson is careful to say the key route is used only because this topic is about handling a key. The interview answer drops that caveat. FIX: Reword to: 'a key in an environment variable is one documented route for local work; CLI sign-in is the docs' recommended local route; a secrets manager or short-lived credentials once deployed'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — Section 2, paragraph 'From 1.1 (a prerequisite of 1.5)': TOPICS.md lists 1.3 as the only direct prerequisite of 1.5. Topic 1.1 is reached only through the chain 1.5, 1.3, 1.2, 1.1. FIX: Write 'From 1.1 (earlier in the chain 1.5, 1.3, 1.2, 1.1)'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lab.md — Step 0, 'Why' paragraph: 'Step 3 installed it': 'Step 3' is ambiguous. It means sub-step 3 of Step 0, but the lab's headings are named Step 0 to Step 15, so a learner may look for Step 3 (app.py). FIX: Say 'item 3 above installed it'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md — Section 4 diagram vs Section 5: The diagram uses `load_api_key()` before the learner has seen it defined in section 5. This is a small forward reference. The step text explains it. FIX: Add one line under the diagram saying `load_api_key()` is the function written in section 5.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/resources.md with all 8 sections and 30 key facts. No note in TOPICS.md names topic 1.6.

Could not verify:
- The exact exception and message when the Anthropic SDK has no key.
- Whether `ANTHROPIC_LOG=debug` output redacts the key.
- The `KeyError` behaviour of `os.environ[...]`, which the `os` docs excerpt I read did not cover.
- The python-dotenv version number.
- Model pricing.
- The Python logging Cookbook redaction recipe.
- The fixed 401 error text. Only the type `authentication_error` is confirmed.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md

Missing from brief (left out, not filled from memory): python-dotenv import line; `logging.Filter` redaction recipe (LogRecord attributes); how to delete a variable from `os.environ`; SDK error when no key; what bare `os.environ[...]` raises; stdout/stderr capture method.

Unsure: `logging.info(...)` is used in app.py but the brief only shows `basicConfig` (flagged in lesson). Example assumes `Anthropic(api_key=...)` makes no network call (flagged). Workload Identity Federation point has no URL in the brief. 1.5 lesson.md did not exist; used its resources.md.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.6-env-vars-and-secrets/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. No code was run.

Could not do from the inputs:
- The `load_dotenv` import line is not in resources.md, so the lab tells the learner to copy it from the python-dotenv README.
- The SDK's no-key error and the bare `os.environ[...]` error are unverified, so the learner records what they see.
- Removing a variable is not covered, so "never set" is tested from a fresh terminal.

Added beyond the lesson: shell output redirection (`> file 2>&1`), explained in one line.
