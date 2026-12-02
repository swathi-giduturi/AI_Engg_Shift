# 15.2 Debug task — a route planner that looks right and is not

**Time:** 30 to 45 minutes. **Cost:** zero. The script has a dry-run mode that makes no network call and needs no account.

A teammate wrote `route_plan.py`, a small tool that prints what a Vertex run would use and warns about problems before anyone spends money. It runs without errors and its output looks reasonable. It has **3 faults**. Each one matches a common mistake from the lesson.

## The code

Save as `route_plan.py`.

```python
import os
import re
import sys

ROUTES = ("direct", "bedrock", "vertex")

_SHARED_GAPS = {
    "url_sources", "files_api", "code_execution", "web_fetch", "advisor",
    "agent_skills", "mcp_connector", "programmatic_tool_calling",
    "message_batches", "models_api", "admin_api", "compliance_api",
    "usage_cost_api", "managed_agents", "fallbacks",
}

UNSUPPORTED = {
    "direct": set(),
    "bedrock": _SHARED_GAPS | {"web_search"},
}
UNSUPPORTED["vertex"] = UNSUPPORTED["bedrock"]


def model_id_for(route, direct_id):
    if route == "direct":
        return direct_id
    if route == "vertex" and re.search(r"-\d{8}$", direct_id):
        return re.sub(r"-(\d{8})$", r"@\1", direct_id)
    return "anthropic." + direct_id


def endpoint_for_region(region):
    if region == "global":
        return {"type": "global", "host": "aiplatform.googleapis.com", "premium": 0}
    if region in ("us", "eu"):
        return {"type": "multi-region",
                "host": f"aiplatform.{region}.rep.googleapis.com", "premium": 10}
    return {"type": "regional",
            "host": f"{region}-aiplatform.googleapis.com", "premium": 10}


def preflight(route, region, features, newer_than_sonnet_4_6):
    problems = []
    for name in sorted(features):
        if name in UNSUPPORTED[route]:
            problems.append(f"{name} is not supported on {route}")
    if route == "vertex":
        endpoint = endpoint_for_region(region)
        if endpoint["type"] == "region" and newer_than_sonnet_4_6:
            problems.append("regional endpoints do not serve this model")
    return problems


def main(argv):
    route = argv[1]
    region = argv[2]
    model = argv[3]
    features = argv[4].split(",")
    newer = os.environ.get("NEWER_MODEL", "yes") == "yes"
    print("route:", route)
    print("model:", model_id_for(route, model))
    if route == "vertex":
        ep = endpoint_for_region(region)
        print(f"host: {ep['host']} ({ep['type']}, +{ep['premium']}%)")
    print("problems:", preflight(route, region, features, newer))


if __name__ == "__main__":
    main(sys.argv)
```

## How to run it

```bash
python route_plan.py vertex us-east5 claude-sonnet-5-5 tool_use,web_search
NEWER_MODEL=no python route_plan.py vertex us-east5 claude-haiku-4-5-20251001 tool_use
python route_plan.py bedrock us-east-1 claude-sonnet-5-5 tool_use,web_search
```

`claude-sonnet-5-5` is a model newer than Sonnet 4.6 (so `NEWER_MODEL` stays `yes`), and `claude-haiku-4-5-20251001` is older (so the second command sets `NEWER_MODEL=no`).

## Symptoms

1. Run the first command. The `model:` line shows `anthropic.claude-sonnet-5-5` for the Vertex route. The second command prints `claude-haiku-4-5@20251001`.

2. In the first command's output, the `host:` line says `(regional, +10%)`, the model is `claude-sonnet-5-5`, and `problems:` does not mention the endpoint at all.

3. In the first command, `problems:` says `web_search is not supported on vertex`. The third command prints the same message for Bedrock. A teammate who wants web search on Vertex has been told to give up.

Compare each observation with the lesson (section 3.6, 3.7, 3.8 and the common mistakes in section 8) and decide which are wrong. No live run was made, so any live error text you predict is unverified.

## Your task

