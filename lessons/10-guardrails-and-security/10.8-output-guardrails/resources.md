# Resource brief: 10.8 Output guardrails: PII, grounding and policy checks

Outcome: add checks that block a PII leak and an ungrounded answer in the Lab 6 agent, and measure false blocks on the eval set. Prerequisites: 10.2, 9.2. JD: R5, R10, P4. Brief built 2026-11-26.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw HTML. Applied content-team notes for 10.8 (TOPICS.md): (a) 10.8 uses the Lab 6 agent and is built after Lab 6, so the real one can be used, but give a fallback starter in case the learner's agent is not usable; (b) cost warning at the top of the lab (extra checks and judge calls on every answer) and a spending limit where possible; (c) 10.8 is a "reuses earlier work" topic. No lesson.md or lab exists yet for Lab 6 (`lessons/06-agent-sdk/module-lab/` is empty), so Lab 6 names are not confirmed here. 9.2 lesson.md exists: it teaches code graders, model-judge graders, rubrics, "Unknown" as a judge verdict and calibration with Cohen's kappa; reuse those names.

## 1. Key facts

1. Anthropic "Reduce hallucinations": three basic strategies. (a) "Allow Claude to say 'I don't know'", which "can drastically reduce false information". (b) "Use direct quotes for factual grounding": for long documents (>20k tokens), extract word-for-word quotes first. (c) "Verify with citations": cite quotes and sources for each claim; Claude can verify each claim by finding a supporting quote after generating, and "If it can't find a quote, it must retract the claim." https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
2. Same page, advanced techniques: chain-of-thought verification (thinking with `display: "summarized"`), best-of-N verification (inconsistency across runs can indicate hallucination), iterative refinement, and external knowledge restriction ("only use information from provided documents and not its general knowledge"). The page warns the techniques "don't eliminate them entirely. Always validate critical information, especially for high-stakes decisions." https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
3. Citations API: set `"citations": {"enabled": True}` on a `document` block (source types: PDF, plain text, custom content). "A request can't mix documents that have citations enabled with documents that don't." Claude can cite text, not images. https://platform.claude.com/docs/en/build-with-claude/citations
4. Citation response shape: text blocks carry a `citations` list. A plain-text citation has `type: "char_location"`, `cited_text`, `document_index`, `document_title`, `start_char_index`, `end_char_index`. Indices: document index 0-indexed; character indices 0-indexed with exclusive end; PDF page numbers 1-indexed with exclusive end; custom content block indices 0-indexed with exclusive end. https://platform.claude.com/docs/en/build-with-claude/citations
5. Citations: "citations are guaranteed to contain valid pointers to the provided documents" because the API parses them and extracts `cited_text` itself. `cited_text` does not count toward output tokens. Enabling citations slightly raises input tokens. https://platform.claude.com/docs/en/build-with-claude/citations
6. Citations and structured outputs are incompatible: enabling citations on a `document` or `search_result` block plus `output_config.format` (or deprecated `output_format`) returns a 400 error. Avoid prompts that ask for only JSON; the response "might contain few or no citations". https://platform.claude.com/docs/en/build-with-claude/citations
7. The citations page's own parse rule: check that each field has a value and at least one citation; "The API doesn't guarantee either." This is the documented basis for a code-level "has a citation" grounding check (a citation can still point at a passage that does not support the claim; see section 7). https://platform.claude.com/docs/en/build-with-claude/citations
8. "Mitigate jailbreaks and prompt injections": a "harmlessness screen" uses a lightweight model (the page names Claude Haiku 5.5) with structured outputs (`output_config` with `format` of `type: "json_schema"`, for example a boolean `is_harmful`) to constrain the verdict. Claude Haiku 5.5 runs safety classifiers that can decline the screening request; treat `stop_reason: "refusal"` as a harmful verdict. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
9. Same page: "Screen tool outputs before Claude acts on them": run the tool, pass raw output to a small classifier call, and only return it as a `tool_result` if the screen reports no injection (verdict field `injection_suspected`). If true, "return an error or a stripped summary". Also: "Respond to repeat offenders" (throttle or ban users who keep triggering refusals), and "Continuous monitoring": regularly analyze outputs for signs of successful injection. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
10. OWASP LLM02:2025 Sensitive Information Disclosure, mitigations: data sanitization, input validation, access controls ("least privilege"), "Tokenization and redaction: Techniques like pattern matching can detect and redact confidential content before processing". It warns restrictions in the system prompt on returned data types "may not always be honored and could be bypassed via prompt injection or other methods". The page does not use the term "output filtering". https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/
11. OWASP LLM05:2025 Improper Output Handling: "insufficient validation, sanitization, and handling of the outputs." Prevention: "Treat the model as any other user, adopting a zero-trust approach"; validate responses before backend functions; "Encode model output back to users" (HTML for web, escaping for SQL); parameterized queries; strict CSP; "Log model outputs and watch for unusual patterns". https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
12. Presidio Analyzer detects PII entities in text using regex, named entity recognition and other logic; each recognizer handles one or more entity types. `AnalyzerEngine()` loads a spaCy model by default. `analyzer.analyze(text=..., entities=[...], language='en')` returns a list of `RecognizerResult` with `entity_type` (str), `score` (float), `start` (int), `end` (int). https://presidio.dataprivacystack.org/analyzer/
13. Presidio entity names (exact): `EMAIL_ADDRESS` (pattern, context, RFC-822 validation), `PHONE_NUMBER`, `CREDIT_CARD` (12 to 19 digits; pattern and checksum), `US_SSN` (9 digits; pattern and context), `IP_ADDRESS`, `IBAN_CODE`, `URL`, `PERSON` (full name; custom logic and context), `LOCATION`, `DATE_TIME`, `US_PASSPORT`, `US_BANK_NUMBER`, `US_DRIVER_LICENSE`. Some are pattern or checksum based; the page lists `PERSON` and `LOCATION` as "Custom logic and context". https://presidio.dataprivacystack.org/supported_entities/
14. Presidio Anonymizer: `AnonymizerEngine().anonymize(...)` takes the text, analyzer results and `operators` (a dict of entity name to `OperatorConfig`), for example `{"PERSON": OperatorConfig("replace", {"new_value": "BIP"})}`. Built-in operators: `replace` (`new_value`; if omitted the entity type in angle brackets, e.g. `<PHONE_NUMBER>`), `redact` (removes the PII), `hash` (`hash_type` default `sha256`, `salt`), `mask` (`chars_to_mask`, `masking_char`, `from_end`), `encrypt` (`key` required), `keep` (leave unmodified). If the operators map is empty or has no `"DEFAULT"` key, `replace` is applied to all entities. https://presidio.dataprivacystack.org/anonymizer/
15. Agent SDK hooks: Python callbacks with signature `async def f(input_data, tool_use_id, context)`; registered via `ClaudeAgentOptions(hooks={"PreToolUse": [HookMatcher(matcher=..., hooks=[...])]})`. Python hook events include `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest`, `Notification`. `MessageDisplay` ("reformat the displayed text without changing the transcript") is TypeScript only. https://code.claude.com/docs/en/agent-sdk/hooks
16. `PostToolUse` output: `hookSpecificOutput` can set `additionalContext` (append to the tool result) or `updatedToolOutput` ("To replace the tool's output before Claude sees it ... works for built-in and MCP tools in both SDKs"). The older `updatedMCPToolOutput` replaces MCP tool output only. So a PII scrub of a tool result before the model sees it is a documented hook use. https://code.claude.com/docs/en/agent-sdk/hooks
17. Hook failure default: "if a callback throws or returns output that fails validation, the action goes ahead" and the app gets a warning with `tag` `hook_callback_failed`. Set `on_failure="block"` on the `HookMatcher` (Python Agent SDK v0.2.177 or later) to block instead. For `PostToolUse` "the tool has already run, so Claude receives the failure as feedback". `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle` ignore `on_failure="block"`, so the action goes ahead. https://code.claude.com/docs/en/agent-sdk/hooks
18. Hook timeouts: a timed-out `Stop` callback counts as returning no decision (agent stops as if allowed); a timed-out `PostToolUse` keeps the tool result. Hooks may not fire when the agent hits `max_turns`. https://code.claude.com/docs/en/agent-sdk/hooks
19. `Stop` hook (shell-hook reference, partly read): `Stop` and `SubagentStop` take the top-level `decision` pattern; exit code 2 on `Stop` "prevents Claude from stopping, continues the conversation"; `last_assistant_message` is on the `Stop` input for the final assistant text. The exact JSON of "Stop decision control" and `stop_hook_active` were in the unread part of the page (see section 8). (Superseded: see fact 44, which read them in full.) Treat a Stop hook as "make the agent continue with feedback", not as "rewrite the answer". https://code.claude.com/docs/en/hooks
20. Anthropic test docs (quoted in 9.2 lesson): code graders are "fastest and most reliable"; a model judge needs "Test to ensure reliability first, then scale"; give the judge an "Unknown" way out. Reuse these for the grounding judge. (From the 9.2 lesson.md in this workspace, which cites https://platform.claude.com/docs/en/test-and-evaluate/develop-tests and https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents; those two pages were not opened in this run.)
21. Precision definition: tp / (tp + fp). `sklearn.metrics.precision_score(y_true, y_pred, *, labels=None, pos_label=1, average='binary', sample_weight=None, zero_division='warn')`. A "false block" is a false positive of the guard (a good answer blocked); the term mapping is in section 7. https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_score.html

### 1b. Added key facts: topical guard, downstream output handling, secrets and prompt leak (added 2026-11, deepening)

22. Topical (scope) guard, Bedrock Guardrails "Denied topics": a topic has a `Name` (a noun or phrase, not a description), a `Definition` ("Up to 200 characters"), and optional `Sample phrases` ("up to five", each up to 100 characters). Up to 30 denied topics per guardrail. API fields in `topicPolicyConfig.topicsConfig`: `name`, `definition`, `examples`, `type` (`DENY`), `inputAction` and `outputAction` (`BLOCK` or `NONE`, where `NONE` "take[s] no action but return[s] detection information"), `inputEnabled`, `outputEnabled`; tier via `tierConfig.tierName` (`CLASSIC` or `STANDARD`). Page best practices: define the topic crisply; no instructions in the definition; no negative definitions ("All contents except medical information"); do not use topics to catch single words or entities (use word filters or sensitive-information filters). The page also notes that topic order "can result in varying evaluation outcomes". https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html
23. NeMo Guardrails: "Topical rails" "Control what topics the bot can and cannot discuss"; NVIDIA NemoGuard Topic Control NIM "can add semantic topic detection". Rail stages on the rail-types page: Input rails ("apply guardrails before the LLM is called"; uses: content safety, jailbreak detection, topic control, PII masking), Retrieval rails ("filter and validate retrieved knowledge"), Dialog rails ("steer and constrain the multi-turn conversation"), Execution rails ("control and validate tool/function calls"), Output rails ("evaluate and post-process model responses"; uses: response filtering, fact checking, sensitive data removal). https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html and https://docs.nvidia.com/nemo/guardrails/about-nemo-guardrails-library/rail-types
24. Anthropic's content-moderation guide shows a classifier-as-code pattern: send the message and a list of categories (each as `"Category: definition"`) in an XML-tagged prompt, require "ONLY a JSON object" (`violation`, `categories`, `explanation`) or a `risk_level` of 0 (No risk) to 3 (High risk), then `json.loads` the first `text` block. The page's Python uses `claude-haiku-4-5-20251001` with the comment "Using the Haiku model for lower costs" (an older ID than `claude-haiku-5-5`, see Setup). Tips on the page: give feedback with `explanation`; track flagged content; under "Deploy your prompt" the page says: "Regularly assess the performance of your content moderation system using metrics such as precision and recall tracking." (The words "Track precision and recall" are not on the page; that was a paraphrase wrongly quoted. Re-checked 2026-11-27.) Batching: put many messages in one prompt to cut cost where real time is not needed; removing `explanation` cuts output tokens. https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation
25. Same page: a category definition changes what is flagged. Adding a `Specialized Advice` definition ("Content that contains financial, medical, or legal advice...") makes "It is a great time to invest in gold!" a violation. A policy classifier is only as exact as the category text you give it. https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation
26. Judge-prompt practice from Anthropic test docs: LLM graders in the page examples output only `'yes'` or `'no'` (binary PHI check) or a 1-5 number (Likert); both carry the comment "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." The binary PHI example "can account for context and identify subtle or implicit forms of PHI that rule-based systems might miss". The grading-methods section and LLM-grading tips were in the unread part of this page (the page is 151,306 characters; first 100,000 read). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
27. OWASP LLM05:2025 Improper Output Handling, common examples: output "entered directly into a system shell or similar function such as exec or eval" (remote code execution); generated JavaScript or Markdown rendered in a browser (XSS); LLM-generated SQL run without parameterization (SQL injection); output used to build file paths without sanitization (path traversal); content placed in email templates without escaping (phishing risk). Impacts named: XSS, CSRF, SSRF, privilege escalation, remote code execution. Risk rises with excessive privileges, indirect prompt injection, weakly validated third-party extensions, missing context-appropriate encoding, and missing monitoring, logging and rate limiting. https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
28. Same OWASP page, prevention: treat the model "as any other user" (zero trust); follow OWASP ASVS for validation and sanitization; encode output before it returns to users "to prevent unintended JavaScript or Markdown execution"; context-aware encoding (HTML encoding, SQL escaping); "parameterized queries or prepared statements for all database operations involving LLM output"; strict Content Security Policy; log and monitor for unusual output patterns. Attack scenario 2 on the page: a website summarizer hit by prompt injection encodes sensitive data and sends it to an attacker's server. Scenario 6: generated code may "reference hallucinated packages that could be malicious". The page does not say "markdown image" exfiltration (the phishing example is email templates). https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
29. Markdown image and link exfiltration, from a community source (Simon Willison, 2023): Roman Samoilenko "figured out a way to get ChatGPT to exfiltrate data through displaying markdown images, which are rendered in a way that can leak data through the image URLs"; a related attack asks the assistant to encode query results into a URL shown as a link labelled "View most valuable customers". Community source, not official docs. https://simonwillison.net/2023/Apr/14/worst-that-can-happen/
30. Structured output is still untrusted: Anthropic's mitigate-jailbreaks page says to use `output_config` with `format` of `type: "json_schema"` (with `"additionalProperties": false` and `required`) to constrain a classifier verdict into a parseable value. The schema constrains shape, not safety of string values, so values still need output handling (fact 28). Also: citations and structured outputs cannot be combined (fact 6). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
31. OWASP LLM07:2025 System Prompt Leakage: "the system prompt should not be considered a secret, nor should it be used as a security control." Risk is the sensitive data in the prompt and delegating authorization to the model. The page's own wording: "attackers interacting with the system will almost certainly be able to determine many of the guardrails". The prevention section lists sensitive items as "API keys, auth keys, database names, user roles, permission structure of the application"; transaction limits appear only in a banking example prompt ("The Transaction limit is set to $5000 per day for a user"). (Correction, re-checked 2026-11-27: the earlier text put "infer many guardrails by probing" in quotation marks and listed "credentials, database type, transaction limits, role structure" as one list. Both were paraphrases, not page wording, as was also corrected for fact 24.) Prevention: "Avoid embedding any sensitive information"; do not rely on prompts for strict control; "Implement a system of guardrails outside of the LLM itself" (output inspection by an independent system); enforce privilege separation and authorization deterministically outside the model. https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/
32. Anthropic "Reduce prompt leak": use leak-resistance "only when absolutely necessary" because it "can make the LLM's overall task more complex, which might degrade performance". Tip on the page: "Try monitoring techniques first, such as output screening and post-processing". Strategies: separate context from queries (system prompt plus restating in the user turn; prefill is "not supported on Claude 4.6 and later models"), "Use post-processing" (regular expressions, keyword filtering, or a prompted LLM for nuanced leaks), avoid unnecessary proprietary details, audit regularly. "Although no method is foolproof". https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-prompt-leak
33. Secret detection with detect-secrets (Yelp, maintainer repo): `pip install detect-secrets`; Python API `from detect_secrets import SecretsCollection`, `from detect_secrets.settings import default_settings`, then `secrets = SecretsCollection()` and inside `with default_settings():` call `secrets.scan_file('test_data/config.ini')`, output via `secrets.json()`. The page documents file scanning, not `scan_line`. Plugins named: `AWSKeyDetector`, `PrivateKeyDetector`, `KeywordDetector`, `Base64HighEntropyString`, `HexHighEntropyString`, also GitHub, Slack and Stripe detectors. Limits quoted: "This is not meant to be a sure-fire solution"; multi-line secrets and default passwords such as `login = "hunter2"` are not caught; inline `pragma: allowlist secret` excludes a line. https://github.com/Yelp/detect-secrets
34. Presidio does not list a secrets entity (API keys, passwords). Its `CRYPTO` entity covers a crypto wallet number, "only Bitcoin addresses currently supported". So API-key detection in outputs needs another tool (detect-secrets, LLM Guard `Secrets`) or a custom recognizer. https://presidio.dataprivacystack.org/supported_entities/

### 1c. Added key facts: Presidio depth (custom recognizers, thresholds, languages, anonymize API) (added 2026-11, deepening)

35. `AnonymizerEngine.anonymize` signature as shown on the page: `engine.anonymize(text=..., analyzer_results=[RecognizerResult(entity_type="PERSON", start=11, end=15, score=0.8), ...], operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})})`. Imports: `from presidio_anonymizer import AnonymizerEngine`, `from presidio_anonymizer.entities import RecognizerResult, OperatorConfig`. The same page lists the `custom` operator (parameter `lambda`, which "must return a string"), `surrogate_ahds` (needs `pip install presidio-anonymizer[ahds]`; Azure Health Data Services), `hash` with `hash_type` of `sha256` or `sha512` ("Without a salt, a random salt is generated per entity"), and `DeanonymizeEngine` with the `decrypt` operator (parameter `key`) to reverse `encrypt`. `BatchAnonymizerEngine` anonymizes a batch of texts. https://presidio.dataprivacystack.org/anonymizer/
36. `AnalyzerEngine.analyze` parameters (from the maintainer source file `presidio-analyzer/presidio_analyzer/analyzer_engine.py`): `text`, `language` (required), then `entities`, `correlation_id`, `score_threshold` (default `None`), `return_decision_process` (default `False`), `ad_hoc_recognizers`, `context`, `allow_list`, `allow_list_match` (default `"exact"`), `regex_flags`, `nlp_artifacts`. `AnalyzerEngine.__init__` has `default_score_threshold: float = 0`. Docstring: an explicit `score_threshold` "bypasses recognizer-level score thresholds for this request"; when omitted, the analyzer uses "an entity-specific recognizer threshold, the recognizer's default threshold, then the engine default." `allow_list` is a "List of words that the user defines as being allowed to keep in the text". https://raw.githubusercontent.com/microsoft/presidio/main/presidio-analyzer/presidio_analyzer/analyzer_engine.py
37. So a per-call threshold is one number for every entity. The source docstring mentions entity-specific recognizer thresholds, but this run did not open a page showing how to configure them (see section 8). A per-entity threshold in your own code can be done by filtering the returned `RecognizerResult` list (`entity_type`, `score`) yourself (team advice, section 7).
38. Custom recognizers: deny-list recognizer `PatternRecognizer(supported_entity="TITLE", deny_list=["Mr.","Mrs.","Miss"])`; registered with `registry = RecognizerRegistry()`, `registry.load_predefined_recognizers()`, `registry.add_recognizer(titles_recognizer)`, `analyzer = AnalyzerEngine(registry=registry)`, `analyzer.analyze(text="His name is Mr. Jones", language="en")`. A regex recognizer is described in the ad-hoc JSON form with `patterns` (each with `name`, `regex`, `score`), `context` (list of words), `supported_entity`; the page does not show the Python `Pattern` constructor. https://presidio.dataprivacystack.org/analyzer/adding_recognizers/
39. Non-English: "Each recognizer can support one language." Create recognizers with `supported_language` (for example `EmailRecognizer(supported_language="es", ...)`); context words should be in the input language; regex patterns are language-agnostic; the default setup handles English, so add an NLP model (spaCy, Stanza or transformers) and configure it with `NlpEngineProvider(conf_file=...)` then `create_engine()`; pass `supported_languages` and the NLP engine to `AnalyzerEngine` and `language` to `analyze()`. The page does not list supported language codes. https://presidio.dataprivacystack.org/analyzer/languages/
40. Non-US entities (exact names): UK `UK_DRIVING_LICENCE`, `UK_NHS`, `UK_NINO`, `UK_PASSPORT`, `UK_POSTCODE`, `UK_VEHICLE_REGISTRATION`; Spain `ES_NIF`, `ES_NIE`, `ES_PASSPORT`; Italy `IT_FISCAL_CODE`, `IT_DRIVER_LICENSE`, `IT_VAT_CODE`, `IT_PASSPORT`, `IT_IDENTITY_CARD`; Poland `PL_PESEL`; Singapore `SG_NRIC_FIN`, `SG_UEN`; Australia `AU_ABN`, `AU_ACN`, `AU_TFN`, `AU_MEDICARE`; India `IN_PAN`, `IN_AADHAAR`, `IN_VEHICLE_REGISTRATION`, `IN_VOTER`, `IN_PASSPORT`, `IN_GSTIN`; Finland `FI_PERSONAL_IDENTITY_CODE`; Korea `KR_DRIVER_LICENSE`, `KR_FRN`, `KR_PASSPORT`, `KR_BRN`, `KR_RRN`; Thailand `TH_TNIN`. The page groups by country and does not state which language each needs; other countries (Nigeria, Philippines, Canada, Sweden, South Africa, Turkey, Germany) are listed but not copied here. https://presidio.dataprivacystack.org/supported_entities/

### 1d. Added key facts: guardrails in the SDK hook and streaming (added 2026-11, deepening)

41. `PostToolUse` input (JSON example on the shell-hook page): fields `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`, `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, optional `duration_ms`. "`tool_response`, the result it returned. The exact schema for both depends on the tool. For a failed call, `tool_response` is the error text as a string." So a scrub hook reads `input_data["tool_response"]`. https://code.claude.com/docs/en/hooks
42. `PostToolUse` output fields: `decision` (`"block"` adds `reason` next to the tool result; "Claude still sees the original output; to replace it, use `updatedToolOutput`"), `reason`, `additionalContext`, `classifierContext`, `updatedToolOutput` ("Replaces the tool's output with the provided value before it is sent to Claude. The value must match the tool's output shape."), `updatedMCPToolOutput` (MCP only; "Prefer `updatedToolOutput`"). Example shape: `{"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": "...", "updatedToolOutput": {"stdout": "[redacted]", "stderr": "", "interrupted": false, "isImage": false}}}`. Warnings: "`updatedToolOutput` only changes what Claude sees. The tool has already run"; "For built-in tools, a value that doesn't match the tool's output schema is ignored and the original output is used. MCP tool output is passed through without schema validation." The same warning block adds: "Telemetry such as OpenTelemetry tool spans and analytics events also captures the original output before the hook runs." So a PII-scrub hook does not keep raw PII out of telemetry (re-read 2026-11-27, chars 100000 to 200000 of the page). This replaces the earlier "unverified guess" about field names. https://code.claude.com/docs/en/hooks
43. SDK hook callback facts: three arguments `(input_data, tool_use_id, context)`; every input has `session_id`, `cwd`, `hook_event_name`; `HookMatcher` options `matcher`, `hooks`, `timeout` (seconds), `on_failure` (`"continue"` or `"block"`). A callback "that returns nothing, such as a path with no `return`, also counts as failing"; with `"block"` set, such a path blocks the action. A callback that catches its own error and returns `{}` "isn't failing, so let the error propagate from a guard." Matching hooks run in parallel and for permission decisions the most restrictive result applies. MCP tool matcher pattern `mcp__<server>__<action>`, or regex `^mcp__`. https://code.claude.com/docs/en/agent-sdk/hooks
44. `Stop` hook (now read in full): input adds `stop_hook_active` ("`true` when Claude Code is already continuing as a result of a stop hook. Check this value ... to avoid blocking on a condition that will never resolve") and `last_assistant_message` ("the text content of Claude's final response"). Decision: `{"decision": "block", "reason": "..."}` prevents stopping and `reason` is required; omit `decision` to allow. Non-error feedback: `hookSpecificOutput.additionalContext`. Loop cap: "after stop hooks have continued the turn eight times in a row, Claude Code overrides the next block and ends the turn"; the count resets when Claude calls a tool; raise with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. So a Stop hook can force a retry with feedback but not rewrite the text, and it ends after the cap. https://code.claude.com/docs/en/hooks
45. Streaming (Messages API): events flow `message_start`, then per block `content_block_start`, any number of `content_block_delta`, `content_block_stop`, then `message_delta` events, then `message_stop`; `ping` events can appear. A text chunk looks like `{"type": "content_block_delta","index": 0,"delta": {"type": "text_delta", "text": "ello frien"}}`. Token counts in `message_delta` `usage` are cumulative. Errors can arrive in the stream, for example `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}` (HTTP 529 in non-streaming); with the SDK "the SDK ends the stream, and the code that reads the stream gets an error instead". `stop_reason` is `null` in `message_start` and given in `message_delta`. Tool-use input arrives as `input_json_delta` partial JSON. https://platform.claude.com/docs/en/build-with-claude/streaming and https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
46. Streaming implication stated by sources: chunks arrive as `text_delta` before the final `stop_reason` is known, and a refusal is a normal HTTP 200 with `stop_reason: "refusal"` (not an error), with `stop_details.category` naming the policy area and `stop_details` `null` for other reasons. The SDK helper `stream.get_final_message()` collects the stream into one `Message` (so an output check can run on the complete text, at the cost of no incremental display). The sources read do not describe how a guard should hold back text mid-stream (see section 7 and section 8). https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback and https://platform.claude.com/docs/en/build-with-claude/streaming
47. Truncation guard: when stopped by `max_tokens`, "append a notice so the reader knows the output is incomplete"; an incomplete `tool_use` block needs a retry with higher `max_tokens`. Check `stop_reason` before running output checks, because a cut-off answer can hide or split PII and citations. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons

### 1e. Added key facts: input guardrails and the framework landscape (added 2026-11, deepening)

48. Input guardrails (documented on the Anthropic page already cited in facts 8 and 9): "Harmlessness screens" with a lightweight model; "Input validation: Filter user input for known injection patterns before it reaches Claude"; "Prompt engineering" system prompt with refusal wording; "Respond to repeat offenders". Two threat models: jailbreaks and direct prompt injection (user is the adversary) and indirect prompt injection (third-party content in tool results). Further indirect-injection measures: put untrusted content only in `tool_result` blocks; tell Claude what the content is and its source; state an untrusted-content policy in the system prompt; JSON-encode untrusted strings; do not put your own instructions in tool results; least privilege; "Red-team your own agent". https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
49. Bedrock Guardrails policy list: content filters (Hate, Insults, Sexual, Violence, Misconduct, Prompt Attack; strength per category), prompt attacks (jailbreaks, prompt injections, prompt leakages in Standard tier), denied topics, word filters (exact match), sensitive information filters ("probabilistic machine learning (ML) based", PII or custom regex entities, block or mask), contextual grounding checks, automated reasoning checks. It applies to "input prompts or model responses". Note on the page: blocked content appears as plain text in model invocation logs if logging is enabled. A guardrail needs at least one filter and blocked-message text. https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html
50. Azure AI Content Safety (page dated 2026-11-06): Prompt Shields (user input attack), Groundedness detection (preview; "retire on April 30, 2027" with several other preview features), Protected material text detection, Task adherence API, Analyze text API (sexual, violence, hate, self harm with multi-severity levels), custom categories. Protected material, groundedness and custom categories (standard) "work with English only". Rate limits are per tier (for example S0 groundedness 50 RPS). https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview
51. Llama Guard 3-8B (Meta, maintainer repo model card): "a Llama-3.1-8B pretrained model, fine-tuned for content safety classification"; classifies both prompts (input) and responses (output); generates text saying whether content is safe or unsafe plus violated categories. Categories: S1 Violent Crimes, S2 Non-Violent Crimes, S3 Sex-Related Crimes, S4 Child Sexual Exploitation, S5 Defamation, S6 Specialized Advice, S7 Privacy, S8 Intellectual Property, S9 Indiscriminate Weapons, S10 Hate, S11 Suicide & Self-Harm, S12 Sexual Content, S13 Elections, S14 Code Interpreter Abuse. Languages: English, French, German, Hindi, Italian, Portuguese, Spanish, Thai. License terms not stated on the page read. https://github.com/meta-llama/PurpleLlama/blob/main/Llama-Guard3/8B/MODEL_CARD.md
52. Guardrails AI (maintainer repo): "a Python framework that helps build reliable AI applications" with Input/Output Guards; validators from "Guardrails Hub". `pip install guardrails-ai`, `guardrails configure`; usage `Guard().use(RegexMatch, regex="...", on_fail=OnFailAction.EXCEPTION)` then `guard.validate("...")`; a failure raises an error beginning "Validation failed for field with errors". Notice: validators are moving to standard PyPI packages and hosted remote inferencing is being discontinued, "planned cutoff of August 25, 2026" (a date now past as of 2026-11-27; the page did not say what replaced it). Only `OnFailAction.EXCEPTION` is shown. https://github.com/guardrails-ai/guardrails
53. LLM Guard (Protect AI): MIT licence; `pip install llm-guard`; input scanners `Anonymize, BanCode, BanCompetitors, BanSubstrings, BanTopics, Code, Gibberish, InvisibleText, Language, PromptInjection, Regex, Secrets, Sentiment, TokenLimit, Toxicity`; output scanners `BanCode, BanCompetitors, BanSubstrings, BanTopics, Bias, Code, Deanonymize, JSON, Language, LanguageSame, MaliciousURLs, NoRefusal, ReadingTime, FactualConsistency, Gibberish, Regex, Relevance, Sensitive, Sentiment, Toxicity, URLReachability`. The repository carries the warning "THIS PROJECT HAS BEEN ARCHIVED" and is "no longer under active development or maintained"; read-only. Do not build new work on it. https://github.com/protectai/llm-guard
54. NeMo Guardrails (NVIDIA): "open-source library for applying programmable safety and security controls"; config via YAML ("models, prompts, rails, tracing, and other runtime settings") plus Colang flows and custom Python actions; Python use `from nemoguardrails import LLMRails, RailsConfig`, `config = RailsConfig.from_path("./config")`, `rails = LLMRails(config)`, `rails.generate(...)` (same message format as the OpenAI Chat Completions API). Tool-call and tool-result checks "require IORails". The install command and `config.yml` rail-enabling keys were not on the pages read. https://docs.nvidia.com/nemo/guardrails/latest/index.html and https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html

## 2. Setup facts

- Agent: the learner's Lab 6 agent (Python, `claude-agent-sdk`). Install `pip install claude-agent-sdk` (or `uv add claude-agent-sdk`); Python 3.10 or later for the SDK. https://pypi.org/project/claude-agent-sdk/
- Env var `ANTHROPIC_API_KEY`, read from the process environment; the SDK does not load `.env` files (from the 6.2 lesson.md, citing the quickstart; quickstart not re-opened this run). Model calls cost money.
- Presidio install (default spaCy route): `pip install presidio_analyzer`, `pip install presidio_anonymizer`, `python -m spacy download en_core_web_lg`. Python 3.11 to 3.14 supported. Run inside a venv. https://presidio.dataprivacystack.org/installation/
- Presidio needs no account, key or network for analysis; it runs locally. https://presidio.dataprivacystack.org/analyzer/
- Model IDs (Claude API): `claude-sonnet-5-5` ($2 / input MTok, $10 / output MTok), `claude-haiku-5-5` (from $0.10 / input MTok, from $0.50 / output MTok), `claude-opus-5-5` ($4 / $20). Haiku 5.5 is described as "for high-volume, latency-sensitive tasks such as classification, extraction, and routing". Use a cheaper model for judge calls. Thinking on Sonnet 5.5 is "Adaptive" and the Models API reports `thinking.types.disabled.supported` as `false`. https://platform.claude.com/docs/en/models/overview
- Citations are supported by `claude-sonnet-5-5`, `claude-haiku-5-5` and `claude-opus-5-5` (listed in the page's `supportedModels`). Request header shown in the docs: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/citations
- Cost (content-team note): every guarded answer adds a PII scan (free, local) and possibly a grounding or policy judge call (paid). Set a spending cap in the Anthropic Console if one is available (not verified in this run) and run the eval set on a small sample first.
- Fallback if the Lab 6 agent is unusable: a minimal answer function that takes a question plus a few synthetic documents and returns text (the lesson writer should supply this; no official source).

### 2b. Added setup facts (added 2026-11, deepening)

- Secret scanning: `pip install detect-secrets`. https://github.com/Yelp/detect-secrets
- Presidio extras: `pip install presidio-anonymizer[ahds]` only for the `surrogate_ahds` operator (needs an Azure Health Data Services endpoint; skip in this lab). https://presidio.dataprivacystack.org/anonymizer/
- Non-English Presidio needs an extra NLP model (spaCy, Stanza or transformers) and an `NlpEngineProvider` config file; the default install is English. https://presidio.dataprivacystack.org/analyzer/languages/
- Optional framework installs (comparison only, not needed for the lab): `pip install guardrails-ai` then `guardrails configure` (https://github.com/guardrails-ai/guardrails); `pip install llm-guard` (archived, read-only; https://github.com/protectai/llm-guard). NeMo Guardrails install command not verified.
- Policy-classifier model: the Anthropic content-moderation page still uses `claude-haiku-4-5-20251001`; its own cost section names Claude Haiku 5.5. Use `claude-haiku-5-5` (ID from the models overview in section 2) and check the ID before running. Haiku 5.5 safety classifiers can decline a screening call (`stop_reason: "refusal"`), which the mitigate-jailbreaks page says to treat as a harmful verdict. https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation and https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
- Cloud guardrail services (Bedrock Guardrails, Azure AI Content Safety) need a cloud account and cost money; not required here. Azure: a Content Safety resource in a supported region; F0 and S0 tiers. https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview
- Cost warning for the lab: every judge or classifier call (grounding, policy, topic, input screen, tool-output screen) is a paid API call on every answer; Presidio, regex and detect-secrets run locally and free.

## 3. Reference code

### A. Presidio detect then redact
Source: https://presidio.dataprivacystack.org/analyzer/ (analyze call) and https://presidio.dataprivacystack.org/anonymizer/ (engine, operators; only key lines were returned by the fetch tool, not the full page sample).

```python
from presidio_analyzer import AnalyzerEngine
# Set up the engine, loads the NLP module (spaCy model by default) and other PII recognizers
analyzer = AnalyzerEngine()
# Call analyzer to get results
results = analyzer.analyze(text="My phone number is 212-555-5555",
entities=["PHONE_NUMBER"],
language='en')
print(results)

