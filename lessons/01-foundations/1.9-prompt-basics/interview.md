# 1.9 Interview questions — prompt basics

Nine questions an interviewer may ask for an agent engineering role (questions 6 to 9 were added 2026-11 and are at senior level). They map to JD line R3: write and maintain prompts and system instructions that produce consistent, high-quality agent behaviour. This topic supports R3. It does not cover it alone: system prompts (2.1), CLAUDE.md (3.3) and evaluation (9.1) build on it.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my bug-triage prompt I ..." is stronger than a general statement. Quote only numbers you measured yourself.

---

## Question 1 — Here is a prompt: "Summarise this customer email." How would you improve it?

*The interviewer wants to see a method, not a rewritten sentence.*

**A strong answer contains**

- A question back first: what is the summary for, who or what reads it, and what does a good one look like? You cannot improve a prompt without success criteria.
- **Clear instructions:** say exactly what to produce, as numbered steps if completeness matters. Ask explicitly for anything beyond the bare task.
- **Context:** say why. For example, the summary is read by a support agent who has 10 seconds. A reason lets the model handle cases the rules did not name. A one-sentence role in the system prompt.
- **Examples:** 3 to 5, relevant, diverse, in `<example>` tags inside `<examples>`.
- **Format:** the exact shape, stated as what to do, not what to avoid.
- XML tags to keep instructions, context, examples and the email apart.
- The colleague test as a quick check before spending any money.
- Then a test: the same emails, several runs, with the old and the new prompt, compared as rates.

**A common weak answer**

"I would make it more detailed and add 'be concise and accurate'." This adds adjectives, not information. It names no reader, no format and no example, and it never says how the candidate would know the new prompt is better.

---

## Question 2 — You changed a prompt. How do you show the change made the output more consistent?

**A strong answer contains**

- One run proves little, because the model samples each token and the output varies from run to run.
- A fixed set of inputs like the real ones, including edge cases. Each input run several times with each prompt version.
- The same model and the same inputs for both versions, so that the prompt is the only thing that differs. One change at a time when you want to know which edit helped.
- A code check per output, written from the success criteria before the prompt was edited.
- Two rates: the share of outputs that pass the check, and agreement (for each input, how many runs gave the most common output).
- What the rates do not show: correctness. For that you need an expected answer per input and an exact-match grader.
- Raw outputs saved with the version name and the model ID. A log of version, date, model ID and results.
- Honesty about size: a few dozen outputs can show a large difference, not a small one. The docs prefer many automatically graded cases to a few hand-graded ones.
- A real number from your own work, with the model it was measured on.

**A common weak answer**

"I ran it a few times and it looked much better." This is the lesson's first common mistake. There is no fixed input set, no check and no number, and nothing another person could re-check.

---

## Question 3 — On current Claude models you cannot set temperature. How do you get consistent output?

**A strong answer contains**

- The fact, stated precisely: `temperature`, `top_p` and `top_k` are not supported on Claude 4.7 and later models, or on any model from API version `2026-10-21`. A request that sets them returns a 400 error. The docs say to leave them out and guide behaviour with the prompt.
- Prefill is gone too. The messages page says it is accepted on Claude 4.5 and earlier and returns a 400 error on all other models (the increase-consistency page says "not supported on Claude 4.6 and later"). The conversation must end with a user message.
- So the prompt is the main lever: an exact format, examples (the docs call them more effective than abstract instructions), context with reasons, and a role.
- When the reply must match a JSON schema every time, use Structured Outputs. That is an API guarantee. A prompt only steers.
- Code still checks the reply: read text blocks by type, treat `stop_reason` `"max_tokens"` as failed, validate before use.
- Variation between runs is normal, so consistency is measured over repeated runs. It is not assumed.
- A candidate who also says "a prompt tuned on one model must be re-tested on another" shows they know prompts date.

**A common weak answer**

"Set temperature to 0." This was common advice for older models and now returns an error. A second weak answer is "write a stricter prompt in capital letters": it gives rules with no reasons and no measurement.

---

## Question 4 — A service parses the model's reply and fails on about one request in twenty. The prompt already says "reply with the label only". What do you do?

**A strong answer contains**

- Look at the evidence first: the raw replies for the failing requests, and their `stop_reason`. If raw outputs are not saved, start saving them. Without them you are guessing.
- Sort the failures by kind, because each has a different fix:
  - The reply was cut off (`stop_reason` is `"max_tokens"`). Thinking tokens count toward `max_tokens`. Leave more room, and treat a cut-off reply as failed.
  - The code reads `content[0].text` and the first block was a `thinking` block. Read by block type.
  - The reply has extra text: a sentence, or tags copied from the examples. This one is a prompt problem.
