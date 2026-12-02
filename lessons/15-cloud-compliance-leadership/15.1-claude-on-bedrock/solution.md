Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.1 Worked reference answers

Code quality: learning prototype. There is more than one right answer. Compare decisions, not wording.

---

## Part 1 — Exercise: `bedrock_preflight.py`

```python
"""Bedrock (mantle) pre-flight checks. Learning prototype. Standard library only."""

GEO_PREFIXES = ("global.", "us.", "eu.", "jp.", "apac.")

SUPPORTED = {
    "messages_api", "prompt_caching", "thinking",
    "client_tools", "citations", "structured_outputs",
}

UNSUPPORTED_ACTIONS = {
    "url_sources": "Not available on Bedrock. Fetch the content in your own code and send it in the request.",
    "files_api": "Not available on Bedrock. Keep the files in your own storage and send content in the request.",
    "code_execution": "Redesign as a client tool that your own code runs in a sandbox.",
    "web_search": "Redesign as a client tool that your own code runs.",
    "web_fetch": "Redesign as a client tool that your own code runs.",
    "advisor": "Not available on Bedrock. Redesign without it.",
    "agent_skills": "Not available on Bedrock. Move that behaviour into your own tools and prompts.",
    "mcp_connector": "Not available on Bedrock. Call the MCP server from your own client code.",
    "programmatic_tool_calling": "Not available on Bedrock. Use ordinary client tool calls.",
    "message_batches": "Not available on Bedrock. Send requests one at a time.",
    "models_api": "Not available on Bedrock. Check model access in the AWS console.",
    "admin_api": "Not available on Bedrock. Use AWS tools for administration.",
    "compliance_api": "Not available on Bedrock. Use AWS logging and audit tools.",
    "usage_and_cost_api": "Not available on Bedrock. Use AWS billing and your own token counts.",
    "managed_agents": "Not available on Bedrock. Run your own loop, as in 2.2.",
    "fallbacks_parameter": "Not available on Bedrock. Use the client-side fallback pattern.",
}


def _is_set(env, name):
    return bool(env.get(name))


def resolve_credentials(env):
    if _is_set(env, "AWS_BEARER_TOKEN_BEDROCK"):
        return "bearer_token"
    if _is_set(env, "AWS_ACCESS_KEY_ID") and _is_set(env, "AWS_SECRET_ACCESS_KEY"):
        return "aws_credential_chain"
    message = ("No Bedrock credentials found. Set AWS_BEARER_TOKEN_BEDROCK, or set "
               "AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY (plus AWS_SESSION_TOKEN "
               "for temporary credentials).")
    if _is_set(env, "ANTHROPIC_API_KEY"):
        message += " ANTHROPIC_API_KEY is set, but the Bedrock clients do not use it."
    raise ValueError(message)


def resolve_region(explicit, env):
    if explicit:
        return explicit
    for name in ("AWS_REGION", "AWS_DEFAULT_REGION"):
        if _is_set(env, name):
            return env[name]
    raise ValueError("No AWS Region found. Pass a Region, or set AWS_REGION.")


def to_mantle_model_id(model_id):
    if not model_id:
        raise ValueError("Model ID is empty. Pass an ID such as claude-sonnet-5-5.")
    if model_id.startswith(GEO_PREFIXES):
        raise ValueError(
            f"{model_id!r} looks like a bedrock-runtime inference profile ID. "
            "It does not belong with the mantle client. Use an ID like anthropic.<model>."
        )
    if model_id.startswith("anthropic."):
        return model_id
    return "anthropic." + model_id


def audit_features(used):
    findings = []
    for feature in used:
        if feature in SUPPORTED:
            continue
        if feature not in UNSUPPORTED_ACTIONS:
            raise ValueError(f"Unknown feature {feature!r}. Check the docs before guessing.")
        findings.append({"feature": feature, "action": UNSUPPORTED_ACTIONS[feature]})
    return findings


def _applies(statement, action, resource, bearer_token_type):
    if action not in statement["actions"]:
        return False
    if "*" not in statement["resources"] and resource not in statement["resources"]:
        return False
    condition = statement.get("condition")
    if condition and condition.get("bearer_token_type") != bearer_token_type:
        return False
    return True


def is_allowed(statements, action, resource, bearer_token_type=None):
    applicable = [s for s in statements
                  if _applies(s, action, resource, bearer_token_type)]
    if any(s["effect"] == "Deny" for s in applicable):
        return False
    return any(s["effect"] == "Allow" for s in applicable)


def build_client(env, client_cls, explicit_region=None):
    resolve_credentials(env)                       # raises before anything is built
    region = resolve_region(explicit_region, env)
    return client_cls(aws_region=region)           # no secret is passed in
```

