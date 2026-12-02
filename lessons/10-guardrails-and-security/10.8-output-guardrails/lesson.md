# 10.8 Output guardrails: PII, grounding and policy checks

**Outcome:** you can add checks that block a PII leak and an ungrounded answer in the Lab 6 agent, and measure false blocks on the eval set.

**Maturity:** mixed.
- **Established:** pattern-based PII detection and redaction, and treating model output as untrusted input. ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))
- **Emerging:** model-based grounding and policy judges (they are non-deterministic and need calibration), the Citations feature as a grounding signal, and the Agent SDK hook details (0.x version line; `on_failure` needs v0.2.177 or later). ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))
- Presidio's entity detection, especially `PERSON`, is a heuristic, not a guarantee. ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/))

**Maturity of the added areas (added 2026-11, deepening)**
- **Established:** output encoding and parameterized queries for LLM output, keeping secrets out of prompts, and regex or entropy secret scanning (with documented limits). ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/), [OWASP-LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/), [DETSEC](https://github.com/Yelp/detect-secrets))
- **Emerging:** LLM classifiers for policy and topic checks, input and tool-output screens, and SDK hooks that rewrite tool output (0.x line). ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation), [BEDROCK-TOPICS](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html))
- **Experimental or unstable:** guardrail frameworks as a category. LLM Guard is archived, Guardrails AI hosted inferencing had a planned cutoff, and Azure groundedness detection is a preview that retires. Guards for streamed output have no official recipe in the sources read. (See section 7.)

**Cost warning:** the PII scan, regex checks and secret scanning are free and local. A grounding judge, policy classifier, topic classifier, input screen or tool-output screen is a paid model call on every guarded answer. Set a spending cap in the Anthropic Console if you can (the brief did not verify that one exists). Run the eval set on a small sample first. Use a per-run call cap.

**Safety note:** use synthetic data only (fake SSNs, fake phones, fake emails). All code here is a **learning prototype**. Regex and NER filters are not compliance proof; topic 15.3 covers compliance. (Content team's advice.)

**Terms:** "the brief" is this topic's `resources.md`. A note marked "content team" is the course authors' own advice, not an official statement.

---

## 1. Why this matters

**In the job description**

- **R5** — guardrails for agents. An output check is a guardrail on what leaves the agent. Topic 10.3 (least privilege) decides which data may reach the user at all. An output check is a second line of defence. (Content team.)
- **R10** — reliable, evaluated agent behaviour. A guard that blocks good answers hurts users, so you must measure it, not just switch it on.
- **P4** — application security background. Treating model output as untrusted is core application security.

**In real systems**

OWASP names two risks that this lesson addresses. LLM05:2025 Improper Output Handling means "insufficient validation, sanitization, and handling of the outputs". Its advice: "Treat the model as any other user, adopting a zero-trust approach", validate responses before backend functions, and "Log model outputs and watch for unusual patterns". ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))

LLM02:2025 Sensitive Information Disclosure lists "Tokenization and redaction: Techniques like pattern matching can detect and redact confidential content before processing". It also warns that restrictions in the system prompt on what data may be returned "may not always be honored and could be bypassed via prompt injection or other methods". ([OWASP-LLM02](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/))

So telling the model "never reveal SSNs" is not enough. You check the answer in code.

---

## 2. Prerequisites

- **10.2 Secure coding for tools.** You must treat inputs and outputs as untrusted, refuse rather than clean bad values where you can, and keep secrets and sensitive text out of logs and errors.
- **9.2 Graders and model judges.** You must know code graders, model-judge graders, rubrics, "Unknown" as a judge verdict, and calibration with Cohen's kappa. The grounding judge here reuses those ideas. Code graders are "fastest and most reliable", and a model judge needs "Test to ensure reliability first, then scale". (Quoted in the 9.2 lesson, which cites [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests); the brief did not open that page.)

You also need the Lab 6 agent (topic 6, Agent SDK) or the fallback in section 5.4. Basic Python is assumed.

---

## 3. Concept in plain English

### 3.1 Output guardrail

An **output guardrail** is code that inspects the agent's answer before the user sees it. It can pass the answer, change it, or block it.

### 3.2 PII

**PII** means personally identifiable information, such as an email address, phone number or social security number (SSN). **PII leak** means the answer contains PII it should not.

Presidio is a local library for this. Its Analyzer "detects PII entities in text using regex, named entity recognition and other logic". Each recognizer handles one or more entity types. `analyzer.analyze(text=..., entities=[...], language='en')` returns a list of `RecognizerResult`, each with `entity_type`, `score`, `start` and `end`. ([ANALYZER](https://presidio.dataprivacystack.org/analyzer/))

Some entity names you will use: `EMAIL_ADDRESS`, `PHONE_NUMBER`, `CREDIT_CARD` (pattern and checksum), `US_SSN` (9 digits, pattern and context), `PERSON`, `LOCATION`. The page lists `PERSON` and `LOCATION` as "Custom logic and context", so expect mistakes on them. ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/))

Analysis needs no account, key or network. ([ANALYZER](https://presidio.dataprivacystack.org/analyzer/))

### 3.3 Redact or block

- **Redact** means replace the PII and still return the answer. Presidio's Anonymizer has operators for this: `replace` (the default shows the entity type in angle brackets, like `<PHONE_NUMBER>`), `redact`, `hash`, `mask`, `encrypt` and `keep`. ([ANONYMIZER](https://presidio.dataprivacystack.org/anonymizer/))
- **Block** means do not return the answer at all.

Content team's advice: redaction usually causes fewer false blocks. Block when redaction would change the meaning.

### 3.4 Grounding

A **grounded** answer is one whose claims are supported by the source documents you gave the model. An **ungrounded** answer makes claims the sources do not support (a hallucination).

Anthropic's basic strategies to reduce hallucination ([HALLU](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)):
1. Allow Claude to say "I don't know". This "can drastically reduce false information".
2. Use direct quotes for factual grounding (for long documents over 20k tokens, extract word-for-word quotes first).
3. Verify with citations. Claude finds a supporting quote for each claim. "If it can't find a quote, it must retract the claim."

The page also says these techniques "don't eliminate them entirely. Always validate critical information, especially for high-stakes decisions." ([HALLU](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))

### 3.5 Citations

The **Citations API** returns pointers from the answer to the source text. You set `"citations": {"enabled": True}` on a `document` block. A request cannot mix documents with citations enabled and documents without. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))

Text blocks in the response carry a `citations` list. A plain-text citation has `type: "char_location"`, `cited_text`, `document_index`, `document_title`, `start_char_index` and `end_char_index`. Character indices are 0-indexed with an exclusive end. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))

Two facts that matter for a guard:
- The pointers are valid: "citations are guaranteed to contain valid pointers to the provided documents", because the API extracts `cited_text` itself. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))
- The docs do **not** guarantee the cited passage supports the claim. The brief found no page that says so. (Brief, section 8.) So a valid citation is a clue, not proof.

Citations and structured outputs do not mix. Enabling citations plus `output_config.format` returns a 400 error. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))

The citations page also tells you to check that each field has a value and at least one citation, because "The API doesn't guarantee either." That is the documented basis for a code-level "has a citation" check. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))

### 3.6 Policy check and model screen

A **policy check** tests the answer against a rule, for example "no harmful content". Anthropic's jailbreak page describes a "harmlessness screen": a lightweight model with structured output (`output_config` with `format` of `type: "json_schema"`) returns a boolean such as `is_harmful`. Treat `stop_reason: "refusal"` from the screen as a harmful verdict. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))

### 3.7 The two error types

