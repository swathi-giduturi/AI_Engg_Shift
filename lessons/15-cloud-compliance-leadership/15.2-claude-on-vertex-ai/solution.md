Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.2 Worked reference answers

Compare decisions, not wording. Your code can differ and still be right if `check_routes.py` passes and the reasoning holds.

---

## Part 1 — Exercise Part A: `route_kit.py`

```python
import re

ROUTES = ("direct", "bedrock", "vertex")
DEFAULT_MODEL = "claude-sonnet-5-5"

# Gaps the docs list for BOTH clouds (resources.md facts 16 and 23).
_COMMON_GAPS = frozenset({
    "url_sources", "files_api", "code_execution", "web_fetch", "advisor",
    "agent_skills", "mcp_connector", "programmatic_tool_calling",
    "message_batches", "models_api", "admin_api", "compliance_api",
    "usage_cost_api", "managed_agents", "fallbacks",
})

# Web search is listed as supported on Vertex and not supported on Bedrock.
# "direct" is empty because the cloud pages list these as missing compared
# with the Claude API. That is an inference from the cloud pages, not read
# from a direct-API page.
UNSUPPORTED = {
    "direct": frozenset(),
    "bedrock": _COMMON_GAPS | {"web_search"},
    "vertex": _COMMON_GAPS,
}

KNOWN_FEATURES = _COMMON_GAPS | {"web_search", "tool_use", "messages_api"}


def _get(env, name, default=None):
    value = env.get(name)
    if value is None or not value.strip():
        return default
    return value.strip()


def load_settings(env):
    route = _get(env, "ROUTE")
    if route not in ROUTES:
        raise ValueError(f"ROUTE must be one of {ROUTES}, got {route!r}")
    project = _get(env, "GCP_PROJECT_ID")
    if route == "vertex" and project is None:
        raise ValueError("GCP_PROJECT_ID is required when ROUTE=vertex")
    return {
        "route": route,
        "model": _get(env, "CLAUDE_MODEL", DEFAULT_MODEL),
        "gcp_project": project,
        "gcp_region": _get(env, "GCP_REGION", "global"),
        "aws_region": _get(env, "AWS_REGION", "us-east-1"),
    }


def model_id_for(route, direct_id):
    if not direct_id:
        raise ValueError("model id is empty")
    if route == "direct":
        return direct_id
    if route == "bedrock":
        return "anthropic." + direct_id
    if route == "vertex":
        # exercise simplification: a trailing 8-digit date means "older than 4.6"
        return re.sub(r"-(\d{8})$", r"@\1", direct_id)
    raise ValueError(f"Unknown route: {route!r}")


def endpoint_for_region(region):
    region = (region or "").strip()
    if not region:
        raise ValueError("region is empty; use 'global', 'us', 'eu' or a region name")
    # premium_percent applies only to Claude 4.5 and later models
    if region == "global":
        return {"type": "global", "host": "aiplatform.googleapis.com",
                "premium_percent": 0}
    if region in ("us", "eu"):
        return {"type": "multi-region",
                "host": f"aiplatform.{region}.rep.googleapis.com",
                "premium_percent": 10}
    return {"type": "regional", "host": f"{region}-aiplatform.googleapis.com",
            "premium_percent": 10}


def unsupported_features(route, features):
    if route not in UNSUPPORTED:
        raise ValueError(f"Unknown route: {route!r}")
    for name in features:
        if name not in KNOWN_FEATURES:
            raise ValueError(f"Unknown feature name: {name!r}")
    return sorted(name for name in features if name in UNSUPPORTED[route])


def _real_factories():
    import anthropic
    from anthropic import AnthropicBedrockMantle, AnthropicVertex
    return {"direct": anthropic.Anthropic,
            "bedrock": AnthropicBedrockMantle,
            "vertex": AnthropicVertex}


def make_client_and_model(settings, factories=None):
    route = settings["route"]
    model = model_id_for(route, settings["model"])
    if route == "vertex":
        endpoint_for_region(settings["gcp_region"])  # validate before building
    factories = factories if factories is not None else _real_factories()
    if route == "direct":
        client = factories["direct"]()
    elif route == "bedrock":
        client = factories["bedrock"](aws_region=settings["aws_region"])
    else:
        client = factories["vertex"](project_id=settings["gcp_project"],
                                     region=settings["gcp_region"])
    return client, model


def preflight(settings, features, newer_than_sonnet_4_6):
    route = settings["route"]
    problems = [f"{name} is not supported on {route}"
                for name in unsupported_features(route, features)]
    if route == "vertex":
        endpoint = endpoint_for_region(settings["gcp_region"])
        if endpoint["type"] == "regional" and newer_than_sonnet_4_6:
            problems.append(
                "regional endpoints serve Sonnet 4.6 and earlier only; "
                "use 'global', 'us' or 'eu' for this model")
    return problems
```

