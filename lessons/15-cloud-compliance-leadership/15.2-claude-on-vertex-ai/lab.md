Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.2 Guided lab — your 2.2 agent through Vertex AI

**What you do:** run the raw request that the SDK hides, run one SDK call, move your 2.2 calendar agent onto the Vertex route by changing only the client and the model string, then break it on purpose three ways so you know each failure when you meet it. At the end you fill in a "what changed" table for the three routes.

**Time:** about 90 minutes, plus Google Cloud setup (allow extra time the first time). Steps 12 to 18 (added 2026-11, deepening) add about 60 minutes; steps 12 to 17 are offline. Step 19 (optional, paid, added 2026-12) adds about 30 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 2 to 9 call Claude on Google Cloud, and every call is billed on your Google Cloud invoice as Agent Platform usage. Each call here is small (a short prompt, at most 1024 output tokens, and the full loop is 2 to 4 calls). Counting the steps, the whole lab is about 15 to 20 small calls, so expect a very small total. The content team tried to open Google's pricing page (https://cloud.google.com/vertex-ai/generative-ai/pricing, section "Claude models") on 2026-11-27, but the fetch returned only the page title, so no per-token price for Sonnet 5.5 is verified and we cannot give a figure. The only price facts in resources.md are relative ones: regional and multi-region calls cost 10 percent more than global on Claude 4.5 and later, and cache writes cost 25 percent (5 minutes) or 100 percent (1 hour) more than base input while cache reads cost 90 percent less. Read the live pricing page yourself and set a budget alert before you start. There is no local or mock route for this lab (resources.md lists none).

**No Google Cloud account?** Read step 0 and do step 10 from the docs only (mark every cell "from docs, not run"). Skip steps 1 to 9 and 11, do steps 12 to 17 (added 2026-11, they run fully offline with the standard library only), then go to `exercise.md`, which also runs offline.

**You need first:** your working `calendar_agent.py` from 2.2 (the loop version with `MAX_TURNS`). If you did 15.1, your Bedrock notes are used in step 10.

---

## Step 0 — Setup

**Do this**

1. Python 3.10 or later, and a virtual environment (topic 1.1). Make a folder `work/` inside this topic folder and copy your `calendar_agent.py` from 2.2 into it (replace the path below with where your file really is).

   ```bash
   python3 --version
   mkdir work
   cp /path/to/your/calendar_agent.py work/
   cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. Install the SDK with the Vertex extra.

   ```bash
   pip install -U "anthropic[vertex]"
   ```

3. Google Cloud side. Use a throwaway project that you will delete in step 11. Use Google's [use partner models](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models) page (resources.md facts 29 and 30) and the partner-models/claude page (linked in resources.md) to get all of these true:
   - Billing is on, and you set a **budget alert** on the project (topic 13.6).
   - The Agent Platform API (`aiplatform.googleapis.com`) is enabled.
   - The API `cloudcommerceconsumerprocurement.googleapis.com` is allowed, and your user has `roles/consumerprocurement.entitlementManager` (lets you enable partner models) and `roles/aiplatform.user` (includes `aiplatform.endpoints.predict`). Grant each role with `gcloud projects add-iam-policy-binding PROJECT_ID --member=PRINCIPAL --role=ROLE`, once per role.
   - The Claude model `claude-sonnet-5-5` is enabled for the project in Model Garden. On the model card you should see "View code" or "Open notebook". If you see "Enable" or "Request access", the model is not enabled yet.
   - The `gcloud` CLI is installed.

   Note: the content team re-read the enablement section of the partner-models/claude page on 2026-11-27 (resources.md section 8). It gives no step-by-step instructions and says only that enablement is project-specific via Marketplace entitlements. The steps above come from the use-partner-models page. If the live pages differ from the list above, follow the pages.

4. Log in twice. The two logins are different (lesson 4, "One trap in step 5").

   ```bash
   gcloud auth login
   gcloud auth application-default login
   ```

   The first is used by the cURL in step 2. The second (Application Default Credentials) is what the SDK uses.

5. Set two environment variables in your shell. These names (`GCP_PROJECT_ID`, `GCP_REGION`) belong to our own code in this lab, and we pass the values in explicitly. The Vertex client itself reads different names, `CLOUD_ML_REGION` and `ANTHROPIC_VERTEX_PROJECT_ID` (resources.md fact 32, from the SDK source). Step 12 shows how they work.

   ```bash
   export GCP_PROJECT_ID="your-throwaway-project-id"
   export GCP_REGION="global"
   ```

   A project ID is not a secret, but keep it out of the code anyway. Never paste any password, token or key into a file in this folder.

6. Check they are visible, and that you are not relying on an Anthropic key.

   ```bash
   python -c "import os; print('project:', os.environ.get('GCP_PROJECT_ID') or 'MISSING'); print('region:', os.environ.get('GCP_REGION') or 'MISSING')"
   ```

**You should see:** Python 3.10+, an install with no errors, and your project ID and `global` printed.

**Why:** the overview page says there is no Anthropic organization on this route. That no Anthropic API key is needed is the team's inference: the google-managed setup asks only for Google Cloud credentials and an IAM role. Identity is your Google login plus an IAM role. If you already have `ANTHROPIC_API_KEY` set from 2.2, leave it alone: this route does not read it.

---

## Step 1 — Confirm the model is enabled (manual check)

**Do this.** Open Model Garden in the Google Cloud console, search "Claude", open the Sonnet 5.5 card, and read its button.

**You should see:** "View code" or "Open notebook".

**Why:** resources.md (fact 9) records no command or API that lists the models enabled for a project. `gcloud ai model-garden models list` shows only the public catalogue, and the Models API is on the unsupported list. The card is the only check. If it says "Enable" or "Request access", fix that now, or step 2 will fail for a reason that has nothing to do with your code.

---

## Step 2 — The raw request

**Do this.** Run this in your shell. It is the docs' cURL with the project from your environment and `claude-sonnet-5-5` in the URL.

```bash
curl "https://aiplatform.googleapis.com/v1/projects/$GCP_PROJECT_ID/locations/global/publishers/anthropic/models/claude-sonnet-5-5:rawPredict" \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d '{
    "anthropic_version": "2026-10-21",
    "messages": [{"role": "user", "content": "Hey Claude!"}],
    "max_tokens": 100
  }'
