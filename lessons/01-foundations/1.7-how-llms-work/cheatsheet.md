# Cheat sheet 1.7 — How LLMs work: training, next-token prediction, sampling, false statements

**What it is:** a model is trained to continue text in a likely way, then it writes an answer one token at a time by predicting a probability distribution, picking a token and repeating. Nothing in that loop checks truth.

**Maturity:** core ideas **Established**. Provider settings **Experimental / fast-moving** (Claude API removed `temperature`, `top_p`, `top_k` in 2026).

## 1. Key terms

| Term | Meaning |
|---|---|
| LLM | AI language model with many parameters, trained on vast text. |
| Token | Smallest unit the model reads: a word, subword, character or byte. Not the same as a word. |
| Pretraining | First stage. Predict the next word on a large unlabeled corpus (no true/false labels). |
| Autoregressive | Produces text one piece after another, each depending on all before. |
| Fine-tuning | Further training on extra data so the model mimics its patterns. |
| RLHF | Humans rank outputs; model is encouraged to prefer the higher-ranked kind. |
| Context window | Working memory: text the model can look back on now. Separate from the training corpus. |
| Softmax | Exponentiate each score, divide by total, so outputs sum to 1. |
| Temperature | Constant in the softmax exponents. High flattens, low sharpens, 0 = greedy. |
| Greedy | Always pick the most likely token. |
| Sampling | Weighted random pick; every non-zero token has a chance. |
| Top-k | Keep the K most likely tokens, redistribute probability among them. |
| Top-p (nucleus) | Keep the smallest set whose cumulative probability exceeds p. Set size adapts per step. |
| Hallucination | Plausible but false statement (Anthropic: "factually incorrect or inconsistent with the given context"). |
| Knowledge cutoff | Date through which the model's knowledge is most extensive and reliable. |
| `stop_reason` | Why generation stopped on the Claude API. |
| Token ID / embedding | ID = integer index in the vocabulary. Embedding = vector (list of numbers) looked up for each ID. GPT-3: vocab 50,257, 12,288 numbers each. |
| BPE | Start from characters, merge the most frequent adjacent pair until the vocabulary hits a target size. GPT-2: 256 bytes + 50,000 merges + 1 end-of-text = 50,257. |
| Logits | Raw per-token values from the unembedding matrix; softmax turns them into probabilities. Temperature acts on them. |
| Attention | `softmax(QKᵀ / √d_k) V`. Query, key, value vectors; causal mask sets later tokens to -inf. |
| Feed-forward (MLP) | Up-project, ReLU, down-project, per vector. Each layer = attention then MLP. |
| Prefill / decode | Prefill: prompt processed together (matrix-matrix). Decode: one output token at a time (memory-bound). |
| KV cache | Stores keys and values so they are not recomputed; memory grows linearly with batch size and length. |
| TTFT | Time to first token, from prompt sent. |
| SFT / RLHF / RLAIF / DPO | Supervised demos / human rankings train reward / AI judges against written principles / preference data with a simple classification loss, no RL. |
| Reward hacking, sycophancy | Exploiting the proxy reward; favouring answers that match the user's views. |
| Effort | `output_config.effort`: `max`, `xhigh`, `high`, `medium`, `low`. Soft guidance. |
| In-context learning | Examples in the prompt steer the model with no weight updates. Why it works is not explained by our sources. |
| MoE | Router sends each token to some experts; few parameters active, all loaded in RAM. Not stated for Claude. |

## 2. How it works (every call)

```mermaid
flowchart TD
    P["Prompt"] --> T["Tokenizer"] --> M["Model"]
    M --> S["Score per vocabulary token"]
    S --> X["Softmax + temperature"]
    X --> F["Filters: top-k, top-p"]
    F --> C["Pick: greedy or sampling"]
    C --> A["Append token"]
    A --> Q{"Stop?"}
    Q -- no --> M
    Q -- "end_turn / max_tokens" --> O["Tokens to text"]
```

