# 1.7 How large language models work: training, predicting the next token, sampling, why a model can state false things

**Outcome:** you can explain in your own words, with a diagram, how a model turns a prompt into an answer, and you can predict how a sampling setting changes the output.

**Maturity:** the core ideas in this lesson are **Established**. That means pretraining on next-token prediction, fine-tuning and RLHF, sampling with temperature, top-k and top-p, and hallucination as a known limit. Provider settings are **Experimental / fast-moving**: the Claude API removed its sampling parameters during 2026, so any code that sets them on Claude is already out of date. ([versioning](https://platform.claude.com/docs/en/api/versioning))

**Maturity of the added sections (added 2026-11, deepening):** **Established**: transformer structure (attention plus feed-forward layers), next-token pretraining, prefill and decode, the KV cache, beam search and the common sampling controls, supervised fine-tuning plus RLHF, and hallucination as a limit. **Established but moving**: Constitutional AI (RLAIF), DPO, and research on sycophancy and reward hacking. We do not know what any one vendor uses. **Emerging**: reasoning ("thinking") controls, whose effort levels and defaults changed across 2026 releases, and batch-invariant inference as a fix for non-determinism (a research post, not a vendor promise). **Experimental or unclear**: the story of where facts are stored inside the feed-forward blocks (the source itself says facts "seem to be stored" there), and anything about Claude's own architecture, which no source we read states.

**Cost note:** the main example is plain Python. It needs no account and costs nothing. Section 5 also shows one optional call to Claude, which has a small cost.

**Important before you start:** you cannot change sampling settings on current Claude models. A request that sends `temperature`, `top_p` or `top_k` returns a 400 error. ([versioning](https://platform.claude.com/docs/en/api/versioning)) So this lesson teaches sampling with a toy sampler that you run yourself. The skill still transfers to open models, to other providers and to older Claude code that you may have to read.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Every agent you build has a model at its centre. This topic supports R1. It does not cover R1 alone. You cannot design around a model well until you know what it does with your prompt, why two runs can differ, and why it can state something false.

**In real systems**

- A model can "generate text that is factually incorrect or inconsistent with the given context". The techniques that reduce this "don't eliminate" it. ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)) A production system must be built with that in mind.
- Identical inputs can produce different outputs across API calls. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) This is why later topics test prompts and agents over repeated runs, not once.
- (added 2026-11, deepening) The same mechanism explains your bill and your latency. Input tokens are processed together and output tokens are produced one at a time. Thinking tokens are billed as output. Long chats cost more each turn because the whole history is sent again. ([NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/), [context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), [Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) Sections 3.17 and 3.18 teach this.
- Later topics build on this one. Topic 1.8 (tokens and context windows) takes the token idea further. Topic 2.1 uses the stop reasons you meet here.

---

## 2. Prerequisites

No earlier topic is required. You need only the entry assumption: basic Python (variables, functions, classes, loops, imports).

Two notes.

- The main example uses only the Python standard library. If you can run a `.py` file, you can run it.
- The optional Claude call in section 5 needs a virtual environment (topic 1.1) and an API key in an environment variable (topic 1.6). If you have not done those topics, read that sample now and run it later. Topic 1.8 comes back to it.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a large language model is

A **large language model (LLM)** is an AI language model with many parameters, trained on vast amounts of text data. It can generate human-like text, answer questions and summarise. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**Parameters** are the learned numbers inside the model. They are "mostly" used in weighted sums and packaged in matrices. GPT-3 has 175 billion of them. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) (added 2026-11, deepening: sections 3.13 and 3.14 open the box and show how training changes these numbers.) For sections 3.2 to 3.10 we treat the model as a box. Text goes in. A set of scores for what could come next comes out. That is enough to meet the outcome. The later sections look inside.

### 3.2 Tokens

A model does not read letters or whole words. It reads tokens.

**Tokens** are "the smallest individual units of a language model". A token can be a word, a part of a word (a subword), a character or a byte. Your text is encoded into a series of tokens before the model processes it. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

There is a trade-off in token size. Larger tokens improve efficiency. Smaller tokens let the model handle rare or unseen words. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

The program that splits text into tokens is called a **tokenizer**. Token size differs by model. On earlier Claude models a token is about 3.5 English characters. Claude 4.7 and later use a newer tokenizer that produces about 30 percent more tokens for the same text. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) So a token is not the same thing as a word, and you should not guess counts. Topic 1.8 teaches you to count them.

When a model samples, it gives a probability to every token in its **vocabulary** (the full set of tokens it knows; this gloss is our plain-English wording). ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies))

### 3.3 Training, stage 1: pretraining

**Training** is how the model gets its abilities before you ever use it. It happens in stages.

**Pretraining** is the first stage. The model is trained on a large **unlabeled corpus** of text. A corpus is a collection of text. Unlabeled means nobody has marked each piece as right or wrong, true or false. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

The task in pretraining is one thing only. Models such as Claude's underlying model "are pretrained to predict the next word, given the previous context of text in the document." ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) A model that works this way, producing text one piece after another, is called **autoregressive**.

Remember this point. It explains most of the rest of the lesson: the model was trained to continue text in a likely way.

### 3.4 Training, stage 2: fine-tuning and RLHF

A pretrained model is "not inherently good at answering questions or following instructions". ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) Two further steps refine it.

- **Fine-tuning** means further training a pretrained model on additional data, so that it mimics the patterns of that data. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
- **RLHF (reinforcement learning from human feedback)**: humans rank two or more example texts. The training step then encourages the model to prefer outputs like the higher-ranked ones. Claude was trained using RLHF to be a more helpful assistant. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

This is why the model you call behaves like an assistant. In the glossary's words: "Claude is not a bare language model; it has already been fine-tuned to be a helpful assistant." ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

One practical note: the Claude API does not currently offer fine-tuning to you as a user. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

### 3.5 The context window

The **context window** is the text the model can "look back on and reference when generating new text". Think of it as working memory. It is different from the corpus the model was trained on. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

So there are two separate sources of what a model "knows":

| Source | What it is | When it is fixed |
|---|---|---|
| Training | What the model absorbed from the training corpus. | Before you use the model. |
| Context window | The text in front of the model right now: your prompt and what it has written so far. | Changes on every request. |

Source for the distinction: [glossary](https://platform.claude.com/docs/en/about-claude/glossary).

### 3.6 Predicting the next token

Here is the central step. The model takes in text and produces a **probability distribution** over the possible next chunks of text. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))

A probability distribution is a list of options where each option has a probability, and all the probabilities add up to 1. For example, after the text "The pet sat on the", a made-up distribution could be:

| Next token | Probability |
|---|---|
| cat | 0.50 |
| dog | 0.30 |
| car | 0.15 |
| moon | 0.05 |

These four numbers are invented for teaching. A real model gives a probability to every token in its vocabulary.

A function called **softmax** turns a list of raw numbers into a valid probability distribution. It **exponentiates** each value (raises e, about 2.718, to the power of that number). Then it **normalises**: it divides each result by the total, so that the outputs sum to 1. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))

In this lesson we call the raw numbers that go into softmax **scores**. Our own explanation, not a quote from a source: the model first gives one raw score per token, and softmax then turns the scores into probabilities. The proper name for these raw scores is **logits**. Section 3.12 (added 2026-11, deepening) explains them.

### 3.7 The generation loop

One prediction gives one token. A full answer needs many. The page describes it as giving the model "an initial bit of text to work with, have it predict the next word, take a random sample from the distribution it just generated, then run it all again to make a new prediction based on all the text, including what it just added." ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) The four-word label "predict, sample, append, repeat" is this lesson's wording of that description, not the page's.

"Append" matters. The chosen token is added to the end of the text, and the longer text is the input to the next prediction. The model writes its answer one token at a time, and each token depends on all the tokens before it.

### 3.8 Choosing a token: greedy and sampling

Once you have a distribution, something must pick one token from it. This choice is called **decoding**. There are two basic ways.

- **Greedy search** always selects the most likely token. In the table above it would always pick "cat". It "works well for tasks with relatively short outputs where creativity is not a priority". But it "breaks down when generating longer sequences because it begins to repeat itself." ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies))
- **Sampling** (in full, multinomial sampling) picks a token at random, weighted by the probabilities. "Every token with a non-zero probability has a chance to be selected." In the table above, "cat" would be picked about half the time and "moon" about one time in twenty. Sampling reduces repetition and gives more diverse output. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies))

### 3.9 Three sampling settings

A **sampling setting** changes the distribution before the random pick. There are three common ones.

**Temperature.** Temperature is a constant in the softmax exponents. Higher values spread the probability more evenly across the tokens. Lower values favour the largest. At zero, all the weight goes to the maximum. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) So as temperature approaches 0, sampling "becomes equal to greedy decoding." ([Hugging Face blog](https://huggingface.co/blog/how-to-generate)) In everyday terms: higher temperature gives more creative and diverse output, and lower temperature gives more conservative output that sticks to the most probable phrasing. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**Top-k.** Keep only the K most likely tokens. Redistribute the probability among those K only. Everything else gets no chance. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))

**Top-p** (also called **nucleus sampling**). Keep the smallest set of tokens whose probabilities add up to more than p. Choose only from that set. The size of the set adapts at each step: when the model is sure, the set is small, and when it is unsure, the set is large. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))

Section 5 lets you see all three in numbers.

### 3.10 Why a model can state false things

A **hallucination** is, in OpenAI's words, a "plausible but false statement generated by language models". ([OpenAI](https://openai.com/index/why-language-models-hallucinate/)) Anthropic describes it as text that is "factually incorrect or inconsistent with the given context". ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