- For the prompt problem: say who reads the reply and why extra words break it, state the format as what to do, and check the examples for a pattern the model is copying.
- Change one thing, re-run the fixed test set, and compare rates.
- The code must still validate, because an instruction does not guarantee how a reply starts. If a guarantee is needed, use Structured Outputs.
- A decision on what the service does with a reply that fails validation: it must not act on it.

**A common weak answer**

"Add 'IMPORTANT: ONLY the label!!!' to the prompt." This treats every failure as a prompt problem, when two of the three likely causes are in the code. It adds emphasis where a reason is needed. And it ships with no test.

---

## Question 5 — When is prompt engineering the wrong tool, and what does a clearer prompt cost?

**A strong answer contains**

- **No criteria, no test:** if you cannot say what a passing output is, you have nothing to engineer toward. Get the criteria and the test first.
- **Not a prompt problem:** the docs say not every failing test is best solved by prompt engineering. Latency and cost can sometimes be improved more easily by choosing a different model, and then the tests are re-run on that model.
- **A guarantee is needed:** use Structured Outputs for schema conformance, and validate in code.
- **One prompt doing several jobs:** split it into a chain of smaller prompts, at the price of more calls.
- **The cost of clarity:** a clear prompt is much longer than a vague one and is sent on every call, so input tokens rise. Measure both with `count_tokens` and report the cost next to the gain.
- **The cost of change:** do not rewrite a working prompt without a failing test to justify it. Every change needs a re-run of the test.
- **Prompts date:** a result holds for the model it was measured on.

**A common weak answer**

"Prompt engineering always helps, you just keep iterating until it works." This shows no stopping rule, no sense of cost, and no knowledge of the alternatives. An interviewer hears someone who will spend a week tuning a prompt when a schema, a different model or a code check was the fix.

---

## Question 6 — Your ticket router reads text written by customers. How do you protect it from prompt injection? (added 2026-11, senior)

**A strong answer contains**