### Reasoning for each decision

- **Env is a parameter, not `os.environ`.** The functions are pure, so the check runs with synthetic values and never touches real credentials. It is also the safe habit from 1.6.
- **Empty string counts as unset (`bool(env.get(...))`).** A variable that is exported but empty is a common shell mistake. Treating it as set would pick a credential source that cannot work.
- **Bearer token first.** The lesson says `AWS_BEARER_TOKEN_BEDROCK` takes priority over the AWS credential chain. Mistake 4 in the lesson (a leftover token overriding a role) is exactly why the function reports `"bearer_token"` even when keys exist.
- **Error messages name variables, never values.** Error text is printed and logged. A message that included `env[name]` would leak a secret, so the tests use synthetic secrets and check they are absent.
- **The `ANTHROPIC_API_KEY` hint.** Mistake 3: people set the key and expect it to work. The message says so only when it is set, so it stays short in other cases.
- **The geography-prefix check comes before the `anthropic.` check.** `us.anthropic.claude-sonnet-5` also contains `anthropic.` but does not start with it. The check order makes the intent clear. This guards mistake 9, mixing runtime IDs with the mantle client.
- **Whole-ID prefix test, not a substring test.** `startswith` avoids accepting `my.anthropic.x` as already prefixed.
- **`audit_features` raises on unknown names.** A silent "no finding" for a typo would say "safe to migrate" when we do not know. The lesson says to check the table before you migrate (mistake 11), so the module refuses to guess. The action texts for `web_search`, `web_fetch` and `fallbacks_parameter` come from the lesson. The other action texts are short suggestions in the spirit of the lesson, not facts from the docs. `code_execution` is the least certain: the lesson only says it is a missing server tool and that tools you run yourself keep working, so a client tool is a design choice, not a documented replacement.
- **`is_allowed`: collect applicable statements, deny first.** This follows the two 13.6 rules: default deny, and an explicit deny beats any allow. The condition match models the lesson's Deny on `LONG_TERM` bearer tokens. The model leaves out many real IAM features (wildcards in actions, other condition operators, SCPs), and says so in the exercise.
- **`build_client` order.** Credentials, then region, then construction. Failing before construction means no half-built client, and the check proves `client_cls` is never called. Only `aws_region` is passed, so no secret travels through your code. The SDK finds credentials itself.

### Common alternative answers

- Returning a dictionary from `resolve_credentials` with the source and the value. Rejected here: it moves a secret through your code for no gain.
- Calling `os.environ` inside the functions. It works, but then the tests need `monkeypatch` or real variables.
- Using a `set` of unsupported names plus one generic action text. It passes 4a to 4c and 4g but not 4d and 4e. That is a good test result, because the actions differ in what you actually do.

### Limits of this answer

- It checks setup, not access. It cannot tell you that model access is enabled in the console or that your role is allowed `bedrock-mantle:CreateInference`. Only a real call proves those.
- `resolve_credentials` looks only at environment variables. The real AWS credential chain has more sources than the lesson lists, so "no credentials found" can be wrong on a machine that uses another source.
- It does not know which models are open to your account.

---

## Part 1B — Exercise Part B: `bedrock_ops.py` (added 2026-11, deepening)

```python
"""Bedrock operations helpers. Learning prototype. Standard library only."""

RETRY = {"ThrottlingException", "ServiceUnavailable", "overloaded_error"}
WAIT = {"MPAgreementBeingCreated"}
FIX = {
    "AccessDeniedException", "FTUFormNotFilled", "ValidationError",
    "ValidationException", "ResourceNotFound", "RequestExpired",
    "IncompleteSignature", "InvalidClientTokenId",
}


def quota_charge(input_tokens, cache_write_tokens, cache_read_tokens,
                 output_tokens, max_tokens, burndown):
    if min(input_tokens, cache_write_tokens, cache_read_tokens,
           output_tokens, max_tokens) < 0:
        raise ValueError("Token counts cannot be negative.")
    if burndown <= 0:
        raise ValueError("burndown must be above zero.")
    # Unverified reading: AWS's worked example only adds up if cache reads are
    # left out of the start deduction. Check the AWS token burndown page.
    initial = input_tokens + cache_write_tokens + max_tokens
    final = input_tokens + cache_write_tokens + output_tokens * burndown
    return {"initial": initial, "final": final}


def count_invocations(events, event_source):
    return sum(1 for e in events
               if e.get("eventSource") == event_source
               and e.get("eventType") == "AwsApiCall")


def triage_error(error):
    response = getattr(error, "response", None)
    if not isinstance(response, dict):
        return "report"
    code = response.get("Error", {}).get("Code")  # never the Message text
    if code in RETRY:
        return "retry"
    if code in WAIT:
        return "wait"
    if code in FIX:
        return "fix"
    return "report"


def cache_status(usage, checkpoint_set):
    inp = usage.get("inputTokens", 0)
    read = usage.get("cacheReadInputTokens", 0)
    write = usage.get("cacheWriteInputTokens", 0)
    if read > 0:
        status = "hit"
    elif write > 0:
        status = "written"
    elif checkpoint_set:
        status = "not_cached"
    else:
        status = "no_checkpoint"
    return {"total_input": inp + read + write, "status": status}


def cache_control_for(supports_1h, want_1h):
    if want_1h and not supports_1h:
        raise ValueError("This model does not support a 1-hour TTL. Omit the ttl field.")
    if want_1h:
        return {"type": "ephemeral", "ttl": "1h"}
    return {"type": "ephemeral"}


def retry_attempts(*attempts_per_layer):
    if not attempts_per_layer:
        raise ValueError("Give the attempts of at least one retry layer.")
    total = 1
    for n in attempts_per_layer:
        total *= n
    return total
```