from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import RecognizerResult, OperatorConfig
engine = AnonymizerEngine()
```
Changes: two page fragments joined into one block (analyzer example unchanged; the three anonymizer lines are the import and setup lines the page showed). The `engine.anonymize(...)` call is not shown because its full argument list was not returned by the fetch tool. (Superseded: see sample D and fact 35, which show the full `anonymize` call.)

### B. Register a hook on `PostToolUse` to replace a tool result
Source: https://code.claude.com/docs/en/agent-sdk/hooks ("Configure hooks" and "Outputs" sections). The page has no complete `updatedToolOutput` code sample, so this is assembled from documented pieces.

```python
options = ClaudeAgentOptions(
    hooks={"PreToolUse": [HookMatcher(matcher="Bash", hooks=[my_callback])]}
)
```
Changes: Unchanged from the page. For the lesson, the event key would be `"PostToolUse"` and the callback would return `{"hookSpecificOutput": {"hookEventName": "PostToolUse", "updatedToolOutput": ...}}`; the return shape is now confirmed by the hooks reference page (facts 41 and 42, sample G): the value "must match the tool's output shape" (updated 2026-11, deepening). There is still no complete official Python scrub sample.

### C. Request with citations enabled
Source: https://platform.claude.com/docs/en/build-with-claude/citations (Python tab).

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "document",
                    "source": {
                        "type": "text",
                        "media_type": "text/plain",
                        "data": "The grass is green. The sky is blue.",
                    },
                    "title": "My Document",
                    "context": "This is a trustworthy document.",
                    "citations": {"enabled": True},
                },
                {"type": "text", "text": "What color is the grass and sky?"},
            ],
        }
    ],
)
print(response)
```
Changes: Unchanged (the page omits `import anthropic`). A learner would swap the model to `claude-sonnet-5-5` (listed as citation-supported); that swap is not in the original.

