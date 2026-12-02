# 1.8 Tokens and context windows

**Outcome:** you can count the tokens of a prompt, estimate whether a conversation fits the context window, and show what happens when it does not.

**Maturity:** the core ideas in this lesson are **Established**: tokens, the context window, counting before you send, and reading `usage`. The `count_tokens` feature is marked stable on its docs page. Two things around it are **Emerging**: the techniques for managing a growing context (server-side compaction is in beta), and the exact numbers, because model IDs and tokenizers change often. Always re-measure counts for the model you plan to use. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Maturity of the added material (added 2026-11, deepening):** how a tokenizer works (BPE), image and PDF token counting, and token-based rate limits (ITPM and OTPM) are **Established**, but their numbers change, so re-check them. Server-side compaction and context editing are **Emerging to Experimental**: both are marked beta on their pages, and the two kinds of compaction use different beta headers (`compact-2026-09-04` for on-demand, `compact-2026-01-12` for threshold). Beta headers can change, so keep them in constants. The tool search tool is marked stable on its page. "Lost in the middle" is a published research finding on older models, so treat it as a design caution, not a measurement of current Claude models. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction), [tool-search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool), [lost in the middle](https://arxiv.org/abs/2307.03172))

**Cost note:** counting tokens is free, but it needs an API key and has a rate limit. Sending a real message is billed. Four code samples in this lesson send billed requests: Example 3 (`claude-haiku-4-5-20251001`, $1 input and $5 output per MTok), Example 8 (`claude-opus-5-5`, $4 input and $20 output per MTok, `max_tokens=4096`), the threshold-compaction sample in section 6 (same model and `max_tokens`), and the tool search sample in section 6 (`claude-opus-5-5`, `max_tokens=2048`). Each has its own cost line just before the code. Our worst-case arithmetic for each is there, and lab step 16b runs the compaction call on `claude-sonnet-5-5` for about 4 US cents. Prices are from the models overview. Check them before you run anything. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [models](https://platform.claude.com/docs/en/models/overview))

---

## 1. Why this matters

**In the job description**

- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." You cannot optimise what you cannot measure. This lesson gives you the measurement: how many tokens a request uses, and how much room the model has. This topic supports R7; later topics (2.6, 8.1, 11.1 to 11.3) build on it.

**In real systems**

- **Cost.** Models are priced per million tokens (written "MTok"). Input and output are priced separately. For example, Claude Sonnet 5.5 costs $2 per MTok of input and $10 per MTok of output. ([models](https://platform.claude.com/docs/en/models/overview))
- **Hard limits.** Every model has a maximum amount of text it can work with at once. If your input is larger, the API rejects the request. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **Quality.** More context is not automatically better. As the token count grows, accuracy and recall get worse. The docs call this "context rot". ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

An agent runs many model calls in a row, and its conversation grows on every call. So an agent engineer watches token counts all the time.

---

## 2. Prerequisites

You need two earlier topics.

- **1.6 Environment variables and secrets.** You must be able to load an API key from the environment, fail clearly when it is missing, and keep it out of code, logs and error text. Every example here reads `ANTHROPIC_API_KEY` that way.
- **1.7 How large language models work.** You must know that a model reads text as tokens and produces its answer by predicting the next token, one at a time. This lesson assumes you know what a token is and only adds how to count them.

Nothing else is assumed beyond basic Python. This lesson uses a few request fields (`system`, `messages`, `max_tokens`, `stop_reason`) that topic 2.1 teaches in full. Each one is defined here the first time it appears, with only as much detail as you need now.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Tokens are the unit of measurement

In 1.7 you learned that a model works on tokens, not on letters or words. In this lesson the token is also a unit of measurement. Three things are measured in tokens:

- how much the model can hold at once (the context window, section 3.3),
- how much one reply may contain (`max_tokens`, section 3.5),
- how much you pay. ([models](https://platform.claude.com/docs/en/models/overview))

### 3.2 Tokens are not words

Topic 1.7 defines these terms. A **token** is "the smallest individual unit of a language model". It can be a word, a subword, a character or a byte. A **tokenizer** is the part of a model system that turns text into tokens. On earlier Claude models, one token is about 3.5 English characters. Different models can use different tokenizers, so the same text can give different counts. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary), as cited in lesson 1.7 and re-read for this lesson on 2026-11-27). The glossary adds that the number of characters per token "depends on the model and the language."

The docs give these rough sizes. ([models](https://platform.claude.com/docs/en/models/overview))

| Tokens | Roughly how much text | Applies to |
|---|---|---|
| 1,000,000 | 555,000 words, or 2.5 million Unicode characters | Models on the current tokenizer (introduced with Claude Opus 4.7) |
| 1,000,000 | 750,000 words | Earlier models |
| 200,000 | 150,000 words | As stated by the docs; tokenizer not named |

The docs state the 150,000-word figure without naming a tokenizer or model generation. Linking it to earlier models is the content team's inference: 150,000 / 200,000 = 0.75, which matches the 750,000-per-1M figure.

So on the current tokenizer one word is a little under two tokens on average (1,000,000 divided by 555,000 is about 1.8). This is a rule of thumb only. The table says how many tokens fit. It does not say why text turns into that many tokens. Section 3.9 explains the mechanism.

The important consequence: Claude Opus 4.7 and later models, and the Fable and Mythos models, use a newer tokenizer. The same text gives roughly 30 percent more tokens on them than on earlier models. So count against the model you plan to use. Do not reuse a count from an older model. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### 3.3 The context window

The **context window** is all the text a model can refer to when it generates a response, including the response itself. Think of it as the model's working memory. It is separate from the training data you learned about in 1.7. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

With standard API behaviour, your program must re-send earlier turns, so what the model sees is what you put in this request. (This is a consequence of the re-send behaviour in section 3.6, not a quote from the docs.) ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

Sizes differ by model. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), [models](https://platform.claude.com/docs/en/models/overview))

| Window | Models |
|---|---|
| 1,000,000 tokens | Fable 5.2, 5.1 and 5; Mythos 5.x; Opus 5.5, 5, 4.8, 4.7 and 4.6; Sonnet 5.5, 5 and 4.6; Haiku 5.5 |
| 200,000 tokens | Other Claude models, for example Haiku 4.5, Sonnet 4.5 and Opus 4.5 |

A 1M (1,000,000 token) window is the default on those models. It needs no special header and uses standard pricing. The one exception is Haiku 5.5, where prompts over 100,000 tokens cost more. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

### 3.4 What counts toward the window

Everything in the request counts. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

- The **system prompt**: standing instructions for the model, sent in the `system` field.
- Every message in **`messages`**: the list that holds the conversation. Each message has a role, `user` (you) or `assistant` (the model). This includes tool results, images and documents placed in messages.
- **Tool definitions**: descriptions of functions the model may ask your code to run. Topic 2.2 teaches them. For now, know only that they cost tokens.

The output counts too: the text the model generates for this turn, including **extended thinking**. Extended thinking is a setting that lets the model reason before it answers; a later topic covers it. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

The token-counting page gives two separate samples. One request, with the system prompt "You are a scientist" and the user message "Hello, Claude", counted 14 input tokens. A different request, with no system prompt, one `get_weather` tool definition and the user message "What's the weather like in San Francisco?", counted 403. These are not a controlled pair: the system prompt and the user message differ as well as the tool, so do not read the gap of 389 as the cost of the tool alone. The safe conclusion is only that tool definitions cost tokens. To measure the tool cost yourself, count one request with `tools` and the same request without it (lab Step 17). ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### 3.5 `max_tokens`: the room you reserve for the answer

**`max_tokens`** is a request setting. It is the upper limit on the output tokens for one reply. On a 1M-window model a single request can generate up to 128,000 output tokens. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

So a request must satisfy a simple budget:

```text
input tokens  +  output tokens  <=  context window
```

You know the window. You can count the input. You choose `max_tokens`. That is enough to estimate whether a request fits before you send it.

### 3.6 A conversation grows every turn

A **turn** is one user message plus the assistant reply to it.

With standard API behaviour, each turn's user message and assistant reply are added to the conversation, and earlier turns are kept completely. So every request re-sends the full history. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

Two things follow.

- The input count rises on every turn, even if each new message is short.
- Chat apps may behave differently. The docs note that chat interfaces such as claude.ai may trim the oldest messages first ("first in, first out"). The API does not do that for you. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

### 3.7 Two ways to measure

**Before sending: `count_tokens`.** The API has a counting endpoint, `POST https://api.anthropic.com/v1/messages/count_tokens`. It accepts the same structured inputs as creating a message (system prompt, tools, images, PDFs) and returns the total input tokens, in the shape `{ "input_tokens": 14 }`. It does not generate an answer. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**After sending: `usage`.** Every real response reports what the request consumed in its `usage` field. The SDK docs show an example: `Usage(input_tokens=25, output_tokens=13)`. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), [python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Use `count_tokens` to decide. Use `usage` to record what actually happened.

### 3.8 What happens when it does not fit

There are two different cases. Keep them apart.

**Case 1: the input alone is too big.** If the input already exceeds the model's context window, the API returns a 400 `invalid_request_error` ("prompt is too long"). This happens on every model. Nothing is generated. From 1.5 you know that a 400 status means the request itself was wrong. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Case 2: the input fits, but input plus `max_tokens` does not.** On Claude 4.5 models and newer, the API accepts the request. If generation then reaches the window limit, it stops, and the response says why in a field called **`stop_reason`**: the reason the model stopped generating. Here its value is `"model_context_window_exceeded"`. The response is still valid, but you must treat it as truncated (cut short). On earlier models the API returns a validation error instead. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), [stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

Three `stop_reason` values matter in this lesson. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

| `stop_reason` | Meaning |
|---|---|
| `end_turn` | The model finished naturally. |
| `max_tokens` | The reply hit the `max_tokens` limit you set. |
| `model_context_window_exceeded` | The reply filled the context window. Treat it as truncated. |

Other values exist (`stop_sequence`, `tool_use`, `pause_turn`, `refusal`). Topics 2.1 and 2.2 cover them.

### 3.9 How a tokenizer works: Byte-Pair Encoding (added 2026-11, deepening)

A tokenizer has a fixed list of pieces called its **vocabulary**. Each piece is one token. The glossary says tokens can be words, subwords, characters or even bytes, and gives the trade-off: "Larger tokens improve data efficiency during inference and pretraining (and are used when possible), whereas smaller tokens allow a model to handle uncommon or never-before-seen words." ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**Byte-Pair Encoding (BPE)** is one well-known way to build such a vocabulary. Anthropic's pages that were opened do not state Anthropic's tokenizer algorithm or vocabulary size. So the example below is a toy from the Hugging Face LLM course. It shows the idea. It is not a description of Claude's tokenizer. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary), [Hugging Face BPE](https://huggingface.co/learn/llm-course/chapter6/5))

How BPE training works, as the course describes it: ([Hugging Face BPE](https://huggingface.co/learn/llm-course/chapter6/5))

1. Start with a base vocabulary: every symbol that appears in the training text.
2. Split every word into single characters.
3. Find the most frequent pair of neighbouring tokens. Learn a **merge rule** that glues the pair into one new token.
4. Repeat step 3 until the vocabulary reaches the size you want.

The course's toy corpus has these words and counts: `hug` (10), `pug` (5), `pun` (12), `bun` (4), `hugs` (5). The base vocabulary is `b, g, h, n, p, s, u`.

| Merge | Rule learned | Why this pair first |
|---|---|---|
| 1 | `("u","g") -> "ug"` | `u` next to `g` appears 20 times (in `hug`, `pug`, `hugs`). |
| 2 | `("u","n") -> "un"` | `u` next to `n` appears 16 times (in `pun`, `bun`). |
| 3 | `("h","ug") -> "hug"` | `h` next to `ug` appears 15 times (in `hug`, `hugs`). |

(The counts in the last column are our arithmetic from the course's word counts. The merge rules and the 20 and 16 are the course's.)

To tokenize new text, you split it into characters and apply the learned merges in the order they were learned. In the course, "bug" becomes `["b", "ug"]`. "mug" becomes `["[UNK]", "ug"]`, because `m` is not in this toy base vocabulary, so it becomes an "unknown" token. The course page shows a character-level toy. It does not describe how Claude handles characters it has not seen; the glossary says only that tokens can be bytes. ([Hugging Face BPE](https://huggingface.co/learn/llm-course/chapter6/5), [glossary](https://platform.claude.com/docs/en/about-claude/glossary))

### 3.10 Why some text costs more tokens (added 2026-11, deepening)

**This is the content team's explanation. No Anthropic page opened for this lesson says it.** It follows from how BPE works (section 3.9) and from the glossary's remark that smaller tokens handle uncommon words. The only documented fact is that characters per token "depend on the model and the language."

- A vocabulary is learned from training text. In BPE, the pairs that are most frequent get merged first, so frequent strings end up as long tokens.
- Strings that are rare in that text break into more and shorter pieces. Likely candidates: long runs of digits, unusual identifiers, many scripts other than English, and unusual whitespace patterns.
- So the same number of characters can cost very different token counts.

Do not trust this explanation as a number. Measure it. Example 4 in section 5 counts five kinds of text and prints characters per token for each. Let your own numbers be the evidence.

### 3.11 Local tokenizers such as tiktoken (added 2026-11, deepening)

**tiktoken** is an open-source library. Its README describes it as "a fast BPE tokeniser for use with OpenAI's models." You load an **encoding** (a named vocabulary plus rules), then call `encode` and `decode`. Names include `o200k_base` and `cl100k_base`. ([tiktoken](https://github.com/openai/tiktoken))

```python
import tiktoken

enc = tiktoken.get_encoding("o200k_base")
tokens = enc.encode("Hello, Claude")
print(len(tokens))
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. It follows the README's `get_encoding`, `encode` calls. We did not see the install line in the material we read. The package name `tiktoken` is implied by `import tiktoken`, so confirm it when you install.

Why it is only a rough proxy for Claude: this is our reasoning, not a quote. tiktoken carries OpenAI vocabularies. Claude's count depends on Anthropic's tokenizer, and that tokenizer changed by about 30 percent between Claude generations. So a tiktoken number can be near the Claude number or far from it, and no source we read measured by how much. The docs' instruction is: "To get exact counts, use token counting with the model you plan to use." ([glossary](https://platform.claude.com/docs/en/about-claude/glossary), [token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### 3.12 Images and PDFs cost tokens too (added 2026-11, deepening)

**Images.** An image is cut into 28 x 28 pixel patches. Each patch is one visual token. The docs give the formula: an image costs `⌈width / 28⌉ × ⌈height / 28⌉` visual tokens. (`⌈ ⌉` means round up.) Larger images are first scaled down, keeping the aspect ratio. There are two tiers: ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

| Tier | Models | Max long edge | Max visual tokens |
|---|---|---|---|
| High-resolution | Claude 4.7 and later | 2,576 px | 4,784 |
| Standard | All other models | 1,568 px | 1,568 |

Documented examples (Standard / High-resolution): ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

| Image size | Standard | High-resolution |
|---|---|---|
| 200 x 200 | 64 | 64 |
| 1000 x 1000 | 1,296 | 1,296 |
| 1920 x 1080 | 1,560 (resized to 1456 x 819) | 2,691 (not resized) |
| 2000 x 1500 | 1,564 | 3,888 |
| 3840 x 2160 | 1,560 | 4,784 (resized to 2576 x 1449) |

The page says high-resolution images "can use up to roughly three times more visual tokens" than the same image on a standard-tier model. It advises downsampling when you do not need the extra detail. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Image limits.** ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

- Formats: JPEG, PNG, GIF, WebP. Animation is not supported; only the first frame is used.
- Maximum 8000 x 8000 pixels and 10 MB per image (base64-encoded) on the Claude API.
- Up to 100 images per request on 200k-window models and 600 on others.
- Above 20 images in one request, a stricter per-image size limit applies. The error is `invalid_request_error` and mentions "many-image requests". Keep each side at or under 3,000 px, or use 20 or fewer image and document blocks.
- The request-size limit is 128 MB on the first-party API.
- Image blocks you re-send from earlier turns count toward these limits.
- You can send an image as `base64`, `url` or `file_id` (Files API). With base64, "the full image bytes are included in the payload on every turn", so the Files API keeps payloads small.

**PDFs.** The system turns each page into an image and also extracts that page's text. Claude gets both. Cost: "Each page typically uses 1,500-3,000 tokens depending on content density" for the text, with no additional PDF fee, plus at most 1,568 visual tokens for the page image on every model. The page advises: "You can use token counting to estimate costs for your specific PDFs." ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

PDF limits: 128 MB request size on the first-party API; up to 600 pages per request (100 when the request's context window is under 1M tokens); a standard PDF with no password or encryption. Dense PDFs "can fill the context window before reaching the page limit". Split large PDFs, or upload them through the Files API and reference them by `file_id`. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

Our budget arithmetic (content team's, from the figures above): per page, 1,500 to 3,000 text tokens plus 0 to 1,568 image tokens (the page says "at most 1,568") is about 1,500 to 4,568 tokens. A 100-page PDF can therefore reach roughly 150,000 (text only) to 456,800 tokens, the same range Example 6 uses. That does not fit a 200k window even though 100 pages is allowed.

### 3.13 A growing conversation costs more than you think (added 2026-11, deepening)

Section 3.6 said each request re-sends the whole history. Now add up the cost. **No official page opened for this lesson states the "quadratic" growth.** This is arithmetic from the re-send behaviour, not a documented figure.

Suppose each turn adds about `t` new tokens. Turn `n` then sends about `n × t` input tokens. Over `N` turns the total input is about `t × N × (N + 1) / 2`. That grows with N squared. Output grows only in a straight line, because each reply is generated once.

With `t = 500`:

| Turns | Input tokens sent in total |
|---|---|
| 10 | 27,500 |
| 20 | 105,000 |

Twice the turns costs nearly four times the input. (Made-up per-turn size; the arithmetic is exact for that size.)

**Prompt caching** changes the price of the re-sent part, not the window use. The docs give these multipliers on the base input price: a 5-minute cache write costs 1.25 times, a 1-hour write costs 2 times, and a cache read costs 0.1 times for most models. (0.05 times for Opus 5.5 and Sonnet 5.5; 0.025 times for Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1.) The default cache lifetime is 5 minutes, refreshed at no extra cost each time the cache is used. A prompt shorter than the minimum cacheable length is processed without caching, with no error. That minimum is 512 tokens on some models (for example Sonnet 5.5, Opus 5.5, Haiku 5.5), 1,024 on others (for example Opus 4.8, Sonnet 5, Sonnet 4.6), 2,048 on Opus 4.7 and 4,096 on Opus 4.6, Opus 4.5 and Haiku 4.5. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

One top-level field turns on automatic caching: `"cache_control": {"type": "ephemeral"}`. The cache point then moves forward as the conversation grows. The docs define the split of input like this: `total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens`, where `input_tokens` counts only tokens after the last cache breakpoint. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Example 5 in section 5 prints the plain and the cached totals for ten turns. Topic 2.6 teaches caching in full.

### 3.14 Token limits per minute are not the context window (added 2026-11, deepening)

Keep two ideas apart.

- The **context window** is a size cap on one request.
- **Rate limits** are caps on throughput across many requests in a minute.

The Messages API measures three rates for each model class: requests per minute (**RPM**), input tokens per minute (**ITPM**) and output tokens per minute (**OTPM**). Going over any one gives a 429 error that says which limit you hit. If a `retry-after` header is present, wait that many seconds. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

How the counting works: ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

- The API uses a **token bucket**: capacity "is continuously replenished up to your maximum limit, rather than being reset at fixed intervals." A limit of 60 RPM may be enforced as 1 request per second.
- ITPM is cache-aware: "The API's default ITPM rate limits count only uncached input tokens." `input_tokens` and `cache_creation_input_tokens` count toward ITPM. `cache_read_input_tokens` do not. The page's example: a 2,000,000 ITPM limit with an 80 percent cache hit rate can process 10,000,000 total input tokens per minute. ITPM is estimated at the start of a request and adjusted to actual usage.
- OTPM is "evaluated in real time as output tokens are produced, counting only the actual tokens generated. The `max_tokens` parameter does not factor into OTPM rate limit calculations."

New organisations "may start in the Evaluation tier, with limits below the standard limits shown on this page". So a learner with a new key may have lower limits than the table below. Check your own tier on the Console Rate limits page (`platform.claude.com/usage/limits`). ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

Standard limits by tier for the Sonnet 5.5 row (they can change, so re-open the page before relying on them): ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

| Tier | RPM | ITPM | OTPM |
|---|---|---|---|
| Start | 4,000 | 2,000,000 | 400,000 |
| Build | 10,000 | 5,000,000 | 1,000,000 |
| Scale | 13,000 | 10,000,000 | 2,000,000 |

Two other 429 causes: a **ramp limit**, where a sharp rise in usage is refused even though you are under ITPM and OTPM (`error.details.error_code` is `ramp_limit_exceeded`; cache-read tokens do not count toward it; the Batches API is exempt); and a spend cap (`error_code` is `enforced_spend_limit_reached`, with no `retry-after`). ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

Responses carry headers you can log: `retry-after`, and `anthropic-ratelimit-requests-*`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`, each with `-limit`, `-remaining` and `-reset`. Reset values are RFC 3339 times. Remaining token values are rounded to the nearest thousand. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

A worked comparison (our arithmetic): a 150,000-token prompt sent every 10 seconds is about 900,000 input tokens per minute. That fits under 2,000,000 ITPM only if nothing else runs. Each prompt is well inside a 1M window, and the rate limit is still the thing that bites. Topic 2.4 teaches retries.

### 3.15 Where information sits: "lost in the middle" (added 2026-11, deepening)

Fitting in the window does not mean every part is used equally. Liu and colleagues tested multi-document question answering and key-value retrieval. They found that performance is often highest when the relevant information is at the beginning or end of the input. It "significantly degrades when models must access relevant information in the middle of long contexts", even for models built for long contexts. The paper tested models of its time. The abstract page we opened does not say how current Claude models behave. ([Lost in the Middle](https://arxiv.org/abs/2307.03172))

Anthropic's own advice for inputs of 20k tokens and more: ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

- Put long documents at the top, above the query, instructions and examples.
- Put the query at the end. The page says this "can improve response quality by up to 30 percent in tests, especially with complex, multidocument inputs."
- Wrap each document in `<document>` tags, with `<document_content>` and `<source>` subtags.
- Ask Claude to quote the relevant parts first, "to focus on the relevant content and ignore the rest".

This links to context rot in section 1: more text can mean worse recall. Do not claim a model-wide result from a handful of runs of your own. A fair test uses many runs per position. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

### 3.16 Input and output size affect latency (added 2026-11, deepening)

**Latency** is how long you wait. **TTFT** (time to first token) is the time from sending the prompt to the first generated token. It matters most when you stream the reply. The docs say: "The fewer tokens the model has to process and generate, the faster the response will be." Their advice: be clear but concise, ask for shorter replies, set `max_tokens` as a hard limit (the API cuts off "perhaps mid-sentence or mid-word"), and stream. They also note that asking for an exact word count works less well than a paragraph or sentence limit "because of how LLMs count tokens instead of words." ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

**What the docs do not say:** the pages we opened give no numbers for how input length versus output length changes latency, and they do not say that output tokens dominate. The glossary lists factors for TTFT: "model size, hardware capabilities, network conditions, and the complexity of the prompt." So measure it yourself: with streaming, record TTFT and total time for a short prompt and a long prompt with the same short answer, then for a short prompt with a long answer. (The lab here measures total time only. The TTFT measurement needs streaming and is done in topic 2.5.) ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency), [glossary](https://platform.claude.com/docs/en/about-claude/glossary))

### 3.17 Four ways to keep the context small (added 2026-11, deepening)

When a conversation grows toward the limit, you have a ladder of options. The first two are the content team's design; the last two are Anthropic features taught in section 6.

1. **Drop the oldest whole turns.** Never cut half of a tool call and its result.
2. **Keep the system prompt and the last N turns.**
3. **Summarise old turns with your own extra model call**, then replace them with the summary.
4. **Let the server do it:** compaction (a summary the server writes) or context editing (clearing old tool results or thinking by rule).

Each one loses something. Dropping loses facts. Summaries lose detail. Know which loss your task can stand. The API itself trims nothing for you (section 3.6). ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

---

## 4. Architecture and execution flow

### Diagram 1 — what fills the window

```text
|<------------------- context window (for example 200,000 tokens) ------------------->|
| system  | tool        | messages: every earlier turn,   | new user | output this turn |
| prompt  | definitions | re-sent in full                 | message  | (up to max_tokens)|
|<------------------- input (count_tokens measures this) ----------->|<--- output ---->|
```

### Diagram 2 — the path of one request

```mermaid
flowchart TD
    A[Build the request: system, messages, tools] --> B[count_tokens: free, no answer generated]
    B --> C{input tokens > window?}
    C -- yes --> D[Sending it would fail: 400 invalid_request_error, prompt is too long]
    C -- no --> E{input + max_tokens > window?}
    E -- no --> F[Send. Normal stop: end_turn or max_tokens]
    E -- yes --> G[Send. May stop with model_context_window_exceeded: truncated]
    F --> H[Read usage. Append reply to messages]
    G --> H
    H --> A
```

### Step by step

1. **You build the request.** It holds the model ID, the system prompt, the `messages` list and any tool definitions. All of these count. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
2. **You count it.** `client.messages.count_tokens(...)` sends the same inputs to the counting endpoint and returns `input_tokens`. The count uses the tokenizer of the `model` you pass. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
3. **You compare with the window.** If the input alone is over the window, stop here. Sending it gives a 400 error on every model. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
4. **You add the room for the answer.** If input plus `max_tokens` is over the window, the request is accepted on Claude 4.5 models and newer, but the answer may be cut off. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
5. **You send the request.** The model generates output tokens one at a time, as in 1.7, until it finishes, hits `max_tokens`, or fills the window.
6. **You read `stop_reason` and `usage`.** `stop_reason` says why it stopped. `usage` says what the request consumed. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
7. **You append the reply and repeat.** The next request carries the whole history again, so its input count is larger. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

### How the count grows over turns

The numbers below are made up to show the arithmetic. They are not measurements.

```text
Suppose the system prompt is 200 tokens and each turn adds 500 tokens
(user message plus assistant reply).

Turn 1 input:   200 + new user message
Turn 2 input:   200 + turn 1 (500) + new user message
Turn 10 input:  200 + turns 1 to 9 (4,500) + new user message
```

Each turn re-sends everything before it. So both the window use and the input cost of a turn rise as the conversation gets longer. This follows from the re-send behaviour above; the cost point is the content team's reasoning, not a sentence from the docs.

### Diagram 3 — on-demand compaction (added 2026-11, deepening)

```mermaid
flowchart TD
    A[Long history: add last input_tokens + output_tokens] --> B{Over the limit you chose, below the window?}
    B -- no --> C[Send the next turn as normal]
    B -- yes --> D[Request a summary: compaction type summarize]
    D --> E{stop_reason}
    E -- compaction --> F[One compaction block comes back, no reply]
    E -- anything else --> G[Empty content: fix max_tokens or shorten, retry]
    F --> H[Replace the summarized messages with the block, first in messages, unchanged]
    H --> C
```

Walk through it. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

1. **Measure.** Add the last response's `input_tokens` and `output_tokens` (plus the cache fields if you use caching). Compare with a limit you choose below the window. The page's advice: "compact before you outgrow it, not after", because the conversation must still fit the window.
2. **Ask for a summary.** Send the conversation with `"compaction": {"type": "summarize"}` and the beta header `compact-2026-09-04`.
3. **Check `stop_reason` first.** On success the response holds one `compaction` block (summary text plus a `signature`) and no reply, and `stop_reason` is `"compaction"`.
4. **Swap.** Replace the summarized messages with that block as the first item in `messages`, unchanged. Send the beta header on every later request.
5. **Carry on.** The next turn sends the short summary instead of the long history.

Threshold compaction (section 6) skips steps 1 and 2: the API starts the summary itself when input reaches a token count you set. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

---

## 5. Small working example

Three short scripts. Each one stands alone. All three read the key from the environment, as you learned in 1.6, and never print it.

**Setup:** `pip install anthropic`. Python 3.10 or later is required. The client reads `ANTHROPIC_API_KEY` from the environment by default. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### Example 1 — count the tokens of a prompt (learning prototype)

```python
import os
import sys
import anthropic

if not os.environ.get("ANTHROPIC_API_KEY"):
    sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-opus-5-5"

count = client.messages.count_tokens(
    model=MODEL,
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(count.input_tokens)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' token-counting sample and the SDK page's sample. What we changed: we added the missing-key check from topic 1.6 and a `MODEL` constant, and we print `count.input_tokens` (as the SDK page does) instead of the whole response. Documented output for this exact request: `{ "input_tokens": 14 }`. Sources: [token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)

**What each important part does**

- The `if not os.environ.get(...)` block is the 1.6 idea (fail clearly when the key is missing) in a shorter form. Topic 1.6 uses a `load_api_key()` helper and a `MissingSecretError`; this check does the same job without them. The message names the variable but never shows a value.
- `anthropic.Anthropic()` builds the client. It reads the key from the environment by default. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `client.messages.count_tokens(...)` calls the counting endpoint. It takes the same inputs you would send for a real message: `model`, `system`, `messages`. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `model=MODEL` matters. The count is done under that model's tokenizer. Change the model and the number can change. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `count.input_tokens` is the single number you want. It covers the system prompt and the messages together.
- No answer is generated, and the call is free. It does have its own requests-per-minute limit, separate from message creation: 5,000 on the Start tier, 10,000 on Build, 20,000 on Scale. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- The number is an estimate. The actual input tokens used when you send can differ by a small amount. The count may also include tokens Anthropic adds for system optimisations; you are not billed for those. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### Example 2 — will this conversation fit? (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # add the missing-key check from Example 1

WINDOW = {"claude-haiku-4-5-20251001": 200_000, "claude-opus-5-5": 1_000_000}
MARGIN = 0.10  # team choice: the count is an estimate, so leave 10 percent spare

def fits(model, system, messages, max_tokens):
    count = client.messages.count_tokens(
        model=model, system=system, messages=messages
    )
    needed = int(count.input_tokens * (1 + MARGIN)) + max_tokens
    return count.input_tokens, needed, needed <= WINDOW[model]

conversation = [
    {"role": "user", "content": "What is a context window?"},
    {"role": "assistant", "content": "It is the text a model can refer to at once."},
    {"role": "user", "content": "And what counts toward it?"},
]

for model in WINDOW:
    used, needed, ok = fits(model, "You are a patient tutor.", conversation, 1024)
    print(f"{model}: input={used} needed={needed} window={WINDOW[model]} fits={ok}")
```

Not run by the content team — you will run and verify it in the lab.

The `count_tokens` call is the one from Example 1. The `fits` helper, the 10 percent margin and the `WINDOW` table are the content team's own design, not code from the docs. The window sizes in the table come from [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows) and [models](https://platform.claude.com/docs/en/models/overview).

**What each important part does**

- `WINDOW` stores the context window for each model ID you use. Hard-coding it is fine for learning. The Models API (`models/list`) reports `max_input_tokens` and `max_tokens` per model, so a real system can read the limits instead of copying them. ([models](https://platform.claude.com/docs/en/models/overview))
- `conversation` is a multi-turn history. It is counted as a whole, because the whole history is sent on each request. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- `needed` applies the budget from section 3.5: input plus the room reserved for the answer. The margin is added to the input because the count is documented as an estimate. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `needed <= WINDOW[model]` is the answer to "does it fit?".
- The loop runs the same conversation against two models. Expect two different input counts for the same text, because the two models use different tokenizers. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### Example 3 — show what happens when it does not fit (learning prototype)

This example sends one real request, so it can cost money. It uses a 200,000-token model on purpose. Overflowing a 1M-token model would need over a million tokens of input, which is impractical. The model is `claude-haiku-4-5-20251001`, priced at $1 input and $5 output per MTok. ([models](https://platform.claude.com/docs/en/models/overview)) Cost line (our arithmetic): the output is capped at `max_tokens=100`, which is at most $0.0005. The input is over 200,000 tokens, so if the API ever accepted it, the input would cost more than 200,000 / 1,000,000 x $1 = $0.20. The expected outcome is a rejected request.

```python
import anthropic

client = anthropic.Anthropic()  # add the missing-key check from Example 1
MODEL = "claude-haiku-4-5-20251001"  # 200,000-token context window
WINDOW = 200_000

filler = "The quick brown fox jumps over the lazy dog. " * 25_000
messages = [{"role": "user", "content": filler + "\nSummarise the text above."}]

count = client.messages.count_tokens(model=MODEL, messages=messages)
print(f"input tokens: {count.input_tokens}  window: {WINDOW}")

if count.input_tokens <= WINDOW:
    raise SystemExit("Prompt is not over the window. Raise the repeat count.")

try:
    response = client.messages.create(
        model=MODEL, max_tokens=100, messages=messages
    )
    print("Accepted. stop_reason:", response.stop_reason)
    if response.stop_reason == "model_context_window_exceeded":
        print("Response reached the model's context window limit")
    print(response.usage)
except Exception as exc:  # expected: 400 invalid_request_error
    print(type(exc).__name__)
    print(exc)
```

Not run by the content team — you will run and verify it in the lab.

The `stop_reason` check is taken from the docs' stop-reasons sample. The oversized prompt, the count-first guard and the `try` / `except` are the content team's own design. Sources: [stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)

**What each important part does**

- `filler` builds a very long prompt by repeating one sentence. The repeat count is a guess. The script does not trust the guess: it measures.
- `count_tokens` runs first. It is free, and it shows the real number next to the window size.
- The `raise SystemExit` guard stops the script if the prompt is not actually over the window. This prevents you from paying for a large request that would succeed.
- `client.messages.create(...)` is the real send. Because the input alone is over the window, the docs say the API returns a 400 `invalid_request_error` ("prompt is too long"). ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- `except Exception as exc` catches that error and prints its type and message. Catching every exception is acceptable only in a demo like this. The SDK documents that it raises a subclass of `anthropic.APIError` when the API returns an error response (4xx or 5xx). `anthropic.APIStatusError` is raised for such responses and carries `status_code` and `response`. So a narrower handler is `except anthropic.APIStatusError as exc:` with `exc.status_code`. Confirm in the lab which exact subclass a 400 raises. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) The printed error text does not contain your key, but check that yourself, as 1.6 taught.
- The lines inside `try` after the send handle the other outcome. If a request is accepted, `stop_reason` tells you whether the answer was truncated by the window, and `usage` shows what was consumed.

**What these prototypes do not do**

- They do not show Case 2 (`model_context_window_exceeded`) reliably. To see it you need input slightly under the window plus a large `max_tokens`, on a Claude 4.5 or newer model. It is an optional step in the lab. The 400 case is the reliable one.
- They do not handle rate limits or retries. That is topic 2.4.
- They do not shrink a conversation that is too big. Examples 7 and 8 below show the first steps. Topic 8.1 teaches it in full.

### Example 4 — measure how different text tokenizes (learning prototype) (added 2026-11, deepening)

This checks section 3.10 with numbers. `count_tokens` is free.

```python
import anthropic

client = anthropic.Anthropic()  # add the missing-key check from Example 1
MODEL = "claude-haiku-4-5-20251001"

SAMPLES = {
    "english": "The weather is mild today, so we walked to the market.",
    "json": '{"id": 1042, "tags": ["a", "b"], "ok": true, "score": 0.93}',
    "digits": "31415926535897932384",
    "code": "def f(x):\n    if x:\n        return [i for i in range(x)]\n",
    "non_english": "今日は天気がいいので、市場まで歩いて行きました。",
}

def tokens(text):
    count = client.messages.count_tokens(
        model=MODEL, messages=[{"role": "user", "content": text}]
    )
    return count.input_tokens

base = tokens("x")  # a tiny request: its count is mostly fixed overhead
for name, text in SAMPLES.items():
    n = max(tokens(text) - base, 1)
    print(f"{name:12} chars={len(text):3} tokens~{n:3} chars/token={len(text)/n:.2f}")
```

Not run by the content team — you will run and verify it in the lab.

The idea of subtracting a baseline is the content team's. The docs do not explain the fixed overhead of a tiny request (the 14-token sample in section 3.4 has six words), so treat the subtraction as a rough correction. Run it again with `claude-opus-5-5` and compare: the docs say the newer tokenizer gives roughly 30 percent more tokens for the same text. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### Example 5 — the cost of a growing conversation (learning prototype) (added 2026-11, deepening)

Pure arithmetic. No API call.

```python
T = 500                  # new tokens added per turn (made-up size)
PRICE = 2.00             # dollars per MTok of input: a round example price
READ, WRITE = 0.1, 1.25  # cache read and 5-minute write multipliers, most models
# If you use Sonnet 5.5 or Opus 5.5, set READ = 0.05 (section 3.13).

plain = cached = 0.0
for n in range(1, 11):
    plain += n * T                           # full history re-sent at full price
    cached += (n - 1) * T * READ + T * WRITE  # old part read from cache, new part written

print(f"no cache: {plain:,.0f} token-equivalents = ${plain / 1e6 * PRICE:.4f}")
print(f"cached:   {cached:,.0f} token-equivalents = ${cached / 1e6 * PRICE:.4f}")
```

Not run by the content team — you will run and verify it in the lab.

Expected output, from the arithmetic: no cache 27,500 token-equivalents ($0.0550); cached 8,500 ($0.0170). The multipliers come from [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). The model is ours. It ignores output tokens, assumes the cache never expires, and ignores the minimum cacheable length: early turns here are shorter than every model's minimum, so in real life they would not be cached. In the lab, replace the made-up numbers with your own `usage` values.

### Example 6 — estimate image and PDF tokens before you count (learning prototype) (added 2026-11, deepening)

```python
import math

def image_tokens(width, height, high_res=False):
    cap = 4784 if high_res else 1568
    return min(math.ceil(width / 28) * math.ceil(height / 28), cap)

def pdf_tokens(pages):
    low = pages * 1500                 # text only, light pages
    high = pages * (3000 + 1568)       # dense text plus a full page image
    return low, high

for w, h in [(200, 200), (1000, 1000), (1920, 1080), (3840, 2160)]:
    print(w, h, image_tokens(w, h), image_tokens(w, h, True))
print(pdf_tokens(100))
```

Not run by the content team — you will run and verify it in the lab.

The formula and the caps are from [vision](https://platform.claude.com/docs/en/build-with-claude/vision). The `min` cap is a shortcut. The real system resizes the image first, so it will differ slightly. For 1920 x 1080 on the standard tier the code prints 1,568 but the docs table says 1,560. For 3840 x 2160 it prints 1,568 and 4,784 where the docs say 1,560 and 4,784. For the PDF line, the per-page figures are from [pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support), and `pdf_tokens(100)` returns `(150000, 456800)`. The `low` figure leaves out image tokens, so it is a floor and not a typical value. For a real decision, send the file to `count_tokens` as base64 (it rejects `url` and `file` sources).

### Example 7 — a basic trimmer (learning prototype) (added 2026-11, deepening)

```python
def trim_turns(messages, count_fn, budget):
    """Drop the oldest user+assistant pair until the count fits the budget.
    Assumes plain text turns in the order user, assistant, ..., user."""
    msgs = list(messages)
    while len(msgs) > 1 and count_fn(msgs) > budget:
        del msgs[:2]
    return msgs

# Usage, with the client and fits() idea from Example 2:
# kept = trim_turns(
#     conversation,
#     lambda m: client.messages.count_tokens(
#         model=MODEL, system=SYSTEM, messages=m
#     ).input_tokens,
#     budget=150_000,
# )
```

Not run by the content team — you will run and verify it in the lab.

The design is the content team's: strategy 1 from section 3.17. It keeps the system prompt in its own field, so the system prompt is never dropped. It removes whole pairs, so a user message is never left without its reply. It only works for plain text. If your messages hold tool calls, a `tool_use` block and its `tool_result` must be kept or dropped together. The API behaviour behind this: you control what you re-send. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) What it loses: every fact in the dropped turns.

### Example 8 — let the server summarise (learning prototype, beta) (added 2026-11, deepening)

Cost line: this sends one billed request to `claude-opus-5-5`, priced at $4 input and $20 output per MTok ([models](https://platform.claude.com/docs/en/models/overview)). Our worst case: `max_tokens=4096` of output is 4,096 / 1,000,000 x $20 = about $0.082 (8 US cents). The input is a few hundred tokens at most, which adds a fraction of a cent. Lab step 16b runs the same call on the cheaper `claude-sonnet-5-5`.

Request a summary on demand. This is the docs' sample, with `import anthropic` added:

```python
import anthropic
from anthropic.types.beta import BetaMessageParam

client = anthropic.Anthropic()

history: list[BetaMessageParam] = [
    {"role": "user", "content": "I am building a recipe app. Help me name the main entities in the data model."},
    {"role": "assistant", "content": "Start with Recipe, Ingredient, and Step. Add a RecipeIngredient entry that holds the quantity and unit for each ingredient in a recipe."},
    {"role": "user", "content": "Good. Now suggest field names for Recipe."},
]

response = client.beta.messages.create(
    model="claude-opus-5-5",
    # max_tokens caps the whole call, including any thinking, so allow several thousand tokens.
    max_tokens=4096,
    betas=["compact-2026-09-04"],
    messages=history,
    compaction={"type": "summarize"},
)
print(f"Stop reason: {response.stop_reason}")
```

Not run by the content team — you will run and verify it in the lab.

Source: [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand). The documented result is one `compaction` block and `stop_reason` `"compaction"`. The beta header is the part most likely to change, so keep it in a constant. The placement rule is documented: the `compaction` block goes first in `messages`, unchanged, and the summarised messages are removed (Diagram 3, step 4). The page's compaction loop shows the swap in Python, only after checking that `summary.stop_reason == "compaction"`: `history = [{"role": "assistant", "content": summary.content}]`. The page allows two placements. In its words: "Put the block first in `messages`, either as an `assistant` message of its own or as the first content block of the first message, whether that is a `user` or `assistant` message." Remove exactly the summarised messages and send exactly one `compaction` block on every later request. Turns taken after the compaction request follow the block unchanged. Use `client.beta.messages`. If you call `client.messages` and serialise the blocks yourself, use `to_dict()` or `model_dump(exclude_none=True)`, because a plain `model_dump()` adds `citations: null` and `text: null` and the API rejects it. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand)) The threshold form, where the API starts a summary by itself, is in section 6.

---

## 6. Real-world use

**Check before you send.** A production system counts tokens before an expensive or risky request, then routes it: send as is, shorten it, or refuse with a clear message. Counting is free and has its own rate limit, so this check does not use up your message-creation limit. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Record `usage` on every call.** `usage` is the record of what a request actually consumed. With **prompt caching** (a feature that reuses a repeated start of a prompt at lower cost; topic 2.6) the input count is split across three fields: `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. All three count toward the window. A cached prefix is cheaper, but it still occupies the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Turn tokens into money.** Multiply by the price per MTok, input and output separately. At $2 per MTok of input, 10,000 input tokens cost 10,000 / 1,000,000 x $2 = $0.02. The prices are from the docs; the sum is ours. ([models](https://platform.claude.com/docs/en/models/overview))

**Branch on `stop_reason`.** A truncated reply arrives as a normal response, not as an error. Production code checks `stop_reason` and treats `max_tokens` and `model_context_window_exceeded` as incomplete answers. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**Keep the context small on purpose.** Because of context rot, teams do not fill the window just because it is large. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) The docs name two ways to manage a growing conversation, server-side compaction and context editing. Separately, the tool search tool defers tool definitions so they use less context. All three are taught in the added subsections below. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

#### Server-side compaction (added 2026-11, deepening)

"Compaction replaces the older turns of a conversation with a summary that Claude writes on the server, so you need no summarization code of your own." It is beta, in two kinds. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction))

| | On-demand | Threshold |
|---|---|---|
| Who starts it | You send a summary request | The API, when input reaches a token count |
| Beta header | `compact-2026-09-04` | `compact-2026-01-12` |
| How you ask | Top-level `compaction` parameter | `context_management` edit type `compact_20260112` |
| Call | `client.beta.messages.create(...)` | `client.beta.messages.create(...)` |

Models: the on-demand page lists `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` and `claude-sonnet-4-6`, among others. `claude-haiku-4-5-20251001` is not in the on-demand list but is in the threshold list. To check support in code, call the Models API with the beta header and read each model's `capabilities.compaction`. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand), [compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

**Which kind to choose.** The compaction overview says: "Use on-demand compaction wherever it is available." On-demand suits an application that needs to control when compaction happens, or must keep recent turns and their thinking. It can keep recent turns word for word and can run in the background. Threshold compaction is for when "You want the API to manage context inside ordinary requests"; it runs inside the request that reaches the threshold. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction))

**On-demand details.** An optional `instructions` field (non-blank, up to 16,384 characters) replaces the default summarising prompt. The summarising call is billed and rate-limited like any other request. Its usage is in `usage.iterations` (an entry of type `compaction`), and the top-level `input_tokens` and `output_tokens` are zero, so "sum across `usage.iterations`". You cannot combine `compaction` with `context_management` on one request. Images, documents and fetched URLs inside the summarised messages are gone after the swap. The token counting endpoint ignores the `compaction` parameter. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**On-demand failure modes.** A summary is produced only when the call ends normally with text. Otherwise you get a 200 response with empty `content`, so check `stop_reason` first: ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

| `stop_reason` | What it means | What to do |
|---|---|---|
| `max_tokens` | Summary was cut off | Raise `max_tokens` |
| `model_context_window_exceeded` | No room left to summarise | Send fewer messages |
| `tool_use` | The model tried to call a tool | Tell it not to call tools |
| `refusal`, `end_turn` | No summary produced | Continue without one |

Errors: 400 `compaction_block_misplaced` (summarised messages left before the block); 400 `compaction_signature_invalid` or `compaction_content_mismatch` (you edited the block); 400 if there is more than one compaction block; 529 `compaction_unavailable` (retry). Silent mistakes: leaving the block out (Claude gets no summary), or leaving the summarised messages after it (they are sent again). Tool-pair rule: if the last assistant turn ends in a tool call with no result yet, the API rejects a compaction request, so send the tool results first. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**Threshold details.** The `trigger` parameter is `{"type": "input_tokens", "value": N}`. The default is 150,000. `value` must be at least 50,000. `input_tokens` is the only trigger type. The API returns a `compaction` block at the start of the assistant response. `pause_after_compaction` (boolean, default false) makes it pause with `stop_reason` `"compaction"`. Usage again appears in `usage.iterations` (a `compaction` entry, then a `message` entry), and the top-level counts leave out the compaction usage. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

Cost line: the next sample sends one billed request to `claude-opus-5-5` ($4 input and $20 output per MTok, [models](https://platform.claude.com/docs/en/models/overview)). Our worst case at `max_tokens=4096` is about $0.082 (8 US cents) of output, plus a fraction of a cent of input. The prompt is short, so the threshold is not reached and no summary is made. This call shows the request shape only.

The basic threshold call, from the docs with `import anthropic` added:

```python
import anthropic

client = anthropic.Anthropic()

messages = [{"role": "user", "content": "Help me build a website"}]

response = client.beta.messages.create(
    betas=["compact-2026-01-12"],
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=messages,
    context_management={"edits": [{"type": "compact_20260112"}]},
)

# Append the response (including any compaction block) to continue the conversation
messages.append({"role": "assistant", "content": response.content})
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype (beta). This sample uses the default trigger. The brief did not show where inside the edit the `trigger` value goes, so read that on the page before setting one. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

#### Context editing (added 2026-11, deepening)

Context editing clears old content by rule instead of summarising it. The beta header is `context-management-2025-06-27`. You pass `betas=[...]` and `context_management={"edits": [...]}` on `client.beta.messages.create`. The page says compaction is the primary strategy for long conversations, and context editing suits finer-grained control. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

| Strategy | Parameters |
|---|---|
| `clear_tool_uses_20250919` | `trigger` (default 100,000 input tokens; may be `input_tokens` or `tool_uses`), `keep` (default 3 tool uses), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default false) |
| `clear_thinking_20251015` | `keep` (default `{type: "thinking_turns", value: 1}`, or `"all"`) |

If you use both, list `clear_thinking_20251015` first in `edits`. The response reports `context_management.applied_edits`, with fields such as `cleared_tool_uses`, `cleared_thinking_turns` and `cleared_input_tokens`, so you can see what was removed. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) (The last 2,146 characters of that page were not read by the content team.)

**Limits and failure modes of context editing (added 2026-11, deepening).**

- **Order matters.** With both strategies, `clear_thinking_20251015` must come first in `edits`. Putting it second breaks the documented rule. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **It does not combine with on-demand compaction.** The on-demand page says `compaction` cannot be combined with `context_management` on one request. Pick one per request. Threshold compaction is itself a `context_management` edit (`compact_20260112`), so how it mixes with the clearing strategies was not verified; read the pages. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Check what was cleared.** Read `context_management.applied_edits` (`cleared_tool_uses`, `cleared_thinking_turns`, `cleared_input_tokens`). If a task needs an old tool result and `cleared_tool_uses` is non-zero, protect that tool with `exclude_tools` or raise `keep`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **Not verified:** exactly what the model sees in place of cleared content, and the page's own code sample. The content team could not re-open the page for this fix, so no sample is shown here. Copy the `clear_tool_uses_20250919` sample from the page and run it in the lab. Treat "cleared content is gone" in section 7 as the team's reading, not a quote.

#### Tool search tool (added 2026-11, deepening)

Tool definitions cost tokens (section 3.4). Loading every definition up front causes "context bloat". A typical five-server setup "can consume ~55k tokens in definitions", and tool search "typically reduces this by over 85 percent". Tool selection also gets worse above 30 to 50 tools. The page suggests it when you have 10 or more tools, or definitions over 10k tokens. ([tool-search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

How it works: you include a tool search tool (`tool_search_tool_regex_20251119` or `tool_search_tool_bm25_20251119`). You still send every tool definition in `tools` on every request. You set `defer_loading: true` on the tools that should stay out of context. At least one tool must stay non-deferred. Claude searches, and matches come back as `tool_reference` blocks (up to 5 by default). The docs' quick start, shortened to one deferred tool. Cost line: it sends one billed request to `claude-opus-5-5` ($4 input and $20 output per MTok, [models](https://platform.claude.com/docs/en/models/overview)). Our worst case at `max_tokens=2048` is about $0.041 (4 US cents) of output, plus a fraction of a cent of input.

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "What is the weather in San Francisco?"}],
    tools=[
        {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"},
        {
            "name": "get_weather",
            "description": "Get the weather at a specific location",
            "input_schema": {
                "type": "object",
                "properties": {
                    "location": {"type": "string"},
                    "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
                },
                "required": ["location"],
            },
            "defer_loading": True,
        },
    ],
)

print(response)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. The documented outcome: Claude searches, finds `get_weather`, and the response ends with `stop_reason: "tool_use"`. Limits: the regex pattern is at most 200 characters, a BM25 query at most 500, and up to 10,000 deferred tools. Errors: a 400 with "At least one tool must have defer_loading=false. All tools cannot be deferred."; a 400 for a missing tool definition; and a `tool_search_tool_result_error` with `error_code` `invalid_tool_input`, `unavailable` or `too_many_requests`. "Tool definitions that search loads into context count as input tokens like any other tool definition." So tool search saves tokens only for the tools that are never loaded. ([tool-search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

#### Other production habits (added 2026-11, deepening)

- **Estimate before you send media.** Use the formula in Example 6, then confirm with `count_tokens`. Prefer the Files API for images and PDFs you re-use, so each turn does not carry the full bytes. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision), [pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))
- **Log the rate-limit headers** from section 3.14, and honour `retry-after` on a 429. Do not try to hit a 429 on purpose on a shared organisation. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Lay out long prompts deliberately.** Documents first, query last, each in `<document>` tags (section 3.15). ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))
- **Treat beta header names as likely to change.** Read them from the doc at build time and keep them in constants. (Team advice.)

**Know what the model itself knows.** Only Claude Sonnet 4.5 and Haiku 4.5 have "context awareness": the API tells the model its budget and how much remains, with tags such as `<budget:token_budget>200000</budget:token_budget>`. No other model receives these tags. So in general the model does not know how full its window is. Your code must track it. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Thinking tokens.** Thinking tokens count toward the window, are part of `max_tokens`, and are billed as output. On newer models (Opus 4.5 and later, Sonnet 4.6 and later, Haiku 5.5, Fable and Mythos) thinking from earlier turns stays in context and keeps counting. Earlier models strip it automatically. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

---

## 7. Limits, alternatives and trade-offs

**Limits of `count_tokens`**

- **It is an estimate.** The real input count can differ by a small amount. Leave a margin. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **It counts input only.** It cannot tell you how long the answer will be. You bound the answer yourself with `max_tokens`.
- **It is tied to one model.** A count for one model is wrong for a model with a different tokenizer, by roughly 30 percent between generations. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **It needs the network and a key, and it is rate-limited.** ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Some inputs are rejected.** It returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search), the MCP connector, and image or document blocks given by `url` or `file`. Send images and PDFs as base64 instead. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **It does not use prompt caching.** Caching happens only when a real message is created. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Limits of a big window**

- A request can hit other limits first. A single request can include up to 600 images or PDF pages (100 on 200k-window models), and you might hit request size limits before the token limit. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- Filling the window lowers quality (context rot) and raises cost. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Rule of thumb (about 555,000 words per 1M tokens on the current tokenizer) ([models](https://platform.claude.com/docs/en/models/overview)) | An instant rough size with no API call. | Too rough for a decision near the limit. |
| Reading `usage` after the call ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) | The actual numbers for that request. | Too late to prevent an oversized or costly request. |
| Skip counting and rely on `model_context_window_exceeded` ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) | You can ask for maximum output without knowing the exact input size. | Works only on Claude 4.5 and newer (or with a beta header on earlier models). The answer may be truncated, and it does not save you when the input alone is too big. |
| A local tokenizer library such as tiktoken ([tiktoken](https://github.com/openai/tiktoken)) | No network call. | It carries OpenAI vocabularies ("for use with OpenAI's models"). Claude's count differs by model generation (about 30 percent), so it is at best a rough proxy. No source we read measured the gap. The docs say to count with the API against the target model. |
| Trim history yourself (drop oldest turns, keep last N, own summary) | Full control, no beta features, works on any model. | You lose facts and must keep tool-call pairs together. You write and test the code. |
| Server-side compaction (beta) | The server writes the summary, no summarising code. | Beta, header names change, extra billed call, images and documents in summarised turns are lost, model list is limited. |
| Context editing (beta) | Fine-grained: clear old tool results or thinking by rule. | Beta. Cleared content is gone. Compaction is the page's primary strategy for long conversations. |
| Tool search tool | Cuts tool-definition tokens (docs: typically over 85 percent on a large setup). | Not worth it for few tools. Loaded definitions still count. Cannot be counted by `count_tokens`. |

**Limits of the added material (added 2026-11, deepening)**

- **BPE is a toy here.** Anthropic's tokenizer algorithm and vocabulary are not stated on the pages we opened. Do not describe Claude's tokenizer as BPE as a fact. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
- **The "less efficient text" explanation is a judgement.** No Anthropic page confirms that numbers, code, whitespace or non-English text tokenize less efficiently. Measure with Example 4.
- **Image and PDF estimates are estimates.** The `min` cap shortcut is off by a few tokens, and PDF cost depends on content density. Use `count_tokens` with base64 input for a real number. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision), [pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))
- **Rate-limit numbers change.** Re-open the rate-limits page before quoting a tier. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Quadratic growth is our arithmetic.** No opened page states it. It assumes no trimming and a steady per-turn size.
- **Lost in the middle is old evidence.** It was measured on older models. Test your own task and model with many runs per position.
- **Latency is measured, not predicted.** The docs opened give no relationship between input length, output length and delay.
- **Compaction and context editing are beta.** Fine for experiments. For production, pin the header, watch for changes and keep a manual trimming fallback.
- **Compaction is not free.** It adds a billed summarising call, and it only helps if you compact before you outgrow the window. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Do not use tool search for a handful of tools.** It is worth it from about 10 tools or 10k tokens of definitions. ([tool-search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**When not to count before sending**

- For short, fixed prompts that are far below the window. One measurement during development is enough; an extra API call on every request adds delay for no benefit. This is the content team's judgement.
- When the input contains something `count_tokens` rejects, such as server tools. Use `usage` after the call instead. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

---

## 8. Common mistakes

**1. Estimating tokens from words or characters and trusting the result**

- *How to spot it:* code such as `len(text.split())` or `len(text) / 4` used as "the token count", or a local tokenizer used for Claude.
- *How to fix it:* call `count_tokens` with the model you will use. Keep word ratios for rough planning only. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**2. Reusing a count from another model**

- *How to spot it:* you changed the model ID and a request that used to fit now fails or costs about 30 percent more.
- *How to fix it:* recount against the new model. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**3. Counting only the newest message**

- *How to spot it:* your logged count stays flat while `usage.input_tokens` climbs every turn.
- *How to fix it:* count the whole request: system prompt, full `messages` history and tool definitions. The full history is re-sent on every request. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**4. Forgetting the room for the answer**

- *How to spot it:* the check is `input_tokens <= window`, with no `max_tokens` in it. Replies near the limit come back cut off.
- *How to fix it:* check input plus `max_tokens` against the window, with a margin. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**5. Treating a truncated reply as a finished one**

- *How to spot it:* an answer ends mid-sentence and the code never read `stop_reason`.
- *How to fix it:* read `stop_reason` on every response. `max_tokens` and `model_context_window_exceeded` both mean the answer is incomplete. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**6. Mixing up the two overflow cases**

- *How to spot it:* you expect a truncated answer but get a 400 error, or the other way round.
- *How to fix it:* input alone over the window gives a 400 `invalid_request_error` on every model. Input plus `max_tokens` over the window is accepted on Claude 4.5 and newer and may end with `model_context_window_exceeded`. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**7. Expecting the API to trim old messages for you**

- *How to spot it:* a long-running chat script suddenly fails with "prompt is too long".
- *How to fix it:* the API keeps previous turns completely. Trimming is your job. Count each request and act before the limit. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**8. Assuming caching frees up the window**

- *How to spot it:* a window calculation that uses only `input_tokens` and ignores the two cache fields.
- *How to fix it:* add `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. All three count toward the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**9. Filling the window because it is there**

- *How to spot it:* the prompt includes whole documents "just in case", and answers miss details that are in the prompt.
- *How to fix it:* send only what the task needs. Accuracy and recall degrade as the token count grows. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**10. Counting a request that `count_tokens` cannot accept**

- *How to spot it:* `count_tokens` returns `invalid_request_error` although the same request works with message creation. The request has a server tool, the MCP connector, or an image or document given by `url` or `file`.
- *How to fix it:* send images and PDFs as base64 for counting, and leave server tools out of the count. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**11. Using a tiktoken count as the Claude count (added 2026-11, deepening)**

- *How to spot it:* `import tiktoken` in code that budgets a Claude request.
- *How to fix it:* call `count_tokens` against the target model. tiktoken carries OpenAI vocabularies. ([tiktoken](https://github.com/openai/tiktoken), [glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**12. Budgeting an image or PDF by file size or page count (added 2026-11, deepening)**

- *How to spot it:* "it is only 100 pages" with no token estimate, then a 400 or a truncated answer.
- *How to fix it:* estimate with the patch formula, budget 1,500 to 3,000 text tokens plus up to 1,568 image tokens per PDF page, and confirm with `count_tokens`. Check the page and size limits too. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision), [pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

**13. Confusing the window with the rate limit (added 2026-11, deepening)**

- *How to spot it:* each request is far below the window, yet you get 429 errors under load. Or you "fixed" a 429 by shortening a prompt that already fit.
- *How to fix it:* read the 429 message and the `anthropic-ratelimit-*` headers to see which of RPM, ITPM or OTPM you hit. Wait for `retry-after`. Remember cache-read tokens do not count toward ITPM. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**14. Forgetting that a long chat costs quadratically more (added 2026-11, deepening)**

- *How to spot it:* a cost estimate of "turns times one turn's cost". The bill is much higher.
- *How to fix it:* estimate `t × N × (N + 1) / 2` input tokens, log real `usage`, and trim, cache or compact. (Our arithmetic, section 3.13.)

**15. Burying the important fact in the middle of a long prompt (added 2026-11, deepening)**

- *How to spot it:* answers miss a detail that is in the middle of a long input.
- *How to fix it:* put long documents first and the query last, tag each document, ask for quotes first, and send less. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

**16. Mishandling compaction (added 2026-11, deepening)**

- *How to spot it:* the summary is missing (empty `content` with a 200), the next request fails with `compaction_block_misplaced`, or the model "forgets" everything.
- *How to fix it:* check `stop_reason` first. Put the block first in `messages`, unchanged. Drop the summarised messages. Send the beta header on every later request. Compact before you outgrow the window. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**17. Cutting a tool call from its result when trimming (added 2026-11, deepening)**

- *How to spot it:* after trimming, a tool result has no matching call, or the reverse. (Team reasoning: the two blocks belong together. We did not verify which error the API returns, so test it in the lab.)
- *How to fix it:* drop or keep a `tool_use` and its `tool_result` together, as in Example 7's pair rule.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague says "my prompt is only 300 words, so it is 300 tokens, and the same on every model". Name the two things wrong with that sentence, and say exactly how you would get the right number.
2. You run a ten-turn conversation through the API. List everything that counts toward the context window on turn ten. Then explain why the input count on turn ten is larger than on turn one, even if every user message is one short line.
3. Describe the two different things that can happen when a request does not fit the context window. For each one, say what the condition is, what comes back from the API, and what your code should do about it.

Extra prompts (added 2026-11, deepening). Answer these too.

4. Explain how a BPE vocabulary is built, using the `hug`, `pug`, `pun`, `bun`, `hugs` example. Then say which part of your explanation is documented for Claude and which part is only an analogy, and how you would check a claim about numbers or code using a free call.
5. A conversation adds about 500 tokens per turn. Estimate the total input sent over 20 turns, say why it is not 20 times one turn, and name two ways to reduce it. For each way, say what it loses.
6. A 100-page PDF is "within the page limit". Explain why it might still not fit, how you would estimate its tokens, and how a rate limit (ITPM) is a different problem from the context window.
7. Compare compaction, context editing and the tool search tool: what each removes or avoids loading, which header or tool type it needs, and one failure mode of each.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Token counting — https://platform.claude.com/docs/en/build-with-claude/token-counting
- Context windows — https://platform.claude.com/docs/en/build-with-claude/context-windows
- Handling stop reasons — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons (the brief read only the first 100,000 characters of this page; the streaming section was not read)
- Models overview — https://platform.claude.com/docs/en/models/overview
- Glossary (via lesson 1.7, re-opened 2026-11-27) — https://platform.claude.com/docs/en/about-claude/glossary
- Python SDK — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

Added 2026-11 (deepening):

- Vision, image token cost — https://platform.claude.com/docs/en/build-with-claude/vision
- PDF support — https://platform.claude.com/docs/en/build-with-claude/pdf-support
- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (first 100,000 of 155,417 characters read)
- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Compaction overview — https://platform.claude.com/docs/en/build-with-claude/compaction
- Compaction, on demand — https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Compaction, threshold — https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (first 100,000 of 126,439 characters read)
- Context editing — https://platform.claude.com/docs/en/build-with-claude/context-editing (last 2,146 characters not read)
- Tool search tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Prompting best practices (long context) — https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Reduce latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Hugging Face LLM course, Byte-Pair Encoding — https://huggingface.co/learn/llm-course/chapter6/5
- tiktoken — https://github.com/openai/tiktoken
- Lost in the Middle (abstract page only) — https://arxiv.org/abs/2307.03172

**Not verified in the brief — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- Token and tokenizer are defined in topic 1.7 from the glossary page. The glossary page was opened on 2026-11-27 and the definitions match.
- (added 2026-11, deepening) Anthropic's tokenizer algorithm and vocabulary, and any official statement that numbers, code, whitespace or non-English text tokenize less efficiently: not found. Only "depends on the model and the language" is documented.
- (added 2026-11, deepening) How much tiktoken differs from Claude's count: no source measured it.
- (added 2026-11, deepening) Any official page stating the quadratic cost growth, or how input versus output length changes latency. Both are our reasoning or left for you to measure.
- (added 2026-11, deepening) Where `trigger` sits inside the threshold `compact_20260112` edit: not shown in the brief. Read the threshold page. (The placement of an on-demand compaction block in `messages` is now documented; see Example 8.)
- (added 2026-11, deepening) Partial reads: the threshold-compaction page (first 100,000 of 126,439 characters), the context-editing page (last 2,146 characters), the prompt-caching page (first 100,000 of 155,417). "Lost in the Middle" was read as an abstract only.
- (added 2026-11, deepening) The tiktoken install command was not shown in the material read.
- The documented base class for SDK errors is `anthropic.APIError`, and `APIStatusError` carries `status_code`. The exact subclass raised for the 400 error, and the full error body, were not confirmed. Example 3 catches `Exception` and prints the type so that you can confirm it.
- Whether `count_tokens` itself accepts a prompt larger than the model's window was not stated. If the count call in Example 3 fails, note the error and lower the repeat count to find the edge.
- Whether a request rejected as "prompt is too long" is billed was not stated. Check the Console usage page after running Example 3.
- How many tokens the repeated sentence in Example 3 produces is unknown until you count it. Request size limits (in bytes) were also not given.
- The exact current version of the `anthropic` package was not confirmed. Check it with `print(anthropic.__version__)`.
- The pricing page (long-context and cache pricing) was not opened. Prices here are from the models overview only.
- Lessons 1.6 and 1.7 now exist. Token and tokenizer wording follows 1.7. The key check in Example 1 is a shorter form of the 1.6 pattern.
