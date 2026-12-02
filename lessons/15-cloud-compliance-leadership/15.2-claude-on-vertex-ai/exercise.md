# 15.2 Exercise — a route kit and a one-page comparison

**Time:** about 2 to 3 hours.

**Cost:** zero. This exercise runs fully offline with fake clients. No Google Cloud account, no API key and no network are needed. (Part C is optional and is the only part that can cost money.)

**Code quality target:** a learning prototype with the habits of production code (validation, clear errors, no secrets in code).

## The task

Your 2.2 loop now runs on three routes. In the lab you chose the route with an `if` chain and wrote values into the code. Build the small, tested module that a real team would put in front of the loop, and then write the comparison page.

**Part A.** Write `route_kit.py` from a blank file.
**Part B.** Write `comparison.md`, a one-page comparison of the three routes.
**Part C (optional, paid).** Point your 2.2 loop at `make_client_and_model` and run it on Vertex.
**Part D (added 2026-11, deepening, offline).** Write `ops_kit.py`: credentials, capacity, batch, caching and audit checks for the Vertex route.

Everything you need is in `lesson.md` and `resources.md`.

## Part A — `route_kit.py`

Write these seven things. The checks in `check_routes.py` (below) call them by these exact names.

1. **`ROUTES`**: the tuple `("direct", "bedrock", "vertex")`.

2. **`load_settings(env)`**: `env` is a plain dict (so you can test it; callers pass `os.environ`). Read these names:
   - `ROUTE` (required; must be one of `ROUTES`)
   - `CLAUDE_MODEL` (default `"claude-sonnet-5-5"`)
   - `GCP_PROJECT_ID` (required only when the route is `vertex`)
   - `GCP_REGION` (default `"global"`)
   - `AWS_REGION` (default `"us-east-1"`)

   Return a dict with the keys `route`, `model`, `gcp_project`, `gcp_region`, `aws_region`. Treat a value that is empty or only spaces as missing. Raise `ValueError` for a bad or missing `ROUTE`, and for a missing project on the Vertex route; the message must name the variable. These are this exercise's own variable names. Do not read `ANTHROPIC_API_KEY` here: the SDK reads it itself on the direct route.

3. **`model_id_for(route, direct_id)`**: turn a direct-API model ID into the form each route wants.
   - direct: unchanged.
   - bedrock: add the `anthropic.` prefix. (Test this with plain IDs only.)
   - vertex: the plain ID stays as it is. An ID that ends in `-` followed by 8 digits (a snapshot date) gets an `@` before the date instead of the hyphen. This 8-digit rule is the exercise's simplification of "models earlier than 4.6 use `@`".
   - Raise `ValueError` for an empty ID or an unknown route.

4. **`endpoint_for_region(region)`**: return a dict with `type`, `host` and `premium_percent`, using the lesson's endpoint table.
   - `"global"`: type `"global"`, host `aiplatform.googleapis.com`, premium 0.
   - `"us"` or `"eu"`: type `"multi-region"`, host `aiplatform.us.rep.googleapis.com` (or `.eu.`), premium 10.
   - anything else: type `"regional"`, host `{region}-aiplatform.googleapis.com`, premium 10.
   - Raise `ValueError` for an empty region.
   - The premium applies only to Claude 4.5 and later models; put that in a comment.

5. **`unsupported_features(route, features)`**: `features` is a list of feature names. Return the sorted list of those the route does not support. Use these names and nothing else: `messages_api`, `tool_use`, `web_search`, `url_sources`, `files_api`, `code_execution`, `web_fetch`, `advisor`, `agent_skills`, `mcp_connector`, `programmatic_tool_calling`, `message_batches`, `models_api`, `admin_api`, `compliance_api`, `usage_cost_api`, `managed_agents`, `fallbacks`. Build the two tables from the lesson's lists, line by line, for Bedrock and for Vertex. For `direct`, return an empty list (the lesson infers this from the cloud pages; say so in a comment). Raise `ValueError` for a name not in the list above, so a typo cannot pass silently.