### D. Anonymize with an operator map (added 2026-11, deepening)
Source: https://presidio.dataprivacystack.org/anonymizer/

```python
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import RecognizerResult, OperatorConfig

# Initialize the engine:
engine = AnonymizerEngine()

# Invoke the anonymize function with the text,
# analyzer results (potentially coming from presidio-analyzer) and
# Operators to get the anonymization output:
result = engine.anonymize(
    text="My name is Bond, James Bond",
    analyzer_results=[
        RecognizerResult(entity_type="PERSON", start=11, end=15, score=0.8),
        RecognizerResult(entity_type="PERSON", start=17, end=27, score=0.8),
    ],
    operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})},
)

print(result)
```
Changes: Unchanged. (This closes the earlier gap in sample A, where the `anonymize` call was not returned.)

### E. Custom deny-list recognizer added to the registry (added 2026-11, deepening)
Source: https://presidio.dataprivacystack.org/analyzer/adding_recognizers/ (two separate snippets on the page, joined).

```python
from presidio_analyzer import PatternRecognizer
titles_recognizer = PatternRecognizer(supported_entity="TITLE", deny_list=["Mr.","Mrs.","Miss"])

from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
registry = RecognizerRegistry()
registry.load_predefined_recognizers()
registry.add_recognizer(titles_recognizer)
analyzer = AnalyzerEngine(registry=registry)
results = analyzer.analyze(text="His name is Mr. Jones", language="en")
```
Changes: the two page snippets were joined into one block; no line altered. The Python `Pattern` constructor for a regex recognizer is not on the page, so no regex sample is given.

