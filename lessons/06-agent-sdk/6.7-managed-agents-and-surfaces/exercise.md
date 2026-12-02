# 6.7 Exercise: an event handler you can test offline, and a decision record

**Time:** about 90 minutes. **Code quality target:** learning prototype with tests.

**Cost:** Part A is free and offline. Part C (live run) is optional and costs a few cents with the budget below. Part B is writing only.

## Goal

Write the part of a Managed Agent client that is most likely to go wrong: the event handler. You build it from a blank file so it takes events from any source, which lets you test it with fake events and no network. Then you write a decision record for a new scenario.

## Part A. The handler (blank file: `handler.py`)

Synthetic data. Use this as your data (put it in your file):

```python
TICKETS = {
    "T-1": ("P1", "Login page returns 500 for all users"),
    "T-2": ("P3", "Typo in footer"),
    "T-3": ("P2", "Export to CSV is slow for large accounts"),
    "T-4": ("P3", "Login button colour is wrong in dark mode"),
}
```

Write:

1. Two plain tool functions: `get_ticket(ticket_id: str) -> str` and `search_tickets(keyword: str) -> str` (case-insensitive match in the text; return the matching IDs, or a clear "no matches" message).
2. `run_events(events, send, tools) -> dict`, where:
   - `events` is any iterable of event objects (real stream or fake),
   - `send(list_of_event_dicts)` is a function that sends events to the session,
   - `tools` is a dict mapping a tool name to a Python function.
3. The returned dict has at least: `stop` (why it ended), `text` (list of the agent's message texts), `tool_calls` (a count), and `event_ids` (the blocking IDs, or an empty list).

### Requirements

- Collect text from `agent.message` events.
- For `agent.custom_tool_use`: run the right function with the event's input and reply with a `user.custom_tool_result` event whose `custom_tool_use_id` is the event's `id`. Content is a list with one text block.
- A tool name that is not in `tools`, and a tool that raises an exception, must each produce a text reply that starts with `error:`. The loop must continue. It must never crash and never leave a request unanswered.
- On `session.status_idle`, stop only when `stop_reason.type` is `end_turn`, `budget_reached` or `requires_action`. Return that value as `stop`. For `requires_action`, return the `event_ids`. An idle with a different or missing stop reason does not end the run.
- On `session.status_terminated`, return `stop` as `"terminated"`.
- Ignore all other event types.
- If the iterable runs out with no stop event, return `stop` as `"stream_ended"`.
- Do not wait for `terminated` as the normal end.

### Constraints

- No network calls in `handler.py` for Part A. Use only the standard library.
- No global state. Do not print inside `run_events`.
- Fake events can be `types.SimpleNamespace` objects shaped like the real ones from lab step 5 (check which fields the real tool event has, including whether it has a name).

### How to check Part A

Write `test_handler.py` (pytest, or plain `assert` statements) with fake events for each case. Expected results:

1. Text then idle `end_turn`: `stop == "end_turn"`, text captured, nothing sent.
2. Two tool events in a row (`get_ticket` for T-1, then `search_tickets` for "login"), then idle `end_turn`: two replies sent, each with the matching `custom_tool_use_id`; `tool_calls == 2`; the search reply contains both T-1 and T-4.
3. An unknown tool name: one reply starting `error:`, run still ends normally.
4. A tool function that raises: one reply starting `error:`, run still ends normally.
5. Idle with `budget_reached`: `stop == "budget_reached"`.
6. Idle with `requires_action` and two event IDs: `stop == "requires_action"` and both IDs returned.
7. An idle with no stop reason, followed by more events and an `end_turn` idle: the run continues to the final stop.
8. `session.status_terminated`: `stop == "terminated"`.
9. An iterable with no stop event: `stop == "stream_ended"`.
10. Unknown event types in the middle are ignored.

## Part B. A decision record (`decision-record-2.md`)

Scenario (invented): a three-person team wants a weekly job that reads the week's 200 fake support tickets from a folder, groups them by theme, and writes a one-page report. It takes 20 to 40 minutes. The tickets have already had names and emails removed. The team has no always-on server and would rather not run one.

Write a record with these headings: **Context, Options, Criteria, Decision, Consequences, Revisit when.**

- Options: at least the Agent SDK and Managed Agents. Mention the others only if you rule them out in a sentence.
- Criteria: at least four of these, each with a sentence of reasoning: who runs the loop, where state lives, data-retention eligibility, cost model, MCP reachability, approval model.
- Cost: work out an estimate of the running-hour part for one 40-minute run, using the documented rate. Show the arithmetic. State that the token part is unknown until measured, and say how you would measure it (your lab numbers).
- Revisit when: at least the beta status ending, and pricing changing, plus one more trigger of your own.
- The decision must follow from the criteria. Say what would change it.

Maximum one page.

## Part C. Live run (optional, cents)

Wire `run_events` to a real session: use your lab agent, give the session a `budget` of `"50"`, open the stream before sending, pass `send=lambda evs: client.beta.sessions.events.send(session.id, events=evs)`, and delete the session in a `finally`. Ask it to triage T-1 to T-4, and print the summary dict. Delete the agent and environment when done.

## What to hand in to yourself

`handler.py`, `test_handler.py` with all ten cases passing, and `decision-record-2.md`. Then grade yourself with `rubric.md`. Do not open `solution.md` until you have.
