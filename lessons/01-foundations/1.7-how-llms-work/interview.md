# 1.7 Interview questions — how large language models work

Five questions an interviewer may ask for an agent engineering role. They support JD line R1 (design and develop agents and multi-agent workflows on Claude). This topic does not cover R1 alone. It is the ground the later topics stand on.

Questions 1 to 5 are the original set. Questions 6 to 9 were added 2026-11 (deepening) at senior level: they ask for mechanism, trade-offs and honest limits, not definitions.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my toy generator I ..." is stronger than a general statement.

---

## Question 1 — Walk me through what happens between sending a prompt and getting an answer

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- The text is split into tokens before the model processes it. Tokens are not words: they can be words, parts of words, characters or bytes.
- The model produces a raw score for every token in its vocabulary. Softmax turns the scores into a probability distribution over the next token.
- One token is picked from that distribution: the most likely one (greedy), or a weighted random pick (sampling).
- The picked token is appended to the text, and the longer text is the input to the next prediction. Predict, sample, append, repeat.
- The loop ends when the model finishes naturally or hits the output cap. On the Claude API you read which one from `stop_reason`: `end_turn` or `max_tokens`.
- A drawn loop, with the arrow going from "append" back to the model.
- An honest limit: "I am treating the inside of the model as a box. I can explain what goes in and what comes out."

**A common weak answer**

"The model reads the question, understands it and writes the answer." This describes a person, not the mechanism. It has no tokens, no distribution and no loop. An interviewer cannot tell from it whether you could explain why two runs differ, or why an answer was cut off.

---

## Question 2 — Why do language models state things that are false, and what do you do about it in a system you build?

**A strong answer contains**

- The cause from training: pretraining is next-word prediction on unlabeled text. The model sees fluent examples, with no true or false labels. Arbitrary, rarely-mentioned facts cannot be predicted from patterns alone.
- The cause from scoring: standard training and evaluation reward guessing over admitting uncertainty, so a guess, which can sound sure, is what the model learned to give. The result is a plausible but false statement.
- OpenAI gives two causes (no true or false labels in training, and guessing rewarded over admitting uncertainty). A third comes from how models are released: a knowledge cutoff. "The model does not know later events unless you give them to it" is the lesson's own inference, not a sourced claim.
- The mechanism: the generation loop produces likely text, and no step in it checks a token against the truth.
- What to do: allow "I don't know"; ground answers in supplied documents and ask for supporting quotes; restrict the model to the provided material; run the prompt several times and compare; add a checking step.
- The limit, said out loud: these reduce hallucination and do not eliminate it, so critical information is validated, especially for high-stakes decisions.

**A common weak answer**

"The model hallucinates when its training data is bad, so you fix it with better prompts or a lower temperature." This blames the data alone and misses that false statements come from how the model was trained and how it generates. It promises a fix where only a reduction exists. On current Claude models the temperature cannot be set at all.

---

## Question 3 — What do temperature, top-k and top-p do? Which of them would you set on Claude today?

**A strong answer contains**

- All three change the distribution before the pick. None changes the model.
- Temperature reshapes the whole distribution. Low sharpens it towards the most likely token, and as it approaches zero it becomes greedy decoding. High flattens it, so rare tokens gain.
- Top-k keeps the K most likely tokens and redistributes the probability among them. K is fixed whether the model is sure or unsure.
- Top-p keeps the smallest set of tokens whose cumulative probability exceeds p, so the size of the set adapts at each step.
- A concrete number from your own work, for example: "with 0.5, 0.3, 0.15 and 0.05, temperature 0.5 moves the top token to about 0.685".
- On Claude today: none. The API removed `temperature`, `top_p` and `top_k`, and a request that sends one returns a 400 error. The knowledge still applies to open models, other providers and older Claude code you may have to read or migrate.
- What you still control on Claude: `max_tokens`, which caps the length and does not change which tokens are picked.

**A common weak answer**

"Temperature is the creativity setting. Zero means deterministic and one means creative. I'd use zero for anything factual." This is a slogan with no mechanism behind it. It is wrong that zero means fully deterministic. It shows no awareness that the setting is gone from the current Claude API. A candidate who says this would ship code that fails with a 400 error.

---

## Question 4 — A test of your agent passes on some runs and fails on others, with the same input. Why can that happen, and how do you test a system like this?

**A strong answer contains**

