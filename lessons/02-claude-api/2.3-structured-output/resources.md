# Resource brief: 2.3 Structured output

Outcome: make the loop return data that passes validation against a data model, and recover when it does not. Prerequisites: 2.2, 1.2. JD: R1. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. The structured-outputs page was read in full (two reads: characters 0-100000 and 100000-end). The first read's summary was processed, so the "Invalid outputs" section came from the second read, and the middle was only seen in summary form. The 2.2 lesson (`lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md`, first 80 lines) was read to keep names consistent: tools list, `run_tool`, `MAX_TURNS`, `is_error`.

## 1. Key facts

1. Structured outputs constrain Claude's response to a JSON schema so the output is valid and parseable. Status: stable. Two features: JSON outputs (`output_config.format`) and strict tool use (`strict: true` on tools). They can be used independently or together. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
2. How it works: define a schema; send it in `output_config.format` with `type: "json_schema"` (SDK helpers set this for you); read the response. The valid JSON is in the response's text content block. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
3. Raw request shape: `"output_config": {"format": {"type": "json_schema", "schema": {...}}}`. The docs' example schema has `type: object`, `properties`, `required` and `"additionalProperties": false`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
4. Python helper: `client.messages.parse()` takes `output_format=Model` (a Pydantic model) and returns `response.parsed_output`. This links to topic 1.2 (typed data models). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
5. With a raw JSON schema you parse the text block yourself, for example with `json.loads` in Python. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
6. What the SDK transformation does: removes unsupported constraints (such as `minimum`, `maxLength`); adds each removed constraint to the field's description; sets `additionalProperties: false` on all objects; filters string formats to the supported list; validates responses against the original schema, if the helper validates. `transform_schema()` (from `anthropic`) returns the transformed schema without sending a request; the page says "`transform_schema()` also accepts a Pydantic model. Unlike `client.messages.parse()`, it returns the transformed schema rather than sending it." On `parse()` the page says: "The SDK transforms the model's schema, sends it as `output_config.format`, validates the response, and returns the parsed model in `parsed_output`." What `parse()` does when a rule fails is not stated on the page (see section 8). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
7. A `dict` field in a Pydantic model is sent with empty `properties`, so Claude can only return `{}`. List every key as a field, or use an array of `{key, value}` objects when keys are unknown. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
8. Supported schema features: types object, array, string, integer, number, boolean, null; `enum` and `const` (strings, numbers, booleans, nulls only); `anyOf`, `allOf` (with exceptions); `$ref`, `$defs`, `definitions`; `default`; `required`; `additionalProperties: false` (required on objects); string formats `date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid`; array `minItems` of 0 or 1 only. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
9. Not supported: recursive schemas; `oneOf` (use `anyOf`) and `not`; numeric constraints (`minimum`, `maximum`, `multipleOf`); string length constraints (`minLength`, `maxLength`); array constraints beyond `minItems` 0 or 1; external `$ref`; `additionalProperties` other than `false`. Unsupported features return a 400 error with details. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
10. Regex `pattern`: supported are `^...$`, partial matching, `*`, `+`, `?`, simple `{n,m}`, `[]`, `.`, `\d`, `\w`, `\s`, groups. Not supported: backreferences, lookahead/lookbehind, `\b`/`\B`, complex large-range `{n,m}`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
11. "Although structured outputs guarantee schema compliance in most cases, there are scenarios where the output might not match your schema." Named cases: refusals, token limit reached, enum value casing. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
12. Refusal: `stop_reason: "refusal"`, HTTP 200, billed for tokens generated, and "the output might not match your schema because the refusal message takes precedence over schema constraints". A schema property that asks for the model's thinking or step-by-step reasoning might lead to a `reasoning_extraction` refusal; ask for a short explanation instead. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
13. Token limit: `stop_reason: "max_tokens"` means the output might be incomplete and not match the schema. Fix: retry with a higher `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
14. Enum casing: capitalization of string `enum` and `const` values is not guaranteed (for example `"Conversation Topic 3"` may come back for `"Conversation topic 3"`). The response completes normally, with no error and no special `stop_reason`. Compare enum values case-insensitively and avoid enum values that differ only in capitalization. Applies to JSON outputs and strict tool use. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
15. Property ordering: properties keep schema order, except required properties come first, then optional ones. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
16. Complexity limits (apply to `output_config.format` and `strict: true`): 20 strict tools per request; 24 optional parameters in total across all strict tool schemas and JSON output schemas; 16 parameters with union types (`anyOf` or type arrays such as `["string","null"]`). Too complex gives a 400 with the message "Schema is too complex for compilation." Compilation timeout is 180 seconds. Tips: reduce optional parameters, flatten nesting, mark only critical tools strict. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
17. Latency and cost: the first request with a new schema incurs grammar compilation time; compiled grammars are cached 24 hours from last use; changing the schema structure (or tool set) invalidates that cache, changing only `name` or `description` does not. Claude receives an extra system prompt describing the format, which adds input tokens. Changing `output_config.format` invalidates the prompt cache for that thread. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
18. Combining both features: Claude may return a `tool_use` block or a text block containing JSON, so check the block type. JSON outputs control what Claude says; strict tool use controls how Claude calls tools. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
19. Grammar scope: grammars apply only to Claude's direct output, not to tool use calls, tool results or thinking tags. This is why the final answer, not the tool calls, is what `output_config.format` shapes (tool inputs need `strict: true`). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
20. Incompatible with: citations (400 error if enabled with `output_config.format`) and message prefilling. Works with batch processing (50 percent discount), token counting, streaming. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
21. Migration: `output_format` parameter moved to `output_config.format`; beta headers no longer required; `output_format` is deprecated (needs beta header `structured-outputs-2025-11-13` or the API returns 400). In Python SDK v1.0 and later, a schema dict passed as `output_format={...}` raises `TypeError`; a Pydantic model passed as `output_format=Model` to `parse()` or `stream()` still works. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
22. Availability: every model, all supported platforms, Messages API. Not available in Managed Agents. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
23. Strict tool use: `"strict": true` is a top-level property of the tool definition, next to `name`, `description`, `input_schema`. Tool `input` strictly follows `input_schema` and tool `name` is always valid. Without it Claude might return `"2"` instead of `2` or omit required fields. The `computer_toolset_20260801` and `browser_toolset_20260801` entries do not accept `strict: true`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
24. Pydantic: `Model.model_validate_json(json_str)` validates a JSON string or bytes directly. Failure raises `pydantic.ValidationError` (one exception per call, describing every failing field). The models page's example reads `e['loc']` for each item of `err.errors()`, and the printed locations are tuples; that page does not describe the return type of `errors()`. https://pydantic.dev/docs/validation/latest/concepts/models/ . The ValidationError API page (re-opened 2026-11-26) states: `errors()` returns `list[ErrorDetails]`, "A list of ErrorDetails for each error in the validation error"; each has `type` (str, identifier for programmatic use), `loc` (`tuple[int | str, ...]`, "Tuple of strings and ints identifying where in the schema the error occurred."), `msg` (str, human-readable), `input` (the input at that `loc`), optional `ctx` (dict) and optional `url` (str). https://pydantic.dev/docs/validation/latest/api/pydantic_core/
24a. Pydantic validators page (opened 2026-11-26): shows `@field_validator('numbers', mode='before')`; a before validator runs before Pydantic's own parsing, receives the raw input (any type), and its return value is then validated against the field annotation; the page warns before validators must handle every possible input type. The same page shows `Annotated[str, Field(max_length=5), WrapValidator(truncate)]`. It does not mention `extra='forbid'`. https://pydantic.dev/docs/validation/latest/concepts/validators/
24b. Pydantic fields page (opened 2026-11-26): "Field constraints" section shows `short_str: str = Field(max_length=3)` and `gt=0` on an integer. https://pydantic.dev/docs/validation/latest/concepts/fields/
24c. Pydantic ConfigDict API page (opened 2026-11-26): `extra` accepts `'ignore'` (default, extras silently dropped), `'forbid'` (extras raise `ValidationError`; example output `Extra inputs are not permitted [type=extra_forbidden ...]`), `'allow'` (extras kept in `__pydantic_extra__`). Example: `model_config = ConfigDict(extra='forbid')`. The concepts/config page shows only `extra='allow'`. https://pydantic.dev/docs/validation/latest/api/pydantic/config/
25. `Model.model_json_schema()` returns a JSON-serializable dict with the model's JSON Schema. https://pydantic.dev/docs/validation/latest/concepts/models/
26. Tool errors and retries (from 2.2, still the recovery channel inside the loop): send `tool_result` with `"is_error": true` and an instructive message; Claude may call again, so cap retries. Re-opened 2026-11-26; the page says: "When a client tool fails or a call is invalid, send a `tool_result` block with `is_error` set to `true`. Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." It also says to write instructive error messages. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

## 2. Setup facts

- Install: `pip install anthropic` (PyPI, latest 2.14.0, Python 3.10 or later). https://pypi.org/project/anthropic/
- Pydantic is needed for `parse()` and `model_validate_json`. The `pip install pydantic` command was not seen on the pages opened; it is a dependency the learner set up in 1.2.
- Environment variable: `ANTHROPIC_API_KEY` (docs' cURL samples use `x-api-key: $ANTHROPIC_API_KEY`). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Model IDs (Claude API): `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. Prices per million tokens (input/output): Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 from $0.10/$0.50. Docs samples for this feature use `claude-opus-5-5`. `claude-sonnet-5-5` is in the strict-tool-use supported-models list. https://platform.claude.com/docs/en/models/overview and https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- Cost: an Anthropic API account and a key with credit; each run is a small cost. No beta header is needed. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- API version header in the docs' cURL samples: `anthropic-version: 2026-10-21`. The SDK sets this itself.

