# 2.3 Structured output — cheat sheet

**What it is:** make the agent loop return data in a fixed shape (JSON schema), then validate it yourself with a typed model and repair it when it fails.

**Maturity:** validate-and-retry practice = **Established**. API feature (`output_config.format`, `strict: true`) = **Emerging** (stable docs, no beta header, but new; check limits each time). All code is a learning prototype, "not run by the content team" — run it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Structured output | Model answer is data in a fixed shape (JSON object per a JSON schema), not free text |
| JSON outputs | `output_config.format`; shapes what Claude says (its answer) |
| Strict tool use | `strict: true` on a tool definition; shapes the `input` of a `tool_use` block |
| Grammar | Rules compiled from your schema; applies only to Claude's direct output, not tool calls, tool results or thinking tags |
| `parse()` | SDK helper: takes a Pydantic model in `output_format=`, returns `response.parsed_output` |
| Raw schema | Dict sent in `output_config.format`; you parse the text block yourself |
| `transform_schema()` | `anthropic` function; returns the schema the SDK would send, without sending a request |
| Enum / const | Field limited to a fixed list / a single value |
| Validation | Check data against a data model; reject if it does not fit |
| Repair loop | On `ValidationError`: keep bad answer, send error text as user message, call again, capped |

## 2. How it works

1. Send `messages` + `tools` + `output_config.format` (your schema).
2. API compiles the grammar (first request with a new schema is slower; cached 24 h from last use). Claude also gets an extra system prompt describing the format.
3. Check `stop_reason`. `tool_use`: run tools, append assistant + `tool_result` messages, call again (grammar does not apply to these calls).
4. `refusal` or `max_tokens`: stop. Do not repair. (Refusal: report it as a refusal, not as data. Truncated: retry with higher `max_tokens`.)
5. `end_turn`: take the text block; it holds the JSON.
6. `Model.model_validate_json(text)`. Pass: return the validated object.
7. `ValidationError`: if repairs left, append assistant message then user message with the error text, go to step 1. Cap spent: raise a clear error.