**Why each decision**

- **Environment passed in as a dict.** `load_settings(env)` takes a dict, so tests need no real environment, and nothing reads `os.environ` behind your back. Callers pass `os.environ`.
- **Fail early and name the variable.** A missing `GCP_PROJECT_ID` fails at start-up with its name, not later with a vague error from deep inside the SDK.
- **The key is never touched.** The direct route's `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` itself. Check 1h would fail if you copied it into settings.
- **Factories are injected.** Passing `factories` is what makes the route logic testable with no cloud account. Importing the real classes inside `_real_factories` means the module imports on a machine with no cloud extras.
- **Two separate tables, not one copied.** `UNSUPPORTED["vertex"]` and `UNSUPPORTED["bedrock"]` are built from the two docs' lists. The only difference is web search. Copying one list into the other is the lesson's mistake 11, and it is the debug task's fault 3.
- **Unknown feature names raise.** A typo like `file_api` would otherwise return an empty list, which reads as "all fine". Failing is safer for a gate whose job is to say "not fine".
- **`preflight` returns strings and makes no call.** It costs nothing and can run in CI before any money is spent. The regional-endpoint message says what to do next.
- **Validation before construction.** A blank region is rejected before the factory runs, so no half-configured client exists.

**Known limits of this solution.** The 8-digit date rule is a simplification. Whether a model is newer than Sonnet 4.6 is passed in by the caller, because resources.md gives no rule to compute it. Bedrock IDs for dated models are not covered by resources.md. The tables will go stale: the docs say feature gaps and model lists change often, so re-check them against the pages.

---

## Part 2 — Exercise Part B: a reference `comparison.md`

Yours can be shorter or longer. What matters: a source tag in every cell, honest "not in resources.md" cells, and no claim bigger than its source. The direct column is filled from resources.md facts 25 to 28 (Anthropic API overview and rate-limits pages).

| | Direct Claude API | Amazon Bedrock (15.1) | Google Cloud Vertex AI |
|---|---|---|---|
| Client class | `anthropic.Anthropic()` (2.2 lesson) | `AnthropicBedrockMantle(aws_region=...)` (bedrock page) | `AnthropicVertex(project_id=..., region=...)` (google-managed) |
| Auth | Claude Console API key, `ANTHROPIC_API_KEY` in 2.2 (API overview, 2.2 lesson) | Service role, IAM assumed role, or `AWS_BEARER_TOKEN_BEDROCK` (bedrock page) | Google login (ADC) plus a role with `aiplatform.endpoints.predict`. No Anthropic organization (overview). No Anthropic key needed: inferred from google-managed setup, not stated by overview |
| Model ID form | `claude-sonnet-5-5` (2.2 lesson) | `anthropic.claude-sonnet-5-5` (bedrock page) | Plain ID for 4.6 and later; `@date` for earlier (google-managed) |
| Region / residency | Available in many countries and regions; supported-regions page not opened, so not in resources.md, check docs. `inference_geo` `"us"` and `"global"` share one rate-limit pool (rate-limits page) | Regional endpoints carry a 10% premium over global (bedrock page) | `global` (recommended), `us`/`eu`, or one region; last two +10% on 4.5 and later; regional serves Sonnet 4.6 and earlier only (google-managed) |
| Billing | Anthropic billing, with a monthly spend cap per usage tier (API overview, rate-limits page). Price figures: not in resources.md, check docs | AWS (15.1) | Google Cloud invoice as Agent Platform usage (google-managed) |
| Quota owner | Anthropic, per organization by usage tier; RPM/ITPM/OTPM per model, viewed in the Console (rate-limits page) | Default 2 million input tokens per minute (bedrock page) | Google Cloud, not Anthropic (google-managed) |
| Unsupported | The features the cloud pages list as missing are implied to exist here; inferred from the cloud pages, not read from a direct-API page | Files API and URL sources, code execution, web search, web fetch, advisor, Agent Skills, MCP connector, programmatic tool calling, Batches/Models/Admin/Compliance/Usage APIs, Managed Agents, `fallbacks` (bedrock page) | The same list without web search, which is supported (google-managed) |
| Logging | `request-id` and `anthropic-organization-id` response headers; Console Usage page with token and request charts (rate-limits and API overview pages) | CloudWatch and CloudTrail (bedrock page) | Agent Platform request-response logging; inference metadata logging (google-managed, google-page) |