6. **`make_client_and_model(settings, factories=None)`** returns `(client, model_id)`.
   - `factories` maps a route name to a callable that builds a client. When it is `None`, use the real ones: `anthropic.Anthropic`, `AnthropicBedrockMantle`, `AnthropicVertex`. Import them inside the function, so that importing `route_kit` works with no cloud extras installed.
   - Call the direct factory with no arguments, the Bedrock one with `aws_region=...`, the Vertex one with `project_id=...` and `region=...`.
   - Validate the Vertex region with `endpoint_for_region` before calling the factory.
   - The model comes from `model_id_for(route, settings["model"])`.

7. **`preflight(settings, features, newer_than_sonnet_4_6)`** returns a list of problem strings (empty means fine). One string per unsupported feature, each containing the feature name. On the Vertex route, if the endpoint type is regional and `newer_than_sonnet_4_6` is true, add one string containing the word `regional`. Make no network call.

## Constraints

- No secret, key, token or real project ID in any file. Values come from `env`.
- No `print` of settings inside `route_kit.py`.
- Error messages say what is wrong and which variable or value caused it.
- Do not call the network anywhere in Part A.
- Do not use a framework or any package other than `anthropic` (and only inside `make_client_and_model`).

## How to check Part A

Create `check_routes.py` next to your file and run `python check_routes.py`. It prints one line per check and ends with a summary. Every line must say `PASS`.