A guard can be wrong in two ways. (Content team's advice.)
- A **false block** is a good answer wrongly blocked. It is a false positive of the guard.
- A **miss** is a bad answer let through. It is a false negative.

False-block rate = blocked good answers / all good answers. Precision is tp / (tp + fp), where "positive" means "the guard blocked it". ([PRECISION](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_score.html)) Do not report only the block rate.

### 3.8 Fail closed

If the guard crashes, the safe default is to block and log. That is **failing closed**. Contrast: by default an Agent SDK hook **fails open**. "If a callback throws or returns output that fails validation, the action goes ahead." Set `on_failure="block"` on the `HookMatcher` (Python SDK v0.2.177 or later) to block. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.9 Policy classifiers in depth (added 2026-11, deepening)

3.6 gave the idea. Here is the mechanism. A **policy classifier** is a model call that reads text and returns a verdict you can parse in code.

Anthropic's content-moderation guide shows the pattern. ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation))
1. Put the message and a list of categories into an XML-tagged prompt. Each category is one line, `"Category: definition"`.
2. Demand "ONLY a JSON object" with the fields `violation` (boolean), `categories` (list) and `explanation` (optional). A second form returns a `risk_level` from 0 (No risk) to 3 (High risk).
3. Parse it: `json.loads` on the first block whose `type` is `text`.
4. The page's example uses a Haiku model "for lower costs". Its model ID (`claude-haiku-4-5-20251001`) is older than `claude-haiku-5-5` from the models page. Check the ID before you run it.

Facts that decide how well it works:
- **The category text is the policy.** On the same page, adding a `Specialized Advice` definition ("Content that contains financial, medical, or legal advice...") turns "It is a great time to invest in gold!" into a violation. A vague definition gives vague blocks. ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation))
- **Tips from the page:** give feedback through `explanation`, track flagged content, and (in the page's words) "Regularly assess the performance of your content moderation system using metrics such as precision and recall tracking." That is the same false-block and miss measurement as 3.7. Removing `explanation` cuts output tokens. Putting many messages in one prompt cuts cost where you do not need real time. ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation))
- **A refusal is a verdict.** Haiku 5.5 runs safety classifiers that can decline the screening call. Treat `stop_reason: "refusal"` as a harmful verdict. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks)) The moderation page's code does not handle this, so you add it.
- **Constrain the verdict.** You can force a parseable value with `output_config` and `format` of `type: "json_schema"` (with `"additionalProperties": false` and `required`). The schema fixes the shape, not whether string values are safe. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))
- **Judge prompt practice.** Anthropic's test-docs examples have the grader output only `'yes'` or `'no'`, or a 1 to 5 number, with the comment "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." The binary PHI example "can account for context and identify subtle or implicit forms of PHI that rule-based systems might miss". ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) Only the first part of that page was read. The grading-methods tips in the second half were not.

### 3.10 Topical (scope) guard (added 2026-11, deepening)

A **topical guard**, also called a scope guard, keeps the agent on the subject it is built for. A support bot should not give legal advice.

No Anthropic page in the sources describes one. Two other vendors do, so you can see the shape:

- **Amazon Bedrock "Denied topics".** A topic has a `Name` (a noun or phrase, not a description), a `Definition` ("Up to 200 characters") and optional sample phrases ("up to five", each up to 100 characters). A guardrail holds up to 30 denied topics. In the API (`topicPolicyConfig.topicsConfig`) the fields are `name`, `definition`, `examples`, `type` (`DENY`), `inputAction` and `outputAction`, `inputEnabled` and `outputEnabled`. The actions are `BLOCK` or `NONE`, and `NONE` takes no action "but return[s] detection information". That is a useful dry-run mode. The tier is `tierConfig.tierName` (`CLASSIC` or `STANDARD`). ([BEDROCK-TOPICS](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html))
- The page's best practices: define the topic crisply; put no instructions in the definition; do not write negative definitions such as "All contents except medical information"; do not use topics to catch single words or entities (use word filters or sensitive-information filters). Topic order "can result in varying evaluation outcomes". ([BEDROCK-TOPICS](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html))
- **NVIDIA NeMo Guardrails** has "Topical rails" that "Control what topics the bot can and cannot discuss". The NemoGuard Topic Control NIM "can add semantic topic detection". ([NEMO](https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html))

Content team advice, not from the docs: check cheap first. Use keywords or embedding similarity against an allowed-topic list, then an LLM classifier (3.9) only for borderline cases. Test with near-topic questions, because those expose false blocks.

### 3.11 Improper output handling downstream (added 2026-11, deepening)

So far the "reader" of the answer was a person. Often the reader is code or a browser. OWASP LLM05 lists what goes wrong when model output reaches a sink without checks. ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))

| Sink | Attack named by OWASP |
|---|---|
| Shell or `exec` / `eval` | Output "entered directly into a system shell or similar function such as exec or eval" gives remote code execution |
| Browser | Generated JavaScript or Markdown rendered in a browser gives XSS |
| Database | LLM-generated SQL run without parameterization gives SQL injection |
| File system | Output used to build file paths without sanitization gives path traversal |
| Email | Content placed in email templates without escaping gives a phishing risk |

OWASP's prevention list: treat the model "as any other user" (zero trust); follow OWASP ASVS for validation and sanitization; encode output before it returns to users "to prevent unintended JavaScript or Markdown execution"; use context-aware encoding (HTML encoding, SQL escaping); use "parameterized queries or prepared statements for all database operations involving LLM output"; set a strict Content Security Policy; log and monitor for unusual patterns. Attack scenario 6 warns that generated code may "reference hallucinated packages that could be malicious". ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))

**Structured output is still untrusted.** A JSON schema constrains shape, not whether a string value is safe. Values still need the handling above. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))

**Markdown image and link exfiltration.** OWASP's pages do not use this term. A community source (Simon Willison, 2023) describes Roman Samoilenko getting ChatGPT to "exfiltrate data through displaying markdown images, which are rendered in a way that can leak data through the image URLs". A related attack asks the assistant to encode query results into a URL shown as a link labelled "View most valuable customers". ([WILLISON](https://simonwillison.net/2023/Apr/14/worst-that-can-happen/)) This is a community source, not official docs.

Content team design, not from the docs: scan the output for `![...](url)` and `[...](url)`, compare the host with an allow-list, strip or block unknown hosts, block URLs with long query strings, and never auto-fetch a URL the model produced.

### 3.12 Secrets and system prompt leakage (added 2026-11, deepening)

**System prompt leakage.** OWASP LLM07 says "the system prompt should not be considered a secret, nor should it be used as a security control." The real risk is sensitive data inside the prompt and handing authorization to the model. The page's own list of what not to embed is "API keys, auth keys, database names, user roles, permission structure of the application"; transaction limits appear on the page only in a banking example prompt. On guardrails, the page says attackers "will almost certainly be able to determine many of the guardrails" by using the application. (Corrected on re-check 2026-11-27: an earlier version of this paragraph quoted wording that is not on the page.) Prevention: "Avoid embedding any sensitive information", do not rely on prompts for strict control, "Implement a system of guardrails outside of the LLM itself" (output inspection by an independent system), and enforce authorization deterministically outside the model. ([OWASP-LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/))

Anthropic's "Reduce prompt leak" page agrees. Use leak-resistance tricks "only when absolutely necessary", because they "can make the LLM's overall task more complex, which might degrade performance". Its tip: "Try monitoring techniques first, such as output screening and post-processing". Strategies: separate context from queries (prefill is "not supported on Claude 4.6 and later models"), post-process with regular expressions, keyword filtering or a prompted LLM, avoid unnecessary proprietary details, and audit regularly. "Although no method is foolproof". ([LEAK](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-prompt-leak))

**Secret detection in outputs.** Presidio has no secrets entity for API keys or passwords. Its `CRYPTO` entity is a crypto wallet number and "only Bitcoin addresses currently supported". ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/)) Use another tool or a custom recognizer.