```

**You should see:** a JSON reply in the Messages API shape, with a `content` list holding a text block and a `stop_reason`. Exact fields can differ; resources.md has no sample reply. If you get an authorization error, you may have skipped `gcloud auth login` (the token command uses the gcloud login, not ADC). If you get a not-found or permission style error, recheck step 1 and your IAM role.

**Why:** look at the three differences from the Messages API you know. The model is in the URL and there is no `"model"` in the body. The URL ends in `:rawPredict` (streaming would use `:streamRawPredict`). The version is `anthropic_version` in the body, not an `anthropic-version` header. The SDK hides all three.

---

## Step 3 — The same request through the SDK

**Do this.** Create `vertex_hello.py`.

```python
import os
from anthropic import AnthropicVertex

client = AnthropicVertex(
    project_id=os.environ["GCP_PROJECT_ID"],
    region=os.environ.get("GCP_REGION", "global"),
)

message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=100,
    messages=[{"role": "user", "content": "Hey Claude!"}],
)
print(message.stop_reason)
print(next(b.text for b in message.content if b.type == "text"))
```

Run `python vertex_hello.py`.

**You should see:** `end_turn` and a short greeting. If the cURL worked and this fails (or the other way round), you hit the two-logins trap: re-run `gcloud auth application-default login`.

**Why:** the call is `client.messages.create(...)`, exactly as in 2.2. Only the client class and its two arguments are new. The SDK put the model in the URL and the version in the body for you. `os.environ["GCP_PROJECT_ID"]` fails with a `KeyError` if the variable is missing, which is the clear failure you want.

---

## Step 4 — One place that chooses the route

**Do this.** In `calendar_agent.py`, replace the two lines `client = anthropic.Anthropic()` and `MODEL = "claude-sonnet-5-5"` with this. Keep `tools`, `run_tool`, `TASK` and the loop exactly as they are.

```python
import os
import anthropic

ROUTE = os.environ.get("ROUTE", "vertex")  # "direct", "bedrock" or "vertex"

def make_client_and_model(route):
    if route == "direct":
        # reads ANTHROPIC_API_KEY from the environment (topic 2.2)
        return anthropic.Anthropic(), "claude-sonnet-5-5"
    if route == "bedrock":
        # topic 15.1: AWS region, "anthropic." prefix on the model ID
        from anthropic import AnthropicBedrockMantle  # needs the bedrock extra
        return AnthropicBedrockMantle(aws_region="us-east-1"), "anthropic.claude-sonnet-5-5"
    if route == "vertex":
        from anthropic import AnthropicVertex
        client = AnthropicVertex(
            project_id=os.environ["GCP_PROJECT_ID"],
            region=os.environ.get("GCP_REGION", "global"),
        )
        return client, "claude-sonnet-5-5"
    raise ValueError(f"Unknown route: {route}")

client, MODEL = make_client_and_model(ROUTE)
print("route:", ROUTE, "model:", MODEL)
```

Run `python calendar_agent.py` with `ROUTE` unset.

**You should see:** `route: vertex model: claude-sonnet-5-5` and then your usual loop output.

**Why:** the lesson's inference (3.9) is that the loop changes in three places only: client construction, the model string, and any unsupported feature. The docs' own sentence about the Messages API calls staying as they are is about moving from the Anthropic-managed Google route to Vertex, not about a direct-API loop, so this step is where you test the inference. Because both values come from one function, the three routes differ in one place. Each cloud class is imported inside its own branch, so you only need the extra for the route you run (you installed only `anthropic[vertex]`; the Bedrock branch needs `anthropic[bedrock]`, as in 15.1).

---

## Step 5 — A request that uses a tool

**Do this.** Before trusting the loop, check one request with `tools` (a plain "Hey Claude!" does not exercise an agent's features). Temporarily make a copy of the file as `tool_check.py` that stops after the first request, or add this just above the loop and exit afterwards:

```python
probe = client.messages.create(
    model=MODEL, max_tokens=1024, tools=tools,
    messages=[{"role": "user", "content": TASK}],
)
print("stop_reason:", probe.stop_reason)
for block in probe.content:
    if block.type == "tool_use":
        print("tool asked for:", block.name, block.input)