- Output is produced by sampling from a distribution, so the same input can give different wording, and sometimes different content.
- Even at temperature 0, results are not fully deterministic. Identical inputs can produce different outputs across API calls.
- So a test that compares the answer with one exact string is checking luck.
- What to do: check the properties a correct answer must have, not its exact wording, and check over repeated runs, not one.
- Read `stop_reason` too. Some "failures" are answers cut off by `max_tokens`, not wrong answers.
- A sign of judgement: repeated runs cost more calls, so you choose how many runs the decision is worth.
- A link to hallucination: disagreement between repeated runs is itself a signal that an answer may be invented.

**A common weak answer**

"Set the temperature to zero, or set a seed, so the output is always the same." On current Claude models the temperature cannot be set. Where it can, zero still does not guarantee identical output. The answer tries to remove the variation where it should design the test around it.

---

## Question 5 — What is the difference between what a model knows from training and what is in its context window? Why does it matter for design?

**A strong answer contains**

- Training is what the model absorbed from its training corpus. It was fixed before you used the model, and it stops at a knowledge cutoff.
- The context window is the text the model can look back on while it generates: your prompt and what it has written so far. It is working memory, and it changes on every request.
- Design consequences: anything after the cutoff, and anything private to your organisation, must be put into the context. The model will not have it otherwise, and it may produce a likely-sounding answer in its place.
- A link to hallucination control: restricting the model to documents you supply, and asking for quotes from them, moves the facts out of training and into the context.
- You cannot change the training side yourself on Claude: the Claude API does not currently offer fine-tuning. So the context is the lever you have.
- An example from your own work, such as a made-up fact the model could answer only after you placed it in the prompt.

**A common weak answer**

"The model was trained on the internet, so it already knows most things. For anything missing we can retrain it." This treats training as complete and current, and ignores the cutoff. It also proposes a fix that the Claude API does not offer. It misses the practical point: what you put in the context is what you control.

---

## Question 6 (added 2026-11, deepening, senior) — Your agent resends a growing history and the bill and latency are climbing. Walk me through why, and what you would do

**A strong answer contains**

- Input and output are separate costs. Generation has two phases: prefill processes all input tokens together, and decode produces output tokens one at a time, reusing stored keys and values from the KV cache. (NVIDIA and Hugging Face describe the phases.)
- The cause of growth: each turn's input is all previous turns plus the new message, and the reply becomes part of the next input. Tool results, documents, tool definitions and thinking output count too. A small worked example from your own numbers, such as five turns where turn 5 sends about four times the input of turn 1 although the user typed the same amount.
- The price per token is flat on most current Claude models (the exception named in the lesson is Haiku 5.5 above 100,000 tokens), so the growth is in tokens sent, not in the rate.
- Latency: more input tokens means a slower response, and time to first token matters most when you stream.
- Quality: attention is quadratic in context size (the pattern is the square of the context), memory for the KV cache grows linearly with length, and accuracy and recall degrade as tokens grow (context rot). A bigger window does not mean the model uses all of it well.
- Levers, cheapest first: send less and send the relevant part; use prompt caching (cache reads cost 0.05 times base input on Sonnet 5.5, but are not free, and changing settings such as effort can invalidate the cache); lower effort before switching models; build an evaluation set before deciding.
- Honest limits: "output costs more than input because of how decode works" is a plausible reading, not a stated reason. The lesson found no source for it. Attention cost shown as entries in a grid is not a measured bill.

**A common weak answer**

"Use a model with a bigger context window and the cost will not matter, because the price per token is the same." This confuses a flat rate with a flat bill, ignores that history is resent every turn, and ignores context rot and latency. It also offers no levers and no way to measure.

---

## Question 7 (added 2026-11, deepening, senior) — How does a next-token predictor become an assistant, and how can that training itself cause confident wrong answers?

**A strong answer contains**

