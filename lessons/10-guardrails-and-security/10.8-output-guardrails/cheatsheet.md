# 10.8 Output guardrails: PII, grounding and policy checks — Cheat sheet

**What it is:** code that inspects the agent's final answer before the user sees it, and passes, redacts or blocks it (PII scan, grounding checks, policy screen), then measures false blocks.

**Maturity:** Established = pattern-based PII detection/redaction, treating model output as untrusted. Emerging = model-based grounding/policy judges, Citations as a grounding signal, Agent SDK hook details (0.x line). Presidio `PERSON`/`LOCATION` = heuristic, not a guarantee.
**Status of code:** all code is a **learning prototype**, "Not run by the content team" — you run and verify it in the lab. Synthetic data only. Not compliance proof (topic 15.3).

---

## 1. Key terms

| Term | Meaning |
|---|---|
| Output guardrail | Code that checks the answer before the user sees it: pass, change or block |
| PII / PII leak | Personal data (email, phone, SSN) / answer contains PII it should not |
| Redact | Replace PII (e.g. `<PHONE_NUMBER>`) and still return the answer |
| Block | Do not return the answer; show a fallback message |
| Grounded | Claims are supported by the source documents given to the model |
| Citations API | Returns pointers from answer text to source text (`citations.enabled`) |
| Grounding judge | Model call asking "does this passage support this claim?" Verdicts: `supported` / `unsupported` / `Unknown` |
| Policy check | Test of the answer against a rule, e.g. harmlessness screen (`is_harmful`) |
| False block | Good answer wrongly blocked (false positive of the guard) |
| Miss | Bad answer let through (false negative) |
| Fail closed / open | Guard crash blocks + logs / guard crash lets the answer through |
| Threshold | Min Presidio `score` to count a finding (our own filter) |

## 2. How it works

```
agent -> final answer text
  -> PII scan (local, free) -> redact or block
  -> grounding code checks: (a) citation present? (b) cited_text in source?
  -> judge (paid), only if cheap checks pass/inconclusive
  -> any failure/Unknown -> block (retry with check names as feedback, hard limit) -> fallback
  -> pass -> user.   Log verdict + check name + score, never the PII.
```

1. Agent produces the final answer; scan runs in application code, after the agent returns and before the user sees it.
2. Earlier, a `PostToolUse` hook can scrub tool results before the model sees them.
3. PII scan keeps findings with `score >= threshold`; redact or block per entity.
4. Grounding, cheap to expensive: citation present, `cited_text` in source, then model judge.
5. Judge runs only after cheaper checks (cost).
6. Any failure blocks; optional retry once or twice with hard limit, then fallback message.
7. Log decision (check name, verdict, score). Links to 10.7 audit logging.

## 3. Syntax and commands

Setup (use a venv):
```
pip install presidio_analyzer presidio_anonymizer claude-agent-sdk anthropic
python -m spacy download en_core_web_lg
```

PII findings and redact (from lesson 5.2):
```python
analyzer = AnalyzerEngine()  # once, not per answer
ENTITIES = ["EMAIL_ADDRESS", "PHONE_NUMBER", "US_SSN", "CREDIT_CARD"]
results = analyzer.analyze(text=text, entities=ENTITIES, language="en")
[r for r in results if r.score >= threshold]   # RecognizerResult: entity_type, score, start, end
# redact: loop sorted by r.start reverse; text[:r.start] + f"<{r.entity_type}>" + text[r.end:]
```

Citations request and check (lesson 5.3):
```python
{"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": DOC},
 "title": "Policy", "citations": {"enabled": True}}
# response text blocks: block.citations -> cited_text, start_char_index, end_char_index
# check: no citations -> problem; c.cited_text not in DOC -> problem
```

Fail-closed wrapper (lesson 5.4):
```python
try:
    ...
except Exception:
    return FALLBACK, "blocked:guard_error"  # fail closed
```

Hook scrub, fail-closed (lesson 5.5; return shape follows the documented example):
```python
HookMatcher(matcher="^mcp__", hooks=[scrub_tool_output], on_failure="block")
# callback: async def f(input_data, tool_use_id, context); read input_data["tool_response"]
# return {"hookSpecificOutput": {"hookEventName": "PostToolUse", "updatedToolOutput": cleaned}}
# value must match the tool's output shape; built-in tools ignore a mismatch; MCP not validated
# let errors propagate: catching and returning {} fails open
```