### Reasoning for each decision

- **`quota_charge` follows AWS's own worked example.** The numbers 36,000 / 5,250 / 9,000 are the test, so you know the function matches a published case. The lesson's sentence says "total input tokens plus `max_tokens`". The example only adds up if cache reads are left out, so the function leaves them out and a comment says that this is a reading of the example. If the AWS page says otherwise today, the test and the function change together. Negative counts and a zero burndown are refused, because they make the output meaningless and a silent wrong quota estimate is worse than an error. The point of the function is lesson mistake 16: with `max_tokens` 32,000 versus 1,250 the `final` is the same but the `initial` is 36,000 versus 5,250.
- **`count_invocations` filters on both fields.** The `eventType` test removes the second `AwsServiceEvent` of a streaming call. The `eventSource` test is passed in, so one function counts runtime (`bedrock.amazonaws.com`) and mantle (`bedrock-mantle.amazonaws.com`). A control that hard-codes the runtime source would miss mantle traffic (lesson 3.11). `e.get(...)` means a malformed event is skipped, not a crash in an audit job. Limit: mantle events also need the data-event selector, or there are none to count.
- **`triage_error` reads only `Error.Code`.** AWS says the message text can change, so the code is the contract (mistake 20). It uses `getattr` and an `isinstance` check, so an error from another library (no `response`) goes to `"report"`. An unknown code also goes to `"report"`: the lesson gives a mapping for a short list, and guessing "retry" for the rest would multiply failures. Only three names are retried, because retrying a 403 cannot help and retrying a 400 repeats the same bad request. `MPAgreementBeingCreated` is a separate `"wait"` since the page says to retry after 15 minutes, which is not a quick backoff. `InternalFailure` falls to `"report"` on purpose: the lesson lists it but gives no retry advice for it.
- **`cache_status` separates four states.** The silent failure is `"not_cached"`: a checkpoint was set, the call succeeded, and both counters are 0. That happens when the prefix is under the model's minimum (512, 1,024 or 4,096 tokens). A test that only checks "no error" would miss it. `total_input` adds the three counts because on Converse `inputTokens` excludes cached tokens. The function cannot say why nothing was cached: the lesson also names a changed `tools` list, an expired TTL and a request served elsewhere.
- **`cache_control_for` refuses instead of guessing.** Including `ttl` on a model that supports only 5 minutes "can result in a `ValidationException`". Failing early, with a message that says what to do, saves a paid failed call. When 1 hour is not wanted, the `ttl` key is left out, not set to `"5m"`, because the lesson says to omit it.
- **`retry_attempts` is a product.** Layers multiply (mistake 17). With the Anthropic SDK's three attempts and a three-attempt loop on top, a single failure can become nine requests, and each reserves `max_tokens` again on the runtime route.

### Limits of this answer

- All of it is a model of the lesson's facts. It does not prove how your account, your quota or your logs behave.
- The error list is the lesson's table, not every AWS error.
- Cache minimums, burndown rates and retention modes change. They are deliberately not hard-coded here, because they belong on the AWS pages.

---

## Part 2 — Debug task

### Fault 1 — a model ID with no provider prefix (lesson mistake 2)

**Where:** `MODEL = "claude-sonnet-5"`.

**What was wrong:** on the mantle endpoint, model IDs carry the `anthropic.` prefix. The direct API ID has none. The request fails at the first call, so the tool never runs.

**Fix:**

```python
MODEL = "anthropic.claude-sonnet-5"
```