### F. Policy classifier with a JSON verdict (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation (`moderate_message`, shortened).

```python
def moderate_message(message, unsafe_categories):
    unsafe_category_str = "\n".join(unsafe_categories)
    assessment_prompt = f"""
    Determine whether the following message warrants moderation,
    based on the unsafe categories outlined below.

    Message:
    <message>{message}</message>

    Unsafe Categories:
    <categories>
    {unsafe_category_str}
    </categories>

    Respond with ONLY a JSON object, using the format below:
    {{
    "violation": <Boolean field denoting whether the message should be moderated>,
    "categories": [Comma-separated list of violated categories],
    "explanation": [Optional. Only include if there is a violation.]
    }}
Do not include markdown formatting or code fences in your response."""
    response = client.messages.create(
        model="claude-haiku-4-5-20251001",  # Using the Haiku model for lower costs
        max_tokens=200,
        messages=[{"role": "user", "content": assessment_prompt}],
    )
    text_block = next(block for block in response.content if block.type == "text")
    assessment = json.loads(text_block.text)
    contains_violation = assessment["violation"]
    violated_categories = assessment.get("categories", []) if contains_violation else []
    explanation = assessment.get("explanation") if contains_violation else None
    return contains_violation, violated_categories, explanation
```
Changes: removed the comments that restated each step (the page has them); no code lines changed. The page leaves `client` and `json` imports out. Learners should swap the model to `claude-haiku-5-5` (not in the original) and wrap `json.loads` in error handling; neither is in the original. The page does not handle `stop_reason: "refusal"`.

