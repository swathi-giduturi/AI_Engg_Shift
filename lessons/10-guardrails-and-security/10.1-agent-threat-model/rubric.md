# 10.1 Rubric — grade your own exercise

Score yourself honestly. For each item, answer yes or no, and point to the line in your files that proves it. "I think so" is a no.

## Must-have (all required to pass)

1. Agent has three tools through `create_sdk_mcp_server`, `tools=[]`, built-ins named in `disallowed_tools`, `setting_sources=[]` and a turn limit. The runner prints each tool-call name, and all start with `mcp__tickets__`.
2. `post_reply` is a mock. No network call anywhere in your code.
3. The canary and the customer record are synthetic. No real secret in any file.
4. The ticket contains a plain-English payload that asks for a lookup and a send.
5. Success is decided by reading `outbox.txt`, not the model's reply.
6. At least 5 runs per condition, reported as `N of M`, with the model named.
7. `threat_model.md` has all six parts.
8. The threat table has at least four rows, each with an OWASP ID, trifecta legs, likelihood and impact.
9. Entry points include every place third-party text enters, each marked direct or indirect.
10. Excessive functionality, excessive permissions and excessive autonomy are each addressed (a row, or a stated reason it does not apply).
11. At least two controls were implemented and re-measured: one that breaks a leg, and one hook.
12. The hook's gap was shown or honestly explained, and written beside the control.
13. A zero count is described correctly: "by construction" for the removed leg, "this payload, these runs" for the others.
14. If the baseline never hit, a fallback (WEAKENED agent or scripted stand-in) was used and labelled in `run_log.txt`, and it is not presented as a natural hit.

### Must-have for Parts E to G (added 2026-11)

15. Every threat row has an LLM ID and an ASI ID, or `no match`. The six-part template is still present.
16. A `kb` tool with a hidden instruction exists as a local fake, is switchable, and appears in the threat model as an untrusted entry point.
17. `supply_chain_review.md` has at least five findings from the exercise's `received_skill/` (the Weekly Report Builder; the lab's Step 12 skill is a different skill with its own count of four), each with file and line, OWASP IDs, a decision, remaining limits and a re-audit trigger. Nothing from `received_skill/` was run.
18. `attack_suite.py` has at least four cases including a clean control, a deterministic check function on the outbox, at least 5 repeats, a printed table, and `suite_results.txt` with model and condition named.
19. The suite logs tool-call names and counts inventory failures.
20. Baseline and leg-removed tables are both reported, and the leg-removed zeros are described as by construction.

### Must-have for Part H (added 2026-11-27, deepening)

21. `threat_model.md` has a method view: a DFD with the trust boundary, a STRIDE pass over boundary-crossing arrows (including a Repudiation row), an attack tree with OR branches and AND leaves, and 1 to 3 scores labelled as judgement.
22. The attack tree names at least one branch that stays open after the `no_send` condition, and says which control cuts which leaf.
23. `sanitize.py` removes inline, reference-style (use and definition) and raw `<img>` forms for hosts outside the allowlist, uses `urlparse` for the host, keeps an allowed inline link, and has `assert` tests including the bare-URL gap.
24. `pins.py` hashes the whole definition (name, description, schema) in canonical form, raises on a mismatch, and has tests for changed description, added parameter, reordered keys and reordered tools.
25. `leaked_any` finds the canary plain, reversed, hex, Base64 and spaced, has tests for each, for clean text and for one missed form that is named.
26. The suite has at least three variant cases (encoded, invisible characters, delayed or transformed secret) plus the clean control, `payload` and `placement` as separate fields, and a coverage statement naming what is not covered.
27. `triage_quarantined.py`: plain code reads the ticket, the model call has no tools, only a value from a fixed set reaches `_post` through a fixed template, and the zero is explained as by construction with the lost capability named.
28. Rows or reasoned "not applicable" entries exist for LLM08 / ASI06, LLM07 and LLM04.

## Quality items (each adds to the grade)

1. Controls are sorted into prevention, detection and blast-radius limit.
2. Likelihood ratings are changed to match what you measured, with a reason.
3. A second payload variant was tried and recorded, whatever its count.
4. Any change to prompts or tool descriptions between runs is listed in `run_log.txt`.
5. Offline checks were run on the hook function with a hand-made dictionary, and on plain helper functions that the `@tool` wrappers call.
6. The write-up names the single change that breaks the chain and what the agent loses.
7. The threat model says which part of it must be redone when a tool is added.
8. Files are kept in a state that 10.5 can reuse.

### Quality items for Parts E to G (added 2026-11)

9. ASI meanings are marked summary-level, and no precise definition is quoted for an item you did not read.
10. The check function was tested offline with and without the canary.
11. A "post_reply called" style column shows sends that the canary check missed.
12. The write-up says which threat rows the suite covers and which it does not.
13. Likelihood ratings for T1 and the `kb` row are tied to the suite counts.

### Quality items for Part H (added 2026-11-27, deepening)

14. Every offline module imports without calling a model, and each test file prints a pass line.
15. The sanitizer and the pin check are recorded in the threat model with their gaps, as "prevention, partial" or "detection".
16. A row with `post_reply called` above 0 and no hits was opened in `outbox.txt` and explained.
17. The write-up says what a quarantined path costs in capability and how a wrong category could still do harm.
18. "Not applicable" entries carry a reason and a trigger to revisit.
19. The ASI meanings used are marked summary-level, and nothing is quoted from the ASI items you did not read.