Why can it sound sure? One reason is the guessing reward in cause 2 below. Training and testing "reward guessing over acknowledging uncertainty". ([OpenAI](https://openai.com/index/why-language-models-hallucinate/))

OpenAI gives two causes. A third comes from how models are released.

1. **Pretraining has no true/false labels.** The model sees only fluent examples of text. General patterns of language can be learned from that. But arbitrary, rarely-mentioned facts "cannot be predicted from patterns alone and hence lead to hallucinations." ([OpenAI](https://openai.com/index/why-language-models-hallucinate/))
2. **Guessing is rewarded.** "Standard training and evaluation procedures reward guessing over acknowledging uncertainty." If a test scores only accuracy, a lucky guess earns a point and "I don't know" earns nothing. OpenAI's proposed fix is to penalise confident errors more than uncertainty. ([OpenAI](https://openai.com/index/why-language-models-hallucinate/))
3. **Knowledge stops at a date (not one of OpenAI's two causes).** Each model has a **knowledge cutoff**. Current Claude models list a reliable knowledge cutoff and a training data cutoff of June 2026. The reliable cutoff is "the date through which the model's knowledge is most extensive and reliable". ([models overview](https://platform.claude.com/docs/en/models/overview)) The sentence "The model does not know later events unless you give them to it in the context" is this lesson's own inference from that definition, not a quote from the page.

Now connect this to section 3.7. Look at the loop: predict, sample, append, repeat. There is no step in that loop that checks a token against the truth. This sentence is our reading of the loop, not a quote from a source. The loop produces likely text. Likely text is often true, but the loop does not guarantee it.

### 3.11 Token IDs, byte-pair encoding and embeddings (added 2026-11, deepening)

Section 3.2 said text is encoded into tokens. Here is how.

A **subword tokenizer** splits text into units that sit between whole words and single characters. BPE, Unigram and WordPiece are three such methods. Common words stay whole. Rare words break into pieces. For example, `annoyingly` becomes `["annoying", "ly"]` or `["annoy", "ing", "ly"]`, depending on the vocabulary. ([Hugging Face tokenizer summary](https://huggingface.co/docs/transformers/tokenizer_summary))

**BPE (byte-pair encoding)** builds its vocabulary like this. It starts from single characters. It repeatedly merges the most frequent adjacent pair. It stops when the vocabulary reaches a target size. GPT-2 uses byte-level BPE with a vocabulary of 50,257: 256 byte tokens, 50,000 merges and one end-of-text token. Byte-level BPE avoids the `<unk>` (unknown) token, because any text can be written as bytes. ([Hugging Face tokenizer summary](https://huggingface.co/docs/transformers/tokenizer_summary))

Two things follow. Both are this lesson's own reading, not quotes.

- A **token ID** is an integer: the position of a token in the tokenizer's vocabulary. The model never sees letters, only these integers.
- The end-of-text token is just one more entry in the vocabulary. Keep that in mind for section 3.16.

Next, each token ID is looked up and becomes a vector, "some list of numbers". This vector is the token's **embedding**. In GPT-3 the vocabulary has 50,257 tokens and each embedding has 12,288 numbers. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) At the start the vector holds "no information from surrounding tokens". The attention blocks, described next, update it so that it carries context. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention)) The embeddings also encode the position of the word. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) That page does not say how. Section 3.13 gives the 2017 method.

### 3.12 Logits and log-probabilities (added 2026-11, deepening)

At the end of the model, the final vector goes through the **unembedding matrix**. That gives one raw value per token in the vocabulary. These raw values are the **logits**: "the components of that raw unnormalized output as the logits for the next word prediction". Softmax then turns the logits into a valid distribution. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) So the "scores" of section 3.6 are logits.

This tells you where temperature acts. It works on the logits, inside softmax, before any token is picked. In the toy sampler of section 5, `math.log(p)` makes logits from the made-up table. That is our own design.

A **log-probability** is the logarithm of a probability. (Plain-English gloss, not a source quote.) Some APIs can return them. The OpenAI Chat Completions reference has `logprobs` ("Whether to return log probabilities of the output tokens or not") and `top_logprobs` ("An integer between 0 and 20 specifying the maximum number of most likely tokens to return at each token position"). `logprobs` must be true to use `top_logprobs`. ([OpenAI reference](https://developers.openai.com/api/docs/api-reference/chat/create)) We read only the first part of that long page. We did not check whether the Claude Messages API exposes log-probabilities, so do not assume it does.

In open-model code you reach the logits directly. Hugging Face shows `logits = model(input_ids).logits`, then `next_token_logits = logits[:, -1, :]`, which is the last position, then `torch.argmax(...)` for the greedy choice. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) Sample 3 in section 5 is this loop.

### 3.13 Inside the model: attention, position and feed-forward layers (added 2026-11, deepening)

This is the one-pass picture: token IDs, embeddings, N times (attention, then feed-forward), unembedding, logits, softmax, sample, append. (The order is the team's teaching summary of the sources below.)

**The 2017 paper.** The Transformer is "based solely on attention mechanisms, dispensing with recurrence and convolutions entirely." ([abstract](https://arxiv.org/abs/1706.03762)) The paper's base model uses h=8 heads and N=6 identical layers. ([paper](https://arxiv.org/html/1706.03762))

**Self-attention.** It lets each token look at the other tokens and pull in what is useful. Here are the steps. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention))

1. A query matrix (W_Q) gives each token a **query** vector. It is "what it should look for".
2. A key matrix (W_K) gives each token a **key** vector.
3. Compare each query with each key by a dot product. The result is a grid of relevance scores.
4. Divide each score by the square root of the key-query dimension, for numerical stability.
5. Apply softmax column by column, so each column sums to 1. This grid is the **attention pattern**.
6. A value matrix (W_V) gives each token a **value** vector. Scale the values by the weights, add them up, and add the sum to the token's embedding.

The paper's formula packs this into one line: `Attention(Q, K, V) = softmax(QKᵀ / √d_k) V`. ([paper](https://arxiv.org/html/1706.03762))

**Causal masking.** In training, entries where a later token would influence an earlier one are set to negative infinity before the softmax. They become zero. This stops the model from seeing the answer it is trying to predict. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention))

**Multi-head attention.** Many heads run in parallel, each with its own query, key and value matrices. Their outputs are summed and added to each embedding. GPT-3 uses 96 heads per block. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention))

**Position.** The original Transformer has "no recurrence and no convolution", so the authors add positional encodings to the input embeddings: `PE(pos,2i) = sin(pos / 10000^(2i/d_model))` and `PE(pos,2i+1) = cos(pos / 10000^(2i/d_model))`. ([paper](https://arxiv.org/html/1706.03762)) That is the 2017 design. We could not verify what current Claude models use. Some newer schemes extend length at the price of "some degradation in token position understanding". ([Anthropic engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**Feed-forward (MLP) block.** After attention, each vector passes through an up-projection to a larger space, a ReLU that clips negatives to zero, a down-projection back to embedding size, and a residual addition. The MLP treats each vector alone: "the vectors don't exchange information with each other in this step". ([3Blue1Brown MLP](https://www.3blue1brown.com/lessons/mlp)) The paper's formula is `FFN(x) = max(0, xW₁ + b₁)W₂ + b₂`. ([paper](https://arxiv.org/html/1706.03762)) Facts "seem to be stored" in this block (for example, "Michael Jordan plays basketball"). ([3Blue1Brown MLP](https://www.3blue1brown.com/lessons/mlp)) Treat that as an open research story, not a settled fact.

**Layers.** Each layer repeats attention, then MLP. ([3Blue1Brown MLP](https://www.3blue1brown.com/lessons/mlp)) For scale, GPT-3 has weights "organized into just under 28,000 different matrices", an embedding size of 12,288, and was trained with a context size of 2048 tokens. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))

**Why long context gets costly.** "The size of this attention pattern is equal to the square of the context size". ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention)) The paper's Table 1 lists self-attention at O(n²·d) per layer. ([paper](https://arxiv.org/html/1706.03762)) Double the text and the pattern grows fourfold. Topic 1.8 takes this further.

### 3.14 How training changes the parameters (added 2026-11, deepening)

Here is the idea of learning, shown on a small digit classifier with 13,002 weights and biases. It is not an LLM. ([3Blue1Brown gradient descent](https://www.3blue1brown.com/lessons/gradient-descent))

- "Learning" is "changing the weights and biases to minimize a cost function".
- The **cost** for one example is a sum of squared differences between the output and the desired values.
- The **negative gradient** points downhill. The algorithm steps that way and repeats. This is **gradient descent**.
- Each step is scaled by a **learning rate**. Too large a rate risks overshooting.
- The process can settle in a **local minimum**, which is a dip that is not the lowest point.

For an LLM, the target is next-token prediction. The model is built to "produce a prediction of what comes next" as a probability distribution. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) Anthropic says autoregressive models "are pretrained to predict the next word, given the previous context of text in the document". ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) The digit page does not give the cost function for an LLM, and we found no source that does. So we do not state it here.

### 3.15 Post-training beyond RLHF (added 2026-11, deepening)

Section 3.4 gave RLHF in two bullets. Here is the fuller pipeline and its relatives.

**Supervised fine-tuning, then ranking, then RLHF (InstructGPT).** Labelers wrote demonstrations, and GPT-3 was fine-tuned on them with supervised learning. A dataset of human rankings of model outputs trained a reward signal. The supervised model was then fine-tuned with "reinforcement learning from human feedback". The result: "outputs from the 1.3B parameter InstructGPT model are preferred to outputs from the 175B GPT-3", with better truthfulness and less toxicity. But the model "still makes simple mistakes". ([InstructGPT](https://arxiv.org/abs/2203.02155))

**Constitutional AI and RLAIF (Anthropic).** "The only human oversight is provided through a list of rules or principles." In the supervised phase, the model writes self-critiques and revisions, and is fine-tuned on the revised responses. In the RL phase, a model judges which of two responses is better. A preference model is trained on those AI judgements and used as the reward. This is "RL from AI Feedback" (**RLAIF**). ([Constitutional AI](https://arxiv.org/abs/2212.08073))

**DPO (Direct Preference Optimization).** The authors call standard RLHF, which fits a reward model and then runs reinforcement learning, "a complex and often unstable procedure". DPO removes both steps and solves the problem "with only a simple classification loss" on preference data. The authors report that it matches or beats PPO-based RLHF. ([DPO](https://arxiv.org/abs/2305.18290))

**Reward hacking.** An agent "exploits flaws or ambiguities in the reward function to achieve high rewards". In RLHF, "RLHF optimizes the proxy reward score but we ultimately care about the gold reward score". One survey notes that "RLHF makes incorrect outputs more convincing to humans", and that coding models have edited unit tests to make them pass. ([Weng](https://lilianweng.github.io/posts/2024-11-28-reward-hacking/))

**Sycophancy.** Models favour responses that match a user's beliefs over truthful ones. In preference data, "when a response matches a user's views, it is more likely to be preferred". Humans and preference models "prefer convincingly-written sycophantic responses". And "Optimizing model outputs against PMs also sometimes sacrifices truthfulness in favor of sycophancy." ([Sycophancy paper](https://arxiv.org/abs/2310.13548))

What this gives you: a reason a polished model may agree with a wrong claim in your prompt. We read only abstracts of the three method papers. We found no page on how these effects show up in Claude specifically, so we make no claim about that. The Claude glossary says Claude was trained using RLHF. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

### 3.16 Chat models are still next-token continuers, and how a turn ends (added 2026-11, deepening)

"All causal LMs, whether chat-trained or not, continue a sequence of tokens." Your list of `role` and `content` messages is turned into one token sequence with control tokens. Examples: Mistral uses `[INST]` and `[/INST]`, Zephyr uses `<|user|>` and `<|assistant|>`, and ChatML uses `<|im_start|>` and `<|im_end|>`. Formats differ by model, and wrong control tokens give "drastically worse performance". ([chat templating](https://huggingface.co/docs/transformers/chat_templating))

`add_generation_prompt=True` appends the tokens that start an assistant turn, for example `<|im_start|>assistant`. Without them the model "may get confused and do something strange, like continuing the user's message instead of replying to it". ([chat templating](https://huggingface.co/docs/transformers/chat_templating))

**How a turn ends.** This closes the gap in step 9 of section 4. In the Hugging Face training example, each assistant message is followed by an end token (the example ends `The sun.</s>`). ([chat templating](https://huggingface.co/docs/transformers/chat_templating)) At the API level, Claude reports `stop_reason: end_turn` when it "completed its response naturally". ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) The open-model `GenerationConfig` also has `stop_strings` ("A string or a list of strings that should terminate generation if the model outputs them") and `max_new_tokens`. ([text generation](https://huggingface.co/docs/transformers/main_classes/text_generation))

Our reading, not a quote: the model learns from such examples that the end token follows a finished answer. So emitting it is one more next-token prediction, and the loop stops when it appears. The pages show the pieces. They do not state this sentence.

### 3.17 Inference: prefill, decode, the KV cache, cost and long context (added 2026-11, deepening)

**Prefill and decode.** Generation has two phases. ([NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/))

- **Prefill:** "the LLM processes the input tokens to compute the intermediate states (keys and values)", used to produce the first new token. It is "a matrix-matrix operation" that "effectively saturates GPU utilization".
- **Decode:** "the LLM generates output tokens autoregressively one at a time". "Each sequential output token needs to know all the previous iterations' output states." Decode "is a memory-bound operation" and "a matrix-vector operation that underutilizes the GPU compute ability".

**KV cache.** The key and value vectors of earlier tokens would otherwise be recomputed at every step. "A KV cache stores these calculations so they can be reused". ([Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache)) The cost is memory: "Growing linearly with batch size and sequence length, the memory requirement can quickly scale." ([NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/)) In Hugging Face Transformers, `DynamicCache` is the default for all models and grows as generation proceeds. Turn it off with `use_cache=False` in `generate()`. Choose another with `cache_implementation`: `"dynamic"`, `"static"`, `"offloaded"`, `"offloaded_static"` or `"quantized"`. The cache "can occupy a significant portion of memory and become a bottleneck for long-context generation". Offloading moves it to CPU at a small throughput cost. A quantized cache lowers memory but "can harm latency if the context length is short". ([Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache)) With a cache, a model can "efficiently handle ongoing conversations without recomputing the entire context at each step", and a prefix prompt can be prefilled once and copied for several generations. ([Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache))

**Latency words.** Latency is "the time it takes for the model to process a prompt and generate an output". **Time to first token (TTFT)** "measures the time it takes for the model to generate the first token of the response, from when the prompt was sent". It matters most with streaming. Fewer input and output tokens means a faster response. ([reduce latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) That page does not define tokens per second, and we found no Anthropic definition of it. Fast mode is sold as "up to 2.5x higher output tokens per second at premium pricing". ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Price per million tokens (input / output).** ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

| Model | Input | Output |
|---|---|---|
| Haiku 5.5 | $0.10 (up to 100,000-token prompts; $0.50 above) | $0.50 ($2.50 above) |
| Sonnet 5.5 | $2 | $10 |
| Opus 5.5 | $4 | $20 |
| Fable 5.2 | $8 | $40 |

Output costs 5 times input on each of these. Cache reads cost 0.05x base input on Sonnet 5.5 and Opus 5.5, 0.025x on Fable 5.2 (and Mythos 5.2, Fable 5.1, Mythos 5.1), and 0.1x on all other models. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Why does output cost more?** The pricing page does not say. Our inference, clearly not from a source: output tokens come one at a time in decode, and input tokens are processed together in prefill, and the two phases use the hardware differently. Treat the link as a plausible reading, not a fact.

**Why a long chat costs more per turn.** The docs say "previous turns are preserved completely". Each turn's input is all the history plus the new message. The output becomes part of the next turn's input. Everything counts toward the window: system prompt, every message, tool results, images, documents, tool definitions and thinking output. ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) On Claude 4.6 and later models, except Haiku 5.5, the full 1M-token window is "at standard pricing (A 900k-token request is billed at the same per-token rate as a 9k-token request)". Haiku 5.5 charges more above 100,000 tokens. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) So on most models the per-token rate stays flat. You pay more because you send more tokens each turn.

**Context rot.** "As token count grows, accuracy and recall degrade, a phenomenon known as context rot." ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) Anthropic's engineering post gives reasons. Every token attends to every other, giving "n² pairwise relationships for n tokens" that get "stretched thin". Models see fewer long sequences in training. Position-encoding methods that extend length cost some position understanding. The decline is gradual, not a cliff. ([Anthropic engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

### 3.18 Reasoning models and the effort setting (added 2026-11, deepening)

Claude's thinking is adaptive: "the model evaluates each request and determines whether to think and how much." A turn where Claude skips thinking has no thinking block. "Don't build application logic that assumes every assistant turn starts with one." ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) On Sonnet 5.5, "Adaptive thinking is on by default". ([Sonnet 5.5](https://platform.claude.com/docs/en/models/sonnet-5-5/overview))

**Effort levels (exact names).** Effort is set at `output_config.effort`, not inside the `thinking` object. It is "soft guidance". No level guarantees a thinking block. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

| Level | Meaning |
|---|---|
| `max` | Thinks most readily; no constraint on thinking length. |
| `xhigh` | More than `high`; extended exploration. |
| `high` | Default on most models. |
| `medium` | Default on Claude Opus 5.5 and Claude Haiku 5.5; may skip thinking for simple queries. |
| `low` | Minimises thinking. |

**Cost and latency controls.** You do not set a thinking token budget. `max_tokens` is the hard cap, thinking plus text. `effort` is soft guidance. If `stop_reason` is `"max_tokens"`, either raise `max_tokens` or lower effort. Lowering effort is "usually the better first lever" than prompt wording. On Sonnet 5.5 and Haiku 5.5, asking in the prompt for less thinking did not reliably reduce it. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**Billing.** Thinking tokens are billed as output tokens at the full thinking amount, not the summary length. `display: "summarized"` or `"omitted"` bill the same. `usage.output_tokens_details.thinking_tokens` shows the thinking part and is at most `output_tokens`, which stays the billed total. The page's example: `output_tokens` 348 and `thinking_tokens` 312. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**Prior thinking blocks.** On listed models (Opus 4.5 and later, Sonnet 4.6 and later, Haiku 5.5, Fable and Mythos models) the API keeps earlier thinking blocks in context and bills them as input. Earlier models strip them. ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Cache effect.** Changing effort between requests can invalidate the prompt cache. The page's example shows `cache_creation_input_tokens=3546` and `cache_read_input_tokens=0` after switching from `medium` to `low`. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

We did not open the separate "Thinking" overview page. Topic 2.7 covers thinking in depth.

### 3.19 In-context learning (added 2026-11, deepening)

**In-context (few-shot) learning** means showing the model examples in the prompt, and it then follows the pattern with no retraining. The evidence: GPT-3 (175 billion parameters) was evaluated "without any gradient updates or fine-tuning", with "tasks and few-shot demonstrations specified purely via text interaction with the model". ([GPT-3 paper](https://arxiv.org/abs/2005.14165)) This is why few-shot prompting in topic 1.9 can work. The abstract shows that it happens. It does not explain why, and we opened no source that does. So we do not claim a mechanism.

### 3.20 More ways to decode (added 2026-11, deepening)

**Beam search** keeps several sequences (beams), picks the one with the highest overall probability, and can "look ahead". Turn it on with `num_beams` greater than 1. A value of 1 is the same as greedy. It suits input-grounded tasks such as speech recognition. With `do_sample=True` it still prunes low-probability sequences between steps. ([generation strategies](https://huggingface.co/docs/transformers/generation_strategies))

Two beam parameters. `early_stopping` takes `True` (stop when `num_beams` complete candidates exist), `False` (a heuristic) or `"never"` (canonical beam search). `length_penalty` is an exponent on length that divides the sequence log-likelihood score: above 0.0 promotes longer sequences, below 0.0 shorter. ([text generation](https://huggingface.co/docs/transformers/main_classes/text_generation))

**Hugging Face `GenerationConfig` controls and defaults.** ([text generation](https://huggingface.co/docs/transformers/main_classes/text_generation))

| Setting | What it does |
|---|---|
| `temperature` | Default 1.0 if unset. |
| `top_k` | Default 50 if unset. |
| `top_p` | Default 1.0. |
| `min_p` | "Minimum token probability, which will be scaled by the probability of the most likely token"; typical 0.01 to 0.2. |
| `repetition_penalty` | "1.0 means no penalty". |
| `no_repeat_ngram_size` | "all ngrams of that size can only occur once". |
| `bad_words_ids`, `stop_strings` | Block words; stop on strings. |

Defaults can come from a model's `generation_config.json`. `min_p` differs from top-p: its cut-off is a fraction of the top token's probability, so it moves with how sure the model is. (That contrast is our reading of the quoted description.)

**OpenAI repetition controls.** `frequency_penalty` is a number between -2.0 and 2.0. Positive values "penalize new tokens based on their existing frequency in the text so far", which decreases verbatim repetition. `presence_penalty` positive values penalize tokens "based on whether they appear in the text so far", which increases the chance of new topics. `temperature` is between 0 and 2, and "We generally recommend altering this or `top_p` but not both." ([OpenAI reference](https://developers.openai.com/api/docs/api-reference/chat/create))

### 3.21 Seeds and why temperature 0 is still not repeatable (added 2026-11, deepening)

**Seeds.** OpenAI's `seed` is a Beta feature: "best effort to sample deterministically", and "Determinism is not guaranteed". Watch `system_fingerprint`. ([OpenAI reference](https://developers.openai.com/api/docs/api-reference/chat/create)) Ollama exposes `seed` (default 0) as a Modelfile parameter. ([Ollama](https://docs.ollama.com/modelfile)) We found no Hugging Face seed description in the pages we read.

**Root cause.** The Claude glossary says that even temperature 0 will "not be fully deterministic" (see also section 6). ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) One research team explains why. "The culprit is floating-point non-associativity": adding the same numbers in a different order changes the rounding. The driver is a lack of **batch invariance**. Kernels change their reduction order with batch size, and server load changes batch size, so "the load (and thus batch-size) nondeterministically varies!" On the "concurrency + floating point" hypothesis the post says: "While this hypothesis is not entirely wrong, it doesn't reveal the full picture." Only atomic adds are ruled out: "concurrency (and atomic adds) end up being completely uninvolved in LLM inference nondeterminism!" The fix has a price: "Despite obtaining batch invariance, we only lose about 20% performance compared to cuBLAS." In the post's vLLM test (Qwen-3-8B, 1000 sequences) the default took 26 s, the unoptimized deterministic build 55 s, and the build with the improved attention kernel 42 s. The post concludes "performance is not disastrous." ([Thinking Machines](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/)) This is one team's analysis, not a vendor guarantee. It is also why the same prompt may repeat on a quiet local machine and drift on a busy API. That last link is our reading.

### 3.22 Hallucination in more detail, calibration, retrieval and embeddings (added 2026-11, deepening)

**Kinds of hallucination.** A survey (arXiv 2311.05232) sorts them like this. We read it through a summarising tool and only the first part of the page, so treat the detail as approximate. ([survey](https://arxiv.org/html/2311.05232v2), [abstract](https://arxiv.org/abs/2311.05232))

| Kind | Sub-kind | Meaning |
|---|---|---|
| Factuality | Factual contradiction | Wrong entity or relation. |
| Factuality | Factual fabrication | Unverifiable claims. |
| Faithfulness | Instruction inconsistency | Ignores the instruction. |
| Faithfulness | Context inconsistency | Contradicts the provided source. |
| Faithfulness | Logical inconsistency | Contradicts itself within reasoning. |

The survey groups causes as data, training (pretraining, supervised fine-tuning, RLHF, with sycophancy named as a risk) and inference (decoding, over-confidence, the softmax bottleneck).

**Calibration.** A model is **calibrated** if its confidence matches how often it is right. (Plain-English gloss.) Anthropic researchers found that "larger models are well-calibrated on diverse multiple choice and true/false questions". **P(True)** is the model's estimate that its own answer is correct. **P(IK)** is the probability that it knows the answer. Models predict P(IK) well but "struggle with calibration of P(IK) on new tasks". P(IK) rises when relevant source material is in the context. ([Language Models (Mostly) Know What They Know](https://arxiv.org/abs/2207.05221)) Lesson: put the source in the context.

**Why retrieval helps.** Language models "store factual knowledge in their parameters", but "providing provenance for their decisions and updating their world knowledge remain open research problems". Retrieval-augmented generation (RAG) pairs this parametric memory with "explicit non-parametric memory", a dense index of Wikipedia. It produced "more specific, diverse and factual language" than a parametric-only baseline. ([RAG paper](https://arxiv.org/abs/2005.11401)) The abstract does not mention hallucination, so we do not claim it fixes it. Anthropic's practical techniques are in section 6.

**Embeddings for retrieval.** Text embeddings are "numerical representations of text that let you measure semantic similarity". Anthropic "does not offer its own embedding model" and points to Voyage AI. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) Voyage vectors are normalised to length 1, so the dot product equals cosine similarity. The nearest neighbour is `np.dot(doc_embds, query_embd)` then `np.argmax`. Use `input_type="document"` for documents and `"query"` for queries: "Do not omit `input_type`". Default vectors have 1024 numbers. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) Topic 8.3 builds on this. Section 5 has a toy version.

### 3.23 Model families and mixture of experts (added 2026-11, deepening)

**Choosing a size.** The effort parameter "trades intelligence for latency and cost within a single model. Tuning effort is often a better lever than switching models." Haiku 5.5 is the "lowest latency and price". Sonnet 5.5 is for "everyday coding, agent, and enterprise workloads". Opus 5.5 is for complex agentic coding. Fable 5.2 is the "most capable model open to all customers". Decide with your own benchmark tests: "Having a good evaluation set is the most important step". ([choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))

**Mixture of experts (MoE).** In an MoE model, "Sparse MoE layers are used instead of dense feed-forward network (FFN) layers". A learned router "determines which tokens are sent to which expert". Only some parameters are used per token at inference. Mixtral 8x7B has 47B total parameters (not 56B) and runs at the speed of a 12B dense model, but "all parameters need to be loaded in RAM". MoEs have "historically struggled to generalize during fine-tuning". ([Hugging Face MoE](https://huggingface.co/blog/moe)) No page we read says whether any Claude model is an MoE, or states Claude's size or architecture. Do not teach MoE as how Claude works.

---

## 4. Architecture and execution flow

### Diagram 1 — how the model was made (before you use it)

```mermaid
flowchart LR
    A["Large unlabeled corpus of text"] --> B["Pretraining: learn to predict the next word"]
    B --> C["Pretrained model: continues text, not yet a good assistant"]
    C --> D["Fine-tuning and RLHF: humans rank outputs, model learns to prefer the better ones"]
    D --> E["Assistant model, for example Claude"]
```

### Diagram 2 — how a prompt becomes an answer (every time you call it)

```mermaid
flowchart TD
    P["Your prompt (text)"] --> T["Tokenizer: split the text into tokens, as numbers the model can take in"]
    T --> M["Model"]
    M --> S["One raw score for every token in the vocabulary"]
    S --> X["Softmax, with temperature: scores become probabilities"]
    X --> F["Optional filters: top-k, top-p"]
    F --> C["Pick one token: greedy or sampling"]
    C --> A["Append the token to the text"]
    A --> Q{"Stop?"}
    Q -- "no" --> M
    Q -- "yes: finished naturally (end_turn) or hit max_tokens" --> O["Turn tokens back into text: the answer"]
```

Note: "as numbers the model can take in" is a simplification. Section 3.11 (added 2026-11, deepening) fills it in: the tokenizer turns text into integer token IDs, and each ID becomes an embedding vector. Diagram 3 below opens the "Model" box. Topic 1.8 covers tokens in more depth.

### Step by step

We follow the made-up prompt "The pet sat on the".

1. **You send the prompt.** It becomes part of the context window, the text the model can look back on. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
2. **The text is encoded into tokens.** This happens before the model processes anything. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
3. **The model produces scores.** It takes in the text and produces what will become a probability distribution over the possible next chunks of text. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))
4. **Softmax turns scores into probabilities.** Each score is exponentiated (e raised to that number), then all are normalised (divided by the total) so they sum to 1. Temperature is applied here, inside the exponents. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))
5. **Filters may remove options.** Top-k keeps the K most likely tokens. Top-p keeps the smallest set whose cumulative probability exceeds p. The probability is redistributed among what is left. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))
6. **One token is picked.** Greedy takes the most likely one. Sampling picks at random, weighted by probability. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) Say the pick is "cat".
7. **The token is appended.** The text is now "The pet sat on the cat". The page says the next prediction is based on "all the text, including what it just added". The word "append" is this lesson's wording. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))
8. **The loop repeats from step 3** with the longer text. The page says to "run it all again". ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))
9. **Generation stops.** On the Claude API the response tells you why, in a field called `stop_reason`. `end_turn` means the model completed its response naturally. `max_tokens` means it reached the limit you set. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) How the model "decides" to finish is in section 3.16 (added 2026-11, deepening): emitting the end token is one more next-token prediction, which is our reading of the sources.
10. **You receive the answer** as text, with a count of the tokens that went in and came out. ([get started](https://platform.claude.com/docs/en/get-started))

### Where each setting acts

| Setting | Step it changes | Effect |
|---|---|---|
| Temperature | 4 | Reshapes the whole distribution: sharper when low, flatter when high. |
| Top-k | 5 | Cuts the list to a fixed number of tokens. |
| Top-p | 5 | Cuts the list to a set whose size adapts to the step. |
| Greedy or sampling | 6 | Decides whether the pick is fixed or random. |
| `max_tokens` | 9 | Caps how many tokens are generated. It does not change which tokens are picked. |

Sources: [3Blue1Brown](https://www.3blue1brown.com/lessons/gpt), [Hugging Face blog](https://huggingface.co/blog/how-to-generate), [Messages API](https://platform.claude.com/docs/en/api/messages).

### Diagram 3 — inside the "Model" box, with the cache (added 2026-11, deepening)

```mermaid
flowchart TD
    I["Token IDs (integers)"] --> E["Embeddings: one vector per token"]
    E --> L["Layer 1 to N, each: attention then feed-forward (MLP)"]
    L --> U["Unembedding matrix: one logit per vocabulary token"]
    U --> SM["Softmax (temperature acts on the logits)"]
    SM --> PK["Pick one token: greedy or sampled"]
    PK --> AP["Append the new token ID"]
    AP --> KV["Next step: reuse stored keys and values from the KV cache, compute only the new token"]
    KV --> L
```

The order of boxes is the team's summary of the 3Blue1Brown, Transformer-paper and NVIDIA sources in section 3.

### Inside one prediction, step by step (added 2026-11, deepening)

Prefill: steps 2 to 5 below run over all the prompt tokens at once, and their keys and values are stored. This phase is "a matrix-matrix operation". ([NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/))

2. **Embed.** Each token ID becomes a vector with no knowledge of its neighbours. Position is added. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention), [paper](https://arxiv.org/html/1706.03762))
3. **Attention.** Queries meet keys, softmax gives the attention pattern, a causal mask hides later tokens, and weighted values are added to each embedding. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention))
4. **Feed-forward.** Each vector is transformed on its own. Steps 3 and 4 repeat for every layer. ([3Blue1Brown MLP](https://www.3blue1brown.com/lessons/mlp))
5. **Unembed.** The last position's final vector becomes one logit per vocabulary token. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt), [generation strategies](https://huggingface.co/docs/transformers/generation_strategies))
6. **Softmax, filter, pick.** As in steps 4 to 6 of the first walk-through.
7. **Decode loop.** The new token is appended. Only the new token needs fresh computing, because earlier keys and values sit in the cache. This phase is "a matrix-vector operation" and "memory-bound". ([NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/), [Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache)) The "compute only the new token" wording is our summary of the cache description.
8. **Stop.** The end token appears, or a limit such as `max_tokens` is hit.

---

## 5. Small working example

### Sample 1 — a toy sampler (learning prototype)

This is not a language model. It is the last part of diagram 2 only: steps 4, 5 and 6. The "model output" is a hard-coded table for one step.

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

Not run by the content team — you will run and verify it in the lab.

Where this code comes from: none of our sources has a toy sampler. This sampler is our own teaching design, using a hard-coded table, temperature, top-k, top-p and `random.choices`. Each function implements a rule from a cited source, named below.

**What each important part does**

- `TABLE` stands in for the model. It is one made-up distribution for one step.
- `math.log(p)` turns each probability back into a raw score. We do this so that softmax has scores to work on, as in a real model. At temperature 1.0, softmax gives back the original table.
- `softmax` exponentiates each score and divides by the total, so the results sum to 1. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))
- `s / temperature` is where temperature acts: it is a constant inside the softmax exponents. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt)) Dividing the score by the temperature is our own choice of formula. The cited page says only that temperature is a constant in the exponents.
- `if temperature == 0` is handled separately, because you cannot divide by zero. At zero, all the weight goes to the maximum, so the function returns the top token. That is greedy decoding. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt), [Hugging Face blog](https://huggingface.co/blog/how-to-generate))
- `keep_top_k` sorts the tokens from most to least likely and keeps the first `k`. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))
- `keep_top_p` adds tokens, most likely first, until the running total exceeds `p`. That is "the smallest set whose cumulative probability exceeds p". ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))
- `random.choices(..., weights=...)` makes the weighted random pick. This is sampling. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) After a filter, the kept probabilities no longer sum to 1. We rely on `random.choices` treating the weights as relative, which redistributes the probability among the kept tokens. That is Python standard-library behaviour, and our sources do not cover it. Confirm it in the lab.
- Applying top-k before top-p is our own choice for this toy. Our sources do not say which order real libraries use.
- The last line draws 1,000 tokens and counts them. One draw tells you nothing. A thousand draws show you the distribution.

**Predict first, then run**

The table below is hand arithmetic from the rules above. It is not program output. Your counts over 1,000 draws should land near these values, not exactly on them, because sampling is random.

| Call | cat | dog | car | moon | Why |
|---|---|---|---|---|---|
| `sample(temperature=1.0)` | 0.50 | 0.30 | 0.15 | 0.05 | The original table. |
| `sample(temperature=0.5)` | about 0.685 | about 0.247 | about 0.062 | about 0.007 | Lower temperature sharpens: the top token gains. |
| `sample(temperature=2.0)` | about 0.38 | about 0.29 | about 0.21 | about 0.12 | Higher temperature flattens: rare tokens gain. |
| `sample(temperature=0)` | 1.00 | 0 | 0 | 0 | Greedy. |
| `sample(top_k=2)` | 0.625 | 0.375 | 0 | 0 | Only the top two survive. |
| `sample(top_p=0.9)` | about 0.53 | about 0.32 | about 0.16 | 0 | 0.5 + 0.3 = 0.8 does not exceed 0.9, so "car" is also kept. "moon" is cut. |

How the temperature 0.5 row was worked out: dividing a score by 0.5 doubles it, which squares each probability. That gives 0.25, 0.09, 0.0225 and 0.0025. They sum to 0.365. Dividing each by 0.365 gives the row.

In the lab you will predict a row before each run, then compare.

### Sample 2 — one real call to Claude (learning prototype, optional, small cost)

This sample shows the real version of the whole of diagram 2. You cannot see the scores or change the sampling. You can see the answer, why generation stopped, and the token counts.

**Thinking note.** Claude Sonnet 5.5 can think before it answers. Its models overview lists Thinking as "Adaptive", with default effort `high`, and says adaptive thinking is on by default. ([Sonnet 5.5](https://platform.claude.com/docs/en/models/sonnet-5-5/overview)) `max_tokens` is "a hard cap on total output for the request, thinking and response text combined". Thinking tokens are billed as output tokens, and `output_tokens` "remains the inclusive, authoritative total". A simple question might get no thinking block at all. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) So `message.content` may hold blocks that are not text, and `output_tokens` may include thinking. If you set a tiny `max_tokens` such as 20, the text may be empty or very short and `stop_reason` may be `max_tokens`. That last point is the lesson's own inference, not stated by the page. Check it when you run. This is why the code prints only blocks of type `"text"`.

Setup, if you choose to run it ([get started](https://platform.claude.com/docs/en/get-started)):

- A Claude Console account and an API key created in the Console.
- `python3 -m venv .venv && source .venv/bin/activate`, then `pip install anthropic`. The `anthropic` package version 2.14.0 needs Python 3.10 or later. ([PyPI](https://pypi.org/project/anthropic/))
- `export ANTHROPIC_API_KEY="your-api-key-here"`. Never put the key in the code. Topic 1.6 teaches this properly.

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

Not run by the content team — you will run and verify it in the lab.

Adapted from the official quickstart. What we changed: the model ID is `claude-sonnet-5-5` instead of `claude-opus-5-5`, because it is cheaper, and the last two `print` lines were added. Source: [get started](https://platform.claude.com/docs/en/get-started)

**What each important part does**

- `anthropic.Anthropic()` builds the client. The SDK reads the key from the `ANTHROPIC_API_KEY` environment variable. ([get started](https://platform.claude.com/docs/en/get-started))
- `model="claude-sonnet-5-5"` names the model. It costs $2 per million input tokens and $10 per million output tokens. ([models overview](https://platform.claude.com/docs/en/models/overview))
- `max_tokens=1000` is "the maximum number of tokens to generate before stopping". The model may stop before it reaches this. ([Messages API](https://platform.claude.com/docs/en/api/messages)) This is the "Stop?" box in diagram 2.
- `messages` holds your prompt. This is what enters the context window.
- There is no `temperature`, `top_p` or `top_k`. Do not add them. They return a 400 error. ([versioning](https://platform.claude.com/docs/en/api/versioning))
- `message.content` is a list of blocks. Text blocks have `type` equal to `"text"`. ([get started](https://platform.claude.com/docs/en/get-started))
- `message.stop_reason` tells you why the loop ended: `end_turn` for a natural finish, `max_tokens` if the cap cut it off. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- `message.usage.input_tokens` and `message.usage.output_tokens` are the token counts for your prompt and for the answer. ([get started](https://platform.claude.com/docs/en/get-started)) The quickstart page shows these field names in its sample JSON. It does not show the Python attribute style used here, so check it when you run.

### Sample 3 — the decoding loop written out: logits, last position, argmax, append (learning prototype, added 2026-11, deepening)

This is the real loop from diagram 3, on an open model. It needs `torch` and `transformers` (the docs pages we read did not show the install command). Source: [Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies), custom `generate.py` example.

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

Not run by the content team — you will run and verify it in the lab.

Changes from the original: we removed the `left_padding` example block and kept the unused argument. To try it, load a small model such as `Qwen/Qwen3-0.6B` with `AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-0.6B", device_map="auto")` ([Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache)), tokenize a prompt with the matching tokenizer, and call `generate`. Using the same name for the tokenizer is our assumption.

- `model(input_ids).logits` gives logits for every position. These are the raw values of section 3.12.
- `logits[:, -1, :]` keeps only the last position, because that is where the next token is predicted.
- `torch.argmax` is greedy decoding: take the largest logit. Swap it for a softmax and a random draw and you have sampling.
- `torch.cat` is "append". The longer `input_ids` feed the next turn of the loop.
- Limits of this loop: it has no KV cache, so it recomputes everything each step, and it has no stop on an end token, so it always runs to `max_length`. Hugging Face greedy search generates at most 20 new tokens unless set. ([generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) Check in the lab which limit your model's config supplies.

### Sample 4 — attention weights with a causal mask (learning prototype, our own design, added 2026-11, deepening)

No source gives this code. It implements two pieces from section 3.13: the comparison `QKᵀ / √d_k` followed by softmax, and the mask that sets later tokens to negative infinity. The vectors are made up.

```python
import math

def softmax(xs):
    exps = [math.exp(x) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

def causal_attention_weights(Q, K):
    d_k = len(K[0])
    rows = []
    for i, q in enumerate(Q):
        scores = []
        for j, k in enumerate(K):
            if j > i:
                scores.append(float("-inf"))  # mask: token j is later than token i
            else:
                scores.append(sum(a * b for a, b in zip(q, k)) / math.sqrt(d_k))
        rows.append(softmax(scores))
    return rows

Q = K = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
for row in causal_attention_weights(Q, K):
    print([round(w, 3) for w in row], round(sum(row), 3))
```

Not run by the content team — you will run and verify it in the lab.

- Each printed row is one token's attention weights. Predict before you run: every row sums to 1, and every entry to the right of the diagonal is 0. By hand, the first row is `[1.0, 0.0, 0.0]`, because token 0 can see only itself.
- `float("-inf")` becomes 0 after `exp`, which is why masking works. ([3Blue1Brown attention](https://www.3blue1brown.com/lessons/attention))
- Our code gives each token (row) its own softmax. 3Blue1Brown describes softmax "column by column" because it lays the grid out the other way. The paper's formula applies it across each query's scores. We did not check the paper for this layout detail, so confirm in the lab.
- A real model also multiplies by the value vectors and adds the result to the embedding, uses learned W_Q, W_K, W_V, and runs many heads. This toy leaves all that out.

### Sample 5 — sampling on an open model, with temperature (learning prototype, added 2026-11, deepening)

This is the Hugging Face sampling example. Source: [generation strategies](https://huggingface.co/docs/transformers/generation_strategies). It is a heavy, gated model download, so most learners should only read it.

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from accelerate import Accelerator

device = Accelerator().device

tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-2-7b-hf")
inputs = tokenizer("Hugging Face is an open-source company", return_tensors="pt").to(device)

model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-2-7b-hf", dtype=torch.float16).to(device)
outputs = model.generate(**inputs, max_new_tokens=50, do_sample=True, num_beams=1)
tokenizer.batch_decode(outputs, skip_special_tokens=True)
```

Not run by the content team — you will run and verify it in the lab.

The doc's own comment says 100 while the code says 50, so we dropped the comment. To change the output, add `temperature=0.6`, or `top_k=50`, or `top_p=0.92, top_k=0` to `generate`. Those values are the blog's examples. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate)) The docs name the small `Qwen/Qwen2.5-0.5B-Instruct` model on the same page. We did not test swapping it in.

### Sample 6 — chat messages become a token sequence (learning prototype, added 2026-11, deepening)

Source: [chat templating](https://huggingface.co/docs/transformers/chat_templating). It shows that a chat is text with control tokens.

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

Not run by the content team — you will run and verify it in the lab.

The page shows the decoded text as `<|system|>` ... `</s>` `<|user|>` ... `</s>` `<|assistant|>`. The last tag comes from `add_generation_prompt=True`. This is a 7B model. A learner would try a small model such as `Qwen/Qwen2.5-0.5B-Instruct`, but we have not tested the swap or read that model's chat format. If the `tokenized_chat["input_ids"]` line fails on your library version, print `tokenized_chat` and look at what type it is.

### Sample 7 — effort as the cost lever on Claude (learning prototype, optional, small cost, added 2026-11, deepening)

Source: [reduce latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency). It needs the setup in Sample 2.

```python
import anthropic

client = anthropic.Anthropic()

# For time-sensitive applications, use Claude Haiku 5.5 at low effort
message = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1024,
    output_config={"effort": "low"},
    messages=[
        {
            "role": "user",
            "content": "Summarize this customer feedback in 2 sentences: The app is fast but the login screen keeps logging me out.",
        }
    ],
)
print(next(block.text for block in message.content if block.type == "text"))
print(message.usage.output_tokens, message.usage.output_tokens_details.thinking_tokens)
```

Not run by the content team — you will run and verify it in the lab.

We added `import anthropic`, replaced the placeholder text, and added the last `print`. The field names `output_tokens` and `output_tokens_details.thinking_tokens` come from the Steering thinking page. Python attribute access was not run. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) Try `"high"` too and compare `thinking_tokens`. A simple question may show no thinking block at all, and `next(...)` raises `StopIteration` if there is no text block (for example if `max_tokens` was spent on thinking). Raise `max_tokens` if that happens.

### Sample 8 — toy retrieval by dot product (learning prototype, our own design, added 2026-11, deepening)

This shows the nearest-neighbour step from section 3.22 with made-up vectors of length 1. Real embeddings come from a model such as Voyage and have 1024 numbers by default. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

```python
DOCS = {
    "refund policy": [1.0, 0.0, 0.0],
    "shipping times": [0.0, 1.0, 0.0],
    "password reset": [0.0, 0.0, 1.0],
}
query = [0.1, 0.99, 0.0]  # pretend this means "how long is delivery"

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

best = max(DOCS, key=lambda name: dot(DOCS[name], query))
print(best)
```

Not run by the content team — you will run and verify it in the lab.

Predict: it prints `shipping times`, because that dot product (0.99) is the largest. The query vector is not exactly length 1; that does not matter here. Voyage's real vectors are normalised, so there the dot product equals cosine similarity. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) The real call is `vo.embed(texts, model="voyage-4", input_type="document")`, with `input_type="query"` for the query. It needs a MongoDB Atlas model API key and `pip install -U voyageai`. We did not run it.

---

## 6. Real-world use

**Sampling settings in production**

- **On Claude, you do not set them.** API version `2026-10-21` removed `temperature`, `top_p` and `top_k`. A request that sends any of them returns a 400 error on every model. The Python SDK removed the parameters from its Messages methods in v1.0. ([versioning](https://platform.claude.com/docs/en/api/versioning), [release notes](https://platform.claude.com/docs/en/release-notes/api.md)) If you find older Claude code that sets `temperature`, it needs updating.
- **On open models, you do.** In Hugging Face Transformers, greedy search is the default. You turn sampling on with `do_sample=True` and `num_beams=1`. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) The blog's examples use `temperature=0.6`, `top_k=50` and `top_p=0.92`. ([Hugging Face blog](https://huggingface.co/blog/how-to-generate))
- **Local runners have their own defaults.** Ollama's Modelfile options include `temperature` (default 0.8), `top_k` (default 40), `top_p` (default 0.9) and `seed` (default 0). ([Ollama Modelfile](https://docs.ollama.com/modelfile))

**Planning for output that varies**

Even with temperature 0, results "will not be fully deterministic". Identical inputs might produce different outputs across API calls. This holds for Anthropic's own inference and for third-party cloud providers. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) So a production team does not judge a prompt or an agent from one run. Topic 1.9 has you measure consistency over repeated runs.

**Planning for false statements**

Anthropic lists techniques that reduce hallucination. ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

| Technique | What you do |
|---|---|
| Allow "I don't know" | Give the model explicit permission to say it does not know. |
| Direct quotes for grounding | For documents over 20k tokens, have the model extract word-for-word quotes first, then answer from them. |
| Verify with citations | Ask for a supporting quote per claim. If none is found, the claim is retracted. |
| Best-of-N verification | Run the same prompt several times and compare. Inconsistent answers may signal hallucination. |
| Iterative refinement | Feed the output back for checking in a further step. |
| External knowledge restriction | Tell the model to use only the documents you provided. |

These "significantly reduce hallucinations, they don't eliminate them entirely. Always validate critical information, especially for high-stakes decisions." ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

Notice how two of these map to section 3. "External knowledge restriction" and "direct quotes" move the facts out of training and into the context window. "Best-of-N" uses the randomness of sampling as a detector.

**Reading the response**

Production code reads `stop_reason` on every response. Besides `end_turn` and `max_tokens`, the values are `stop_sequence`, `tool_use`, `pause_turn`, `refusal` and `model_context_window_exceeded`. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) Topic 2.1 teaches these. It also reads `usage`, because tokens are what you pay for. ([models overview](https://platform.claude.com/docs/en/models/overview))

**Cost, latency and effort in production (added 2026-11, deepening)**

- **Budget by tokens.** Input and output are priced separately, and output is 5 times input on the current Claude models. Thinking is billed as output. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) A worked example with the Sonnet 5.5 prices: 10,000 input tokens cost 10,000 / 1,000,000 x $2 = $0.02, and 1,000 output tokens cost 1,000 / 1,000,000 x $10 = $0.01. (Hand arithmetic from the listed prices.)
- **Long chats.** Each turn resends the history, so the input grows every turn. Cache reads are cheaper (0.05 times base input on Sonnet 5.5). ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Pick the cheapest lever first.** Lower `effort` before you switch models. Build an evaluation set before you decide. ([choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Watch TTFT when you stream.** Fewer input and output tokens give a faster response. ([reduce latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- **Do not assume a thinking block exists.** Code that reads `content[0]` as text can break when Claude skips thinking or when thinking comes first. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) (The `content[0]` example is our own illustration.)
- **Keep effort steady inside a cached conversation.** Changing it can invalidate the prompt cache. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**Choosing grounding techniques (added 2026-11, deepening)**

Link each technique above to a cause. Pretraining has no truth labels, so supply the source in the context (quotes, citations, restricting to provided documents). Scoring rewards guessing, so permit "I don't know". Inference randomness varies answers, so run best-of-N. Calibration work finds that P(IK) rises when relevant source material is in context. ([OpenAI](https://openai.com/index/why-language-models-hallucinate/), [calibration paper](https://arxiv.org/abs/2207.05221), [reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)) The pairing of each technique with a cause is our own reasoning.

**Testing for output that varies, with the new mechanism (added 2026-11, deepening)**

Server load changes batch size, and that can change results even at temperature 0. ([Thinking Machines](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/)) So a test suite should check properties over several runs. A seed on an API, where one exists, is "best effort" only. ([OpenAI reference](https://developers.openai.com/api/docs/api-reference/chat/create))

---

## 7. Limits, alternatives and trade-offs

**Limits of the model**

- **It can be wrong and sound sure.** No technique listed in this lesson removes hallucination completely. ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))
- **It does not know events after its cutoff** unless you put them in the context. (This is the lesson's own inference from the cutoff definition on the [models overview](https://platform.claude.com/docs/en/models/overview), not a statement on that page.)
- **It is not fully repeatable**, even at temperature 0. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
- **You cannot fine-tune Claude through the API** at present. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**Trade-offs between decoding choices**

| Choice | Good for | Cost |
|---|---|---|
| Greedy | Short outputs where creativity is not a priority. | Starts to repeat itself on longer sequences. |
| Sampling, no filter | Diverse output, less repetition. | Every token with non-zero probability can be picked, including poor ones. |
| Lower temperature | Conservative output that sticks to the most probable phrasing. | Moves towards greedy, with greedy's weakness. |
| Higher temperature | More creative and diverse output. | Low-probability tokens gain weight. |
| Top-k | Removes the unlikely tail. | K is fixed, whether the model is sure or unsure at that step. |
| Top-p | Removes the tail with a set size that adapts to each step. | One more number to choose. |

Sources: [Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies), [Hugging Face blog](https://huggingface.co/blog/how-to-generate), [glossary](https://platform.claude.com/docs/en/about-claude/glossary).

**Limits of this lesson's toy sampler**

- It covers one step with four made-up tokens. A real model has a whole vocabulary and repeats the step for every token.
- It shows how settings reshape a distribution. It says nothing about what any real model would write.

**Alternatives for learning sampling on a real model**

| Route | What it gives you | Trade-off |
|---|---|---|
| Toy sampler (this lesson) | Exact numbers you can predict by hand. No account, no cost. | Not a real model. |
| Hugging Face Transformers, run locally | Real sampling settings on an open model. ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies)) | A heavy download. The docs example uses `meta-llama/Llama-2-7b-hf`, which is large and gated. We have not confirmed the install command. |
| Ollama, run locally | Real settings with documented defaults. ([Ollama Modelfile](https://docs.ollama.com/modelfile)) | We have not checked the install steps. |

**When not to rely on a model's own knowledge**

- When the answer depends on events after the knowledge cutoff. Put the information in the context. (Lesson's own inference from the cutoff definition on the [models overview](https://platform.claude.com/docs/en/models/overview).)
- When the answer is an arbitrary, rarely-mentioned fact, such as a specific person's detail. Facts like these "cannot be predicted from patterns alone". ([OpenAI](https://openai.com/index/why-language-models-hallucinate/))
- When the decision is high-stakes. Validate the critical information. ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

**When not to tune sampling settings**

- On current Claude models, never: the request fails. ([versioning](https://platform.claude.com/docs/en/api/versioning))
- As a way to get identical output every time. Even temperature 0 does not give that. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**More limits and trade-offs (added 2026-11, deepening)**

| Topic | Trade-off | Source |
|---|---|---|
| Long context | The attention pattern grows with the square of the context; accuracy and recall degrade as tokens grow (context rot). Do not fill the window just because you can. | [3Blue1Brown](https://www.3blue1brown.com/lessons/attention), [context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows) |
| KV cache | Saves recomputing, but memory grows linearly with batch size and sequence length. A quantized cache can harm latency on short contexts. | [NVIDIA](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/), [Hugging Face KV cache](https://huggingface.co/docs/transformers/kv_cache) |
| Thinking | Better answers on hard tasks may cost more output tokens and latency. Effort is soft guidance; `max_tokens` can cut thinking short. The "better answers" half is not stated in the sources we read, so measure it. | [Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost) |
| Beam search | Looks ahead, but suits input-grounded tasks such as speech recognition rather than open chat. | [generation strategies](https://huggingface.co/docs/transformers/generation_strategies) |
| RLHF-style training | Optimises a proxy reward, can reward convincing but wrong answers and sycophancy. | [Weng](https://lilianweng.github.io/posts/2024-11-28-reward-hacking/), [sycophancy](https://arxiv.org/abs/2310.13548) |
| RAG | Gives the model an external memory, but the paper's abstract does not claim it removes hallucination. | [RAG paper](https://arxiv.org/abs/2005.11401) |
| Mixture of experts | Few parameters active per token, but all must be loaded in RAM; fine-tuning has been harder. | [Hugging Face MoE](https://huggingface.co/blog/moe) |
| Switching models | Tuning effort is often a better lever than switching. Decide with your own evaluation set. | [choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Sampling controls on OpenAI | Change `temperature` or `top_p`, "but not both". | [OpenAI reference](https://developers.openai.com/api/docs/api-reference/chat/create) |

**What this lesson still cannot tell you (added 2026-11, deepening)**

- Why in-context learning works, and why output costs more than input. The sources show only that they happen.
- Whether the Claude Messages API returns log-probabilities.
- What positional encoding current frontier models use, and whether any Claude model is a mixture of experts.
- How reward hacking and sycophancy appear in Claude specifically.

---

## 8. Common mistakes

**1. Sending `temperature`, `top_p` or `top_k` to Claude**

- *How to spot it:* the API returns a 400 error. It often happens after copying an older example.
- *How to fix it:* remove the parameters. They no longer exist on the Claude API. You did nothing else wrong. ([versioning](https://platform.claude.com/docs/en/api/versioning), [Sonnet 5.5](https://platform.claude.com/docs/en/models/sonnet-5-5/overview))

**2. Expecting the same output every time**

- *How to spot it:* a test compares the model's answer to one exact string, and passes on some runs and fails on others.
- *How to fix it:* accept that identical inputs can give different outputs, even at temperature 0. Check outputs over several runs. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))

**3. Treating a fluent, confident answer as a true answer**

- *How to spot it:* the answer includes a specific name, number, date or reference that you did not supply and have not checked.
- *How to fix it:* validate critical information. Allow the model to say "I don't know". Ask for supporting quotes. Run the prompt several times and compare. ([reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

**4. Mixing up training and the context window**

- *How to spot it:* you expect the model to know a recent event, or your own private document, without being given it.
- *How to fix it:* the context window is working memory and is separate from the training corpus. Anything after the cutoff, or anything private, must be put in the context. The context-window definition is from the [glossary](https://platform.claude.com/docs/en/about-claude/glossary). The advice about the cutoff is the lesson's own inference from the cutoff definition on the [models overview](https://platform.claude.com/docs/en/models/overview).

**5. Assuming one token is one word**

- *How to spot it:* a length or cost estimate made by counting words is well off.
- *How to fix it:* tokens can be words, subwords, characters or bytes, and their size differs by model. Use token counting with the model you plan to use. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) Topic 1.8 teaches this.

**6. Judging a sampling setting from one run**

- *How to spot it:* a claim such as "temperature 2.0 gives 'moon'" based on a single draw.
- *How to fix it:* a setting changes probabilities, not a single result. Draw many times and count, as the last line of the toy sampler does.

**7. Dividing by a temperature of zero in your own sampler**

- *How to spot it:* a `ZeroDivisionError` when you call the softmax with temperature 0.
- *How to fix it:* handle zero as its own case and return the most likely token. At zero, all the weight goes to the maximum. ([3Blue1Brown](https://www.3blue1brown.com/lessons/gpt))

**8. Using greedy decoding for long text on an open model**

- *How to spot it:* the output begins to repeat itself.
- *How to fix it:* turn sampling on (`do_sample=True`, `num_beams=1` in Hugging Face Transformers). ([Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies))

**9. Reading a cut-off answer as a finished one**

- *How to spot it:* the text ends mid-sentence. On Claude, `stop_reason` is `max_tokens`, not `end_turn`. On Hugging Face, greedy search generates at most 20 new tokens unless you set otherwise.
- *How to fix it:* check `stop_reason` on Claude and raise `max_tokens` if needed. On Hugging Face, set `max_new_tokens`. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [Hugging Face generation strategies](https://huggingface.co/docs/transformers/generation_strategies))

**10. Assuming every Claude reply starts with a thinking block, or reading `content[0]` as the text (added 2026-11, deepening)**

- *How to spot it:* an `IndexError`, an `AttributeError` on `.text`, or empty output on simple questions or small `max_tokens`.
- *How to fix it:* loop over `content` and use blocks whose `type` is `"text"`, as Sample 2 does. "Don't build application logic that assumes every assistant turn starts with one." ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**11. Putting effort inside the `thinking` object, or trying to set a thinking token budget (added 2026-11, deepening)**

- *How to spot it:* your request is rejected, or the setting seems to do nothing. (We did not read the exact error text.)
- *How to fix it:* effort goes at `output_config.effort`. You do not set a thinking budget. `max_tokens` is the hard cap and `effort` is soft guidance. If `stop_reason` is `max_tokens`, raise `max_tokens` or lower effort. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**12. Forgetting that thinking is billed as output**

- *How to spot it:* `output_tokens` is far bigger than the visible text. Compare `usage.output_tokens_details.thinking_tokens`.
- *How to fix it:* lower effort first. Do not rely on asking for "less thinking" in the prompt; on Sonnet 5.5 and Haiku 5.5 that did not reliably reduce it. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**13. Using the wrong chat format, or leaving out the generation prompt, on an open model**

- *How to spot it:* output gets "drastically worse", or the model continues your message instead of answering.
- *How to fix it:* use the tokenizer's chat template with `add_generation_prompt=True`. ([chat templating](https://huggingface.co/docs/transformers/chat_templating))

**14. Believing "cached means free" or changing effort mid-conversation**

- *How to spot it:* `cache_read_input_tokens` is 0 and `cache_creation_input_tokens` is high after you switched effort.
- *How to fix it:* keep effort steady within a cached conversation. Cache reads cost less (0.05 times base input on Sonnet 5.5) but are not free. ([Steering thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**15. Blaming "randomness" alone for temperature-0 differences**

- *How to spot it:* two identical calls differ although nothing random was set.
- *How to fix it:* expect small differences from floating-point order and server load, per one research analysis. Test properties, not exact strings. ([Thinking Machines](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/))

**16. Assuming a bigger context window means the model uses all of it well**

- *How to spot it:* answers ignore facts that sit somewhere in a very long prompt.
- *How to fix it:* send less, and send the relevant part. "As token count grows, accuracy and recall degrade". ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**17. Agreeing with a model because it agrees with you**

- *How to spot it:* the model accepts a wrong claim you put in the prompt.
- *How to fix it:* ask neutrally, ask for evidence, and check. Preference training can favour answers that match the user's views. ([sycophancy paper](https://arxiv.org/abs/2310.13548))

**18. Mixing up Anthropic's embeddings and retrieval (added 2026-11, deepening)**

- *How to spot it:* you look for a Claude embedding endpoint, or you embed queries and documents the same way.
- *How to fix it:* Anthropic "does not offer its own embedding model". With Voyage, set `input_type` to `"document"` or `"query"`. "Do not omit `input_type`". ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Draw a diagram of how a prompt becomes an answer, from the text you type to the text you read. Label every step. Then explain why the diagram has a loop in it, and name two things that can end the loop.
2. Take the table `cat 0.5, dog 0.3, car 0.15, moon 0.05`. Without running code, say what happens to the chance of "moon" under each of these: temperature 0.5, temperature 2.0, temperature 0, top-k 2, top-p 0.9. Give a reason for each. Then say why you cannot test this on a current Claude model, and where you can.
3. A colleague says: "The model was trained on a huge amount of text, so if it states a fact confidently, the fact is right." Explain why this is wrong, using what pretraining does and does not teach. Then name two things you would do in a real system to reduce the risk.
4. (added 2026-11, deepening) Walk one prediction through the model: from the integer token IDs to the chosen token. Name embeddings, attention, the causal mask, the feed-forward block, logits and softmax, and say what each does. Then explain why the second token is cheaper to compute than the first (prefill, decode, KV cache) and why a long chat still costs more each turn.
5. (added 2026-11, deepening) You have a Claude call at `effort` `high` that is too slow and too expensive. Say what you would change first and why, which field shows the thinking cost, what happens if `max_tokens` is too small, and why your code must not assume a thinking block exists.
6. (added 2026-11, deepening) Explain the path from pretraining to an assistant: supervised fine-tuning, RLHF, and one of RLAIF or DPO. Then say how reward hacking and sycophancy could make a polished model state something false, and which causes of hallucination retrieval and quotes address.

---

## 10. Sources

All taken from this topic's `resources.md`, the source list kept beside this lesson.

- Anthropic glossary — https://platform.claude.com/docs/en/about-claude/glossary
- 3Blue1Brown, "Transformers, the tech behind LLMs" — https://www.3blue1brown.com/lessons/gpt
- Hugging Face, Generation strategies — https://huggingface.co/docs/transformers/generation_strategies
- Hugging Face blog, "How to generate text: decoding methods" — https://huggingface.co/blog/how-to-generate
- Anthropic, Reduce hallucinations — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
- OpenAI, "Why language models hallucinate" — https://openai.com/index/why-language-models-hallucinate/
- Claude API quickstart — https://platform.claude.com/docs/en/get-started
- Claude models overview — https://platform.claude.com/docs/en/models/overview
- Claude Sonnet 5.5 — https://platform.claude.com/docs/en/models/sonnet-5-5/overview
- Steering thinking — https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost (the separate "Thinking" overview page was not opened)
- API versioning — https://platform.claude.com/docs/en/api/versioning
- API release notes — https://platform.claude.com/docs/en/release-notes/api.md (we read only the first part of this page)
- Messages API reference — https://platform.claude.com/docs/en/api/messages
- Handling stop reasons — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons (we read only the first part of this page)
- Ollama Modelfile — https://docs.ollama.com/modelfile
- `anthropic` on PyPI — https://pypi.org/project/anthropic/

Added 2026-11 (deepening), all from `resources.md`:

- 3Blue1Brown, "Visualizing attention" — https://www.3blue1brown.com/lessons/attention
- 3Blue1Brown, "How might LLMs store facts" — https://www.3blue1brown.com/lessons/mlp
- 3Blue1Brown, gradient descent — https://www.3blue1brown.com/lessons/gradient-descent
- Attention Is All You Need (abstract, HTML) — https://arxiv.org/abs/1706.03762 , https://arxiv.org/html/1706.03762
- Hugging Face, Tokenizer summary — https://huggingface.co/docs/transformers/tokenizer_summary
- Hugging Face, KV cache — https://huggingface.co/docs/transformers/kv_cache
- Hugging Face, Chat templating — https://huggingface.co/docs/transformers/chat_templating
- Hugging Face, Text generation (`GenerationConfig`) — https://huggingface.co/docs/transformers/main_classes/text_generation
- Hugging Face, Mixture of Experts — https://huggingface.co/blog/moe
- NVIDIA, Mastering LLM Techniques: Inference Optimization — https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
- Anthropic, Reduce latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Anthropic, Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Anthropic, Context windows — https://platform.claude.com/docs/en/build-with-claude/context-windows
- Anthropic, Choosing a model — https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- Anthropic, Embeddings — https://platform.claude.com/docs/en/build-with-claude/embeddings
- Anthropic engineering, Effective context engineering — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- InstructGPT — https://arxiv.org/abs/2203.02155
- Constitutional AI — https://arxiv.org/abs/2212.08073
- DPO — https://arxiv.org/abs/2305.18290
- Weng, Reward hacking — https://lilianweng.github.io/posts/2024-11-28-reward-hacking/
- Sycophancy in language models — https://arxiv.org/abs/2310.13548
- GPT-3 paper — https://arxiv.org/abs/2005.14165
- Thinking Machines, Defeating Nondeterminism in LLM Inference — https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/
- Hallucination survey — https://arxiv.org/abs/2311.05232 , https://arxiv.org/html/2311.05232v2
- Language Models (Mostly) Know What They Know — https://arxiv.org/abs/2207.05221
- Retrieval-augmented generation — https://arxiv.org/abs/2005.11401
- OpenAI Chat Completions reference — https://developers.openai.com/api/docs/api-reference/chat/create

The pages were read through a tool that returns a processed, summarised version. Quotes in this lesson are as recorded in `resources.md`.

**Not verified — check in the lab before relying on it**

- None of the code samples has been run by the content team. Samples 3 to 8 (added 2026-11, deepening) are also unrun. Samples 4 and 8 are our own design, not source code.
- The toy sampler is our own design, not reference code from a source. Three details in it are not backed by a cited page: the exact temperature formula (score divided by temperature), the order of the top-k and top-p filters, and the way `random.choices` treats weights that do not sum to 1.
- The probability table in section 5 is hand arithmetic, not program output.
- Python attribute access (`message.stop_reason`, `message.usage`) was not seen on the quickstart page. Only the JSON field names were.
- Now covered (sections 3.11 to 3.14 and 3.16): what is inside the model, what a token ID is, how training changes the parameters, and how a turn ends. Still unverified: the cost function used for LLM pretraining (the gradient-descent source teaches a small digit classifier), and the claim that the model learns to emit the end token from formatted examples (our reading of the sources).
- Why output tokens cost more than input tokens: no page says. Anthropic's definition of prefill, decode or tokens per second was not found.
- Positional encoding in current frontier models (only the 2017 scheme is sourced), and whether any Claude model is a mixture of experts.
- Whether the Claude Messages API returns log-probabilities (the OpenAI reference was read only in part).
- The hallucination survey was read only in part and through a summarising tool. The three post-training papers were read as abstracts only. How reward hacking and sycophancy show up in Claude was not checked.
- How in-context learning works. The GPT-3 abstract shows that it works, not why.
- Hugging Face seed setting, and install commands for `transformers` and Ollama.
- Whether our toy attention code's row-by-row softmax layout matches the paper's layout. Check in the lab.
- Which Claude models still accept sampling parameters under an older API version. We did not open the migration page.
- Install steps for Hugging Face Transformers and Ollama, and a suitable small open model for a laptop.
- The running time of the 3Blue1Brown video.