```python
import sys
import route_kit as rk

results = []

def check(label, fn):
    try:
        ok = bool(fn())
    except Exception as exc:
        ok = False
        label += f"  (raised {type(exc).__name__}: {exc})"
    print(("PASS " if ok else "FAIL ") + label)
    results.append(ok)

def raises(fn, text=None):
    try:
        fn()
    except ValueError as exc:
        return text is None or text in str(exc)
    return False

class FakeFactory:
    def __init__(self, name):
        self.name, self.calls = name, []
    def __call__(self, *args, **kwargs):
        self.calls.append((args, kwargs))
        return ("client", self.name, kwargs)

# --- load_settings
v = {"ROUTE": "vertex", "GCP_PROJECT_ID": "demo-project"}
s = rk.load_settings(v)
check("1a vertex settings", lambda: s["route"] == "vertex" and s["gcp_project"] == "demo-project")
check("1b defaults", lambda: s["model"] == "claude-sonnet-5-5" and s["gcp_region"] == "global" and s["aws_region"] == "us-east-1")
check("1c missing ROUTE", lambda: raises(lambda: rk.load_settings({}), "ROUTE"))
check("1d bad ROUTE", lambda: raises(lambda: rk.load_settings({"ROUTE": "azure"}), "ROUTE"))
check("1e vertex needs project", lambda: raises(lambda: rk.load_settings({"ROUTE": "vertex"}), "GCP_PROJECT_ID"))
check("1f blank project is missing", lambda: raises(lambda: rk.load_settings({"ROUTE": "vertex", "GCP_PROJECT_ID": "   "}), "GCP_PROJECT_ID"))
check("1g direct needs no project", lambda: rk.load_settings({"ROUTE": "direct"})["gcp_project"] is None)
fake_env = {"ROUTE": "direct", "ANTHROPIC_API_KEY": "not-a-real-key-synthetic"}
check("1h key never copied into settings", lambda: "not-a-real-key-synthetic" not in str(rk.load_settings(fake_env)))

# --- model_id_for
check("2a direct unchanged", lambda: rk.model_id_for("direct", "claude-sonnet-5-5") == "claude-sonnet-5-5")
check("2b bedrock prefix", lambda: rk.model_id_for("bedrock", "claude-opus-5-5") == "anthropic.claude-opus-5-5")
check("2c vertex plain", lambda: rk.model_id_for("vertex", "claude-sonnet-5-5") == "claude-sonnet-5-5")
check("2d vertex dated", lambda: rk.model_id_for("vertex", "claude-haiku-4-5-20251001") == "claude-haiku-4-5@20251001")
check("2e empty id", lambda: raises(lambda: rk.model_id_for("vertex", "")))
check("2f unknown route", lambda: raises(lambda: rk.model_id_for("azure", "claude-sonnet-5-5")))

# --- endpoint_for_region
g = rk.endpoint_for_region("global")
check("3a global", lambda: g == {"type": "global", "host": "aiplatform.googleapis.com", "premium_percent": 0})
check("3b us", lambda: rk.endpoint_for_region("us") == {"type": "multi-region", "host": "aiplatform.us.rep.googleapis.com", "premium_percent": 10})
check("3c eu host", lambda: rk.endpoint_for_region("eu")["host"] == "aiplatform.eu.rep.googleapis.com")
check("3d regional", lambda: rk.endpoint_for_region("us-east5") == {"type": "regional", "host": "us-east5-aiplatform.googleapis.com", "premium_percent": 10})
check("3e empty region", lambda: raises(lambda: rk.endpoint_for_region("")))

# --- unsupported_features
check("4a vertex supports web_search", lambda: rk.unsupported_features("vertex", ["web_search"]) == [])
check("4b bedrock lacks web_search", lambda: rk.unsupported_features("bedrock", ["web_search"]) == ["web_search"])
check("4c vertex gaps sorted", lambda: rk.unsupported_features("vertex", ["files_api", "tool_use", "fallbacks", "advisor"]) == ["advisor", "fallbacks", "files_api"])
check("4d bedrock same gaps plus web_search", lambda: rk.unsupported_features("bedrock", ["mcp_connector", "web_search", "managed_agents"]) == ["managed_agents", "mcp_connector", "web_search"])
check("4e direct none", lambda: rk.unsupported_features("direct", ["files_api", "web_fetch"]) == [])
check("4f tool_use ok everywhere", lambda: all(rk.unsupported_features(r, ["tool_use", "messages_api"]) == [] for r in rk.ROUTES))
check("4g typo rejected", lambda: raises(lambda: rk.unsupported_features("vertex", ["file_api"]), "file_api"))

# --- make_client_and_model
def build(route_env, extra=None):
    f = {r: FakeFactory(r) for r in rk.ROUTES}
    st = rk.load_settings({**route_env, **(extra or {})})
    return rk.make_client_and_model(st, f), f

(cm, f) = build({"ROUTE": "vertex", "GCP_PROJECT_ID": "demo-project"})
check("5a vertex client args", lambda: cm[0] == ("client", "vertex", {"project_id": "demo-project", "region": "global"}))
check("5b vertex model", lambda: cm[1] == "claude-sonnet-5-5")
check("5c only vertex factory called", lambda: len(f["vertex"].calls) == 1 and not f["direct"].calls and not f["bedrock"].calls)
(cm, f) = build({"ROUTE": "bedrock"})
check("5d bedrock client args and model", lambda: cm[0][2] == {"aws_region": "us-east-1"} and cm[1] == "anthropic.claude-sonnet-5-5")
(cm, f) = build({"ROUTE": "direct"})
check("5e direct called with no args", lambda: f["direct"].calls == [((), {})])
(cm, f) = build({"ROUTE": "vertex", "GCP_PROJECT_ID": "p", "CLAUDE_MODEL": "claude-haiku-4-5-20251001"})
check("5f dated model converted", lambda: cm[1] == "claude-haiku-4-5@20251001")
bad = rk.load_settings({"ROUTE": "vertex", "GCP_PROJECT_ID": "p"})
bad["gcp_region"] = ""
ff = {r: FakeFactory(r) for r in rk.ROUTES}
check("5g blank region rejected before the factory runs", lambda: raises(lambda: rk.make_client_and_model(bad, ff)) and not ff["vertex"].calls)

# --- preflight
vr = rk.load_settings({"ROUTE": "vertex", "GCP_PROJECT_ID": "p", "GCP_REGION": "us-east5"})
p = rk.preflight(vr, ["tool_use", "files_api"], True)
check("6a feature and regional problems", lambda: len(p) == 2 and any("files_api" in x for x in p) and any("regional" in x for x in p))
check("6b regional ok for older model", lambda: len(rk.preflight(vr, ["tool_use"], False)) == 0)
vg = rk.load_settings({"ROUTE": "vertex", "GCP_PROJECT_ID": "p"})
check("6c global with new model is fine", lambda: rk.preflight(vg, ["tool_use", "web_search"], True) == [])
bd = rk.load_settings({"ROUTE": "bedrock", "GCP_REGION": "us-east5"})
check("6d bedrock web_search flagged, no region rule", lambda: len(rk.preflight(bd, ["web_search"], True)) == 1)
check("6e direct clean", lambda: rk.preflight(rk.load_settings({"ROUTE": "direct"}), ["web_fetch"], True) == [])

print(f"\n{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

You must write the code so these pass. Do not edit the checks to make them pass.

## Part B — `comparison.md`

Write a one-page comparison of the three routes (about 400 to 600 words, one screen of table plus a few lines). It must contain:

1. A table with a column for each route (direct, Bedrock, Vertex) and one row for each of these eight items: client class, auth, model ID form, region or data residency, billing, who owns quotas, unsupported features, logging.
2. A source tag in every cell: the page name from `resources.md` (for the direct column, the "Claude API overview" and "Rate limits" pages, resources.md facts 25 to 28), or "2.2 lesson", or "15.1 notes", or "not in resources.md, check docs". Do not fill a cell from memory. Where resources.md has no fact, say so. Every direct-column cell except possibly region and residency can be filled from facts 25 to 28; if a cell is still empty, say so and say which page you would read to fill it.
3. A short "what changes in my loop" list: client construction, model string, unsupported features. Use your own lab count of changed lines.
4. A "pick the route" section: one situation for each route, and one situation where Vertex is the wrong choice.
5. A "not verified" list: two or three things you could not confirm (for example whether forced `tool_choice` works on Vertex, Claude-specific data retention on Vertex, or Google's and Anthropic's per-token pricing; not the Vertex client's environment variable names, which resources.md fact 32 gives from the SDK source).

How to check Part B: grade it with `rubric.md`. Every cell has a source tag; no cell claims more than its source says; Vertex and Bedrock unsupported lists are compared line by line (web search is the difference). Where the lesson only infers something (for example, the direct route having the features the clouds lack), the cell says "inferred".

## Part C (optional, paid) — a live run

If you did the lab on a real project: change your 2.2 loop file to import `load_settings` and `make_client_and_model` from `route_kit`, set `ROUTE=vertex` and the two Google variables, and run the calendar task once. Cost: about 2 to 4 small requests on your Google Cloud bill. Delete the project afterwards.

Check: the loop file contains no project ID and no `if route ==` chain.

## Part D — `ops_kit.py`: production checks for the Vertex route (added 2026-11, deepening)

**Time:** about 90 minutes. **Cost:** zero. Offline, standard library only (`json` and `math` are enough). Part D is separate from Parts A to C and does not use `route_kit.py`.

The lab's steps 12 to 17 showed identity, retry, batch, caching, quota and policy rules as copy-and-run code. Here you write different functions from a blank file, using the same lesson sections (3.10 to 3.15). Write these five. `check_ops.py` (below) calls them by these exact names.

1. **`resolve_credentials(env, adc_file_exists, on_gcp, production=False)`** returns a dict `{"source": ..., "warnings": [...]}`.
   - Follow Google's ADC order (lesson 3.10). `source` is `"env:GOOGLE_APPLICATION_CREDENTIALS"` if that variable is set to a non-blank value, else `"gcloud-adc-file"` if `adc_file_exists`, else `"attached-service-account"` if `on_gcp`.
   - Treating a blank value as unset is this exercise's simplification.
   - If none applies, raise `ValueError` with a message containing the word `credentials` and naming the three ways to get one.
   - When `production` is true, add exactly one warning if the source is the env variable (it may be a key file: tell the reader to prefer an attached service account) or the gcloud file (a personal login). The attached service account gets no warning. When `production` is false there are no warnings.

2. **`max_safe_rpm(quota, per_request, headroom=0.8)`** returns the largest whole number of requests per minute that keeps all three limits at or below `headroom` of the quota.
   - `quota` has `qpm`, `input_tpm`, `output_tpm`. `per_request` may have `input_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`, `output_tokens` (any may be missing, meaning 0).
   - Input tokens for the quota are the uncached input tokens plus the cache write tokens. Cache read tokens are not counted. Google's quota tables label the limit "uncached and cache write", which implies this (resources.md fact 49; the rule is read from the table label, not stated as a sentence). Put that in a comment.
   - Skip a token limit when that kind of token is 0 per request. Round down with `math.floor`.
   - Raise `ValueError` unless `0 < headroom <= 1`.

3. **`batch_jsonl(prompts, max_tokens=50)`** returns one string: one JSON object per line, no trailing newline.
   - Record `n` (from 1) has `custom_id` `"request-n"` and a `request` holding `messages` (one user turn), `anthropic_version` set to `"vertex-2023-10-16"`, and `max_tokens`.
   - There must be no `model` key anywhere in the request.
   - Raise `ValueError` for an empty list, a blank or non-string prompt (name its position), or `max_tokens` below 1.

4. **`cache_plan(model_name, prefix_tokens, ttl="5m")`** returns `{"cacheable": bool, "minimum": int, "write_multiplier": float}`.
   - Use the minimum-length table in lesson 3.11, keyed by names such as `"Opus 5.5"`, `"Sonnet 5"`, `"Haiku 4.5"`.
   - `write_multiplier` is 1.25 for `"5m"` and 2.0 for `"1h"`.
   - A prefix at or above the minimum is cacheable (the boundary is not stated on the page; say so in a comment).
   - Raise `ValueError` for an unknown model name or a TTL that is not `"5m"` or `"1h"`.

5. **`audit_design(need_caller_log, need_prompt_log, uses_vpc_sc)`** returns `{"steps": [...], "conflicts": [...], "untested": [...]}` (lesson 3.14 and 3.15).
   - If `need_caller_log`: a step containing `Data Access` and `aiplatform.googleapis.com`.
   - If `need_prompt_log`: a step containing `request-response logging` and `setPublisherModelConfig` (the permission to restrict).
   - If `need_prompt_log` and `uses_vpc_sc`: one conflict containing `VPC Service Controls`.
   - If `uses_vpc_sc`: one `untested` item containing `rawPredict` (no page confirms Claude calls work inside a perimeter).

### Constraints for Part D

- No network, no clock, no randomness, no environment reads (`env` is a parameter).
- Every error message says what is wrong and which value caused it.
- Keep the tables (minimums, multipliers) as data at the top of the file.
- No real project ID, key or token anywhere.

### How to check Part D

Save as `check_ops.py` next to `ops_kit.py` and run `python check_ops.py`. Every line must say `PASS`. Do not edit the checks.

```python
import json
import sys
import ops_kit as ops

