# 2.1 Quiz — messages, roles, system prompts, request settings, stop reasons

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three required settings in the body of a Messages API request.

**2. (easy)** Which two roles appear in a normal `messages` list? Where does the system prompt go?

**3. (easy)** `response.content` is not a string. What is it, and how do you get the reply text out of it?

**4. (easy)** True or false: "After my first call, the API remembers the conversation, so on the second call I only need to send the new question." Explain.

**5. (medium)** Give the meaning of each of these `stop_reason` values in one short phrase: `end_turn`, `max_tokens`, `stop_sequence`, `refusal`.

**6. (medium)** You send `stop_sequences=["END"]` and the model writes `END`. What are the values of the response fields `stop_reason` and `stop_sequence`? What is `stop_sequence` on a response that ended with `end_turn`?

**7. (medium)** Your script holds a three-turn conversation. How many entries are in `messages` on the third request, and what are their roles in order? What should you see happen to `usage.input_tokens` across the three requests, and why?

**8. (medium)** Find three problems in this code. For each, say what you would see.

```python
history = [{"role": "system", "content": "Answer in one sentence."}]
for question in questions:
    history.append({"role": "user", "content": question})
    r = client.messages.create(model=MODEL, max_tokens=300, messages=history)
    history.append({"role": "assistant", "content": text_of(r)})  # text_of joins the text blocks
    print(r.content)
```

**9. (hard)** A colleague wants every answer to be short and the same from run to run. They add `temperature=0` and `max_tokens=20` to a request for `claude-haiku-5-5`. What does each setting actually do? What should they do instead?

**10. (hard)** A wrapper function calls the API inside a `try` / `except` and returns the reply text. It has no other checks. Name three kinds of bad reply that it will return as if they were good answers. For each, say what the code should have looked at.

---
---

## Answers

**1.** `model`, `max_tokens` and `messages`. `system` and `stop_sequences` are optional. — Lesson 3.5.

**2.** `user` and `assistant`. The system prompt goes in the top-level `system` parameter of the request. It is not an entry in `messages`. (On newer models a `"role": "system"` message can be added in the middle of a conversation, right after a `user` turn. It can never be the first entry.) — Lesson 3.2 and 3.4.

**3.** It is a list of content blocks. A text block has `type` equal to `"text"` and a `text` field. Walk the list and read `block.text` for each block whose `block.type` is `"text"`. — Lesson 3.6 and mistake 4.

**4.** False. The API is stateless. The server keeps no memory of earlier calls. "You always send the full conversational history to the API." The conversation lives in a list in your script, and you send the whole list on every call. — Lesson 3.3.

**5.** — Lesson 3.7.

- `end_turn`: the model completed its response naturally.
- `max_tokens`: the response reached your `max_tokens` limit, so the text is cut off.
- `stop_sequence`: the model wrote one of your `stop_sequences`.
- `refusal`: the model declined to respond.

**6.** `stop_reason` is `"stop_sequence"`, and `stop_sequence` holds the matched text, `"END"`. On a response that ended with `end_turn`, `stop_sequence` is null (`None` in Python). — Lesson 3.5 and 3.6, and the example in section 5.

**7.** Five entries: `user`, `assistant`, `user`, `assistant`, `user`. The input token count should grow on every request, because each request sends every earlier turn again, plus the same system prompt. — Lesson section 4.

**8.** — Mistakes 3, 4 and 5.

1. The system prompt is the first entry in `messages`. A `system` message cannot be the first entry, so the request is rejected. The fix is to pass it as `system="Answer in one sentence."`.
2. `print(r.content)` prints a list of block objects, not clean text. Read the text blocks.
3. `stop_reason` is never checked. A cut-off or refused reply would be appended to the history and printed like any other. Check it on every response, and append the reply only when it finished naturally.

The history handling itself is correct: the user turn and the assistant turn are both appended, and the whole list is sent.

**9.** `temperature=0` makes the request fail. Sampling settings are not supported on current models, and the API returns a 400 error. `max_tokens=20` does not make answers short. It is a ceiling, so the model is cut off after 20 tokens and the reply ends in the middle of a sentence with `stop_reason` equal to `max_tokens`. On a model that thinks by default, thinking tokens count toward the limit (per the docs), so there may be almost no text at all. Instead: remove `temperature`, write the length and style into the system prompt ("Answer in at most two short sentences"), keep `max_tokens` as a safety ceiling well above the expected length, and check `stop_reason` in code. A system prompt is an instruction and not a guarantee, so consistency should be checked over repeated runs, as in topic 1.9. — Lesson 3.5, section 7 and mistakes 7 and 9.

**10.** A `try` / `except` catches errors, which are HTTP 4xx and 5xx responses. Stop reasons arrive in a successful response, so none of these raise anything. — Lesson 3.7, section 6 and mistakes 5, 6 and 10.

- **A cut-off reply.** `stop_reason` is `max_tokens`. The code should check it, then raise the limit or continue the response, and tell the reader the text is incomplete.
- **A refusal.** It arrives as HTTP 200 with `stop_reason` equal to `refusal`. The code should check `stop_reason`. A `stop_details` object identifies the policy category.
- **An empty reply.** `stop_reason` is `end_turn`, with about 2 to 3 output tokens and no text. The code should check that there is text. It should not retry the same request unchanged. As a last resort, it can add a new user message such as "Please continue".

Also acceptable as one of the three: a reply stopped by a stop sequence (`stop_reason` is `stop_sequence`), or one that filled the context window (`model_context_window_exceeded`).
