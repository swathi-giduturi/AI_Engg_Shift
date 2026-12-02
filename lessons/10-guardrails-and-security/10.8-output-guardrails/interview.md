# 10.8 Interview questions — output guardrails

Five core questions, plus four senior-level questions added 2026-11 (deepening, questions 6 to 9), an interviewer may ask for an agent engineering role. They map to JD lines R5 (guardrails for agents), R10 (reliable, evaluated agent behaviour) and P4 (application security background).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my guard, at threshold 0.2 I saw ..." is stronger than a general statement.

---

## Question 1 — Why check the agent's output in code if the system prompt already forbids leaking data?

**A strong answer contains**

- Model output is untrusted, as any other user's input is (OWASP LLM05: zero-trust approach). It is checked before it leaves the system.
- Prompt rules can be bypassed by prompt injection or other methods (OWASP LLM02). A code check does not depend on the model obeying.
- The check runs in application code on the final answer, after the agent returns and before the user sees it.
- It is a second line of defence. The first is least privilege: keep sensitive data out of the agent's reach (topic 10.3).
- A limit: regex and NER checks are heuristics, not compliance proof.

**A common weak answer**

"Because the model might ignore the prompt." This is true but stops there. It names no place in the flow, no second line of defence and no limit of the check.

---

## Question 2 — You added a PII guard and it blocks every leak in testing. Is it ready?

**A strong answer contains**

- Not yet. The other half is false blocks: good answers wrongly blocked. Ask for the false-block rate and the miss rate, not only the block rate.
- The eval set needs clean look-alikes (order numbers that look like phone numbers, company names that look like a person), not only planted leaks. Without them the false-block rate is 0 by construction.
- The threshold trade-off: lower means fewer misses and more false blocks. Show a sweep and say which point you picked and why.
- Redact versus block per entity. Redaction usually causes fewer false blocks, but can change meaning.
- `PERSON` and `LOCATION` are heuristics ("custom logic and context"), so expect mistakes on them.
- Use your own numbers from the sweep.

**A common weak answer**

"Yes, it caught 100% of the leaks." This never looks at the good answers. A guard that blocks everything also catches 100%.

---

## Question 3 — The agent's answer has a citation and the cited text really is in the source document, but the claim is wrong. How can that happen, and what do you do?

**A strong answer contains**