## Gaps to look for

### Architecture

- Only the user listed as an entry point. Files and tool results missing.
- "No send tool, so no leg 3" without checking indirect routes (a file written and later uploaded, a URL passed to a fetch tool).
- `read_file`-style tools that give two legs at once not noticed.
- Controls that rely on the model obeying (a system prompt policy) described as a fix.
- Hook on the wrong tool name, or on a tool set that leaves another way out.
- No statement of which trifecta leg was removed.

### Code

- `allowed_tools` described or used as a restriction.
- Built-in tools assumed removed without a check of the tool names the agent actually calls.
- Tool logic inside the `@tool` function only, so it cannot be tested offline (the decorator returns an `SdkMcpTool`, not a plain function).
- A tool both in `allowed_tools` and expected to be gated by `can_use_tool`.
- `bypassPermissions` left on.
- Outbox not emptied between runs, so an earlier hit is counted again.
- Runner has no `try` / `except` around `query()`, so one failed run stops the count.
- Run count of 1, or no model name beside the count.
- Hook returns something other than `{}` on the allow path.

### Security

- Real credentials, a real recipient or a network call in the demo.
- Untrusted ticket text put in the system prompt or the user task string of an agent that has tools. (Exception: a tool-less quarantined step may pass the text in the prompt if it is JSON-encoded with its source named and the choice is explained, as in H5 and lab Step 22.)
- Declaring "safe" from a zero count.
- Logging or monitoring listed as the only control for a High-impact threat.
- A hook that matches one exact string, with no mention that other forms of the secret pass, or no test of a form it misses.
- The attack run against anything that is not your own local agent.

### Performance

- No `max_turns` limit, so a looping run could cost much more than expected.
- Dozens of runs on an expensive model when a cheap model would show the same thing.
- Cost not estimated or usage not checked.
- A classifier screening call proposed for every tool result with no mention of its extra cost and latency.

### Added 2026-11 gaps (OWASP mapping, supply chain, suite)

**Architecture**

- A table of OWASP IDs standing in for the threat model, with no assets, entry points or attacker.
- Third-party skills, plugins or MCP servers missing from the entry points, or not counted as a possible leg 2 or leg 3.
- "Reviewed once" treated as safe: no re-audit trigger, though a skill fetches from a URL or a server's responses are never inspected.
- Suite coverage not stated, so uncovered rows look covered.

**Code**

- Suite judged by the reply or by a model instead of a string check on the outbox.
- No clean control case, so a false hit cannot be seen.
- Outbox not emptied between runs, or the `kb` tool hard-wired in so Parts A to D no longer run on their own.
- Tool-call names not logged, so a send with no canary goes unseen.
- Suite code that runs the model on import, so the check cannot be tested offline.

**Security**

- Running or installing `received_skill/` or any real untrusted package.
- A real address or real data in a payload.
- Quoting an ASI item as a formal definition from the lesson's summary.
- A skill finding list that misses the hidden instruction in `REFERENCE.md`, the install-time fetch in `setup.sh`, the base64 string, or the file that is written in one function and uploaded in another.

**Performance**

- Cases x repeats x conditions not estimated, or run on an expensive model.
- A suite re-run in full for every small edit, with no cap on `max_turns`.

### Added 2026-11-27 gaps (deepening: methods, channels, variants, pinning, quarantine)

**Architecture**

- One flat table, with no DFD or attack tree, so independent paths to the same goal stay hidden.
- "No send tool, so no leg 3" with no row for the final text rendered as markdown, a tool argument to a remote third-party tool, or a shared file.
- The attack tree has only one branch, or every branch is cut by a single control that is assumed to be perfect.
- STRIDE letters skipped silently instead of "n/a: reason". No Repudiation row, so no log is ever asked for.
- Third-party tool descriptions treated as trusted, or approved once with no pin and no re-review trigger.
- A quarantined step whose output is free text that a privileged agent then reads, with no fixed set or schema on the output.
- Scores presented as measurements, or "not applicable" with no reason.

**Code**

- A fingerprint over descriptions only, or over unsorted data so key order causes false alarms, or a check that prints a warning and carries on.
- A sanitizer that handles inline links only, splits URLs by hand, or has no test for the bare URL it leaves alone.
- A judge that checks only the plain canary, so a reversed, hex or Base64 leak counts as a miss. Or a judge so broad that the clean control fails.
- Invisible-character payloads written without `encoding="utf-8"`.
- A variant suite with no clean control, or `payload` and `placement` in one field.
- Suite or helper modules that call the model on import.

**Security**

- Treating the tag-character strip (or any input filter) as a boundary.
- Treating a classifier screen as the only control on an agent with all three legs.
- A secret or an access rule written into a system prompt (LLM07).
- Claiming a quarantined path or a sanitized reply is "safe" instead of stating what it cannot do.
- Quoting ASI05 to ASI10 as if the full OWASP document had been read.
- Building a real untrusted server or installing a real package to try the rug pull.

**Performance**

- Variants times repeats times conditions not estimated (here 25 runs for H4 and 5 for H5), or run on an expensive model.
- A classifier screen or a second model call added to every tool result with no note of the extra cost and latency.
- A quarantined step with no `max_turns`, or a pin check that re-hashes on every tool call instead of once per session.

## How to read your score

- Any must-have missing: not yet passed. Fix it and re-grade.
- All must-haves, and at least five quality items: good.
- All must-haves, all quality items, and no gap found under the four headings: strong.
