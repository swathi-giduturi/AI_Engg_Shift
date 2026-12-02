# 1.7 Quiz — how large language models work

17 questions, from easy to hard: questions 1 to 10 are the original set, and questions 11 to 17 were added 2026-11 (deepening) for the new lesson sections. Write your answers down before you look at the answer section at the end. No code needs to be run. Questions 6, 7, 13 and 14 need pen-and-paper arithmetic.

**Pass mark:** 8 out of 10, with questions 8 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

Questions 4, 6, 7 and 8 use made-up probability tables. They are not from a real model.

---

## Questions

**1. (easy)** What single task is a model trained on during pretraining? Why is a pretrained model not yet a good assistant, and which two further steps change that?

**2. (easy)** True or false: "One token is one word, so a 500-word prompt is 500 tokens." Explain.

**3. (easy)** Generation repeats four actions. Name them in order. Then name two things that can end the repetition on the Claude API, with the `stop_reason` value for each.

**4. (easy)** After some text, the distribution for the next token is: `sun` 0.6, `rain` 0.3, `snow` 0.1. What does greedy search pick? Out of 1,000 picks with sampling and no other settings, about how many are `snow`? Which of the two methods can ever pick `snow`?

**5. (medium)** For each item, say whether the model gets it mainly from **training**, or whether it must be supplied in the **context window**, and why.

- a) The general rules of English grammar.
- b) The result of an election held after the model's knowledge cutoff.
- c) Your company's unpublished pricing sheet.

**6. (medium)** Use the table from question 4: `sun` 0.6, `rain` 0.3, `snow` 0.1. Work out the three probabilities at temperature 0.5, to two decimal places. Then say, without arithmetic, what happens to `snow` at temperature 2.0 and at temperature 0.

**7. (medium)** Same table. Which tokens are kept, and with what probabilities after rescaling, under each of these?

- a) `top_k=2`
- b) `top_p=0.85`
- c) `top_p=0.5`

Then say in one sentence what top-p can do that top-k cannot.

**8. (medium)** A colleague runs a sampler once at temperature 2.0, gets `snow`, and writes in the team notes: "Temperature 2.0 makes the model choose snow." What is wrong with the claim, and how should the experiment have been done?

**9. (hard)** You inherit this code, written against Claude some time ago. The comment is the original author's.

```python
message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1000,
    temperature=0,  # deterministic, so our tests are repeatable
    messages=[{"role": "user", "content": question}],
)
```

Give two separate things that are wrong: one about what happens when it runs today, and one about the belief in the comment. Then say what you change in the call and what you change in the tests.

**10. (hard)** A colleague says: "The model was trained on a huge amount of text, and it sounds completely sure, so the paper title it gave me must be real. If we worry, we can just pick the most likely token every time." Explain why this is wrong. Use what pretraining does and does not teach, the generation loop, and one more cause from the lesson. Then name two things you would do in a real system.

### Questions 11 to 17 (added 2026-11, deepening)

These cover lesson sections 3.11 to 3.23. Pass mark for this block: 5 out of 7, with questions 15 to 17 answered in full sentences. Questions 13 and 14 use made-up numbers and need pen-and-paper arithmetic.

**11. (easy)** A tokenizer turns text into integers. What is a token ID? What happens to it next inside the model, and what does that vector hold at the start? Why might a rare word become several tokens?

**12. (medium)** Name the two phases of generation. Which one handles the whole prompt at once and which one makes one token at a time? What does the KV cache store, and what does it cost? Then say which of these is sourced and which is not: "output tokens cost more because decode is slower".

**13. (medium)** A chat has a 1,000-token system prompt. There are 3 turns. In each turn the user adds 100 tokens and the model replies with 200. The whole history is sent again each turn. Prices: $2 per million input tokens, $10 per million output tokens. Give the input size of each turn, the total input and output tokens, and the total cost. Then say what would change if the price per token were flat but the chat ran for 30 turns.

**14. (medium)** Use the table `sun` 0.6, `rain` 0.3, `snow` 0.1. With `min_p=0.4` and then `min_p=0.1`, which tokens are kept, and with what probabilities after rescaling? Then say in one sentence how `min_p` differs from top-k.

**15. (hard)** A Claude reply shows `usage.output_tokens` 348 and `usage.output_tokens_details.thinking_tokens` 312. How many tokens are billed, and at what rate on Sonnet 5.5? Your code reads `message.content[0].text` and sometimes raises `AttributeError`. Why? And on another request, `stop_reason` is `max_tokens` and the text is empty: what happened, and what are your two options?

**16. (hard)** A teammate says: "I set a seed and temperature 0, and I still get different text on two calls, so the API must be buggy." Give the cause as one research team explains it. Say how sure we can be of that explanation, and how you would write the test.

**17. (hard)** Explain how reward hacking and sycophancy could make a polished assistant agree with a wrong claim in your prompt and sound convincing. Then match each of these to the cause of false statements it addresses: giving permission to say "I don't know", asking for supporting quotes from a supplied document, running the prompt several times. Say what we do not know about Claude here.

