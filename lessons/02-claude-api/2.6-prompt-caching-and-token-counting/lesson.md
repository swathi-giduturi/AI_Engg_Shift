# 2.6 Prompt caching and token counting

**Outcome:** you can measure tokens and cost per run, add caching, and show the before and after numbers you measured.

**Maturity:** the core of this lesson is **Established**. Token counting is marked `status: stable` in the docs. Prompt caching is a documented API feature with fixed usage fields. Team label (our judgement, not a docs fact): automatic caching, a single top-level `cache_control` field on the request, is marked **Emerging** because we could not confirm SDK type support for it. The pricing page calls it the recommended starting point for most use cases. Prices, price multipliers and the minimum cacheable length differ between models and change often, so re-check them each time. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Cost note:** counting tokens is free. Every real message call in this lesson is billed. The examples use a few thousand tokens per call, so the cost is small, but it is not zero. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

---

## 1. Why this matters

**In the job description**

- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." This lesson covers two of those words directly: token usage and caching. It also gives you the habit that the rest of R7 depends on: measure first, change one thing, measure again.

**In real systems**

In 2.2 you saw that the agent loop resends the whole `messages` list, plus the same `tools`, on every turn. So the same opening text is sent again and again. You pay for those tokens each time.

Prompt caching deals with exactly that. It reuses a processed prompt prefix (the unchanging start of the request, defined in 3.4) across requests. A token read from the cache costs a fraction of the normal input price: 0.1 times on most models, and less on some. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

Token counting is the measuring side. The docs list its uses as managing rate limits and costs, model routing, and fitting prompts to a target length. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

Later topics build on this one: 8.1 (context engineering) and 11.1 (measuring cost and latency per task) both list 2.6 as a prerequisite. Keep the cost function you write here.

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You must have the loop that calls the model, runs tools and appends messages until `stop_reason` is no longer `"tool_use"`. Section 5 of this lesson adds caching and a cost line to that loop. You must also know what a content block is and that `system` and `tools` are request parameters.
- **1.8 Tokens and context windows.** You must know what a token is, that input and output are priced separately per million tokens, and that `count_tokens` exists. This lesson assumes those ideas and adds cost per call and caching.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Two ways to learn a token number

There are two numbers, and they come from two different places.

- **A count before you send.** The token-counting endpoint tells you how many input tokens a request would use. You have not sent the request yet. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Usage after the call.** Every real response carries a `usage` object that reports what the call actually used. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Use the first to plan. Use the second to bill. The rest of section 3 explains each.

### 3.2 Counting before you send

The endpoint is `/v1/messages/count_tokens`. In Python you call `client.messages.count_tokens(model=..., system=..., messages=...)`. It takes the same structured inputs as a real message call, including `system` and `tools`. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

Five things to know about it. All five come from the [token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting) page.

1. **It counts input only.** The reply looks like `{ "input_tokens": 14 }`. Output tokens are known only after a real call.
2. **It is an estimate.** The docs say the real input count "might differ by a small amount". The count may include tokens that Anthropic adds for system optimisations, and "You are not billed for system-added tokens".
3. **It is free, but rate-limited.** It has its own requests-per-minute limit by usage tier: Start 5,000, Build 10,000, Scale 20,000. These limits are separate from the limits on message calls.
4. **It does not use the cache.** `cache_control` is a marker you put on a request to ask for caching. It is explained in 3.4. You may include it in a count request, but caching "only occurs during actual message creation". So the count never tells you how much of a prompt will be read from cache.
5. **It depends on the model.** Claude 4.7 and later models use a newer tokenizer that gives about 30 percent more tokens for the same text. Count against the model ID you will actually use. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

One restriction. The count endpoint returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search), for the MCP connector, and for `image` or `document` blocks that use a `url` or `file` source. Your own client tools from 2.2 are supported. Send images and PDFs as base64. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

### 3.3 Usage after the call: four fields

Real usage is on `response.usage`. It has four fields you need. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Field | Meaning |
|---|---|
| `input_tokens` | Input tokens that came after the last cache breakpoint. They were not eligible for the cache. |
| `cache_creation_input_tokens` | Input tokens written to the cache in this request. |
| `cache_read_input_tokens` | Input tokens read from the cache in this request. |
| `output_tokens` | Tokens the model generated. |

The term "cache breakpoint" is defined in 3.5. For now, read the table as: input is split into three buckets, and output is a fourth.