1. Prompt enters the context window and is encoded into tokens.
2. Model gives one raw score per token in the vocabulary.
3. Softmax turns scores into probabilities (temperature applied here).
4. Optional top-k / top-p cut the list; probability redistributed.
5. One token picked (greedy = fixed, sampling = random).
6. Token appended; longer text feeds the next prediction.
7. Repeat until `end_turn` or `max_tokens`.
8. No step checks a token against the truth (lesson's own reading).

Inside the model (lesson 3.13, 3.17): token IDs, embeddings, N x (attention, MLP), unembedding, logits, softmax, pick, append. Prefill handles the prompt in parallel; decode adds one token per step reusing the KV cache. The turn ends when the end token is emitted (our reading) or a limit is hit. Chat messages become one token sequence with control tokens; use `add_generation_prompt=True` on open models.

## 3. Syntax and commands

Toy sampler (learning prototype, from lesson section 5; not run by the content team):

```python
import math
import random
from collections import Counter

# Made-up probabilities for the token after "The pet sat on the". Not from a real model.
TABLE = {"cat": 0.5, "dog": 0.3, "car": 0.15, "moon": 0.05}

def softmax(scores, temperature):
    scaled = {tok: s / temperature for tok, s in scores.items()}
    total = sum(math.exp(s) for s in scaled.values())
    return {tok: math.exp(s) / total for tok, s in scaled.items()}

def keep_top_k(probs, k):
    ranked = sorted(probs.items(), key=lambda item: item[1], reverse=True)
    return dict(ranked[:k])

def keep_top_p(probs, p):
    ranked = sorted(probs.items(), key=lambda item: item[1], reverse=True)
    kept, running = {}, 0.0
    for tok, prob in ranked:
        kept[tok] = prob
        running += prob
        if running > p:
            break
    return kept

def sample(temperature=1.0, top_k=None, top_p=None):
    scores = {tok: math.log(p) for tok, p in TABLE.items()}
    if temperature == 0:
        return max(scores, key=scores.get)  # greedy: always the top token
    probs = softmax(scores, temperature)
    if top_k:
        probs = keep_top_k(probs, top_k)
    if top_p:
        probs = keep_top_p(probs, top_p)
    return random.choices(list(probs), weights=list(probs.values()))[0]

print(Counter(sample(temperature=1.0) for _ in range(1000)))
```

Claude call (no sampling params; not run by the content team):

```python
message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "..."}],
)
for block in message.content:
    if block.type == "text":
        print(block.text)
print(message.stop_reason)
print(message.usage.input_tokens, message.usage.output_tokens)
```

Setup and open-model settings:

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install anthropic
export ANTHROPIC_API_KEY="your-api-key-here"
```

```python
# Hugging Face: sampling on; greedy is default
model.generate(**inputs, max_new_tokens=50, do_sample=True, num_beams=1)
```

Ollama Modelfile `PARAMETER` options: `temperature`, `top_k`, `top_p`, `seed`, `num_predict`.

Effort on Claude (learning prototype; not run by the content team):

```python
message = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1024,
    output_config={"effort": "low"},
    messages=[{"role": "user", "content": "..."}],
)
print(message.usage.output_tokens, message.usage.output_tokens_details.thinking_tokens)
```

Greedy loop on an open model (HF docs): `logits = model(input_ids).logits`, `next_token_logits = logits[:, -1, :]`, `torch.argmax(..., dim=-1)`, `torch.cat` to append.

Other HF controls: `num_beams` (>1 = beam search), `min_p` (0.01 to 0.2 typical), `repetition_penalty` (1.0 = none), `no_repeat_ngram_size`, `use_cache=False`, `cache_implementation`. HF defaults if unset: `temperature` 1.0, `top_k` 50, `top_p` 1.0. OpenAI: `frequency_penalty`/`presence_penalty` -2.0 to 2.0, `seed` best effort only, change `temperature` or `top_p` not both.


## 4. Decision rules

- Use greedy when output is short and creativity is not a priority; not for long text (it repeats itself).
- Use sampling when you want diversity and less repetition; not if you need a fixed pick (poor tokens can still be chosen).
- Use top-p over top-k when you want the cut to adapt to how sure the model is; top-k keeps a fixed K regardless.
- Put facts in the context window when they are post-cutoff, private or rarely mentioned; do not rely on training.
- Check `stop_reason` on every Claude response; do not treat text as finished without `end_turn`.
- Judge a setting over many draws (e.g. 1,000); not from one run.
- Test model output on required properties over several runs; not against one exact string.
- Validate critical information for high-stakes use; the techniques reduce, not eliminate, hallucination.
- Lower `effort` before switching models; `max_tokens` is the hard cap (thinking plus text); if `stop_reason` is `max_tokens`, raise it or lower effort. Never assume a thinking block exists. Keep effort steady to protect the prompt cache.
- Long context: send less, send the relevant part (attention grows with context squared; context rot is gradual).
- Put the source in the context to raise the chance of a right answer; retrieval pairs a model with an external memory.
- Test properties over repeated runs: temperature 0 still varies (floating-point order plus server load, per one research post).
- Reduce hallucination with: allow "I don't know"; direct quotes (documents over 20k tokens); citations (retract if no quote); best-of-N; iterative refinement; restrict to provided documents.

## 5. Common mistakes

- Send `temperature`/`top_p`/`top_k` to Claude (400 error) → remove them; nothing replaces them.
- Expect identical output every time → check properties over several runs; even temperature 0 is not fully deterministic.
- Trust a fluent, confident answer → validate, allow "I don't know", ask for quotes, compare runs.
- Mix up training and context window → put post-cutoff or private info in the context.
- One token = one word → count tokens with the target model (topic 1.8).
- Judge a setting from one run → draw many times and count.
- Divide by temperature 0 in your own sampler (`ZeroDivisionError`) → handle 0 as greedy.
- Greedy on long open-model output (repeats) → `do_sample=True`, `num_beams=1`.
- Read a cut-off answer as finished → check `stop_reason`; raise `max_tokens` (HF: `max_new_tokens`).
- Read `content[0]` as text / expect a thinking block → loop over blocks, use `type == "text"`.
- Effort inside `thinking`, or a thinking budget → `output_config.effort`; no budget exists.
- Wrong chat format on an open model → use the tokenizer's chat template, `add_generation_prompt=True`.
- Change effort mid-conversation → cache can be invalidated (`cache_read_input_tokens=0`).
- Embeddings with Voyage without `input_type` → set `"document"` or `"query"`; Anthropic has no own embedding model.

## 6. Numbers and limits

Hand arithmetic on table cat 0.5, dog 0.3, car 0.15, moon 0.05 (lesson section 5, not program output):

| Setting | cat | dog | car | moon |
|---|---|---|---|---|
| temp 1.0 | 0.50 | 0.30 | 0.15 | 0.05 |
| temp 0.5 | ~0.685 | ~0.247 | ~0.062 | ~0.007 |
| temp 2.0 | ~0.38 | ~0.29 | ~0.21 | ~0.12 |
| top_k=2 | 0.625 | 0.375 | 0 | 0 |
| top_p=0.9 | ~0.53 | ~0.32 | ~0.16 | 0 |

- Temp 0.5 doubles each score, which squares each probability (lesson section 5).
- Earlier Claude models: token about 3.5 English characters. Claude 4.7+: about 30 percent more tokens for same text (glossary via resources.md).
- `claude-sonnet-5-5`: $2 / MTok input, $10 / MTok output; context 1M; max output 128K (models overview).
- Cutoff for current Claude models: Jun 2026 (models overview).
- API version `2026-10-21` removed `temperature`, `top_p`, `top_k` (versioning page).
- Ollama defaults: temperature 0.8, top_k 40, top_p 0.9, seed 0 (Ollama Modelfile docs).
- HF greedy generates at most 20 new tokens unless set (HF docs). HF blog examples: `temperature=0.6`, `top_k=50`, `top_p=0.92`.
- Price per MTok in / out: Haiku 5.5 $0.10 / $0.50 (up to 100k-token prompts; $0.50 / $2.50 above), Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20, Fable 5.2 $8 / $40. Output = 5x input. Cache read 0.05x (Sonnet 5.5, Opus 5.5), 0.025x (Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1), 0.1x (all other models). Thinking billed as output (pricing page). Why output costs more: no source says.
- 1M window at standard rate on Claude 4.6+ except Haiku 5.5 (pricing page). Long chats cost more because history is resent each turn.
- GPT-3: 175B parameters, just under 28,000 matrices, 12,288-dim embeddings, 96 heads, 2048 context, 50,257 vocab. Paper base model: 8 heads, 6 layers. Attention pattern size = context squared.
- Fast mode: up to 2.5x output tokens per second at premium price.
- Effort defaults: `high` on most models; `medium` on Opus 5.5 and Haiku 5.5.
- `stop_reason` values: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`.