results = []


def check(label, fn):
    try:
        passed = bool(fn())
    except Exception as exc:
        passed = False
        label += f"  (raised {type(exc).__name__}: {exc})"
    print(("PASS " if passed else "FAIL ") + label)
    results.append(passed)


def raises(fn, text=None):
    try:
        fn()
    except ValueError as exc:
        return text is None or text in str(exc)
    return False


KEY = {"GOOGLE_APPLICATION_CREDENTIALS": "/x.json"}
rc = ops.resolve_credentials
check("D1a env var wins", lambda: rc(KEY, True, True)["source"] == "env:GOOGLE_APPLICATION_CREDENTIALS")
check("D1b gcloud file next", lambda: rc({}, True, True)["source"] == "gcloud-adc-file")
check("D1c attached account last", lambda: rc({}, False, True) == {"source": "attached-service-account", "warnings": []})
check("D1d nothing found raises", lambda: raises(lambda: rc({}, False, False), "credentials"))
check("D1e blank env var ignored", lambda: rc({"GOOGLE_APPLICATION_CREDENTIALS": "  "}, False, True)["source"] == "attached-service-account")
check("D1f key file in production warns once", lambda: len(rc(KEY, False, True, production=True)["warnings"]) == 1)
check("D1g personal login in production warns once", lambda: len(rc({}, True, False, production=True)["warnings"]) == 1)
check("D1h attached account in production is clean", lambda: rc({}, False, True, production=True)["warnings"] == [])
check("D1i laptop use is clean", lambda: rc(KEY, True, False)["warnings"] == [])

