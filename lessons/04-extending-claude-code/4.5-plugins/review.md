# Review — 4.5 **New.** Plugins: packaging and sharing extensions

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 5 run, 2 passed, 3 reported failures before fixes; not run: lesson.md section 5.11 (line 668-687, Agent SDK plugin loader) was py_compile-checked only (OK) and not run: it is LIVE, since query() makes a Claude call and claude_agent_sdk is installed in the scratch venv. No packages were installed. Solution.md line 172 (check_kit.py) is not in scope (under Part A, no deepening heading). No failure blocks are named in code-check.md. Lab, exercise, debug and cheatsheet deepening sections contain no Python blocks. Mutations (b) and (c) matched expected output exactly.
- Links checked: https://code.claude.com/docs/en/plugins/marketplace-reference.md: matched. The page confirms the plugin source types and fields; that `ref`/`sha` checks out the sha and still installs after a deleted tag, except on hosts such as AWS CodeCommit; that `url` takes no owner/repo shorthand; the npm refusals and that install scripts never run; the strict-mode conflict message; that the npm marketplace source is 'not yet implemented'; that a marketplace ref as a full SHA needs v2.1.324; and engines v2.1.323 with the v2.0.15 to v2.1.75 caveat. https://code.claude.com/docs/en/plugins/org.md: matched. The page confirms the managed example with autoUpdate, the per-repository extraKnownMarketplaces/enabledPlugins with the trust rule and the 'isn't installed here' message, CLAUDE_CODE_SYNC_PLUGIN_INSTALL, the seed directory and GH_TOKEN plus gh auth setup-git, the policy keys and disableSideloadFlags scope, and managedSourcesBehavior merge. https://code.claude.com/docs/en/plugin-evals.md: matched. The page confirms the CI command exactly as quoted, exit codes 0/1/2/130/143, the six grader types (four free, two judge), three runs per arm, default threshold 1.0, init --bare for CI, v2.1.269, Git 2.31, and results/ in .gitignore. I also opened components.md: it matched on MCP tool naming and the 'server name alone never fires' rule, bin/ on PATH after the user's entries, the .lsp.json rules, userConfig, and the agent frontmatter limits, but it shows a gopls LSP example that the lesson says was unavailable (item 1).

### Open items

1. [Minor] lesson.md — Section 3.11, LSP server paragraph and the note above the .lsp.json example ("The brief did not include the components page's own gopls example ... The value format for extensionToLanguage is not stated in the brief (not verified)"): The note says the components page's example was not available and that the value format of `extensionToLanguage` could not be verified. The components page, opened in this review, shows the example `{"gopls": {"command": "gopls", "args": ["serve"], "extensionToLanguage": {".go": "go"}}}`, so the format is documented. The made-up `my-lang-server`/`.xyz` example and the 'not verified' note are now weaker than the source allows. FIX: Replace the placeholder with the documented `gopls` example from https://code.claude.com/docs/en/plugins/components.md, or add it beside the placeholder. Say that `extensionToLanguage` maps an extension string to a language id string, and remove the 'not verified' sentence. Add the same example to resources.md D28 or reference-code block G.
2. [Minor] lab.md — Part 2, Step 15, the team-repo/.claude/settings.json fixture: The fixture keeps `"autoUpdate": true` in a repository-level settings file. Lesson 5.8 tells the learner to drop the `autoUpdate` line from a repo-level file, because the org page shows it only on a managed entry. The lab and the lesson contradict each other. FIX: Remove the `autoUpdate` line from the Step 15 fixture, or add one sentence explaining that it stays only to mirror the org page's managed example and should not go into a real repo file.
3. [Minor] resources.md — Section 7, first 'Added 2026-11-27 (deepening)' bullet ("have the learner write the committed .claude/settings.json snippet ... in the fresh repo"): The team advice says to write the snippet in the fresh repo. Lesson 5.8, lab Step 15 and exercise item 24 all say not to: write it in a separate fixture folder that is never opened with `claude`, because a trusted folder would try to clone the remote marketplace. The brief contradicts the lesson's safety rule. FIX: Change the bullet to say 'in a separate fixture folder (for example team-repo/) that is never opened with claude', to match lesson 5.8.
4. [Minor] lab.md — Step 6 (Validate), 'You should see': Still open from the previous review. The lab lists only `✔ Validation passed`. The CLI reference, as cited in lesson 5.10 and resources.md D35, also names the result `Validation passed with warnings`, which is still exit code 0. A learner who sees it may think the step failed. FIX: Add: 'or `Validation passed with warnings` (still a pass without --strict; exit code 0)'.
5. [Minor] lesson.md — Section 2, last paragraph ('You also need jq (brew install jq) and chmod +x ... ([components])'): Still open from the previous review. The jq requirement is credited to the components page. That page covers chmod +x but does not mention jq. resources.md credits jq to the 4.4 resources. FIX: Keep the components citation for chmod +x and credit jq to the 4.4 hooks lesson (../4.4-hooks/lesson.md).
6. [Minor] lesson.md — Section 3.4, 'Hooks have no prefix.': Still open from the previous review. The no-prefix rule is cited only to the components page. In resources.md (fact 9) the rule comes from the create page's description of hooks running twice. The components page, as read in this review, does not state it directly. FIX: Add https://code.claude.com/docs/en/plugins/create.md to the citation for this sentence.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/resources.md in place. I added 37 new key facts (D1-D37) in subsections 1b-1i, setup facts 2b, reference code D-I, a versions note, 9 resource rows, maturity and team advice, and updated section 8. I corrected three existing items: the rename wording in fact 26, and the two "not opened" notes in facts 29 and 30. I did not run any code, and every added section heading carries "(added 2026-11, deepening)".

