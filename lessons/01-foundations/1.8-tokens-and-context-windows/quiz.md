# 1.8 Quiz — tokens and context windows

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run. You need a pen for the arithmetic.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three things that are measured in tokens.

**2. (easy)** A colleague says: "My prompt is 300 words, so it is 300 tokens, and that is the same on every model." Name the two things wrong with this.

**3. (easy)** List everything that counts toward the context window for one request.

**4. (easy)** For each statement, say whether it describes `count_tokens`, `usage`, or both.

- a) It is available before you send the message.
- b) It generates no answer and is free to use.
- c) It tells you how many output tokens were produced.
- d) It is the record of what the request actually consumed.

**5. (medium)** A system prompt is 200 tokens. Each turn (user message plus assistant reply) adds 500 tokens. These numbers are made up for the arithmetic. How many input tokens are sent on turn 10, before counting the new user message? Why is the answer not 200 + 500?

**6. (medium)** A model has a 200,000-token context window. You count the input at 190,000 tokens and set `max_tokens` to 16,000. What happens when you send this to a Claude 4.5 or newer model? What happens on an earlier model?

**7. (medium)** A script that runs a long chat through the API fails one day with "prompt is too long". A colleague says: "That cannot be the conversation length. I have had far longer chats in the claude.ai app and it never failed." Explain what the error means, and why the colleague's comparison does not hold.

**8. (medium)** A request uses 40,000 input tokens and 2,000 output tokens on a model priced at $1 per MTok of input and $5 per MTok of output. What does it cost? Show the arithmetic.

**9. (hard)** With prompt caching switched on, a response's `usage` shows `input_tokens` of 2,000, `cache_read_input_tokens` of 150,000 and `cache_creation_input_tokens` of 0. A colleague concludes: "Only 2,000 tokens of the window are used. Caching freed the rest." How much of the window does the input really occupy, and what did caching change?

**10. (hard)** Find at least three faults in this code. For each, say what will go wrong.

```python
WINDOW = 200_000

def ok_to_send(history, new_text):
    tokens = len(new_text) / 4
    return tokens <= WINDOW

if ok_to_send(history, question):
    history.append({"role": "user", "content": question})
    response = client.messages.create(
        model="claude-opus-5-5", max_tokens=8000, system=SYSTEM, messages=history
    )
    save_answer(response)   # stores the reply as the final answer
```

## Added questions (added 2026-11, deepening)

Questions 11 to 17 cover lesson sections 3.9 to 3.17. Pass mark for this block: 5 out of 7. Questions 14 to 17 need full sentences.

**11. (easy)** In the toy BPE corpus from the lesson (`hug` 10, `pug` 5, `pun` 12, `bun` 4, `hugs` 5), which pair is merged first, and how many times does it occur? Why does the toy tokenizer turn "mug" into `["[UNK]", "ug"]`, and is that how Claude's tokenizer behaves?

**12. (easy)** Each turn of a conversation adds about 800 new tokens, and the full history is re-sent each time. How many input tokens are sent in total over 12 turns? Over 24 turns? How many times bigger is the second figure? Is this growth a documented figure or the team's arithmetic?

**13. (medium)** An image is 840 x 560 pixels. How many visual tokens does it cost, using the documented formula? Is the answer different on the high-resolution tier? Why or why not?

**14. (medium)** A response's `usage` shows `input_tokens` 3,000, `cache_read_input_tokens` 97,000 and `cache_creation_input_tokens` 0. (a) How many tokens of the context window does the input occupy? (b) How many count toward the per-minute input limit (ITPM) under the default rule? (c) You send 20 such requests in one minute. How many ITPM tokens is that? (d) A colleague says "we get 429 errors, so we must shorten our prompts". What do you ask first?

**15. (hard)** You ask for an on-demand summary and the response is a 200 with empty `content`. What do you look at first, and what are three values it might hold with what each means? Then name one mistake that the API will not reject but that wastes money.

**16. (hard)** You send 60 tool definitions. You mark 59 of them `defer_loading: true` and one as not deferred, and you add a tool search tool. (a) What happens if you defer all 60? (b) Claude's search loads 4 of the deferred tools. Do those 4 cost tokens? (c) Can you check this request with `count_tokens`? (d) At roughly what size does the lesson say tool search is worth using?

**17. (hard)** A 40,000-token prompt has ten long documents and a question. Say where you would put the question and the documents, how you would mark each document, what you would ask Claude to do first, and what the "lost in the middle" research does and does not tell you about current Claude models.

---
---

## Answers

**1.** How much the model can hold at once (the context window), how much one reply may contain (`max_tokens`), and how much you pay. — Lesson 3.1.

**2.** First, tokens are not words. On the current tokenizer one word is a little under two tokens on average (1,000,000 tokens is roughly 555,000 words), and that is only a rule of thumb. Second, the count is not the same on every model: different models can use different tokenizers. Claude Opus 4.7 and later models give roughly 30 percent more tokens for the same text than earlier models. The right number comes from `count_tokens` with the model you plan to use. — Lesson 3.2.

**3.** The system prompt. Every message in `messages`, including tool results, images and documents placed in messages. Tool definitions. And the output the model generates for this turn, including extended thinking. — Lesson 3.4.

**4.** a) `count_tokens`. b) `count_tokens`. c) `usage` (`count_tokens` counts input only). d) `usage`. Use `count_tokens` to decide and `usage` to record what happened. — Lesson 3.7.

**5.** 200 + 9 x 500 = 4,700 tokens. Turn 10 carries the system prompt and all nine earlier turns, because the API keeps earlier turns completely and every request re-sends the full history. The input rises on every turn even when each new message is short. — Lesson 3.6 and section 4.

