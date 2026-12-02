# 6.7 Debug task: a triage client that looks right

**What this is:** a Managed Agent client for the fake-ticket triage task. It was written by someone in a hurry. It has **3 faults**. Each matches a common mistake from the lesson. Find them, explain each one, and fix it.

**Cost:** you can solve this by reading. If you choose to run it live, it uses the hosted service: a few cents at most once the faults are fixed, and with fault 1 present it fails before any run. Use only the fake data. Set `ANTHROPIC_API_KEY` in your shell; never put a key in the file. Delete any session, agent and environment you create.

## The code

```python
from anthropic import Anthropic

client = Anthropic()
TICKETS = {"T-1": "Login page returns 500 for all users", "T-2": "Typo in footer"}


def get_ticket(ticket_id: str) -> str:
    return TICKETS.get(ticket_id, "not found")


agent = client.beta.agents.create(
    name="triage-agent", model="claude-sonnet-5-5",
    system="You triage support tickets. Give a priority P1-P3 and one reason.",
    tools=[{"type": "custom", "name": "get_ticket",
            "description": "Fetch the text of one support ticket by its ID.",
            "input_schema": {"type": "object",
                "properties": {"ticket_id": {"type": "string"}},
                "required": ["ticket_id"]}}])
env = client.beta.environments.create(name="triage-env", config={
    "type": "cloud", "networking": {"type": "limited", "allow_package_managers": True}})
session = client.beta.sessions.create(
    agent={"type": "agent", "id": agent.id, "version": agent.version},
    environment_id=env.id,
    budget={"type": "limit", "max_list_cost": {"amount": "0.50", "currency": "USD"}})

try:
    client.beta.sessions.events.send(session.id, events=[{
        "type": "user.message",
        "content": [{"type": "text", "text": "Triage tickets T-1 and T-2."}]}])
    with client.beta.sessions.events.stream(session.id) as stream:
        for ev in stream:
            if ev.type == "agent.message":
                print("".join(b.text for b in ev.content if b.type == "text"))
            elif ev.type == "agent.custom_tool_use":
                client.beta.sessions.events.send(session.id, events=[{
                    "type": "user.custom_tool_result", "custom_tool_use_id": ev.id,
                    "content": [{"type": "text", "text": get_ticket(**ev.input)}]}])
            elif ev.type == "session.status_terminated":
                break
finally:
    client.beta.sessions.delete(session.id)
```

## Symptoms

1. **Symptom 1.** The script stops with a rejection (a 400-type error) at the point where the session is created. No events are ever sent.
2. **Symptom 2.** Once the first problem is out of the way, the script runs and prints nothing. It waits forever on the stream and prints nothing. The session itself sits idle, waiting on a tool request that your script never saw, so nobody answered it.
3. **Symptom 3.** Once the second problem is fixed, the agent's text prints, both tickets are answered, and then the script keeps waiting and never returns. The session shows as `idle` in the Console, not as ended, and it is never cleaned up until you stop the script by hand.

## What to hand in to yourself

For each symptom: the cause in one sentence, the line you changed, and the lesson idea it matches. Then check `solution.md`.