**What changes in my loop:** the client construction, the model string, and any feature on the unsupported list. In the lab this was N lines (write your count).

**Pick the route:** Direct when you need a feature on the cloud gap lists. Bedrock when the company runs on AWS and identity, billing and logs must stay there. Vertex when it runs on Google Cloud, the same way. Vertex is the wrong choice when the agent needs a feature on the gap list with no client-side replacement, or must stay in one single region with a model newer than Sonnet 4.6.

**Not verified:** exact error text for the lab's failures; whether forced `tool_choice` works on Vertex; whether Claude `rawPredict` calls work inside a VPC Service Controls perimeter; whether CMEK covers Claude online prediction; Claude-specific data retention on Vertex; direct-route data residency (supported-regions page not opened); per-token pricing on any route (Google's pricing page could not be read on 2026-11-27), beyond the 10 percent premium. Also still open: whether the count-tokens endpoint accepts the exact global host form, and the `_Default` log bucket retention for audit logs.

---

## Part 3 — Debug task answers

### Fault 1 — the Bedrock prefix leaks into Vertex

**Where:** the last line of `model_id_for`: `return "anthropic." + direct_id`. It is the fall-through for every route that is not direct and not (vertex with a dated ID). So `vertex` with a plain ID gets the Bedrock form.

**Why the symptom:** the dated-ID path returned early and looked right. The plain ID path, the one for current models, fell through.

**Matches:** common mistake 1 (leaving the Bedrock model ID in place).

**Fix:**

```python
def model_id_for(route, direct_id):
    if route == "direct":
        return direct_id
    if route == "bedrock":
        return "anthropic." + direct_id
    if route == "vertex":
        return re.sub(r"-(\d{8})$", r"@\1", direct_id)
    raise ValueError(f"Unknown route: {route!r}")
```

**Why this fix:** every route is named, and an unknown one raises rather than silently getting some other cloud's format. A test like check 2c (`vertex` + `claude-sonnet-5-5` equals `claude-sonnet-5-5`) would have caught it.

### Fault 2 — the endpoint type is compared with the wrong string

**Where:** `preflight`, `endpoint["type"] == "region"`. `endpoint_for_region` returns `"regional"`, so the condition is never true and the warning never fires.

**Matches:** common mistake 3 (a new model on a regional endpoint).

**Fix:** compare with `"regional"`. Better, keep the type names as constants in one place so a typo is an error rather than a silent `False`.

**Output after the fix** (first command, `NEWER_MODEL` unset):

```text
route: vertex
model: claude-sonnet-5-5
host: us-east5-aiplatform.googleapis.com (regional, +10%)
problems: ['regional endpoints do not serve this model']
```

(and, until fault 3 is also fixed, the web-search line comes first). Mark the live failure itself as unverified, as resources.md has no captured error text. A test with `us-east5` plus a new model that expects one problem would have caught it.

### Fault 3 — one cloud's gap list copied to the other

**Where:** `UNSUPPORTED["vertex"] = UNSUPPORTED["bedrock"]`. It also makes both names point at the same set object, so a later edit to one changes the other.

**Matches:** common mistake 11 (assuming Bedrock and Vertex have the same gap). The lesson (and resources.md facts 15 and 23) lists web search as supported on Vertex and not supported on Bedrock.

**Fix:**

```python
UNSUPPORTED = {
    "direct": set(),
    "bedrock": _SHARED_GAPS | {"web_search"},
    "vertex": set(_SHARED_GAPS),
}
```

**Why this fix:** each route's list is its own object, compared line by line against its own page. A test that expects `web_search` to be unsupported on Bedrock and allowed on Vertex would have caught it.

### Expected output after all three fixes