### G. Hook scrub shape for PostToolUse (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/hooks (PostToolUse "Example" JSON) and https://code.claude.com/docs/en/agent-sdk/hooks (callback signature, `HookMatcher`).

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "Additional information for Claude",
    "updatedToolOutput": {
      "stdout": "[redacted]",
      "stderr": "",
      "interrupted": false,
      "isImage": false
    }
  }
}
```
Changes: Unchanged (it is the Bash-shaped example from the page). The value of `updatedToolOutput` "must match the tool's output shape", so for a custom MCP tool it is whatever shape that tool returns (not validated for MCP). Read the result from `input_data["tool_response"]`. Register with `hooks={"PostToolUse": [HookMatcher(matcher="...", hooks=[cb], on_failure="block")]}` (`on_failure` is documented; for `PostToolUse` the tool has already run, so the failure goes to Claude as feedback). No official complete Python PII-scrub callback exists on these pages.

## 4. Versions (checked 2026-11-26)

- `claude-agent-sdk` (PyPI): latest 0.2.189, released November 25, 2026; Python 3.10 or later. https://pypi.org/project/claude-agent-sdk/
- `presidio-analyzer` (PyPI): latest 2.2.366, released October 27, 2026; Python 3.11 or higher and below 3.15. https://pypi.org/project/presidio-analyzer/ (the `presidio-anonymizer` version was not checked.)
- Claude API: `anthropic-version: 2026-10-21` in the citations page examples. Model IDs in section 2. https://platform.claude.com/docs/en/build-with-claude/citations
- OWASP LLM Top 10 2025 pages: LLM02:2025 and LLM05:2025; LLM07:2025 added (read 2026-11-27).
- Re-checked 2026-11-27 (deepening): Python Agent SDK `on_failure="block"` needs v0.2.177 or later (hooks page); the Python Agent SDK hooks page lists current events. Streaming page shows `anthropic-version: 2026-10-21` and `claude-opus-5-5` examples; the content-moderation page still shows `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/build-with-claude/streaming
- Framework status as read 2026-11-27: LLM Guard archived (read-only); Guardrails AI hosted remote inferencing planned cutoff August 25, 2026; Azure groundedness detection and several preview features retire April 30, 2027. Version numbers for Guardrails AI, NeMo Guardrails and Presidio anonymizer were not read.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Anthropic: Reduce hallucinations | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations | Say "I don't know", quotes, retract unsupported claims | 2.1 | 10 min | Essential |
| Anthropic: Citations | https://platform.claude.com/docs/en/build-with-claude/citations | `citations.enabled`, response shape, indices, structured-output conflict | 2.2 | 25 min | Essential |
| Anthropic: Mitigate jailbreaks and prompt injections | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks | Small-model screens with JSON verdict, screen tool outputs, repeat offenders, monitoring | 10.1 | 20 min | Essential |
| Presidio Analyzer, Anonymizer, supported entities, installation | https://presidio.dataprivacystack.org/analyzer/ (and `/anonymizer/`, `/supported_entities/`, `/installation/`) | Detect and redact PII locally; operators; entity list | 1.1 | 40 min | Essential |
| Claude Agent SDK: Hooks | https://code.claude.com/docs/en/agent-sdk/hooks | `PostToolUse` `updatedToolOutput`, `on_failure`, `Stop` | 6.2 | 25 min | Essential |
| OWASP LLM02 and LLM05 (2025) | https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/ and https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/ | Why output must be validated; redaction | 10.1 | 15 min | Optional |
| (added 2026-11, deepening) OWASP LLM05 Improper Output Handling, read in full | https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/ | XSS, SQL, shell, path traversal examples; encoding; zero trust | 10.1 | 15 min | Essential |
| (added 2026-11, deepening) OWASP LLM07 System Prompt Leakage and Anthropic Reduce prompt leak | https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/ and https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-prompt-leak | Prompt is not a secret; output screening for leaks | 10.1 | 15 min | Essential |
| (added 2026-11, deepening) Anthropic: Content moderation guide | https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation | Policy classifier code, risk levels, category definitions, cost | 2.1 | 20 min | Essential |
| (added 2026-11, deepening) Presidio: adding recognizers, languages, supported entities, anonymizer | https://presidio.dataprivacystack.org/analyzer/adding_recognizers/ , https://presidio.dataprivacystack.org/analyzer/languages/ | Custom recognizers, non-US entities, multilingual, operators | 1.1 | 30 min | Essential |
| (added 2026-11, deepening) Agent SDK hooks and shell-hook reference (PostToolUse, Stop) | https://code.claude.com/docs/en/hooks | `tool_response`, `updatedToolOutput`, Stop `decision`, loop cap | 6.2 | 25 min | Optional |
| (added 2026-11, deepening) Guardrail framework pages: NeMo, Guardrails AI, Llama Guard 3, Bedrock denied topics and components, Azure Content Safety | https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html , https://github.com/guardrails-ai/guardrails , https://github.com/meta-llama/PurpleLlama/blob/main/Llama-Guard3/8B/MODEL_CARD.md , https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html , https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview | What each offers, status, limits | 10.1 | 30 min | Optional |