Audit bullets, with the bullet text shortened:
- Marketplace source types (`github`, `git-subdir`, `url`, `archive`, `npm`, `command`) and `ref`/`sha` pinning: VERIFIED
- Team rollout (`enabledPlugins`, marketplace declarations in committed settings, `plugins/org.md`): VERIFIED
- Hosting and maintaining a marketplace (private-repo access, auto-update, renaming/removing entries): VERIFIED
- Bundling an MCP server or an LSP server in a plugin: VERIFIED
- `bin/` on PATH and `userConfig`: VERIFIED
- Plugin relevance suggestions and the plugin loading reference: VERIFIED
- Plugins in the Agent SDK: VERIFIED
- Supply-chain review procedure for third-party plugins: VERIFIED
- Plugin testing in CI (`validate --strict`, `eval`): PARTLY VERIFIED. The commands and exit codes are documented, but the grader-type table of the evals page was not read and I found no official CI workflow file.
- Shallow: Section 7 versioning (semver, changelog practice): PARTLY VERIFIED. The docs cover version-string behaviour and `claude plugin tag`. They give no semver or changelog guidance, so that advice is in section 7 of the brief, labelled as not from the docs.
- Shallow: Section 6 real-world use (settings snippet): VERIFIED. The managed-settings snippet is in reference code E.
- Shallow: the 4.5 exercise is the smallest in the module: this is a lesson-writing item, not a fact. Exercise advice is in section 7.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/lesson.md and cheatsheet.md. Every audit bullet is now covered, and each new heading is marked "(added 2026-11, deepening)".

The additions are in sections 3.8–3.12, 4.1, 5.6–5.11, 6.1–6.3, 7.1–7.3, new mistake rows, extra explain-it-back prompts and sources. Every source type, pinning, rollout, hosting, MCP/LSP/bin/userConfig, relevance, SDK, review, CI and release topic is taught with exact names. The existing text needed only small edits.

code-check.md reports no failures, so I made no code fixes.

Could not verify from the brief:
- semver and CHANGELOG practice, which is labelled team advice
- an official CI workflow YAML
- the eval grader table
- TypeScript `reloadPlugins` details
- the latest Claude Code version

Nothing was run.
- Practice Builder: Everything below is untested. I could not run anything, so the expected outputs for the new scripts are worked out by hand.

**Edited in `/Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/`:**
- `lab.md`: new steps 14 to 22 (`bin/` and `userConfig`, committed-settings lint, source-object lint, version calculation, MCP tool names, CI gate, SDK init check, eval template, review write-up).
- `exercise.md`: Part 2, covering requirements 15 to 29 and checks.
- `solution.md`: Part A2 with the full `check_extra.py`. It also has the fourth debug fault and fixed files, and a corrected mutation-test wording.
- `debug.md`: fourth planted fault (an MCP hook matcher that names only the server).
- `rubric.md`: M19 to M26, Q11 to Q14, and new gap bullets under all four headings.
- `quiz.md`: questions 11 to 16, with answers.
- `interview.md`: senior questions 6 to 9.

