# 2.1 Messages, roles, system prompts, request settings, stop reasons

**Outcome:** you can write a script that holds a multi-turn conversation with a system prompt and reports why the model stopped each time.

**Maturity:** the core of this lesson is **Established**. That means the `messages` list, the `system` parameter, `max_tokens` and `stop_reason`. The docs page is marked `status: stable`. Three model-specific behaviours are moving parts and are best treated as **Emerging**: the mid-conversation `system` message (an instruction added part-way through the conversation), the removal of sampling settings (controls for how random the output is) on newer models, and the removal of prefill (starting the model's reply for it) on newer models. Section 3 explains each. Re-check the docs for those each time. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**Cost note:** this topic calls a model, so running the lab has a small cost. Prices are listed per million tokens (MTok), for input and for output. ([models](https://platform.claude.com/docs/en/models/overview))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Every one of those is built on the request and response you learn here. This is the first lesson that calls the Claude API.
- **R3** — "Write and maintain CLAUDE.md files, prompts, and system instructions that produce consistent, high-quality agent behavior." The system prompt in this lesson is the place where system instructions go in an API call.

**In real systems**

Every Claude application sends a list of messages and reads back one message with a stop reason. A chat product does it. An agent does it many times in a loop.

The next topic, 2.2, builds an agent loop. That loop decides what to do by reading `stop_reason`. If you cannot read stop reasons, you cannot write the loop. The docs say: "Make it a habit to check the `stop_reason` in your response handling logic." ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

---

## 2. Prerequisites

You need three earlier topics.

- **1.5 Calling HTTP APIs.** You must know what a request, a response, a header, a JSON body and a status code are. The Claude API is an HTTP API.
- **1.6 Environment variables and secrets.** You must be able to load an API key from the environment and keep it out of code, logs and error text.
- **1.9 Prompt basics.** You must be able to write a clear instruction and ask for a format. A system prompt is a prompt. Topic 1.9 also covers tokens and the context window through its own prerequisite, 1.8. This lesson uses both words.

Nothing else is assumed beyond basic Python.

**Setup you need before the lab** ([get-started](https://platform.claude.com/docs/en/get-started), [PyPI](https://pypi.org/project/anthropic/))

1. A Claude Console account at https://platform.claude.com/ and an API key from https://platform.claude.com/settings/keys.
2. The key in your environment: `export ANTHROPIC_API_KEY="your-api-key-here"`.
3. A Python project: `python3 -m venv .venv && source .venv/bin/activate`, then `pip install anthropic`. The `anthropic` package needs Python 3.10 or later. The version checked for this lesson is 2.14.0.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The Messages API

The **Messages API** is the HTTP endpoint you call to get a reply from Claude. An **endpoint** is one address on an API that does one job. This one is `POST /v1/messages` on `https://api.anthropic.com`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

The docs' cURL samples send three headers. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

| Header | What it carries |
|---|---|
| `x-api-key` | Your API key. |
| `anthropic-version` | The API version. The docs' samples use `2026-10-21`. |
| `content-type` | `application/json`, because the body is JSON. |

In this lesson you do not build the HTTP request by hand. You use the **SDK** (software development kit): the official Python package `anthropic`. `anthropic.Anthropic()` creates a client, and it reads the key from the environment variable `ANTHROPIC_API_KEY`. ([get-started](https://platform.claude.com/docs/en/get-started))

### 3.2 A message and its role

A **message** is one turn of a conversation. It is a dictionary with two parts.

- `role` — who is speaking.
- `content` — what they said.

There are two roles in the `messages` list. ([api-reference](https://platform.claude.com/docs/en/api/messages))

- `user` — the person, or your program speaking for the person.
- `assistant` — the model.

The docs say: "Our models are trained to operate on alternating `user` and `assistant` conversational turns." So a conversation is a list that goes user, assistant, user, assistant, and so on. ([api-reference](https://platform.claude.com/docs/en/api/messages))

### 3.3 The API is stateless

**Stateless** means the server keeps no memory of your earlier calls. Each request stands alone.

The docs say it directly: "you always send the full conversational history to the API". ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

This is the most important idea in the lesson. By default, the conversation does not live on Anthropic's servers. It lives in a Python list in your script. Every turn, you send the whole list again.

One note. The same docs page says that with "message threads", in beta, the API can keep the conversation, so each later request sends only the new messages. A thread expires 5 minutes after its last request and is deleted no more than 1 hour after its last use. The default Messages API is stateless, and this lesson does not use message threads. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

One consequence: the earlier turns need not have come from Claude. You can write an `assistant` message yourself and put it in the list. The docs call these synthetic `assistant` messages. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

### 3.4 The system prompt

A **system prompt** is a set of instructions that applies to the whole conversation. It tells the model what job it has and how to behave.

It is not a message in the `messages` list. It is a separate, top-level parameter of the request called `system`. Its value is a string. It can also be a list of text blocks, each with `type: "text"` and `text`. ([api-reference](https://platform.claude.com/docs/en/api/messages))

Use the top-level `system` parameter for instructions that apply from the first turn. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

Everything you learned in 1.9 about clear instructions applies to the text you put there.

**A newer option (Emerging).** On newer models you can also put a message with `"role": "system"` inside `messages`. It adds instructions in the middle of a conversation. Four rules apply. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

- It goes right after a `user` turn.
- It cannot be the first entry in `messages`.
- It has the same authority as the top-level `system` field.
- It works only on the models the docs page lists. The list includes Claude Sonnet 5.5 and Claude Haiku 5.5.

Use it for instructions that only become relevant later in the conversation. The example in this lesson uses only the top-level `system` parameter.

### 3.5 Request settings

A **request setting** is a parameter in the request body. Five settings matter in this lesson. Three are required. ([api-reference](https://platform.claude.com/docs/en/api/messages))

| Setting | Required | What it does |
|---|---|---|
| `model` | Yes | The ID of the model to use, for example `claude-haiku-5-5`. |
| `max_tokens` | Yes | "The maximum number of tokens to generate before stopping." |
| `messages` | Yes | The conversation so far. The limit is 100,000 messages per request. |
| `system` | No | The system prompt. |
| `stop_sequences` | No | A list of strings. If the model writes one of them, it stops. |

Two points about `max_tokens`.

- It is a ceiling you set, not a target. The model can stop earlier.
- Some models think before they answer, and have this on by default. **Thinking** means the model writes reasoning tokens before its answer. They count toward `max_tokens`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) The brief found no page that says how thinking tokens are billed, so this lesson makes no billing claim about them.
- The models page lists Thinking as "Adaptive" for Claude Haiku 5.5 and Claude Sonnet 5.5. "Adaptive thinking lets the model decide how much to think." So the lab model, `claude-haiku-5-5`, can emit thinking tokens. They can raise `output_tokens` and use up part of `max_tokens`. ([models](https://platform.claude.com/docs/en/models/overview))

**Settings you must leave out.** **Sampling settings** are settings that control how random the model's choice of each next token is. Their names are `temperature`, `top_p` and `top_k`. They are not supported on Claude 4.7 and later models. They are also not supported on any model once you use API version `2026-10-21`. Setting one returns a 400 error. The docs say to omit them and steer the model with the prompt instead. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

So for a current model, the settings you actually use are the five in the table. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

### 3.6 The response

The response is itself a message object. It has these fields. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages), [get-started](https://platform.claude.com/docs/en/get-started))

| Field | What it holds |
|---|---|
| `id` | An identifier for this response. |
| `type` | The kind of object. |
| `role` | Always `"assistant"`. |
| `content` | A list of blocks. |
| `model` | The model that answered. |
| `stop_reason` | Why the model stopped. |
| `stop_sequence` | The stop sequence that was matched, if one was. |
| `stop_details` | `null` except on a refusal, where it is an object naming the policy category. |
| `usage` | Token counts: `input_tokens` and `output_tokens`. |

A **content block** is one typed item in the `content` list. A text block looks like `{"type": "text", "text": "..."}`. The reply text is inside the blocks, not directly on the response. To get it, walk the list and read the blocks whose `type` is `"text"`. ([get-started](https://platform.claude.com/docs/en/get-started))

### 3.7 Stop reasons

A **stop reason** is the value of `stop_reason` on the response. It says why the model stopped writing. The docs list seven. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

| `stop_reason` | Meaning, in the docs' words |
|---|---|
| `end_turn` | "Claude completed its response naturally" |
| `max_tokens` | "The response reached your `max_tokens` limit" |
| `stop_sequence` | "Claude emitted one of your `stop_sequences`" |
| `tool_use` | "Claude is calling a tool" |
| `pause_turn` | "A server-tool loop reached its iteration limit" |
| `refusal` | "Claude declined to respond" |
| `model_context_window_exceeded` | "The response filled the model's context window" |

In this lesson you will see the first three, and you will handle `refusal`. `tool_use` is the subject of topic 2.2.

**A stop reason is not an error.** A stop reason arrives in a successful response body with valid content. An error is an HTTP 4xx or 5xx status with error details. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) You met status codes in 1.5. Errors from this API are covered in topic 2.4.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant S as Your script (owns the messages list)
    participant A as Claude API (keeps nothing by default)

    Note over S: append user message 1
    S->>A: model, max_tokens, system, messages [u1]
    A-->>S: content blocks, stop_reason, usage
    Note over S: report stop_reason, append assistant message 1
    Note over S: append user message 2
    S->>A: model, max_tokens, system, messages [u1, a1, u2]
    A-->>S: content blocks, stop_reason, usage
    Note over S: report stop_reason, append assistant message 2
```

### How the `messages` list grows

```text
Call 1 sends:  system + [ user 1 ]
Call 2 sends:  system + [ user 1, assistant 1, user 2 ]
Call 3 sends:  system + [ user 1, assistant 1, user 2, assistant 2, user 3 ]
```

The `system` value is the same on every call. It is never inside the list.

### Step by step

1. **Your script creates the client.** The SDK reads the key from `ANTHROPIC_API_KEY`. ([get-started](https://platform.claude.com/docs/en/get-started))
2. **Your script appends a `user` message** to its own `messages` list.
3. **Your script sends the request** to `POST /v1/messages`. The body holds `model`, `max_tokens`, `system` and the whole `messages` list. ([api-reference](https://platform.claude.com/docs/en/api/messages))
4. **The model reads everything you sent.** That is the system prompt and every message. It has nothing else, because the API is stateless. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
5. **The model writes its reply and stops.** Whatever made it stop is recorded as `stop_reason`. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
6. **The response comes back.** It holds `content` blocks, `stop_reason`, `stop_sequence` and `usage`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
7. **Your script reads the text** from the blocks whose type is `"text"`. ([get-started](https://platform.claude.com/docs/en/get-started))
8. **Your script checks `stop_reason`** and reports it. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
9. **Your script appends the reply** to the list as an `assistant` message. If you skip this step, the model will not see its own earlier answer on the next call.
10. **Repeat from step 2** for the next turn.

### What the request and response look like on the wire

This is the JSON body of call 2, and the response to it.

```json
{
  "model": "claude-haiku-5-5",
  "max_tokens": 300,
  "system": "You are a patient Python tutor. Answer in at most three short sentences.",
  "messages": [
    {"role": "user", "content": "What is a list in Python?"},
    {"role": "assistant", "content": "A list is an ordered collection you can change."},
    {"role": "user", "content": "How is a tuple different from it?"}
  ]
}
```

```json
{
  "id": "msg_...",
  "type": "message",
  "role": "assistant",
  "content": [{"type": "text", "text": "A tuple cannot be changed after it is made."}],
  "model": "claude-haiku-5-5",
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "stop_details": null,
  "usage": {"input_tokens": 0, "output_tokens": 0}
}
```

Both shapes were composed by the content team from the field lists in the docs. They are not copied from a docs sample. The `id` and the `usage` numbers are placeholders, and the reply texts are made up. Sources for the fields: [api-reference](https://platform.claude.com/docs/en/api/messages), [working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)

Not run by the content team — you will run and verify it in the lab.

---

## 5. Small working example

The example is one script, shown in two parts. Put Part 2 directly below Part 1 in the same file.

The script plays a Python tutor. It asks three linked questions, so that the second and third only make sense if the model can see the earlier turns. Then it makes two extra calls that force two other stop reasons on purpose.

**Where this code comes from.** No official sample that the content team opened shows `system=` in Python. The `system` parameter is documented in the API reference. So this script is the content team's own composition. It is built from three official samples: the multi-turn request ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)), the stop-reason checks ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) and the loop that reads text blocks ([get-started](https://platform.claude.com/docs/en/get-started)).

### Part 1 — setup and the stop-reason report (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
SYSTEM = "You are a patient Python tutor. Answer in at most three short sentences."

def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")

def report(label, response):
    reason = response.stop_reason
    if reason == "end_turn":
        note = "finished naturally"
    elif reason == "max_tokens":
        note = "CUT OFF at the max_tokens limit; the text is incomplete"
    elif reason == "stop_sequence":
        note = f"stopped at sequence {response.stop_sequence!r}"
    elif reason == "refusal":
        note = "the model declined to respond"
    else:
        note = "WARNING: this script has no branch for this reason"
    usage = response.usage
    print(f"[{label}] stop_reason={reason} | {note} | "
          f"in={usage.input_tokens} out={usage.output_tokens}")
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `anthropic.Anthropic()` builds the client. It reads the key from `ANTHROPIC_API_KEY`. The key never appears in the script, as you practised in 1.6. ([get-started](https://platform.claude.com/docs/en/get-started))
- `MODEL` holds the model ID in one place. `claude-haiku-5-5` is the fastest current model and is priced from $0.10 per million input tokens and $0.50 per million output tokens. ([models](https://platform.claude.com/docs/en/models/overview)) Using a cheap model while learning is the content team's advice.
- `SYSTEM` is the system prompt. It gives the model a job and a length limit. It is a plain string. ([api-reference](https://platform.claude.com/docs/en/api/messages))
- `text_of` walks `response.content` and joins the text of every block whose type is `"text"`. This is the pattern from the official quickstart. ([get-started](https://platform.claude.com/docs/en/get-started))
- `report` has one explicit branch per stop reason this script can meet. The first three notes match the docs' meanings. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- `response.stop_sequence` holds the text of the stop sequence that was matched. ([api-reference](https://platform.claude.com/docs/en/api/messages))
- The `else` branch prints a warning instead of crashing. This is the content team's advice: the list of stop reasons can grow, so an unknown value should be a warning.
- The `print` line uses a fixed format with `stop_reason` and both token counts. This is the content team's advice too. A fixed format lets you compare repeated runs, as you did in 1.9.

### Part 2 — the conversation and two probes (learning prototype)

```python
messages = []
questions = [
    "What is a list in Python?",
    "How is a tuple different from it?",
    "Which of the two suits the days of the week?",
]
for turn, question in enumerate(questions, start=1):
    messages.append({"role": "user", "content": question})
    response = client.messages.create(
        model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
    )
    print(text_of(response))
    report(f"turn {turn}", response)
    if response.stop_reason != "end_turn":
        break  # do not build on an incomplete or refused reply
    messages.append({"role": "assistant", "content": text_of(response)})

# Two probes. They use a copy of the history, so the conversation is not changed.
probe = messages + [{"role": "user", "content": "Count from 1 to 10."}]

cut = client.messages.create(
    model=MODEL, max_tokens=1, system=SYSTEM, messages=probe
)
report("probe max_tokens", cut)

halted = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=probe,
    stop_sequences=["5"],
)
print(text_of(halted))
report("probe stop_sequence", halted)
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `messages = []` is the conversation. It lives only in this script. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
- The second and third questions say "it" and "the two". They depend on earlier turns. If the model answers them sensibly, you have proof that the history was sent.
- `messages.append({"role": "user", ...})` adds the new user turn before the call.
- `client.messages.create(...)` sends the three required settings plus `system`. Note that `system=SYSTEM` is its own argument. It is not an entry in `messages`. ([api-reference](https://platform.claude.com/docs/en/api/messages))
- `messages=messages` sends the full list every time. That is what "stateless" requires. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
- `report(...)` runs on every turn, before anything else is decided. This is the habit the docs ask for. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- `if response.stop_reason != "end_turn": break` stops the conversation when a reply did not finish naturally. This is the content team's own design choice. It keeps a cut-off or refused reply out of the history.
- `messages.append({"role": "assistant", "content": text_of(response)})` saves the reply as a plain string, the same form as the docs' `{"role": "assistant", "content": "Hello!"}` sample. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) Now the list alternates user, assistant, user, as the docs describe. ([api-reference](https://platform.claude.com/docs/en/api/messages))
- `probe = messages + [...]` builds a new list. The two probe calls do not change `messages`.
- `max_tokens=1` forces the `max_tokens` stop reason. The docs' own `max_tokens: 1` example is a prefill request on Claude Opus 4.5, a model that accepts prefill. Its response shows `"stop_reason": "max_tokens"`. The page does not show the result on Haiku 5.5, so observe it in the lab. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
- `stop_sequences=["5"]` asks the model to stop when it writes `5`. If it does, `stop_reason` is `"stop_sequence"` and `response.stop_sequence` holds the matched text. ([api-reference](https://platform.claude.com/docs/en/api/messages)) In the lab, look at where the printed text ends.

**What you should expect, and what you must check in the lab**

- Three turn lines, most likely with `end_turn`. This is not guaranteed. The lab model lists Thinking as Adaptive, so thinking tokens may count toward `max_tokens`, and a turn can end with `max_tokens` instead. Thinking tokens can also make `out=` larger than the visible text suggests. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) If that happens, the report line tells you, and the script stops the conversation.
- The `in=` number should grow from turn to turn, because each call sends a longer list. This follows from the code. Confirm it with your own numbers.
- One probe line with `max_tokens` and one with `stop_sequence`. That gives you three different stop reasons in one run.

**What this prototype does not do**

- It does not handle API errors such as a wrong key or a rate limit. Those are HTTP 4xx and 5xx errors, not stop reasons. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) Topic 2.4 covers them.
- It does not continue a cut-off reply. The documented actions for `max_tokens` are to raise `max_tokens` or to continue the response. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- It does not take questions from the keyboard. The questions are fixed so that repeated runs can be compared.

---

## 6. Real-world use

A production system keeps the same shape. The differences are in what surrounds the call.

**The history is stored somewhere durable.** The API is stateless, so the application owns the conversation. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) In this lesson it is a Python list that disappears when the script ends. Where a real product stores it is outside this brief. Topic 6.3 covers saving and resuming.

**Every stop reason has a branch.** ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

- `max_tokens` — raise `max_tokens` or continue the response. The stop-reasons page shows a notice example (`[Response truncated due to context window limit]`) for context-window truncation. Applying the same practice to `max_tokens`, so the reader knows the text is incomplete, is the content team's choice.
- `refusal` — it arrives as a normal HTTP 200, not as an error. So error handling alone will never catch it. A `stop_details` object identifies the policy category. It is `null` for all other stop reasons. The documented action is to read `stop_details` and retry on another Claude model. Claude Haiku 5.5, the lab model, has no server-side fallback, so its retry needs client-side fallback. A `reasoning_extraction` refusal is an exception: change the prompt instead of retrying on another model. In this lesson's exercise the script only stops and reports a refusal. Fallback handling is out of scope. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- `model_context_window_exceeded` — on Claude 4.5 and later the API can return it. Earlier models need the beta header `model-context-window-exceeded-2025-08-26`.
- `tool_use` — run the tool and call again. That is topic 2.2.

**Empty replies are handled.** Claude sometimes returns about 2 to 3 tokens with no content and `stop_reason: "end_turn"`. The docs list two common causes: adding text blocks right after tool results, and sending Claude's completed response back without adding anything. The second applies to plain conversations like this lesson's. If you append an assistant reply and send it again with no new user turn, Claude has already decided it is done, so it stays done. Do not retry the same request unmodified. If the problem persists, add a continuation prompt such as "Please continue" in a new user message. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**The system prompt is treated as a maintained artefact.** This is what JD line R3 describes. Instructions that apply from the first turn go in the top-level `system` parameter. Instructions that become relevant later can go in a mid-conversation `system` message, on the models that support it. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**Behaviour is controlled by instructions, not by sampling settings.** Sampling settings are not supported on current models, so the docs say to use prompting instead. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**The model is chosen on purpose.** Claude Sonnet 5.5 (`claude-sonnet-5-5`) is described as "the best combination of speed and intelligence", at $2 per million input tokens and $10 per million output tokens. Claude Haiku 5.5 (`claude-haiku-5-5`) is the fastest, from $0.10 and $0.50. Both have a context window of 1M tokens and a maximum output of 128K tokens. ([models](https://platform.claude.com/docs/en/models/overview)) Topic 11.2 covers model selection.

**Observability and cost (content team's advice, not from the docs).** Log `stop_reason` and `usage` for every call. Never print the API key or put it in an error message, as in 1.6.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **You carry the whole history every time.** The API is stateless, so every call sends every earlier turn. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) In the example, that is why the input token count should grow each turn. A long conversation can also fill the context window, which is what `model_context_window_exceeded` reports. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) Topic 8.1 deals with this.
- **`max_tokens` is a blunt control.** It cuts the reply off wherever the limit falls. On models that think by default, thinking uses up part of it. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
- **A system prompt is an instruction, not a guarantee.** The docs say a system-prompt instruction does not guarantee how the response starts. Check the text in code. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
- **No sampling settings on current models.** `temperature`, `top_p` and `top_k` return a 400 error. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Mid-conversation `"role": "system"` message | Adds instructions part-way through, with the same authority as `system`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) | Works only on the listed newer models. Cannot be the first entry. | Emerging |
| Prefill | A final `assistant` message that Claude continues. It was used to force how a reply starts. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) | Accepted only by Claude 4.5 and earlier. All other models return a 400 error. Instead, end `messages` with a `user` message and describe the format in the system prompt. | Being removed; do not build on it |
| `stop_sequences` | Stops the reply at a marker you choose. ([api-reference](https://platform.claude.com/docs/en/api/messages)) | Only useful when you can rely on the marker appearing. | Established |
| The `ant` command-line tool | A quick check from the terminal with no Python: `ant messages create ...`. ([get-started](https://platform.claude.com/docs/en/get-started)) | Good for a first check, not for a multi-turn program. | Not covered in this lesson |

**When not to use what this lesson teaches**

- Do not use a system prompt to make a hard guarantee about format. Check the output in code. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) Topic 2.3 covers structured output.
- Do not use a tiny `max_tokens` to make answers short. It cuts the answer off. Ask for a short answer in the system prompt, as the example does, and keep `max_tokens` as a safety ceiling. This is the content team's reading of how `max_tokens` behaves, not a statement from the docs.
- Do not use prefill or sampling settings on a current model. Both return a 400 error. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

---

## 8. Common mistakes

**1. Not appending the assistant reply**

- *How to spot it:* the model answers a follow-up question as if it had never seen the first one. Print `len(messages)` each turn. It should grow by two per turn.
- *How to fix it:* after every call, append an `assistant` message with the reply. The API keeps nothing for you. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) The content team sees this as the most common multi-turn bug.

**2. Sending only the newest message**

- *How to spot it:* the call uses `messages=[{"role": "user", "content": question}]` instead of the full list. The symptom is the same as mistake 1.
- *How to fix it:* pass the whole list every time. "You always send the full conversational history to the API." ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**3. Putting the system prompt first in `messages`**

- *How to spot it:* the first entry of `messages` is `{"role": "system", ...}`.
- *How to fix it:* move it to the top-level `system` parameter. A `system` message cannot be the first entry. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**4. Treating the response as a string**

- *How to spot it:* the code prints `response` or `response.content` and shows a list of block objects instead of clean text.
- *How to fix it:* loop over `response.content` and read `block.text` where `block.type == "text"`. ([get-started](https://platform.claude.com/docs/en/get-started))

**5. Never checking `stop_reason`**

- *How to spot it:* an answer ends in the middle of a sentence and the program carries on as if it were complete.
- *How to fix it:* check `stop_reason` on every response. On `max_tokens`, raise the limit or continue the response. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) Telling the reader the text is incomplete is the content team's choice.

**6. Expecting an exception for a refusal or a cut-off reply**

- *How to spot it:* the only handling is a `try` / `except` around the call, and a refused or cut-off reply is passed on as a normal answer.
- *How to fix it:* stop reasons are not errors. A `refusal` arrives as HTTP 200. Branch on `stop_reason` as well as catching errors. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**7. Setting `temperature`**

- *How to spot it:* a 400 error on a request that has `temperature`, `top_p` or `top_k`.
- *How to fix it:* remove the setting. Write the behaviour you want as an instruction in the system prompt. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**8. Ending `messages` with an `assistant` message on a current model**

- *How to spot it:* a 400 error, and the last entry in `messages` has role `assistant`. This is prefill.
- *How to fix it:* end `messages` with a `user` message. Describe the format you want in the system prompt, then check the text in code. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**9. `max_tokens` too small for a model that thinks**

- *How to spot it:* `stop_reason` is `max_tokens` and there is little or no text, even though the limit looked large enough for the answer.
- *How to fix it:* raise `max_tokens`. Thinking tokens count toward it on models with thinking on by default. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))

**10. Retrying an empty reply unchanged**

- *How to spot it:* a response with `end_turn`, almost no output tokens and no text, and a loop that sends the same request again. A common cause in a plain conversation is appending the assistant reply and calling again with no new user turn.
- *How to fix it:* do not retry it unmodified. Always end `messages` with a new user turn. If the problem persists, add a continuation prompt such as "Please continue" in a new user message. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**11. Crashing on a stop reason you did not plan for**

- *How to spot it:* a `KeyError` or an unhandled branch when a new `stop_reason` value appears.
- *How to fix it:* add an `else` branch that logs a warning. This is the content team's advice, because the list can grow.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. The API is stateless. So how does the model "remember" your first question when you ask the third? Say exactly what your script sends on call 3, where the system prompt sits in that request, and what would happen if you forgot to append the assistant replies.
2. A reply stops in the middle of a sentence and no exception was raised. Which field tells you why, what value do you expect, and what two things can you do about it? Then explain why a `try` / `except` around the call would never have caught this.
3. A colleague wants every answer to be short and consistent. They suggest `temperature=0` and `max_tokens=20`. Explain what each of those would actually do on a current model, and what you would do instead.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Using the Messages API — https://platform.claude.com/docs/en/build-with-claude/working-with-messages
- Handling stop reasons — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons (the brief read the first 100,000 of 124,071 characters)
- Get started with Claude — https://platform.claude.com/docs/en/get-started
- Messages API reference — https://platform.claude.com/docs/en/api/messages (the brief read only the first 100,000 characters of a 1.3M-character page)
- Models overview — https://platform.claude.com/docs/en/models/overview
- `anthropic` on PyPI — https://pypi.org/project/anthropic/

**Not verified in the brief — check in the lab before relying on it**

- The example script is the content team's own composition and has not been run. No official Python sample using `system=` was found on the pages opened.
- Whether the SDK's content block objects may be passed back as assistant content was not verified, so the example passes plain text instead.
- How thinking tokens are billed was not found on any opened page.
- Whether the text of a matched stop sequence is included in the returned text was not in the brief. Observe it in the lab.
- The range and default of `temperature`, and details of `top_p` and `top_k`, were not read. Only the "not supported" note was confirmed.
- The exact field names inside `stop_details` were not read.
- Which API version the `anthropic` 2.14.0 package sends was not confirmed. The docs' cURL samples use `2026-10-21`.
- The last part of the stop-reasons page (streaming details and `pause_turn` retry examples) was not read.
