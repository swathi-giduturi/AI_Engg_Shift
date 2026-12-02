# 6.7 Rubric: grade your own exercise

Score each item yes or no. Be strict: if you are unsure, mark no. Managed Agents is beta, so where a field name differs from the current docs, check the docs before marking an item wrong.

## Must-have (all of these, or the exercise is not done)

Part A, handler
- [ ] `run_events` takes events, `send` and `tools` as parameters, and does no network calls itself.
- [ ] Replies to every `agent.custom_tool_use` with a `user.custom_tool_result` whose `custom_tool_use_id` is the event's `id`, content as a list of one text block.
- [ ] An unknown tool and a raising tool both get a reply starting `error:`, and the run continues.
- [ ] Stops on idle only for `end_turn`, `budget_reached` or `requires_action`; returns the stop reason.
- [ ] Returns the `event_ids` on `requires_action`.
- [ ] Idle with no or other stop reason does not end the run.
- [ ] Does not rely on `terminated` as the normal end; handles it as a safety exit.
- [ ] Returns `stream_ended` when events run out.
- [ ] All ten test cases exist and pass.

Part B, decision record
- [ ] All six headings are present.
- [ ] At least two options, with a reason for dropping any that you rule out.
- [ ] At least four criteria from the lesson's list, each with reasoning, not just named.
- [ ] The running-hour arithmetic is shown and correct (40 minutes is 2/3 hour; at $0.08 per hour that is about 5 cents).
- [ ] States that the token cost is unmeasured and says how you would measure it.
- [ ] Notes that hosted Managed Agents has no ZDR or HIPAA eligibility and checks this against the data.
- [ ] "Revisit when" has the beta ending, pricing change, and one trigger of your own.
- [ ] The decision follows from the criteria and says what would change it.

## Quality items

- [ ] Tool replies are plain strings that give the model something it can act on.
- [ ] The handler returns data rather than printing, so a caller can test and log it.
- [ ] Test events use a small helper rather than repeated boilerplate.
- [ ] The record is one page and readable by a teammate who did not do the lab.
- [ ] The record makes no claim that one surface is better in general.
- [ ] If you did Part C: a budget on the session, stream opened before send, delete in `finally`, and agent and environment cleaned up afterwards.

## Gaps to look for

### Architecture
- The handler is fused to a real client, so it cannot be tested offline.
- The handler decides on its own to approve a paused call.
- The record picks a surface without saying who runs the loop and where state lives.
- Beta status is treated as a footnote rather than as a decision input.
- Self-hosted or the other surfaces are never mentioned, so the options list looks like one choice.

### Code
- A tool request that gets no reply on some path (unknown name, exception, bad input).
- The loop ends on `terminated` only, or on the first idle of any kind.
- A missing `custom_tool_use_id`, or the wrong ID.
- Mutable global state shared between runs.
- Tests that only cover the happy path.
- Assuming `stop_reason` is always set.

### Security
- A real key in a file, or printed in output.
- Real customer data used for a test. Hosted sessions persist until deleted and have no ZDR.
- Using `auto` anywhere a person must review a call.
- Tool arguments passed to a function without handling bad input.
- The record ignores data-retention eligibility.

### Performance and cost
- No budget on a live session, or a budget in dollars instead of whole cents.
- The record counts only tokens and forgets the $0.08 per running hour.
- Cost compared from one tiny run, with no note that it is one tiny run.
- Sessions, agents or environments left behind after a live run.
- No stop on `budget_reached`, so a capped run waits for ever.
- No overall timeout around a live run.
