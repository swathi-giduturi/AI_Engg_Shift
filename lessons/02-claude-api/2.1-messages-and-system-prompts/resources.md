# Resource brief: 2.1 Messages, roles, system prompts, request settings, stop reasons

Outcome: write a script that holds a multi-turn conversation with a system prompt and reports why the model stopped each time. Prerequisites: 1.5, 1.6, 1.9. JD: R1, R3. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. The API reference page (`/api/messages`) is 1.3M characters and only the first 100,000 were read. The stop-reasons page was read for its first 100,000 of 124,071 characters.

## 1. Key facts

1. The endpoint is `POST /v1/messages`, base `https://api.anthropic.com`. cURL samples send headers `x-api-key: $ANTHROPIC_API_KEY`, `anthropic-version: 2026-10-21` and `content-type: application/json`. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
2. Required body parameters: `model`, `max_tokens` ("The maximum number of tokens to generate before stopping") and `messages` (array of `MessageParam`, limit of 100,000 messages per request). https://platform.claude.com/docs/en/api/messages
3. The Messages API is stateless: "you always send the full conversational history to the API". The learner's script must keep the `messages` list and resend it every turn. The same page then says: "With message threads, in beta, the API can keep the conversation, so that each later request sends only the new messages. A thread expires 5 minutes after its last request and is deleted no more than 1 hour after its last use." So stateless is the default; the beta message-threads feature exists but this lesson does not use it. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
4. Earlier turns need not come from Claude; you can use synthetic `assistant` messages. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
5. Roles in `messages`: `user` and `assistant`. "Our models are trained to operate on alternating `user` and `assistant` conversational turns." https://platform.claude.com/docs/en/api/messages
6. The system prompt is the top-level `system` parameter (a string, or an array of `TextBlockParam` with `type: "text"` and `text`). It is not a message in `messages`. https://platform.claude.com/docs/en/api/messages
7. A `"role": "system"` message may be placed in `messages` right after a user turn to add instructions mid-conversation. It cannot be the first entry. It has the same authority as the top-level `system` field. It works on newer models only (listed on the page, including Claude Sonnet 5.5 and Haiku 5.5). https://platform.claude.com/docs/en/build-with-claude/working-with-messages
8. Guidance on which to use: top-level `system` for instructions that apply from the first turn; a mid-conversation system message for instructions that become relevant later. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
9. The response is a message object with `id`, `type`, `role: "assistant"`, `content` (a list of blocks such as `{"type": "text", "text": ...}`), `model`, `stop_reason`, `stop_sequence`, `stop_details` (`null` except on a refusal, where it is an object naming the policy category; the get-started sample response shows it as null) and `usage` (`input_tokens`, `output_tokens`). The reply text is in `content` blocks, so read the blocks with `block.type == "text"`. https://platform.claude.com/docs/en/build-with-claude/working-with-messages and https://platform.claude.com/docs/en/get-started
10. `stop_sequences` is an optional array of strings. If one is hit, `stop_reason` is `"stop_sequence"` and the response `stop_sequence` field holds the matched text. https://platform.claude.com/docs/en/api/messages
11. `stop_reason` values and meaning (docs table): `end_turn` "Claude completed its response naturally"; `max_tokens` "The response reached your `max_tokens` limit"; `stop_sequence` "Claude emitted one of your `stop_sequences`"; `tool_use` "Claude is calling a tool"; `pause_turn` "A server-tool loop reached its iteration limit"; `refusal` "Claude declined to respond"; `model_context_window_exceeded` "The response filled the model's context window". https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
12. Documented actions: `max_tokens` means raise `max_tokens` or continue the response. If the truncated response ends in an incomplete `tool_use` block, retry with higher `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
13. `refusal` is returned as a normal HTTP 200, not an error. A `stop_details` object identifies the policy category, and is `null` for all other stop reasons. Documented action: "You can usually get a response to a refused request by retrying it on another Claude model" (works for Claude Haiku 5.5 among others); the page says its "Refusals and fallback" page shows how to set up that retry (not opened in this run). "Claude Haiku 5.5 has no server-side fallback, so set up its retry with client-side fallback." A `reasoning_extraction` refusal is an exception: "change the prompt instead of retrying on another model". The lab model is `claude-haiku-5-5`, so this applies; the exercise only stops and reports a refusal and fallback handling is out of scope. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
14. `model_context_window_exceeded`: on Claude 4.5 and later the API can return it; earlier models need the beta header `model-context-window-exceeded-2025-08-26`. The doc's sample reads it via `client.beta.messages.create`. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
15. Best practice: "Make it a habit to check the `stop_reason` in your response handling logic." The page's "Handle truncated responses gracefully" example appends a notice to the text for truncation: `[Response truncated due to context window limit]` for `model_context_window_exceeded` (its helper also has `[Response truncated due to max_tokens limit]` for `max_tokens`). The `max_tokens` row of the table says only "Raise `max_tokens` or continue the response." https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
16. Stop reasons are not errors. Stop reasons come in a successful response body with valid content. Errors are HTTP 4xx or 5xx with error details. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
17. Empty response: Claude sometimes returns about 2-3 tokens with no content and `stop_reason: "end_turn"`. The page says this "typically occurs when Claude determines that the assistant turn is complete, particularly after tool results". Common causes (two): "Adding text blocks immediately after tool results" and "Sending Claude's completed response back without adding anything (Claude already determined it's done, so it will remain done)". The second applies to plain conversations: appending an assistant reply with no new user turn is a cause. Fix: send tool results as the only content in the user message; if the problem persists, add a continuation prompt in a new user message rather than resending the empty response. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
18. Sampling settings: `temperature`, `top_p` and `top_k` are NOT supported on Claude 4.7 and later models, or on any model starting with API version `2026-10-21`. The page says setting a non-default value returns a 400 error, and from `2026-10-21` any value does. It says to omit them and use prompting instead. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
19. Because of fact 18, the usable request settings for a current model are `model`, `max_tokens`, `system`, `messages` and `stop_sequences`. (The `temperature` range and default are not on the page section read; see section 8.) https://platform.claude.com/docs/en/build-with-claude/working-with-messages
20. Prefill (a final `assistant` message that Claude continues) is accepted only by Claude 4.5 and earlier models. All other models return a 400 error. Alternatives: end `messages` with a `user` message and describe the format in the system prompt. A system-prompt instruction does not guarantee how the response starts, so check the text in code. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
21. On models with thinking on by default, thinking tokens also count toward `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
22. The models overview table lists Thinking as "Adaptive" for Claude Haiku 5.5 and Claude Sonnet 5.5 (and "Adaptive (always on)" for Fable 5.2 and Opus 5.5). Defined there: "Adaptive thinking lets the model decide how much to think, steered by effort." Default effort is `medium` for Haiku 5.5 and `high` for Sonnet 5.5. So the lab model can emit thinking tokens, which raise `output_tokens` and count toward `max_tokens`. https://platform.claude.com/docs/en/models/overview
22b. Current models: Sonnet 5.5 (`claude-sonnet-5-5`) is "the best combination of speed and intelligence", priced $2 per million input tokens and $10 per million output tokens. Haiku 5.5 (`claude-haiku-5-5`) is "From $0.10 / input MTok, From $0.50 / output MTok", the fastest. Context window 1M tokens, max output 128K tokens for these. https://platform.claude.com/docs/en/models/overview
23. SDK use: `anthropic.Anthropic()` reads the key from the environment variable `ANTHROPIC_API_KEY`. https://platform.claude.com/docs/en/get-started
24. The doc's `max_tokens: 1` example is a prefill request ("The answer is (") on `claude-opus-4-5-20251101` (Claude Opus 4.5, a model that accepts prefill), not a plain request on a current model. Its response shows `"stop_reason": "max_tokens"` with `output_tokens` 1. The page does not show the result of `max_tokens=1` on Haiku 5.5, so the lab step is "observe it". https://platform.claude.com/docs/en/build-with-claude/working-with-messages