## 3. Reference code

### A. Pydantic helper (official, trimmed)

Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs

```python
from pydantic import BaseModel

class ContactInfo(BaseModel):
    name: str
    email: str
    plan_interest: str
    demo_requested: bool

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "..."}],
    output_format=ContactInfo,
)
print(response.parsed_output)
```

Changes: trimmed from the docs example. The message text is elided as `"..."` (the docs give the full email text as the user content), and the docs' `client = Anthropic()` line is left out. If you add it, the docs write `client = Anthropic()`; our lessons write `import anthropic` and `client = anthropic.Anthropic()`.

### B. Raw schema request (official cURL, body only)

Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs

```json
{
  "model": "claude-opus-5-5",
  "max_tokens": 1024,
  "messages": [{"role": "user", "content": "Extract the key information from this email: John Smith (john@example.com) is interested in our Enterprise plan and wants to schedule a demo for next Tuesday at 2pm."}],
  "output_config": {
    "format": {
      "type": "json_schema",
      "schema": {
        "type": "object",
        "properties": {
          "name": {"type": "string"},
          "email": {"type": "string"},
          "plan_interest": {"type": "string"},
          "demo_requested": {"type": "boolean"}
        },
        "required": ["name", "email", "plan_interest", "demo_requested"],
        "additionalProperties": false
      }
    }
  }
}
```

