# 2.3 Quiz — structured output

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** The API feature called structured outputs has two parts. Name each part, say how you turn it on, and say what it shapes.

**2. (easy)** You send a request with `output_config.format` and a schema. In which kind of content block does the JSON arrive, and what must your code do with it when you used a raw schema?

**3. (easy)** Which of these can you put in a raw schema for `output_config.format`? For each one you cannot, say what happens if you send it.

- a) `"enum": ["low", "medium", "high"]`
- b) `"minimum": 1`
- c) `"additionalProperties": false`
- d) `"maxLength": 120`
- e) `"format": "date-time"`

**4. (easy)** True or false: "With `output_config.format` set, the response always matches my schema, so I do not need to validate it." Explain.

**5. (medium)** Your Pydantic model has `duration_minutes: int = Field(gt=0)`. You pass the model to `client.messages.parse()`. What happens to the `gt=0` rule on its way to the API, and what enforces it in the end?

**6. (medium)** A response has `stop_reason` of `refusal`. Give three facts about such a response, and say why the loop must not send it to the repair path.

**7. (medium)** The model's final answer fails validation, and one repair fixes it. List every message added to `messages` from the bad answer to the good one, with its role and content. Then say why the loop has both `MAX_TURNS` and `MAX_REPAIRS`.

**8. (medium)** What is wrong with this code, how would the fault show up, and how do you fix it?

```python
SCHEMA = {..., "status": {"type": "string", "enum": ["Done", "Open"]}, ...}

ticket = json.loads(text)
if ticket["status"] == "Done":
    close_ticket(ticket["id"])
```

**9. (hard)** An agent uses `output_config.format`, and its final answers are always well-formed. Yet one of its tools sometimes receives `"2"` where its `input_schema` says integer, and sometimes a required input is missing. Explain why, and give the fix. Name one cost of the fix.

**10. (hard)** A team builds a new schema for every request, by adding and removing fields depending on the user's question. In long conversations they also switch schemas halfway. Name the two caches this affects and what the team pays for each. Then name one change to a schema that does not have this effect.

---
---

## Answers

**1.** JSON outputs: turned on with `output_config.format` in the request. It shapes what Claude says, which is its answer. Strict tool use: turned on with `strict: true` on a tool definition. It shapes how Claude calls tools, which is the `input` of a `tool_use` block. You can use them independently or together. — Lesson 3.1.

**2.** In a `text` content block, the same block type as a normal answer. With a raw schema you parse the text yourself, for example with `json.loads`, and then validate it. With the SDK helper `parse()` you read `response.parsed_output`. — Lesson 3.2 and 3.4.

**3.** Allowed: a, c and e. `enum` is supported for strings, numbers, booleans and nulls. `additionalProperties: false` is not only allowed, it is required on objects. `date-time` is one of the supported string formats. Not allowed: b and d. Numeric constraints and string length constraints are not supported, and an unsupported feature in a raw schema returns a 400 error with details. — Lesson 3.5.

**4.** False. The docs say structured outputs guarantee schema compliance in most cases, and name three cases where the output might not match: a refusal, a `max_tokens` stop, and enum value casing. There is also a fourth case: the output can match the schema perfectly and still break a business rule the schema cannot express, such as "greater than zero". So you validate yourself and plan for failure. — Lesson 3.7 and mistake 1.

**5.** The SDK transforms the schema before sending it. It removes the unsupported constraint and adds it to the field's description, so that Claude can read it as a hint. The grammar does not enforce it. The Pydantic check after the call enforces it: `model_validate_json` in your own loop. The docs say the helper validates responses against the original schema "if the helper validates". The docs page says the SDK validates the response in `parse()`, but it does not say what `parse()` does on a failed rule, so test before you rely on it. — Lesson 3.6 and mistake 3.

**6.** Any three of: `stop_reason` is `"refusal"`. It arrives as HTTP 200, not as an error. You are billed for the tokens generated. The output might not match the schema, because the refusal message takes precedence over the schema. It must not go to the repair path because it is not an ordinary validation error. Asking the model to "fix the JSON" does not help. The loop would burn its repair attempts, pay for each, and then report "still invalid", which hides the real cause. Check `stop_reason` before you parse. — Lesson 3.7, 3.9 and mistake 2.

**7.** Two messages are involved: the bad answer is kept as an assistant message, then one user message is appended.

1. `assistant`: `response.content` of the bad answer, a text block holding the JSON that failed.
2. `user`: plain text with the validation error and a request for a corrected JSON object only.

Then the model is called again, and its good answer is validated and returned. `MAX_TURNS` is the hard stop on all model calls: tool rounds and repairs together. `MAX_REPAIRS` is the hard stop on repair attempts. Each repair is one more model call over the whole `messages` list, so a rule the model cannot meet must fail after 2 or 3 attempts, not after the whole turn budget. — Lesson 3.9, section 4 and mistake 4.

**8.** Two faults. First, the capitalisation of string `enum` values is not guaranteed. The model may return `"done"` or `"DONE"`, and the response completes normally with no error and no special `stop_reason`. The `if` branch is then skipped now and then, the ticket stays open, and nothing is logged. Fix: compare case-insensitively, for example `ticket["status"].lower() == "done"`, and avoid enum values that differ only in capitalisation. Second, the code uses `json.loads` and reads the fields straight away. Nothing validates the data. Fix: validate with a Pydantic model and catch `ValidationError`. — Mistakes 6 and 1.

**9.** The grammar applies only to Claude's direct output. It does not apply to tool use calls, tool results or thinking tags. So `output_config.format` shapes the final answer and not the tool inputs. The fix is `"strict": true` as a top-level property of the tool definition. Then the tool `input` strictly follows `input_schema` and the tool `name` is always valid. Costs, any one of: strict tools count toward the complexity limits (20 strict tools per request, and the shared limits on optional and union-typed parameters). Changing the tool set invalidates the grammar cache. Some tools do not accept `strict: true`. The tool's schema must itself stay inside the supported subset. — Lesson 3.3, section 6, section 7 and mistake 10.

**10.** The grammar cache: the first request with a new schema pays grammar compilation time, and compiled grammars are cached for 24 hours from last use. A new structure on every request means that delay is paid again and again. The prompt cache: changing `output_config.format` invalidates the prompt cache for that thread, so switching schemas halfway through a conversation loses the cache for it. A change that does not invalidate the grammar cache: changing only a `name` or a `description`. The advice is to keep the schema stable. — Lesson section 6 (latency and cost) and section 7 (when not to use it).