Two layers (lesson author's framing): constrained output makes a bad shape rare; your validation + repair loop catches refusals, truncation, enum casing and business rules.

## 3. Syntax and commands

```python
# Way 1: Pydantic helper
response = client.messages.parse(
    model="claude-opus-5-5", max_tokens=1024,
    messages=[{"role": "user", "content": EMAIL}],
    output_format=ContactInfo,          # the class, not a dict
)
print(response.parsed_output)
```

```python
# Way 2: raw schema
OUTPUT_CONFIG = {"format": {"type": "json_schema", "schema": SCHEMA}}
# SCHEMA needs "additionalProperties": False on objects
response = client.messages.create(
    model=MODEL, max_tokens=1024, tools=tools,
    messages=messages, output_config=OUTPUT_CONFIG,
)
text = next((b.text for b in response.content if b.type == "text"), "")
```

```python
# Validate + repair
try:
    return StandupResult.model_validate_json(text)
except ValidationError as exc:
    repairs += 1
    if repairs > MAX_REPAIRS:
        raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs") from exc
    messages.append({"role": "user", "content":
        f"Your answer failed validation:\n{exc}\n"
        "Return a corrected JSON object only."})
```

```python
# Check stop_reason BEFORE parsing
if response.stop_reason != "end_turn":
    raise RuntimeError(f"No usable answer: stop_reason={response.stop_reason}")
```

```python
# Pydantic pieces (resources.md items 24a, 24c; not shown in lesson.md)
model_config = ConfigDict(extra='forbid')     # extra keys raise ValidationError
@field_validator('numbers', mode='before')    # runs before Pydantic's own parsing; must handle any input type
```

Lesson example of a business rule: `duration_minutes: int = Field(gt=0)` (enforced by Pydantic, not by the grammar).

Other: `pip install anthropic`; env var `ANTHROPIC_API_KEY`; `Model.model_json_schema()`; `err.errors()` (list of `ErrorDetails` with `type`, `loc`, `msg`, `input`); tool def `"strict": true` (top-level, next to `name`, `description`, `input_schema`). Raw API field was `output_format` (deprecated); now `output_config.format`.

## 4. Decision rules

- Use `output_config.format` when code reads the answer; not when only a person reads it (extra system prompt adds input tokens for no benefit).
- Use `parse()` + Pydantic for least code; use a raw schema when you want to see exactly what is sent. Behaviour of `parse()` on a failed rule is **not documented** — test it.
- Use `strict: true` when tool inputs must match `input_schema`; not for `computer_toolset_20260801` / `browser_toolset_20260801` (they do not accept it).
- Use both features together when you need both guarantees; check block type (`tool_use` or text).
- Fall back to plain JSON + validation when the schema is recursive or beyond the complexity limits. Changing the schema on every request pays compile time each time.
- Do not combine with citations (400) or message prefilling.
- `refusal`: report it (do not send it to the repair path). `max_tokens`: retry with higher `max_tokens`. Neither goes to the repair path.
- Enum: compare case-insensitively; avoid values differing only in capitals.

## 5. Common mistakes (mistake → fix)

- Trust output with bare `json.loads` → `model_validate_json` + catch `ValidationError`.
- Parse before checking `stop_reason` → branch on it first.
- Expect grammar to enforce `gt=0` / max length → SDK moves them to description as a hint; enforce with Pydantic; leave them out of raw schemas (400).
- Repair loop with no cap → count repairs, stop at 2 or 3, raise.
- Repair message says only "try again" → include `str(exc)` / `errors()`.
- Exact-case enum compare (`== "Done"`) → compare case-insensitively.
- Raw schema missing `additionalProperties: false` → add on every object (what the API does if missing is not documented; check in lab).
- `dict` field for free-form data (comes back `{}`) → list every key, or array of `{key, value}`.
- Schema dict passed as `output_format` (SDK v1.0+: `TypeError`) → raw schemas go in `output_config.format`; only a Pydantic model goes in `output_format`.
- Expect `output_config.format` to shape tool inputs → add `"strict": true` to the tool.
- Field asking for the model's reasoning (`reasoning_extraction` refusal) → ask for a short explanation.

## 6. Numbers and limits (source: structured-outputs docs via lesson.md section 7)

- Per request: 20 strict tools; 24 optional parameters total (strict tool + JSON output schemas); 16 union-type parameters (`anyOf` or `["string","null"]`).
- Too complex: 400 "Schema is too complex for compilation."; compilation timeout 180 s.
- Grammar cache: 24 h from last use. Changing schema structure or tool set invalidates it; changing only `name`/`description` does not.
- Changing `output_config.format` invalidates the prompt cache for that thread.
- Arrays: `minItems` of 0 or 1 only. Batch processing: 50 percent discount.
- Lab cap values used: `MAX_TURNS = 10`, `MAX_REPAIRS = 2` (lesson author's safeguards).
- Not supported: recursive schemas, `oneOf`, `not`, `minimum`/`maximum`/`multipleOf`, `minLength`/`maxLength`, external `$ref`. Unsupported feature = 400.

## 7. Interview one-liners

1. **Agent output feeds another service — how?** Two layers: JSON schema in `output_config.format`, then Pydantic validation plus a capped repair loop; return an object, never a string.
2. **API guarantees the schema — why validate?** Documented exceptions (refusal, `max_tokens`, enum casing), no numeric/length constraints, and a valid shape is not a true answer.
3. **Validation fails — what does code do?** Check `stop_reason` first; then catch `ValidationError`, keep the bad answer, send the error text as a user message, cap repairs, raise from the original exception.
4. **What reaches the API from a Pydantic model?** A transformed schema: unsupported constraints become description hints, `additionalProperties: false` is set; compare `transform_schema()` with `model_json_schema()`.
5. **Cost and when not to use it?** Compile delay on a new schema, extra system-prompt tokens, prompt-cache invalidation on schema change, small subset; skip it when a person reads the answer, with citations, or when the schema changes every request.

## 8. Links

- Structured outputs (Essential, 35 min): https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Strict tool use (Essential, 15 min): https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- Pydantic models (Essential, 20 min): https://pydantic.dev/docs/validation/latest/concepts/models/

## 9. Explain it back (self-test, from lesson.md section 9)

1. `output_config.format` is set. Name three ways the response can still fail to give usable data; for each, how code detects it and what it does.
2. `duration_minutes: int = Field(gt=0)`: what happens to that rule in the SDK helper, why does the grammar not enforce it, and which line of the Part 3 loop does?
3. Walk through one repair: every message added to `messages` (role, content). Why check `stop_reason` before validating, and why two caps (`MAX_TURNS`, `MAX_REPAIRS`)?