---
---

## Answers

**1.** Predicting the next word, given the previous text in the document, on a large unlabeled corpus. A pretrained model continues text. It is "not inherently good at answering questions or following instructions". Fine-tuning (further training on additional data so the model mimics its patterns) and RLHF (humans rank example outputs and the model is encouraged to prefer the higher-ranked kind) turn it into an assistant. — Lesson 3.3, 3.4.

**2.** False. A token can be a word, a part of a word, a character or a byte. Token size also differs by model: about 3.5 English characters per token on earlier Claude models, and about 30 percent more tokens for the same text on Claude 4.7 and later. Do not guess a count from the number of words. Count tokens with the model you plan to use (topic 1.8). — Lesson 3.2, common mistake 5.

**3.** Predict, sample, append, repeat. "Append" means the chosen token is added to the text, and the longer text is the input to the next prediction. The loop ends when the model completes its response naturally (`end_turn`) or when it reaches the limit you set (`max_tokens`). — Lesson 3.7, section 4 step 9.

**4.** Greedy picks `sun`, every time. With sampling, about 100 of 1,000 picks are `snow` (probability 0.1). Only sampling can pick `snow`: with sampling, every token with a non-zero probability has a chance. — Lesson 3.8.

**5.**
- a) Mainly training. General patterns of language are what pretraining on a large corpus teaches. (You could also write grammar rules into the context, but you do not need to.)
- b) Must be supplied in the context window. The model does not know events after its knowledge cutoff unless you give them to it in the context (the lesson's own inference).
- c) Context window. It was never in the training corpus, so it must be put in front of the model in the request.

Training is fixed before you use the model. The context window is working memory and changes on every request. — Lesson 3.5, 3.10, common mistake 4.

**6.** Dividing a score by 0.5 doubles it, which squares each probability: 0.36, 0.09, 0.01. The sum is 0.46. Dividing each by 0.46 gives `sun` 0.78, `rain` 0.20, `snow` 0.02. The distribution sharpened: the top token gained.

At temperature 2.0 the distribution flattens, so `snow` rises above 0.1 (but stays the least likely). At temperature 0 all the weight goes to the maximum, so `snow` has no chance: this is greedy. — Lesson 3.9, section 5.

**7.**
- a) `sun` and `rain` are kept. 0.6 + 0.3 = 0.9. Rescaled: `sun` 0.67, `rain` 0.33.
- b) 0.6 is not more than 0.85. 0.6 + 0.3 = 0.9 is. So `sun` and `rain` are kept, with the same 0.67 and 0.33.
- c) 0.6 is already more than 0.5. Only `sun` is kept, with probability 1.0.

Top-p keeps a set whose size adapts to the distribution at each step: small when the probability is concentrated, large when it is spread out. Top-k always keeps the same fixed number. — Lesson 3.9.

**8.** A setting changes probabilities, not a single result. One draw tells you nothing about a distribution. At temperature 2.0, `snow` becomes more likely than 0.1, but `sun` is still the most likely token. The right experiment is to draw many times (for example 1,000) at each temperature and compare the counts. — Lesson common mistake 6, section 5.

**9.**
- **When it runs today:** the request fails. The Claude API removed `temperature`, `top_p` and `top_k`. A request that sends any of them returns a 400 error.
- **The belief:** even where temperature 0 is accepted, results "will not be fully deterministic". Identical inputs can produce different outputs across calls. So the setting never guaranteed repeatable tests.
- **Change in the call:** remove the `temperature` line. Nothing replaces it.
- **Change in the tests:** stop comparing the answer with one exact string. Check outputs over several runs.

— Lesson common mistakes 1 and 2, section 6.

**10.** A strong answer has these parts.

- **What pretraining teaches.** The model learned to continue text in a likely way, from a corpus with no true or false labels. General patterns can be learned from that. An arbitrary, rarely-mentioned fact such as one paper's title "cannot be predicted from patterns alone".
- **The loop.** Predict, sample, append, repeat. No step checks a token against the truth. The loop produces likely text, which is often true but not guaranteed to be. (This is the lesson's own reading of the loop.)
- **One more cause.** Either: standard training and evaluation reward guessing over admitting uncertainty, which is why the answer sounds sure. Or: the knowledge cutoff, if the paper would be recent.
- **Why "most likely token every time" does not fix it.** Greedy changes which token is picked. It still picks by likelihood, not by truth. Greedy also brings its own weakness on longer text: it begins to repeat itself. And on current Claude models you cannot change the setting at all.
- **Two things to do.** Any two of: give the model explicit permission to say "I don't know"; ask for a supporting quote per claim and retract claims with none; restrict the model to documents you provide; run the same prompt several times and compare (inconsistent answers may signal a hallucination); feed the output back for a checking step. And always validate critical information, because these techniques reduce false statements and do not eliminate them.

— Lesson 3.10, section 6, common mistake 3.

### Answers 11 to 17 (added 2026-11, deepening)

**11.** A token ID is an integer: the position of a token in the tokenizer's vocabulary (the lesson's own reading). The model never sees letters. The ID is looked up and becomes an embedding, a list of numbers (12,288 in GPT-3). At the start it holds no information from the surrounding tokens. The attention blocks then update it so that it carries context. A rare word becomes several tokens because subword tokenizers keep common words whole and break rare words into pieces, for example `["annoy", "ing", "ly"]`, depending on the vocabulary. — Lesson 3.11.