raise SystemExit
```

**You should see:** most likely `stop_reason: tool_use` and `tool asked for: list_calendar_events {}`. The content team did not run this on Vertex, so write down what you really see.

**Why:** tool use is on the supported list, so the request should work. This is the test that a feature gap would break first. Remove the probe afterwards.

---

## Step 6 — The full loop on Vertex

**Do this.** Remove the probe. Run `python calendar_agent.py`.

**You should see:** the same shape as your 2.2 step 3: `turn 1: stop_reason=tool_use`, a `list_calendar_events` call, a `create_calendar_event` call, then `end_turn` and a final sentence about the standup.

**Why:** your loop only needed `client` and `MODEL`. Count the lines you changed to get here. That count is the main finding of the lab. Write it in your notes for step 10.

---

## Step 7 — Break it: the Bedrock model ID

**Do this.** In the `"vertex"` branch, change the return to `"anthropic.claude-sonnet-5-5"`. Run it.

**You should see:** the script stops with an exception from the SDK on the first request. resources.md has no exact message, so copy the real one into your notes. It should point at the model not being found, but read it rather than trust this line.

**Why:** the `anthropic.` prefix is a Bedrock form. On Vertex a model from 4.6 on takes the plain ID. This is the "leaving the Bedrock model ID" mistake from lesson 8. **Restore** `"claude-sonnet-5-5"` and rerun to confirm it works.

---

## Step 8 — Break it: a regional endpoint with a new model

**Do this.** Run with a single-region value (use `us-east5`, the lesson's own example):

```bash
export GCP_REGION="us-east5"
python calendar_agent.py
```

**You should see:** according to the docs, regional endpoints serve Claude Sonnet 4.6 and earlier only, so this call should fail. Copy the real error text into your notes. If it unexpectedly works, record that too: model and region lists change often, and the docs say which models each region offers differs.

**Why:** the `region` value picks the endpoint type, and regional endpoints do not serve newer models. Regional also costs 10 percent more on Claude 4.5 and later, so choose it only for a residency rule or for provisioned throughput. **Restore** with `export GCP_REGION="global"`.

---

## Step 9 (optional) — Multi-region

**Do this.** Run once with `export GCP_REGION="us"`, then restore to `global`.

**You should see:** the loop either works (the request stays in the US geography, at the 10 percent premium for 4.5 and later) or fails for a reason you record. Do not run it more than once; it costs more per call.

**Why:** `"us"` and `"eu"` are multi-region endpoints on the hosts `aiplatform.us.rep.googleapis.com` and `aiplatform.eu.rep.googleapis.com`. They are the way to keep data in a geography while still reaching newer models.

---

## Step 10 — Fill in "what changed" for three routes

**Do this.** Run your loop with `ROUTE=direct` (needs `ANTHROPIC_API_KEY` as in 2.2) and, if you finished 15.1 and still have AWS access, `ROUTE=bedrock`. Then copy and fill this table in your notes.

| | Direct | Bedrock | Vertex |
|---|---|---|---|
| Lines of the loop I changed | 0 (the original) | ? | ? |
| Client | | | |
| Auth I had to set up | | | |
| Model string I passed | | | |
| Anything that failed first time | | | |

**You should see:** the loop unchanged across routes, with the differences all in the client line, the model string and the setup you did outside the code.

**Why:** this table is the raw material for the one-page comparison you write in `exercise.md`. For the direct route's endpoint, billing, quotas and logging, use resources.md facts 25 to 28 (API overview and rate-limits pages).

---

## Step 11 — Clean up

1. In your shell: `unset GCP_PROJECT_ID GCP_REGION ROUTE`, then `deactivate`.
2. Delete or disable the throwaway Google Cloud project so nothing can bill you.
3. Check the billing page the next day for any charge you did not expect.

**Checklist — you have seen each of these with your own eyes**

- [ ] The raw `:rawPredict` request with `anthropic_version` in the body and no `model` in the body.
- [ ] The model card button that shows whether Claude is enabled.
- [ ] The SDK call working with `AnthropicVertex` and no Anthropic key.
- [ ] A tool-use request returning a `tool_use` block on Vertex.
- [ ] The 2.2 loop running on Vertex with changes only to client and model string.
- [ ] The real error text for the Bedrock-style model ID on Vertex.
- [ ] The real result of a new model on a regional endpoint.

---

Steps 12 to 17 below run fully offline with only the standard library. No Google Cloud account, no API key, no network and no cost. They cover the material added in the 2026-11 deepening (lesson sections 3.10 to 3.15). They can be done in any order, and they do not need the `work/` virtual environment from step 0 (any Python 3.10+ works). Make a folder `offline/` next to `work/` and save each file there. Each file imitates a rule from the lesson. None of them is the Anthropic or Google library, so they show the rule, not the library's code.

## Step 12 — Where the client gets region, project and base URL (added 2026-11, deepening)

**Do this.** Create `vertex_config.py`. It copies the rules in lesson sections 3.10 and 4 (from the SDK source) as plain functions on a dict, so you can try them with no environment.

```python
def base_url_for(region):
    if region == "global":
        return "https://aiplatform.googleapis.com/v1"
    if region in ("us", "eu"):
        return f"https://aiplatform.{region}.rep.googleapis.com/v1"
    return f"https://{region}-aiplatform.googleapis.com/v1"


def resolve_config(env, region=None, project_id=None, base_url=None):
    if region is None:
        region = env.get("CLOUD_ML_REGION")
    if not region:  # unset or empty string
        raise ValueError("region is not set: pass region= or set CLOUD_ML_REGION")
    if project_id is None:
        project_id = env.get("ANTHROPIC_VERTEX_PROJECT_ID")
    if base_url is None:
        base_url = env.get("ANTHROPIC_VERTEX_BASE_URL")
    if base_url is None:
        base_url = base_url_for(region)
    return {"region": region, "project_id": project_id, "base_url": base_url}


def adc_source(env, adc_file_exists, on_gcp_workload):
    """Which credential source Google's ADC search order would use first."""
    if env.get("GOOGLE_APPLICATION_CREDENTIALS"):
        return "env var GOOGLE_APPLICATION_CREDENTIALS"
    if adc_file_exists:
        return "gcloud ADC file"
    if on_gcp_workload:
        return "attached service account (metadata server)"
    return None


if __name__ == "__main__":
    print(resolve_config({"CLOUD_ML_REGION": "global",
                          "ANTHROPIC_VERTEX_PROJECT_ID": "demo-project"}))
    print(resolve_config({"CLOUD_ML_REGION": "us-east"}))
    print(resolve_config({"CLOUD_ML_REGION": "eu"}, region="us"))
    print(resolve_config({"CLOUD_ML_REGION": "eu",
                          "ANTHROPIC_VERTEX_PROJECT_ID": "p",
                          "ANTHROPIC_VERTEX_BASE_URL": "http://localhost:8080/v1"}))
    try:
        resolve_config({"CLOUD_ML_REGION": ""})
    except ValueError as exc:
        print("ValueError:", exc)
    print(adc_source({"GOOGLE_APPLICATION_CREDENTIALS": "/x.json"}, True, True))
    print(adc_source({}, True, True))
    print(adc_source({}, False, True))
    print(adc_source({}, False, False))