Added 2026-11 (deepening):

Presidio `analyze(text, language, entities, score_threshold=None, allow_list, ad_hoc_recognizers, context, ...)`. Explicit `score_threshold` bypasses recognizer thresholds; one number for all entities, so filter per entity yourself.
```python
engine.anonymize(text=t, analyzer_results=results,
    operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})})
```
Operators: `replace`(new_value) `redact` `hash`(hash_type, salt) `mask`(chars_to_mask, masking_char, from_end) `encrypt`(key) `keep` `custom`(lambda). Empty operators map = `replace` for all. `DeanonymizeEngine` + `decrypt` reverses `encrypt`.
Custom: `PatternRecognizer(supported_entity="TITLE", deny_list=[...])` then `registry.add_recognizer(...)`, `AnalyzerEngine(registry=registry)`.
Non-English: one language per recognizer, add NLP model via `NlpEngineProvider`. Non-US entities: `UK_NINO`, `IN_AADHAAR`, `IN_PAN`, `ES_NIF`, `SG_NRIC_FIN`, `AU_TFN`, ... No secrets entity (`CRYPTO` = Bitcoin only): use `detect-secrets` (file scan) or custom recognizer.

Policy classifier (5.6): prompt with `<message>` and `<categories>` ("Category: definition"), "ONLY a JSON object" (`violation`, `categories`, `explanation`); `json.loads` first text block; `stop_reason == "refusal"` = harmful; unparseable = block. Category wording is the policy.

Policy screen: lightweight model + `output_config` with `format` of `type: "json_schema"` returning boolean `is_harmful`; `stop_reason: "refusal"` = harmful verdict.

Threshold sweep (lesson 5.4): try 0.2, 0.4, 0.6, 0.8 on saved responses and compare false-block and miss rates.

## 4. Decision rules

