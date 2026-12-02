# Resource brief: 2.6 Prompt caching and token counting

Outcome: measure tokens and cost per run, add caching, and show the before and after numbers you measured. Prerequisites: 2.2, 1.8. JD: R7. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. The prompt-caching page is about 155,000 characters. The first 100,000 were read through the summary, and the multi-turn example plus the start of the next section were read from the tail. Later sections of that tail (best practices, concurrent requests, troubleshooting) were not read in full. The token-counting and pricing pages were read in full.

## 1. Key facts

1. Token counting lets you count the tokens in a message before you send it. The docs list its uses as managing rate limits and costs, model routing, and fitting prompts to a target length. https://platform.claude.com/docs/en/build-with-claude/token-counting
2. The endpoint is `/v1/messages/count_tokens`. The Python call is `client.messages.count_tokens(model=..., system=..., messages=...)`. It takes the same structured inputs as message creation (system, tools, images, PDFs). https://platform.claude.com/docs/en/build-with-claude/token-counting
3. The response is `{ "input_tokens": 14 }` for the docs example (system "You are a scientist", user "Hello, Claude"). Only input tokens are counted. Output tokens are known only after a real call. https://platform.claude.com/docs/en/build-with-claude/token-counting
4. The count is an estimate. The docs say the real input count "might differ by a small amount". Tokens that Anthropic adds for system optimisations may be included, and "You are not billed for system-added tokens". https://platform.claude.com/docs/en/build-with-claude/token-counting
5. Token counting is free to use but has its own requests-per-minute limits by tier: Start 5,000, Build 10,000, Scale 20,000. These are separate from message-creation limits. https://platform.claude.com/docs/en/build-with-claude/token-counting
6. The count endpoint returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search), the MCP connector, and `image` or `document` blocks with a `url` or `file` source. Client tools (such as your own tools from 2.2) are supported. Send images and PDFs as base64. https://platform.claude.com/docs/en/build-with-claude/token-counting
7. Token counting does not use caching. You may include `cache_control` blocks in a count request, but prompt caching "only occurs during actual message creation". https://platform.claude.com/docs/en/build-with-claude/token-counting
8. Claude 4.7 and later models use a newer tokenizer that produces about 30 percent more tokens for the same text. Count prompts against the model ID you will use. Do not reuse counts from older models. https://platform.claude.com/docs/en/build-with-claude/token-counting and https://platform.claude.com/docs/en/about-claude/pricing
9. Real usage is reported on every response in `response.usage`. Fields: `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`. Meaning of the three input fields, below. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
   - `input_tokens`: tokens after the last cache breakpoint (not eligible for cache).
   - `cache_creation_input_tokens`: tokens written to cache in this request.
   - `cache_read_input_tokens`: tokens read from cache.
10. Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. The `usage.cache_creation` object splits writes into `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. Page example: `"usage": {"input_tokens": 2048, "cache_read_input_tokens": 1800, "cache_creation_input_tokens": 248, "output_tokens": 503, "cache_creation": {"ephemeral_5m_input_tokens": 148, "ephemeral_1h_input_tokens": 100}}`. Quote: "The `cache_creation_input_tokens` field equals the sum of the values in the `cache_creation` object." https://platform.claude.com/docs/en/build-with-claude/prompt-caching
11. Prompt caching reuses a processed prompt prefix across requests. It is turned on with `cache_control: {"type": "ephemeral"}`. Quote: "`ephemeral` is the only supported cache type, which by default has a 5-minute lifetime." Default lifetime is 5 minutes, refreshed at no cost each time the cache is used. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
12. Two ways to enable it. (a) Automatic caching: one top-level `cache_control` field on the request. The system puts one breakpoint on the last cacheable block and moves it forward as the conversation grows. Pricing page calls this "the recommended starting point for most use cases". (b) Explicit breakpoints: `cache_control` on individual content blocks (system blocks, tool definitions, message content blocks). https://platform.claude.com/docs/en/build-with-claude/prompt-caching and https://platform.claude.com/docs/en/about-claude/pricing
13. Automatic caching is not supported on Amazon Bedrock (`bedrock-runtime`). A top-level `cache_control` returns a 400 there, so use explicit breakpoints. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
14. A maximum of 4 explicit breakpoints per request. Automatic caching uses one of the 4 slots. With four explicit breakpoints already present, adding automatic caching returns a 400. Page quote: "If the last block has an explicit `cache_control` with a different TTL, the API returns a 400 error." Also quoted: "If 4 explicit block-level breakpoints already exist, the API returns a 400 error (no slots left for automatic caching)." (Re-read 2026-11-26.) https://platform.claude.com/docs/en/build-with-claude/prompt-caching
15. TTL options: default 5 minutes, or `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. Entries with a longer TTL must come before entries with a shorter TTL. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
16. Prefix order and invalidation: the cache hierarchy is `tools`, then `system`, then `messages`. A change at one level invalidates that level and all later ones. Cache hits need an exact match of all content up to the breakpoint. Changing tool definitions invalidates everything. Invalidation table rows (tools / system / messages cache): Tool choice = ✓ / ✓ / ✘, impact "Changes to the `tool_choice` parameter only affect message blocks". Images = ✓ / ✓ / ✘, impact "Adding/removing images anywhere in the prompt affects message blocks". So changing `tool_choice` or adding or removing images invalidates the messages level only; tools and system still match. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
17. Minimum cacheable prompt length depends on the model. 512 tokens: Opus 5.5, Opus 5, Sonnet 5.5, Haiku 5.5 (and the Fable and Mythos models). 1,024: Sonnet 5, Sonnet 4.6, Sonnet 4.5, Opus 4.8. 2,048: Opus 4.7. 4,096: Opus 4.6, Opus 4.5, Haiku 4.5. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
18. A prompt below the minimum is processed without caching and no error is returned. If both `cache_creation_input_tokens` and `cache_read_input_tokens` are 0, the prompt was not cached. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
19. Price multipliers on base input price: 5-minute cache write 1.25x, 1-hour cache write 2x, cache read 0.1x on most models. Exceptions for reads: Opus 5.5 and Sonnet 5.5 are 0.05x. Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1 are 0.025x. Breakpoints themselves add no cost. https://platform.claude.com/docs/en/about-claude/pricing and https://platform.claude.com/docs/en/build-with-claude/prompt-caching
20. Break-even: a 5-minute cache pays for itself after one cache read, and a 1-hour cache after two reads. https://platform.claude.com/docs/en/about-claude/pricing
21. Price table (USD per million tokens, as of 2026-11-25). Sonnet 5.5: input $2, 5m write $2.50, 1h write $4, cache hit $0.10, output $10. Haiku 4.5: input $1, 5m write $1.25, 1h write $2, hit $0.10, output $5. Opus 5.5: input $4, write $5, 1h $8, hit $0.20, output $20. Haiku 5.5 (prompts up to 100,000 tokens): input $0.10, 5m write $0.125, hit $0.01, output $0.50; over 100,000 tokens the prices are higher ($0.50 input, $2.50 output). https://platform.claude.com/docs/en/about-claude/pricing
22. Cost of one request = (`input_tokens` x input price) + (`cache_creation_input_tokens` x write price) + (`cache_read_input_tokens` x read price) + (`output_tokens` x output price), each divided by 1,000,000. The pricing page's worked example uses the same split: uncached input at base price, cache reads at base x 0.05 for Opus 5.5. https://platform.claude.com/docs/en/about-claude/pricing
23. Cache scope: organizations never share caches, and workspaces are also isolated on the Claude API. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
24. Lookback: the system checks at most 20 block positions per breakpoint. Cache writes happen only at breakpoints. The window counts the breakpoint itself as the first position. Page advice: "Place `cache_control` on the last block whose prefix is identical across the requests you want to share a cache." and, for a breakpoint on a block that changes every request: "The lookback does not find stable content behind your breakpoint and cache it. It finds entries that prior requests already wrote, and writes occur only at breakpoints. Move `cache_control` to block 5, the last block that stays the same across requests, and every subsequent request reads the cached prefix." For a varying suffix (timestamps, per-request context, the incoming message), put the breakpoint at the end of the static prefix. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
25. Multi-turn pattern from the docs: mark the final block of the final message with `cache_control` on each turn. The system finds the longest previously cached prefix. Expected usage per turn: `input_tokens` is the new user message (minimal), `cache_creation_input_tokens` is the new assistant and user turns, `cache_read_input_tokens` is the conversation up to the previous turn. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
26. Pre-warming: a request with `max_tokens=0` and a `cache_control` block warms the cache. The docs show `stop_reason` equal to `"max_tokens"` and empty `content`. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
27. Tool use adds tokens that count as input: the `tools` parameter, `tool_use` blocks, `tool_result` blocks, plus a hidden tool-use system prompt (286 tokens for Sonnet 5.5, Opus 5.5 and Haiku 5.5 with `auto`/`none`; 496 for Haiku 4.5; 0 if no tools are given or tool choice is `none` with no `tools`). https://platform.claude.com/docs/en/about-claude/pricing
28. Caching stacks with the Batch API discount (50 percent) and long-context and data-residency multipliers. https://platform.claude.com/docs/en/about-claude/pricing

## 2. Setup facts

- Install: `pip install anthropic` (package `anthropic`, Python 3.10 or later). https://pypi.org/project/anthropic/
- Environment variable: `ANTHROPIC_API_KEY`. The docs' cURL samples use `-H "x-api-key: $ANTHROPIC_API_KEY"`. The Python docs samples call `anthropic.Anthropic()` with no key argument. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Model IDs shown in the docs' supported-model list: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`, `claude-sonnet-4-6`. The docs code samples all use `claude-opus-5-5`. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Suggested for the lab (our choice, see section 7): `claude-sonnet-5-5`, which is the ID the 2.2 brief used. It needs 512 tokens minimum to cache.
- Cost: the token-counting endpoint is free. Message calls are billed per the table in fact 21. New users receive free credits per the pricing FAQ. An Anthropic Console account with an API key is needed. https://platform.claude.com/docs/en/about-claude/pricing
- API version header shown in docs cURL samples: `anthropic-version: 2026-10-21`. The Python SDK sends it for you. https://platform.claude.com/docs/en/build-with-claude/token-counting

## 3. Reference code

### A. Count tokens before sending (source: https://platform.claude.com/docs/en/build-with-claude/token-counting)

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.count_tokens(
    model="claude-opus-5-5",
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(response.json())
```