## 2. Setup facts

- Create a Claude Console account at https://platform.claude.com/ and create an API key at https://platform.claude.com/settings/keys. https://platform.claude.com/docs/en/get-started
- Set the key: `export ANTHROPIC_API_KEY="your-api-key-here"`. https://platform.claude.com/docs/en/get-started
- Python project: `python3 -m venv .venv && source .venv/bin/activate` then `pip install anthropic`. https://platform.claude.com/docs/en/get-started
- Package `anthropic` requires Python 3.10 or later. https://pypi.org/project/anthropic/
- Model ID for this lesson (cheaper than the docs' `claude-opus-5-5`): `claude-sonnet-5-5` ($2/$10 per MTok) or `claude-haiku-5-5` (from $0.10/$0.50 per MTok). https://platform.claude.com/docs/en/models/overview
- Cost: the models overview lists prices per million tokens (MTok) for input and output, for example Sonnet 5.5 at $2 / input MTok and $10 / output MTok. https://platform.claude.com/docs/en/models/overview
- The docs also offer a CLI sign-in (`ant auth login`) as an alternative to an API key; this lesson uses the key. https://platform.claude.com/docs/en/get-started
- No opened page states how thinking tokens are billed. The pages say only that thinking tokens count toward `max_tokens` and can raise `output_tokens`. Any claim that they are "billed as output" is the content team's inference, not a documented fact.
- Optional CLI check: `brew install anthropics/tap/ant`, then `ant messages create --model claude-opus-5-5 --max-tokens 1024 --message '{role: user, content: "Hello, Claude"}'`. https://platform.claude.com/docs/en/get-started

## 3. Reference code

### A. Multi-turn request (Python, official)

Source: https://platform.claude.com/docs/en/build-with-claude/working-with-messages

```python
message = anthropic.Anthropic().messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[
        {"role": "user", "content": "Hello, Claude"},
        {"role": "assistant", "content": "Hello!"},
        {"role": "user", "content": "Can you describe LLMs to me?"},
    ],
)
print(message)
```

Unchanged.

### B. Stop-reason checks (Python, official)

Source: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons

```python
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    stop_sequences=["END", "STOP"],
    messages=[{"role": "user", "content": "Generate text until you say END"}],
)

if response.stop_reason == "stop_sequence":
    print(f"Stopped at sequence: {response.stop_sequence}")
```

Unchanged. Companion snippets on the same page: `if response.stop_reason == "max_tokens": print("Response was cut off at token limit")` and `if response.stop_reason == "refusal": print("Claude was unable to process this request")`.

### C. Quickstart reading the text blocks (Python, official)

Source: https://platform.claude.com/docs/en/get-started

```python
import anthropic

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[
        {
            "role": "user",
            "content": "What should I search for to find the latest developments in renewable energy?",
        }
    ],
)

for block in message.content:
    if block.type == "text":
        print(block.text)
```

Unchanged.

Note: no official sample opened shows `system=` in Python. The `system` parameter is documented on the API reference page (fact 6). The lesson writer must build the system-prompt version themselves from A and B and mark it as our own composition. It was not run in this job.

## 4. Versions (checked 2026-11-25)

- Python package `anthropic`: 2.14.0, released November 24, 2026, requires Python 3.10 or later. https://pypi.org/project/anthropic/
- API version header in the docs' samples: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/working-with-messages
- Model IDs: `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`, `claude-fable-5-2`. https://platform.claude.com/docs/en/models/overview
- The docs' samples mostly use `claude-opus-5-5`. The docs' default advice: start with Opus 5.5 for most workloads. https://platform.claude.com/docs/en/models/overview
- The CLI `ant` is shown at version 2.14.0 in the install step. https://platform.claude.com/docs/en/get-started

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Using the Messages API | https://platform.claude.com/docs/en/build-with-claude/working-with-messages | Basic request and response, multi-turn, system role, prefill, sampling note | 1.5, 1.6 | 25 min | Essential |
| Handling stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | Every `stop_reason`, empty responses, refusals, stop reasons vs errors | 1.5 | 20 min | Essential |
| Get started with Claude | https://platform.claude.com/docs/en/get-started | Console account, API key, `ANTHROPIC_API_KEY`, first Python call | 1.6 | 15 min | Essential |
| Messages API reference | https://platform.claude.com/docs/en/api/messages | Full parameter list: `system`, `stop_sequences`, `max_tokens`, roles | 1.5 | 20 min | Optional |
| Models overview | https://platform.claude.com/docs/en/models/overview | Model IDs, pricing, context window, max output | none | 10 min | Optional |

## 6. Maturity

Established for the Messages API basics (messages list, `system`, `max_tokens`, `stop_reason`): the page metadata says `status: stable`. Model-specific behaviour changes quickly: sampling parameters were removed on newer models, prefill is gone on newer models, and mid-conversation `system` messages work only on listed models. Treat those as moving parts and re-check the docs.

## 7. Team advice, not from the docs

- Keep the conversation as a Python list of dicts and append the assistant reply (`response.content`, or its text) after every call. Forgetting this is the most common multi-turn bug.
- Log `stop_reason` and `usage` for every turn; make the script print them in a fixed format so repeated runs can be compared (links to 1.9).
- Handle each stop reason in code with an explicit branch, and treat an unknown value as a warning, not a crash, because the list can grow.
- Use a cheap model (`claude-haiku-5-5`) while learning, and keep `max_tokens` small to limit cost.
- Show `max_tokens=1` or a very small value on purpose to see `max_tokens`, and a `stop_sequences` value to see `stop_sequence`, so the learner sees at least three different reasons.
- Never print the API key or put it in an error message (links to 1.6).
- Prompts that rely on a `temperature` setting will fail on current models. Teach "write the instruction in the system prompt" as the control, and remind the learner that 1.7's sampling ideas apply to older models.

## 8. Could not verify

- The `temperature` range and default, `top_p` and `top_k`: the API reference text read did not include them (truncated at 100,000 of 1.3M characters). Only the "not supported" note on the working-with-messages page was confirmed.
- The `x-api-key` and `content-type` header lines on the API reference page itself were not in the excerpt; they were confirmed from the cURL samples on other pages.
- A Python sample using `system=` was not found on an opened page. No code in this brief was run.
- The last 24,071 characters of the stop-reasons page (streaming details, `pause_turn` retry examples) were not read.
- The migration page for `2026-10-21` was opened but its sampling section was not read in detail (output too large). Which SDK version first uses `2026-10-21` was not confirmed; `anthropic` 2.14.0 is the latest on PyPI.
- Exact `stop_details` field names were not read.
