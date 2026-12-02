Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.7 Guided lab: the triage task as a Managed Agent, then a decision record

**What you build:** the starter triage task (one custom tool, fake tickets) running as a hosted Managed Agent, with a budget and cleanup. You then run the same input through your SDK version and fill in a comparison table.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Maturity: Emerging.** Managed Agents is in beta. Field names, header dates and behaviour may change. If a step fails, the docs win over this file.

**Cost warning, read first.** This lab calls a hosted service. You pay for tokens plus **$0.08 per session-hour**, metered only while a session is `running`. Every session in this lab has a 50-cent budget (`"50"`). A run of this size should cost a few cents at most, but I cannot check current prices or your balance, so look at the pricing page and your Console usage page. There is no local or offline route for hosted Managed Agents. The exercise and debug task do have an offline route.

**Data rule.** Hosted Managed Agents is not eligible for Zero Data Retention or a HIPAA BAA, and transcripts persist until you delete them. Use only the fake tickets below. Never paste real customer data.

---

## Step 0. Setup

**Do this**

1. Check Python is 3.10 or later.
   ```bash
   python3 --version
   ```
2. Make a working folder and a virtual environment (topic 1.1). A `work/` folder inside this topic folder is fine.
   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```
   You also need your SDK triage agent from 6.1 / 6.2 (or your Lab 6 agent) for step 11. It needs `pip install claude-agent-sdk` in the same environment.
3. Set `ANTHROPIC_API_KEY` in your shell (topic 1.6). Do not write the key into any file.
4. Check it is visible without printing it.
   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10+, a clean install, and `key set`.

**Why:** the `anthropic` client reads the key from the environment. Managed Agents is under `client.beta.*`, and the SDK sets the beta header `managed-agents-2026-04-01` for you, so you do not set it.

---

## Step 1. Make the fake data

**Do this.** Create `tickets.py`.

```python
TICKETS = {
    "T-1": "Login page returns 500 for all users",
    "T-2": "Typo in footer",
}


def get_ticket(ticket_id: str) -> str:
    return TICKETS.get(ticket_id, "not found")
```

**You should see:** nothing yet. Check with `python -c "from tickets import get_ticket; print(get_ticket('T-1'))"`. It prints the login line.

**Why:** the SDK run and the Managed run will use the same function and the same data. That is what makes the comparison fair.

---

## Step 2. Create the agent (once)

**Do this.** Create `managed_triage.py` with the top part only.

```python
from anthropic import Anthropic
from tickets import get_ticket

client = Anthropic()

agent = client.beta.agents.create(
    name="triage-agent", model="claude-sonnet-5-5",
    system="You triage support tickets. Give a priority P1-P3 and one reason.",
    tools=[{"type": "custom", "name": "get_ticket",
            "description": "Fetch the text of one support ticket by its ID.",
            "input_schema": {"type": "object",
                "properties": {"ticket_id": {"type": "string"}},
                "required": ["ticket_id"]}}])
print("agent:", agent.id, "version:", agent.version)
```
Run `python managed_triage.py`.

**You should see:** an agent ID and a version number.

**Why:** the agent (model, system prompt, tools) is created once, stored on the server and versioned. In the SDK you passed `ClaudeAgentOptions` on every run. If you get a 400, check the tool name: it must not start with `mcp__` or `ant__` or match a built-in tool name.

Each time you run the script it creates another agent. Note the IDs; you clean up in step 12.

---

## Step 3. Create the environment and a session with a budget

**Do this.** Add below the agent code.

```python
env = client.beta.environments.create(name="triage-env", config={
    "type": "cloud", "networking": {"type": "limited", "allow_package_managers": True}})
session = client.beta.sessions.create(
    agent={"type": "agent", "id": agent.id, "version": agent.version},
    environment_id=env.id,
    budget={"type": "limit", "max_list_cost": {"amount": "50", "currency": "USD"}})