**6.** The input alone fits (190,000 is under 200,000), but input plus `max_tokens` is 206,000, which is over the window. On Claude 4.5 models and newer, the API accepts the request. If the answer is short, it ends normally. If generation reaches the window limit, after about 10,000 output tokens, it stops with `stop_reason` set to `model_context_window_exceeded`, and the response must be treated as truncated. On earlier models the API returns a validation error instead. — Lesson 3.8, case 2.

**7.** "Prompt is too long" is the 400 `invalid_request_error` the API returns when the input alone exceeds the model's context window. Nothing is generated. The comparison does not hold because chat interfaces such as claude.ai may trim the oldest messages first ("first in, first out"). The API does not do that for you: it keeps previous turns completely, so the script's input grew on every turn until it passed the window. Trimming is the script's job. Count each request and act before the limit. — Lesson 3.6, 3.8 and common mistake 7.

**8.** Input: 40,000 / 1,000,000 x $1 = $0.04. Output: 2,000 / 1,000,000 x $5 = $0.01. Total: $0.05. Input and output are priced separately. — Lesson section 6.

**9.** The input occupies 2,000 + 150,000 + 0 = 152,000 tokens of the window. With prompt caching the input count is split across three fields, and all three count toward the window. Caching changed the cost of the repeated part of the prompt, not its size. A cached prefix is cheaper, but it still occupies the window. — Lesson section 6 and common mistake 8.

**10.** Any three of these are a full answer.

- **A character estimate is used as the token count** (`len(new_text) / 4`). It is not the Claude count. Call `count_tokens` with the model you will use. (Common mistake 1.)
- **Only the newest message is measured.** `history` is passed in and ignored, and the system prompt is not measured either. The whole history is re-sent on every request, so the real input climbs every turn while this number stays small. One day the request fails with "prompt is too long". (Common mistake 3.)
- **There is no room for the answer.** The check has no `max_tokens` and no margin. A request near the limit is passed and its reply comes back cut off. (Common mistake 4.)
- **`stop_reason` is never read.** `save_answer` stores every reply as final, including one that stopped with `max_tokens` or `model_context_window_exceeded`. (Common mistake 5.)
- **The window does not match the model.** `WINDOW` is 200,000, but `claude-opus-5-5` has a 1,000,000-token window. The limit should be looked up for the model that is used. The mismatch also hints that the numbers were carried over from another model. (Related to common mistake 2.)

— Lesson section 8.

### Answers to the added questions (added 2026-11, deepening)

**11.** The pair `("u", "g")`, 20 times (in `hug` 10, `pug` 5 and `hugs` 5). `m` is not in the toy's base vocabulary, so it becomes `[UNK]`, and `ug` is a learned merge. No: the toy is a character-level example from the Hugging Face course. Anthropic's pages we opened do not state Claude's tokenizer algorithm or its handling of unseen characters (the glossary says only that tokens can be bytes). — Lesson 3.9.

**12.** Turn n sends about `n x 800` tokens, so the total is `800 x N x (N + 1) / 2`. For 12 turns: 800 x 78 = 62,400. For 24 turns: 800 x 300 = 240,000. The second is about 3.85 times the first (240,000 / 62,400), for twice the turns. It is the team's arithmetic from the re-send behaviour, not a documented figure. — Lesson 3.13.

**13.** `ceil(840 / 28) x ceil(560 / 28)` = 30 x 20 = 600 visual tokens. It is the same on the high-resolution tier, because 600 is below both caps (1,568 and 4,784) and the image is below both long-edge limits, so nothing is resized or capped. The two tiers differ only for large images. — Lesson 3.12.

**14.** (a) 3,000 + 97,000 + 0 = 100,000 tokens. All three input fields occupy the window. (b) 3,000: the default ITPM rule counts `input_tokens` and `cache_creation_input_tokens` but not `cache_read_input_tokens`. (c) 20 x 3,000 = 60,000. (d) Ask which limit was hit. The 429 message says whether it was RPM, ITPM or OTPM (or a ramp or spend limit), and the `anthropic-ratelimit-*` headers and `retry-after` say more. These are per-minute throughput limits, not the context window, so shortening a prompt that already fits is often the wrong fix. — Lesson 3.14.

**15.** `stop_reason`. A summary is only produced when the call ends normally with text. `max_tokens`: the summary was cut off, raise `max_tokens`. `model_context_window_exceeded`: no room to summarise, send fewer messages. `tool_use`: the model tried to call a tool, tell it not to. (`refusal` and `end_turn` also produce no summary: continue without one.) A silent mistake: leaving the summarised messages after the compaction block. Nothing rejects it, the messages are simply sent again and billed again. (Leaving the block out entirely is the other silent one: Claude gets no summary.) — Lesson section 6.

**16.** (a) A 400: at least one tool must stay non-deferred ("All tools cannot be deferred"). (b) Yes. The docs say tool definitions that search loads into context count as input tokens like any other tool definition, so tool search saves tokens only for tools never loaded. (c) No. `count_tokens` returns `invalid_request_error` for tool search, so read `usage` after the call instead. (d) The docs suggest it at 10 or more tools, or tool definitions over 10k tokens. A typical five-server setup "can consume ~55k tokens in definitions" and tool search "typically reduces this by over 85 percent". — Lesson section 6.

**17.** Put the documents at the top and the question at the end. Wrap each document in `<document>` tags with `<document_content>` and `<source>` subtags. Ask Claude to quote the relevant parts first. Anthropic's advice says the query at the end "can improve response quality by up to 30 percent in tests, especially with complex, multidocument inputs". The research (Liu et al.) found on older models that performance often drops when the relevant fact is in the middle of a long context. The abstract we read does not say how current Claude models behave, so treat it as a design caution and test your own task with many runs per position. Sending fewer documents also helps (context rot). — Lesson 3.15.
