# 2.6 Cheat sheet: Prompt caching and token counting

**What it is:** `count_tokens` estimates input tokens before you send; prompt caching reuses an unchanged request prefix at a lower price; `response.usage` is the real bill.

**Maturity:** core is **Established** (token counting is `status: stable`). Automatic caching (top-level `cache_control`) is **Emerging** (team label, our judgement: SDK type support not confirmed). All code in the lesson is "Not run by the content team", so run it in the lab first. Prices, multipliers and minimums change often. Re-check them.

## Why this matters

- Job description R7: "Optimize token usage, context management, caching, and model selection for cost and performance." Habit: measure first, change one thing, measure again.
- The agent loop resends the same `tools` and `messages` start every turn, so you pay for the same opening text repeatedly. Caching reuses it at a fraction of the price.
- Later topics 8.1 and 11.1 list 2.6 as a prerequisite. Keep the cost function.
- Counting is free. Every real message call is billed.

## Prerequisites

- 2.2 Tool use and the hand-written agent loop (the loop, content blocks, `system` and `tools` as request parameters).
- 1.8 Tokens and context windows (what a token is, input and output priced separately per million, `count_tokens` exists).
- Basic Python.

## Key terms

| Term | Meaning |
|---|---|
| Prefix | Start of a request, from the first token up to a point |
| Cache breakpoint | Mark saying the cacheable prefix ends here. Writes happen only at breakpoints |
| `cache_control` | `{"type": "ephemeral"}`, the only cache type |
| TTL | Cache lifetime. 5 min default, restarted free on each use. 1 h optional |
| Cache write | Request that stores a prefix (`cache_creation_input_tokens`) |
| Cache read / hit | Request that reuses a prefix (`cache_read_input_tokens`) |
| Cache miss | Expected a hit, did not get one |
| `input_tokens` | Only tokens AFTER the last breakpoint, NOT the total input |
| Explicit breakpoints | `cache_control` on chosen blocks. Up to 4. Established |
| Automatic caching | One top-level `cache_control`. Breakpoint moves with the conversation. Emerging |

## How it works

1. Build the request with stable content first: tools, then system, then messages.
2. Call `count_tokens` (free, estimate) and check the prefix is above the model's minimum.
3. Put `cache_control` on the last stable block (or one at top level).
4. Call 1: no match, prefix is written. `cache_creation_input_tokens > 0`, read = 0.
5. Call 2 within the TTL: exact prefix match. `cache_read_input_tokens > 0`, TTL restarts.
6. Compute cost per call from `usage` with the price table.
7. Compare the same prompt with and without caching. Report usage fields and cost.

```text
Order the cache sees:   tools -> system -> messages
  system: [ short instructions ]   stable
          [ long document ] <-- breakpoint   stable
  messages: [ user question ]      changes each call (= input_tokens, normal price)
```

## Syntax and commands

```python
count = client.messages.count_tokens(
    model=MODEL, system=SYSTEM_INTRO + "\n" + POLICY,
    messages=[{"role": "user", "content": QUESTION}])
print(count.json())          # { "input_tokens": ... }
```

```python
policy_block = {"type": "text", "text": POLICY}
policy_block["cache_control"] = {"type": "ephemeral"}   # explicit breakpoint
client.messages.create(model=MODEL, max_tokens=200,
    system=[{"type": "text", "text": SYSTEM_INTRO}, policy_block],
    messages=[{"role": "user", "content": QUESTION}])
```

```python
cache_control={"type": "ephemeral"}                # automatic: top-level arg on messages.create
cache_control={"type": "ephemeral", "ttl": "1h"}   # 1-hour TTL
```

```text
total input = cache_read_input_tokens + cache_creation_input_tokens + input_tokens
cost = (input_tokens x input + cache_creation_input_tokens x write
      + cache_read_input_tokens x read + output_tokens x output) / 1,000,000
```

```python
split = usage.cache_creation   # ephemeral_5m_input_tokens + ephemeral_1h_input_tokens
                               # (sum equals cache_creation_input_tokens)
```

Setup: `pip install anthropic`, env var `ANTHROPIC_API_KEY`, model `claude-sonnet-5-5`. Endpoint: `/v1/messages/count_tokens`. Pre-warm: `max_tokens=0` plus a `cache_control` block (`stop_reason` `"max_tokens"`, empty `content`).

## Real-world use

- Cache the long stable front: tool definitions, system prompt, reference documents. In an agent loop, cache the growing conversation (final block of the final message each turn, or automatic caching).
- Team advice, not from the docs: keep timestamps and request IDs out of the start of the prefix.
- Pre-warm with `max_tokens=0` plus a `cache_control` block to write the cache before the first real request.
- Cost reporting: record every call's `usage`, sum cost per run or task (11.1 builds the full report). Reporting `input_tokens` alone under-states usage once caching is on.
- Isolation: caches are not shared across organizations. Workspaces are isolated on the Claude API, so two workspaces each pay their own write.
- Automatic caching is not supported on Amazon Bedrock (400 error). Use explicit breakpoints.

## Decision rules

