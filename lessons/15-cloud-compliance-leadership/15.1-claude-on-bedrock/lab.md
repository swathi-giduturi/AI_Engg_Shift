Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.1 Guided lab — move your 2.2 agent to Amazon Bedrock and write down what changed

**What you build:** your 2.2 agent, running through the `bedrock-mantle` endpoint. Along the way you break access on purpose, so you meet each failure here and not in a live project. You finish with a written list of what had to change. That list is the outcome of this topic.

**Time:** about 60 to 90 minutes, plus the time to get Bedrock model access if you do not have it.

**Code quality:** learning prototype, not production.

**Account and cost — read this first.**

- Steps 1 to 9 need an AWS account with Amazon Bedrock model access. The docs name no route without an account. If you have no account, do only Step 0 (partly), Step 8 (the offline check), Steps 12 to 16 (offline, added 2026-11, deepening) and the exercise. The offline check proves your loop still runs after the client is swapped. It cannot prove that Bedrock access works.
- Calls are billed by AWS per token. The content team did not verify any price. This lab makes roughly a dozen short requests (our estimate, not a sourced figure; each at most 1024 output tokens), so expect a very small total. Check the AWS pricing page (https://aws.amazon.com/bedrock/pricing/) before you start.
- Set the spending alert from topic 13.6 before you make any call. An alert is a warning, not a cap. Your loop's turn limit is what stops a runaway run.
- Never put a token or key in a file. Use environment variables only.

---

## Step 0 — Setup

**Do this**

1. Check Python. The SDK needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK with the Bedrock extra. The `[bedrock]` part is an optional set of dependencies.

   ```bash
   pip install -U "anthropic[bedrock]"
   ```

4. Pick how you will prove identity. Use the first option you have.

   - An IAM role or SSO login that gives temporary credentials (best, topic 13.6). Set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_SESSION_TOKEN` in your shell, the way your 13.6 notes say.
   - A short-term Bedrock API key (a bearer token), set as `AWS_BEARER_TOKEN_BEDROCK`. It lasts up to 12 hours and works only in the Region where you generated it.

   Do not write any of these values into a file or paste them into code.

5. Set the Region.

   ```bash
   export AWS_REGION=us-east-1
   ```

   Use a Region where you have model access. `us-east-1` is one of the 27 Regions the docs list for the mantle endpoint.

6. Check what Python can see, without printing any secret.

   ```bash
   python -c "import os; print('region:', os.environ.get('AWS_REGION')); print('bearer token set' if os.environ.get('AWS_BEARER_TOKEN_BEDROCK') else 'no bearer token'); print('aws keys set' if os.environ.get('AWS_ACCESS_KEY_ID') and os.environ.get('AWS_SECRET_ACCESS_KEY') else 'no aws keys')"
   ```

7. **Your agent file.** Copy your 2.2 script (the calendar agent from the lab, or your `triage_agent.py`) into this folder as `agent_bedrock.py`. Keep the original untouched, because you will compare against it.

   **Fallback if your 2.2 file is missing or broken.** Create `agent_bedrock.py` with this. It is the 2.2 calendar agent, already moved to Bedrock, with the client built inside a function so you can test it offline.

   ```python
   import json
   import os
   import sys

   from anthropic import AnthropicBedrockMantle

   REGION = os.environ.get("AWS_REGION", "us-east-1")
   MODEL = "anthropic.claude-sonnet-5"
   MAX_TURNS = 10

   tools = [
       {
           "name": "create_calendar_event",
           "description": (
               "Create one new event on the user's calendar and return its event ID. "
               "Use this only after you have checked for clashes with list_calendar_events. "
               "Do not use it to change or delete an existing event. "
               "title is the event name. start and end are date-times such as "
               "2026-11-26T09:00:00, and end must be later than start."
           ),
           "input_schema": {
               "type": "object",
               "properties": {
                   "title": {"type": "string"},
                   "start": {"type": "string", "format": "date-time"},
                   "end": {"type": "string", "format": "date-time"},
               },
               "required": ["title", "start", "end"],
           },
       },
       {
           "name": "list_calendar_events",
           "description": (
               "List the events already on the user's calendar. "
               "Use this before creating an event, to check for clashes. "
               "Do not use it to create events. "
               "Caveat: times come back as 14:00 with no date."
           ),
           "input_schema": {"type": "object", "properties": {}},
       },
   ]


   def run_tool(name, tool_input):
       if name == "create_calendar_event":
           return {"event_id": "evt_123", "status": "created", "title": tool_input["title"]}
       if name == "list_calendar_events":
           return {"events": [{"title": "Existing meeting", "start": "14:00", "end": "15:00"}]}
       raise ValueError(f"Unknown tool: {name}")


   def make_client():
       return AnthropicBedrockMantle(aws_region=REGION)


   def run_agent(task, client, model=MODEL):
       messages = [{"role": "user", "content": task}]
       response = None
       for turn in range(1, MAX_TURNS + 1):
           response = client.messages.create(
               model=model, max_tokens=1024, tools=tools, messages=messages
           )
           print(f"turn {turn}: stop_reason={response.stop_reason} "
                 f"usage={getattr(response, 'usage', None)}")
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


   if __name__ == "__main__":
       task = sys.argv[1] if len(sys.argv) > 1 else (
           "Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow "
           "unless I have a clash.")
       print(run_agent(task, make_client()))
   ```

**You should see:** Python 3.10 or higher, an install with no errors, your Region, and one line that says which credential type is set.

**Why:** the Bedrock clients read AWS credentials or `AWS_BEARER_TOKEN_BEDROCK`, and a Region. They do not read `ANTHROPIC_API_KEY`. Step 6 shows what happens when two credential types are present.

**Start your change list now.** Open a notes file named `what-changed.md`. Under the headings "Code", "Environment", "Console and IAM" and "Did not change", you will add one line per finding. Add the first lines now: "install: `anthropic[bedrock]`" and "env: `AWS_REGION` plus AWS credentials or a bearer token".

---

## Step 1 — Prove who you are, before any model call

**Do this.** If you use role or key credentials, run:

```bash
aws sts get-caller-identity
```

(This needs the AWS CLI. The docs say version 2.13.23 or newer. If you only use a bearer token, skip this step.)

**You should see:** a JSON block with an account ID and the ARN of your identity. If you see an error about credentials, fix that before going on. Nothing in this lab works without a valid identity.

**Why:** this separates "I cannot prove who I am" from "I am allowed in as myself but not allowed to call the model". Those are different gates (lesson section 3.3). The command works with no Bedrock access at all.

---

## Step 2 — Check model access in the console

**Do this.** Open https://console.aws.amazon.com/bedrock/home#/modelaccess in the same Region as your `AWS_REGION`. Find the Claude models. Write down which model IDs your account can use.

The lesson's table says `anthropic.claude-sonnet-5` and `anthropic.claude-haiku-4-5` are "Open" to all Bedrock customers. `anthropic.claude-sonnet-5-5` is "See Access". Trust your console over the table.

**Warning about Fable models.** Claude Fable 5, 5.1 and 5.2 are "Open" for access, but they also need the account or project data retention mode set to `aws_review` (or ZDR approval), as in lesson section 3.12. Otherwise they show as unavailable on `bedrock-mantle` and return `ValidationException` on runtime. If you pick a Fable model and the call fails, check this before anything else. The simplest choice for this lab is a non-Fable model such as `anthropic.claude-sonnet-5`.

**You should see:** a list of models with their access status. Choose one that shows as available. This lab calls it `YOUR_MODEL` below. The examples use `anthropic.claude-sonnet-5`.

**Why:** this is gate 1, and it is new compared with the direct API. A valid identity is not enough if the account has no access to that model. Add to your list: "console: model access for the model I use".

---

## Step 3 — First request, with nothing else around it

**Do this.** Create `first_call.py`:

```python
from anthropic import AnthropicBedrockMantle

client = AnthropicBedrockMantle(aws_region="us-east-1")  # use your Region

message = client.messages.create(
    model="anthropic.claude-sonnet-5",  # use YOUR_MODEL from step 2
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(next(block.text for block in message.content if block.type == "text"))
print("stop_reason:", message.stop_reason)
```

Run `python first_call.py`.

**You should see:** a greeting, then `stop_reason: end_turn`.

**Why:** no key is passed, so the client finds credentials itself. Order: values passed in code, then `AWS_BEARER_TOKEN_BEDROCK`, then the AWS credential chain. It signs the request (SigV4) or sends the token, and posts it to `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages`. The `message` object has the same fields you used in 2.1, such as `content` and `stop_reason`.

**If it fails**, do not touch your agent yet. Copy the exact error text into `what-changed.md` under a heading "Real error messages". The lesson did not verify any error text, so your notes are the first record. Likely causes, in order: no model access (step 2), a different Region than the one where you have access, a missing IAM permission (`bedrock-mantle:CreateInference`), expired credentials.

---

## Step 4 — Break it: a direct-API model ID

**Do this.** In `first_call.py`, change the model to the ID you used in 2.2, with no prefix:

```python
    model="claude-sonnet-5-5",
```

Run it.

**You should see:** an error from the SDK. Read the status code and the message. Paste the exact text into your "Real error messages" notes, and note whether the message points at the model ID.

**Why:** on the mantle endpoint, model IDs carry the `anthropic.` provider prefix. The direct API ID has none. This is the most likely mistake when you move an agent. The lesson did not verify the error wording, so record what you see.

**Then restore** the prefixed ID. Add to your list: "code: model ID gains `anthropic.` prefix".

---

## Step 5 — Break it: no Region

**Do this.** Change the client line to `client = AnthropicBedrockMantle()` and clear the variable for this one command:

```bash
env -u AWS_REGION -u AWS_DEFAULT_REGION python first_call.py
```

**You should see:** a failure, either when the client is built or when the request is sent. The docs only say what the runtime client does: `AnthropicBedrock` raises a `ValueError` when no Region can be resolved. They do not say what the mantle client does. Write down what you see and where it happened.

**Why:** on the direct API you never chose a Region. On Bedrock you always do. The client looks at `aws_region`, then `AWS_REGION`, then `AWS_DEFAULT_REGION`.

**Then restore** `aws_region=...` in the client line. Add to your list: "code or env: Region is required".

---

## Step 6 — Break it: a bearer token overrides your role

Do this step only if you use role or key credentials (not a bearer token).

**Do this.** Set a deliberately fake token. It is not a real secret:

```bash
export AWS_BEARER_TOKEN_BEDROCK="not-a-real-token"
python first_call.py
```

**You should see:** a failure, probably an authentication or permission error, even though your role credentials are still set and valid. The docs give only the priority order, not the failure type, and the text is not verified, so paste it into your notes.

**Why:** the docs say `AWS_BEARER_TOKEN_BEDROCK` takes priority over the AWS credential chain. A leftover token in your shell can hide a correct role. In a real incident this looks like "my role is right and calls still fail".

**Then clean up:**

```bash
unset AWS_BEARER_TOKEN_BEDROCK
python first_call.py
```

The call should work again.

---

## Step 7 — Move your 2.2 agent

**Do this.** If you used the fallback file in step 0, it is already moved. Run it and go to the "You should see" part below.

If you copied your own 2.2 file, edit only the top of `agent_bedrock.py`, as in the lesson:

```python
from anthropic import AnthropicBedrockMantle     # was: import anthropic

# was: client = anthropic.Anthropic()
client = AnthropicBedrockMantle(aws_region="us-east-1")   # your Region

# was: MODEL = "claude-sonnet-5-5"
MODEL = "anthropic.claude-sonnet-5"                        # YOUR_MODEL
```

If your 2.2 code builds the client at the top of the file, move that line into the `if __name__ == "__main__":` block, or pass the client into `run_agent(task, client)`. You need this for step 8.

**If your 2.2 code is a top-level loop with no `run_agent` function** (as in the 2.2 lab script), wrap the loop like this. Indent your existing loop under the `def` and replace the globals:

```python
def run_agent(task, client, model=MODEL):
    messages = [{"role": "user", "content": task}]   # was a top-level list
    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(model=model, max_tokens=1024,
                                          tools=tools, messages=messages)
        ...  # your existing loop body, unchanged
    return response   # or the final text, as your script printed it
```

Step 8 assumes a function with this signature. If you would rather not wrap your loop, use the fallback file from step 0 for steps 7 and 8. Do not change the `tools` list, `run_tool` or the loop. Run it:

```bash
python agent_bedrock.py
```

(Use the task text from your own 2.2 exercise if you copied that one.)

**You should see:** the same pattern as 2.2: `stop_reason=tool_use` for one or more turns, then `stop_reason=end_turn` and a final answer. Token counts are printed if your code prints `usage`.

**Why:** the docs say the request body has the same shape as the Claude API and that client-side tool use is supported. This is a claim to test, and you just tested it. If the loop needed any change beyond the client and the model ID, write it down exactly. That is a real finding, since the lesson did not test it.

Add to your list, under "Did not change": the `tools` list, `run_tool`, the loop, `stop_reason` handling (only if true for you).

---

## Step 8 — Prove the loop is independent of the route, without paying

This step needs no account. It also works if step 7 failed.

**Do this.** Create `offline_check.py`:

```python
from types import SimpleNamespace as NS

import agent_bedrock as agent


class FakeMessages:
    def __init__(self):
        self.models_seen = []
        self.script = [
            NS(stop_reason="tool_use", content=[
                NS(type="tool_use", id="toolu_1", name="list_calendar_events", input={})]),
            NS(stop_reason="tool_use", content=[
                NS(type="tool_use", id="toolu_2", name="create_calendar_event",
                   input={"title": "Standup", "start": "2026-11-26T09:00:00",
                          "end": "2026-11-26T09:15:00"})]),
            NS(stop_reason="end_turn", content=[NS(type="text", text="Done.")]),
        ]

    def create(self, **kwargs):
        self.models_seen.append(kwargs["model"])
        return self.script.pop(0)


class FakeClient:
    def __init__(self):
        self.messages = FakeMessages()


fake = FakeClient()
answer = agent.run_agent("scripted task", fake)
print("answer:", answer)
print("models used:", set(fake.messages.models_seen))
```

Run `python offline_check.py`. This works with the fallback file as written, and with your own file once it has the `run_agent(task, client)` function from step 7 (the wrapper shown there is enough). If your function returns something other than text, change what `print("answer:", answer)` shows, but keep the call `agent.run_agent("scripted task", fake)`. If you cannot wrap your loop, run this step against the fallback file.

**You should see:** three `turn` lines (if your loop prints them) and `answer: Done.` The models used are `{'anthropic.claude-sonnet-5'}` (or your `YOUR_MODEL`).

**Why:** the loop only talks to `client.messages.create(...)`. Anything with that method works, so the route is a one-line choice at construction. This proves your loop did not depend on the direct API. It does not prove that Bedrock access works. Only a real call, as in steps 3 and 7, proves that.

---

## Step 9 — Compare the two routes (optional, small cost, needs a direct-API key)

**Do this.** If you still have an Anthropic API key from 2.2, run the original 2.2 script and `agent_bedrock.py` on the same task. For each run, write down: the stop reasons per turn, the number of turns, the `input_tokens` and `output_tokens` per turn, and the final answer.

If you have no direct-API key, skip this step.

**You should see:** the same kind of stop reasons and about the same number of turns. Wording will differ from run to run. Token counts may differ because you changed the model ID as well as the route.

**Why:** if you changed both the route and the model, a difference could come from either. Note which you changed. Cost reporting also differs: AWS bills the Bedrock calls, and the Anthropic Usage and Cost endpoints are not available there. The token counts you record are your own cost data.

---

## Step 10 (optional, needs IAM admin rights) — Least privilege

**Do this.** Ask for, or create, an IAM role whose permissions policy allows `bedrock-mantle:CreateInference` only for one model. Run `first_call.py` as that role with the allowed model, then with a second model you have model access to.

The content team did not verify a complete policy document or the model ARN format for the mantle route. Take both from the AWS documentation and write the policy with an administrator. Do not copy a policy from memory.

**You should see:** the allowed model works and the second model is refused. Paste the refusal text into your notes.

**Why:** a call is allowed only if the identity is permitted (gate 2). Everything is denied unless allowed (13.6). Proving the second call is refused shows the limit is real.

---

## Step 11 — Write the list, then check it

**Do this.** Finish `what-changed.md`. Under each heading write what changed for you:

- **Code:** the import and client class, the client construction, the Region, the model ID.
- **Environment:** the `[bedrock]` install; `AWS_REGION`; AWS credentials or `AWS_BEARER_TOKEN_BEDROCK`; `ANTHROPIC_API_KEY` no longer used.
- **Console and IAM:** model access enabled for the model in that Region; permission for `bedrock-mantle:CreateInference` (and `bedrock-mantle:CallWithBearerToken` for a token).
- **Did not change:** whatever stayed the same for you, with proof.
- **Real error messages:** the texts you pasted.

**Self-check — a complete list contains at least these:**

- [ ] Client class changed, no key passed.
- [ ] Credentials come from AWS credentials or a Bedrock bearer token, not `ANTHROPIC_API_KEY`.
- [ ] A Region is needed.
- [ ] The model ID has the `anthropic.` prefix, and your account must have access to that model.
- [ ] Two gates: model access in the console, and IAM permission.
- [ ] The tools, `tool_use` and `tool_result` handling and stop reasons stayed the same (or you wrote down exactly what did not).
- [ ] Features the direct API has and Bedrock lacks, with the ones your agent uses named (your 2.2 agent uses client tools only).
- [ ] Billing, quotas and support are AWS's.

**Why:** this list is the topic outcome. An interviewer will ask for it.

---

## Steps 12 to 16 — Production behaviour, offline (added 2026-11, deepening)

These steps cover lesson sections 3.11 (logging), 3.13 (quotas and retries), 3.14 (IAM JSON) and 3.18 (errors). They need **no AWS account, no key, no network and cost nothing**. Each script uses stand-ins and synthetic data. They model what the lesson says. They are not AWS, and they do not prove how your account behaves. Use only the standard library. Put each script in your work folder, with the virtual environment active or not.

### Step 12 — Quota arithmetic on the runtime route (added 2026-11, deepening)

**Do this.** Create `quota_math.py`:

```python
def initial_deduction(input_tokens, cache_write_tokens, max_tokens):
    # Taken from AWS's worked example: cache reads are not part of this number.
    return input_tokens + cache_write_tokens + max_tokens


def final_charge(input_tokens, cache_write_tokens, output_tokens, burndown):
    return input_tokens + cache_write_tokens + output_tokens * burndown


QUOTA = 360000  # a synthetic per-minute quota, not a real one

for max_tokens in (32000, 1250):
    start = initial_deduction(3000, 1000, max_tokens)
    end = final_charge(3000, 1000, 1000, 5)
    print(f"max_tokens={max_tokens}: start={start} final={end} "
          f"requests that fit at start={QUOTA // start}")

print("same request at 10x burndown: final =", final_charge(3000, 1000, 1000, 10))
print("stacked retries: 3 x 3 =", 3 * 3, "attempts")
```

Run `python quota_math.py`.

**You should see:**

```text
max_tokens=32000: start=36000 final=9000 requests that fit at start=10
max_tokens=1250: start=5250 final=9000 requests that fit at start=68
same request at 10x burndown: final = 14000
stacked retries: 3 x 3 = 9 attempts
```

**Why:** the numbers 36,000, 5,250 and 9,000 are AWS's own worked example (input 3,000, cache read 4,000, cache write 1,000, output 1,000, 5x burndown). The lesson says the start deduction is "total input tokens plus `max_tokens`". The example only adds up if cache reads are left out of that start figure, so the function leaves them out. That reading comes from the example, not from a sentence on the page, so check it against the AWS token burndown page. You are billed the same 9,000-token charge in both runs. An oversized `max_tokens` only reduces how many requests the quota lets you run at once (mistake 16). The last line shows why you give retries to one layer (mistake 17): three attempts inside three attempts is nine. The 10x line shows that the burndown rate is a property of the model. Look it up on the AWS page each time.

Add to `what-changed.md`, under "Environment": "runtime route: set `max_tokens` near the real answer size".

### Step 13 — Which log sees which route (added 2026-11, deepening)

**Do this.** Create `trail_check.py`. The events are made-up stand-ins with only the fields the lesson names:

```python
EVENTS = [
    {"eventSource": "bedrock.amazonaws.com", "eventName": "InvokeModelWithResponseStream",
     "eventType": "AwsApiCall", "requestID": "r1"},
    {"eventSource": "bedrock.amazonaws.com", "eventName": "InvokeModelWithResponseStream",
     "eventType": "AwsServiceEvent", "requestID": "r1b"},
    {"eventSource": "bedrock.amazonaws.com", "eventName": "Converse",
     "eventType": "AwsApiCall", "requestID": "r2"},
    {"eventSource": "bedrock-mantle.amazonaws.com", "eventName": "CreateInference",
     "eventType": "AwsApiCall", "eventCategory": "Data", "requestID": "r3"},
    {"eventSource": "bedrock-mantle.amazonaws.com", "eventName": "CreateInference",
     "eventType": "AwsApiCall", "eventCategory": "Data", "requestID": "r4"},
]


def count_calls(events, source):
    return sum(1 for e in events
               if e["eventSource"] == source and e["eventType"] == "AwsApiCall")


def captured(route, logging_on, mantle_selector_on):
    if route == "bedrock-runtime":
        return {"invocation_log": logging_on, "cloudtrail": True}
    return {"invocation_log": False, "cloudtrail": mantle_selector_on}


naive = sum(1 for e in EVENTS if e["eventSource"] == "bedrock.amazonaws.com")
runtime = count_calls(EVENTS, "bedrock.amazonaws.com")
mantle = count_calls(EVENTS, "bedrock-mantle.amazonaws.com")
print("naive count of bedrock.amazonaws.com events:", naive)
print("runtime invocations (AwsApiCall only):", runtime)
print("mantle invocations (AwsApiCall only):", mantle)
print("real invocations in total:", runtime + mantle,
      "| a filter on bedrock.amazonaws.com alone reports", naive)

for case in [("bedrock-runtime", True, False),
             ("bedrock-mantle", True, False),
             ("bedrock-mantle", True, True)]:
    print(case, "->", captured(*case))
```

Run `python trail_check.py`.

**You should see:**

```text
naive count of bedrock.amazonaws.com events: 3
runtime invocations (AwsApiCall only): 2
mantle invocations (AwsApiCall only): 2
real invocations in total: 4 | a filter on bedrock.amazonaws.com alone reports 3
('bedrock-runtime', True, False) -> {'invocation_log': True, 'cloudtrail': True}
('bedrock-mantle', True, False) -> {'invocation_log': False, 'cloudtrail': False}
('bedrock-mantle', True, True) -> {'invocation_log': False, 'cloudtrail': True}
```

**Why:** three lesson facts show up. A streaming call makes a second event of type `AwsServiceEvent`, so you count only `AwsApiCall`. Mantle events have a different `eventSource`, so a detective control on `bedrock.amazonaws.com` is blind to them. And on mantle, invocation logging captures nothing, while CloudTrail inference events exist only if you added the data-event selector with resource type `AWS::BedrockMantle::Project`. The middle case is the silent empty log from mistake 14. These stand-in events are not copied from real CloudTrail. The AWS mantle CloudTrail page (`logging-cloudtrail-mantle.html`) shows an example `CreateInference` event with `"eventType": "AwsApiCall"`, `"eventCategory": "Data"` and `"managementEvent": false`, so counting `AwsApiCall` works for mantle too. The page also explains that `AwsApiCall` does not mark an event as a management event: use `eventCategory` and `managementEvent` to tell data events from management events. The two mantle stand-in events above carry `"eventCategory": "Data"` for that reason. (Added after review.)

**Optional, needs an account.** After one real call in step 3 or 7, look for it in CloudTrail by `eventSource`. If you find nothing on mantle, that is the finding. Write down what you did to turn the selector on.

### Step 14 — Branch on the error code, never on the text (added 2026-11, deepening)

**Do this.** Create `error_triage.py`. The error class is a stand-in that has the same `response` shape as a boto3 `ClientError`:

```python
RETRY = {"ThrottlingException", "ServiceUnavailable", "overloaded_error"}
WAIT = {"MPAgreementBeingCreated"}
FIX = {"AccessDeniedException", "FTUFormNotFilled", "ValidationError",
       "ValidationException", "ResourceNotFound", "RequestExpired",
       "IncompleteSignature", "InvalidClientTokenId"}


def make_error(code, status, request_id, message):
    exc = Exception(message)
    exc.response = {
        "Error": {"Code": code, "Message": message},
        "ResponseMetadata": {"HTTPStatusCode": status, "RequestId": request_id},
    }
    return exc


def triage(err):
    response = getattr(err, "response", None)
    if not isinstance(response, dict):
        return "report"
    code = response.get("Error", {}).get("Code")
    if code in RETRY:
        return "retry"
    if code in WAIT:
        return "wait"
    if code in FIX:
        return "fix"
    return "report"


CASES = [
    ("ThrottlingException", 429, "req-1", "Rate exceeded"),
    ("AccessDeniedException", 403, "req-2", "request was throttled by a policy"),
    ("ValidationException", 400, "req-3", "bad input"),
    ("MPAgreementBeingCreated", 403, "req-4", "still processing"),
    ("BrandNewCode", 500, "req-5", "?"),
]
for code, status, request_id, message in CASES:
    err = make_error(code, status, request_id, message)
    meta = err.response["ResponseMetadata"]
    print(code, meta["HTTPStatusCode"], meta["RequestId"], "->", triage(err))

print("plain RuntimeError ->", triage(RuntimeError("boom")))
```

Run `python error_triage.py`.

**You should see:**

```text
ThrottlingException 429 req-1 -> retry
AccessDeniedException 403 req-2 -> fix
ValidationException 400 req-3 -> fix
MPAgreementBeingCreated 403 req-4 -> wait
BrandNewCode 500 req-5 -> report
plain RuntimeError -> report
```

**Why:** case 2 has a message that contains the word "throttled", and it is still a permission problem. A check on the message text would retry it. AWS says the `Message` text can change, so you branch on `Error.Code`, and log `RequestId` for support. Only the three capacity and throttling names are retried (lesson 3.18). An unknown code goes to "report": do not guess. `MPAgreementBeingCreated` is "wait" because the page says to retry after 15 minutes. This table is the lesson's mapping, not a complete list of AWS errors.

### Step 15 — Check a cross-Region policy for gaps (added 2026-11, deepening)

**Do this.** Create `policy_check.py`. It holds the lesson's Sample 4 shape as a Python dictionary, with a placeholder account number, and checks that nothing is missing:

```python
import copy

ACCOUNT = "111122223333"  # a placeholder, not a real account
MODEL = "anthropic.claude-sonnet-4-5-20250929-v1:0"
PROFILE = "us." + MODEL
REGIONS = ["us-east-1", "us-east-2", "us-west-2"]  # the first is the source Region
PROFILE_ARN = f"arn:aws:bedrock:{REGIONS[0]}:{ACCOUNT}:inference-profile/{PROFILE}"

POLICY = {
    "Version": "2012-10-17",
    "Statement": [
        {"Sid": "Profile", "Effect": "Allow", "Action": "bedrock:InvokeModel",
         "Resource": [PROFILE_ARN]},
        {"Sid": "Models", "Effect": "Allow", "Action": "bedrock:InvokeModel",
         "Resource": [f"arn:aws:bedrock:{r}::foundation-model/{MODEL}" for r in REGIONS],
         "Condition": {"StringEquals": {"bedrock:InferenceProfileArn": PROFILE_ARN}}},
    ],
}


def allowed_resources(policy):
    found = set()
    for st in policy["Statement"]:
        if st["Effect"] == "Allow" and st["Action"] == "bedrock:InvokeModel":
            res = st["Resource"]
            found.update([res] if isinstance(res, str) else res)
    return found


def gaps(policy):
    have = allowed_resources(policy)
    needed = [PROFILE_ARN] + [f"arn:aws:bedrock:{r}::foundation-model/{MODEL}" for r in REGIONS]
    return [arn for arn in needed if arn not in have]


def show(label, policy):
    missing = gaps(policy)
    print(f"{label}: {len(missing)} missing")
    for arn in missing:
        print("  -", arn)


show("full policy", POLICY)

one_gone = copy.deepcopy(POLICY)
one_gone["Statement"][1]["Resource"].pop()  # drops us-west-2
show("one destination Region removed", one_gone)

profile_only = copy.deepcopy(POLICY)
profile_only["Statement"].pop(1)
show("profile ARN only", profile_only)
```

Run `python policy_check.py`.

**You should see:**

```text
full policy: 0 missing
one destination Region removed: 1 missing
  - arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0
profile ARN only: 3 missing
  - arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0
  - arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0
  - arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0
```

**Why:** geographic cross-Region inference needs the profile, the foundation model in the source Region, and the foundation model in every destination Region. A policy with only the profile ARN is mistake 18, and the real symptom is `AccessDeniedException` (403). This script reads resource lists only. It does not check the `Condition`, the Region list in a real profile, or the `bedrock:GetInferenceProfile` action. It is not IAM. If you have an account, make the real test from the lesson (Sample 4): remove one destination Region from a real policy, call, and paste the real error text into your notes. The mantle `Resource` format was not found in any page used for this lesson, so there is no mantle version of this check.

### Step 16 — Extend your change list (added 2026-11, deepening)

**Do this.** Add a heading "Beyond the first call" to `what-changed.md`. Write one line for each:

- **Endpoint choice:** mantle or runtime, and why. Which logs and which Guardrails support follow from it.
- **Logging:** what you turned on, and where you would look for a call. Where full prompts would be stored, and who can read that place.
- **Quota:** which pool applies (runtime tokens with burndown, or mantle input and output per minute), and who raises it.
- **Retries:** the one layer that owns them.
- **Errors:** the codes you retry, and the field you log for support.
- **Unverified:** each item in the lesson's "Not verified" list that matters to you (for example the mantle model-ARN format, cross-account access, automatic caching).

**You should see:** a list with an honest "unverified" line for anything you could not test.

**Why:** a senior answer names what is known, what is assumed and what the sources do not say. Steps 12 to 15 were models, so say so.

---

## Finish

1. Keep `agent_bedrock.py` and `what-changed.md`. Topic 15.2 and the Lab 15 module lab reuse them.
2. Unset any token you exported: `unset AWS_BEARER_TOKEN_BEDROCK`. Close the shell where you exported credentials. Do not leave a long-lived token anywhere.
3. Answer the six "Explain it back" questions in `lesson.md` section 9 (questions 4 to 6 after Steps 12 to 16), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A first call that works on the mantle endpoint (or a recorded error and a fix).
- [ ] The failure from a direct-API model ID, with its real error text.
- [ ] What happens with no Region.
- [ ] A fake bearer token beating valid role credentials (if you used role credentials).
- [ ] Your 2.2 loop running on Bedrock with no change to the tools or loop (or the exact change you needed).
- [ ] The loop running against a fake client, offline.
- [ ] A finished `what-changed.md`.
- [ ] (added 2026-11, deepening) The quota arithmetic from step 12, the log-coverage table from step 13, the error triage from step 14 and the policy-gap check from step 15, each with the output shown above.
- [ ] (added 2026-11, deepening) A "Beyond the first call" section in `what-changed.md`, with the unverified items listed.