```

Run `python vertex_config.py`.

**You should see** exactly:

```text
{'region': 'global', 'project_id': 'demo-project', 'base_url': 'https://aiplatform.googleapis.com/v1'}
{'region': 'us-east', 'project_id': None, 'base_url': 'https://us-east-aiplatform.googleapis.com/v1'}
{'region': 'us', 'project_id': None, 'base_url': 'https://aiplatform.us.rep.googleapis.com/v1'}
{'region': 'eu', 'project_id': 'p', 'base_url': 'http://localhost:8080/v1'}
ValueError: region is not set: pass region= or set CLOUD_ML_REGION
env var GOOGLE_APPLICATION_CREDENTIALS
gcloud ADC file
attached service account (metadata server)
None
```

**Why:** line 2 is the typo trap from the lesson: `us-east` is not a region that anyone rejected locally. It just becomes a host name (`us-east-aiplatform.googleapis.com`), and the failure would come later from the network or the API. Line 3 shows that an argument beats the environment variable. Line 4 shows the base URL override, which is read only when no `base_url` argument was given. Line 5 is the "empty string" case from the lesson table. The last four lines are the ADC order: a key-file variable first, then the gcloud login file, then the service account attached to the workload. A deployed service should end on the third line. If your service prints the first or second, ask why. `ANTHROPIC_API_KEY` appears nowhere in this file, because the Vertex client does not read it.

*Optional check against the real SDK, only if you did step 0 (so `anthropic[vertex]` is installed).* The lesson says the SDK builds the same URLs. This builds a client with a made-up token so that no login is needed. The content team did not run it: if it raises an error about credentials, skip it.

```python
from anthropic import AnthropicVertex
c = AnthropicVertex(region="us-east", project_id="p", access_token="not-a-real-token")
print(c.base_url)
```

Expect `https://us-east-aiplatform.googleapis.com/v1`, possibly with a trailing slash. The token is a dummy and no request is sent.

---

## Step 13 — Retry a 429 with backoff, against a fake failing client (added 2026-11, deepening)

**Do this.** Create `retry_demo.py`. It is the lesson's Part 4 wrapper with two small changes so that it can be tested: the sleep function and the random function are arguments. The fake error carries a `status_code`. Whether the real SDK error has that attribute is unverified (step 18 checks it).

```python
import random
import time

RETRYABLE = {408, 429, 500, 502, 503, 504}


def call_with_retry(make_call, attempts=5, first=1.0, cap=60.0,
                    sleep=time.sleep, rng=random.uniform):
    for i in range(attempts):
        try:
            return make_call()
        except Exception as exc:
            status = getattr(exc, "status_code", None)
            if status not in RETRYABLE or i == attempts - 1:
                raise
            sleep(min(cap, first * 2 ** i) * rng(0.5, 1.0))


class FakeHTTPError(Exception):
    def __init__(self, status):
        super().__init__(f"HTTP {status}")
        self.status_code = status


def make_flaky(statuses):
    queue = list(statuses)

    def call():
        if queue:
            raise FakeHTTPError(queue.pop(0))
        return "ok"
    return call


def run(label, statuses, **kw):
    sleeps = []
    try:
        result = call_with_retry(make_flaky(statuses), sleep=sleeps.append,
                                 rng=lambda lo, hi: hi, **kw)
    except FakeHTTPError as exc:
        result = f"gave up on {exc}"
    print(label, "->", result, "sleeps", sleeps)


run("429 twice", [429, 429])
run("400", [400])
run("503 always, 3 attempts", [503] * 3, attempts=3)
run("8 tries", [429] * 8, attempts=8)
```

Run `python retry_demo.py`.

**You should see** exactly:

```text
429 twice -> ok sleeps [1.0, 2.0]
400 -> gave up on HTTP 400 sleeps []
503 always, 3 attempts -> gave up on HTTP 503 sleeps [1.0, 2.0]
8 tries -> gave up on HTTP 429 sleeps [1.0, 2.0, 4.0, 8.0, 16.0, 32.0, 60.0]
```

**Why:** the test passes `rng=lambda lo, hi: hi`, so the jitter always takes its upper bound and the delays are exact. With the real `random.uniform` each delay would be between half and all of these numbers. Line 1: two 429s are retried, then the third call works. Line 2: a 400 is not on the retry list, so it is raised at once with no sleep. A bad request will not become a good one by waiting. Line 3: three attempts mean two sleeps, and the last error is raised, not swallowed. Line 4: the delay doubles (1, 2, 4, 8, 16, 32) and is then capped at 60, the cap in Google's defaults. Eight failures give seven sleeps, because the last attempt re-raises. Retrying does not raise a quota. If you retry at full speed, the 429s grow (common mistake 22).

---

## Step 14 — Build and check a batch input file (added 2026-11, deepening)

**Do this.** Create `batch_demo.py`. A batch input file is JSONL: one JSON object per line.

```python
import json


def batch_line(custom_id, prompt, max_tokens=50):
    record = {
        "custom_id": custom_id,
        "request": {
            "messages": [{"role": "user", "content": prompt}],
            "anthropic_version": "vertex-2023-10-16",
            "max_tokens": max_tokens,
        },
    }
    return json.dumps(record)


def validate_batch_line(line):
    try:
        rec = json.loads(line)
    except json.JSONDecodeError:
        return ["not valid JSON"]
    if not isinstance(rec, dict):
        return ["line is not a JSON object"]
    problems = []
    if "custom_id" not in rec:
        problems.append("missing custom_id")
    req = rec.get("request")
    if not isinstance(req, dict):
        problems.append("missing request")
        return problems
    if "model" in req:
        problems.append("model belongs in the job model field, not in the request body")
    if "anthropic_version" not in req:
        problems.append("missing anthropic_version")
    if "max_tokens" not in req:
        problems.append("missing max_tokens")
    return problems


good = batch_line("request-1", "Hello!")
print(good)
print(validate_batch_line(good))
bad = json.dumps({"custom_id": "r2",
                  "request": {"model": "claude-sonnet-5-5",
                              "messages": [{"role": "user", "content": "Hi"}],
                              "max_tokens": 50}})
print(validate_batch_line(bad))
print(validate_batch_line("{not json"))
multi = batch_line("request-3", "line one\nline two")
print(len(multi.splitlines()), "physical line for a prompt with a newline")
```

