# 10.8 Quiz — output guardrails

Ten core questions, from easy to hard, then eight added questions (11 to 18) on the deeper material. Answer on paper first. Answers and short reasons are at the end. Do not open them before you have written all eighteen.

---

**1.** Where does the PII scan on the final answer run, relative to the agent and the user?

**2.** Presidio returns a list of results. Name four fields on each result.

**3.** True or false: a system-prompt rule such as "never output SSNs" removes the need for an output scan. Give one reason.

**4.** What does "fail closed" mean for a guard, and what is the default behaviour of an Agent SDK hook when its callback throws?

**5.** A request has a `document` block with citations enabled and also sets `output_config.format`. What happens?

**6.** Your guard blocks 100 of 100 answers that contain planted PII and 3 of 25 clean answers. Give the false-block rate and what the miss rate is for the PII set.

**7.** The model returns a text block with a citation. The `cited_text` is found in your source. Is the claim therefore supported? Explain.

**8.** You lower the PII threshold from 0.6 to 0.2. What generally happens to misses and false blocks, and why does the order number "2125550147" matter here?

**9.** You want to sweep four thresholds on an eval set whose answers need a paid model call each. How do you keep the cost to one call per case?

**10.** A teammate wants to put the final-answer redaction in a `Stop` hook. Give two reasons to put it in application code instead. Then say what a grounding judge must do when it cannot tell whether a passage supports a claim, and why.

---

### Added questions (added 2026-11, deepening)

**11.** A policy-classifier call returns the text "```json {"violation": false} ```" even though the prompt said "no code fences". What should your guard do, and why? What should it do if the call ends with `stop_reason: "refusal"`?

**12.** Name two sinks where model output can do harm, according to OWASP LLM05, and the control for each.

**13.** You force a classifier's reply into a JSON schema with `additionalProperties: false`. A teammate says the reply is now safe to use anywhere. What is wrong with that?

**14.** Does Presidio detect an API key in an answer? Name one other option, and one limit it documents.

**15.** The stream delivers "536-" in one chunk and "90-4399" in the next. A per-chunk regex check passes both. How do you fix it, and how long must the held-back window be for an 11-character SSN?

**16.** Why not just use `score_threshold` in `analyze()` to set a stricter bar for `PERSON` and a looser bar for `US_SSN`? What do you do instead?

**17.** You labelled 30 claim-and-passage pairs. The judge agrees on 26. Of the 20 you labelled supported, the judge marked 2 unsupported. Give the agreement, the false-block count (written as a fraction), and say why you still need kappa.

**18.** A `Stop` hook returns `{"decision": "block", "reason": "..."}` every time. What happens, and what should the hook check?

---

## Answers

**1.** In application code, after the agent returns its final answer and before the user sees it. (A `PostToolUse` hook can scrub tool results earlier, but the final scan stays as the last line.)

**2.** Any four of: `entity_type`, `score`, `start`, `end`. (Also: the type of the list is `RecognizerResult`.)

**3.** False. OWASP says restrictions in the system prompt on returned data "may not always be honored and could be bypassed via prompt injection or other methods". Check the output in code. (Also acceptable: treat model output as untrusted, a zero-trust approach.)

**4.** Failing closed means: if the guard crashes or gets an unusable verdict, it blocks the answer and logs it. The hook default is the opposite: the action goes ahead (fails open). Setting `on_failure="block"` on the `HookMatcher` (Python SDK v0.2.177 or later) changes that.

**5.** The API returns a 400 error. Citations and structured outputs are not compatible. A separate judge request with its own format is a different request.

**6.** False-block rate: 3 / 25 = 12%. The miss rate on the PII set is 0 / 100 = 0%. The two numbers say different things: the guard is strong on leaks and costs 12% of good answers. Report both, never only the block rate.

**7.** No. The API guarantees only that the citation is a valid pointer into the provided document. No documentation page read for this lesson guarantees that the cited passage supports the claim. A valid citation is a clue. Add a model judge with an "Unknown" verdict, and calibrate it (topic 9.2) before trusting it.

**8.** Misses generally fall and false blocks generally rise, because more low-confidence findings count. The order number is a clean look-alike: a phone-like digit string in a good answer. At a low threshold it may be flagged, and that is a false block. This is why the eval set needs clean look-alikes.

**9.** Make the model call once per case, save the response (or the plain data extracted from it), and re-run the guard on the saved copies for each threshold. The PII scan is free and local, so only the model calls cost money.

**10.** Any two of: a `Stop` hook is for making the agent continue with feedback, not for rewriting the answer; `Stop` ignores `on_failure="block"`, so a failure goes ahead (fails open); hooks may not fire when the agent hits `max_turns`; application code can test the guard without an agent. For the judge: when it cannot tell, the verdict is "Unknown", and "Unknown" blocks, because the safe default is to not return a claim you cannot support. Unparseable output and exceptions block too.

Answers to the added questions (added 2026-11, deepening):

**11.** Treat it as unparseable and block (fail closed): a guard that cannot read the verdict must not let the answer through, and `json.loads` fails on the fences. You may log it and also tighten the prompt, but the parser must not depend on the model obeying. A `stop_reason` of `"refusal"` is a harmful verdict, per Anthropic's jailbreak page, so block that too.

**12.** Any two of: browser (encode output, strict Content Security Policy, to stop XSS from generated JavaScript or Markdown); database (parameterized queries or prepared statements, to stop SQL injection); shell or `exec`/`eval` (never pass output to them; allow-list values); file system (resolve the path and keep it under a base folder, to stop path traversal); email templates (escape the content).

**13.** A schema fixes the shape of the reply, not whether the string values are safe. A string field can still hold a shell command, a script or a path. Values still need validation, encoding or parameterization before they reach a sink. (Also: citations and structured output cannot be combined on one request.)

**14.** No. Presidio has no secrets entity; its `CRYPTO` entity covers only Bitcoin wallet addresses. Options: `detect-secrets` (Yelp), your own regex for your key formats, or a custom recognizer. Documented limits of `detect-secrets`: it is "not meant to be a sure-fire solution", it does not catch multi-line secrets or default passwords such as `login = "hunter2"`, and its documented API scans files, not strings.

**15.** Hold back the last `window` characters and run the check on the buffer after each chunk, so the pattern is whole when its last character arrives. 10 (the match length minus 1) is the minimum window that catches any split; 11 is recommended for an 11-character SSN so that `\b` sees its context character (that extra character only affects false positives at the edge of the buffer, not leaks). A pattern with no maximum length has no safe window, so cap it. This design is the content team's, not from an official source.

**16.** `score_threshold` is one number for every entity, and an explicit value bypasses recognizer-level thresholds. For a per-entity bar, filter the returned `RecognizerResult` list yourself by `entity_type` and `score`: a high bar for noisy `PERSON`, a low bar for checksum-backed `US_SSN` or `CREDIT_CARD`. Use `score_threshold` only as a coarse floor.

**17.** Agreement is 26/30, about 0.87. False blocks are 2 of 20. Kappa corrects for agreement by chance: with 20 of 30 labelled supported on both sides, chance alone gives about 0.56, so kappa is about 0.70. Raw agreement can look good when one class dominates. Read the four disagreements, change the prompt and re-measure on a held-out split.

**18.** The agent is forced to continue each time until the cap: after eight blocks in a row Claude Code overrides the next block and ends the turn (the count resets when Claude calls a tool). The hook should check `stop_hook_active` and only block on a condition that can be resolved, with a `reason` that tells the agent what to fix. A `Stop` hook also cannot rewrite the text, so do the final check in application code.