This is the point most people get wrong, so read it twice. **`input_tokens` is not the total input.** The total is:

```text
total input = cache_read_input_tokens + cache_creation_input_tokens + input_tokens
```

Source: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

When you use no caching, both cache fields are 0, so `input_tokens` happens to equal the total. Once caching is on, it does not.

### 3.4 What prompt caching is

A **prefix** is the beginning of a request, from the first token up to some point.

**Prompt caching** reuses a processed prompt prefix across requests. The first request that marks a prefix writes it to a cache. A later request that starts with the same prefix reads it from the cache instead of paying full price for it again. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

You turn it on with `cache_control: {"type": "ephemeral"}`. The page says "`ephemeral` is the only supported cache type, which by default has a 5-minute lifetime." ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**TTL** stands for "time to live": how long a cache entry lasts. The default is 5 minutes. Each time the entry is used, the 5 minutes start again, at no cost. You can ask for 1 hour instead with `{"type": "ephemeral", "ttl": "1h"}`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Three terms you will use from here on:

- A **cache write** is a request that stores a prefix. It shows up as `cache_creation_input_tokens`.
- A **cache read**, also called a **cache hit**, is a request that reuses a stored prefix. It shows up as `cache_read_input_tokens`.
- A **cache miss** is a request that you expected to hit but did not.

### 3.5 Breakpoints: saying where the prefix ends

A **cache breakpoint** is the mark that says "the cacheable prefix ends here". Everything before and including the marked block is the prefix. Cache writes happen only at breakpoints. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

There are two ways to place one. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

| Way | How | Notes |
|---|---|---|
| **Explicit breakpoints** (Established) | Put `cache_control` on an individual content block: a system block, a tool definition, or a message content block. | You choose the position. At most 4 per request. |
| **Automatic caching** (Emerging) | Put one `cache_control` field at the top level of the request. | The system puts one breakpoint on the last cacheable block and moves it forward as the conversation grows. The pricing page calls it "the recommended starting point for most use cases". |

Automatic caching uses one of the 4 breakpoint slots. If you already have four explicit breakpoints and add automatic caching, the API returns a 400 error. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

### 3.6 The order of the prefix, and what breaks it

The request is cached in a fixed order: `tools` first, then `system`, then `messages`. A cache hit needs an exact match of all content up to the breakpoint. A change at one level invalidates that level and every level after it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| If you change... | What stops matching |
|---|---|
| Tool definitions | Everything: tools, system and messages. |
| `tool_choice`, or you add or remove images | Messages only. Tools and system still match. |

Source for the table: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

The page's invalidation table says changes to `tool_choice` "only affect message blocks", and that adding or removing images anywhere "affects message blocks". So a `tool_choice` change rewrites the conversation part of the cache, but a cached tools or system prefix is still read.

The practical rule that follows: put content that never changes first, and content that changes last.

### 3.7 The minimum length

A prefix must be long enough to cache. The minimum depends on the model. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Minimum tokens | Models |
|---|---|
| 512 | Opus 5.5, Opus 5, Sonnet 5.5, Haiku 5.5, and the Fable and Mythos models |
| 1,024 | Sonnet 5, Sonnet 4.6, Sonnet 4.5, Opus 4.8 |
| 2,048 | Opus 4.7 |
| 4,096 | Opus 4.6, Opus 4.5, Haiku 4.5 |

A prompt below the minimum is processed without caching, **and no error is returned**. The only sign is in `usage`: if `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0, the prompt was not cached. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

### 3.8 What it costs

Caching changes the price of input tokens. Each bucket has its own price, expressed as a multiplier on the model's base input price. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Bucket | Multiplier on base input price |
|---|---|
| Normal input | 1x |
| Cache write, 5-minute TTL | 1.25x |
| Cache write, 1-hour TTL | 2x |
| Cache read | 0.1x on most models. 0.05x on Opus 5.5 and Sonnet 5.5. 0.025x on Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1. |

Breakpoints themselves add no cost. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

So a cache write costs more than not caching at all. You get the money back on the reads. The pricing page gives the break-even: a 5-minute cache pays for itself after one cache read, and a 1-hour cache after two reads. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

Prices for the model this lesson uses, in USD per million tokens, as read on 2026-11-25. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

| Model | Input | 5-minute write | 1-hour write | Cache read | Output |
|---|---|---|---|---|---|
| Claude Sonnet 5.5 | $2 | $2.50 | $4 | $0.10 | $10 |

The cost of one request is: ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

```text
cost = ( input_tokens                 x input price
       + cache_creation_input_tokens  x write price
       + cache_read_input_tokens      x read price
       + output_tokens                x output price ) / 1,000,000