Run `python batch_demo.py`.

**You should see** exactly:

```text
{"custom_id": "request-1", "request": {"messages": [{"role": "user", "content": "Hello!"}], "anthropic_version": "vertex-2023-10-16", "max_tokens": 50}}
[]
['model belongs in the job model field, not in the request body', 'missing anthropic_version']
['not valid JSON']
1 physical line for a prompt with a newline
```

**Why:** line 1 is the lesson's record. Note what is in the body and what is not: `anthropic_version` is in, `model` is out, as on the live route. The model goes in the job's `"model": "publishers/anthropic/models/MODEL"` field (lesson section 3.12, Part 5). The checker is this lab's own rule built from the lesson. It is not a Google validator, and the page does not list a full schema. `json.dumps` writes a newline inside a prompt as the two characters `\n`, so the record stays on one line, which JSONL needs. Remember the other limits from section 3.12: the global endpoint is not supported for batch, the job and its table must be in one region, and the default is 4 concurrent batch requests per project. Batch here is Google's own job, not the Anthropic Message Batches API that the unsupported list names (mistake 21).

---

## Step 15 — Cache minimums, cache cost and the thinking field (added 2026-11, deepening)

**Do this.** Create `cache_think.py`.

```python
# Minimum cacheable prompt length, in tokens (lesson section 3.11).
CACHE_MIN = {
    "Opus 5.5": 512, "Sonnet 5.5": 512, "Haiku 5.5": 512,
    "Opus 4.8": 1024, "Sonnet 5": 1024, "Sonnet 4.6": 1024, "Sonnet 4.5": 1024,
    "Opus 4.7": 2048,
    "Opus 4.6": 4096, "Opus 4.5": 4096, "Haiku 4.5": 4096,
}


def can_cache(model_name, prefix_tokens):
    # The page gives a minimum, not what happens exactly at the boundary.
    return prefix_tokens >= CACHE_MIN[model_name]


def input_cost_units(usage, ttl="5m"):
    """Input cost in 'base input token' units. 5m write 1.25x, 1h write 2.0x, read 0.1x."""
    write = 1.25 if ttl == "5m" else 2.0
    return round(usage.get("input_tokens", 0)
                 + usage.get("cache_creation_input_tokens", 0) * write
                 + usage.get("cache_read_input_tokens", 0) * 0.1, 1)


def cache_report(usage):
    if usage.get("cache_read_input_tokens", 0) > 0:
        return "cache hit"
    if usage.get("cache_creation_input_tokens", 0) > 0:
        return "cache written"
    return "no caching: prompt below the minimum length? (no error is raised)"


def thinking_field(family, on=True, budget_tokens=None, show_text=False):
    """The 'thinking' value to send, or None to leave the field out (lesson 3.11)."""
    if family == "5.5":
        if budget_tokens is not None:
            raise ValueError("budget_tokens returns a 400 on Claude 5.5 models")
        return {"type": "adaptive", "display": "summarized"} if show_text else None
    if family == "4.6":
        return {"type": "adaptive"} if on else None
    if family == "4.5":
        if not on:
            return None
        if budget_tokens is None:
            raise ValueError("4.5 models need budget_tokens")
        return {"type": "enabled", "budget_tokens": budget_tokens}
    raise ValueError(f"unknown family {family!r}")


written = {"input_tokens": 50, "cache_creation_input_tokens": 2000, "cache_read_input_tokens": 0}
hit = {"input_tokens": 50, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 2000}
none = {"input_tokens": 300, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 0}

print(can_cache("Opus 5.5", 600), can_cache("Haiku 4.5", 2000), can_cache("Opus 4.7", 2500))
print(input_cost_units(written), input_cost_units(hit), input_cost_units(written, "1h"))
for u in (written, hit, none):
    print(cache_report(u))
print(thinking_field("5.5"))
print(thinking_field("5.5", show_text=True))
try:
    thinking_field("5.5", budget_tokens=2048)
except ValueError as exc:
    print("ValueError:", exc)
print(thinking_field("4.6", on=False), thinking_field("4.6"))
print(thinking_field("4.5", budget_tokens=2048))
```

Run `python cache_think.py`.

**You should see** exactly:

```text
True False True
2550.0 250.0 4050.0
cache written
cache hit
no caching: prompt below the minimum length? (no error is raised)
None
{'type': 'adaptive', 'display': 'summarized'}
ValueError: budget_tokens returns a 400 on Claude 5.5 models
None {'type': 'adaptive'}
{'type': 'enabled', 'budget_tokens': 2048}
```

**Why:** line 1: the same 2,000-token prefix that caches on a 512-token model does not cache on Haiku 4.5, which needs 4,096. Nothing errors, you just pay full price and the cache fields stay 0 (mistake 16). Line 2: the first call that writes a 2,000-token prefix costs 2,550 units (more than the 2,050 plain tokens), the next call that reads it costs 250, and a one-hour write costs 4,050. So caching pays back only if the prefix is read again inside the lifetime. These multipliers are the lesson's percentages (writes 25 or 100 percent more, reads 90 percent less). Lines 3 to 5 are the three states you can tell apart from the usage fields. The last five lines are the per-model thinking rules: on a 5.5 model the field is left out (adaptive is the default, and `display` defaults to omitted), asking for `budget_tokens` is a 400 error (mistake 17), and `display: summarized` is how you get text (mistake 18). Sending `thinking` that way to a model of the 4.6 or 4.5 kind is the other rule. The family names here are the lab's own shorthand for the rows of the lesson table.

---

## Step 16 — How close are you to the quota? (added 2026-11, deepening)

**Do this.** Create `quota_math.py`. The three quotas are the lesson's example values (they can change, so treat them as an exercise, not as your real limits). The key rule (resources.md fact 49): Google's definition sentence says "Input tokens" include cache read and cache write tokens, but the limit cells in the quota tables are labelled "Input TPM ... [uncached and cache write]". The tables imply that the Input TPM limit counts uncached input tokens plus cache write tokens, and that cache read tokens are not counted. In usage fields that is `input_tokens` + `cache_creation_input_tokens`. This is read from the table label, not stated as a sentence, and no second Google page confirms it, so check the live quotas page before you rely on it.