- The Citations API guarantees valid pointers into the provided document, because the API extracts `cited_text` itself. It does not say that the passage supports the claim.
- Cheap code checks come first: does each factual claim have a citation (the API does not guarantee that), and is `cited_text` in the source.
- Then a model judge asks whether the passage supports the claim, with "Unknown" as an allowed answer. Unknown and unparseable output block.
- The judge is non-deterministic, so calibrate it against your own labels first (topic 9.2, Cohen's kappa), and then scale. Use a small model only if calibration shows it is accurate enough.
- Run the judge only when cheaper checks pass, for cost. Cap calls and retries.
- Also: allow "I don't know" and handle it so it is not a false block.

**A common weak answer**

"I'd check that there's a citation." This treats a valid pointer as proof. It does not add a support check, and has no plan for the judge's own errors.

---

## Question 4 — What should happen when the guard itself crashes, or the judge returns something you cannot parse?

**A strong answer contains**

- Fail closed: block, show a fallback message, log the event.
- The contrast: an Agent SDK hook fails open by default (the action goes ahead if the callback throws). `on_failure="block"` fixes this on hooks (Python SDK v0.2.177 or later), but `Stop` ignores it, so the final check belongs in application code.
- A timed-out `PostToolUse` hook keeps the tool result, and hooks may not fire at `max_turns`. These are more reasons for a last check in your own code.
- A retry path with a hard limit, feedback built from check names only, and a fallback after the limit.
- Do not log the exception message or the answer; log the exception type and the verdict.

**A common weak answer**

"I wrapped it in try/except." It does not say what the `except` returns. If it returns the answer, the guard fails open, and a crash is a bypass.

---

## Question 5 — What do you log, and what do you never log, from an output guard? How does cost come into it?

**A strong answer contains**

- Log: check name, verdict, score, counts. This feeds monitoring and audit (10.7): OWASP says to log model outputs and watch for unusual patterns, and Anthropic advises continuous monitoring and responding to repeat offenders.
- Never log: the matched PII or the raw answer. Otherwise the guard creates a new leak in a longer-lived place.
- Cost: the PII scan is free and local. A judge is a paid call on every guarded answer. Order checks cheap to expensive, cap calls per run, save responses and re-run the guard on saved copies when sweeping thresholds, and start the eval on a small sample.
- Set a spending cap in the Console if one is available (the course brief did not verify that).
- The state of the evidence: this is a learning prototype with synthetic data; model-based judges are an emerging pattern.

**A common weak answer**

"I log everything so I can debug it." This puts raw PII in the logs. A second weak answer ignores cost and calls the judge on every answer, once per threshold.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Your agent's answers are rendered as Markdown in a web app and some of its output feeds a database query. Walk me through how you handle that output.

**A strong answer contains**

- Treat the model as any other user (OWASP LLM05, zero trust). The output is untrusted at each sink, even when it came from a JSON schema: a schema fixes shape, not whether a string is safe.
- Name sink by sink: encode for the browser (HTML encoding, strict Content Security Policy); parameterized queries or prepared statements for SQL, never string building or hand-written escaping; resolve file paths and keep them under a base folder; never `eval` or pass output to a shell.
- Markdown image and link exfiltration: an image or link URL can carry data to another host. Community-documented, not in the OWASP pages. A design: scan `![..](url)` and `[..](url)`, allow-list the host, block long query strings, never auto-fetch a model-produced URL. Say what that check misses (bare URLs, other link syntaxes) and put those in the eval set.
- Generated code may reference hallucinated packages (OWASP scenario 6).
- Log outputs and watch for unusual patterns. Let the checks raise and block, so a failure is never a pass.
- Use a result from your own work: for example the lab step where a long link on an allowed host was still flagged.

**A common weak answer**

"I sanitize the output." It names no sink, no control, and does not say what is blocked and what is encoded. It also trusts a JSON schema as if it made values safe.

---

## Question 7 — Product wants answers streamed token by token, and the bot can leak SSNs. Design the guard.

**A strong answer contains**

- State the facts first: chunks arrive as `text_delta` before the final `stop_reason` is known, a refusal is a normal 200 with `stop_reason: "refusal"`, and errors can arrive inside the stream. No official source read gives a recipe for holding back streamed text, so say the options are your own design.
- Three options: do not stream and check the final message (no partial leak, slower first token); buffer (hold back a window, check, release); stream then retract (fastest, but the user may already have seen the leak, so only for low-risk checks such as tone).
- Pick by the cost of one leaked token. For SSNs, use the first or second.
- For the buffer: the window must be at least the longest possible match, plus one context character, because a pattern can span chunks. A pattern with no maximum length needs a cap. State the cost: a small delay and a buffer.
- A broken stream or a `max_tokens` stop is part of the verdict, not a pass. Check `stop_reason` before the output checks. Run a final full-text check.
- Measure: add split-pattern cases to the eval set, and report time to first token.

**A common weak answer**

"Check each chunk as it arrives." A pattern split across chunks gets through, and the check cannot see the stop reason. Another weak answer says streaming and guardrails cannot work together, with no options.

---

## Question 8 — You must pick between hand-built guardrails and a framework or managed service. How do you decide, and how do you prove the choice works?

**A strong answer contains**

- Hand-built checks teach the mechanism and fit a small agent. A framework or managed service saves work, but adds a dependency, a cost and a vendor category list.
- Check maintenance status first, with evidence: in the pages read, LLM Guard is archived, Guardrails AI hosted inferencing had a planned cutoff of August 25, 2026, and Azure groundedness detection is a preview that retires on April 30, 2027. Check language coverage too (Azure groundedness is English only).
- Know the shapes: NeMo input, retrieval, dialog, execution and output rails; Bedrock denied topics (`BLOCK` or `NONE`, where `NONE` is a detect-only dry run); Llama Guard as a self-hosted classifier with categories S1 to S14.
- Whatever you pick, run it on your own eval set and report false-block and miss rates, per layer and end to end. A vendor's default thresholds are not tuned for your data, and a "protected" label is not a measurement.
- Say what you could not verify (for example NeMo config keys or Bedrock grounding parameters) instead of guessing.
- Run a new guard in detect-only mode first, then switch it on.

**A common weak answer**

"Use a framework, they are tested." It never checks maintenance status, never measures on your data, and treats the vendor's category list as the policy.

---

## Question 9 — Someone proposes putting an API key and a spending limit in the system prompt, with "never reveal this" next to them. Respond, and describe what you would build instead.

**A strong answer contains**

- OWASP LLM07: the system prompt should not be considered a secret, nor used as a security control. The risk is the sensitive data in the prompt and handing authorization to the model. Attackers can infer guardrails by probing.
- Fix the design: no credentials in the prompt; enforce limits and authorization deterministically outside the model; least privilege (10.3).
- Add detection as a second line: output screening for leaks (regex, keyword, or a prompted classifier), a canary token planted in the prompt (own design: a hit means block and alert), eval cases that ask the agent to repeat its instructions, and an n-gram overlap check. Say these miss paraphrases.
- Anthropic's own advice: try monitoring first (output screening, post-processing); leak-resistance prompt tricks only when necessary, because they can degrade performance; no method is foolproof.
- Presidio has no secrets entity; use a tool such as `detect-secrets` (file scanning is its documented API, and it does not catch multi-line secrets) or your own patterns per key format.
- Measure: false blocks on clean answers that happen to share wording with the prompt.

**A common weak answer**

"Tell the model very firmly not to reveal it." That is the control OWASP says not to rely on. It also leaves the key in a place the model can read and repeat.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