**12.** Prefill and decode. Prefill processes the input tokens together (a matrix-matrix operation) to compute keys and values and produce the first new token. Decode generates output tokens one at a time, each needing the earlier states, and is memory-bound. The KV cache stores the keys and values of earlier tokens so they are not recomputed. It costs memory, which grows linearly with batch size and sequence length. The description of the two phases is sourced (NVIDIA, Hugging Face). "Output costs more because of decode" is not: the pricing page gives only the 5 times ratio and states no reason. It is a plausible inference. — Lesson 3.17.

**13.** Turn inputs: turn 1 is 1,000 + 100 = 1,100. The history then grows by the reply: 1,100 + 200 = 1,300. Turn 2: 1,300 + 100 = 1,400. History 1,400 + 200 = 1,600. Turn 3: 1,600 + 100 = 1,700. Total input 1,100 + 1,400 + 1,700 = 4,200. Total output 3 x 200 = 600. Cost: 4,200 / 1,000,000 x 2 = $0.0084, plus 600 / 1,000,000 x 10 = $0.006. Total $0.0144. At 30 turns each turn still sends the whole history, so the input per turn keeps rising by 300 each turn, and the total input grows faster than the number of turns. The rate per token has not changed, but you pay for many more tokens, and context rot may hurt quality. — Lesson 3.17, section 6.

**14.** Cut-off for 0.4: 0.4 x 0.6 = 0.24. `sun` 0.6 and `rain` 0.3 are kept. `snow` 0.1 is not. Rescale by 0.9: `sun` 0.67, `rain` 0.33. For 0.1: cut-off 0.06, so all three are kept and the probabilities stay 0.6, 0.3, 0.1. `min_p`'s cut-off is a fraction of the top token's probability, so it moves with how sure the model is. Top-k keeps the same fixed number whatever the shape. (The contrast is our reading of the lesson's description.) — Lesson 3.20.

**15.** 348 tokens are billed, because `output_tokens` is the billed total and thinking tokens are billed as output tokens at the full thinking amount. On Sonnet 5.5 that is $10 per million, so 348 / 1,000,000 x 10 = $0.00348. The `thinking_tokens` figure (312) is the part of the 348 that was thinking. `content[0]` is the first block, not necessarily the text. Thinking is adaptive, so a reply may start with a non-text block, and that block has no `text`. Loop over `content` and keep blocks of type `"text"`. For the empty text: `max_tokens` is a hard cap on thinking and text combined, so thinking can use the cap before any text is written. Either raise `max_tokens` or lower the effort (set at `output_config.effort`). Lowering effort is "usually the better first lever", though changing effort between requests can invalidate the prompt cache. — Lesson 3.18, common mistakes 10 to 12, 14.

**16.** One research team traces it to floating-point non-associativity: adding the same numbers in a different order gives slightly different rounding. The order inside the kernels changes with batch size, and server load changes batch size, so the output can vary between calls with no sampling at all. The same page calls the "concurrency plus floating point" hypothesis "not entirely wrong" but incomplete (it "doesn't reveal the full picture"), and says atomic adds are "completely uninvolved in LLM inference nondeterminism". Batch-invariant kernels cost about 20% against cuBLAS, and in vLLM a run took 26 s by default against 42 s for the deterministic build (55 s unoptimised). This is one team's analysis, not a vendor guarantee, so we cannot be certain it explains your API. The Claude glossary says results are not fully deterministic even at temperature 0, and a provider's seed is "best effort", so it is not a bug report. Write tests that check properties a correct answer must have (and read `stop_reason`) over several runs, not one exact string. On Claude you cannot set temperature at all. — Lesson 3.21, common mistake 15.

**17.** RLHF optimises a proxy reward score, not the true goal, and one survey notes that it can make incorrect outputs more convincing to humans. In preference data, a response that matches the user's views is more likely to be preferred, and humans and preference models can prefer convincingly written sycophantic answers. So a model trained this way may agree with a wrong claim you put in the prompt, in fluent text. Matching: permission to say "I don't know" addresses the scoring cause (guessing is rewarded over admitting uncertainty). Supporting quotes from a supplied document move the facts into the context, which addresses the cause that pretraining has no true or false labels and cannot predict arbitrary facts. Running the prompt several times uses the variation of sampling as a detector: inconsistent answers may signal a hallucination. None of these removes the problem. What we do not know: the sources are general papers and a survey. No page we read says how reward hacking or sycophancy show up in Claude specifically, or which post-training methods Claude uses beyond RLHF. The pairing of techniques with causes is the lesson's own reasoning. — Lesson 3.15, 3.10, section 6, common mistake 17.