SONNET = {"qpm": 2500, "input_tpm": 25_000_000, "output_tpm": 2_500_000}
HAIKU = {"qpm": 2500, "input_tpm": 2_500_000, "output_tpm": 250_000}
cached = {"input_tokens": 1000, "cache_creation_input_tokens": 40000, "output_tokens": 500}
read_only = {"input_tokens": 1000, "cache_read_input_tokens": 40000, "output_tokens": 500}
check("D2a cache writes count as input", lambda: ops.max_safe_rpm(SONNET, cached) == 487)
check("D2b small requests: qpm binds", lambda: ops.max_safe_rpm(SONNET, {"input_tokens": 100, "output_tokens": 50}) == 2000)
check("D2c headroom 1.0", lambda: ops.max_safe_rpm(SONNET, cached, headroom=1.0) == 609)
check("D2d output binds", lambda: ops.max_safe_rpm(HAIKU, {"input_tokens": 2000, "output_tokens": 1000}) == 200)
check("D2e no tokens at all: qpm only", lambda: ops.max_safe_rpm(SONNET, {}) == 2000)
check("D2f bad headroom", lambda: raises(lambda: ops.max_safe_rpm(SONNET, cached, headroom=0)) and raises(lambda: ops.max_safe_rpm(SONNET, cached, headroom=1.5)))
check("D2g cache reads are not counted", lambda: ops.max_safe_rpm(SONNET, read_only) == 2000)