print("session:", session.id)
```

**You should see:** a session ID (it starts `sesn_`).

**Why:** the environment is where sessions run (a cloud sandbox here). The session pins the agent version and carries the cap. `"50"` is whole US cents as a string, so 50 cents. `"0.50"` would be rejected. The session starts `idle` because you gave it no initial events. This session is already costing nothing but is now stored on the server, so do not leave this script half-finished: finish step 4, which adds the `finally: delete` cleanup.

---

## Step 4. Open the stream first, then send

**Do this.** Replace the print-only end of the file with this (keep the code above it).

```python
try:
    with client.beta.sessions.events.stream(session.id) as stream:
        client.beta.sessions.events.send(session.id, events=[{
            "type": "user.message",
            "content": [{"type": "text", "text": "Triage tickets T-1 and T-2."}]}])
        for ev in stream:
            print("EVENT:", ev.type)
            if ev.type == "session.status_idle":
                break
finally:
    client.beta.sessions.delete(session.id)
```
Run it.

**You should see:** a list of event type names, such as `session.status_running`, `span.model_request_start`, `agent.custom_tool_use`, then the loop stopping at the first `session.status_idle`. The session then goes idle and waits, because nothing answered the tool request.

**Why:** a stream delivers only events emitted after it opens, so you open it before sending. The `break` on the first idle is deliberately crude. The model asked for a tool, and nobody replied. That is the point of step 5.

Write down the sequence of event types you saw.

---

## Step 5. Look at the tool request, then answer it

**Do this.** Inside the loop, replace the `print` with a branch that prints the whole tool event once.

```python
            if ev.type == "agent.custom_tool_use":
                print("TOOL EVENT:", ev)
```
Run it and read the printed fields.

**You should see:** an event with an `id` and an `input` such as `{'ticket_id': 'T-1'}`. Note whether it also has a `name` field.

**Why:** Claude does not run custom tools. Your client gets the event, runs the function, and replies. You need `ev.id` for the reply, and `ev.input` for the arguments. Whether the event also carries the tool name is something you confirm here, because you need it for the exercise.

---

## Step 6. Reply with the result and stop correctly

**Do this.** Replace the loop body with the full handler.

```python
        for ev in stream:
            if ev.type == "agent.message":
                print("".join(b.text for b in ev.content if b.type == "text"))
            elif ev.type == "agent.custom_tool_use":
                client.beta.sessions.events.send(session.id, events=[{
                    "type": "user.custom_tool_result", "custom_tool_use_id": ev.id,
                    "content": [{"type": "text", "text": get_ticket(**ev.input)}]}])
            elif ev.type == "session.status_idle":
                if ev.stop_reason and ev.stop_reason.type in ("end_turn", "budget_reached"):
                    break