Changes from the original: added `import anthropic` (the docs snippet starts at `client = ...`). Otherwise unchanged. Docs output: `{ "input_tokens": 14 }`.

### B. Explicit breakpoint on a large system block, then read usage (source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    system=[
        {
            "type": "text",
            "text": "You are an AI assistant tasked with analyzing legal documents.",
        },
        {
            "type": "text",
            "text": "Here is the full text of a complex legal agreement: [Insert full text of a 50-page legal agreement here]",
            "cache_control": {"type": "ephemeral"},
        },
    ],
    messages=[
        {
            "role": "user",
            "content": "What are the key terms and conditions in this agreement?",
        }
    ],
)
print(response.usage.model_dump_json())
```

Changes from the original: Added `import anthropic` at the top. The docs sample starts at `client = ...`. Otherwise unchanged. Note the placeholder text is far below the 512-token minimum, so a learner must paste in a real long document or the call will not cache (fact 18).

### C. Automatic caching, one top-level field (source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    cache_control={"type": "ephemeral"},
    system="You are an AI assistant tasked with analyzing literary works. Your goal is to provide insightful commentary on themes, characters, and writing style.",
    messages=[
        {
            "role": "user",
            "content": "Analyze the major themes in 'Pride and Prejudice'.",
        }
    ],
)
print(response.usage.model_dump_json())
```

Changes from the original: Unchanged (the docs snippet does not show `import anthropic`; the learner adds it). Also short of the minimum, so it will not cache as written.

## 4. Versions (checked 2026-11-25)

- Python package `anthropic`: 2.14.0, released 2026-11-24, Python 3.10 or later. https://pypi.org/project/anthropic/ (a web search snippet showed "0.109.0" as highest, from stale mirrors; the PyPI page itself shows 2.14.0, and the 2.2 brief agrees).
- API version header in docs: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Docs status for token counting: `status: stable`. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Prices and minimum token tables are as shown on the pages on 2026-11-25 and change often.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Prompt caching | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | `cache_control`, automatic vs explicit, TTL, minimums, invalidation, usage fields, multi-turn example | 2.2 | 40 min | Essential |
| Token counting | https://platform.claude.com/docs/en/build-with-claude/token-counting | `count_tokens` endpoint, limits, tools, tokenizer note, free | 1.8 | 20 min | Essential |
| Pricing | https://platform.claude.com/docs/en/about-claude/pricing | Per-model prices, cache multipliers, break-even, tool-use token overhead | none | 15 min | Essential |
| PyPI: anthropic | https://pypi.org/project/anthropic/ | Install and current SDK version | 1.1 | 5 min | Optional |

## 6. Maturity

Established. Token counting is marked `status: stable` in the docs. Prompt caching is a documented API feature with fixed usage fields. Team label (our judgement, not a docs fact): automatic caching (top-level `cache_control`) is marked Emerging because we could not confirm SDK type support (see section 8); the pricing page calls it the recommended starting point for most use cases. Model minimums, multipliers and prices change between models, so re-check them each time.

## 7. Team advice, not from the docs

- Measure before and after on the same prompt with the same model, over several runs, and report both `usage` fields and computed cost. One run proves little.
- Use a long, stable prefix (system prompt plus tool definitions plus a document) of a few thousand tokens so the cache clearly passes the minimum for any model.
- Run call 1 (cache write) and call 2 (cache read) within 5 minutes. Show `cache_creation_input_tokens` on the first and `cache_read_input_tokens` on the second.
- For the 2.2 agent loop, mark the last message block each turn, and keep tool definitions byte-identical between turns. Sorting tools or rebuilding JSON with different key order is a common reason for a silent miss.
- Write a small `cost_of(usage, prices)` function and unit-test it with the pricing page's worked numbers. Keep prices in one dict with the date they were read.
- Compare `count_tokens` output against the real `usage` total (input + cache fields) for the same request, to show the estimate gap.
- Do not put per-request data (timestamps, request IDs) at the start of the cached prefix.
- Using `claude-sonnet-5-5` for the lab is our choice for low cost and a 512-token minimum; the docs samples use `claude-opus-5-5`.

## 8. Could not verify

- The tail of the prompt-caching page (best practices, concurrent-request timing, troubleshooting, FAQ) was not read in full. Whether a cache entry is available only after the first response begins is unconfirmed.
- The raw API reference page for `count_tokens` (`https://platform.claude.com/docs/en/api/messages/count_tokens`) was not opened.
- That the code samples run unmodified was not tested. The Python snippets do not show `import anthropic`.
- Whether the Python SDK type-checks a top-level `cache_control` argument on `messages.create` was not checked beyond the docs sample.
- PyPI was read via a summary of the page, not the raw page.