```text
$ python route_plan.py vertex us-east5 claude-sonnet-5-5 tool_use,web_search
route: vertex
model: claude-sonnet-5-5
host: us-east5-aiplatform.googleapis.com (regional, +10%)
problems: ['regional endpoints do not serve this model']

$ NEWER_MODEL=no python route_plan.py vertex us-east5 claude-haiku-4-5-20251001 tool_use
route: vertex
model: claude-haiku-4-5@20251001
host: us-east5-aiplatform.googleapis.com (regional, +10%)
problems: []

$ python route_plan.py bedrock us-east-1 claude-sonnet-5-5 tool_use,web_search
route: bedrock
model: anthropic.claude-sonnet-5-5
problems: ['web_search is not supported on bedrock']
```

---

## Part 4 — If you did the lab: what to expect

Not facts from resources.md, only things to verify: the loop changed by the client and model lines only; the Bedrock-style ID and the regional endpoint with a new model should fail; record the real error text for both.

---

## Part 5 — Exercise Part D: `ops_kit.py` (added 2026-11, deepening)

```python
import json
import math

# Minimum cacheable prompt length in tokens (lesson 3.11).
CACHE_MIN = {
    "Opus 5.5": 512, "Sonnet 5.5": 512, "Haiku 5.5": 512,
    "Opus 4.8": 1024, "Sonnet 5": 1024, "Sonnet 4.6": 1024, "Sonnet 4.5": 1024,
    "Opus 4.7": 2048,
    "Opus 4.6": 4096, "Opus 4.5": 4096, "Haiku 4.5": 4096,
}
# Write price relative to base input: 5-minute +25 percent, 1-hour +100 percent.
WRITE_MULTIPLIER = {"5m": 1.25, "1h": 2.0}
# Input TPM counts uncached input plus cache writes; cache reads are excluded.
# This is what the quota tables' "uncached and cache write" label implies
# (resources.md fact 49: "tables imply", not a stated sentence).
INPUT_KEYS = ("input_tokens", "cache_creation_input_tokens")


def resolve_credentials(env, adc_file_exists, on_gcp, production=False):
    key_var = (env.get("GOOGLE_APPLICATION_CREDENTIALS") or "").strip()
    warnings = []
    if key_var:  # blank counts as unset: an exercise simplification
        source = "env:GOOGLE_APPLICATION_CREDENTIALS"
        if production:
            warnings.append(
                "credential file in production: use an attached service account, "
                "or check that the file is a Workload Identity Federation config, "
                "not a service account key")
    elif adc_file_exists:
        source = "gcloud-adc-file"
        if production:
            warnings.append("personal gcloud login in production: "
                            "attach a service account to the workload instead")
    elif on_gcp:
        source = "attached-service-account"
    else:
        raise ValueError(
            "no credentials found: set GOOGLE_APPLICATION_CREDENTIALS, run "
            "'gcloud auth application-default login', or run on a workload "
            "with an attached service account")
    return {"source": source, "warnings": warnings}


def max_safe_rpm(quota, per_request, headroom=0.8):
    if not 0 < headroom <= 1:
        raise ValueError(f"headroom must be above 0 and at most 1, got {headroom!r}")
    input_per = sum(per_request.get(k, 0) for k in INPUT_KEYS)  # cache reads excluded
    output_per = per_request.get("output_tokens", 0)
    limits = [quota["qpm"] * headroom]
    if input_per > 0:
        limits.append(quota["input_tpm"] * headroom / input_per)
    if output_per > 0:
        limits.append(quota["output_tpm"] * headroom / output_per)
    return math.floor(min(limits))


def batch_jsonl(prompts, max_tokens=50):
    if not prompts:
        raise ValueError("no prompts given")
    if max_tokens < 1:
        raise ValueError(f"max_tokens must be at least 1, got {max_tokens!r}")
    lines = []
    for n, prompt in enumerate(prompts, start=1):
        if not isinstance(prompt, str) or not prompt.strip():
            raise ValueError(f"prompt {n} is blank or not a string")
        record = {
            "custom_id": f"request-{n}",
            "request": {
                "messages": [{"role": "user", "content": prompt}],
                "anthropic_version": "vertex-2023-10-16",
                "max_tokens": max_tokens,
            },  # no "model": it goes in the job's model field
        }
        lines.append(json.dumps(record))
    return "\n".join(lines)


def cache_plan(model_name, prefix_tokens, ttl="5m"):
    if model_name not in CACHE_MIN:
        raise ValueError(f"unknown model name {model_name!r}; known: {sorted(CACHE_MIN)}")
    if ttl not in WRITE_MULTIPLIER:
        raise ValueError(f"ttl must be '5m' or '1h', got {ttl!r}")
    minimum = CACHE_MIN[model_name]
    # The page gives a minimum, not the exact boundary behaviour: >= is an assumption.
    return {"cacheable": prefix_tokens >= minimum, "minimum": minimum,
            "write_multiplier": WRITE_MULTIPLIER[ttl]}


def audit_design(need_caller_log, need_prompt_log, uses_vpc_sc):
    steps, conflicts, untested = [], [], []
    if need_caller_log:
        steps.append("enable Data Access audit logs for aiplatform.googleapis.com "
                     "(off by default; Admin Activity logs are always on)")
    if need_prompt_log:
        steps.append("enable request-response logging to BigQuery, and restrict "
                     "the setPublisherModelConfig permission and the dataset first")
    if need_prompt_log and uses_vpc_sc:
        conflicts.append("request-response logging is not available with "
                         "VPC Service Controls")
    if uses_vpc_sc:
        untested.append("no page confirms that Claude rawPredict calls work inside "
                        "a perimeter: test inside it before promising")
    return {"steps": steps, "conflicts": conflicts, "untested": untested}
```