- Use caching when the same long prefix is sent at least twice inside the TTL. Not when it is sent once (you pay the 1.25x write for nothing).
- Use the 1-hour TTL when gaps exceed 5 minutes and you expect 2+ reads in the hour. Not when fewer than 2 reads (it does not pay back).
- Use explicit breakpoints for a fixed prefix you want pinned, mixed TTLs, or Amazon Bedrock. Not automatic caching on Bedrock (400 error).
- Use automatic caching (or mark the last block of the last message each turn) for a growing agent conversation. Pricing page: "the recommended starting point for most use cases".
- Use `count_tokens` to plan and to check the minimum. Not to see cache savings (it ignores caching) or to get output size (input only).
- Put the breakpoint on the last block that stays identical across requests. Not on a block that changes each request (it never matches).
- Mixed TTLs in one request: longer TTL entries come before shorter ones.

## Common mistakes

- Reading `input_tokens` as total input → add all three input fields, price each bucket.
- Both cache fields 0, no error → prefix below model minimum, or it did not match. Count it, lengthen it, or skip caching; check the prefix is identical across calls.
- Write on every call, no read → something in the prefix changes (timestamp, request ID). Move it after the breakpoint.
- Tool definitions differ between turns (sorted, different key order) → build `tools` once, pass the same object. Tool change invalidates everything.
- Changing `tool_choice` mid-run → keep it fixed. It invalidates messages only (tools and system still match).
- Call 2 sent after 5 minutes → send within TTL or use `"ttl": "1h"`.
- Judging caching from call 1 → measure the write plus at least one read against equal uncached calls.
- Adding `cache_control` to a count request and expecting a change → caching only happens in real message creation. Read `response.usage`.
- Reusing another model's token count or price → count and price against the exact model ID.
- More than 4 breakpoints, or automatic plus 4 explicit → 400 error. Automatic uses one slot.
- Quoting a saving from one run → team advice: several runs, report usage fields and cost.

## Numbers and limits

Source: lesson.md sections 3.2 to 3.8 and resources.md (prompt-caching, token-counting and pricing pages, read 2026-11-25).

- Min cacheable prefix: 512 (Sonnet 5.5, Opus 5.5, Opus 5, Haiku 5.5, Fable/Mythos); 1,024 (Sonnet 5, 4.6, 4.5, Opus 4.8); 2,048 (Opus 4.7); 4,096 (Opus 4.6, 4.5, Haiku 4.5).
- Multipliers on base input: normal 1x; 5-min write 1.25x; 1-h write 2x; read 0.1x (0.05x on Opus 5.5 and Sonnet 5.5; 0.025x on Fable/Mythos 5.2 and 5.1). Breakpoints add no cost.
- Break-even: 5-min cache after 1 read; 1-h cache after 2 reads.
- Sonnet 5.5 per million tokens: input $2, 5-min write $2.50, 1-h write $4, read $0.10, output $10.
- Max 4 breakpoints. Lookback: at most 20 block positions per breakpoint.
- `count_tokens` rate limits per minute: Start 5,000, Build 10,000, Scale 20,000. Free. Estimate only.
- Claude 4.7 and later tokenizer: about 30 percent more tokens for the same text.
- Hidden tool-use system prompt: 286 tokens for Sonnet 5.5 (`auto` or `none`).
- Caching stacks with the Batch API discount (50 percent). Caches are not shared across organizations. Workspaces are isolated on the Claude API.
- Worked example (made-up counts, not measured): 5,000-token doc, 20 question, 200 output. No cache $0.01204. Cache call 1 $0.01454. Cache call 2 $0.00254.

## Interview one-liners

1. **How do you know what one agent run costs?** Count before sending (estimate, input only); after each call apply the cost formula (input, cache write, cache read and output tokens, each times its own price), across every call in the loop.
2. **What is prompt caching?** Reuse of an exact processed prefix. Write costs 1.25x or 2x, read costs about 0.1x, so savings come from reads.
3. **Bill did not drop, why?** Read `usage`. Both 0 means below minimum; write every call means a changing prefix; write after a pause means TTL expired.
4. **How to lay out a tool-using agent prompt?** Tools, then system, then messages. Stable first, build tools once, no timestamps in the prefix, move the breakpoint each turn or use automatic caching.
5. **"Caching cut cost 90 percent." What do you ask?** How was cost computed (not `input_tokens` alone)? Per cached token or per whole run? How many runs, cold or warm cache? Same prompt, model and call count? Does production traffic fit the TTL?

## Explain it back

1. `usage`: input 20, write 0, read 5,000, output 200. Total input? What happened here, and what earlier? Which number is priced highest and lowest per token?
2. Both cache fields 0 twice, no error. Give two causes and how to tell them apart using only tools from this lesson.
3. Why can the first cached call cost more than an uncached one? When does a 5-minute and a 1-hour cache start saving? When would you not cache?

## Sources and links

- Prompt caching (Essential, 40 min): https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Token counting (Essential, 20 min): https://platform.claude.com/docs/en/build-with-claude/token-counting
- Pricing (Essential, 15 min): https://platform.claude.com/docs/en/about-claude/pricing
