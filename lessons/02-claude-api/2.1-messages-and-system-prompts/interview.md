# 2.1 Interview questions — messages, system prompts and stop reasons

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R1 (design and develop agents on the Claude API) and R3 (write prompts and system instructions that produce consistent behaviour).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my intake script I ..." is stronger than a general statement.

---

## Question 1 — Walk me through a multi-turn conversation with the Claude API. Where does the conversation live?

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- The API is stateless. The server keeps nothing between calls. The conversation lives in a list in your own program.
- Each request to `POST /v1/messages` carries `model`, `max_tokens` and the whole `messages` list, plus the optional `system` prompt.
- `messages` alternates `user` and `assistant` turns. After each call you append the reply as an `assistant` message, then the next `user` message, and send everything again.
- The response is a message object: `content` blocks, `stop_reason`, `usage`. The text is read from the blocks whose type is `text`.
- One consequence: the history is whatever you send. You can write an `assistant` turn yourself, and the model treats it as its own.
- Another consequence: input tokens grow every turn, because every earlier turn is sent again.
- A sketch of the list growing: `[u1]`, then `[u1, a1, u2]`, then `[u1, a1, u2, a2, u3]`, with `system` outside the list each time.

**A common weak answer**

"You send a message and Claude replies, and it remembers the chat." This describes a chat product, not the API. It misses that the caller owns the history, and so it cannot explain the most common bug: a follow-up answered as if the first question was never asked.

---

## Question 2 — What is a stop reason, and what does your code do with it?

**A strong answer contains**

- `stop_reason` is a field on every successful response. It says why the model stopped writing.
- The values and what each means: `end_turn` (finished naturally), `max_tokens` (hit your limit, text cut off), `stop_sequence` (wrote one of your stop sequences), `tool_use` (wants a tool run), `refusal` (declined), `pause_turn` and `model_context_window_exceeded`.
- A stop reason is not an error. Errors are HTTP 4xx or 5xx and arrive as exceptions. A stop reason arrives in an HTTP 200 body. So a `try` / `except` can never catch a cut-off reply or a refusal.
- What you do per value: only `end_turn` is a complete answer. On `max_tokens`, raise the limit or continue the response, and tell the reader the text is incomplete. On `refusal`, say so clearly and stop. The docs' action is to read `stop_details` and retry on another Claude model. Claude Haiku 5.5 has no server-side fallback, so that retry would be client-side code. A `reasoning_extraction` refusal needs a prompt change instead. A strong candidate says their own script only stops and reports it, and that fallback handling is a separate piece of work. On `stop_sequence`, read which sequence matched from the `stop_sequence` field.
- An `else` branch that warns and does not crash, because the list of values can grow.
- You check it on every response, and you log it with the token counts in a fixed format.
- A concrete example from your own code, such as not appending a cut-off reply to the history.

**A common weak answer**

"It tells you whether the call worked." This mixes up stop reasons and errors. A second weak answer lists `end_turn` and `max_tokens` and stops there, with nothing about what the code does differently for each.

---

## Question 3 — A colleague wants shorter, more consistent answers and proposes `temperature=0` and a low `max_tokens`. What do you say?

**A strong answer contains**

- On current Claude models, sampling settings (`temperature`, `top_p`, `top_k`) are not supported. Setting one returns a 400 error. The docs say to leave them out and steer with the prompt.
- `max_tokens` is a ceiling, not a length control. A low value cuts the reply off in the middle of a sentence and gives `stop_reason` equal to `max_tokens`.
- On a model that thinks by default, thinking tokens count toward `max_tokens`, so a low limit can leave almost no visible text.
- What to do instead: put the length, tone and format in the system prompt as clear instructions. Keep `max_tokens` as a safety ceiling above the expected length.
- A system prompt is an instruction, not a guarantee. So check the output in code, and measure consistency over repeated runs, not from one run.
- A note that this is a moving area: these settings behaved differently on older models, so you check the current docs before stating it as fact.

**A common weak answer**

"Yes, temperature zero makes it deterministic." This repeats general knowledge about language models without checking it against the API in use. A second weak answer accepts the low `max_tokens` as a way to get short answers and does not mention truncation.

---

## Question 4 — Where do system instructions go in an API call, and what do you put in them?

**A strong answer contains**

- In the top-level `system` parameter of the request, as a string or a list of text blocks. Not as an entry in `messages`.
- It applies to the whole conversation, and because the API is stateless it is sent with every request.
- What goes in it: the job the model has, how to behave, and the format wanted. The same rules as any good prompt: clear, specific, with the context the task needs.
- The newer alternative: a `"role": "system"` message inside `messages`, right after a `user` turn, for instructions that only become relevant later. It has the same authority, cannot be the first entry, and works only on listed newer models. You would label it as emerging.
- Its limit: an instruction does not guarantee the output. Check what matters in code.
- What replaced older tricks: prefill (a final `assistant` message) returns a 400 on current models, so format is described in the system prompt and then checked.
- Treating the system prompt as a maintained artefact: one constant, changed on purpose, tested with repeated runs before and after a change.

**A common weak answer**

"You add a message with the role system at the start of the list." In this API a `system` message cannot be the first entry in `messages`. A second weak answer says "I tell it to always reply in JSON, so it does", which treats an instruction as a guarantee.

---

## Question 5 — You are adding a chat feature that users may keep open for a long time. What does the stateless design cost you, and what do you watch?

**A strong answer contains**

- Every request resends the whole history, so input tokens, and cost, grow with each turn. Your own logs show it: the input token count rising turn by turn.
- A long conversation can fill the context window. The API has a stop reason for this, `model_context_window_exceeded`, and your code needs a branch for it.
- The application must store the history somewhere that survives a restart, because the API will not.
- What you log on every call: `stop_reason` and `usage` (input and output tokens), in a fixed format. Never the API key.
- Model choice is a cost decision: for example Haiku 5.5 (from $0.10 and $0.50 per million input and output tokens) against Sonnet 5.5 ($2 and $10). You would pick on purpose and re-check current prices.
- `max_tokens` as a ceiling on the output side of each call.
- Honesty about scope: trimming or compacting a long history is a separate technique that you would look up, not improvise.

**A common weak answer**

"It's fine, the context window is a million tokens." This treats the limit as the only cost. It ignores that every turn is billed again on every later request, and it has no plan for what the code does when a limit is hit.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