```

**You should see:** the agent's text, something like "T-1: P1, the login page is down for everyone" and "T-2: P3, a cosmetic typo". The wording will vary. The loop ends by itself.

**Why:** the `custom_tool_use_id` pairs the reply with the request (the same pairing as 2.2). The idle event is how you know the turn is done. A finished session goes `idle`, not `terminated`, so waiting for `terminated` would hang. Break on `end_turn` and also on `budget_reached`, so a capped session cannot hang you.

---

## Step 7. Count what happened

**Do this.** Add counters before the loop: `model_requests = 0`, `tool_calls = 0`, and `import time; t0 = time.perf_counter()`. Increment `model_requests` on each `span.model_request_start` event and `tool_calls` on each `agent.custom_tool_use`. After the loop, print the elapsed seconds and both counters. Also print any `session.usage` event you see (add a branch that prints it).

**You should see:** two model requests (or more) and two tool calls for the two tickets. If the model asked for both tickets in one turn, you see two tool events in one turn. Wall time of several seconds. A `session.usage` event arriving just before the idle.

**Why:** these are the numbers for your decision record. `session.usage` shows the spend so far. Its exact shape may differ from what I describe, so read the printed event. The docs say the session's `usage.list_cost` and `usage.active_seconds` hold the totals.

---

## Step 8. Read the cost

**Do this.** Before the `finally` runs, fetch the session again and print its `usage`. Use `client.beta.sessions.retrieve(session.id)` (shown on the session-operations page, https://platform.claude.com/docs/en/managed-agents/session-operations) and read `usage` on the result, as the budgets page shows. Write down `usage.list_cost` and `usage.active_seconds`.

**You should see:** a cost of a fraction of a cent to a few cents, and an `active_seconds` of a few seconds.

**Why:** `list_cost` is the figure to compare with the SDK's `total_cost_usd`. Notice the two parts of the Managed cost: tokens, plus $0.08 per running hour. At a few seconds of running time, the hour charge is tiny. It matters for tasks that run for minutes or hours.

---

## Step 9. Trigger the cap on purpose (optional, cents)

**Do this.** Create a second session with `budget={"type": "limit", "max_list_cost": {"amount": "1", "currency": "USD"}}` (one cent) and run the same input.

**You should see:** either a normal finish (your run cost less than one cent), or an idle with stop reason `budget_reached`. Both are valid outcomes. If it caps, the final cost may land slightly above one cent.

**Why:** the in-flight request finishes before the cap bites. If it capped, try sending another `user.message`; it should return a 400, because at the cap only tool results, confirmations and interrupts are accepted. Delete this session too.

---

## Step 10. Pause for approval on a built-in tool (optional)

**Do this.** Create a second agent that adds the built-in toolset with `bash` set to `always_ask`, using the tools list from the lesson (5.2). Ask it: "Use bash to run `echo hello`." In the loop, when you see `session.status_idle` with `stop_reason.type == "requires_action"`, print `ev.stop_reason.event_ids`. Then send one `user.tool_confirmation` event with `tool_use_id` set to one of those IDs and `result` set to `"allow"`.

**You should see:** the session pauses instead of finishing. After your confirmation it runs the command in the cloud sandbox and ends with `end_turn`. Try `"deny"` with a `deny_message` as a second run and read how the agent responds.

**Why:** `always_ask` is a human checkpoint. `auto` is not: a call judged safe runs before anyone sees it. Permission policies cover built-in and MCP tools, not custom tools, so your `get_ticket` tool never needed one.

---

## Step 11. Run the same input through your SDK version

**Do this.** Run your SDK triage agent (the Lab 6 agent, or the one you built in 6.1 and 6.2 with the same `get_ticket` tool) with the same prompt: `Triage tickets T-1 and T-2.` Give it a `max_budget_usd` so it is capped. Time it with `time.perf_counter()`. From the final `ResultMessage` record `total_cost_usd`, `num_turns` and `duration_ms`. Check `subtype` is `success` before reading anything else. `total_cost_usd` can be `None`. Source for `max_budget_usd`, `ResultMessage`, `subtype`, `num_turns`, `duration_ms` and the `None` case: 6.1 resources.md (facts 10, 11, 13, 14), which cites https://code.claude.com/docs/en/agent-sdk/agent-loop and https://code.claude.com/docs/en/agent-sdk/python.

**You should see:** a triage answer similar to the Managed one, and a cost of a few cents at most.

**Why:** same input, same tool, same model, so the differences you record come from the surface. Your SDK session is stored as a local file (6.3). The Managed session is on the server.

---

## Step 12. Clean up

**Do this.**

1. Confirm every session you created was deleted by the `finally` blocks. A `running` session cannot be deleted. Send `user.interrupt` alone, wait for `idle`, then delete.
2. Delete the agents and environments you created, in the Console or through the API. Session deletion does not remove them, and the lesson does not list the calls, so check the docs.

**You should see:** no leftover sessions, agents or environments in the Console.

---

## Step 13. Fill in the comparison and write the record

**Do this.** In `decision-record.md`, fill in this table with your measured numbers. Leave a cell as "not measured" if you did not measure it.

| | Agent SDK | Managed Agent |
|---|---|---|
| Cost (`total_cost_usd` / `usage.list_cost`) | | |
| Wall time | | |
| Steps (`num_turns` / model requests) | | |
| Where state lives | local file | server, until deleted |
| What I had to write (lines or pieces) | | |
| Who runs the loop | my process | Anthropic |

Then write the record under these headings: **Context, Options, Criteria, Decision, Consequences, Revisit when.** Criteria to draw on: who runs the loop, where state lives, data-retention eligibility, cost model, MCP reachability, approval model. "Revisit when" must name at least: the beta status ends, and pricing changes. The decision is yours; do not write "Managed is better" without numbers behind it.

**You should see:** a one-page record whose Decision follows from your table and the criteria.

**Why:** one run on tiny fake data tells you almost nothing about cost at scale. State that limit in Consequences. The record is the real deliverable. The code is how you got the facts.