```

**Worked arithmetic, with made-up token counts.** These are not measured results. They only show how the formula behaves. Suppose a 5,000-token document, a 20-token question and a 200-token answer, on Claude Sonnet 5.5.

| Call | Input side | Output side | Total |
|---|---|---|---|
| No caching | 5,020 x $2 / 1M = $0.01004 | 200 x $10 / 1M = $0.00200 | $0.01204 |
| Caching, call 1 (write) | 5,000 x $2.50 / 1M + 20 x $2 / 1M = $0.01254 | $0.00200 | $0.01454 |
| Caching, call 2 (read) | 5,000 x $0.10 / 1M + 20 x $2 / 1M = $0.00054 | $0.00200 | $0.00254 |

Two calls without caching cost $0.02408. Two calls with caching cost $0.01708. The first cached call is the most expensive single call in the table. The saving appears only from the second call on. That matches the break-even rule above.

---

## 4. Architecture and execution flow

### Diagram: one write, then one read

```mermaid
sequenceDiagram
    participant U as Your code
    participant C as count_tokens endpoint
    participant M as Messages endpoint
    participant K as Prompt cache

    U->>C: model + system + messages
    C-->>U: input_tokens (an estimate, free, no caching)
    U->>M: Call 1: same request, cache_control on the last stable block
    M->>K: look for this exact prefix
    K-->>M: not found
    M->>K: write the prefix (TTL 5 minutes)
    M-->>U: usage: cache_creation_input_tokens > 0, cache_read_input_tokens = 0
    U->>M: Call 2, within 5 minutes: same prefix, new question
    M->>K: look for this exact prefix
    K-->>M: found (TTL restarts)
    M-->>U: usage: cache_read_input_tokens > 0
    Note over U: cost_of(usage) for each call, then compare
```

### Where the breakpoint sits in a request

```text
Order the cache sees:   tools  ->  system  ->  messages

  tools:     [ tool definitions ]                 stable
  system:    [ short instructions ]               stable
             [ long document ]  <-- breakpoint    stable
  messages:  [ user question ]                    changes each call

  Everything up to and including the marked block = the cached prefix.
  Everything after it = input_tokens, at the normal price.
```

### Step by step

1. **You build the request** with the stable content first: tools, then system, then messages. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
2. **You count it.** You call `count_tokens` with the same `model`, `system` and `messages`. You get an estimate of the input tokens. This tells you whether the prefix is above the model's minimum for caching. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
3. **You mark the breakpoint.** Either put `cache_control` on the last stable block, or put one `cache_control` at the top level for automatic caching. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
4. **You send call 1.** No entry matches the prefix yet. The prefix is written to the cache. `usage` reports those tokens as `cache_creation_input_tokens`, at the write price. Tokens after the breakpoint are `input_tokens`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
5. **You send call 2 within the TTL.** The prefix matches exactly. `usage` reports those tokens as `cache_read_input_tokens`, at the read price. The TTL restarts at no cost. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
6. **You compute the cost of each call** from its `usage` and the price table, with the formula in 3.8. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
7. **You compare** the same prompt with and without caching, and report both the usage fields and the cost.

### What happens in a multi-turn conversation

In an agent loop the conversation grows each turn, so the stable part grows too. The docs' multi-turn pattern is: on each turn, mark the final block of the final message with `cache_control`. The system finds the longest prefix that was cached before. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

The docs give the expected usage on each turn. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Field | What it holds on a later turn |
|---|---|
| `cache_read_input_tokens` | The conversation up to the previous turn. |
| `cache_creation_input_tokens` | The new assistant and user turns. |
| `input_tokens` | The new user message (minimal). |

Automatic caching does this moving for you: it puts the breakpoint on the last cacheable block and moves it forward as the conversation grows. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

---

## 5. Small working example

The example is one script, built in four parts. Put each part below the one before it in the same file. Part 4 is separate: it changes your 2.2 loop.

The model is `claude-sonnet-5-5`, the same ID as in 2.2. That is the content team's choice, for low cost and a 512-token minimum. The docs samples use `claude-opus-5-5`.

### Part 1 — count before you send (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"

# A long, fixed text. Built the same way every run, so it is identical each time.
POLICY = "\n".join(
    f"Rule {i}: an order of type {i} needs manager approval above {i * 10} dollars."
    for i in range(1, 301)
)
SYSTEM_INTRO = "You answer questions about company policy. Use only the policy text."
QUESTION = "What is the approval limit for an order of type 7?"

count = client.messages.count_tokens(
    model=MODEL,
    system=SYSTEM_INTRO + "\n" + POLICY,
    messages=[{"role": "user", "content": QUESTION}],
)
print(count.json())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample. What we changed: the model ID, and the short docs texts ("You are a scientist", "Hello, Claude") were replaced with a long generated policy and a question. Source: [token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)

**What each important part does**

- `POLICY` is 300 generated lines. It stands in for a real long document. It is built from a fixed formula, so it is the same text on every run. That matters for caching, which needs an exact match. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `client.messages.count_tokens(...)` takes `model`, `system` and `messages`, like a real call. Nothing is generated and nothing is billed. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `print(count.json())` prints something shaped like `{ "input_tokens": ... }`. Write the number down. You need it for two checks: is it above 512 (the caching minimum for this model), and how close is it to the real usage in Part 3? ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- We do not state what number you will see. Nobody on the content team ran this. If your number is below 512, make the policy longer before you go on.

### Part 2 — a cost function (learning prototype)

```python
from types import SimpleNamespace