- Use a **code check** when it is enough; use an LLM judge only for "does the passage support the claim", not where code works.
- Use **redact** usually (fewer false blocks); use **block** when redaction would change meaning.
- Use a **judge** only after cheap checks pass; not on every answer blindly. Calibrate first (9.2, Cohen's kappa); any `Unknown` or unparseable verdict blocks.
- Do the final check in **application code**; not in a `Stop` hook (`Stop` is for continuing with feedback and ignores `on_failure="block"`).
- Use `on_failure="block"` on hooks (Python SDK v0.2.177 or later); the default is fail open.
- Do not rely on an output check alone to protect secrets: fix the cause first (least privilege, 10.3).
- Lower threshold = fewer misses, more false blocks; pick by the cost of each error.

Added 2026-11 (deepening):
- **Topic guard:** keyword/embedding first, LLM classifier for borderline; Bedrock denied topic = name + definition (max 200 chars) + up to 5 samples, up to 30 topics, action `BLOCK` or `NONE` (detect only). No negative definitions.
- **Downstream sinks (OWASP LLM05):** shell/eval -> never; browser -> encode; SQL -> parameterized; paths -> resolve and check base; email -> escape. Treat the model as any other user. JSON schema fixes shape, not safety.
- **Markdown exfil:** allow-list URL hosts, block long query strings, never auto-fetch (community source plus team design).
- **Prompt leak (LLM07):** the prompt is not a secret or a control; keep secrets out; screen outputs; canary token (team advice).
- **Streaming:** no stream / buffer with overlap / stream then retract. Stream errors end the stream: treat as failure. Check `stop_reason` (`max_tokens`, `refusal`) first. `stream.get_final_message()` gives the full text. No official recipe for mid-stream holds.
- **Stop hook:** `stop_hook_active`, `last_assistant_message`; `{"decision":"block","reason":...}`; cap of 8 consecutive continues (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`). Retries, cannot rewrite.
- **Latency:** local checks first, classifiers next, run independent ones with `asyncio.gather`; measure.
- **Judge calibration:** 30+ hand labels, agreement and kappa, read disagreements, re-measure on held-out split, report counts (3 of 40).

## 5. Common mistakes

- Report only block rate -> report false-block rate and miss rate.
- Eval set has no clean cases -> add many good answers and look-alikes (order numbers, company names).
- Trust system-prompt rule "never output SSNs" -> add code checks on output.
- Treat valid citation as proof -> add a calibrated judge with "Unknown" allowed.
- Guard fails open -> `try/except` that blocks; `on_failure="block"` on hooks.
- Log the matched PII -> log check name, verdict, score only; never the raw PII or matched text.
- Rewrite answers in a `Stop` hook -> check in application code after the agent returns.
- Citations plus `output_config.format` -> 400; use a separate judge request.
- Call the model per threshold in a sweep -> save responses once, re-run guard on saved copies.
- Retry forever -> hard retry limit, then fallback.
- Hook callback catches error and returns `{}` -> let it propagate; `on_failure="block"`.
- Wrong `updatedToolOutput` shape -> built-in tools silently keep the original; match the tool's shape.
- Guard a cut-off answer -> check `stop_reason` first.
- Presidio for API keys -> it has no secrets entity; add detect-secrets.
- One global threshold -> filter per entity.
- New work on an archived framework -> check status (LLM Guard is archived).

## 6. Numbers and limits

- Reduce hallucinations: long documents over 20k tokens, extract word-for-word quotes first (HALLU).
- `on_failure="block"` needs Python SDK v0.2.177 or later (HOOKS). Agent SDK needs Python 3.10+; Presidio 3.11 to 3.14 (INSTALL, SDK).
- Models page prices: `claude-haiku-5-5` from $0.10 / $0.50 per input / output MTok; `claude-sonnet-5-5` $2 / $10 (MODELS).
- Citation char indices: 0-indexed, end exclusive (CITES). Citations: text only, not images.
- False-block rate = blocked good / all good.
- Checked 2026-11-26 (resources.md): `claude-agent-sdk` 0.2.189, `presidio-analyzer` 2.2.366.
- Spending cap in the Console: not verified to exist (lesson cost warning).
- Frameworks (status 2026-11-27): LLM Guard archived; Guardrails AI hosted inferencing cutoff planned 2026-08-25 (replacement not stated); Azure groundedness preview retires 2027-04-30 (English only); Llama Guard 3-8B categories S1 to S14, self-hosted; Bedrock Guardrails and NeMo Guardrails (rails: input, retrieval, dialog, execution, output) are the other options. Test any of them on your own eval set.
- Moderation guide model ID `claude-haiku-4-5-20251001` is old; use `claude-haiku-5-5` and check.
- Not verified: per-entity Presidio thresholds config, streaming mid-stream hold recipe, Anthropic spending limits.

## 7. Interview one-liners

1. **Why check output in code if the prompt forbids leaks?** Output is untrusted (OWASP LLM05), prompt rules can be bypassed by injection (LLM02); the scan runs on the final answer in app code, as a second line after least privilege.
2. **Guard blocks every leak. Ready?** No. Measure false-block and miss rates on an eval set with clean look-alikes; sweep the threshold and choose.
3. **Citation is valid but the claim is wrong. How?** The API guarantees valid pointers, not support. Add a calibrated judge with "Unknown" allowed; Unknown blocks.
4. **Guard or judge crashes?** Fail closed: block, fallback message, log check name and verdict. SDK hooks fail open by default; `Stop` ignores `on_failure="block"`.
5. **What to log, and cost?** Log check name, verdict, score; never PII or matched text. Cap calls and retries, judge last, save responses across a threshold sweep.

## 8. Explain it back

1. Prompt rule "never leak PII" is not enough: output is untrusted and prompts can be bypassed. Add a PII scan in application code on the final answer, after the agent returns and before the user sees it.
2. Valid citation and found `cited_text` but wrong claim: the API guarantees valid pointers, not support. Add a grounding judge (Unknown allowed, Unknown blocks) and calibrate it before trusting it.
3. Guard blocks 100% of leaks and 12% of good answers: the 12% is the false-block rate. Work on it next: adjust threshold, prefer redact over block, and check the eval cases include clean look-alikes.

## 9. Links

- Presidio Analyzer (plus `/anonymizer/`, `/supported_entities/`, `/installation/`): https://presidio.dataprivacystack.org/analyzer/
- Anthropic Citations: https://platform.claude.com/docs/en/build-with-claude/citations
- Claude Agent SDK Hooks: https://code.claude.com/docs/en/agent-sdk/hooks
- Claude Code hooks reference: https://code.claude.com/docs/en/hooks
- Anthropic content moderation: https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation
- OWASP LLM05: https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/ and LLM07: https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/
- Presidio adding recognizers: https://presidio.dataprivacystack.org/analyzer/adding_recognizers/
- detect-secrets: https://github.com/Yelp/detect-secrets