```python
QUOTAS = {
    "Sonnet 5.5 global": {"qpm": 2500, "input_tpm": 25_000_000, "output_tpm": 2_500_000},
    "Sonnet 5.5 us multi-region": {"qpm": 1250, "input_tpm": 12_500_000, "output_tpm": 1_250_000},
    "Haiku 4.5 global": {"qpm": 2500, "input_tpm": 2_500_000, "output_tpm": 250_000},
}


def utilisation(quota, rpm, usage):
    # Input TPM counts uncached input plus cache writes. Cache reads are excluded
    # (the tables imply this; see resources.md fact 49).
    input_per_request = (usage.get("input_tokens", 0)
                         + usage.get("cache_creation_input_tokens", 0))
    inp = rpm * input_per_request
    out = rpm * usage.get("output_tokens", 0)
    return {"qpm": round(rpm / quota["qpm"] * 100, 1),
            "input_tpm": round(inp / quota["input_tpm"] * 100, 1),
            "output_tpm": round(out / quota["output_tpm"] * 100, 1)}


# 1,000 uncached + 8,000 written to the cache count as input; the 30,000 cache reads do not.
USAGE = {"input_tokens": 1000, "cache_creation_input_tokens": 8000,
         "cache_read_input_tokens": 30000, "output_tokens": 500}

for name, q in QUOTAS.items():
    u = utilisation(q, 600, USAGE)
    print(f"{name}: {u} binding={max(u, key=u.get)}")
```

Run `python quota_math.py`.

**You should see** exactly:

```text
Sonnet 5.5 global: {'qpm': 24.0, 'input_tpm': 21.6, 'output_tpm': 12.0} binding=qpm
Sonnet 5.5 us multi-region: {'qpm': 48.0, 'input_tpm': 43.2, 'output_tpm': 24.0} binding=qpm
Haiku 4.5 global: {'qpm': 24.0, 'input_tpm': 216.0, 'output_tpm': 120.0} binding=input_tpm
```

**Why:** the same traffic (600 requests per minute, 9,000 counted input tokens each: 1,000 uncached plus 8,000 cache writes) uses 21.6 percent of one quota and 216 percent of another. The 30,000 cache read tokens per request are in `USAGE` but are not counted, because the tables label the limit "uncached and cache write". Anything over 100 percent means 429s in real life. On the Haiku 4.5 row the binding limit is input tokens, not requests, so a request-rate dashboard would look calm while the service is throttled. Two ways to get this wrong, both worth trying by editing the function: leaving out the cache write tokens makes the Haiku input figure 24.0 and hides the problem (this is debug task fault 4); counting the cache reads too gives 936.0 and sends you to buy capacity you do not need. Heavy cache writes on every request also suggest the cache is not being hit, which costs 25 percent more than plain input (resources.md fact 44). Retries cannot fix a quota that is too small. The fixes from Google's 429 page are the global endpoint, smoother traffic, a Quota Increase Request or Provisioned Throughput. Remember that Provisioned Throughput is not supported on global or multi-region endpoints. Also note that the console's token usage "might be inaccurate", so the lesson says to prefer the token counting API or `token_count` metrics.

---

## Step 17 — Would an org policy block this call? (added 2026-11, deepening)

**Do this.** Create `policy_demo.py`. It models the rules in lesson section 3.14 for `vertexai.allowedModels` and `vertexai.allowedPartnerModelFeatures` as plain functions. It is a thinking aid, not Google's policy engine, and the page has no gcloud command to compare against.

```python
M = "publishers/anthropic/models/"
DEFAULT_DENIED_FEATURES = {"web_search"}  # denied by default for projects in an organization


def policy_check(policy, resource):
    deny = set(policy.get("deny", ()))
    allow = set(policy.get("allow", ()))
    if resource in deny:
        return "blocked: explicit deny"  # an explicit deny beats an explicit allow
    if allow and resource not in allow:
        return "blocked: not on allowlist"
    return "allowed"


def feature_check(policy, model, feature):
    key = f"{M}{model}:{feature}"
    if key in set(policy.get("deny", ())):
        return "HTTP 400 FAILED_PRECONDITION (explicit deny)"
    if key in set(policy.get("allow", ())):
        return "allowed"
    if feature in DEFAULT_DENIED_FEATURES:
        return "HTTP 400 FAILED_PRECONDITION (denied by default in an organization)"
    return "allowed"


models = {"allow": [M + "claude-sonnet-5-5:predict"]}
print(policy_check(models, M + "claude-sonnet-5-5:predict"))
print(policy_check(models, M + "count-tokens:predict"))
models["allow"].append(M + "count-tokens:predict")
print(policy_check(models, M + "count-tokens:predict"))
both = {"allow": [M + "claude-sonnet-5-5:predict"], "deny": [M + "claude-sonnet-5-5:predict"]}
print(policy_check(both, M + "claude-sonnet-5-5:predict"))

print(feature_check({}, "claude-sonnet-5-5", "web_search"))
print(feature_check({"allow": [M + "claude-sonnet-5-5:web_search"]}, "claude-sonnet-5-5", "web_search"))
print(feature_check({}, "claude-sonnet-5-5", "structured_outputs"))
```

Run `python policy_demo.py`.

**You should see** exactly:

```text
allowed
blocked: not on allowlist
allowed
blocked: explicit deny
HTTP 400 FAILED_PRECONDITION (denied by default in an organization)
allowed
allowed
```

**Why:** lines 1 to 3 are mistake 19: once an allowlist exists, the token counting endpoint is blocked until you add `publishers/anthropic/models/count-tokens:predict`. Line 4 is the rule that a deny wins. Line 5 is mistake 20: web search is "supported on Vertex" and still fails with `HTTP 400 FAILED_PRECONDITION` in an organization until someone allows it. The last line shows that this lab does not know a default for other features: the lesson states a default only for `web_search`, so the lab treats everything else as allowed. Check your real default on Google's page before relying on it. The page also says the policy is "not a per-user policy" and allows at most 500 values.