Expected: `python check_ops.py` prints 36 lines that all say `PASS` (9 + 7 + 9 + 6 + 5) and ends with `36 of 36 checks passed`.

**Why each decision**

- **The ADC order is code, not folklore.** `resolve_credentials` encodes the three-step order from lesson 3.10, so a deployed service can print which source it found. A service that reports `env:GOOGLE_APPLICATION_CREDENTIALS` or `gcloud-adc-file` in production gets a warning. Google calls the attached service account "the preferred method" and says key files "create a security risk and are not recommended". The WIF wording matters: a Workload Identity Federation config is also accepted in that variable, so the message says to check, not to forbid.
- **Count uncached input plus cache write tokens, and leave cache reads out.** This is the most missed fact in `max_safe_rpm`. Google's definition sentence says "Input tokens" include cache read and cache write tokens, but the limit cells in the quota tables are labelled "Input TPM ... [uncached and cache write]", so the tables imply that cache reads do not count (resources.md fact 49; "tables imply", not a stated sentence, and no second page confirms it). With 41,000 counted tokens per request (1,000 uncached plus 40,000 cache write), the input quota allows only 487 requests a minute at 80 percent (25,000,000 x 0.8 / 41,000), although the request quota alone would allow 2,000. Leaving the cache write out makes the request quota the only limit that binds (2,000 a minute), so the plan looks four times safer than it is and the service is throttled while the dashboard looks calm (debug fault 4). The opposite error is also real: a request with 1,000 uncached plus 40,000 cache read tokens counts only 1,000, so the safe rate is 2,000 (check D2g). Counting the reads would make you buy quota you do not need. Re-check the live quotas page, because the rule is read from a label.
- **Headroom, not 100 percent.** A rate right at the limit is throttled by any burst. The 0.8 default is the content team's advice, not a Google number, so it is a parameter.
- **Skip a limit when its token kind is zero.** Dividing by zero would be a bug, and a zero-token kind cannot bind.
- **Round down.** The answer is a rate you can safely run, so a fraction is never rounded up.
- **`json.dumps` per record.** It escapes newlines in a prompt, so each record stays on one physical line, which JSONL needs. Building each line separately, then joining with `"\n"`, also means no trailing newline.
- **No `model` in the request.** On the batch route the model is in the job (`"model": "publishers/anthropic/models/MODEL"`), as on the live route where it is in the URL.
- **Fail on a blank prompt, naming its position.** A blank record would otherwise waste one paid request in a large batch and be hard to find.
- **Model minimums as a table with an unknown-name error.** A single constant for all models is debug fault 5. An unknown model raising means a new model forces you to read the page, not guess.
- **`audit_design` returns conflicts and untested items separately.** A conflict is a fact from a page (request-response logging is not available with VPC Service Controls). An untested item is a gap the pages leave open (Claude `rawPredict` inside a perimeter). Keeping them apart stops a design document from promising what nobody verified.

**Known limits.** The quota numbers come from the lesson's example table and can change. The `anthropic_version` string is the one on the batch page. Whether a prefix exactly at the minimum caches is not stated.

---

## Part 6 — Debug task Part 2 answers: faults 4 and 5 (added 2026-11, deepening)

### Fault 4 — cache write tokens left out of the input quota