- Pretraining: next-token prediction on a large unlabeled corpus, with no true or false labels.
- Post-training: supervised fine-tuning on demonstrations, then human rankings train a reward signal, then reinforcement learning from human feedback (the InstructGPT pipeline; its model with 1.3B parameters was preferred over the 175B GPT-3, yet it "still makes simple mistakes"). Relatives: Constitutional AI uses a list of principles and AI judgements instead of human labels (RLAIF), and DPO replaces the reward model and reinforcement learning with a simple classification loss on preference data. Say that you know which vendor uses which method only where a source states it. For Claude, the glossary states RLHF.
- Failure modes created by the method: reward hacking (optimising a proxy reward, with the survey note that RLHF can make incorrect outputs more convincing to humans) and sycophancy (preference data favours responses that match the user's views, and humans and preference models can prefer convincing sycophantic answers).
- Chat models are still next-token continuers: the messages become one token sequence with control tokens, and a turn ends when the model emits an end token. That the model learns to emit it from formatted examples is a reading of the sources, not a quote.
- What you do about it: ask neutrally, ask for evidence and quotes, ground in supplied documents, check. Link each technique to a cause (permission to say "I don't know" to guessing being rewarded; quotes and supplied documents to the lack of truth labels; best-of-N to variation). Retrieval puts a source in the context, but the RAG paper's abstract does not claim it removes hallucination.
- Honest limits: we read only the abstracts of the method papers and no source says how these effects appear in Claude specifically.

**A common weak answer**

"It is trained on the internet and then humans teach it to be helpful, so it is mostly right." This skips the proxy-reward problem, skips sycophancy, and treats helpfulness training as truth training. It cannot explain why a polished model agrees with a wrong premise in your prompt.

---

## Question 8 (added 2026-11, deepening, senior) — You set temperature 0 (or a seed) and two identical calls still differ. What is going on, and how do you design for it?

**A strong answer contains**

- Start with what is documented: the Claude glossary says even at temperature 0 results are not fully deterministic, for Anthropic and for third-party cloud providers. On current Claude models you cannot set temperature at all, because a request that sends it returns a 400 error.
- A mechanism, attributed: one research team traces it to floating-point non-associativity (a different order of additions gives different rounding) combined with a lack of batch invariance: kernels change their reduction order with batch size, and server load changes batch size. The same page calls the "concurrency plus floating point" hypothesis "not entirely wrong" but incomplete, says atomic adds are "completely uninvolved in LLM inference nondeterminism", and reports that batch-invariant kernels cost about 20% against cuBLAS (vLLM: 26 s by default, 42 s deterministic, 55 s unoptimised). This is one team's analysis, not a vendor guarantee. A good candidate says that.
- A cheap demonstration from your own lab: `(0.1 + 0.2) + 0.3` is not equal to `0.1 + (0.2 + 0.3)` in Python. This shows the arithmetic, not the server.
- Seeds: a provider's seed (for example OpenAI's, labelled Beta) is "best effort" and "determinism is not guaranteed". Local runners such as Ollama expose a seed. The lesson found no Hugging Face seed description.
- Design: test properties of an answer over several runs, read `stop_reason` so you can tell truncation from wrongness, and use disagreement between runs as a signal. Choose the number of runs by what the decision is worth, because runs cost money.

**A common weak answer**

"Temperature 0 should be deterministic, so it is a bug in the API. Set a seed." This assumes a guarantee the sources do not give, proposes a setting that does not exist on current Claude models, and tries to remove the variation instead of designing the test around it.

---

## Question 9 (added 2026-11, deepening, senior) — A reasoning call is too slow and too expensive. What do you change, in what order, and what can go wrong in your code?

**A strong answer contains**

- Thinking is adaptive: the model decides whether to think and how much, so a reply may have no thinking block, or a non-text block first. Code must loop over `content` and use blocks of type `"text"`, never `content[0]`.
- Thinking tokens are billed as output tokens at the full thinking amount, and `usage.output_tokens` is the billed total. `usage.output_tokens_details.thinking_tokens` shows the thinking part. Compare it with `output_tokens` to see where the money goes.
- Controls: effort is set at `output_config.effort`, not inside the `thinking` object, with levels `max`, `xhigh`, `high`, `medium` and `low`; it is soft guidance. You do not set a thinking budget. `max_tokens` is the hard cap on thinking plus text, so a small cap can leave you with empty text and `stop_reason` `max_tokens`. Then raise the cap or lower effort.
- Order: lower effort first ("usually the better first lever" than prompt wording, which did not reliably cut thinking on Sonnet 5.5 and Haiku 5.5), then consider a cheaper model such as Haiku 5.5 at low effort, but decide with your own evaluation set. Tuning effort is often a better lever than switching models.
- Side effects: changing effort between requests can invalidate the prompt cache, so keep it steady inside a cached conversation. Earlier thinking blocks stay in context and are billed as input on the listed models.
- Honest limits: "better answers on hard tasks cost more" is not stated by the sources we read, so you measure it. Python attribute access for the thinking fields was not run by the content team, so you check it against the current docs.

**A common weak answer**

"Tell the model in the prompt to think less, and bump `max_tokens` so it never gets cut off." Prompt wording did not reliably reduce thinking on the models named, a bigger cap does not reduce cost, and the answer never mentions reading the thinking tokens, the cache effect, or measuring on an evaluation set.
