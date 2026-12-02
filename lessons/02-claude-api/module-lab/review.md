# Review — Lab 2 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

## Open items

1. [Minor] lessons/02-claude-api/module-lab/starter.md: Section 5, the 2.4 fallback `is_retryable`, has no branch for `e.type == "overloaded_error"`. A mid-stream error has status 200 or None, so this fallback treats it as permanent. That breaks lab.md milestone 5 requirement 2 (sixth bullet) and its check 5. A learner who pastes the fallback will fail the milestone. FIX: Add the same `getattr(exc, 'type', None) == 'overloaded_error'` branch that solution.md Part E uses, before the status check. Cite 2.5 resources.md fact 22.
2. [Minor] lessons/02-claude-api/module-lab/README.md: Cost section, limit 1, says the 2.8 brief found no page for setting a spending limit. The live errors page (platform.claude.com/docs/en/api/errors) links to 'Setting your own spend limit' on the rate-limits page. FIX: Point to https://platform.claude.com/docs/en/api/rate-limits#setting-your-own-spend-limit. First add that fact to the 2.4 resources.md, then remove the 'could not confirm' sentence.
3. [Minor] lessons/02-claude-api/module-lab/lab.md: Milestone 6, hint on `web_search_requests`: the lab says it is unknown whether searches repeat across continuation calls. The web-search page says a turn can span several requests after `pause_turn`, and searches from earlier requests count against `max_uses`. It does not say how `usage` is reported per request, so the open question is valid. The `max_uses` counting rule is not mentioned, though, and it affects the 'max_uses of 2' cost control. FIX: Add the documented rule to 2.8 resources.md: `max_uses` counts across all requests of one turn, including `pause_turn` continuations. Then mention it in the milestone 2 or 6 hint.
4. [Minor] lessons/02-claude-api/module-lab/solution.md: Section 4 gives a complete working program and tests. That is allowed for a lab, which is not a project. But the time split shows each milestone at 0.5 to 0.75 hours, and the work is heavy: parallel batch, streaming, retries, caching table, 6 timed live runs. 4.5 hours is optimistic for a learner working alone. FIX: Either state in README.md Time that 4.5 hours assumes working 2.2 to 2.6 code (fallbacks used), or allow a range such as 4.5 to 6 hours.

## Builder notes

Lab 2 is written in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/module-lab/. I created the folder and wrote README.md, lab.md, starter.md, solution.md and rubric.md. Nothing was run. The GAP_ANALYSIS Step 6 extension (parallel tool calls and one server-side tool) is built in.

- **Cost:** README and lab.md warn about paid calls, give 15 live runs as the budget, and add a per-run dollar cap and `max_uses` of 2. The cost per run (a few cents to about fifteen cents) is my own guess, labelled as such.
- **Spending limit:** I could not confirm where the Console limit lives. 2.8's resources.md found no page for it.
- **2.7:** I read only its resources.md and cited only that.
- **Unverified in the inputs:** `strict` mixed with server tools, `output_config.format` combined with web search, and whether the streaming helper accepts automatic caching. All three are flagged in the files.
