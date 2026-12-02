# Cheat sheet 2.1 — Messages, roles, system prompts, request settings, stop reasons

**What it is:** the Messages API (`POST /v1/messages`) is stateless, so your script keeps the `messages` list, sends all of it each turn with a top-level `system` prompt, and reads `stop_reason` on every reply.

**Maturity:** core (`messages`, `system`, `max_tokens`, `stop_reason`) is **Established**. The mid-conversation `system` message, removal of sampling settings, and removal of prefill are **Emerging**; re-check the docs. Code in the lesson is "Not run by the content team", so run it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Message | One turn: `{"role": ..., "content": ...}` |
| Role | `user` (person or your program) or `assistant` (model) |
| Stateless | Server keeps nothing between calls; you resend full history |
| System prompt | Top-level `system` param: instructions for the whole conversation |
| Content block | One typed item in `response.content`, e.g. `{"type": "text", "text": ...}` |
| `max_tokens` | Required ceiling on generated tokens; not a target |
| `stop_sequences` | List of strings; model stops when it writes one |
| Stop reason | `response.stop_reason`: why the model stopped |
| Sampling settings | `temperature`, `top_p`, `top_k`; unsupported on current models |
| Prefill | Final `assistant` message Claude continues; 400 on current models |
| Thinking | Reasoning tokens written before the answer; count toward `max_tokens` |

## 2. How it works