out = ops.batch_jsonl(["Hello!", "line one\nline two", "third"])
lines = out.split("\n")
recs = [json.loads(x) for x in lines]
check("D3a one line per prompt", lambda: len(lines) == 3)
check("D3b ids", lambda: [r["custom_id"] for r in recs] == ["request-1", "request-2", "request-3"])
check("D3c first record", lambda: recs[0] == {"custom_id": "request-1", "request": {"messages": [{"role": "user", "content": "Hello!"}], "anthropic_version": "vertex-2023-10-16", "max_tokens": 50}})
check("D3d no model key", lambda: all("model" not in r["request"] for r in recs))
check("D3e newline survives", lambda: recs[1]["request"]["messages"][0]["content"] == "line one\nline two")
check("D3f max_tokens passes through", lambda: json.loads(ops.batch_jsonl(["a"], max_tokens=7))["request"]["max_tokens"] == 7)
check("D3g empty list", lambda: raises(lambda: ops.batch_jsonl([])))
check("D3h blank prompt names position", lambda: raises(lambda: ops.batch_jsonl(["ok", "  "]), "2"))
check("D3i bad max_tokens", lambda: raises(lambda: ops.batch_jsonl(["a"], max_tokens=0)))

cp = ops.cache_plan
check("D4a Opus 5.5 600 tokens", lambda: cp("Opus 5.5", 600) == {"cacheable": True, "minimum": 512, "write_multiplier": 1.25})
check("D4b Haiku 4.5 2000 tokens", lambda: cp("Haiku 4.5", 2000)["cacheable"] is False and cp("Haiku 4.5", 2000)["minimum"] == 4096)
check("D4c Opus 4.7", lambda: cp("Opus 4.7", 3000)["cacheable"] and cp("Opus 4.7", 1500)["minimum"] == 2048 and not cp("Opus 4.7", 1500)["cacheable"])
check("D4d Sonnet 5 one hour", lambda: cp("Sonnet 5", 1500, "1h") == {"cacheable": True, "minimum": 1024, "write_multiplier": 2.0})
check("D4e unknown model", lambda: raises(lambda: cp("Opus 9", 5000), "Opus 9"))
check("D4f bad ttl", lambda: raises(lambda: cp("Opus 5.5", 5000, "10m"), "10m"))

ad = ops.audit_design
check("D5a caller log only", lambda: any("Data Access" in s and "aiplatform.googleapis.com" in s for s in ad(True, False, False)["steps"]) and ad(True, False, False)["conflicts"] == [] and ad(True, False, False)["untested"] == [])
check("D5b prompt log only", lambda: any("request-response logging" in s and "setPublisherModelConfig" in s for s in ad(False, True, False)["steps"]))
check("D5c prompt log with VPC-SC conflicts", lambda: len(ad(False, True, True)["conflicts"]) == 1 and "VPC Service Controls" in ad(False, True, True)["conflicts"][0])
check("D5d VPC-SC is untested for rawPredict", lambda: len(ad(False, False, True)["untested"]) == 1 and "rawPredict" in ad(False, False, True)["untested"][0] and ad(False, False, True)["conflicts"] == [])
check("D5e nothing needed", lambda: ad(False, False, False) == {"steps": [], "conflicts": [], "untested": []})

print(f"\n{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

Part D is graded with the added items in `rubric.md`.