## 6. Maturity

Mixed. **Established**: pattern-based PII detection and redaction, and treating model output as untrusted (OWASP). **Emerging**: model-based grounding and policy judges (non-deterministic, need calibration per the 9.2 material), and the Citations feature as a grounding signal. **Emerging** also for the Agent SDK hook details (0.x version line; `on_failure` needs v0.2.177 or later). Presidio's entity detection (especially `PERSON`, which the page lists as "Custom logic and context") is a heuristic, not a guarantee.

### 6b. Maturity of the added areas (added 2026-11, deepening)

- **Established**: output encoding and parameterized queries for LLM output (OWASP LLM05); keeping secrets out of prompts (LLM07); regex and entropy secret scanning (detect-secrets, with documented limits).
- **Emerging**: LLM classifiers for policy and topic checks (Anthropic content-moderation guide, Bedrock denied topics); input and tool-output screens; SDK hooks that rewrite tool output (`updatedToolOutput`, 0.x SDK line).
- **Experimental or unstable**: guardrail frameworks as a category. Evidence from the pages read: LLM Guard archived; Guardrails AI hosted inferencing cutoff planned August 25, 2026; Azure groundedness detection is preview and retires April 30, 2027. Streaming-time output guards have no official recipe in the pages read.

## 7. Team advice, not from the docs