---

## Step 18 (optional, paid) — Settle three open questions on a real project (added 2026-11, deepening)

**Cost:** three or four tiny calls, a few hundred tokens in all. A request that the API rejects is unlikely to be billed, but the content team did not confirm that. Skip this step if you did steps 1 to 9 on a project you have already deleted.

**Do this.** Run each of these in `work/` with the environment from step 0. This is the first time any of these is checked, so write down the real results.

```python
import os
from anthropic import AnthropicVertex

client = AnthropicVertex(project_id=os.environ["GCP_PROJECT_ID"],
                         region=os.environ.get("GCP_REGION", "global"))

# 1. Does the SDK error carry status_code? (used by the retry wrapper in step 13)
try:
    client.messages.create(model="claude-does-not-exist", max_tokens=10,
                           messages=[{"role": "user", "content": "hi"}])
except Exception as exc:
    print(type(exc).__name__, getattr(exc, "status_code", "NO status_code attribute"))
    print(str(exc)[:300])

# 2. Does forced tool_choice work on this route and model? (lesson: not confirmed)
tools = [{"name": "get_time", "description": "Return the current time.",
          "input_schema": {"type": "object", "properties": {}}}]
try:
    r = client.messages.create(model="claude-sonnet-5-5", max_tokens=100, tools=tools,
                               tool_choice={"type": "tool", "name": "get_time"},
                               messages=[{"role": "user", "content": "What time is it?"}])
    print("forced tool_choice ok, stop_reason:", r.stop_reason)
except Exception as exc:
    print("forced tool_choice failed:", type(exc).__name__, str(exc)[:300])
```

**You should see:** nothing the content team can promise. Record (a) the exception class name and whether `status_code` exists and which number it holds, (b) whether the error text names a quota or a model (no official page opened confirms that a Claude 429 body names the quota; to see a real 429 you would have to trigger one, which this lab does not ask you to do), and (c) whether forced `tool_choice` returns `tool_use` or an error. If `status_code` is missing, fix the check in step 13's `call_with_retry` (and in your exercise answer) before using it in production. This closes two items in the lesson's "not verified" list.

**Why:** the retry wrapper is only as good as its test for "is this retryable". A wrapper that never matches would never retry, and you would not know until a 429 storm. A forced tool call is the second thing an agent often relies on, and the Google-managed page does not say either way.

**Checklist for steps 12 to 18**

- [ ] `vertex_config.py` printed the nine lines, and I can explain why `us-east` is not rejected locally.
- [ ] `retry_demo.py` printed delays 1, 2, 4, 8, 16, 32, 60 and did not retry the 400.
- [ ] `batch_demo.py` flagged a `model` key in the request body.
- [ ] `cache_think.py` showed Haiku 4.5 not caching a 2,000-token prefix with no error.
- [ ] `quota_math.py` showed the same load at 21.6 and 216 percent, I know which limit bound, and I can say why cache reads were not counted.
- [ ] `policy_demo.py` showed the token counting call blocked by an allowlist and web search blocked by default.
- [ ] (optional) I know whether the real SDK error has `status_code`, and whether forced `tool_choice` works.

---

## Step 19 (optional, paid) — Check four lesson snippets on a real project (added 2026-12, fix pass)

**Why this step exists.** Several lesson snippets (count tokens, Data Access audit logs, inference metadata logging, caching) say "you will run and verify it in the lab". This step is where you do that. Do it **before** the step 11 clean-up, on the same throwaway project, with the environment from step 0 and a shell where `gcloud auth login` is done.

**Cost.** Part (a) is free (resources.md fact 47). Part (d) is two small calls with a prompt of about 600 to 1,000 tokens. Parts (b) and (c) add Cloud Logging ingestion and storage charges for the entries they create, which for a handful of calls should be tiny, but the content team could not read Google's pricing page, so no figure is verified. Part (c) writes a project setting; part (b) changes the project's audit configuration. Both are undone in the last sub-step. Set the budget alert from step 0 first.

**Not covered by this lab.** The GKE Workload Identity grant (lesson section 3.10) and the Terraform snippets need a GKE cluster or a Terraform setup that this lab does not build. Treat them as: Not run by the content team; not exercised in the lab — test in your own project before relying on them.

### 19a — Count tokens on the global host

**Do this.** Create `count_request.json` in `work/`:

```json
{
  "model": "claude-sonnet-5-5",
  "messages": [{"role": "user", "content": "how many tokens are in this request?"}]
}
```

Then run:

```bash
curl -X POST \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d @count_request.json \
  "https://aiplatform.googleapis.com/v1/projects/$GCP_PROJECT_ID/locations/global/publishers/anthropic/models/count-tokens:rawPredict"
```

**You should see:** a reply shaped like `{ "input_tokens": 14 }`. The number for your text may differ; Google's example shows 14 for its own sample text.

**Why:** the host for `global` has no `global-` prefix and the path keeps `/locations/global/` (resources.md fact 47). The count-tokens page itself shows only the `LOCATION-aiplatform.googleapis.com` form, so this global form is the team's reading of the use-partner-models `#global` section, not an example on the page. If it fails, try your region's prefixed form from the count-tokens page (supported locations there: `global`, `us`, `eu`, `asia-southeast1`) and write down which form worked. The count is an estimate. The call is free. If an org policy allowlist is on, it also needs `publishers/anthropic/models/count-tokens:predict` (step 17).

### 19b — Enable Data Access audit logs and find a `rawPredict` entry

**Do this.**

1. In the console open IAM & Admin, then Audit Logs. Pick your throwaway project. In the "Data Access audit logs configuration" table select the Agent Platform service (`aiplatform.googleapis.com`). On the Permission types tab tick **Data Read**, then Save (resources.md fact 57). Use the console, not `set-iam-policy`: the API path replaces the whole IAM policy file you upload, so a mistake there can remove access.
2. Make one Claude call: run `python vertex_hello.py` from step 3.
3. Open Logs Explorer for the same project and look for an entry for that call from the Agent Platform service whose method is a `rawPredict` method. Entries may take a short while to appear. Reading them needs `roles/logging.privateLogViewer` (`roles/editor` is not enough).

