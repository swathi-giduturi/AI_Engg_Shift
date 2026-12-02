Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the code and check script below and the outputs stated for them.

# 15.1 Debug task — an agent "moved to Bedrock" that is not

A teammate moved a small status-page agent from the direct API to Amazon Bedrock (mantle route). They say it is done. The code looks right and the loop is the one you wrote in 2.2. It has **four faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from the lesson. Find them using the symptoms, fix them, and re-run the check script until every line passes.

**Time:** about 30 to 45 minutes.

**Cost.** None. The check script uses a fake client. No account, no key and no network are needed. All values in it are synthetic.

**Rules**

- Do not open `solution.md` until you have fixed all four, or you have been stuck for 20 minutes.
- Change as little as you can. Do not rewrite the loop.
- For each fault, write one sentence: what was wrong, and which gate or setting it relates to.

---

## The code — save as `bedrock_agent.py`

```python
"""Status-page agent, moved to Amazon Bedrock (mantle route). Learning prototype."""
import json

MODEL = "claude-sonnet-5"
MAX_TURNS = 6

tools = [
    {
        "name": "statuspage_get_status",
        "description": (
            "Return the current status of one named service, such as ok or degraded. "
            "Use this when the user asks whether a service is working. "
            "Do not use it to change a status. "
            "service is the service name, for example billing or search."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"service": {"type": "string"}},
            "required": ["service"],
        },
    }
]

SERVICES = {"billing": "ok", "search": "degraded"}


def run_tool(name, tool_input):
    if name == "statuspage_get_status":
        service = tool_input.get("service")
        if service not in SERVICES:
            raise ValueError(
                f"Unknown service {service!r}. Known services: {sorted(SERVICES)}."
            )
        return {"service": service, "status": SERVICES[service]}
    raise ValueError(f"Unknown tool: {name}")


def preflight(env):
    """Stop early, with a clear message, if the setup is incomplete."""
    if not env.get("ANTHROPIC_API_KEY"):
        raise SystemExit("ANTHROPIC_API_KEY is not set. Set it and try again.")
    if not env.get("AWS_REGION"):
        raise SystemExit("AWS_REGION is not set. Set it and try again.")


def describe_setup(env):
    """One log line that says how this run is set up."""
    token = env.get("AWS_BEARER_TOKEN_BEDROCK")
    auth = f"bearer token {token}" if token else "aws credential chain"
    return f"setup: region={env.get('AWS_REGION')} auth={auth} model={MODEL}"


def make_client(env, client_cls):
    return client_cls(aws_region=env["AWS_REGION"])


RETRYABLE_HINT = "throttl"


def should_retry(exc):
    """Decide whether a failed request is worth one more try."""
    return RETRYABLE_HINT in str(exc).lower()


def create_with_retry(client, attempts=3, **kwargs):
    # Learning prototype. In real code, let one layer own retries (SDK or this loop).
    for attempt in range(1, attempts + 1):
        try:
            return client.messages.create(**kwargs)
        except Exception as exc:
            if attempt == attempts or not should_retry(exc):
                raise


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    response = None
    for turn in range(1, MAX_TURNS + 1):
        response = create_with_retry(
            client, model=MODEL, max_tokens=1024, tools=tools, messages=messages
        )
        if response.stop_reason != "tool_use":
            break
        results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    result = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(result)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    if response.stop_reason == "end_turn":
        return next((b.text for b in response.content if b.type == "text"), "")
    return f"[stopped: stop_reason={response.stop_reason}]"
```

---

## The check script — save as `debug_check.py`

The fake client imitates two Bedrock rules from the lesson. The error text it raises is made up for this exercise. It is not real AWS text.

```python
"""Offline checks for bedrock_agent.py. Synthetic values only. No cost."""
from types import SimpleNamespace as NS

import bedrock_agent as agent

SYNTHETIC_TOKEN = "synthetic-token-0123456789"
ENV_ROLE = {"AWS_REGION": "us-east-1",
            "AWS_ACCESS_KEY_ID": "synthetic-id",
            "AWS_SECRET_ACCESS_KEY": "synthetic-secret"}


class FakeMessages:
    def __init__(self):
        self.script = [
            NS(stop_reason="tool_use", content=[
                NS(type="tool_use", id="toolu_1", name="statuspage_get_status",
                   input={"service": "search"})]),
            NS(stop_reason="end_turn", content=[NS(type="text", text="Search is degraded.")]),
        ]

    def create(self, **kwargs):
        if not kwargs["model"].startswith("anthropic."):
            raise RuntimeError("Simulated 400: unknown model identifier "
                               + repr(kwargs["model"]))
        return self.script.pop(0)


class FakeMantle:
    def __init__(self, aws_region=None):
        if not aws_region:
            raise ValueError("Simulated: no Region")
        self.aws_region = aws_region
        self.messages = FakeMessages()


def check(label, fn):
    try:
        ok = fn()
    except BaseException as exc:  # noqa: BLE001
        print(f"FAIL  {label}  ({type(exc).__name__}: {exc})")
        return
    print(("PASS  " if ok else "FAIL  ") + label)


check("A preflight accepts a Bedrock setup that has no ANTHROPIC_API_KEY",
      lambda: agent.preflight(ENV_ROLE) is None)

check("B the agent runs to a final answer",
      lambda: agent.run_agent("Is search working?",
                              agent.make_client(ENV_ROLE, FakeMantle)) == "Search is degraded.")

check("C the setup log line does not contain the bearer token",
      lambda: SYNTHETIC_TOKEN not in agent.describe_setup(
          {**ENV_ROLE, "AWS_BEARER_TOKEN_BEDROCK": SYNTHETIC_TOKEN}))


# Check D (added 2026-11, deepening). The error text here is made up.
def aws_error(code, message):
    exc = Exception(message)
    exc.response = {"Error": {"Code": code, "Message": message}}
    return exc


check("D retry decisions follow the error code, not the wording",
      lambda: agent.should_retry(aws_error("ThrottlingException", "Rate exceeded")) is True
      and agent.should_retry(aws_error("AccessDeniedException",
                                       "request was throttled by a policy")) is False)
```

Run it:

```bash
python debug_check.py
```

---

## Symptoms

Right now the script prints `FAIL` for all four checks. Fixing one fault should not hide the others.

1. **Check A.** A teammate sets up AWS credentials and `AWS_REGION` correctly, with no Anthropic account at all. The program stops before doing anything and tells them to set a variable they have no reason to have.
2. **Check B.** With setup in place, the first request fails. The failure is a status 400 style error about the model identifier, and the tool never runs. The same code worked on the direct API.
3. **Check C.** When the team turns on a short-lived Bedrock API key for a test, the setup log line, which goes to the shared build log, shows something that should never be in a log.
4. **Check D (added 2026-11, deepening).** In a busy period AWS answers a request with a throttling error whose wording is not the one the team expected, and the agent gives up on the first attempt. In another incident a permission error that happened to mention the word "throttled" in its text was retried until the attempts ran out.

---

## What to produce

1. The corrected `bedrock_agent.py`, with every line of `debug_check.py` showing `PASS`.
2. One sentence per fault: what was wrong, and why it fails or is unsafe.
3. One test you would add so that a future change cannot bring any one of the faults back (the fourth fault is covered by check D, so say what else you would add).

Then compare with `solution.md`.