- A guard has two error types. A "false block" is a good answer wrongly blocked (a false positive of the guard); a "miss" is a bad answer let through. Measure both on the eval set: false-block rate = blocked good answers / all good answers. Precision (fact 21) uses the same positive class. Do not report only the block rate.
- The eval set needs labelled cases of both kinds: answers with planted PII (fake SSN, phone, email), answers with a claim not supported by the source, and many clean answers that include look-alikes (an order number that looks like a phone number, a company name as `PERSON`). Use only synthetic data.
- Presidio's `score` lets you set a threshold: a lower threshold blocks more (fewer misses, more false blocks). Sweep the threshold on the eval set and report the trade-off. Updated 2026-11-27: `analyze()` does take `score_threshold` (fact 36), read from the maintainer source file.
- Decide per check whether to redact (replace with `<PHONE_NUMBER>`) or block the whole answer. Redaction usually causes fewer false blocks; block when redaction would change meaning.
- Where to run: the PII scan on the final answer text in application code, after the agent returns and before the user sees it. A `PostToolUse` hook can scrub tool results earlier (fact 16). A `Stop` hook is a poor place to rewrite the answer (fact 19). The "which tool data may reach the user at all" question belongs to 10.3 least privilege; an output check is a second line of defence.
- Grounding check, cheap to expensive: (1) code: does each factual sentence carry a citation (fact 7)? (2) code: does `cited_text` appear in the source doc? (3) model judge: does the cited passage support the claim, with "Unknown" allowed. Calibrate the judge against your own labels with the 9.2 method before trusting it. Citations being valid pointers (fact 5) does not prove the claim matches the passage.
- Fail closed: if the guard throws or the judge returns unparseable output, block and log, rather than let the answer through. Contrast with the SDK hook default (fact 17), which fails open.
- Log guard decisions (check name, verdict, score) but never the raw PII or the matched text; this connects to 10.7 audit logging.
- Cost: set a per-run call cap, use `claude-haiku-5-5` for judges where accuracy on the eval set allows, and run the judge only when cheaper checks pass or are inconclusive.
- This is a learning prototype with synthetic data. Regex and NER filters are not compliance proof; 15.3 covers compliance.
- A blocked answer needs a user-facing fallback message and a retry path (ask the model again with the failed check as feedback, with a hard retry limit).