**You should see:** an audit entry for your call, with a method name that contains `rawPredict` (Data Access logs for the `aiplatform.googleapis.com` DATA_READ category include the `rawPredict` methods, fact 51). If you see none, wait a few minutes, check you ticked Data Read for the right service and project, and check your role.

**Why:** Data Access logs are off by default and nothing is written until you turn them on (fact 51). Whether prompt or response text appears inside the entry is not stated by Google's page, so look at the entry and write down what you see. The lab gives no exact filter text because the pages opened give no log-name format for these entries (fact 57); use the Logs Explorer query builder.

### 19c — Fetch the logging config before and after enabling inference metadata logging

**Do this.** Cost note first: this adds Cloud Logging charges. Use the per-model call below, not the console button, because the console path upgrades the `_Default` log bucket and that cannot be undone (fact 58).

1. Fetch the current config:

   ```bash
   curl -X GET \
     -H "Authorization: Bearer $(gcloud auth print-access-token)" \
     "https://aiplatform.googleapis.com/v1beta1/projects/$GCP_PROJECT_ID/locations/global/publishers/anthropic/models/claude-sonnet-5-5:fetchPublisherModelConfig"
   ```

2. Create `inference_on.json`. The `updateMask` is required for a per-model call:

   ```json
   {"publisherModelConfig": {"inferenceEventLoggingConfig": {"state": "ENABLED"}}, "updateMask": "inferenceEventLoggingConfig"}
   ```

3. Enable it:

   ```bash
   curl -X POST \
     -H "Authorization: Bearer $(gcloud auth print-access-token)" \
     -H "Content-Type: application/json; charset=utf-8" \
     -d @inference_on.json \
     "https://aiplatform.googleapis.com/v1beta1/projects/$GCP_PROJECT_ID/locations/global/publishers/anthropic/models/claude-sonnet-5-5:setPublisherModelConfig"
   ```

4. Fetch again (repeat step 1). Then run `python vertex_hello.py` once and, in Logs Explorer, search for the log `projects/YOUR_PROJECT_ID/logs/aiplatform.googleapis.com%2Finference_request` with the query `logName="projects/YOUR_PROJECT_ID/logs/aiplatform.googleapis.com%2Finference_request"` (replace the project ID). Most entries appear within 12 seconds, some take up to 5 minutes.

**You should see:** the first fetch shows no `inferenceEventLoggingConfig` setting enabled (it may be an empty config or a `404 NOT_FOUND` if nothing was ever configured; for request-response logging Google says a 404 means never configured, and the lab does not know the exact reply here, so write down what you get). After step 3 the second fetch shows the setting `ENABLED`. Then an `inference_request` entry for your call with token counts and latency, and no prompt or response text.

**Why:** leaving out `updateMask` on a per-model call replaces the model's entire publisher config, including any request-response logging config on that model (fact 58). You need `aiplatform.endpoints.setPublisherModelConfig` and `aiplatform.endpoints.fetchPublisherModelConfig` (your project owner role should have them in a throwaway project). `countTokens` calls are not logged, so 19a will not show up here. These calls use `v1beta1`, unlike rawPredict and count-tokens, which use `v1`.

### 19d — One caching request that prints the cache fields

**Do this.** Create `cache_live.py` in `work/`. The padding makes the system prompt longer than the 512-token minimum for Sonnet 5.5 (fact 45). The repeated sentence is synthetic text, not real data.

```python
import os
from anthropic import AnthropicVertex

client = AnthropicVertex(project_id=os.environ["GCP_PROJECT_ID"],
                         region=os.environ.get("GCP_REGION", "global"))

PADDING = "This is synthetic filler text used only to make the prompt long enough to cache. " * 120

def ask():
    return client.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=50,
        system=[{"type": "text", "text": PADDING,
                 "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": "Reply with the single word: ok"}],
    )

for label in ("first call", "second call"):
    u = ask().usage
    print(label,
          "input_tokens:", u.input_tokens,
          "cache_creation_input_tokens:", u.cache_creation_input_tokens,
          "cache_read_input_tokens:", u.cache_read_input_tokens)
```

Run `python cache_live.py` (make sure `GCP_REGION` is `global`, as at the end of step 8). Run it within five minutes, because the default cache lifetime is five minutes (fact 44).

**You should see:** on the first call `cache_creation_input_tokens` above 0 and `cache_read_input_tokens` 0; on the second call the reverse. The exact numbers depend on the tokenizer, so write them down. If both calls show 0 for both fields, the prompt may be under the minimum for the model, or the cache wiring differs on Vertex. No error is raised for a prompt that is too short (fact 45). Lengthen `PADDING` (change 120) and retry.

**Why:** this is the only live check in the lab of the usage fields that step 15 and step 16 only simulate. The first call pays the write price (25 percent more than base input for a 5-minute write) and the second reads at 90 percent less (fact 44). This request puts `cache_control` on the system block. The content team has not run it on Vertex.

### 19e — Undo what you turned on

1. Disable inference metadata logging: repeat 19c step 3 with `"state": "DISABLED"` in the file. Per fact 58 the default bucket retention (30 days) still applies to entries already written.
2. In IAM & Admin, Audit Logs, untick the Data Read type you ticked in 19b and Save.
3. Then go to step 11 and delete the project.

**Checklist for step 19**

- [ ] 19a returned an `input_tokens` number from the global host form (or I noted which form worked).
- [ ] 19b: I found a `rawPredict` audit entry and noted whether prompt text appears in it.
- [ ] 19c: the second `fetchPublisherModelConfig` differed from the first, and I saw an `inference_request` entry with no prompt text.
- [ ] 19d: the first call wrote to the cache and the second read from it (or I noted what I saw instead).
- [ ] 19e: I turned logging back off before deleting the project.