**Not done:**
- Grep was disabled, so I did not read the audit's "4.5" section directly. I worked from the lesson, which already covers the audit's topics.
- `code-check.md` listed no failures. I only fixed one wording issue it flagged.
- Unverified details are flagged in the text: the `plugin_errors` item shape, `bin/` seeing option variables, `eval init --bare` output, and which of exit 1 or 2 a missing folder gives.

## History

- Status: PASS with minor items
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/plugin-marketplaces: matched. The page confirms the marketplace.json fields, the add and install output lines, the 'Source path does not exist' and 'not found in marketplace' messages, and that a local-path marketplace is read in place while hosted installs get a cache copy. https://code.claude.com/docs/en/plugins/components.md: matched. The page confirms which plugin agent frontmatter fields are supported and which are ignored, that a plugin-root CLAUDE.md is not loaded (with the validate warning), the namespacing, the quoted ${CLAUDE_PLUGIN_ROOT} hook form, and that scripts must be executable. https://code.claude.com/docs/en/plugins/manifest-reference.md: matched. The page confirms that only `name` is required, the version pinning and its exceptions including in-place local loading, the reserved-name rules and error text, the required top-level "hooks" wrapper, and the path variables, which are not set for commands run through the Bash tool.

## Open items

1. [Minor] lesson.md — Section 2, last paragraph of 'Before you start': The sentence about `jq` (`brew install jq`) and `chmod +x` cites only the components page. That page says to make scripts executable. It does not mention jq. In resources.md, jq is credited to the 4.4 resources. FIX: Keep the components citation for `chmod +x` and credit the jq requirement to the 4.4 hooks lesson or its resources.
2. [Minor] lesson.md — Section 3.4, 'Hooks have no prefix.': The no-prefix rule for hooks is cited to the components page. In resources.md fact 9 it comes from the create page, which describes hooks colliding. FIX: Add the create page (https://code.claude.com/docs/en/plugins/create.md) to the citation for the 'Hooks have no prefix' sentence.
3. [Minor] lab.md — Step 6, 'You should see': The manifest reference names three results: `Validation passed`, `Validation passed with warnings` and `Validation failed`. The lab only says to expect `✔ Validation passed` and that warnings may appear. A learner who sees the 'passed with warnings' line may think validation failed. FIX: Add that the result may read `Validation passed with warnings`, and say this still counts as a pass without `--strict`.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/resources.md with all 8 sections and 30 key facts. It cites the plugin docs, which now live under /docs/en/plugins/...

One section is out of spec. Section 5 lists 8 resources, not the 3 to 6 allowed.

Could not verify:
- The latest Claude Code version. The docs show only minimum-version gates.
- Six linked pages I did not open: loading, cli-reference, marketplace-reference, plugin-evals, agent-sdk/plugins and host-marketplace.
- The last ~1,200 characters of the troubleshooting page.
- Whether the starter-kit file names match the existing 4.1 to 4.4 lessons, because I did not read those lesson files.
- Any command output. I ran nothing, so everything is quoted from the docs.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/lesson.md. It includes a fallback starter kit (devkit) and local-only install, with no publishing.

Missing or unsure:
- Could not read the "Notes for the content team" section directly (Grep was disabled). I relied on the notes as quoted in resources.md.
- The R9 wording is not in the brief, so the lesson tells the learner to check the job description.
- The starter-kit scripts, the `/tmp` log path and the `$ARGUMENTS` placeholder are not from the docs. I labelled them as content-team choices.
- I read only the top of lessons 4.1-4.4, so file names are not fully cross-checked.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.5-plugins/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- Lab: builds the starter `devkit` kit, packages it, installs it in a fresh repo with `--scope local`, and breaks it on purpose.
- Exercise: a different `safeedit` plugin plus a Python checker.
- Debug: `shipkit` with 3 planted faults.

Limits:
- Nothing was run, and I did not read the 4.1–4.3 lesson files. The starter kit's file names follow lesson section 5.
- Error wording for a non-executable hook script, and `claude plugin update` behaviour on a local marketplace, are not in resources.md. I flagged these as version-dependent in lab.md and left update out of the lab.