1. Find the line behind each symptom.
2. Fix each one with the smallest change.
3. Re-run the three commands (with `NEWER_MODEL=no` for the Haiku one) and show the output you expect after the fix.
4. For each fault, name the lesson section (section 8, common mistake number) it matches, and add one line of code or one check that would have caught it.

Do not open `solution.md` until you have tried all three. The error text for each live failure is not in resources.md, so describe what you expect, and mark it as unverified.

---

## Part 2 — a capacity checker with 2 more faults (added 2026-11, deepening)

**Time:** 20 to 30 minutes. **Cost:** zero (offline). A teammate wrote `ops_check.py` to tell the team, before a launch, how close the planned traffic is to the Google quota and whether a long shared prompt will be cached. It runs without errors. It has **2 faults**, numbered 4 and 5. Each matches a common mistake from lesson section 8: fault 4 matches mistake 28 (a wrong count of input tokens against the input quota; the fact behind it is in section 3.13 and resources.md fact 49), and fault 5 matches mistake 16. For fault 4, use the rule the quota tables imply: the Input TPM limit counts uncached input tokens plus cache write tokens, and cache read tokens are not counted.

### The code

Save as `ops_check.py`.

```python
# Sonnet 5.5, global endpoint: example values from the lesson's quota table.
QUOTA = {"qpm": 2500, "input_tpm": 25_000_000, "output_tpm": 2_500_000}

# Per-request usage seen in a test: a large block is written to the cache on
# every request (the prefix changes each time), and a second block is read.
USAGE = {"input_tokens": 1000, "cache_read_input_tokens": 20000,
         "cache_creation_input_tokens": 40000, "output_tokens": 500}

CACHE_MIN = 1024  # minimum cacheable prompt length, tokens


def utilisation(quota, rpm, usage):
    inp = rpm * usage["input_tokens"]
    out = rpm * usage["output_tokens"]
    return {"qpm": round(rpm / quota["qpm"] * 100, 1),
            "input_tpm": round(inp / quota["input_tpm"] * 100, 1),
            "output_tpm": round(out / quota["output_tpm"] * 100, 1)}


def cacheable(model_name, prefix_tokens):
    return prefix_tokens >= CACHE_MIN


for rpm in (300, 600):
    u = utilisation(QUOTA, rpm, USAGE)
    print(rpm, u, "binding:", max(u, key=u.get))

print(cacheable("Opus 5.5", 600))
print(cacheable("Haiku 4.5", 2000))
print(cacheable("Opus 4.7", 1500))
print(cacheable("Sonnet 5.5", 400))
```

### How to run it

```bash
python ops_check.py
```

### Symptoms

4. The script prints `300 {'qpm': 12.0, 'input_tpm': 1.2, 'output_tpm': 6.0} binding: qpm` and `600 {'qpm': 24.0, 'input_tpm': 2.4, 'output_tpm': 12.0} binding: qpm`, so the team calls 600 requests a minute "about a quarter of the quota". In the load test at 600 requests a minute, the service gets some throttled responses during bursts ("Resource exhausted, please try again later") although the script said at most 24 percent was used. When you add up the usage fields of one request by hand, the tokens that the quota table's "uncached and cache write" label says are counted come to far more input tokens per minute than the script reports. (A teammate suggests adding every input field, including cache reads, to be safe. Check that against the table label before you do.)

5. The four `cacheable` lines print `False`, `True`, `True`, `False`. In production, requests to Haiku 4.5 with a 2,000-token shared prefix show `cache_creation_input_tokens` and `cache_read_input_tokens` both at 0 and no error, yet the script says the prefix is cacheable. A teammate also notes that the 600-token prefix on Opus 5.5 is marked as not cacheable, although the lesson says this model caches from a shorter prompt.

### Your task

1. Find the line behind each symptom.
2. Fix each with the smallest change.
3. Run the script again and show the output you expect (the five symptom lines should change; work them out by hand from the lesson's tables and say which numbers you used).
4. For each fault, name the section 8 common mistake it matches (28 for fault 4, 16 for fault 5), and the section 3 sub-section that holds the fact, and add one test or check that would have caught it.