**Reasoning:** this is the change most often forgotten when an agent is re-pointed, because the client construction is changed and the model string sits somewhere else in the file. Whether your account can call that model is a separate question (gate 1, model access). Use a model your console shows as available.

### Fault 2 — the pre-flight requires `ANTHROPIC_API_KEY` (lesson mistake 3)

**Where:** `preflight`, the first `if`.

**What was wrong:** the Bedrock clients do not use `ANTHROPIC_API_KEY`. The check was left over from the direct-API version. It blocks a correct Bedrock setup and sends people to set a variable that does nothing. It also checks nothing that Bedrock needs.

**Fix:**

```python
def preflight(env):
    """Stop early, with a clear message, if the setup is incomplete."""
    has_token = bool(env.get("AWS_BEARER_TOKEN_BEDROCK"))
    has_keys = bool(env.get("AWS_ACCESS_KEY_ID")) and bool(env.get("AWS_SECRET_ACCESS_KEY"))
    if not (has_token or has_keys):
        raise SystemExit("No Bedrock credentials. Set AWS credentials or "
                         "AWS_BEARER_TOKEN_BEDROCK. ANTHROPIC_API_KEY is not used.")
    if not env.get("AWS_REGION"):
        raise SystemExit("AWS_REGION is not set. Set it and try again.")
```

**Reasoning:** the check must match what the Bedrock client reads: a bearer token, or AWS credentials, plus a Region. The message names variables and never prints values. Note the limit: environment variables are not the only place the AWS credential chain looks, so on some machines this check could refuse a working setup. If that matters to you, warn instead of exiting.

### Fault 3 — the bearer token is written to the log (lesson mistake 13)

**Where:** `describe_setup`, the line `auth = f"bearer token {token}" if token else ...`.

**What was wrong:** a bearer token is a secret. Whoever holds it can call the model as you until it expires. The line puts it in a log that is shared. This is the same rule as for the API key in topic 1.6.

**Fix:**

```python
def describe_setup(env):
    """One log line that says how this run is set up."""
    auth = "bearer token" if env.get("AWS_BEARER_TOKEN_BEDROCK") else "aws credential chain"
    return f"setup: region={env.get('AWS_REGION')} auth={auth} model={MODEL}"
```

**Reasoning:** the log line only needs to say which path is used. Never the value, not even part of it. If a token was ever logged, treat it as exposed: revoke it and generate a new one. The Deny policy on long-term tokens (lesson section 6) limits the damage from long-lived ones.

### Fault 4 — retry decided from the error text (lesson mistake 20, added 2026-11, deepening)

**Where:** `should_retry`, which tests `"throttl" in str(exc).lower()`.

**What was wrong:** AWS says the `Message` text of an error "is subject to change and should not be relied upon in code". A text test fails both ways. A real throttling error with other wording is not retried, and a permission error that mentions "throttled" is retried even though a retry cannot fix it.

**Fix:**

```python
RETRYABLE = {"ThrottlingException", "ServiceUnavailable", "overloaded_error"}


def should_retry(exc):
    """Decide whether a failed request is worth one more try."""
    response = getattr(exc, "response", None)
    if not isinstance(response, dict):
        return False
    return response.get("Error", {}).get("Code") in RETRYABLE
```

**Reasoning:** the error code is the stable part. Only throttling and capacity errors are worth another try, and an error with no `response` (such as the simulated 400 in check B) is not retried. Remove the `RETRYABLE_HINT` constant. Log `ResponseMetadata.RequestId` when you give up. Note also the comment in the code: this wrapper sits on top of the SDK's own retries, so in a real system you would turn one layer off (mistake 17). That is a design note, not a planted fault, and `debug_check.py` does not test it.

### One test for each fault (suggested)

- Fault 1: assert that `MODEL.startswith("anthropic.")`, and run the loop against a fake client that rejects other IDs (as in `debug_check.py`).
- Fault 2: assert that `preflight` accepts an environment with AWS credentials and no `ANTHROPIC_API_KEY`, and refuses one with only `ANTHROPIC_API_KEY`.
- Fault 3: assert that the log line does not contain a synthetic token. Make this a standing test for every function that logs configuration.
- Fault 4: assert that a throttling code with unusual wording is retried and that a non-throttling code with "throttled" in its text is not (check D does this). Also assert that `create_with_retry` makes exactly `attempts` calls when every call fails with a retryable code, so the stacked-retry arithmetic stays visible.

### What was not wrong

The loop, `run_tool`, the tool definition and the stop-reason handling are the ones from 2.2 and stay unchanged. (The only change to `run_agent` is that it now calls `create_with_retry`, which is part of fault 4's setting.) That matches the lesson's claim that the request shape is the same. Faults that look like loop bugs are usually setup bugs.