1. Create the client (`anthropic.Anthropic()` reads `ANTHROPIC_API_KEY`).
2. Append a `user` message to your list.
3. Send `model`, `max_tokens`, `system`, and the whole `messages` list.
4. Model sees only what you sent, writes a reply, stops.
5. Read text from blocks where `type == "text"`.
6. Check and log `stop_reason` and `usage`.
7. Append the reply as an `assistant` message (the lesson's loop breaks on any `stop_reason` other than `end_turn`), then repeat.

```text
Call 1: system + [u1]
Call 2: system + [u1, a1, u2]
Call 3: system + [u1, a1, u2, a2, u3]     (system never inside the list)
```

## 3. Syntax and commands

```bash
export ANTHROPIC_API_KEY="your-api-key-here"
python3 -m venv .venv && source .venv/bin/activate
pip install anthropic
```

```python
client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
MODEL = "claude-haiku-5-5"

def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")
```

```python
messages.append({"role": "user", "content": question})
response = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
)
```

```python
messages.append({"role": "assistant", "content": text_of(response)})
```

```python
client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=probe,
    stop_sequences=["5"],
)
```

Response fields: `id`, `type`, `role`, `content`, `model`, `stop_reason`, `stop_sequence`, `stop_details` (null except refusal), `usage.input_tokens`, `usage.output_tokens`.

HTTP headers (docs cURL samples): `x-api-key`, `anthropic-version` (samples use `2026-10-21`), `content-type: application/json`.

Stop reasons (7): `end_turn` (finished naturally), `max_tokens` (hit limit, cut off), `stop_sequence` (wrote your sequence), `tool_use` (calling a tool; topic 2.2), `pause_turn` (server-tool loop hit iteration limit), `refusal` (declined), `model_context_window_exceeded` (filled context window).

## 4. Decision rules

- Use top-level `system` for instructions from turn 1; not as `{"role": "system"}` first in `messages` (not allowed).
- Use a mid-conversation `"role": "system"` message (**Emerging**) for instructions that matter later, right after a `user` turn, on listed models only (includes Sonnet 5.5, Haiku 5.5); not as the first entry.
- Use the system prompt to control length, tone, format; not `temperature`/`top_p`/`top_k` (400 error).
- Use `max_tokens` as a safety ceiling above expected length; not to make answers short (cuts mid-sentence).
- Use `stop_sequences` only when you can rely on the marker appearing.
- Append the reply and continue only on `end_turn`; on any other reason, break so a cut-off or refused reply stays out of the history.
- Use a code check for must-have format; not trust in the prompt alone (an instruction is not a guarantee).
- Use `claude-haiku-5-5` while learning (cheap).
- Do not build on prefill or message threads (beta; this lesson does not use them).

## 5. Common mistakes (mistake → fix)

- Not appending the assistant reply → append after every call; `len(messages)` should grow by 2 per turn.
- Sending only the newest message → send the whole list every time.
- `{"role": "system"}` first in `messages` → move to `system=`.
- Printing `response.content` → loop blocks, read `.text` where `type == "text"`.
- Never checking `stop_reason` → check every response; on `max_tokens` raise the limit or continue.
- Relying on `try`/`except` for refusal or cut-off → they are HTTP 200, not errors; branch on `stop_reason`.
- Setting `temperature` → remove; put the behaviour in the system prompt.
- Ending `messages` with an `assistant` message (prefill) → end with `user`; describe format in `system`.
- `max_tokens` too small on a thinking model → raise it; thinking counts toward it.
- Retrying an empty reply unchanged → add a new user turn, or "Please continue" as a last resort.
- No branch for a new stop reason → end the `if`/`elif` chain with an `else` that prints a warning, as `report()` does.

## 6. Numbers and limits

- `messages` limit: 100,000 per request (api-reference).
- Errors are HTTP 4xx/5xx; stop reasons come in a successful body (stop-reasons).
- Empty reply: about 2 to 3 tokens, no content, `end_turn` (stop-reasons).
- Sampling settings unsupported on Claude 4.7 and later, and on any model from API version `2026-10-21` (working-with-messages).
- Prefill accepted only by Claude 4.5 and earlier (working-with-messages).
- `model_context_window_exceeded`: returned on Claude 4.5 and later; earlier models need beta header `model-context-window-exceeded-2025-08-26` (stop-reasons).
- Message threads (beta): expire 5 minutes after last request, deleted within 1 hour of last use (working-with-messages).
- Sonnet 5.5 is described as "the best combination of speed and intelligence" (models). Haiku 5.5: from $0.10 input / $0.50 output per MTok. Sonnet 5.5: $2 / $10 per MTok. Both: 1M context, 128K max output (models).
- Package `anthropic` 2.14.0 (checked 2026-11-25), needs Python 3.10 or later (PyPI).
- Not verified: how thinking tokens are billed; whether matched stop-sequence text appears in the output (observe in the lab).

## 7. Interview one-liners

- **Where does the conversation live?** In your program's list; the API is stateless, so every call resends the whole `messages` list.
- **What is a stop reason?** The `stop_reason` field saying why the model stopped; it is not an error, it arrives in an HTTP 200 body.
- **What do you do per value?** Only `end_turn` is complete; on `max_tokens` raise the limit or continue and flag as incomplete; on `refusal` stop and report; unknown gets a warning, not a crash.
- **Why not `temperature=0` and low `max_tokens`?** Sampling settings return a 400 on current models, and `max_tokens` is a ceiling that cuts mid-sentence; put length and tone in the system prompt.
- **Where do system instructions go?** Top-level `system` (string or text blocks), sent every request; a mid-conversation `system` message is **Emerging**, never first. Check output in code.

## 8. Self-check (explain it back)

1. The API is stateless: what exactly does call 3 send, where does the system prompt sit, and what happens if you forget to append the assistant replies?
2. A reply stops mid-sentence and no exception was raised: which field tells you why, what value do you expect, what two things can you do, and why would `try`/`except` never catch it?
3. A colleague suggests `temperature=0` and `max_tokens=20` for short, consistent answers: what would each do on a current model, and what would you do instead?

## 9. Links

- Using the Messages API (Essential, 25 min): https://platform.claude.com/docs/en/build-with-claude/working-with-messages
- Handling stop reasons (Essential, 20 min): https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Get started with Claude (Essential, 15 min): https://platform.claude.com/docs/en/get-started