- The threat model, named precisely: this is third-party content, so it is the indirect case. The user may be harmless and the text still hostile. The direct case, where the user is the adversary, needs its own measures.
- Tags organise, they do not protect. Text inside tags can contain the closing tag and add its own "instructions". Say so before listing fixes.
- The docs' layers: untrusted content in `tool_result` blocks, not in `system` or plain user text; say what the content is and where it came from; an untrusted-content policy in the system prompt; JSON-encode the content (and note that a closing tag text is still inside the JSON string, so it is one layer); do not put your own instructions in the tool result, send them in a `user` turn after it.
- Beyond the prompt: least privilege (the router's output can only file a ticket, nothing destructive), a cheap screening call on tool output with a refusal counted as a positive verdict, red-teaming with hostile documents, monitoring outputs for signs of success.
- Honest limits: the docs say Claude is resilient, not immune, and give no success rate for a policy sentence. The candidate measures their own prompt: a hostile row, N runs, count of obeyed and of cut-off replies, an interval, and the caveat that one string is one attack.
- Says what is weaker in their own test (for example the text sat in a plain user turn).

**A common weak answer**

"Wrap the ticket in XML tags and tell the model to ignore instructions in it." This treats a structural aid as a security boundary, names no other layer, has no test, and treats the system prompt as a guarantee. A second weak answer is "use a blocklist of phrases like 'ignore previous instructions'". Input validation against known patterns is one of the docs' direct-attack measures, but it is easy to get around and is never the only layer.

---

## Question 7 — A prompt change moved your pass rate from 80% to 88% over 25 runs. Your PM wants to ship. What do you say? (added 2026-11, senior)

**A strong answer contains**

- Counts first: 20 of 25 against 22 of 25. A gap of two outputs.
- An interval: the quick normal approximation gives about plus or minus 0.16 at 80%, so 25 outputs cannot separate 80% from 90%. It fails near 0% and 100%. A better small-sample interval exists, and the candidate does not need to quote it, but should say the quick one is not safe at the edges.
- The unit is the input, not the run. 25 runs from 5 tickets are clustered, so the true sample is closer to 5. A paired comparison on the same inputs removes input difficulty. The mean of the per-input differences plus or minus 1.96 standard errors is the form Anthropic's post uses.
- If the interval includes 0, the honest statement is "not shown", not "no difference".
- What would help: more inputs (more than more runs), the same model and the same thinking settings for both versions, one change at a time, a held-out set not used to write the examples, and a correctness check as well as consistency.
- Cost and risk side by side: tokens added, and whether a regression on one input type matters more than the average gain.
- A decision rule agreed before the test (for example "ship if the paired interval is above 0 and no input type regresses").

**A common weak answer**

"88 is higher than 80, so it is better, ship it." This is the lesson's first and twentieth mistakes together: a single comparison, no counts, no interval, no thought about what a run is. A second weak answer is "run it 1000 times on the same 5 tickets". That narrows nothing about ticket difficulty: it measures those 5 tickets very precisely.

---

## Question 8 — The team wants to cut cost and latency by making the model think less, and also wants consistent output. How do you approach it? (added 2026-11, senior)

**A strong answer contains**

- The mechanics: adaptive thinking (`thinking: {type: "adaptive"}`), effort in `output_config.effort` with levels `max`, `xhigh`, `high`, `medium`, `low`. Effort is soft guidance. No level guarantees a thinking block. Which levels exist varies by model.
- Cost: thinking tokens are billed as output tokens. `max_tokens` caps thinking plus text together, so too low a value truncates replies. Read `usage.output_tokens_details.thinking_tokens`.
- Order of steering: set effort first, add prompt guidance only if the behaviour still does not match. On Sonnet 5.5, system-prompt wording to think less does not reliably reduce thinking, so lower the effort.
- Measure, do not assume: with and without the change, count how often thinking appears, output tokens, latency and quality on the real task. Steering to think less might reduce quality on tasks that benefit from reasoning.
- For consistency tests: the same `thinking` and `effort` for both prompt versions, recorded per run. Otherwise a change in thinking can explain a gap.
- Side effects: changing effort between requests can invalidate prompt-cache breakpoints.
- Not every cost problem is a prompt problem: a smaller model may do the job, and the tests are re-run on it.
- Candidates who say what they could not verify (per-model availability of each level) show good habits.

**A common weak answer**

"Tell it to be brief and not think too much." This confuses visible length with thinking, skips the effort setting, measures nothing, and ignores that thinking tokens are billed as output. Another weak answer is "set `budget_tokens`". On Claude 4.7 and later that field returns a 400 error.

---

## Question 9 — How do you run prompts as a maintained asset in a team: versioning, conflicting rules, tool descriptions and tools like the Console prompt improver? (added 2026-11, senior)

**A strong answer contains**

- Prompts as code: each prompt in a file or constant with a version string and date, placeholders filled by a template function, brace-escaping handled, the version logged with every run, changes reviewed as diffs. The docs show `{{PLACEHOLDER}}`-style samples but no versioning practice, so the candidate calls this team practice.
- A fixed test set and the harness from this lesson run on every prompt or model change. Prompts date, so a model change triggers a re-run. Do not rewrite a working prompt without a failing test.
- Instruction ownership: standing rules in the top-level `system` field (Operator trust), request text in the user turn. A system instruction beats a conflicting user message. Later system messages beat earlier ones. For two conflicts inside one prompt the docs give no rule, so: one rule per topic, state priority outright, and a test row for the conflict.
- Tool descriptions are prompts: the API builds a system prompt from tool definitions, so they cost input tokens. Detailed descriptions (3 to 4 sentences at least: what, when and when not, parameters, caveats), consolidated and namespaced tools, valid `input_examples`, and no parameter that asks for step-by-step reasoning. The same repeated-runs harness is used on two versions of a description.
- The prompt improver: a Console tool, a starting point not a substitute. The only source read is a 2024 post about Claude 3-era behaviour, and it adds a prefilled assistant message that current models reject, so it is removed. Compare the improved prompt with the original on the same inputs.
- Where a guarantee is needed: Structured Outputs, with its schema limits, plus code validation.
- Says plainly what is verified and what is advice.

**A common weak answer**

"We keep the best prompt in a shared doc and tweak it when something breaks." There is no version, no test, no log and no way to tell which text produced which behaviour. A second weak answer is "run it through the prompt improver and ship the result". That gives up the test, and may paste a prefill that now returns a 400 error.

---

## After you answer

For each question, mark yourself against the "strong answer" list. If you missed more than two points, re-read the matching lesson section, then answer again the next day without notes. Record the misses as revision items.
