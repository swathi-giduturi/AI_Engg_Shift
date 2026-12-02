Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.7 Solutions

Managed Agents is in beta (Emerging). Names and fields may have changed since this was written. Check the docs.

---

## Part 1. Exercise, Part A: `handler.py`

**Learning prototype.**

```python
TICKETS = {
    "T-1": ("P1", "Login page returns 500 for all users"),
    "T-2": ("P3", "Typo in footer"),
    "T-3": ("P2", "Export to CSV is slow for large accounts"),
    "T-4": ("P3", "Login button colour is wrong in dark mode"),
}

STOP_TYPES = ("end_turn", "budget_reached", "requires_action")


def get_ticket(ticket_id: str) -> str:
    t = TICKETS.get(ticket_id)
    return f"{ticket_id} [{t[0]}]: {t[1]}" if t else "not found"


def search_tickets(keyword: str) -> str:
    hits = [tid for tid, (_, text) in TICKETS.items() if keyword.lower() in text.lower()]
    return ", ".join(hits) if hits else f"no matches for {keyword!r}"


def _result(ev_id: str, text: str) -> list:
    return [{"type": "user.custom_tool_result", "custom_tool_use_id": ev_id,
             "content": [{"type": "text", "text": text}]}]


def run_events(events, send, tools) -> dict:
    out = {"stop": "stream_ended", "text": [], "tool_calls": 0, "event_ids": []}
    for ev in events:
        if ev.type == "agent.message":
            out["text"].append("".join(b.text for b in ev.content if b.type == "text"))
        elif ev.type == "agent.custom_tool_use":
            out["tool_calls"] += 1
            fn = tools.get(ev.name)
            if fn is None:
                reply = f"error: unknown tool {ev.name}"
            else:
                try:
                    reply = str(fn(**ev.input))
                except Exception as exc:
                    reply = f"error: {exc}"
            send(_result(ev.id, reply))
        elif ev.type == "session.status_idle":
            st = ev.stop_reason.type if ev.stop_reason else None
            if st in STOP_TYPES:
                out["stop"] = st
                if st == "requires_action":
                    out["event_ids"] = list(getattr(ev.stop_reason, "event_ids", []) or [])
                return out
        elif ev.type == "session.status_terminated":
            out["stop"] = "terminated"
            return out
    return out
```

**Reasoning**

- **Events and `send` are parameters.** The loop does not know whether the events come from a real stream or a list. That is what makes the ten test cases possible offline.
- **Every tool request gets a reply, even when it fails.** A custom tool request that nobody answers leaves the session waiting. An error string lets the model react. An unknown name and a raised exception are both handled, in the same style as 2.2 error results. I used a plain text `error:` prefix because the lesson does not describe an error flag on the result event.
- **Stop only on three idle reasons.** The docs show three values. An idle with a different or missing reason is not treated as the end, so the loop does not stop early on something I do not understand. The cost is that an unknown reason could leave you waiting. In production you would add a timeout around the whole run.
- **`requires_action` returns the IDs.** In this task there are no built-in tools, so it is unexpected. Returning the IDs lets the caller decide, instead of the handler approving anything on its own.
- **`terminated` is a safety exit, not the normal end.** A finished session goes `idle`.
- **`ev.name`.** The lesson's code never reads the tool name from the event. The exercise told you to confirm the field in the lab (step 5). If your live event names it differently, change that one line.

**Test sketch.** Build events with `types.SimpleNamespace`, for example `SimpleNamespace(type="session.status_idle", stop_reason=SimpleNamespace(type="end_turn"))`. Collect sent events in a list: `sent = []; send = sent.extend`. Case 2: assert `len(sent) == 2`, check each `custom_tool_use_id`, and assert `"T-1" in reply and "T-4" in reply` for the search on "login". Case 7: feed `SimpleNamespace(type="session.status_idle", stop_reason=None)` first and assert the run goes on.

---

## Part 2. Exercise, Part B: a model decision record

Your wording will differ. Check structure and reasoning, not the exact choice. A good record could reach either decision if the criteria support it.