**Where:** `utilisation`, the line `inp = rpm * usage["input_tokens"]`. It counts only the tokens after the last cache breakpoint. The quota tables label the Input TPM limit "uncached and cache write", so the count must be `input_tokens` plus `cache_creation_input_tokens`. Cache reads are not counted (resources.md fact 49: the tables imply this).

**Why the symptom:** the test usage has 1,000 plain tokens, 40,000 cache write tokens and 20,000 cache read tokens. The script multiplies only the 1,000, so at 600 requests a minute it reports 600,000 tokens (2.4 percent) instead of 24,600,000 (98.4 percent). Request rate (24 percent) looks like the binding limit, but input tokens are. A service at 98.4 percent is throttled by any burst. The 20,000 cache read tokens are a trap in the other direction: adding them (61,000 per request, 146.4 percent) would be an over-fix.

**Matches:** lesson section 8 mistake 28 (a wrong count of input tokens against the input TPM quota; check the lesson's current wording), which rests on the section 3.13 fact and on resources.md fact 49. Mistake 22 (retrying a 429 at full speed) is the related entry, because the symptom is a 429 and the tempting response is to retry rather than to find the miscount.

**Fix:**

```python
def utilisation(quota, rpm, usage):
    # uncached input + cache writes; cache reads excluded (the tables imply this)
    input_per_request = (usage.get("input_tokens", 0)
                         + usage.get("cache_creation_input_tokens", 0))
    inp = rpm * input_per_request
    out = rpm * usage.get("output_tokens", 0)
    return {"qpm": round(rpm / quota["qpm"] * 100, 1),
            "input_tpm": round(inp / quota["input_tpm"] * 100, 1),
            "output_tpm": round(out / quota["output_tpm"] * 100, 1)}
```

**Check that would have caught it:** a test with a usage dict that has only cache write tokens (for example `{"cache_creation_input_tokens": 10000}`) must give a non-zero `input_tpm`, and one with only cache read tokens must give 0. Also compare the script's number with the token counting API or the `token_count` metrics, because the console figure "might be inaccurate".

### Fault 5 — one cache minimum for every model

**Where:** `CACHE_MIN = 1024` and `cacheable(model_name, prefix_tokens)`, which ignores `model_name`.

**Why the symptom:** the minimum depends on the model: 512 tokens for the 5.5 models, 1,024 for Sonnet 5 and Sonnet 4.5 and 4.6 and Opus 4.8, 2,048 for Opus 4.7, 4,096 for Opus 4.6, Opus 4.5 and Haiku 4.5. With one number, a 2,000-token prefix on Haiku 4.5 is called cacheable (the real minimum is 4,096, so nothing is cached and no error is raised), and a 600-token prefix on Opus 5.5 is called not cacheable (the real minimum is 512, so it would cache).

**Matches:** common mistake 16 (expecting a cache hit on a short prompt).

**Fix:**

```python
CACHE_MIN = {
    "Opus 5.5": 512, "Sonnet 5.5": 512, "Haiku 5.5": 512,
    "Opus 4.8": 1024, "Sonnet 5": 1024, "Sonnet 4.6": 1024, "Sonnet 4.5": 1024,
    "Opus 4.7": 2048,
    "Opus 4.6": 4096, "Opus 4.5": 4096, "Haiku 4.5": 4096,
}

def cacheable(model_name, prefix_tokens):
    return prefix_tokens >= CACHE_MIN[model_name]
```

A name that is not in the table raises `KeyError`, which is what you want: a new model must be added after reading the page. The boundary (`>=`) is an assumption.

### Expected output after both fixes

```text
300 {'qpm': 12.0, 'input_tpm': 49.2, 'output_tpm': 6.0} binding: input_tpm
600 {'qpm': 24.0, 'input_tpm': 98.4, 'output_tpm': 12.0} binding: input_tpm
True
False
False
False
```

Work: counted input is 1,000 + 40,000 = 41,000 per request (the 20,000 cache reads are not counted). 300 x 41,000 = 12,300,000 of 25,000,000 is 49.2 percent; 600 x 41,000 = 24,600,000 is 98.4 percent. Opus 5.5 at 600 is above 512, so True. Haiku 4.5 at 2,000 is below 4,096. Opus 4.7 at 1,500 is below 2,048. Sonnet 5.5 at 400 is below 512.

**Check that would have caught fault 5:** a table-driven test, one row per model, with one prefix just below and one clearly above the minimum.