Changes: the surrounding curl command and headers removed; the JSON body is otherwise unchanged. Documented output: `{"name": "John Smith", "email": "john@example.com", "plan_interest": "Enterprise", "demo_requested": true}`.

### C. Pydantic validation failure (official, trimmed)

Source: https://pydantic.dev/docs/validation/latest/concepts/models/

```python
from pydantic import BaseModel, ValidationError

class User(BaseModel):
    id: int
    name: str

try:
    User.model_validate_json('{"id": 123, "name": 123}')
except ValidationError as e:
    print(e)  # Lists each failing field, its message, and its type
```

Changes: Unchanged.

### D. Raw schema in Python (official, re-opened 2026-11-26)

Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs (Python example under "Using a raw JSON schema")

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": (
                "Extract the key information from this email: "
                "John Smith (john@example.com) is interested in our Enterprise plan "
                "and wants to schedule a demo for next Tuesday at 2pm."
            ),
        }
    ],
    output_config={
        "format": {
            "type": "json_schema",
            "schema": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "email": {"type": "string"},
                    "plan_interest": {"type": "string"},
                    "demo_requested": {"type": "boolean"},
                },
                "required": ["name", "email", "plan_interest", "demo_requested"],
                "additionalProperties": False,
            },
        }
    },
)
text = next(block.text for block in response.content if block.type == "text")
contact = json.loads(text)
print(contact)
```

Changes: Unchanged (as returned by the page reader; it needs `import anthropic` and `import json`, which the snippet does not show). Documented output: `{'name': 'John Smith', 'email': 'john@example.com', 'plan_interest': 'Enterprise', 'demo_requested': True}`.

## 4. Versions (checked 2026-11-25)

- Python package `anthropic` 2.14.0, released 2026-11-24, Python 3.10+. https://pypi.org/project/anthropic/ (page summary)
- API version header in docs: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Feature status: stable; no beta header. Same page.
- Pydantic version: not shown on the page read. Docs live at `https://pydantic.dev/docs/validation/latest/` (the old `docs.pydantic.dev/latest` URL returned a 301 redirect there).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Structured outputs | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | `output_config.format`, `parse()`, schema limits, invalid outputs, complexity limits | 2.1, 1.3 | 35 min | Essential |
| Strict tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use | `strict: true`, guarantees, supported models | 2.2 | 15 min | Essential |
| Pydantic models (validation concepts) | https://pydantic.dev/docs/validation/latest/concepts/models/ | `model_validate_json`, `ValidationError`, `model_json_schema` | 1.2 | 20 min | Essential |
| Pydantic validators | https://pydantic.dev/docs/validation/latest/concepts/validators/ | `field_validator`, `mode='before'`, `Field(max_length=...)` in a wrap example | 1.2 | 15 min | Optional |
| Pydantic ConfigDict API | https://pydantic.dev/docs/validation/latest/api/pydantic/config/ | `extra='forbid'` and the other `extra` values | 1.2 | 5 min | Optional |
| Models overview | https://platform.claude.com/docs/en/models/overview | Model IDs, prices | none | 10 min | Optional |
| Define tools (from 2.2) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools | Tool definitions, `input_schema` (opened in the 2.2 brief run, not this one) | 1.3 | 25 min | Optional |

