# 2.3 Interview questions — structured output

Five questions an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents on the Claude API).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my triage agent I ..." is stronger than a general statement.

---

## Question 1 — Your agent's answer feeds another service. How do you make sure that service gets data it can use?

*This is the opening question. The interviewer wants the whole picture in a minute.*

**A strong answer contains**

- The next step is code, not a person, so it needs named fields with known types. A sentence is a poor input for a program.
- Two layers. Layer 1: constrain the output, with a JSON schema in `output_config.format`, so that a bad shape is rare. Layer 2: validate the answer yourself against a typed data model, and have a recovery plan for when validation fails.
- Where the data is: the JSON arrives in the response's text block. You validate it, for example with Pydantic's `model_validate_json`, and return an object, not a string.
- Why layer 2 is still needed: refusals, truncation at `max_tokens`, enum casing, and business rules the schema cannot express.
- What the caller sees: a validated object on success, a clear and distinct error on failure. Never a string that might be data.
- A maturity note: validating model output against a typed model with a retry is established practice. The API feature that constrains the output is newer, so its limits should be checked each time.

**A common weak answer**

"I tell the model to reply in JSON and then parse it." This relies on the prompt alone, says nothing about validation, and has no plan for the day the parse fails. A second weak answer is "I use structured outputs, so it always matches", which is the next question.

---

## Question 2 — The API guarantees the output matches your schema. Why validate it again?

**A strong answer contains**

- The guarantee has stated exceptions. The docs say the output might not match in some scenarios, and name three: refusals, a `max_tokens` stop, and enum value casing.
- How each shows up. A refusal: `stop_reason` is `refusal`, HTTP 200, and the refusal message takes precedence over the schema. Truncation: `stop_reason` is `max_tokens`, and the output may be incomplete. Enum casing: no error and no special stop reason at all.
- The schema subset is small. There are no numeric constraints and no string length constraints, so "greater than zero" or "at most 120 characters" cannot be enforced by the grammar.
- What the SDK helper does with such rules: it removes them from the schema and puts them in the field's description as a hint. Only a check after the call enforces them.
- A valid shape is not a true answer. The schema can say a field is a boolean. It cannot say the event really exists.
- An example from your own work: a rule in your model that the schema could not carry, and the test that showed it being caught.

**A common weak answer**

"Just to be safe." This gives no mechanism. The interviewer cannot tell whether the candidate knows what the grammar does and does not enforce. Another weak answer names only "the model might hallucinate", which mixes up shape and truth.

---

## Question 3 — Validation fails on the agent's final answer. Walk me through what your code does.

*The interviewer may ask you to write the loop's ending on a whiteboard.*

**A strong answer contains**

- First, the check that comes before validation: look at `stop_reason`. A refusal or a `max_tokens` stop is not a validation problem and never goes to the repair path. Report a refusal. For `max_tokens`, retry with a higher `max_tokens`.
- Then the repair: catch the `ValidationError`, keep the assistant's bad answer in `messages`, append a user message that contains the error text and asks for a corrected object, and call the model again.
- Why the error text matters: one `ValidationError` describes every failing field with its location. "Invalid, try again" gives the model nothing to act on, and it may return the same answer.
- A cap on repair attempts, 2 or 3, then a clear error with the original exception attached. A separate cap on total model calls.
- Cost awareness: each repair is one more call over the whole `messages` list.
- A side effect to watch: a repair makes the model act again, so with state-changing tools it could repeat an action.

**A common weak answer**

"I wrap it in a retry." This does not say what is sent on the retry, does not separate refusal and truncation from a real validation failure, and has no cap. The same request sent again with no new information is a paid coin toss.

---

## Question 4 — You define the output as a Pydantic model with constraints. What actually reaches the API, and what would you watch for?

**A strong answer contains**

- The SDK helper `client.messages.parse()` takes the model class as `output_format` and transforms its schema: it removes unsupported constraints, moves them into descriptions, sets `additionalProperties: false` on all objects, and filters string formats to the supported list.
- So the model class "accepts" a rule that the grammar does not enforce. You should know which of your rules are which. `transform_schema()` shows what would be sent, and `model_json_schema()` shows what Pydantic generated, so you can compare.
- With a raw schema there is no transformation: an unsupported feature returns a 400, and `additionalProperties: false` is required on objects.
- Shapes that do not work as expected: a `dict` field is sent with empty `properties`, so it can only come back as `{}`. Recursive schemas are not supported. `oneOf` is not supported, `anyOf` is.
- Keep one source of truth. Writing the model and the schema by hand, twice, lets them drift apart.
- Do not add a field that asks for the model's reasoning. It might lead to a `reasoning_extraction` refusal. Ask for a short explanation.
- An honest gap: what `parse()` does on invalid output should be tested on the installed version before relying on it.

**A common weak answer**

"Pydantic generates the schema and the API enforces it." This assumes every constraint survives the trip. A candidate who says this will be surprised by a zero in a `gt=0` field and will not know where to look.

---

## Question 5 — What does structured output cost you, and when would you not use it?

**A strong answer contains**

- Latency: the first request with a new schema pays grammar compilation time. Compiled grammars are cached for 24 hours from last use. Changing the schema structure or the tool set invalidates that cache. Changing only a name or a description does not.
- Tokens: Claude receives an extra system prompt describing the format, which adds input tokens. Changing `output_config.format` invalidates the prompt cache for that thread.
- Limits: a small schema subset, and complexity limits per request (20 strict tools, 24 optional parameters, 16 union-typed parameters). A schema that is too complex returns a 400.
- Incompatibilities: citations and message prefilling.
- When not to use it: a person reads the answer and no code does. You need citations in the same request. The shape is recursive or beyond the limits. The schema changes on every request.
- The fallback and its trade-off: plain JSON asked for in the prompt, plus validation and a retry. It needs no API feature, but bad shapes are more likely, so the repair loop runs more often.
- Where strict tool use fits: it shapes tool inputs, not the final answer, and counts toward the same limits, so mark only critical tools strict.

**A common weak answer**

"There's no real downside, it just makes the output reliable." This shows no knowledge of the compile step, the caches or the limits. The opposite weak answer, "it's too restrictive, I just parse the text", gives up layer 1 with no measurement of how often the repair loop then runs.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