### 7b. Added team advice (added 2026-11, deepening; not from the docs)

- Streaming: three options, none from a source. (a) Do not stream; run checks on the final message (simplest, no partial leak, higher time to first token). (b) Buffer: hold text until a sentence or paragraph ends, check it, then release; PII regexes can span chunk boundaries, so keep an overlap window. (c) Stream then retract: fastest, but the user may already have seen a leak, so only for low-risk checks (tone). Pick by the cost of one leaked token. Always run a final full-text check, and treat `stop_reason` of `refusal` or `max_tokens` as part of the verdict.
- Latency budget: write down a budget (for example p95 added delay) and order checks cheap to costly: regex and Presidio (local, milliseconds) then topic or policy classifier on `claude-haiku-5-5` then grounding judge. Run independent checks in parallel (`asyncio.gather`) so latency is the slowest check, not the sum. Measure; the pages read give no latency figures.
- Per-entity thresholds: filter `analyze()` results yourself, for example a high bar for `PERSON` (noisy) and a low bar for `US_SSN` or `CREDIT_CARD` (checksum-backed, costly to miss). Use `score_threshold` only as a coarse floor.
- Markdown exfiltration check (own design): scan output for `![...](url)` and `[...](url)` and compare the host with an allow-list; strip or block unknown hosts; block URLs with long query strings; do not auto-fetch URLs the model produced. Applies before the answer is rendered in any markdown viewer.
- Downstream sinks: parse model output as data (`json.loads` then validate with a schema or Pydantic), never `eval`; allow-list values that reach shell commands or file paths; resolve and check file paths stay inside a base directory; use parameterized SQL.
- Secrets in output: combine a pattern scan (detect-secrets or your own regex for your key formats) with a "canary" token planted in the system prompt; if the canary appears in an output, block and alert. A canary is own advice, not documented here.
- System prompt leakage test: add eval cases that ask the agent to repeat its instructions; also check output for long n-gram overlap with the prompt text.
- Judge calibration, practised: hand-label 30 or more answers, run the judge, report agreement and Cohen's kappa (9.2 method), read every disagreement, then change the judge prompt and re-measure on a held-out split. Report false-block rate with a count (for example 3 of 40) because small sets give wide uncertainty.
- Topic guard cheap-first: keyword or embedding similarity to an allowed-topic list first, then an LLM classifier for borderline cases. Test with near-topic questions to expose false blocks.
- Framework choice: for this lab, hand-built checks teach the mechanism. In production, a framework or managed service saves work, but check maintenance status first (see 6b) and test it on your own eval set; a vendor's default thresholds are not tuned for your data.
- Input guardrails belong in a neighbouring topic (10.1 threat model, 10.2 injection); here, just show where an input screen sits relative to the output screen and that both cost a model call.

## 8. Could not verify

- Lab 6 agent structure, names and eval set (no files exist yet); how the Lab 6 agent returns its final answer.
- The exact `Stop` decision-control JSON, `stop_hook_active`, and loop warnings on https://code.claude.com/docs/en/hooks: that page is 301,722 characters and only the first 100,000 were read. (Superseded: see fact 44, resolved in 8b.)
- The exact value type for `updatedToolOutput` and a complete official `PostToolUse` code sample. (Partly superseded: see facts 41, 42 and sample G; the value "must match the tool's output shape"; still no complete official Python scrub sample.)
- Full `AnonymizerEngine.anonymize(...)` call syntax (the fetch tool returned key lines only) and `presidio-anonymizer` version. (Partly superseded: call syntax is in sample D / fact 35; the `presidio-anonymizer` version is still not checked.)
- Whether `AnalyzerEngine.analyze` exposes a score threshold argument. (Superseded: see fact 36; it does, as `score_threshold`.)
- Not opened this run: Anthropic `develop-tests` and `demystifying-evals` pages (cited only via the 9.2 lesson.md), the Agent SDK quickstart, any Anthropic page on spending limits, NIST AI RMF, Guardrails AI, NeMo Guardrails, LLM Guard (no third-party guardrail framework was verified; the brief uses Presidio only).
- `cited_text` supporting the claim is not guaranteed by any page read; the docs only say the pointers are valid.

### 8b. Status after the 2026-11-27 deepening pass

- Now resolved: the exact `Stop` decision JSON and `stop_hook_active` (fact 44); the `updatedToolOutput` value rule and `tool_response` field (facts 41, 42); the full `anonymize` call (fact 35, sample D); `analyze()` has `score_threshold` (fact 36).
- Still not verified: how to set entity-specific recognizer thresholds in Presidio (only the source docstring mentions them); the Python `Pattern` constructor sample; Presidio supported language codes and the `languages-config.yml` contents; `presidio-anonymizer` version.
- Not verified: any official Anthropic page on guarding streamed output or holding back partial text; how refusals appear mid-stream (the refusals page was read only to line 139 of its saved text; it says a refusal is a normal 200 response with `stop_reason: "refusal"`).
- Not verified: NeMo Guardrails install command, `config.yml` keys for output rails, and the "self check output" flow (the getting-started page returned 404; the overview pages did not show them). Guardrails AI `on_fail` options beyond `EXCEPTION`. Llama Guard 3 licence terms and exact output format. Bedrock `ApplyGuardrail` API and grounding-check parameters (grounding page not opened). LLM Guard usage code (archived repo shows none). llm-guard.com did not resolve.
- Not verified: the Anthropic `develop-tests` grading-methods tips (page cut off at 100,000 of 151,306 characters; second half not read). Claims about Anthropic spending limits still unopened.
- Not verified: a source for "input guardrails" beyond the mitigate-jailbreaks page; no separate input-guardrail comparison was read. DEPTH_AUDIT is a work list, not a source.