**Context.** Weekly job. About 200 tickets, names and emails already removed. 20 to 40 minutes per run. Three people, no always-on server, and no wish to run one.

**Options.** (1) Agent SDK in a process the team operates, run by a scheduled job on a machine. (2) Managed Agents, hosted by Anthropic. Client SDK ruled out: we would have to write the loop for no benefit. Claude Code CLI ruled out: it suits interactive or one-off work, not a weekly job.

**Criteria and reasoning.**
- *Who runs the loop.* SDK: our process, so we need a machine that is up on schedule. Managed: Anthropic, so no server for us. This favours Managed.
- *Where state lives.* SDK: a local file. Managed: server-side until we delete it. Acceptable only because the tickets are already stripped of personal data.
- *Data-retention eligibility.* Hosted Managed Agents is not eligible for ZDR or a HIPAA BAA. We do not need either, because the data is de-identified. This must be confirmed with whoever owns the data. If that changes, the decision changes.
- *Cost model.* Managed adds $0.08 per running hour. 40 minutes is 2/3 hour. 2/3 x $0.08 = about $0.053, roughly 5 cents per run, about $2.80 a year over 52 weekly runs. Token cost is not known. I would measure it from the lab: run a sample batch through both surfaces and compare `usage.list_cost` with `total_cost_usd`. The runtime fee is small compared with the cost of keeping a machine up.
- *MCP reachability.* Not needed: the report reads files. If we later need a private internal MCP server, hosted Managed Agents cannot reach it unless it is exposed at a URL.
- *Approval model.* No human step. If we gave the agent built-in tools, we would use `always_ask` for anything risky, not `auto`.

**Decision.** Managed Agents, with a budget on every session and a delete at the end of each run, because it removes the need for a server and the data is de-identified. (Choosing the SDK on a scheduled machine you already have is also defensible. If a machine is already running, the "no server" benefit mostly disappears.)

**Consequences.** One feature depends on a beta API. We must pin the agent version in the session. Transcripts stay on the server until deleted, so the job must delete them. Our numbers come from fake data and may not match 200 real tickets.

**Revisit when.** The beta ends or changes shape. Pricing changes. The ticket data stops being de-identified. We need a private MCP server. Run time grows from minutes to hours and the runtime charge becomes visible.

---

## Part 3. Debug task answers

### Fault 1: budget written in dollars

- **Cause.** `"amount": "0.50"` is not whole cents. The amount is whole US cents as a string, so 50 cents is `"50"`. `"0.50"` (and `"25.00"`) is rejected.
- **Fix.** `"amount": "50"`.
- **Lesson match.** Common mistake: writing the budget as dollars.
- **Side effect to notice.** The agent and environment were already created before the failure. Because the `try` starts after session creation, the failure also left an agent and environment behind. Delete them by hand.

### Fault 2: events sent before the stream is open

- **Cause.** `events.send` runs before `with ...events.stream(...)`. A stream delivers only events emitted after it opens, so the reply was produced while no one was listening and the loop waits for events that already happened.
- **Fix.** Open the stream first and send inside the `with` block:
  ```python
  with client.beta.sessions.events.stream(session.id) as stream:
      client.beta.sessions.events.send(session.id, events=[...])
      for ev in stream:
          ...
  ```
- **Lesson match.** Common mistake: sending the first message before opening the stream.

### Fault 3: waiting for `terminated`

- **Cause.** The loop only breaks on `session.status_terminated`. A session that has finished its work goes `idle`, not `terminated`, so the break never fires. Because it never exits, the `finally` that deletes the session never runs.
- **Fix.** Break on `session.status_idle` when the stop reason is `end_turn` or `budget_reached`:
  ```python
  elif ev.type == "session.status_idle":
      if ev.stop_reason and ev.stop_reason.type in ("end_turn", "budget_reached"):
          break
  ```
  Keeping `terminated` as an extra exit is fine as a safety net.
- **Lesson match.** Common mistakes: waiting for `terminated` to know it is done, and not stopping on `budget_reached`.