## 6. Maturity

Established for the idea of validating model output against a typed model with a retry on failure (plain JSON plus Pydantic). The Anthropic API feature is marked stable in its docs metadata and needs no beta header, but it is new (migrated from a beta `output_format` parameter), so call it Emerging for the API specifics: schema limits, complexity limits and per-language helpers can change. Check them each time.

## 7. Team advice, not from the docs

- Teach two layers: (1) constrained output when you use `output_config.format`, which makes failures rare, and (2) your own Pydantic validation plus a retry loop, which is still needed. Reasons: refusals, `max_tokens` truncation, enum casing, and business rules the schema cannot express (the docs list no numeric or length constraints).
- Recovery pattern for the loop: on `ValidationError`, append the assistant message, then a user message containing `e.errors()` or `str(e)`, and ask for a corrected object. Cap the repair attempts (for example 2 or 3) and raise a clear error after that, mirroring the `MAX_TURNS` cap from 2.2.
- Check `stop_reason` before parsing: `refusal` and `max_tokens` should not go to the repair path as if they were ordinary validation errors.
- Keep the Pydantic model as the single source of truth and derive the schema from it with `model_json_schema()`, then compare with what `transform_schema()` sends.
- Tell learners that a schema with `minimum` or `maxLength` is "accepted" by the SDK helper but not enforced by the grammar; the Pydantic check afterwards is what enforces it.
- Prototype versus production: the lab code is a learning prototype.

## 8. Could not verify

- What `parse()` does when the response fails a rule (raises or returns a value): the page says only that the SDK "validates the response" and returns `parsed_output`; it gives no failure behaviour. Test it in the lab before teaching it.
- How to combine `output_config.format` with the tool loop in practice: the page says only that Claude may return a `tool_use` or a text block with JSON. No official loop sample was seen.
- A Pydantic version number and the `pip install pydantic` command.
- The "Using both features together" section was not read as raw text; facts come from processed page summaries. The last 12853 characters of the structured-outputs page were not re-read on 2026-11-26.
- `anthropic` version came from a processed page summary of PyPI (re-checked 2026-11-26: 2.14.0, released 2026-11-24, Python >=3.10).
- Model IDs and prices (section 2) were re-checked on 2026-11-26 on https://platform.claude.com/docs/en/models/overview and match.
- Nothing here was run.