## 7. Interview one-liners

- **Prompt to answer?** Tokenize, score every vocabulary token, softmax, pick (greedy or sampled), append, repeat until `end_turn` or `max_tokens`.
- **Why false statements?** Pretraining has no true/false labels, training and scoring reward guessing, and knowledge stops at a cutoff; the loop never checks truth.
- **Temperature, top-k, top-p?** All reshape the distribution before the pick: temperature sharpens/flattens, top-k keeps fixed K, top-p keeps an adaptive set. None is settable on Claude now (400 error).
- **Flaky test, same input?** Sampling varies output, and even temperature 0 is not fully deterministic; test required properties over repeated runs and read `stop_reason`.
- **Training vs context window?** Training is fixed before use and stops at a cutoff; the context window is per-request working memory, so private or recent facts must go there.

- **Why does output cost more / why is decode slow?** Decode makes one token per step and is memory-bound; prefill handles the prompt in parallel. The pricing page gives no reason, so the link to price is an inference.
- **How does a model become an assistant?** Pretraining, then supervised fine-tuning on demonstrations, then RLHF (or RLAIF, DPO). Proxy rewards can be hacked and can favour sycophancy.
- **What is a KV cache?** Stored keys and values of earlier tokens, so each decode step computes only the new token; it costs memory that grows with length and batch size.

## 8. Links

- Anthropic glossary (Essential): https://platform.claude.com/docs/en/about-claude/glossary
- Hugging Face, decoding methods (Essential): https://huggingface.co/blog/how-to-generate
- Anthropic, Reduce hallucinations (Essential): https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
- 3Blue1Brown, Visualizing attention (Essential): https://www.3blue1brown.com/lessons/attention
- NVIDIA, Inference optimization (Essential): https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
- Anthropic, Steering thinking (Essential): https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- Thinking Machines, Defeating nondeterminism (Essential): https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/
- Anthropic engineering, Effective context engineering (Essential): https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

## 9. Explain-it-back checklist

Lesson section 9 questions, in short form (answer in your own words, without the lesson):

1. Diagram prompt to answer, label every step; why is there a loop, and what two things end it?
2. For cat 0.5, dog 0.3, car 0.15, moon 0.05: what happens to the chance of "moon" at temperature 0.5, 2.0, 0, top-k 2, top-p 0.9, and why? Why can you not test this on a current Claude model, and where can you?
3. Why is "trained on huge text, so a confident fact is right" wrong (pretraining)? Name two things you would do in a real system to reduce the risk.
4. Walk one prediction: IDs, embeddings, attention, mask, MLP, logits, softmax. Why is the second token cheaper (prefill, decode, KV cache)?
5. Slow, costly Claude call at `high` effort: what first, which field shows thinking cost, what if `max_tokens` is small?
6. Pretraining to assistant (SFT, RLHF, RLAIF or DPO); how reward hacking and sycophancy cause false statements; what retrieval and quotes fix.