# USD per million tokens. Read from the pricing page on 2026-11-25. Re-check before use.
PRICES = {
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
}

def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000

# A check with made-up numbers: 5,000 read + 20 input + 200 output = $0.00254.
fake = SimpleNamespace(input_tokens=20, cache_creation_input_tokens=0,
                       cache_read_input_tokens=5000, output_tokens=200)
assert abs(cost_of(fake, PRICES[MODEL]) - 0.00254) < 1e-9
```

Not run by the content team — you will run and verify it in the lab.

This function is the content team's own code. It implements the cost formula from the pricing page. The prices are from the same page. Source: [pricing](https://platform.claude.com/docs/en/about-claude/pricing)

**What each important part does**

- `PRICES` keeps every price in one dictionary, with the date it was read in a comment. Prices change, so one place to update is safer than numbers spread through the code. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- `cost_of` multiplies each of the four usage fields by its own price, adds them, and divides by one million. That is the formula from section 3.8. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- `or 0` is a defensive choice by us. It makes the function safe if a cache field arrives empty.
- **Known limit, left in on purpose:** it prices every cache write as a 5-minute write. If you use the 1-hour TTL, this under-counts. The `usage.cache_creation` object splits writes into `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`, and their sum equals `cache_creation_input_tokens`. A fuller function would price each one separately. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- The `assert` is a tiny test. `SimpleNamespace` builds a stand-in object with the same field names as a real `usage`. The expected value is the "call 2" row of the worked arithmetic in 3.8. If you change a price and the assert fails, that is the test doing its job.

### Part 3 — measure before and after (learning prototype)

```python
def ask(cached):
    policy_block = {"type": "text", "text": POLICY}
    if cached:
        policy_block["cache_control"] = {"type": "ephemeral"}
    response = client.messages.create(
        model=MODEL,
        max_tokens=200,
        system=[{"type": "text", "text": SYSTEM_INTRO}, policy_block],
        messages=[{"role": "user", "content": QUESTION}],
    )
    return response.usage

runs = [("no cache, call 1", False), ("no cache, call 2", False),
        ("cache, call 1", True), ("cache, call 2", True)]

print("label | input | cache write | cache read | output | cost USD")
for label, cached in runs:
    u = ask(cached)
    print(label, "|", u.input_tokens, "|", u.cache_creation_input_tokens, "|",
          u.cache_read_input_tokens, "|", u.output_tokens, "|",
          f"{cost_of(u, PRICES[MODEL]):.6f}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample for an explicit breakpoint on a large system block. What we changed: the model ID, the texts, `max_tokens`, and we wrapped the call in a function with a `cached` switch so the same request can be sent with and without the breakpoint. Source: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

**What each important part does**

- `system=[...]` is a list of two text blocks, not one string. You need the list form to put `cache_control` on one block. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `policy_block["cache_control"] = {"type": "ephemeral"}` is the explicit breakpoint. It sits on the last stable block. The prefix is everything up to and including that block. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- The question is in `messages`, after the breakpoint. So it is counted in `input_tokens` at the normal price. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `runs` sends the same prompt four times: twice without the breakpoint, then twice with it. The four calls take seconds, well inside the 5-minute TTL. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- The loop prints all four usage fields and the computed cost for each call.

**What the docs lead you to expect.** Check each against your own output.

| Call | `cache_creation_input_tokens` | `cache_read_input_tokens` | Why |
|---|---|---|---|
| no cache, call 1 and 2 | 0 | 0 | No breakpoint, so nothing is cached. The whole input is in `input_tokens`. |
| cache, call 1 | above 0 | 0 | The prefix is written. |
| cache, call 2 | 0 | above 0 | The prefix is read. |

Source: the field meanings in [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).

If both cache fields are 0 on the cached calls, the prefix was below the minimum, or it did not match. See section 8. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Also compare the count from Part 1 with the total input of any one call here (the three input fields added together). The docs say the two may differ by a small amount. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**What this prototype does not do**

- It runs each case twice. That is the minimum to see a write and a read. It is not enough to quote a saving. The team's advice is to repeat the measurement over several runs.
- It has no error handling or retries. That is topic 2.4.

### Part 4 — caching and a cost line in the 2.2 loop (learning prototype)

This fragment replaces the `for` loop in Part 2 of your 2.2 script. It needs `tools`, `run_tool`, `messages`, `MAX_TURNS`, `client` and `MODEL` from that script, and `PRICES` and `cost_of` from above.

```python
run_cost = 0.0
for turn in range(MAX_TURNS):
    response = client.messages.create(
        model=MODEL, max_tokens=1024, tools=tools, messages=messages,
        cache_control={"type": "ephemeral"},  # automatic caching (Emerging)
    )
    u = response.usage
    run_cost += cost_of(u, PRICES[MODEL])
    print(f"turn {turn}: input={u.input_tokens} write={u.cache_creation_input_tokens} "
          f"read={u.cache_read_input_tokens} output={u.output_tokens}")
    if response.stop_reason != "tool_use":
        break
    tool_results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": tool_results})

print(f"Cost of this run: ${run_cost:.6f}")
```

Not run by the content team — you will run and verify it in the lab.

The loop body follows the 2.2 loop, with these changes: the loop variable is named `turn` so it can be printed, there is a `break` when the model stops asking for tools, and the usage print and running cost are added. The top-level `cache_control` argument is from the docs' automatic-caching sample. This fragment leaves out the 2.2 check after the loop for hitting `MAX_TURNS` ("Stopped after N turns"). Keep that check in your script, or a run that hits the cap will look like a finished one. Source: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

**What each important part does**

- `cache_control={"type": "ephemeral"}` at the top level turns on automatic caching. The system puts one breakpoint on the last cacheable block and moves it forward as `messages` grows. You do not mark blocks yourself. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `run_cost += cost_of(...)` adds the cost of every model call. An agent run is several calls, so cost per run is the sum, not the cost of the last call.
- The `print` line shows the three input buckets per turn. On later turns you expect `read` to hold the conversation so far and `write` to hold the newly added turns. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `tools=tools` is the same list object on every call. Tools are first in the cache order, so any change to them invalidates everything. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**A warning before you run it.** The 2.2 script has two short tool definitions and a one-sentence task. That prompt may be below the 512-token minimum on the first turns. If so, both cache fields will be 0 and there will be no error. That is the correct behaviour, not a bug. Count the request with `count_tokens` to check, and add a longer system prompt if you want to see caching work. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Remember that tool use adds input tokens of its own: the `tools` parameter, the `tool_use` and `tool_result` blocks, and a hidden tool-use system prompt of 286 tokens for Sonnet 5.5 with `tool_choice` of `auto` or `none`. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

---

## 6. Real-world use

A production system keeps the same three pieces: count, cache, and cost per run. The differences are below.

**What gets cached**

- The long, stable front of the request: tool definitions, the system prompt, and any reference document. The cache order is tools, then system, then messages, so these naturally come first. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- In an agent loop, the growing conversation, by marking the final block of the final message each turn, or by using automatic caching. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Team advice, not from the docs: keep per-request data such as timestamps and request IDs out of the start of the prefix. Anything that changes there breaks the exact match for everything after it.

**Choosing the TTL**

- The default is 5 minutes, and each use restarts it at no cost. Steady traffic keeps an entry alive. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- For gaps longer than 5 minutes there is the 1-hour TTL. Its write costs 2x the base input price instead of 1.25x, and it pays for itself after two reads instead of one. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- If you mix the two in one request, entries with the longer TTL must come before entries with the shorter TTL. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Pre-warming**

A request with `max_tokens=0` and a `cache_control` block writes the cache without generating an answer. The docs show `stop_reason` equal to `"max_tokens"` and empty `content` for such a call. A system can use this to write the cache before the first real user request arrives. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Cost reporting**

- Every model call's `usage` is recorded, and cost is summed per run or per task. Topic 11.1 builds this into a full report.
- The three input fields are added to get total input. Reporting `input_tokens` alone under-states usage once caching is on. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Token counts are taken against the model in use, because tokenizers differ between models. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Isolation**

Caches are never shared between organizations. On the Claude API, workspaces are isolated from each other too. So two workspaces with the same prompt each pay for their own cache write. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Other platforms and discounts**

- Automatic caching is not supported on Amazon Bedrock (`bedrock-runtime`). A top-level `cache_control` returns a 400 error there. Use explicit breakpoints. This matters in topic 15.1. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Caching stacks with the Batch API discount (50 percent) and with the long-context and data-residency multipliers. The Batch API is not taught in this lesson. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

---

## 7. Limits, alternatives and trade-offs

**Limits of prompt caching**

- **Exact match only.** A hit needs an exact match of all content up to the breakpoint. One changed character in the tools invalidates everything after it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **A minimum length.** Below the model's minimum, nothing is cached and no error tells you. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Short lifetime.** 5 minutes by default, 1 hour at most. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **At most 4 breakpoints per request.** ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **A lookback limit.** The system checks at most 20 block positions per breakpoint, and the breakpoint itself counts as the first position. The page's advice: "Place `cache_control` on the last block whose prefix is identical across the requests you want to share a cache." The lookback "does not find stable content behind your breakpoint and cache it. It finds entries that prior requests already wrote, and writes occur only at breakpoints." So a breakpoint on a block that changes every request never matches. Put it on the last block that stays the same, and put changing content (timestamps, per-request context, the new message) after it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Writes cost extra.** A write is 1.25x or 2x the base input price. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **It changes the input price only.** In the cost formula, output tokens are priced the same with or without caching. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Limits of token counting**

- It is an estimate and may differ from real usage by a small amount. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- It counts input only. It cannot tell you the output size, so it cannot give you the full cost in advance. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- It ignores caching, so it cannot predict your cache hits. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- It rejects server tools, the MCP connector, and images or documents given by `url` or `file`. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Explicit breakpoints or automatic caching?**

| | Explicit breakpoints | Automatic caching |
|---|---|---|
| Maturity | Established | Emerging |
| Code | `cache_control` on chosen blocks | One top-level field |
| Control | You choose up to 4 positions | One breakpoint, placed for you on the last cacheable block |
| Works on Amazon Bedrock | Yes | No (400 error) |
| Good for | A fixed prefix you want to pin, or mixed TTLs | A growing conversation; the pricing page's "recommended starting point for most use cases" |

Sources: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing)

You can combine them, within the limit of 4 slots. If the last block carries an explicit breakpoint with a different TTL from the automatic one, the API returns a 400 error. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Alternatives for cutting cost**

Caching makes repeated tokens cheaper. It does not make the prompt smaller. The other levers are separate topics: sending less context (8.1), choosing a cheaper model for a step (11.2), and batch work (11.3). The Batch API discount stacks with caching. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**When not to use caching**

- **The prefix is sent only once.** You pay the 1.25x write and never get a read. A 5-minute cache needs one read to break even. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Calls are further apart than the TTL.** Every call becomes a write. With the 1-hour TTL you need two reads inside the hour to break even. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **The start of the prompt changes on every request.** Nothing can match. Reorder the prompt first. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **The prefix is below the model's minimum.** The marker is ignored without an error. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

---

## 8. Common mistakes

**1. Reading `input_tokens` as the total input**

- *How to spot it:* after you add caching, your reported input drops to a tiny number and your cost report looks too good.
- *How to fix it:* total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. Price each bucket separately. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**2. Caching a prefix that is too short**

- *How to spot it:* `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0 on every call, and there is no error.
- *How to fix it:* count the prefix with `count_tokens` and compare it with the minimum for your model (512 for Sonnet 5.5, up to 4,096 for some models). Lengthen the prefix or do not cache it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**3. Something in the prefix changes between calls**

- *How to spot it:* every call shows a cache write and none shows a read.
- *How to fix it:* compare the two requests up to the breakpoint. Look for a timestamp, a request ID, or a rebuilt value near the start. Move changing content after the breakpoint. A hit needs an exact match. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**4. Tool definitions that are not identical between turns**

- *How to spot it:* in the agent loop, `cache_read_input_tokens` stays at 0 even though the conversation is long. Team advice: a common cause is sorting the tools, or rebuilding their JSON with a different key order, on each turn.
- *How to fix it:* build the `tools` list once and pass the same object on every call. Changing tool definitions invalidates tools, system and messages. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**5. Changing `tool_choice` mid-run**

- *How to spot it:* a turn that changes `tool_choice` shows the conversation being written again, while the tools and system part is still read from the cache.
- *How to fix it:* keep `tool_choice` the same across the run. Changing it invalidates the messages level only. Tools and system still match. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**6. Waiting too long between calls**

- *How to spot it:* call 2 shows a write, not a read, and it was sent more than 5 minutes after call 1.
- *How to fix it:* send the calls within the TTL, or use `"ttl": "1h"` and accept the 2x write price. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**7. Judging caching from the first call**

- *How to spot it:* "caching made it more expensive", based on one call.
- *How to fix it:* the first call is a write at 1.25x. Measure the write and at least one read, then compare with the same number of uncached calls. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**8. Expecting `count_tokens` to show the effect of caching**

- *How to spot it:* you add `cache_control` to a count request and the number does not change.
- *How to fix it:* that is correct. Caching only occurs during actual message creation. Read cache results from `response.usage` on a real call. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**9. Reusing a token count or a price from another model**

- *How to spot it:* your estimate is about 30 percent off, or your cost is off by a fixed ratio.
- *How to fix it:* count against the model ID you send to. Look up the price row, the cache-read multiplier and the caching minimum for that exact model. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**10. Too many breakpoints, or automatic caching on Bedrock**

- *How to spot it:* a 400 error after you add `cache_control`.
- *How to fix it:* use at most 4 breakpoints, and remember automatic caching takes one of the 4. On Amazon Bedrock, remove the top-level field and use explicit breakpoints. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**11. Reporting a saving from one run**

- *How to spot it:* a before and after table with one row each.
- *How to fix it:* team advice, not from the docs: measure the same prompt on the same model over several runs, and report both the usage fields and the computed cost.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A response's `usage` shows `input_tokens` of 20, `cache_creation_input_tokens` of 0, `cache_read_input_tokens` of 5,000 and `output_tokens` of 200. What was the total input? What happened on this call, and what must have happened on an earlier call? Which of the four numbers is priced highest per token, and which lowest?
2. You add `cache_control` to a system block and run the request twice. Both cache fields are 0 both times, and there is no error. Give two different causes, and say how you would tell them apart using only tools from this lesson.
3. Why can the first cached call cost more than an uncached call? When does caching start to save money for a 5-minute cache and for a 1-hour cache? Then describe one situation where you would choose not to cache at all.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (the brief did not read the later sections of this page in full: concurrent requests, troubleshooting, FAQ)
- Token counting — https://platform.claude.com/docs/en/build-with-claude/token-counting
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- PyPI: anthropic — https://pypi.org/project/anthropic/ (install with `pip install anthropic`; the brief records version 2.14.0, Python 3.10 or later, read from a summary of the page)

**Not verified in the brief — check in the lab before relying on it**

- None of the code in this lesson has been run. The docs snippets it is based on do not show `import anthropic`; we added it.
- Whether the Python SDK accepts a top-level `cache_control` argument on `messages.create` without a type error was not checked beyond the docs sample. Part 4 depends on it.
- The cache fields are read as attributes of `response.usage` (for example `u.cache_read_input_tokens`). The brief confirms the field names, and the docs sample prints `response.usage.model_dump_json()`. Print that first if an attribute is missing.
- The token count of the generated `POLICY` text is unknown. Count it in Part 1 before assuming it is above the 512-token minimum.
- Whether a cache entry is available to a second request only after the first response has begun was not confirmed. If you send calls at the same time, they may not hit each other's cache. Send them one after another.
- The numbers in the pricing page's own worked example were not recorded in the brief. The test in Part 2 uses our own made-up numbers instead.
- Prices, multipliers and minimums were read on 2026-11-25 and change often.
- The brief contains no statement about caching and response speed, so this lesson makes no claim about latency.
