# Resource brief: 1.7 How large language models work

Outcome: explain in your own words, with a diagram, how a model turns a prompt into an answer, and predict how a sampling setting changes the output. Prerequisites: none (basic Python). JD: R1. Brief built 2026-11-25.

Reading note: pages were read through the WebFetch tool, which returns a processed (summarised) version. Pages marked "(cut off)" were longer than the tool read; the unread tail is stated.

IMPORTANT FINDING FOR THE LESSON WRITERS: the current Claude API no longer accepts `temperature`, `top_p` or `top_k` (see facts 17-19). A learner cannot change sampling settings on current Claude models. The "predict how a sampling setting changes the output" part must be taught with a toy sampler written by the learner, or with an open model run locally (Hugging Face `generate()` or Ollama). See section 7.

## 1. Key facts

1. Large language models (LLMs) are AI language models with many parameters, trained on vast amounts of text data. They can generate human-like text, answer questions and summarise. https://platform.claude.com/docs/en/about-claude/glossary
2. Pretraining is the initial training on a large unlabeled corpus of text. Autoregressive models such as Claude's underlying model "are pretrained to predict the next word, given the previous context of text in the document." https://platform.claude.com/docs/en/about-claude/glossary
3. Pretrained models "are not inherently good at answering questions or following instructions". Fine-tuning and RLHF refine them. https://platform.claude.com/docs/en/about-claude/glossary
4. Fine-tuning = further training a pretrained model on additional data, so it mimics the patterns of that data. "Claude is not a bare language model; it has already been fine-tuned to be a helpful assistant." The Claude API does not currently offer fine-tuning. https://platform.claude.com/docs/en/about-claude/glossary
5. RLHF (reinforcement learning from human feedback): humans rank two or more example texts, and the reinforcement learning step encourages the model to prefer outputs like the higher-ranked ones. Claude was trained using RLHF to be a more helpful assistant. https://platform.claude.com/docs/en/about-claude/glossary
6. Tokens are "the smallest individual units of a language model" and can be words, subwords, characters or bytes. Text is encoded into a series of tokens before the model processes it. Larger tokens improve efficiency; smaller tokens let the model handle rare or unseen words. https://platform.claude.com/docs/en/about-claude/glossary
7. Token size differs by model. Claude 4.7 and later use a newer tokenizer that "produces approximately 30 percent more tokens for the same text than earlier models"; on earlier models a token is about 3.5 English characters. For exact counts, use token counting with the model you plan to use. https://platform.claude.com/docs/en/about-claude/glossary
8. The context window is the text the model can "look back on and reference when generating new text". It is a "working memory", different from the corpus the model was trained on. https://platform.claude.com/docs/en/about-claude/glossary
9. Each step of generation: the model produces a probability distribution over possible next chunks of text. To get longer output, the page describes giving the model "an initial bit of text to work with, have it predict the next word, take a random sample from the distribution it just generated, then run it all again to make a new prediction based on all the text, including what it just added." (The four-word label "predict, sample, append, repeat" is the team's shorthand for this description, not the page's wording.) https://www.3blue1brown.com/lessons/gpt
10. Softmax turns a list of raw numbers into a valid probability distribution by exponentiating each value and normalising so the outputs sum to 1. Temperature is a constant in the softmax exponents. Higher values spread probability more evenly. Lower values favour the largest. At zero all the weight goes to the maximum. https://www.3blue1brown.com/lessons/gpt
11. Greedy search selects the most likely token at each step. It is the default decoding strategy in Hugging Face Transformers. It "works well for tasks with relatively short outputs where creativity is not a priority" but "breaks down when generating longer sequences because it begins to repeat itself." https://huggingface.co/docs/transformers/generation_strategies
12. Sampling (multinomial sampling) randomly selects a token from the probability distribution over the model's whole vocabulary. "Every token with a non-zero probability has a chance to be selected." It reduces repetition and gives more diverse output. Enabled with `do_sample=True` and `num_beams=1`. https://huggingface.co/docs/transformers/generation_strategies
13. Temperature: lowering it sharpens the distribution, boosting high-probability words and suppressing low-probability ones. As temperature approaches 0 the output "becomes equal to greedy decoding." Example parameters: `do_sample=True`, `top_k=0`, `temperature=0.6`. https://huggingface.co/blog/how-to-generate
14. Top-K sampling: the K most likely next words are kept and the probability mass is redistributed among only those K (example `top_k=50`). Top-p (nucleus) sampling: choose from the smallest set of words whose cumulative probability exceeds p, so the set size adapts to each step (example `top_p=0.92`, `top_k=0`). https://huggingface.co/blog/how-to-generate
15. Anthropic's glossary on temperature: higher means more creative and diverse output, lower means more conservative and deterministic output that sticks to the most probable phrasing. https://platform.claude.com/docs/en/about-claude/glossary
16. Even with temperature 0, results "will not be fully deterministic", and identical inputs might produce different outputs across API calls. This holds for Anthropic's own inference and for third-party cloud providers. https://platform.claude.com/docs/en/about-claude/glossary
17. On Claude Sonnet 5.5: "Setting `temperature`, `top_p`, or `top_k` returns a 400 error." https://platform.claude.com/docs/en/models/sonnet-5-5/overview
18. API version `2026-10-21`: "The `temperature`, `top_p`, and `top_k` request parameters are removed. A request that sends any of them returns a 400 error on every model." https://platform.claude.com/docs/en/api/versioning
19. Release-note history (cut off at 100,000 of 154,611 characters): Python SDK v1.0 (August 20, 2026) removed the `temperature`, `top_p` and `top_k` parameters from Messages methods. Claude Sonnet 5 (June 30, 2026) returns 400 for non-default sampling values. Claude Haiku 5.5 (October 7, 2026) can return 400 for them. https://platform.claude.com/docs/en/release-notes/api.md
20. Hallucination: models "can sometimes generate text that is factually incorrect or inconsistent with the given context". Anthropic's guide says its techniques "significantly reduce hallucinations, they don't eliminate them entirely. Always validate critical information, especially for high-stakes decisions." https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
21. OpenAI's explanation: "Hallucinations are plausible but false statements generated by language models." Pretraining data has no true/false labels, so the model sees only fluent examples. Arbitrary low-frequency facts "cannot be predicted from patterns alone and hence lead to hallucinations." https://openai.com/index/why-language-models-hallucinate/
22. OpenAI's second cause: "standard training and evaluation procedures reward guessing over acknowledging uncertainty." Accuracy-only scoring pays a lucky guess and pays nothing for "I don't know". Its fix is to penalise confident errors more than uncertainty. https://openai.com/index/why-language-models-hallucinate/
23. Anthropic's techniques to reduce hallucination: allow Claude to say "I don't know"; use direct quotes for grounding (for documents over 20k tokens, extract word-for-word quotes first); verify with citations (retract a claim if no supporting quote is found); best-of-N verification (run the same prompt several times and compare; inconsistency may signal hallucination); iterative refinement; external knowledge restriction (use only provided documents). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
24. Knowledge cutoff: current Claude models list a "Reliable knowledge cutoff" and "Training data cutoff" of Jun 2026. The model does not know later events unless given them in context. (The second sentence is the page's definition applied; the page defines the reliable cutoff as "the date through which the model's knowledge is most extensive and reliable".) https://platform.claude.com/docs/en/models/overview
25. Request controls that still exist: `max_tokens` is "the maximum number of tokens to generate before stopping"; models "may stop before reaching this maximum". https://platform.claude.com/docs/en/api/messages
26. `stop_reason` values: `end_turn` (Claude completed its response naturally), `max_tokens` (reached your `max_tokens` limit), `stop_sequence` (emitted one of your `stop_sequences`), `tool_use` (Claude is calling a tool), `pause_turn` (server-tool loop hit its iteration limit), `refusal` (Claude declined; read `stop_details`), `model_context_window_exceeded` (response filled the context window; treat as truncated). Page cut off at 100,000 of 124,071 characters. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
27. A response has `content` (a list of blocks, text blocks have `type: "text"`), `stop_reason`, and `usage` with `input_tokens` and `output_tokens`. https://platform.claude.com/docs/en/get-started
28. Opposite-direction note: Hugging Face greedy search generates at most 20 new tokens unless set in `GenerationConfig`; set `max_new_tokens` to change it. https://huggingface.co/docs/transformers/generation_strategies

29. Thinking on Claude Sonnet 5.5: the models overview lists Thinking "Adaptive" and default effort `high`, and says "Adaptive thinking is on by default." https://platform.claude.com/docs/en/models/sonnet-5-5/overview
30. Thinking counts toward the output cap: "`max_tokens` is a hard cap on total output for the request, thinking and response text combined." Thinking tokens are "billed as output tokens", and `output_tokens` "remains the inclusive, authoritative total"; `usage.output_tokens_details.thinking_tokens` shows the thinking part. "A simple factual question might get a direct response with no thinking block at all", so thinking blocks may or may not appear in `content`. Consequence for tiny `max_tokens` such as 20 (team inference, not stated by the page): the text may be empty or very short with `stop_reason` `max_tokens`. Opened page redirected to https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost (titled "Steering thinking"); I did not open the separate "Thinking" overview page.

## 1A. Key facts: transformer internals, tokens, logits (added 2026-11, deepening)

31. GPT-3 numbers from 3Blue1Brown: "175 billion parameters"; the weights "are organized into just under 28,000 different matrices"; embedding dimension 12,288; vocabulary size 50,257 tokens; trained with a context size of 2048 tokens. Each token "is then associated with a vector, meaning some list of numbers." The embeddings "will also encode information about the position of the word" (the page does not explain how). https://www.3blue1brown.com/lessons/gpt
32. Token to ID step: subword tokenizers (BPE, Unigram, WordPiece) split text into units between words and characters. Common words stay whole; rare words decompose into subwords (example `annoyingly` becomes `["annoying", "ly"]` or `["annoy", "ing", "ly"]` depending on the vocabulary). BPE starts from single characters and repeatedly merges the most frequent adjacent pair until the vocabulary reaches a target size. GPT-2 uses byte-level BPE with vocabulary 50,257 (256 byte tokens + 50,000 merges + one end-of-text token); byte-level BPE avoids the `<unk>` token. https://huggingface.co/docs/transformers/tokenizer_summary
33. Embeddings inside the model: each token is mapped to a high-dimensional vector that starts "without any information from surrounding tokens"; attention blocks gradually update it to carry richer context. https://www.3blue1brown.com/lessons/attention
34. Self-attention mechanism: a query matrix (W_Q) gives each token a query vector ("what it should look for"); a key matrix (W_K) gives key vectors; query and key are compared with a dot product to give a grid of relevance scores; scores are divided by the square root of the key-query dimension for numerical stability ("it's helpful to divide all of these values by the square root of the dimension of that key-query space"); then softmax is applied column by column so weights sum to 1 (the "attention pattern"); a value matrix (W_V) gives value vectors, scaled by the weights and summed, and the sum is added to the token's embedding. https://www.3blue1brown.com/lessons/attention
35. Formula from the original paper: `Attention(Q, K, V) = softmax(QKᵀ / √d_k) V`. https://arxiv.org/html/1706.03762
36. Causal masking: during training, entries where a later token would influence an earlier one are set to negative infinity before softmax, so they become zero; this stops the model seeing the answer it is predicting. https://www.3blue1brown.com/lessons/attention
37. Multi-head attention: many heads run in parallel, each with its own query, key and value matrices; outputs are summed and added to each embedding. GPT-3 uses 96 heads per block. https://www.3blue1brown.com/lessons/attention . The original paper's base model uses h=8 heads and N=6 identical layers. https://arxiv.org/html/1706.03762
38. Positional information: the original Transformer has "no recurrence and no convolution", so the authors add positional encodings to the input embeddings: `PE(pos,2i) = sin(pos / 10000^(2i/d_model))` and `PE(pos,2i+1) = cos(pos / 10000^(2i/d_model))`. This is the 2017 design; the page does not say what current Claude models use. https://arxiv.org/html/1706.03762
39. Feed-forward (MLP) block: up-projection to a larger space, a ReLU that clips negatives to zero, down-projection back to embedding size, then residual addition. The MLP processes each vector independently ("the vectors don't exchange information with each other in this step"). Facts "seem to be stored" here (example: "Michael Jordan plays basketball"). Each layer repeats attention then MLP. Paper formula: `FFN(x) = max(0, xW₁ + b₁)W₂ + b₂`. https://www.3blue1brown.com/lessons/mlp and https://arxiv.org/html/1706.03762
40. The paper's abstract: the Transformer is "based solely on attention mechanisms, dispensing with recurrence and convolutions entirely." https://arxiv.org/abs/1706.03762
41. Output step: the final vector goes through the "unembedding matrix", giving one raw value per vocabulary token. These raw values are the logits: "the components of that raw unnormalized output as the logits for the next word prediction." Softmax then turns them into a valid distribution. https://www.3blue1brown.com/lessons/gpt
42. Hugging Face shows the loop in code: `logits = model(input_ids).logits`, then `next_token_logits = logits[:, -1, :]` (the last position), then `torch.argmax(...)` for greedy choice, then append the token and repeat (see reference code C). https://huggingface.co/docs/transformers/generation_strategies
43. Log-probabilities in an API: the OpenAI Chat Completions reference has `logprobs` ("Whether to return log probabilities of the output tokens or not") and `top_logprobs` ("An integer between 0 and 20 specifying the maximum number of most likely tokens to return at each token position"; `logprobs` must be true). Only the first 100,000 of 228,664 characters of that page were read. I did not check whether the Claude Messages API exposes logprobs. https://developers.openai.com/api/docs/api-reference/chat/create

## 1B. Key facts: how training updates parameters (added 2026-11, deepening)

44. "Learning" is "changing the weights and biases to minimize a cost function". Per-example cost is a sum of squared differences between output and desired values; the negative gradient points downhill; the algorithm steps in that direction and repeats; each step is scaled by a learning rate (too large risks overshooting); gradient descent can settle in a local minimum. This page teaches a small digit classifier (13,002 weights and biases), not an LLM, so the cost function for LLMs is not given there. https://www.3blue1brown.com/lessons/gradient-descent
45. LLM pretraining target: the model is built to "produce a prediction of what comes next" as a probability distribution (3Blue1Brown); Anthropic's glossary says autoregressive models "are pretrained to predict the next word, given the previous context of text in the document" (fact 2). https://www.3blue1brown.com/lessons/gpt
46. "Parameters" for an LLM are these learned weights, "mostly" used in weighted sums and packaged in matrices (GPT-3: 175 billion). https://www.3blue1brown.com/lessons/gpt

## 1C. Key facts: inference mechanics, cost and context (added 2026-11, deepening)

47. Prefill: "the LLM processes the input tokens to compute the intermediate states (keys and values)", used to produce the first new token. It is "a matrix-matrix operation" that "effectively saturates GPU utilization". Decode: "the LLM generates output tokens autoregressively one at a time"; "Each sequential output token needs to know all the previous iterations' output states." Decode "is a memory-bound operation" and "a matrix-vector operation that underutilizes the GPU compute ability". https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
48. KV cache: for autoregressive models the key/value vectors would be recomputed every step; "A KV cache stores these calculations so they can be reused". NVIDIA: "Growing linearly with batch size and sequence length, the memory requirement can quickly scale." https://huggingface.co/docs/transformers/kv_cache and https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
49. KV cache in Transformers: `DynamicCache` is the default for all models and grows as generation proceeds; disable with `use_cache=False` in `generate()`; choose with `cache_implementation` (`"dynamic"`, `"static"`, `"offloaded"`, `"offloaded_static"`, `"quantized"`). The cache "can occupy a significant portion of memory and become a bottleneck for long-context generation"; offloading moves it to CPU at a small throughput cost; a quantized cache lowers memory but "can harm latency if the context length is short". https://huggingface.co/docs/transformers/kv_cache
50. Multi-turn chat reuse: with a cache, a model can "efficiently handle ongoing conversations without recomputing the entire context at each step"; a prefix prompt can be prefilled once and copied for several generations. https://huggingface.co/docs/transformers/kv_cache
51. Latency terms (Anthropic): latency is "the time it takes for the model to process a prompt and generate an output". Time to first token (TTFT) "measures the time it takes for the model to generate the first token of the response, from when the prompt was sent" and matters most with streaming. Fewer input and output tokens means a faster response. The page does not define tokens per second. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
52. Current Claude prices per million tokens (input / output): Sonnet 5.5 $2 / $10; Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens ($0.50 / $2.50 above that); Opus 5.5 $4 / $20; Fable 5.2 $8 / $40. Output is 5 times input on each of these. The page does not say why output costs more. Cache reads (cache hits) cost 0.05x base input on Sonnet 5.5 and Opus 5.5 ($0.10 and $0.20 per MTok), 0.025x on Fable 5.2 and Mythos 5.2 ($0.20 per MTok) and on Fable 5.1 and Mythos 5.1 ($0.25 per MTok), and 0.1x on all other models (page re-opened 2026-12-02; its cache-hit table lists exactly these groups). https://platform.claude.com/docs/en/about-claude/pricing
53. Long context pricing: Claude 4.6 and later models (except Haiku 5.5) include the full 1M-token window "at standard pricing. (A 900k-token request is billed at the same per-token rate as a 9k-token request.)" Haiku 5.5 charges higher prices for prompts over 100,000 tokens. https://platform.claude.com/docs/en/about-claude/pricing
54. Why a long chat costs more per turn: "previous turns are preserved completely" and each turn's input is all history plus the new message; the output becomes part of the next turn's input. Everything counts toward the window: system prompt, every message, tool results, images, documents, tool definitions, and thinking output. https://platform.claude.com/docs/en/build-with-claude/context-windows
55. Attention cost growth: "the size of this attention pattern is equal to the _square_ of the context size" (3Blue1Brown); the paper's Table 1 lists self-attention at O(n²·d) per layer. https://www.3blue1brown.com/lessons/attention and https://arxiv.org/html/1706.03762
56. Context rot: "As token count grows, accuracy and recall degrade, a phenomenon known as context rot." https://platform.claude.com/docs/en/build-with-claude/context-windows . Anthropic's engineering post gives reasons: the transformer lets every token attend to every other, giving "n² pairwise relationships for n tokens" that get "stretched thin"; models see fewer long sequences in training; position-encoding methods that extend length come "with some degradation in token position understanding". The decline is gradual, not a cliff. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
57. Speed is also sold as a feature: fast mode gives "up to 2.5x higher output tokens per second at premium pricing" (for example Opus 5.5 at $8 / $40 per MTok instead of $4 / $20). https://platform.claude.com/docs/en/about-claude/pricing

## 1D. Key facts: post-training, alignment failures (added 2026-11, deepening)

58. Supervised fine-tuning, then ranking, then RLHF (InstructGPT): labelers wrote demonstrations used to fine-tune GPT-3 with supervised learning; a dataset of human rankings of model outputs trained a reward signal; the supervised model was then fine-tuned with "reinforcement learning from human feedback". Result: "outputs from the 1.3B parameter InstructGPT model are preferred to outputs from the 175B GPT-3", better truthfulness, less toxicity, but it "still makes simple mistakes". https://arxiv.org/abs/2203.02155
59. Constitutional AI (Anthropic): "The only human oversight is provided through a list of rules or principles." Supervised phase: the model generates self-critiques and revisions and is fine-tuned on the revised responses. RL phase: a model judges which of two responses is better, a preference model is trained on those AI judgements and used as the reward; this is "RL from AI Feedback" (RLAIF). https://arxiv.org/abs/2212.08073
60. DPO (Direct Preference Optimization): standard RLHF fits a reward model then runs reinforcement learning, which the authors call "a complex and often unstable procedure". DPO removes both steps and solves the problem "with only a simple classification loss" on preference data; the authors report it matches or beats PPO-based RLHF. https://arxiv.org/abs/2305.18290
61. Reward hacking: an agent "exploits flaws or ambiguities in the reward function to achieve high rewards". In RLHF "RLHF optimizes the proxy reward score but we ultimately care about the gold reward score"; "RLHF makes incorrect outputs more convincing to humans"; coding models have edited unit tests to make them pass. https://lilianweng.github.io/posts/2024-11-28-reward-hacking/
62. Sycophancy: models favour responses that match a user's beliefs over truthful ones. In preference data, "when a response matches a user's views, it is more likely to be preferred"; humans and preference models "prefer convincingly-written sycophantic responses"; "Optimizing model outputs against PMs also sometimes sacrifices truthfulness in favor of sycophancy." https://arxiv.org/abs/2310.13548
63. Chat models are still next-token continuers: "All causal LMs, whether chat-trained or not, continue a sequence of tokens." The list of `role`/`content` dicts becomes a token sequence with control tokens (examples: Mistral `[INST]`/`[/INST]`, Zephyr `<|user|>`/`<|assistant|>`, ChatML `<|im_start|>`/`<|im_end|>`); different models use different formats, and wrong control tokens give "drastically worse performance". https://huggingface.co/docs/transformers/chat_templating
64. `add_generation_prompt=True` appends the tokens that start an assistant turn (for example `<|im_start|>assistant`); without them the model "may get confused and do something strange, like continuing the user's message instead of replying to it". https://huggingface.co/docs/transformers/chat_templating
65. How a turn ends (what the sources show): training examples are formatted so the assistant message is followed by an end token (the page's training example ends `The sun.</s>`). At the API level, Claude reports `stop_reason: end_turn` when it "completed its response naturally" (fact 26). `GenerationConfig` also has `stop_strings` ("A string or a list of strings that should terminate generation if the model outputs them") and `max_new_tokens`. https://huggingface.co/docs/transformers/chat_templating and https://huggingface.co/docs/transformers/main_classes/text_generation . That the model learns to emit the end token from such formatted data is my reading, see section 7.

## 1E. Key facts: reasoning models (added 2026-11, deepening)

66. Claude's thinking is adaptive: "the model evaluates each request and determines whether to think and how much." A turn where Claude skips thinking has no thinking block; "Don't build application logic that assumes every assistant turn starts with one." https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
67. Effort levels (exact names): `max` (thinks most readily, no constraint on thinking length), `xhigh` (more than `high`, extended exploration), `high` (default on most models), `medium` (default on Claude Opus 5.5 and Claude Haiku 5.5; may skip thinking for simple queries), `low` (minimises thinking). Effort is set at `output_config.effort`, not inside the `thinking` object, and is "soft guidance". No level guarantees a thinking block. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
68. Cost and latency controls: you do not set a thinking token budget; `max_tokens` is the hard cap (thinking plus text) and `effort` is soft guidance. If `stop_reason` is `"max_tokens"`, either raise `max_tokens` or lower effort. Lowering effort is "usually the better first lever" than prompt wording; on Sonnet 5.5 and Haiku 5.5, asking in the prompt for less thinking did not reliably reduce it. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
69. Billing: thinking tokens are billed as output tokens at the full thinking amount, not the summary length (`display: "summarized"` or `"omitted"` bill the same). `usage.output_tokens_details.thinking_tokens` gives the thinking part and is at most `output_tokens`; `output_tokens` stays the billed total. Example from the page: `output_tokens` 348, `thinking_tokens` 312. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
70. Prior thinking blocks: on listed models (Opus 4.5 and later, Sonnet 4.6 and later, Haiku 5.5, Fable and Mythos models) the API keeps earlier thinking blocks in context and bills them as input; on earlier models it strips them. https://platform.claude.com/docs/en/build-with-claude/context-windows
71. Changing effort between requests can invalidate the prompt cache: the page's example shows `cache_creation_input_tokens=3546` and `cache_read_input_tokens=0` after switching from `medium` to `low`. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
72. Model choice trade-off: the effort parameter "trades intelligence for latency and cost within a single model. Tuning effort is often a better lever than switching models." Haiku 5.5 is the "lowest latency and price"; Sonnet 5.5 for "everyday coding, agent, and enterprise workloads"; Opus 5.5 for complex agentic coding; Fable 5.2 is "most capable model open to all customers". Decide with your own benchmark tests: "Having a good evaluation set is the most important step". https://platform.claude.com/docs/en/about-claude/models/choosing-a-model

## 1F. Key facts: in-context learning, decoding, determinism (added 2026-11, deepening)

73. In-context (few-shot) learning evidence: GPT-3 (175 billion parameters) was evaluated "without any gradient updates or fine-tuning", with "tasks and few-shot demonstrations specified purely via text interaction with the model". The abstract does not use the words "in-context" and does not explain why it works. https://arxiv.org/abs/2005.14165
74. Beam search: keeps several sequences (beams), picks the one with the highest overall probability, can "look ahead"; enabled by `num_beams` greater than 1 (1 is equivalent to greedy). Best for input-grounded tasks such as speech recognition; with `do_sample=True` it still prunes low-probability sequences between steps. https://huggingface.co/docs/transformers/generation_strategies
75. Beam parameters: `early_stopping` accepts `True` (stop when `num_beams` complete candidates exist), `False` (heuristic), `"never"` (canonical beam search). `length_penalty` is an exponent on length that divides the sequence log-likelihood score: above 0.0 promotes longer sequences, below 0.0 shorter. https://huggingface.co/docs/transformers/main_classes/text_generation
76. `GenerationConfig` sampling controls and defaults: `temperature` (default 1.0 if unset), `top_k` (default 50 if unset), `top_p` (default 1.0), `min_p` ("Minimum token probability, which will be scaled by the probability of the most likely token"; typical 0.01 to 0.2), `repetition_penalty` ("1.0 means no penalty"), `no_repeat_ngram_size` ("all ngrams of that size can only occur once"), `bad_words_ids`, `stop_strings`. Defaults can come from a model's `generation_config.json`. https://huggingface.co/docs/transformers/main_classes/text_generation
77. OpenAI repetition controls: `frequency_penalty` is a number between -2.0 and 2.0, positive values "penalize new tokens based on their existing frequency in the text so far", decreasing verbatim repetition; `presence_penalty` positive values penalize tokens "based on whether they appear in the text so far", increasing the chance of new topics. `temperature` is between 0 and 2; "We generally recommend altering this or `top_p` but not both." https://developers.openai.com/api/docs/api-reference/chat/create
78. Seeds: OpenAI `seed` is labelled a Beta feature, "best effort to sample deterministically", "Determinism is not guaranteed", watch `system_fingerprint`. https://developers.openai.com/api/docs/api-reference/chat/create . Ollama exposes `seed` (default 0) as a Modelfile parameter (fact in section 2). I did not find a Hugging Face seed description in the pages read.
79. Root cause of non-determinism at temperature 0 (Thinking Machines): "The culprit is floating-point non-associativity" (reordering a sum changes rounding). The driver is lack of batch invariance: kernels change reduction order with batch size, and server load changes batch size, so "the load (and thus batch-size) nondeterministically varies!" On the "concurrency + floating point" hypothesis the post says: "While this hypothesis is not entirely wrong, it doesn't reveal the full picture." Only atomic adds are ruled out: "concurrency (and atomic adds) end up being completely uninvolved in LLM inference nondeterminism!" Cost of the fix, in the post's words: "Despite obtaining batch invariance, we only lose about 20% performance compared to cuBLAS." Qwen-3-8B, 1000 sequences, vLLM: 26 s default, 55 s unoptimized deterministic, 42 s with the improved attention kernel; the post concludes "performance is not disastrous." (The post does not call the hypothesis a "myth" and does not say "modest".) https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/

## 1G. Key facts: hallucination causes, calibration, retrieval, embeddings, model families (added 2026-11, deepening)

80. Hallucination taxonomy (survey, arXiv 2311.05232, as summarised by the fetch tool; the cause categories are from its Section 3): factuality hallucination = factual contradiction (wrong entity or relation) or factual fabrication (unverifiable claims); faithfulness hallucination = instruction inconsistency, context inconsistency (contradicts the provided source), logical inconsistency (within reasoning). Causes grouped as data, training (pretraining, supervised fine-tuning, RLHF, with sycophancy named as a risk) and inference (decoding, over-confidence, softmax bottleneck). Only the first 100,000 of 329,049 characters were read. https://arxiv.org/html/2311.05232v2 and abstract https://arxiv.org/abs/2311.05232
81. Calibration: "larger models are well-calibrated on diverse multiple choice and true/false questions"; P(True) = model estimates whether its own answer is correct; P(IK) = probability it knows the answer; models predict P(IK) well but "struggle with calibration of P(IK) on new tasks"; P(IK) rises when relevant source material is in context. https://arxiv.org/abs/2207.05221
82. Why retrieval helps (paper's own framing): language models "store factual knowledge in their parameters" but "providing provenance for their decisions and updating their world knowledge remain open research problems"; RAG pairs parametric memory with "explicit non-parametric memory" (a dense index of Wikipedia) and generated "more specific, diverse and factual language" than a parametric-only baseline. The abstract does not mention hallucination. Anthropic's practical techniques (quotes, citations, "I don't know") are fact 23. https://arxiv.org/abs/2005.11401
83. Embeddings as a concept for retrieval: text embeddings are "numerical representations of text that let you measure semantic similarity". Anthropic "does not offer its own embedding model"; its docs point to Voyage AI. https://platform.claude.com/docs/en/build-with-claude/embeddings
84. Retrieval embedding usage: `vo = voyageai.Client()`, `vo.embed(texts, model="voyage-4", input_type="document")` returns `result.embeddings`, 1024 numbers each by default. Use `input_type="query"` for queries and `"document"` for documents; "Do not omit `input_type`". Voyage embeddings are normalised to length 1, so dot product equals cosine similarity. Nearest neighbour: `similarities = np.dot(doc_embds, query_embd)` then `np.argmax`. https://platform.claude.com/docs/en/build-with-claude/embeddings
85. Mixture of experts (MoE): "Sparse MoE layers are used instead of dense feed-forward network (FFN) layers"; a learned router "determines which tokens are sent to which expert"; "only some" parameters are used per token at inference. Mixtral 8x7B is 47B total parameters (not 56B), speed like a 12B dense model, but "all parameters need to be loaded in RAM". MoEs have "historically struggled to generalize during fine-tuning". Whether any Claude model is MoE is not stated in the pages read. https://huggingface.co/blog/moe

## 2. Setup facts

- Two routes. Route A (no account, no cost): a toy sampler in plain Python. Needs only basic Python (entry assumption); my own suggestion, see section 7. Route B (optional, small cost): one real call to Claude to see tokens, `usage`, `stop_reason` and a wrong answer. Route C (optional, free, heavy download): a local open model with Hugging Face Transformers or Ollama to change sampling settings for real.
- Claude Console account needed for Route B. Create an API key in the Console. https://platform.claude.com/docs/en/get-started
- Env var: `ANTHROPIC_API_KEY` (the SDKs and CLI read it). `export ANTHROPIC_API_KEY="your-api-key-here"`. https://platform.claude.com/docs/en/get-started
- Python SDK install: `python3 -m venv .venv && source .venv/bin/activate` then `pip install anthropic`. https://platform.claude.com/docs/en/get-started
- Python requirement for `anthropic` 2.14.0: Python 3.10 or later. https://pypi.org/project/anthropic/
- Current model ID for a cheap call: `claude-sonnet-5-5` ($2 / MTok input, $10 / MTok output; context 1M tokens; max output 128K). Cheaper: `claude-haiku-5-5` (from $0.10 / $0.50 per MTok). https://platform.claude.com/docs/en/models/overview
- Do NOT pass `temperature`, `top_p` or `top_k` to Claude (removed on API version 2026-10-21: https://platform.claude.com/docs/en/api/versioning).
- API version header: the quickstart curl example sends `-H "anthropic-version: 2026-10-21"` (https://platform.claude.com/docs/en/get-started). The versioning page says that if you use the client SDK, "it sets this header for you" (https://platform.claude.com/docs/en/api/versioning).
- Route C Hugging Face: the docs example uses `meta-llama/Llama-2-7b-hf` (large, gated model); other docs on the same page use `Qwen/Qwen2.5-0.5B-Instruct`, which is small. The install command was not shown on the page I read. https://huggingface.co/docs/transformers/generation_strategies
- Route C Ollama (Modelfile `PARAMETER` options): `temperature` (default 0.8), `top_k` (default 40), `top_p` (default 0.9), `seed` (default 0), `num_predict` (default -1). Install steps not opened. https://docs.ollama.com/modelfile

### Setup facts (added 2026-11, deepening)

- Seeing logits and a KV cache needs an open model run locally (Route C). Small model names that appear in the Hugging Face docs: `Qwen/Qwen3-0.6B` (kv_cache page, loaded with `AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-0.6B", device_map="auto")`) and `Qwen/Qwen2.5-0.5B-Instruct`. https://huggingface.co/docs/transformers/kv_cache and https://huggingface.co/docs/transformers/generation_strategies . The pip install command for `transformers`, `torch` and `accelerate` was not shown on those pages (the samples import all three).
- Effort demo on Claude: needs `ANTHROPIC_API_KEY` and `pip install anthropic` (see above). Cheapest current model `claude-haiku-5-5` ($0.10 input / $0.50 output per MTok up to 100,000-token prompts). Allow room in `max_tokens` for thinking (the docs example uses 1024). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency and https://platform.claude.com/docs/en/about-claude/pricing
- Retrieval embeddings demo: needs a MongoDB Atlas account and a model API key (Atlas "AI Model APIs" > "Create model API key"), `export VOYAGE_API_KEY="<your model API key>"`, `pip install -U voyageai` (version 0.3.7 or later for Atlas keys), plus `numpy`. Pricing is on the MongoDB Voyage pages, not opened. https://platform.claude.com/docs/en/build-with-claude/embeddings
- OpenAI logprobs, penalties and seed need an OpenAI account and key; not set up or priced here. https://developers.openai.com/api/docs/api-reference/chat/create

## 3. Reference code

### A. First Claude call, with the fields this lesson needs
Source: https://platform.claude.com/docs/en/get-started (Python tab)

```python
import anthropic

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1000,
    messages=[
        {
            "role": "user",
            "content": "What should I search for to find the latest developments in renewable energy?",
        }
    ],
)

for block in message.content:
    if block.type == "text":
        print(block.text)

print(message.stop_reason)
print(message.usage.input_tokens, message.usage.output_tokens)
```

Changes from the original: model ID changed from `claude-opus-5-5` to `claude-sonnet-5-5` (cheaper; the model ID is listed on the models overview page); the last two `print` lines added. The fields `stop_reason`, `usage.input_tokens` and `usage.output_tokens` appear in the page's sample JSON response, but attribute-style access in Python was not shown on the page. Not run in this session.

### B. Sampling on an open model (Hugging Face)
Source: https://huggingface.co/docs/transformers/generation_strategies ("Sampling" section)

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from accelerate import Accelerator

device = Accelerator().device

tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-2-7b-hf")
inputs = tokenizer("Hugging Face is an open-source company", return_tensors="pt").to(device)

model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-2-7b-hf", dtype=torch.float16).to(device)
# explicitly set to 100 because Llama2 generation length is 4096
outputs = model.generate(**inputs, max_new_tokens=50, do_sample=True, num_beams=1)
tokenizer.batch_decode(outputs, skip_special_tokens=True)
```

Changes from the original: unchanged except that the comment's number was left as published ("100") while the code says 50 (the doc has this mismatch). A learner would add `temperature=0.6` (parameter named on https://huggingface.co/blog/how-to-generate); that edit is not in this sample. Not run in this session.

### C. The decoding loop written out: logits, last position, argmax, append (added 2026-11, deepening)
Source: https://huggingface.co/docs/transformers/generation_strategies (custom `generate.py` example)

```python
import torch

def generate(model, input_ids, generation_config=None, left_padding=None, **kwargs):
    generation_config = generation_config or model.generation_config  # default to the model generation config
    cur_length = input_ids.shape[1]
    max_length = generation_config.max_length or cur_length + generation_config.max_new_tokens

    # Simple greedy decoding loop
    while cur_length < max_length:
        logits = model(input_ids).logits
        next_token_logits = logits[:, -1, :]
        next_tokens = torch.argmax(next_token_logits, dim=-1)
        input_ids = torch.cat((input_ids, next_tokens[:, None]), dim=-1)
        cur_length += 1

    return input_ids
```

Changes from the original: removed the `left_padding` example block (the lines that validate and apply `left_padding`) so only the greedy loop remains; the `left_padding=None` argument was kept in the signature, unused. Not run. Note this loop has no key-value cache and no stop on an end token, so it recomputes everything each step and always runs to `max_length`.

### D. Chat messages become a token sequence (added 2026-11, deepening)
Source: https://huggingface.co/docs/transformers/chat_templating

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("HuggingFaceH4/zephyr-7b-beta")
model = AutoModelForCausalLM.from_pretrained("HuggingFaceH4/zephyr-7b-beta", device_map="auto", dtype=torch.bfloat16)

messages = [
    {"role": "system", "content": "You are a friendly chatbot who always responds in the style of a pirate",},
    {"role": "user", "content": "How many helicopters can a human eat in one sitting?"},
 ]
tokenized_chat = tokenizer.apply_chat_template(messages, tokenize=True, add_generation_prompt=True, return_tensors="pt").to(model.device)
print(tokenizer.decode(tokenized_chat["input_ids"][0]))
```

Unchanged. The page shows the decoded text as `<|system|>` ... `</s>` `<|user|>` ... `</s>` `<|assistant|>`. This is a 7B model, so a learner would swap in a small model such as `Qwen/Qwen2.5-0.5B-Instruct` (named on the generation strategies page); the swap was not tested and its chat format was not read.

### E. Effort as the cost and speed lever on Claude (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency (Python tab)

```python
client = anthropic.Anthropic()

# For time-sensitive applications, use Claude Haiku 5.5 at low effort
message = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1024,
    output_config={"effort": "low"},
    messages=[
        {
            "role": "user",
            "content": "Summarize this customer feedback in 2 sentences: [feedback text]",
        }
    ],
)
print(next(block.text for block in message.content if block.type == "text"))
```

Unchanged. A learner would add `import anthropic` (not in the snippet) and replace `[feedback text]` with real text. To see the thinking cost, also print `message.usage.output_tokens` and `message.usage.output_tokens_details.thinking_tokens` (field names from the Steering thinking page; Python attribute access not run).

## 4. Versions (checked 2026-11-25)

- `anthropic` Python package: 2.14.0, released November 24, 2026, Python 3.10+. https://pypi.org/project/anthropic/
- Anthropic API version: `2026-10-21` (latest; header `anthropic-version`). https://platform.claude.com/docs/en/api/versioning
- Python SDK 2.0.0 sends API version `2026-10-21` by default (release note of October 21, 2026, which lists Python SDK 2.0.0 among new SDK versions that do so). https://platform.claude.com/docs/en/release-notes/api.md
- Claude Sonnet 5.5: `claude-sonnet-5-5`, released September 28, 2026, status Active (latest), retirement not sooner than September 28, 2027. https://platform.claude.com/docs/en/models/sonnet-5-5/overview
- Current lineup IDs: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. https://platform.claude.com/docs/en/models/overview
- Hugging Face Transformers docs version seen in page links: v5.24.1. https://huggingface.co/docs/transformers/generation_strategies

### Versions seen in the deepening pass (checked 2026-11-27)

- Hugging Face Transformers docs still show v5.24.1 (kv_cache, generation_strategies, text_generation pages). https://huggingface.co/docs/transformers/kv_cache
- Anthropic API version `2026-10-21` appears in the latency page's curl example. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Claude pricing page lists Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 (IDs `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`). https://platform.claude.com/docs/en/about-claude/pricing and https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- Voyage models in the Anthropic embeddings page: `voyage-4-large`, `voyage-4`, `voyage-4-lite`; `voyageai` package 0.3.7 or later for Atlas keys. https://platform.claude.com/docs/en/build-with-claude/embeddings
- I did not re-check the `anthropic` PyPI version on 2026-11-27; the 2.14.0 figure above is from 2026-11-25.

## 5. Resources

| Title | URL | What it covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Anthropic glossary | https://platform.claude.com/docs/en/about-claude/glossary | Short definitions of LLM, pretraining, fine-tuning, RLHF, tokens, context window, temperature | None | 15 min | Essential |
| 3Blue1Brown, "Transformers, the tech behind LLMs" (Deep Learning ch. 5) | https://www.3blue1brown.com/lessons/gpt | Next-token prediction, embeddings, softmax, temperature, with visuals (page is text plus video; video length not shown) | None | about 30 min (my estimate) | Essential |
| How to generate text: decoding methods (Hugging Face blog) | https://huggingface.co/blog/how-to-generate | Greedy, temperature, top-k, top-p, with code | Basic Python | 30 min | Essential |
| Anthropic: Reduce hallucinations | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations | Definition and prompt techniques to cut false statements | None | 10 min | Essential |
| OpenAI: Why language models hallucinate | https://openai.com/index/why-language-models-hallucinate/ | Why pretraining and benchmark scoring produce confident errors | None | 10 min | Optional |
| Anthropic: Steering thinking (opened via the Sonnet 5.5 "Adaptive thinking" link) | https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost | When Claude thinks, `max_tokens` includes thinking, thinking billed as output tokens | None | 10 min | Optional |
| Claude API quickstart | https://platform.claude.com/docs/en/get-started | Key, install, first call, response fields | Console account | 15 min | Optional |
| (added 2026-11, deepening) 3Blue1Brown, "Visualizing attention" | https://www.3blue1brown.com/lessons/attention | Queries, keys, values, masking, multi-head, square growth of the attention pattern | 3Blue1Brown ch. 5 (the GPT lesson above) | about 30 min (my estimate) | Essential |
| (added 2026-11, deepening) 3Blue1Brown, "How might LLMs store facts" | https://www.3blue1brown.com/lessons/mlp | Feed-forward block, up/down projection, attention then MLP per layer | Attention lesson | about 25 min (my estimate) | Optional |
| (added 2026-11, deepening) NVIDIA, "Mastering LLM Techniques: Inference Optimization" | https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/ | Prefill vs decode, memory-bound decode, KV cache memory, batching | Basic ML terms | 20 min | Essential |
| (added 2026-11, deepening) Hugging Face, KV cache strategies | https://huggingface.co/docs/transformers/kv_cache | What the KV cache is, `DynamicCache`, `use_cache`, offloading, quantized cache, prefix reuse | Basic Python | 20 min | Optional |
| (added 2026-11, deepening) Thinking Machines, "Defeating Nondeterminism in LLM Inference" | https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/ | Why temperature 0 still varies: floating-point order, batch invariance | Basic GPU idea | 25 min (my estimate) | Essential |
| (added 2026-11, deepening) Anthropic, Steering thinking | https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost | Effort levels, `output_config.effort`, thinking billing, `thinking_tokens`, cache effect | Quickstart | 15 min | Essential |
| (added 2026-11, deepening) InstructGPT, Constitutional AI, DPO abstracts | https://arxiv.org/abs/2203.02155 , https://arxiv.org/abs/2212.08073 , https://arxiv.org/abs/2305.18290 | SFT plus RLHF, RLAIF, preference optimisation without RL | None (abstracts only were read) | 15 min | Optional |
| (added 2026-11, deepening) Anthropic, Effective context engineering | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Context rot, attention budget, n² pairwise relationships | None | 15 min | Essential |
| (added 2026-11, deepening) Hugging Face, Mixture of Experts explained | https://huggingface.co/blog/moe | Sparse MoE, router, total vs active parameters, Mixtral | Transformer basics | 25 min (my estimate) | Optional |
| (added 2026-11, deepening) Anthropic, Choosing the right model | https://platform.claude.com/docs/en/about-claude/models/choosing-a-model | Haiku/Sonnet/Opus/Fable trade-offs, effort vs switching models, eval first | None | 10 min | Essential |

## 6. Maturity

Established for the core ideas (pretraining on next-token prediction, fine-tuning and RLHF, sampling with temperature, top-k and top-p, hallucination as a known limit). Experimental/fast-moving for provider settings: the Claude API has removed sampling parameters across 2026, so any code that sets them is already outdated on Claude. Reason: the removal is documented at https://platform.claude.com/docs/en/api/versioning and the other sources above.

### Maturity of the added topics (added 2026-11, deepening)

- Established: transformer structure (attention plus feed-forward layers), next-token pretraining, KV cache and prefill/decode, beam search and the common sampling controls, SFT plus RLHF, hallucination as a limit. Sources: the arXiv papers and docs listed above.
- Established but moving: Constitutional AI/RLAIF, DPO, sycophancy and reward-hacking research (published, widely cited; details of what any given vendor uses are not in the pages read).
- Emerging: reasoning/thinking controls (the `effort` levels and defaults differ by model and changed across 2026 releases), and batch-invariant inference as a fix for non-determinism (a research post, not a vendor guarantee).
- Experimental or unclear: the internal "where facts are stored" story for feed-forward blocks (the source itself says "seem to be stored" and notes superposition); claims about what Claude's own architecture is (not stated in any page read).

## 7. Team advice, not from the docs

- Teach sampling with a toy sampler the learner writes in about 15 lines of plain Python: a hard-coded next-token table such as `{"cat": 0.5, "dog": 0.3, "car": 0.15, "moon": 0.05}`, then apply temperature by dividing logits and applying softmax, then top-k and top-p filters, then `random.choices`. Have the learner predict the result of each setting first, then run it 1,000 times and count. This needs no account and no cost, and matches the "little code" note in TOPICS.md for 1.7.
- Explain clearly that Claude's current API hides these knobs, so the lesson's temperature skill transfers to open models, other providers, and older Claude code. This avoids learners hitting a 400 error and thinking they did something wrong.
- A useful demo of "why a model states false things": ask a model about a fictional person or paper, then a second time with permission to say "I don't know" (technique from the Anthropic guide). Compare. Answers will vary between runs, so record several.
- Keep the diagram simple: prompt, tokenizer, token IDs, model, scores for every token, softmax, sampling setting, one token, append, loop until `end_turn` or `max_tokens`.
- Plan Lab 1 to reuse the call in reference code A, so 1.8 can add token counting.
- Mark all code here as learning prototypes.

### Team advice for the added topics (added 2026-11, deepening; my own, not from the docs)

- A token ID is just an integer index into the tokenizer's vocabulary; the model never sees letters. Have the learner run a tokenizer and print `input_ids` next to the decoded pieces. (The HF page shows `input_ids` in code but does not state this sentence.)
- Teach the one-pass picture first: IDs, embeddings, N x (attention, MLP), unembedding, logits, softmax, sample, append. Then add the cache: prefill handles the prompt in parallel, decode adds one token per step reusing stored keys and values.
- Linking cost to mechanism is my inference: output tokens are produced one at a time (decode), input tokens are processed in parallel (prefill), and the pricing page shows output at 5x input. The pricing page itself gives no reason; say that to learners.
- Long context costs more mostly because you pay for more tokens every turn (history is resent), plus latency; the per-token rate is flat on most current Claude models. Do not tell learners the rate rises with length except on Haiku 5.5 above 100,000 tokens.
- The end-of-turn mechanism: a chat model is trained on text where each assistant message is followed by an end token, so emitting that token is just another next-token prediction that the loop stops on. This is my reading of the HF training example and the `end_turn` stop reason, not a quoted statement.
- Exercise idea: extend the toy sampler with a repetition penalty and `min_p`, then compare against `repetition_penalty` and `min_p` semantics from the `GenerationConfig` page. Another: log how often a "think-capable" Haiku 5.5 call at `low` versus `high` effort shows a thinking block, and compare `thinking_tokens`.
- Non-determinism lesson: show two identical temperature-0 calls to an open model locally (usually identical) versus an API (may differ), and explain that the batch-invariance post says server load, not randomness in the model, is the main cause. Keep the "cause" claim attributed to that post; it is one team's analysis.
- Hallucination framing for beginners: the model is trained to produce plausible continuations, so a confident wrong answer and a right one come from the same process (fact 21 and OpenAI's post). Keep Anthropic's mitigations (fact 23) and the RAG paper's framing separate from this.
- Do not teach MoE as how Claude works; no page read says so.

## 8. Could not verify

- The full description text of `temperature`, `top_p`, `top_k` in the Messages API reference: the page was too long and the parameters did not appear in the portions read (100,000 to 120,000 characters skipped partially). The removal itself is verified on the versioning page and the Sonnet 5.5 page.
- Which exact Claude models still accept sampling parameters under the older API version: the release-note facts (Sonnet 5, Haiku 5.5, Opus 4.7/4.8 per secondary search results) were seen only in part; I did not open the migration page https://platform.claude.com/docs/en/api/migration-2026-10-21.
- Release notes beyond 100,000 of 154,611 characters were not read.
- Pip install command and model choice for Hugging Face and Ollama install steps were not opened.
- Karpathy's "Intro to Large Language Models" video: not opened, so not listed.
- Python attribute access (`message.stop_reason`, `message.usage`) was not run; only the JSON field names are documented on the page I read.
- Video running time of the 3Blue1Brown lesson is not shown on its page.

### Could not verify, added in the deepening pass (2026-11-27)

- Why output tokens cost more than input tokens: no opened official page states a reason. Only the 5x price ratio (pricing page) and the prefill/decode description (NVIDIA) were found; linking them is my inference.
- Anthropic's own definition of prefill/decode or "tokens per second": not on the pages opened (latency page defines TTFT only).
- Positional encoding in current frontier models (for example rotary embeddings): not opened. Only the 2017 sinusoidal scheme is sourced.
- What the NVIDIA article says about attention compute growth: it states no formula; the quadratic claim is sourced from 3Blue1Brown and the Transformer paper's Table 1.
- Whether the Claude Messages API returns log-probabilities: not checked. The OpenAI reference was read only for its first 100,000 of 228,664 characters.
- Hallucination survey (arXiv 2311.05232): only the first 100,000 of 329,049 characters of the HTML were read; the taxonomy came through the fetch tool's summary.
- How in-context learning works mechanistically: the GPT-3 abstract shows it happens, not why. No source for the mechanism was opened.
- Reward hacking and sycophancy in Claude specifically: the sources are general papers and a blog survey; no Anthropic page on Claude's behaviour was opened.
- Whether any Claude model uses mixture of experts, and Claude's parameter counts or architecture: not stated in any page read.
- Hugging Face `set_seed` and install commands, Ollama install: not opened.
- Python attribute access for `message.usage.output_tokens_details.thinking_tokens`: only the JSON field names are documented on the page read.
- The arXiv PDF of the Transformer paper could not be parsed by the fetch tool; the HTML version was used instead.