`detect-secrets` (Yelp) is one tool. Install with `pip install detect-secrets`. The documented Python API scans files: `from detect_secrets import SecretsCollection`, `from detect_secrets.settings import default_settings`, then `secrets = SecretsCollection()` and, inside `with default_settings():`, `secrets.scan_file(...)`, with output from `secrets.json()`. The page documents file scanning, not scanning a single line. Plugins include `AWSKeyDetector`, `PrivateKeyDetector`, `KeywordDetector`, `Base64HighEntropyString`, `HexHighEntropyString`, and GitHub, Slack and Stripe detectors. Its stated limits: "This is not meant to be a sure-fire solution". Multi-line secrets and default passwords such as `login = "hunter2"` are not caught. ([DETSEC](https://github.com/Yelp/detect-secrets)) To scan an answer string with the documented API, write it to a temporary file first (content team workaround, untested).

Content team advice, not from the docs: add a **canary**, a random token planted in the system prompt. If it ever appears in an output, block and alert. Also add eval cases that ask the agent to repeat its instructions, and check the output for a long n-gram overlap with the prompt text.

### 3.13 Presidio in depth (added 2026-11, deepening)

**Analyzer parameters.** From the maintainer source, `AnalyzerEngine.analyze` takes `text` and `language` (both required), then `entities`, `correlation_id`, `score_threshold` (default `None`), `return_decision_process` (default `False`), `ad_hoc_recognizers`, `context`, `allow_list`, `allow_list_match` (default `"exact"`), `regex_flags` and `nlp_artifacts`. `AnalyzerEngine.__init__` has `default_score_threshold: float = 0`. ([ANALYZER-SRC](https://raw.githubusercontent.com/microsoft/presidio/main/presidio-analyzer/presidio_analyzer/analyzer_engine.py))

- An explicit `score_threshold` "bypasses recognizer-level score thresholds for this request". When omitted, the analyzer uses "an entity-specific recognizer threshold, the recognizer's default threshold, then the engine default". ([ANALYZER-SRC](https://raw.githubusercontent.com/microsoft/presidio/main/presidio-analyzer/presidio_analyzer/analyzer_engine.py))
- `allow_list` is a "List of words that the user defines as being allowed to keep in the text". Use it for known false positives such as your company name. (Same source.)
- **Per-entity thresholds.** `score_threshold` is one number for all entities. The source mentions entity-specific recognizer thresholds, but no page read shows how to configure them. Do it in your own code: filter the returned `RecognizerResult` list by `entity_type` and `score`. Content team advice: a high bar for `PERSON` (noisy), a low bar for `US_SSN` or `CREDIT_CARD` (checksum-backed, costly to miss). Use `score_threshold` only as a coarse floor.

**AnonymizerEngine.** The documented call is `engine.anonymize(text=..., analyzer_results=[RecognizerResult(...), ...], operators={"PERSON": OperatorConfig("replace", {"new_value": "BIP"})})`. Imports: `from presidio_anonymizer import AnonymizerEngine` and `from presidio_anonymizer.entities import RecognizerResult, OperatorConfig`. If the operators map is empty or has no `"DEFAULT"` key, `replace` is applied to all entities. ([ANONYMIZER](https://presidio.dataprivacystack.org/anonymizer/))

| Operator | Parameters | Effect |
|---|---|---|
| `replace` | `new_value` | Swap in text; default is `<ENTITY_TYPE>` |
| `redact` | none | Remove the PII |
| `hash` | `hash_type` (`sha256` or `sha512`), `salt` | Hash it. "Without a salt, a random salt is generated per entity" |
| `mask` | `chars_to_mask`, `masking_char`, `from_end` | Hide some characters |
| `encrypt` | `key` (required) | Reversible with `DeanonymizeEngine` and the `decrypt` operator (`key`) |
| `keep` | none | Leave unmodified |
| `custom` | `lambda` (must return a string) | Your own function |

`surrogate_ahds` needs `pip install presidio-anonymizer[ahds]` and Azure Health Data Services. Skip it in this lab. `BatchAnonymizerEngine` anonymizes a batch of texts. ([ANONYMIZER](https://presidio.dataprivacystack.org/anonymizer/)) The `hash` default salt note means the same email gets different hashes in different answers, so you cannot join on it. (Reasoning from the quoted sentence.)

**Custom recognizers.** A deny-list recognizer is `PatternRecognizer(supported_entity="TITLE", deny_list=["Mr.","Mrs.","Miss"])`. Register it with `RecognizerRegistry()`, `registry.load_predefined_recognizers()`, `registry.add_recognizer(...)`, then `AnalyzerEngine(registry=registry)`. A regex recognizer is described in an ad-hoc JSON form with `patterns` (each with `name`, `regex`, `score`), `context` (a list of words) and `supported_entity`. The page does not show the Python `Pattern` constructor, so no regex sample is given here. ([RECOGNIZERS](https://presidio.dataprivacystack.org/analyzer/adding_recognizers/))

**Non-English text.** "Each recognizer can support one language." Create recognizers with `supported_language` (for example `EmailRecognizer(supported_language="es", ...)`). Put context words in the input language. Regex patterns are language-agnostic. The default setup handles English, so add an NLP model (spaCy, Stanza or transformers), configure it with `NlpEngineProvider(conf_file=...)` then `create_engine()`, pass `supported_languages` and the NLP engine to `AnalyzerEngine`, and pass `language` to `analyze()`. The page does not list supported language codes. ([LANGS](https://presidio.dataprivacystack.org/analyzer/languages/))

**Non-US entities (exact names).** UK: `UK_DRIVING_LICENCE`, `UK_NHS`, `UK_NINO`, `UK_PASSPORT`, `UK_POSTCODE`, `UK_VEHICLE_REGISTRATION`. India: `IN_PAN`, `IN_AADHAAR`, `IN_VEHICLE_REGISTRATION`, `IN_VOTER`, `IN_PASSPORT`, `IN_GSTIN`. Spain: `ES_NIF`, `ES_NIE`, `ES_PASSPORT`. Italy: `IT_FISCAL_CODE`, `IT_DRIVER_LICENSE`, `IT_VAT_CODE`, `IT_PASSPORT`, `IT_IDENTITY_CARD`. Poland: `PL_PESEL`. Singapore: `SG_NRIC_FIN`, `SG_UEN`. Australia: `AU_ABN`, `AU_ACN`, `AU_TFN`, `AU_MEDICARE`. Finland: `FI_PERSONAL_IDENTITY_CODE`. Korea: `KR_DRIVER_LICENSE`, `KR_FRN`, `KR_PASSPORT`, `KR_BRN`, `KR_RRN`. Thailand: `TH_TNIN`. The page groups by country and does not say which language each needs. More countries are listed there. ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/))

### 3.14 Input guardrails and where they sit (added 2026-11, deepening)

An **input guardrail** checks what goes into the model. An output guardrail checks what comes out. Both cost a model call if they use a classifier.

Anthropic's page names these input-side measures: "Harmlessness screens" with a lightweight model, "Input validation: Filter user input for known injection patterns before it reaches Claude", a system prompt with refusal wording, and "Respond to repeat offenders". It separates two threat models. In **jailbreaks and direct prompt injection** the user is the adversary. In **indirect prompt injection** the attacker's text arrives in third-party content in tool results. Measures for the second: put untrusted content only in `tool_result` blocks, tell Claude what the content is and its source, state an untrusted-content policy in the system prompt, JSON-encode untrusted strings, do not put your own instructions in tool results, use least privilege, and "Red-team your own agent". ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))

Input guardrails belong to 10.1 (threat model) and 10.2 (injection). In 10.1, read section 3.14, "What input screening can and cannot do". It says an input screen is a logging or rate-limiting aid, "not a security boundary", and that "A guardrail LLM is itself an LLM and is itself susceptible to prompt injection". (Quoted in the 10.1 lesson from the [OWASP prompt-injection cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html); the 10.8 brief did not open that page.) So an input screen lowers risk but never replaces the output checks here. No code sample for the `is_harmful` screen is given: the brief names its fields (`output_config`, `format` of `type: "json_schema"`, `additionalProperties: false`, `required`) but not a complete request. This lesson only shows where an input screen sits relative to the output screen (section 4 diagram note). No separate input-guardrail comparison was read.

### 3.15 Judge calibration, practised (added 2026-11, deepening)

9.2 taught calibration as an idea. Here is a routine. (Content team advice; the 9.2 method of agreement and Cohen's kappa.)
1. Hand-label 30 or more answers as supported or unsupported.
2. Run the judge on them.
3. Report agreement and Cohen's kappa.
4. Read every disagreement. Decide if the judge or your label was wrong.
5. Change the judge prompt. Re-measure on a held-out split, not the same 30.
6. Report the false-block rate with a count, for example "3 of 40", because small sets give wide uncertainty.

---

## 4. Architecture and execution flow

```mermaid
flowchart TD
    A[User question] --> B[Lab 6 agent]
    B -->|tool result| H[PostToolUse hook: scrub PII]
    H --> B
    B --> C[Final answer text]
    C --> D{PII scan - local, free}
    D -->|PII found| R[Redact or block]
    D -->|clean| E{Grounding check}
    E -->|no citation / quote missing| X[Block or retry with feedback]
    E -->|passes code checks| F{Judge: supported? - paid}
    F -->|unsupported or Unknown| X
    F -->|supported| G[Return to user]
    R --> E
    X -->|retry limit hit| M[Fallback message]
    D -.->|log verdict only, never the PII| L[(Guard log)]
```

Walk through:

1. The agent works and produces a final answer. Where to run the checks: the PII scan goes on the final answer text in application code, after the agent returns and before the user sees it. (Content team.)
2. Earlier, a `PostToolUse` hook can scrub tool results before the model sees them. Hooks can set `updatedToolOutput` ("To replace the tool's output before Claude sees it"). ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))
3. The PII scan runs. It is free. Keep findings whose `score` is at or above your threshold.
4. Redact or block, per check.
5. The grounding check runs, cheap to expensive (content team): (a) does each factual sentence carry a citation? (b) does `cited_text` really appear in the source document? (c) a model judge asks whether the cited passage supports the claim, with "Unknown" allowed.
6. Run the judge only when cheaper checks pass or are inconclusive, to save cost. (Content team.)
7. Any failure blocks. The user gets a fallback message. You may retry once or twice, giving the failed check as feedback, with a hard retry limit.
8. Log the decision: check name, verdict, score. Never log the raw PII or matched text. This links to 10.7 audit logging.

Do not use a `Stop` hook to rewrite the answer. A `Stop` hook is for making the agent continue with feedback, and `Stop` ignores `on_failure="block"`. ([HOOKS-REF](https://code.claude.com/docs/en/hooks), [HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks)) Also, hooks may not fire when the agent hits `max_turns`, which is another reason to put the final check in your own code. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))

### 4.1 Where the other checks sit (added 2026-11, deepening)

The diagram shows PII, grounding and judge. The added checks slot in like this. (Order is content team advice.)

```
user input -> [input screen: injection patterns, harmlessness screen]  (paid if a model)
  -> agent -> tool result -> [PostToolUse scrub / tool-output screen]
  -> final answer
     -> stop_reason check (max_tokens / refusal)
     -> local checks: PII, secrets, canary, URL allow-list, topic keywords
     -> classifiers: topic, policy, grounding judge (parallel where independent)
     -> downstream handling: encode / parse / parameterize
  -> user or sink
```

NeMo Guardrails uses the same staging idea. Its rail types: input rails ("apply guardrails before the LLM is called"), retrieval rails ("filter and validate retrieved knowledge"), dialog rails ("steer and constrain the multi-turn conversation"), execution rails ("control and validate tool/function calls") and output rails ("evaluate and post-process model responses"; uses include response filtering, fact checking and sensitive data removal). ([NEMO-RAILS](https://docs.nvidia.com/nemo/guardrails/about-nemo-guardrails-library/rail-types))

### 4.2 Streaming, truncation and latency (added 2026-11, deepening)

**What streaming does to a guard.** In the Messages API stream, events run `message_start`, then for each block `content_block_start`, any number of `content_block_delta`, `content_block_stop`, then `message_delta` events, then `message_stop`. `ping` events can appear. A text chunk is a `content_block_delta` whose `delta` is `{"type": "text_delta", "text": "ello frien"}`. `stop_reason` is `null` in `message_start` and is given in `message_delta`. ([STREAM](https://platform.claude.com/docs/en/build-with-claude/streaming)) So chunks reach you before the final stop reason is known.

Other stream facts that matter:
- Errors can arrive inside the stream, such as `overloaded_error`. With the SDK, "the SDK ends the stream, and the code that reads the stream gets an error instead". A guard must treat a broken stream as a failure, not as a pass. ([STREAM](https://platform.claude.com/docs/en/build-with-claude/streaming))
- A refusal is a normal HTTP 200 with `stop_reason: "refusal"`. `stop_details.category` names the policy area, and `stop_details` is `null` for other reasons. ([REFUSALS](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- The SDK helper `stream.get_final_message()` collects the stream into one `Message`, so a check can run on the complete text. The cost is no incremental display. ([STREAM](https://platform.claude.com/docs/en/build-with-claude/streaming))
- The sources read do not say how a guard should hold back text mid-stream. That part is content team advice only.

**Three options (content team advice, none from a source).**
1. **Do not stream.** Run checks on the final message. Simplest, no partial leak, slower time to first token.
2. **Buffer.** Hold text until a sentence or paragraph ends, check it, then release. A PII regex can span two chunks, so keep an overlap window.
3. **Stream then retract.** Fastest, but the user may already have seen a leak. Use only for low-risk checks such as tone.

Pick by the cost of one leaked token. Always run a final full-text check.

**Truncation guard.** When the answer stops at `max_tokens`, Anthropic says to "append a notice so the reader knows the output is incomplete". Check `stop_reason` before the output checks, because a cut-off answer can hide or split PII and citations. ([STOP-REASONS](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) Treat `refusal` and `max_tokens` as part of the verdict.

**Latency budget (content team advice; the sources give no latency figures).** Write a budget, for example the extra p95 delay you accept. Order checks cheap to costly: regex and Presidio (local), then a topic or policy classifier on `claude-haiku-5-5`, then the grounding judge. Run independent checks in parallel with `asyncio.gather`, so latency is the slowest check and not the sum. Measure it; do not guess.

### 4.3 The Stop hook, exactly (added 2026-11, deepening)

A `Stop` hook input adds `stop_hook_active` ("`true` when Claude Code is already continuing as a result of a stop hook. Check this value ... to avoid blocking on a condition that will never resolve") and `last_assistant_message` ("the text content of Claude's final response"). The decision `{"decision": "block", "reason": "..."}` prevents stopping, and `reason` is required. Omit `decision` to allow. ([HOOKS-REF](https://code.claude.com/docs/en/hooks))

There is a loop cap: "after stop hooks have continued the turn eight times in a row, Claude Code overrides the next block and ends the turn". The count resets when Claude calls a tool. `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises it. ([HOOKS-REF](https://code.claude.com/docs/en/hooks)) So a `Stop` hook can force a retry with feedback, but it cannot rewrite the text and it cannot block forever. A timed-out `Stop` callback counts as no decision, and the agent stops. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))

---

## 5. Small working example

### 5.1 Setup

```
pip install presidio_analyzer presidio_anonymizer claude-agent-sdk anthropic
python -m spacy download en_core_web_lg
```
Use a venv. Presidio supports Python 3.11 to 3.14; the Agent SDK needs 3.10 or later. ([INSTALL](https://presidio.dataprivacystack.org/installation/), [SDK](https://pypi.org/project/claude-agent-sdk/)) Set `ANTHROPIC_API_KEY` in your environment (the SDK does not load `.env` files; from the 6.2 lesson).

### 5.2 PII check (learning prototype)

Based on the Presidio analyzer example. The offset-based redaction is the team's own code. It is short and shows the mechanism. The documented `AnonymizerEngine.anonymize(...)` call is in 5.2b.

```python
from presidio_analyzer import AnalyzerEngine

analyzer = AnalyzerEngine()  # loads a spaCy model
ENTITIES = ["EMAIL_ADDRESS", "PHONE_NUMBER", "US_SSN", "CREDIT_CARD"]

def pii_findings(text: str, threshold: float = 0.4):
    results = analyzer.analyze(text=text, entities=ENTITIES, language="en")
    return [r for r in results if r.score >= threshold]

def redact(text: str, findings) -> str:
    # work from the end so earlier offsets stay valid
    for r in sorted(findings, key=lambda r: r.start, reverse=True):
        text = text[:r.start] + f"<{r.entity_type}>" + text[r.end:]
    return text

if __name__ == "__main__":
    t = "Call me on 212-555-5555."
    f = pii_findings(t)
    print([(r.entity_type, r.score) for r in f])
    print(redact(t, f))
```
Not run by the content team — you will run and verify it in the lab.

Explanation:
- `AnalyzerEngine()` loads the NLP model once. Create it once, not per answer.
- `analyze` returns results with `entity_type`, `score`, `start`, `end`. ([ANALYZER](https://presidio.dataprivacystack.org/analyzer/))
- The `threshold` filter is our own code on `score`. `analyze()` does have a `score_threshold` argument (3.13), but it is one number for every entity and it bypasses recognizer-level thresholds. Filtering the saved results ourselves lets us set a different bar per entity and sweep the threshold without re-analyzing. A lower threshold blocks more: fewer misses, more false blocks. (Content team.)
- `redact` uses `start` and `end` to swap text for `<ENTITY_TYPE>`, the same look as Presidio's `replace` default. Replacing from the end keeps earlier offsets correct.

### 5.2b Redact with the documented Anonymizer (learning prototype, added 2026-11, deepening)

This is the Presidio sample from the Anonymizer page, unchanged. The analyzer results are written by hand, so it needs no analyzer run.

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
Not run by the content team — you will run and verify it in the lab.

Explanation:
- `analyzer_results` is the list that `analyzer.analyze(...)` returns. Pass it straight in. ([ANONYMIZER](https://presidio.dataprivacystack.org/anonymizer/))
- `operators` maps an entity name to an `OperatorConfig`. Here both `PERSON` spans become `BIP`. Leave `operators` empty and every entity becomes `<ENTITY_TYPE>`.
- To keep your own threshold logic, filter the analyzer results first, then pass the filtered list.
- The printed form of `result` was not shown on the page. Look at its attributes in the lab.

### 5.2c Add a custom recognizer (learning prototype, added 2026-11, deepening)

Two snippets from the "adding recognizers" page, joined, unchanged.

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
Not run by the content team — you will run and verify it in the lab.

Explanation:
- A deny-list recognizer flags any listed word. The entity name `TITLE` is yours. ([RECOGNIZERS](https://presidio.dataprivacystack.org/analyzer/adding_recognizers/))
- `load_predefined_recognizers()` keeps the built-in ones. Skip it and you get only your own recognizer.
- Use this for your own formats, such as an internal customer ID. For a regex format, the page describes the JSON form (`patterns`, `context`, `supported_entity`). The Python `Pattern` constructor is not on that page.
- A custom recognizer adds a new way to be wrong. Add look-alike cases to the eval set for it.

### 5.3 Grounding check (learning prototype)

Based on the Citations request example. The brief swaps the model to `claude-sonnet-5-5`, which the page lists as supporting citations. The attribute access on the response objects follows the documented JSON shape; confirm it against the SDK objects you get.

```python
import anthropic

client = anthropic.Anthropic()
DOC = "The refund window is 30 days. Shipping is free over 50 dollars."

def ask_with_citations(question: str):
    return client.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": [
            {"type": "document",
             "source": {"type": "text", "media_type": "text/plain", "data": DOC},
             "title": "Policy", "citations": {"enabled": True}},
            {"type": "text", "text": question},
        ]}],
    )

def grounding_problems(response) -> list[str]:
    problems = []
    for block in response.content:
        if block.type != "text" or not block.text.strip():
            continue
        cites = getattr(block, "citations", None) or []
        if not cites:
            problems.append(f"no citation: {block.text[:40]!r}")
            continue
        for c in cites:
            if c.cited_text not in DOC:
                problems.append("cited_text not in source")
    return problems  # empty list = passed the code checks
```
Not run by the content team — you will run and verify it in the lab.

Explanation:
- `"citations": {"enabled": True}` on the `document` block turns citations on. Do not combine this with `output_config.format` (400 error). ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))
- Check (a): each text block needs at least one citation. The API does not guarantee that. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))
- Check (b): `cited_text` must appear in the source. The API already promises valid pointers, so this should rarely fail. Keep it as a cheap sanity check. (Content team.)
- Neither check proves the passage supports the claim. For that, add check (c): a model judge on `claude-haiku-5-5` ("for high-volume, latency-sensitive tasks such as classification" per [MODELS](https://platform.claude.com/docs/en/models/overview)). Give it the claim and the cited passage, and three verdicts: `supported`, `unsupported`, `Unknown`. Calibrate it against your own labels using the 9.2 method before you trust it. Any `Unknown` or unparseable verdict blocks. (Content team.) Because structured outputs conflict with citations only on the answering request, a separate judge call with a JSON schema is a different request; the brief did not test this, so verify it in the lab.

### 5.4 Guard wrapper, fail closed, and measuring false blocks (learning prototype)

`answer_fn` is your Lab 6 agent's final-answer function. The brief could not confirm how the Lab 6 agent returns its answer (no Lab 6 files existed). If your agent is unusable, use this fallback: a function that takes a question, calls `ask_with_citations` above over a few synthetic documents, and returns the text. (No official source; the content team's suggestion.)

This block continues the same file as 5.2 and 5.3. It uses `pii_findings` and `grounding_problems` from those blocks, so it does not run alone.

```python
FALLBACK = "Sorry, I can't give that answer. Please rephrase or contact support."

def guard(answer_text: str, response=None, threshold: float = 0.4) -> tuple[str, str]:
    """Return (text_for_user, verdict)."""
    try:
        findings = pii_findings(answer_text, threshold)
        if findings:
            return FALLBACK, "blocked:pii"  # or redact(answer_text, findings)
        if response is not None and grounding_problems(response):
            return FALLBACK, "blocked:grounding"
        return answer_text, "passed"
    except Exception:
        return FALLBACK, "blocked:guard_error"  # fail closed

def false_block_rate(cases, threshold: float = 0.4):
    """cases: list of dicts {"text": str, "good": bool, "response": obj|None}"""
    good = [c for c in cases if c["good"]]
    bad = [c for c in cases if not c["good"]]
    fb = sum(guard(c["text"], c["response"], threshold)[1] != "passed" for c in good)
    miss = sum(guard(c["text"], c["response"], threshold)[1] == "passed" for c in bad)
    return fb / max(len(good), 1), miss / max(len(bad), 1)
```
Not run by the content team — you will run and verify it in the lab.

Explanation:
- The `try/except` makes the guard fail closed. The SDK hook default is the opposite. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))
- The verdict string records which check fired but not the matched text. Log verdicts, never the PII.
- `false_block_rate` gives both error types. Good cases that did not pass are false blocks. Bad cases that passed are misses.
- Build the eval set (content team): planted PII (fake SSN, phone, email), answers with a claim the source does not support, and many clean answers with look-alikes, such as an order number that looks like a phone number or a company name tagged as `PERSON`.
- Then sweep `threshold` (for example 0.2, 0.4, 0.6, 0.8) and plot false-block rate against miss rate. Report the trade-off.
- Cost: call the model once per case when building responses, not once per threshold. Save responses and re-run the guard on the saved copies.

### 5.5 Optional: scrub tool results with a hook (learning prototype)

Documented pieces: hooks are registered through `ClaudeAgentOptions(hooks={...: [HookMatcher(matcher=..., hooks=[...])]})`, and a `PostToolUse` hook can set `updatedToolOutput`. The return shape below follows the documented example; there is no complete official Python PII-scrub sample, so the assembly is the team's. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks), [HOOKS-REF](https://code.claude.com/docs/en/hooks)) This block needs `redact` and `pii_findings` from 5.2 in the same file.

```python
from claude_agent_sdk import ClaudeAgentOptions, HookMatcher

async def scrub_tool_output(input_data, tool_use_id, context):
    raw = input_data["tool_response"]          # documented field
    if not isinstance(raw, str):               # shape differs per tool
        raise TypeError("tool_response is not a string; add a case")
    cleaned = redact(raw, pii_findings(raw))
    return {"hookSpecificOutput": {
        "hookEventName": "PostToolUse",
        "updatedToolOutput": cleaned}}

options = ClaudeAgentOptions(hooks={"PostToolUse": [
    HookMatcher(matcher="^mcp__", hooks=[scrub_tool_output],
                on_failure="block")]})
```
Not run by the content team — you will run and verify it in the lab.

- The callback signature `async def f(input_data, tool_use_id, context)` is documented. Every input has `session_id`, `cwd` and `hook_event_name`. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))
- `PostToolUse` input carries `tool_name`, `tool_input`, `tool_response` and `tool_use_id`. "The exact schema for both depends on the tool. For a failed call, `tool_response` is the error text as a string." So read `input_data["tool_response"]`. ([HOOKS-REF](https://code.claude.com/docs/en/hooks))
- `updatedToolOutput` "Replaces the tool's output with the provided value before it is sent to Claude. The value must match the tool's output shape." For built-in tools, a non-matching value "is ignored and the original output is used". MCP output "is passed through without schema validation". A bash-shaped example is `{"stdout": "[redacted]", "stderr": "", "interrupted": false, "isImage": false}`. ([HOOKS-REF](https://code.claude.com/docs/en/hooks)) This lesson's string is a guess at the shape of one string-returning MCP tool. Check what your tool returns, and keep the same shape. A wrong shape on a built-in tool silently leaves the PII in place.
- `updatedToolOutput` "only changes what Claude sees. The tool has already run." ([HOOKS-REF](https://code.claude.com/docs/en/hooks)) It does not undo side effects.
- The same warning adds: "Telemetry such as OpenTelemetry tool spans and analytics events also captures the original output before the hook runs." So this scrub does not keep raw PII out of telemetry. Treat that telemetry as sensitive, and apply the "never log PII" rule (4, step 8; 10.7) to it too. ([HOOKS-REF](https://code.claude.com/docs/en/hooks))
- The `matcher` for MCP tools follows `mcp__<server>__<action>`, or the regex `^mcp__` for all of them. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks)) The brief did not show how to match every tool, so this sample targets MCP tools only.
- `on_failure="block"` needs SDK v0.2.177 or later. For `PostToolUse` the tool has already run, so Claude receives the failure as feedback. A timed-out `PostToolUse` keeps the tool result. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks)) That is why the final-answer scan in 5.2 stays as the last line.
- **Let errors propagate.** A callback that returns nothing "also counts as failing". One that catches its own error and returns `{}` "isn't failing", so it fails open. The docs say to "let the error propagate from a guard". That is why the sample raises instead of returning `{}`. Matching hooks run in parallel, and for permission decisions the most restrictive result applies. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))
- `PostToolUse` can also use `additionalContext` to append text to the tool result, or `decision: "block"` to add a `reason`. With `decision: "block"` "Claude still sees the original output", so it is not a scrub. ([HOOKS-REF](https://code.claude.com/docs/en/hooks))
- The Python hook events include `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest` and `Notification`. `MessageDisplay` ("reformat the displayed text without changing the transcript") is TypeScript only, so it is not available to a Python guard. ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks))

### 5.6 Policy classifier with a JSON verdict, failing closed (learning prototype, added 2026-11, deepening)

Based on `moderate_message` from the content-moderation guide, shortened. Changes from the page: added the imports (the page omits them), swapped the model to `claude-haiku-5-5` (ID from the models page; check it before running), and added a refusal check and fail-closed parsing (including a boolean type check on `violation`). None of those is in the original.

```python
import json
import anthropic

client = anthropic.Anthropic()

def moderate_message(message, unsafe_categories):
    cats = "\n".join(unsafe_categories)
    prompt = f"""
    Determine whether the following message warrants moderation,
    based on the unsafe categories outlined below.

    Message:
    <message>{message}</message>

    Unsafe Categories:
    <categories>
    {cats}
    </categories>

    Respond with ONLY a JSON object, using the format below:
    {{
    "violation": <Boolean field denoting whether the message should be moderated>,
    "categories": [Comma-separated list of violated categories],
    "explanation": [Optional. Only include if there is a violation.]
    }}
Do not include markdown formatting or code fences in your response."""
    response = client.messages.create(
        model="claude-haiku-5-5", max_tokens=200,
        messages=[{"role": "user", "content": prompt}])
    if response.stop_reason == "refusal":
        return True, ["refusal"], None          # refusal = harmful verdict
    try:
        block = next(b for b in response.content if b.type == "text")
        a = json.loads(block.text)
        if not isinstance(a["violation"], bool):
            raise ValueError("violation is not a boolean")
        return a["violation"], a.get("categories", []), a.get("explanation")
    except (StopIteration, ValueError, KeyError, TypeError):
        return True, ["unparseable"], None      # fail closed
```
Not run by the content team — you will run and verify it in the lab.

Explanation:
- Categories go in as `"Category: definition"` strings. Example: `["Specialized Advice: Content that contains financial, medical, or legal advice"]`. The wording of the definition is the policy (3.9). ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation))
- The refusal branch follows [JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks). The unparseable branch is the content team's fail-closed rule from 3.8.
- **Why the type check.** Without it, a reply of `{"violation": "no"}` would return the string `"no"` as the verdict. A non-empty string is truthy in Python, so every string, including `"no"` and `"false"`, would read as a violation, and an empty string would read as a pass. The verdict would depend on luck, not on the model's meaning. A JSON list reply makes `a["violation"]` raise `TypeError`, which is why `TypeError` is in the `except` tuple. `json.JSONDecodeError` is a `ValueError`, so bad JSON is already caught. Any of these returns the `unparseable` verdict, which blocks. (Content team's fail-closed rule from 3.8; the page's own code has no such check.)
- `max_tokens=200` is the page's value. A long `explanation` could be cut off and then fail parsing, which blocks. Watch for that in the eval.
- Measure it like any guard: false blocks on good answers and misses on bad ones (3.7). The page's own sentence is: "Regularly assess the performance of your content moderation system using metrics such as precision and recall tracking."
- Cost: one paid call per answer. Drop `explanation` to cut output tokens, or batch messages when you do not need real time. ([MODERATION](https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation))
- The same function works as a topic guard: make the "categories" the off-topic subjects (3.10).

### 5.7 Downstream handling of the answer (learning prototype, added 2026-11, deepening)

These are the OWASP rules (3.11) as code. The code is the content team's own; the rules come from [OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/). The URL allow-list check is the team's design, not from a source.

```python
import html, json, re
from pathlib import Path
from urllib.parse import urlparse

ALLOWED_HOSTS = {"docs.example.com"}
URL = re.compile(r"\]\((https?://[^)\s]+)\)")

def bad_urls(text: str) -> list[str]:
    return [u for u in URL.findall(text)
            if urlparse(u).hostname not in ALLOWED_HOSTS or len(u) > 200]

def safe_for_html(text: str) -> str:
    return html.escape(text)          # encode before it reaches a browser

def parse_order(text: str) -> dict:
    data = json.loads(text)           # data, never eval()
    if set(data) != {"order_id"} or not str(data["order_id"]).isdigit():
        raise ValueError("bad shape")
    return data

def inside(base: Path, name: str) -> Path:
    p = (base / name).resolve()
    if base.resolve() not in p.parents:
        raise ValueError("path escapes base")
    return p
```
Not run by the content team — you will run and verify it in the lab.

Explanation:
- `bad_urls` catches only the `[...](url)` and `![...](url)` forms with an `http(s)` URL. It does not catch other link syntaxes. Add eval cases for each form you care about.
- `html.escape` is one kind of context-aware encoding. SQL needs parameterized queries, not escaping you write yourself. ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/))
- `parse_order` treats structured output as data and validates both shape and values.
- `inside` resolves the path and checks it stays under a base folder. That answers the path-traversal row in 3.11.
- Always let these functions raise, then block. A swallowed error is a fail-open guard.

---

## 6. Real-world use

A production agent usually layers these (content team's pattern, built on the sources above):

- **Before the model:** least-privilege tool access (10.3), so sensitive data may never reach the agent.
- **On tool results:** scrub PII, and screen tool output for injection. Anthropic describes running the tool, passing the raw output to a small classifier call (verdict `injection_suspected`), and returning it as a `tool_result` only if the screen reports no injection. If true, "return an error or a stripped summary". ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))
- **On the final answer:** the PII scan, the grounding checks and any policy screen.
- **After:** log decisions, and watch trends. Anthropic also advises responding to repeat offenders (throttle or ban users who keep triggering refusals) and continuous monitoring of outputs for signs of successful injection. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))

A blocked answer needs a user-facing fallback message and a retry path: ask again with the failed check as feedback, with a hard retry limit. (Content team.)

Cost control: cap model calls per run, use the cheaper model for judges only if your calibration shows it is accurate enough, and run the judge only when the cheap checks pass or are inconclusive. Prices from the models page: `claude-haiku-5-5` from $0.10 per input MTok and $0.50 per output MTok; `claude-sonnet-5-5` $2 and $10. ([MODELS](https://platform.claude.com/docs/en/models/overview))

### 6.1 A layered pipeline, step by step (added 2026-11, deepening)

Here is a concrete order for a support agent. The order and the choices are content team advice built on the sources above.

1. **Input screen.** Cheap pattern filter for known injection strings, then a `claude-haiku-5-5` harmlessness screen for the rest. A refusal from the screen counts as harmful. ([JAIL](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))
2. **Tool results.** `PostToolUse` scrub (5.5) and, for untrusted text from outside, the classifier screen with an `injection_suspected` verdict.
3. **Final answer, local first.** `stop_reason` check, PII (5.2), secret patterns, canary token, URL allow-list (5.7), topic keywords.
4. **Final answer, classifiers.** Topic and policy classifiers (5.6) and the grounding judge, run in parallel when they are independent.
5. **Sink handling.** Encode, parse, parameterize (5.7).
6. **Decision and log.** Check name, verdict, score. Count blocks per user, and throttle repeat offenders. Review samples of blocked and passed answers every week.

What each failure should do: a PII or secret hit redacts or blocks; a canary hit blocks and alerts; a topic hit returns the fallback message; a grounding failure retries with feedback, then falls back; a guard crash blocks.

**Measure per layer.** For each check, keep false-block rate and miss rate on its own eval cases, plus the end-to-end rates. Without per-layer numbers you cannot tell which check to tune. The `NONE` action in Bedrock topics shows the same idea in a product: run a guard in detect-only mode, look at what it would have blocked, then switch it on. ([BEDROCK-TOPICS](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html))

**Where frameworks and services fit.** If you do not hand-build these, see the table in section 7. A framework saves work, but test it on your own eval set. A vendor's default thresholds are not tuned for your data. (Content team.)

---

## 7. Limits, alternatives and trade-offs

- **Heuristics, not guarantees.** Presidio's `PERSON` and `LOCATION` use "custom logic and context". They will be wrong sometimes. ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/)) Anthropic says hallucination techniques "don't eliminate them entirely". ([HALLU](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))
- **Valid citation is not true support.** See 3.5.
- **Judges are non-deterministic.** Calibrate first (9.2). Prefer code checks when they are enough.
- **Threshold trade-off.** Lower threshold means fewer misses and more false blocks.
- **Redact vs block.** Redaction hurts users less but can change meaning.
- **Latency and cost.** Every judge call adds both.
- **Citations limits.** Text only (not images), not compatible with structured outputs. ([CITES](https://platform.claude.com/docs/en/build-with-claude/citations))
- **Alternatives within the sources.** Let the model say "I don't know"; restrict it to provided documents ("only use information from provided documents and not its general knowledge"); best-of-N verification (inconsistency across runs can indicate hallucination); iterative refinement; chain-of-thought verification. ([HALLU](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations))
- **Guardrail frameworks and services** are compared in 7.1 below.
- **When not to use it:** do not rely on an output check alone to protect secrets. Fix the cause first: least privilege (10.3), and keep sensitive data out of the agent's reach. Also do not use an LLM judge where a code check is enough. Do not claim compliance from these checks.

### 7.1 Framework and service comparison (added 2026-11, deepening)

Status as read on 2026-11-27. Check each again before you choose, because this area changes fast.

| Tool | What it is | Status and limits from the pages read |
|---|---|---|
| **NeMo Guardrails** (NVIDIA) | "open-source library for applying programmable safety and security controls". Config is YAML plus Colang flows and custom Python actions. Use: `from nemoguardrails import LLMRails, RailsConfig`, `config = RailsConfig.from_path("./config")`, `rails = LLMRails(config)`, `rails.generate(...)` | Tool-call and tool-result checks "require IORails". Install command and the `config.yml` keys that enable output rails were not on the pages read. ([NEMO](https://docs.nvidia.com/nemo/guardrails/latest/index.html)) |
| **Guardrails AI** | "a Python framework that helps build reliable AI applications" with Input/Output Guards and validators from "Guardrails Hub". `pip install guardrails-ai`, `guardrails configure`; `Guard().use(RegexMatch, regex="...", on_fail=OnFailAction.EXCEPTION)` then `guard.validate("...")` | Notice on the repo: validators are moving to standard PyPI packages, and hosted remote inferencing had a "planned cutoff of August 25, 2026", a date now past. The page did not say what replaced it. Only `OnFailAction.EXCEPTION` is shown. ([GAI](https://github.com/guardrails-ai/guardrails)) |
| **LLM Guard** (Protect AI) | MIT licence, `pip install llm-guard`. Output scanners include `Sensitive`, `FactualConsistency`, `Relevance`, `MaliciousURLs`, `NoRefusal`, `BanTopics`, `Toxicity`, `Regex`, `JSON` | The repository is marked "THIS PROJECT HAS BEEN ARCHIVED" and "no longer under active development or maintained". Do not build new work on it. ([LLMGUARD](https://github.com/protectai/llm-guard)) |
| **Llama Guard 3-8B** (Meta) | "a Llama-3.1-8B pretrained model, fine-tuned for content safety classification". Classifies prompts and responses; outputs safe or unsafe plus violated categories S1 to S14 (for example S6 Specialized Advice, S7 Privacy) | Languages: English, French, German, Hindi, Italian, Portuguese, Spanish, Thai. Licence terms and exact output format were not read. You host it yourself. ([LLAMAGUARD](https://github.com/meta-llama/PurpleLlama/blob/main/Llama-Guard3/8B/MODEL_CARD.md)) |
| **Amazon Bedrock Guardrails** | Content filters (Hate, Insults, Sexual, Violence, Misconduct, Prompt Attack), denied topics, word filters (exact match), sensitive information filters ("probabilistic machine learning (ML) based", PII or custom regex, block or mask), contextual grounding checks, automated reasoning checks. Applies to "input prompts or model responses" | Blocked content appears as plain text in model invocation logs if logging is on. A guardrail needs at least one filter and blocked-message text. Cloud account and cost. The grounding-check parameters and the `ApplyGuardrail` API were not read. ([BEDROCK](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html)) |
| **Azure AI Content Safety** | Prompt Shields, Groundedness detection, Protected material text detection, Task adherence API, Analyze text API (sexual, violence, hate, self harm, with severity levels), custom categories | Groundedness detection is a preview and "retire[s] on April 30, 2027". Protected material, groundedness and custom categories (standard) "work with English only". Rate limits are per tier. ([AZURE](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview)) |

How to choose (content team advice):
- Hand-built checks, as in this lesson, teach the mechanism and fit a small agent.
- A managed service saves work but adds a cloud account, a cost and a vendor's category list. Check that it covers your language.
- Prefer a maintained project. Three of these six show warning signs in the pages read: LLM Guard is archived, Guardrails AI's hosted inferencing had a planned cutoff, and Azure groundedness detection is a preview that retires on April 30, 2027.
- Whichever you pick, run it on your own eval set and report its false-block and miss rates. A "protected" label is not a measurement.

**What this lesson could not verify (added 2026-11, deepening).**
- How to configure per-entity recognizer thresholds in Presidio, the Python `Pattern` constructor, and the supported language codes.
- Any official Anthropic page on guarding streamed output or holding back partial text, and how a refusal appears mid-stream.
- NeMo Guardrails install and output-rail config keys; Guardrails AI `on_fail` options beyond `EXCEPTION`; Llama Guard licence and output format; Bedrock grounding parameters.
- The second half of the Anthropic test-docs page (grading-method tips), and any Anthropic page on spending limits.
- That `cited_text` supports the claim: no page read says so.

---

## 8. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Reporting only the block rate | A high "caught" number, no count of good answers blocked | Report false-block rate and miss rate, on an eval set with clean look-alikes |
| Eval set has no clean cases | False-block rate is 0 by construction | Add many good answers, including order numbers and company names |
| Trusting a system-prompt rule ("never output SSNs") | PII still leaks under injection | Add code checks on the output ([OWASP-LLM02](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/)) |
| Treating a valid citation as proof | Answer cites a passage that does not say the claim | Add a judge with "Unknown" allowed, calibrated per 9.2 |
| Guard fails open | A crash in the guard lets answers through | Wrap in `try/except` and block; use `on_failure="block"` on hooks |
| Logging the matched PII | Raw SSNs appear in logs | Log check name, verdict and score only |
| Rewriting answers in a `Stop` hook | Loops or ignored decisions | Do the check in application code after the agent returns |
| Combining citations with structured output | 400 error from the API | Keep the answer request free of `output_config.format`; use a separate judge request |
| Calling the model for every threshold in a sweep | Large bill | Save responses once, re-run the guard on saved copies |
| Retrying forever | Cost climbs, latency grows | Hard retry limit, then the fallback message |
| Swallowing errors in a guard callback (added 2026-11, deepening) | Callback catches its error and returns `{}`; a crash lets the answer through | Let the error propagate and set `on_failure="block"` ([HOOKS](https://code.claude.com/docs/en/agent-sdk/hooks)) |
| Wrong `updatedToolOutput` shape | PII still reaches the model after the scrub hook | Match the tool's output shape; built-in tools ignore a non-matching value ([HOOKS-REF](https://code.claude.com/docs/en/hooks)) |
| Using a `Stop` hook to block without a stop condition | The agent keeps continuing until the cap of eight | Check `stop_hook_active`; give a resolvable `reason` ([HOOKS-REF](https://code.claude.com/docs/en/hooks)) |
| Checking a cut-off answer | PII or a citation split by `max_tokens` slips past | Check `stop_reason` first; handle `max_tokens` and `refusal` ([STOP-REASONS](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) |
| Using an old classifier model ID copied from a guide | 404 or unexpected model | Use the ID from the models page and check it ([MODELS](https://platform.claude.com/docs/en/models/overview)) |
| Vague category or topic definitions | Many false blocks, or on-topic questions refused | Write crisp definitions, no negatives, add near-topic eval cases ([BEDROCK-TOPICS](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html)) |
| Trusting a JSON-schema answer as safe | A string field holds a shell command or script | Validate values, encode, parameterize ([OWASP-LLM05](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/)) |
| Rendering model Markdown as-is | Image or link URLs carry data to another host | URL host allow-list; block long query strings (3.11) |
| Secrets in the system prompt | Prompt-leak test cases reveal keys or limits | Remove them; enforce authorization outside the model ([OWASP-LLM07](https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/)) |
| Relying on Presidio for API keys | A key string passes the PII scan | Add detect-secrets or a custom recognizer ([ENTITIES](https://presidio.dataprivacystack.org/supported_entities/)) |
| One global threshold for every entity | Noisy `PERSON` forces a high bar that lets SSNs through | Filter per entity yourself (3.13) |
| Building new work on an archived framework | Repo says it is archived | Check status first (7.1) |

---

## 9. Explain it back

Answer in your own words. Do not copy the lesson.

1. A teammate says, "The system prompt forbids leaking PII, so we do not need an output scan." Explain why that is not enough, and what check you would add. Name where in the flow it runs.
2. Your answer has a citation and `cited_text` is found in the source, yet the claim is wrong. How can this happen? Describe the next check you would add, and how you would decide whether to trust it.
3. Your eval set shows the guard blocks 100% of PII leaks and 12% of good answers. What do those numbers mean, which one would you work on next, and what would you change (threshold, redact instead of block, or the eval cases)?

Added 2026-11, deepening (answer these too):

4. Your agent renders Markdown in a web page. Describe two ways its output could attack the reader or another system, and the check or encoding that stops each.
5. Why does Presidio not protect you from a leaked API key, and what would you add? Why is a secret in the system prompt a design error, not only a leak risk?
6. You must stream answers to users. Compare the three options in 4.2. Which fits a bot that could leak SSNs, and why?

---

## 10. Sources

- Anthropic, Reduce hallucinations: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
- Anthropic, Citations: https://platform.claude.com/docs/en/build-with-claude/citations
- Anthropic, Mitigate jailbreaks and prompt injections: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
- Presidio Analyzer: https://presidio.dataprivacystack.org/analyzer/
- Presidio Anonymizer: https://presidio.dataprivacystack.org/anonymizer/
- Presidio supported entities: https://presidio.dataprivacystack.org/supported_entities/
- Presidio installation: https://presidio.dataprivacystack.org/installation/
- Claude Agent SDK hooks: https://code.claude.com/docs/en/agent-sdk/hooks
- Claude Code hooks reference (PostToolUse and Stop sections read in the deepening pass; the rest of the page was not used): https://code.claude.com/docs/en/hooks
- Anthropic models overview: https://platform.claude.com/docs/en/models/overview
- claude-agent-sdk on PyPI: https://pypi.org/project/claude-agent-sdk/
- OWASP LLM02:2025: https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/
- OWASP LLM05:2025: https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
- scikit-learn precision_score: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_score.html
- Anthropic develop-tests (first half read in the deepening pass): https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

Added 2026-11, deepening:

- Anthropic, Content moderation guide: https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation
- Anthropic, Reduce prompt leak: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-prompt-leak
- Anthropic, Streaming: https://platform.claude.com/docs/en/build-with-claude/streaming
- Anthropic, Handling stop reasons: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Anthropic, Refusals and fallback: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- OWASP LLM07:2025: https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/
- Presidio, adding recognizers: https://presidio.dataprivacystack.org/analyzer/adding_recognizers/
- Presidio, languages: https://presidio.dataprivacystack.org/analyzer/languages/
- Presidio analyzer source (maintainer): https://raw.githubusercontent.com/microsoft/presidio/main/presidio-analyzer/presidio_analyzer/analyzer_engine.py
- Claude Code hooks reference (PostToolUse, Stop sections): https://code.claude.com/docs/en/hooks
- detect-secrets (Yelp): https://github.com/Yelp/detect-secrets
- OWASP LLM prompt injection prevention cheat sheet (quoted via the 10.1 lesson, not opened for 10.8): https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html
- Simon Willison (community source), markdown image exfiltration: https://simonwillison.net/2023/Apr/14/worst-that-can-happen/
- Amazon Bedrock Guardrails, denied topics: https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html
- Amazon Bedrock Guardrails, components: https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html
- NVIDIA NeMo Guardrails: https://docs.nvidia.com/nemo/guardrails/latest/about/overview.html , https://docs.nvidia.com/nemo/guardrails/latest/index.html , https://docs.nvidia.com/nemo/guardrails/about-nemo-guardrails-library/rail-types
- Guardrails AI: https://github.com/guardrails-ai/guardrails
- LLM Guard (archived): https://github.com/protectai/llm-guard
- Llama Guard 3-8B model card: https://github.com/meta-llama/PurpleLlama/blob/main/Llama-Guard3/8B/MODEL_CARD.md
- Azure AI Content Safety overview: https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview
