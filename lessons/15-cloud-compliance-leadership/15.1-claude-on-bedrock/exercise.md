Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check script below (`check_exercise.py`) and the outputs stated for it.

# 15.1 Solo exercise — a Bedrock pre-flight module

Build this from a blank file. Do not copy your lab files. Do not open `solution.md` until your file passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 75 minutes.

**Cost.** Everything here is offline and free. No AWS account, no key and no network are needed. The lab's real calls are not repeated here.

**Before you start.** You need Python 3.10 or later. You do not need the `anthropic` package: the check passes a fake client class in.

---

## Goal

Before a team moves an agent to Bedrock, they want a small pre-flight module that catches the common mistakes from this lesson, without a model call. You will write that module as plain functions. All data is synthetic. Nothing in it reads real credentials, and none of its outputs may contain a secret value.

---

## Requirements

Create `bedrock_preflight.py`. It must expose these names, because the check script imports them.

### R1. `resolve_credentials(env)`

`env` is a dictionary, like `os.environ`. Return which credential source the mantle client would use, as a string.

- If `AWS_BEARER_TOKEN_BEDROCK` is set and not empty, return `"bearer_token"`. This wins even when AWS keys are also present.
- Otherwise, if both `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set and not empty, return `"aws_credential_chain"`.
- Otherwise raise `ValueError`. The message must say what is missing and what to set. If `ANTHROPIC_API_KEY` is set, the message must also say that the Bedrock clients do not use it.
- No message may contain the value of any environment variable.

### R2. `resolve_region(explicit, env)`

Return a Region string. Order: `explicit` if it is not `None`, then `AWS_REGION`, then `AWS_DEFAULT_REGION`. Empty strings count as not set. If none is found, raise `ValueError` with a message that says what to set.

### R3. `to_mantle_model_id(model_id)`

Turn a direct-API model ID into a mantle model ID.

- `"claude-sonnet-5-5"` becomes `"anthropic.claude-sonnet-5-5"`.
- An ID that already starts with `anthropic.` is returned unchanged.
- An empty ID raises `ValueError`.
- An ID that starts with one of the runtime-route geography prefixes `global.`, `us.`, `eu.`, `jp.` or `apac.` raises `ValueError`. The message says it looks like a `bedrock-runtime` inference profile ID and does not belong with the mantle client.

### R4. `audit_features(used)`

`used` is a list of feature names that an agent relies on. Return a list of findings, one per feature that is **not supported** on Bedrock (mantle), in the same order as `used`. Each finding is a dictionary with the keys `"feature"` and `"action"`. `"action"` is a short non-empty string that says what to do about it.

- Supported names, which give no finding: `messages_api`, `prompt_caching`, `thinking`, `client_tools`, `citations`, `structured_outputs`.
- Unsupported names, which give a finding: `url_sources`, `files_api`, `code_execution`, `web_search`, `web_fetch`, `advisor`, `agent_skills`, `mcp_connector`, `programmatic_tool_calling`, `message_batches`, `models_api`, `admin_api`, `compliance_api`, `usage_and_cost_api`, `managed_agents`, `fallbacks_parameter`.
- A name in neither list raises `ValueError`. Do not guess.
- The action for `fallbacks_parameter` must mention the client-side fallback pattern. The action for `web_search` and `web_fetch` must say to redesign them as a client tool that your own code runs.

### R5. `is_allowed(statements, action, resource, bearer_token_type=None)`

A small model of the IAM rules from 13.6. It is **not** real IAM and the resource strings are synthetic, not real ARNs.

`statements` is a list of dictionaries with the keys `"effect"` (`"Allow"` or `"Deny"`), `"actions"` (a list of strings), `"resources"` (a list of strings, where `"*"` matches any resource) and optionally `"condition"`, a dictionary like `{"bearer_token_type": "LONG_TERM"}`.

- A statement applies to a request if the action is in its `actions`, the resource matches, and its condition (when present) equals the request's `bearer_token_type`.
- Everything is denied unless an applicable `Allow` exists.
- An applicable `Deny` always wins over an `Allow`.
- Return `True` or `False`.

### R6. `build_client(env, client_cls, explicit_region=None)`

Return `client_cls(aws_region=<region>)`.

- Call `resolve_credentials` first, then `resolve_region`. Both may raise, and when they do `client_cls` must not be called.
- Pass only `aws_region`. Do not pass a token or a key to the client. The SDK finds credentials itself.

---

## Constraints

- Only the Python standard library.
- Never read or print a real secret. Functions take an `env` dictionary, so you do not need `os.environ` inside them.
- No function may include an environment variable's value in an exception message or a return value.
- No network calls. No files.
- Use the facts in `lesson.md`. If a fact is not there, do not add it.

---

## How to check it works

Copy this into the same folder as `check_exercise.py`.

```python
"""Offline checks for bedrock_preflight.py. No network, no cost."""
import bedrock_preflight as bp


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def error_of(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except Exception as exc:  # noqa: BLE001
        return exc
    return None


# --- R1 credentials ---
check("1a bearer token wins over keys",
      bp.resolve_credentials({"AWS_BEARER_TOKEN_BEDROCK": "tok-abc",
                              "AWS_ACCESS_KEY_ID": "id-1",
                              "AWS_SECRET_ACCESS_KEY": "secret-1"}) == "bearer_token")
check("1b keys alone give the credential chain",
      bp.resolve_credentials({"AWS_ACCESS_KEY_ID": "id-1",
                              "AWS_SECRET_ACCESS_KEY": "secret-1"}) == "aws_credential_chain")
check("1c an empty bearer token is ignored",
      bp.resolve_credentials({"AWS_BEARER_TOKEN_BEDROCK": "",
                              "AWS_ACCESS_KEY_ID": "id-1",
                              "AWS_SECRET_ACCESS_KEY": "secret-1"}) == "aws_credential_chain")
err = error_of(bp.resolve_credentials, {"ANTHROPIC_API_KEY": "sk-synthetic-999"})
check("1d only ANTHROPIC_API_KEY raises ValueError",
      isinstance(err, ValueError))
check("1e that message says ANTHROPIC_API_KEY is not used and leaks no value",
      err is not None and "ANTHROPIC_API_KEY" in str(err) and "sk-synthetic-999" not in str(err))
err = error_of(bp.resolve_credentials, {"AWS_ACCESS_KEY_ID": "idonly-123"})
check("1f a key ID without a secret raises and leaks nothing",
      isinstance(err, ValueError) and "idonly-123" not in str(err))
check("1g no credentials raises ValueError",
      isinstance(error_of(bp.resolve_credentials, {}), ValueError))

# --- R2 region ---
check("2a explicit region wins",
      bp.resolve_region("eu-west-1", {"AWS_REGION": "us-east-1"}) == "eu-west-1")
check("2b AWS_REGION beats AWS_DEFAULT_REGION",
      bp.resolve_region(None, {"AWS_REGION": "us-west-2",
                               "AWS_DEFAULT_REGION": "us-east-1"}) == "us-west-2")
check("2c AWS_DEFAULT_REGION is the last resort",
      bp.resolve_region(None, {"AWS_DEFAULT_REGION": "ap-northeast-1"}) == "ap-northeast-1")
check("2d empty strings count as not set",
      bp.resolve_region(None, {"AWS_REGION": "", "AWS_DEFAULT_REGION": "us-east-1"}) == "us-east-1")
err = error_of(bp.resolve_region, None, {})
check("2e no region raises ValueError with a useful message",
      isinstance(err, ValueError) and "AWS_REGION" in str(err))

# --- R3 model ID ---
check("3a prefix added",
      bp.to_mantle_model_id("claude-sonnet-5-5") == "anthropic.claude-sonnet-5-5")
check("3b already prefixed is unchanged",
      bp.to_mantle_model_id("anthropic.claude-sonnet-5") == "anthropic.claude-sonnet-5")
check("3c empty ID raises ValueError",
      isinstance(error_of(bp.to_mantle_model_id, ""), ValueError))
for bad in ["us.anthropic.claude-sonnet-5", "global.anthropic.claude-sonnet-5",
            "eu.anthropic.claude-sonnet-5", "jp.anthropic.claude-sonnet-5",
            "apac.anthropic.claude-sonnet-5"]:
    check(f"3d runtime profile ID rejected: {bad}",
          isinstance(error_of(bp.to_mantle_model_id, bad), ValueError))

# --- R4 feature audit ---
check("4a supported features give no findings",
      bp.audit_features(["client_tools", "prompt_caching", "thinking"]) == [])
found = bp.audit_features(["client_tools", "web_search", "files_api", "message_batches"])
check("4b three findings, in order",
      [f["feature"] for f in found] == ["web_search", "files_api", "message_batches"])
check("4c every finding has a non-empty action",
      all(isinstance(f["action"], str) and f["action"].strip() for f in found))
check("4d web_search action says client tool",
      "client tool" in found[0]["action"].lower())
fb = bp.audit_features(["fallbacks_parameter"])
check("4e fallbacks action mentions the client-side pattern",
      len(fb) == 1 and "client-side" in fb[0]["action"].lower())
check("4f unknown feature raises ValueError",
      isinstance(error_of(bp.audit_features, ["telepathy"]), ValueError))
all_bad = ["url_sources", "files_api", "code_execution", "web_search", "web_fetch", "advisor",
           "agent_skills", "mcp_connector", "programmatic_tool_calling", "message_batches",
           "models_api", "admin_api", "compliance_api", "usage_and_cost_api",
           "managed_agents", "fallbacks_parameter"]
check("4g all sixteen unsupported names give a finding",
      len(bp.audit_features(all_bad)) == 16)

# --- R5 permissions ---
CREATE = "bedrock-mantle:CreateInference"
TOKEN = "bedrock-mantle:CallWithBearerToken"
POLICY = [
    {"effect": "Allow", "actions": [CREATE], "resources": ["model:anthropic.claude-sonnet-5"]},
    {"effect": "Allow", "actions": [TOKEN], "resources": ["*"]},
    {"effect": "Deny", "actions": [TOKEN], "resources": ["*"],
     "condition": {"bearer_token_type": "LONG_TERM"}},
]
check("5a the allowed model is allowed",
      bp.is_allowed(POLICY, CREATE, "model:anthropic.claude-sonnet-5") is True)
check("5b a second model is denied by default",
      bp.is_allowed(POLICY, CREATE, "model:anthropic.claude-haiku-4-5") is False)
check("5c an empty policy denies everything",
      bp.is_allowed([], CREATE, "model:anthropic.claude-sonnet-5") is False)
check("5d a short-term bearer token is allowed",
      bp.is_allowed(POLICY, TOKEN, "*", bearer_token_type="SHORT_TERM") is True)
check("5e a long-term bearer token is denied: explicit deny beats allow",
      bp.is_allowed(POLICY, TOKEN, "*", bearer_token_type="LONG_TERM") is False)
check("5f the other endpoint's action is not covered",
      bp.is_allowed(POLICY, "bedrock:InvokeModel", "model:anthropic.claude-sonnet-5") is False)

# --- R6 build_client ---
class FakeClient:
    created = []

    def __init__(self, **kwargs):
        FakeClient.created.append(kwargs)


env = {"AWS_REGION": "us-east-1", "AWS_BEARER_TOKEN_BEDROCK": "tok-abc"}
client = bp.build_client(env, FakeClient)
check("6a returns an instance of the client class", isinstance(client, FakeClient))
check("6b passes only aws_region, so no secret reaches the constructor",
      FakeClient.created == [{"aws_region": "us-east-1"}])
FakeClient.created.clear()
bp.build_client(env, FakeClient, explicit_region="eu-west-1")
check("6c explicit region wins", FakeClient.created == [{"aws_region": "eu-west-1"}])
FakeClient.created.clear()
err = error_of(bp.build_client, {"AWS_REGION": "us-east-1"}, FakeClient)
check("6d no credentials: raises and the client is never built",
      isinstance(err, ValueError) and FakeClient.created == [])
err = error_of(bp.build_client, {"AWS_BEARER_TOKEN_BEDROCK": "tok-abc"}, FakeClient)
check("6e no region: raises and the client is never built",
      isinstance(err, ValueError) and FakeClient.created == [])
```

Run it:

```bash
python check_exercise.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes with a traceback, a function is missing a name or raised the wrong kind of error. Read the last line of the traceback.

### Optional: use it with your real agent (needs an AWS account, small cost)

Import `build_client` and `to_mantle_model_id` in the `agent_bedrock.py` from the lab. Build the client with `build_client(os.environ, AnthropicBedrockMantle)`. Run it once with `AWS_REGION` unset. You should get your `ValueError` before any request is made. Then set it and run again.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `bedrock_preflight.py`. Lab 15 reuses it.

---

## Part B — Operating on Bedrock: quota, logs, errors and caching (added 2026-11, deepening)

Do Part A first. Part B is a second blank file. It covers lesson sections 3.11, 3.13, 3.17 and 3.18. **Time:** about 60 minutes. **Cost:** none. It is offline, standard library only, with synthetic data. Do not copy the lab's step 12 to 14 scripts: write your own from the requirements.

### Goal

Write small functions that a team would use to operate an agent on Bedrock: estimate quota use, count real invocations in an audit log, decide what to do with an error, read cache usage, and build a cache setting that will not be refused.

### Requirements

Create `bedrock_ops.py` with these names.

**R7. `quota_charge(input_tokens, cache_write_tokens, cache_read_tokens, output_tokens, max_tokens, burndown)`**

Return a dictionary `{"initial": ..., "final": ...}` for the `bedrock-runtime` quota.

- `initial` is what is deducted at the start of the request: input tokens, plus cache write tokens, plus `max_tokens`.
- `final` is the charge at the end: input tokens, plus cache write tokens, plus output tokens times `burndown`.
- Cache read tokens never count in either number.
- Raise `ValueError` if any token count is negative or `burndown` is not above zero.
- Use AWS's worked example from the lesson to test your own function: input 3,000, cache read 4,000, cache write 1,000, output 1,000, `max_tokens` 32,000, burndown 5 gives an initial 36,000 and a final 9,000.

**R8. `count_invocations(events, event_source)`**

`events` is a list of dictionaries shaped like the lab's step 13 events. Return how many have the given `eventSource` and an `eventType` equal to `"AwsApiCall"`.

**R9. `triage_error(error)`**

Return one of `"retry"`, `"wait"`, `"fix"` or `"report"`. The error is any object. If it has a `response` dictionary, use `response["Error"]["Code"]`.

- `"retry"`: `ThrottlingException`, `ServiceUnavailable`, `overloaded_error`.
- `"wait"`: `MPAgreementBeingCreated`.
- `"fix"`: `AccessDeniedException`, `FTUFormNotFilled`, `ValidationError`, `ValidationException`, `ResourceNotFound`, `RequestExpired`, `IncompleteSignature`, `InvalidClientTokenId`.
- `"report"`: any other code, and any object with no `response` dictionary.
- The message text must play no part in the decision.

**R10. `cache_status(usage, checkpoint_set)`**

`usage` is a dictionary that may contain `inputTokens`, `cacheReadInputTokens` and `cacheWriteInputTokens`. Missing keys count as 0. Return `{"total_input": ..., "status": ...}`.

- `total_input` is the sum of the three.
- `status` is `"hit"` if cache reads are above 0; otherwise `"written"` if cache writes are above 0; otherwise `"not_cached"` if `checkpoint_set` is true; otherwise `"no_checkpoint"`.

**R11. `cache_control_for(supports_1h, want_1h)`**

Return the `cache_control` dictionary for an InvokeModel body.

- Wants 1 hour and the model supports it: `{"type": "ephemeral", "ttl": "1h"}`.
- Does not want 1 hour: `{"type": "ephemeral"}`, with no `ttl` key.
- Wants 1 hour and the model does not support it: raise `ValueError` that says to omit the TTL.

**R12. `retry_attempts(*attempts_per_layer)`**

Return the product of the numbers (attempts multiply when layers are stacked). Raise `ValueError` if no number is given.

### Constraints

- Standard library only. No network. No files.
- Use the facts in `lesson.md`. Where the lesson says a fact is unverified, do not hide that: write a one-line comment that says so.
- Never branch on an error message.

### How to check it works

Save as `check_ops.py` next to `bedrock_ops.py`.

```python
"""Offline checks for bedrock_ops.py. Synthetic data. No network, no cost."""
import bedrock_ops as ops


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def error_of(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except Exception as exc:  # noqa: BLE001
        return exc
    return None


# --- R7 quota ---
r = ops.quota_charge(3000, 1000, 4000, 1000, 32000, 5)
check("7a AWS example: initial 36000", r["initial"] == 36000)
check("7b AWS example: final 9000", r["final"] == 9000)
check("7c small max_tokens: initial 5250, same final",
      ops.quota_charge(3000, 1000, 4000, 1000, 1250, 5) == {"initial": 5250, "final": 9000})
r = ops.quota_charge(1000, 0, 0, 400, 2000, 2.5)
check("7d fractional burndown", r["initial"] == 3000 and r["final"] == 2000)
check("7e cache reads never count",
      ops.quota_charge(100, 0, 50000, 10, 100, 5) == {"initial": 200, "final": 150})
check("7f negative token count raises",
      isinstance(error_of(ops.quota_charge, -1, 0, 0, 0, 10, 5), ValueError))
check("7g zero burndown raises",
      isinstance(error_of(ops.quota_charge, 1, 0, 0, 1, 10, 0), ValueError))

# --- R8 counting ---
EVENTS = [
    {"eventSource": "bedrock.amazonaws.com", "eventType": "AwsApiCall", "requestID": "r1"},
    {"eventSource": "bedrock.amazonaws.com", "eventType": "AwsServiceEvent", "requestID": "r1b"},
    {"eventSource": "bedrock.amazonaws.com", "eventType": "AwsApiCall", "requestID": "r2"},
    {"eventSource": "bedrock-mantle.amazonaws.com", "eventType": "AwsApiCall", "requestID": "r3"},
    {"eventSource": "bedrock-mantle.amazonaws.com", "eventType": "AwsApiCall", "requestID": "r4"},
]
check("8a runtime: the service event is not counted",
      ops.count_invocations(EVENTS, "bedrock.amazonaws.com") == 2)
check("8b mantle counted by its own source",
      ops.count_invocations(EVENTS, "bedrock-mantle.amazonaws.com") == 2)
check("8c unknown source gives 0", ops.count_invocations(EVENTS, "other") == 0)
check("8d empty list gives 0", ops.count_invocations([], "bedrock.amazonaws.com") == 0)


# --- R9 triage ---
def aws_error(code, message="text may change"):
    exc = Exception(message)
    exc.response = {"Error": {"Code": code, "Message": message}}
    return exc


check("9a throttling is retried, whatever the wording",
      ops.triage_error(aws_error("ThrottlingException", "Rate exceeded")) == "retry")
check("9b capacity codes are retried",
      all(ops.triage_error(aws_error(c)) == "retry"
          for c in ["ServiceUnavailable", "overloaded_error"]))
check("9c access denied is a fix, not a retry",
      ops.triage_error(aws_error("AccessDeniedException")) == "fix")
check("9d the word 'throttled' in the text changes nothing",
      ops.triage_error(aws_error("AccessDeniedException", "request was throttled")) == "fix")
check("9e marketplace subscription: wait",
      ops.triage_error(aws_error("MPAgreementBeingCreated")) == "wait")
check("9f both validation spellings are a fix",
      all(ops.triage_error(aws_error(c)) == "fix"
          for c in ["ValidationError", "ValidationException"]))
check("9g unknown code is reported", ops.triage_error(aws_error("BrandNewCode")) == "report")
check("9h an object with no response is reported",
      ops.triage_error(RuntimeError("boom")) == "report")

# --- R10 cache status ---
u = {"inputTokens": 50, "cacheReadInputTokens": 0, "cacheWriteInputTokens": 1200}
check("10a first call writes the cache",
      ops.cache_status(u, True) == {"total_input": 1250, "status": "written"})
u = {"inputTokens": 50, "cacheReadInputTokens": 1200, "cacheWriteInputTokens": 0}
check("10b second call hits it",
      ops.cache_status(u, True) == {"total_input": 1250, "status": "hit"})
check("10c checkpoint set but nothing cached is flagged",
      ops.cache_status({"inputTokens": 900}, True) == {"total_input": 900, "status": "not_cached"})
check("10d no checkpoint, no cache",
      ops.cache_status({"inputTokens": 900}, False) == {"total_input": 900, "status": "no_checkpoint"})

# --- R11 cache_control ---
check("11a 1h supported and wanted",
      ops.cache_control_for(True, True) == {"type": "ephemeral", "ttl": "1h"})
check("11b not wanted: no ttl key",
      ops.cache_control_for(False, False) == {"type": "ephemeral"})
check("11c supported but not wanted: still no ttl key",
      ops.cache_control_for(True, False) == {"type": "ephemeral"})
err = error_of(ops.cache_control_for, False, True)
check("11d wanted but unsupported raises and says to omit the TTL",
      isinstance(err, ValueError) and "omit" in str(err).lower())

# --- R12 retries ---
check("12a layers multiply", ops.retry_attempts(3, 3) == 9)
check("12b one layer", ops.retry_attempts(3) == 3)
check("12c no layers raises", isinstance(error_of(ops.retry_attempts), ValueError))
```

Run `python check_ops.py`. **Pass mark:** every line starts with `PASS`.

### Then grade yourself

Use the new items in `rubric.md` (M11 to M13 and Q11 to Q14), then compare with `solution.md`, Part 1B.
