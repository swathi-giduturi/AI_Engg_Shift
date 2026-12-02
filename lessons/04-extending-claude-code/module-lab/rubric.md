# Lab 4 rubric

Grade yourself with your `EVIDENCE.md` open. A point counts only if you can point to evidence: a file, a log line, a transcript line or a table row. "It seemed to work" scores zero.

Scoring: must-have items are pass or fail. All must pass for the lab to count as done. Quality items score 0, 1 or 2 each.

## Must-have

| # | Item | Pass when |
|---|---|---|
| M1 | Sample repository | `notes-repo` is a git repository with a CLAUDE.md, a permission rule, and failing tests at the start |
| M2 | Skill works | `/change-report` quotes the real diff, and says so when the diff is empty |
| M3 | Skill triggers | Trigger table with 5 should and 5 should-not prompts is recorded, and at least 4 of 5 hits with at most 1 false hit (or a second round after a description fix) |
| M4 | Skill is multi-file | `SKILL.md` links to a second file one level deep, and `/context` before and after is recorded |
| M5 | Command | `/review-change <file>` takes an argument, shows a hint, and Claude does not run it on its own |
| M6 | Two subagents | Both have an explicit read-only `tools` list with no `Bash`, a turn limit, and descriptions that say when not to use them |
| M7 | Isolation shown | Evidence shows the reviewer did not know a codename from the main conversation, and which route (delegation prompt or CLAUDE.md) gave it the codename |
| M8 | Block hook | `rm -rf` is refused with exit 2 and a message saying what to do instead, proved by hand and in a session |
| M9 | Log hook | Every tool call writes a line with the tool name only, to a file outside the repository |
| M10 | Check hook | After a `.py` edit the tests run, and a failure exits 2 with output on stderr |
| M11 | One task, five parts | The evidence table shows the permission rule, command, subagents, skill and hooks all took part in one session |
| M12 | Plugin built and valid | `claude plugin validate` passes; hooks use `hooks/hooks.json` with the `hooks` key and `${CLAUDE_PLUGIN_ROOT}` paths |
| M13 | Double-run understood | Evidence shows two log lines per Bash call with originals present and one after they were deleted |
| M14 | Fresh-repo proof | Installed with `--scope local` in a repository that never had the originals; before and after test passes for skill, command, subagents and hook |
| M15 | Safe handling | Nothing pushed, posted or published; no secret in any file; plugin and marketplace removed at the end |

## Quality items (0 to 2 each)

| # | Item | 0 | 1 | 2 |
|---|---|---|---|---|
| Q1 | Skill description | Vague or first person | Clear but missing triggers | Third person, what and when, keywords users say, key use first |
| Q2 | Skill body | Long or unfocused | Short | Short, key instructions at the top, details in the linked file |
| Q3 | Command body | Does not pass context to subagents | Passes the path | Passes the path and callers, forbids edits, handles or names the no-argument case |
| Q4 | Subagent prompts | Generic | Specific to the role | Specific, defined output shape, tells the agent never to edit |
| Q5 | Block hook coverage | Only `rm -rf` | Also `rm -r -f` and `rm -fr` | Also states what it still misses in writing |
| Q6 | Block message | Says only "no" | Says why | Says what to do instead |
| Q7 | Evidence quality | Statements only | Some evidence | Every row points to a file, log line or transcript |
| Q8 | Honesty about unknowns | Guesses presented as facts | Some gaps named | Open questions (for example, subagent calls in the log) answered from observation |
| Q9 | Name handling after packaging | Not checked | Checked and fixed | Checked, fixed, and the reason written down |
| Q10 | Reflection | Missing | Generic | Names when to keep standalone and two real risks of third-party plugins |

Top score is 20 on quality items. Under 10 means revisit the milestone behind the low items.

## Gaps to look for

### Architecture

- The command and the subagents do not share context: the delegation prompt lacks the path, so the reviewer works blind.
- Rules that must hold are written in CLAUDE.md or the skill instead of a hook (hooks enforce, CLAUDE.md asks).
- Two subagents with overlapping descriptions, so delegation is unpredictable.
- A "read-only" subagent that has `Bash`.
- Hooks left in both `.claude/settings.json` and the plugin, so they run twice.
- Plugin components placed inside `.claude-plugin/`, or `hooks.json` without the top-level `hooks` key.
- The plugin copy of the command still uses short agent names, with no check that delegation works.
- The kit's coverage limit is not recognised: shell commands that edit files skip the `Edit|Write` hook.
- The plugin proof was run only in the repository that still had the originals.

### Code

- `SKILL.md` does not start with `---` on line 1, or has bad YAML, so metadata is silently lost.
- A misspelt frontmatter field (for example `tool:` for `tools:`) that is ignored without an error.
- An injected command with no `|| true` that aborts the whole skill when it exits non-zero.
- Block hook uses `exit 1`, so the command still runs.
- Hook scripts not executable, or `jq` missing.
- Settings JSON invalid (trailing comma), so no hook loads and `permissions` is lost.
- The `permissions` key was overwritten when hooks were added.
- Scripts depend on `$CLAUDE_PROJECT_DIR` inside the script or on a path outside the plugin, so they break after install.
- The command uses `name:` in frontmatter, which command files do not support.
- Marketplace entry `name` differs from the manifest `name`, or `source` does not start with `./`.

### Security

- Logging whole `tool_input`, which can hold secrets, or logging inside the repository.
- A real secret placed in a file during testing. Only placeholders are allowed.
- Installing a plugin you did not write, without reading its hooks, `.mcp.json` and `bin/` first.
- Plugin installed at user scope by accident, so hooks run in every project.
- Relying on the text-match block hook as the only guard. It misses other spellings and other tools. Pair it with `permissions.deny`.
- A command that causes side effects without `disable-model-invocation: true`.
- Publishing or pushing the plugin without a decision of your own.
- Test marketplace left registered in your settings.

### Performance

- The check hook runs the full test suite after every `.py` edit. Fine here, slow on a big repo. Set a lower `timeout` or run a narrower test.
- No `maxTurns` on subagents, so a wandering subagent can burn tokens.
- Explorer left on the main model although it only searches (a cost choice to test, not a rule).
- Very long skill description or many skills, so the listing budget drops descriptions and the skill stops matching.
- A long `SKILL.md` body that loads on every use, when detail could sit in a linked file.
- The plugin's always-on description cost not checked (`claude plugin details`).
- Trigger tests run in one long session, so an earlier invocation biases later results.
- No cost cap written down before running prompts.
