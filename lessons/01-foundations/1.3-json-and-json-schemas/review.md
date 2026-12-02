# Review — 1.3 JSON and JSON schemas

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 17 run, 16 passed, 1 reported failures before fixes; not run: b15 lab.md Step 25 fastjsonschema block: py_compile only (rc 0), not run because fastjsonschema is not installed and packages may not be installed. Skipped: exercise.md b16 (JSON-shaped text block, not Python) and solution.md b20 (one-line fragment). All runs were offline; no LIVE block exists. Scope note: 20 blocks found in scope, 17 ran (13 matched stated output, 3 ran clean with no stated output, 1 mismatch). Supplementary: debug.md repro scenario 4 ran outside the heading scope and matched. Results: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.3/results.json. Section "## Deepening run (2026-11-27)" appended to code-check.md.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/structured-outputs — matched on the supported and unsupported lists (oneOf, not, recursion, minimum/maximum/multipleOf, minLength/maxLength, minItems 0/1, additionalProperties false), the regex subset, the 400 'with details' line, the transform_schema() steps, and 'Both JSON outputs and strict tool use share these limitations'. The fetch stopped at 100,000 characters, so the numeric limits table (20/24/16) was not re-read in this review. https://json-schema.org/understanding-json-schema/reference/conditionals — matched on dependentRequired being one-way, dependentSchemas ('Nothing is merged'), omitted then/else acting as true, then/else without if being ignored, the postal-code cases including 'no country with K1M 1M4 fails', allOf wrapping of if/then pairs, and implication before Draft 7. https://horejsek.github.io/python-fastjsonschema/ — matched on drafts 04/06/07 (07 by default), compile/validate/compile_to_code, the three exception classes and their attributes, default applied, formats enforced by default (use_formats=False), detailed_exceptions, Python regex syntax, and the author's 25 ms/2 ms vs 5 s/1.2 s figures.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lab.md — Step 24, paragraph 'When the subset applies'; also quiz.md answer 15, last sentence: Both files say as a plain fact that 'An ordinary tool input_schema is not compiled to a grammar' and that for an ordinary tool the findings are 'advice, not rejections'. The lesson (section 7, 'When these limits apply') and resources.md section 7 call this the content team's inference: the structured-outputs page only ties its limits to output_config.format and strict: true, and the strict tool use page was not opened. The lab and quiz drop that label, so the three files disagree about how certain the claim is. FIX: In lab step 24 and quiz answer 15, add '(content team's reading; the page does not say this outright, see lesson section 7)' after the sentence, or reword it to 'the page ties these limits to strict: true and output_config.format; for an ordinary tool, test a tiny request'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lab.md — Step 10 'Why'; quiz.md answer 7; solution.md A.4 suite paragraph: These say an anchored pattern accepts 'only a string that is exactly three capital letters' or 'exactly four digits'. This was an open Minor item from the earlier review. It now goes against a page in resources.md: the fastjsonschema page (opened in this review) says Python's `$` also matches before a trailing newline, so 'PNQ\n' can pass a `^...$` pattern under a Python regex engine. FIX: Soften 'exactly' to 'anchored at both ends, as the docs advise'. Add one line to lab step 10 saying that in Python regex `$` also matches before a final newline (cite the fastjsonschema page) and that the learner can try 'PNQ\n' to see what their install does.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lesson.md — Section 3.8, paragraph 'Why does the last case fail? This is the content team's reasoning...': The lesson calls the missing-country explanation its own reasoning. The conditionals page states it directly: 'Because the if schema also doesn't require the "country" property, it will pass and the "then" schema will apply.' The page also says `required` is needed inside each `if` when pairs are combined with allOf. Lab step 18 and exercise Part B depend on this point. The claim is under-attributed, not wrong. FIX: Change the attribution to the conditionals page and quote its sentence. Add the 'required is necessary in the if schemas' point to resources.md fact 45/46, citing https://json-schema.org/understanding-json-schema/reference/conditionals.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/cheatsheet.md — Line 6 'Code status'; section 6 last bullet: The cheatsheet still says 'the lesson's two code samples', but the lesson now has six (Samples 1 to 6). It also says 'no lesson code was run', while lesson.md line 949 and code-check.md record a run on jsonschema 4.26.0. FIX: Change it to 'the lesson's code samples (1 to 6)'. Keep the 'Not run by the content team' line, and add 'a separate code check on 2026-11-27 ran the offline samples; see code-check.md'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/code-check.md — 'Deepening run' > Failures table (lab.md Step 20): The table still lists the Step 20 `café` mismatch as a failure. lab.md line 960 now shows the corrected `café` line, so the record is stale. Also, the earlier note about the `<accepted / rejected>` placeholder in solution A.1 no longer applies. FIX: Add a 'Resolved' note under both items with the date and the lab.md line that was corrected.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/review.md — Header and open items: The record describes the pre-deepening state: 3 rounds, 28 facts, 'three planted faults'. It does not mention the deepening, the 78 facts, Part B or the fourth debug fault. FIX: After this round, have the coordinator update the status, round count, fact count and open items.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/resources.md. Added key facts 29-78 in nine subsections, samples D-G, setup, versions, resources, team advice and could-not-verify notes. Existing facts are unchanged. Every new heading is marked "(added 2026-11, deepening)". Grep was disabled, so I read DEPTH_AUDIT.md with Read.

Audit bullets:
- $ref/$defs: VERIFIED
- anyOf/oneOf/allOf/not: VERIFIED
- const, if/then/else, dependentRequired/dependentSchemas: VERIFIED
- title/description/examples/default: VERIFIED
- unevaluatedProperties: VERIFIED (on the object page; its own URL returns 404)
- Nullable patterns: PARTLY VERIFIED (Pydantic and OpenAI covered; no other generators)
- Provider subsets: VERIFIED for Claude and OpenAI (OpenAI from a summary)
- Partial/streamed JSON: VERIFIED
- json module options: VERIFIED
- JSON Lines: VERIFIED
- JSON Pointer/json_path: PARTLY VERIFIED (RFC 6901 verified; the string jsonschema emits for json_path is not)
- bool vs integer: VERIFIED from main-branch source only
- Pydantic $defs example: VERIFIED
- fastjsonschema: VERIFIED
- Tool-schema advice: VERIFIED
- Section 7 performance: PARTLY VERIFIED (only the author's own claim)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/. Every audit bullet is now taught, using only resources.md facts.

Added sections 3.6-3.10, the bool-vs-integer and streamed-JSON flows, Samples 3-6, provider subsets, fastjsonschema, mistakes 13-21 and explain-it-back prompts 4-8. Each is marked "(added 2026-11, deepening)".

Fixed: the "allOf not taught" line, and mistake 12 (bool vs integer) now uses fact 76.

code-check.md shows no failures, so no code fixes were needed. I did not read curriculum/CODE_CHECK.md; Grep was disabled and I relied on code-check.md.

Still unverified, and flagged in the lesson: json_path output string, support for unevaluatedProperties/dependentRequired in jsonschema, what Pydantic emits for extra='forbid', and the OpenAI limit wording. The expected outputs of the new samples are reasoned, not run.
- Practice Builder: Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/: lab.md (steps 15-25), exercise.md (Part B + check_batch.py kit), debug.md (4th fault: default not applied, scenario 4), solution.md, rubric.md, quiz.md (Q11-16), interview.md (Q6-9). Fixed the R5 placeholder in solution.md. Nothing was run; the new expected outputs are reasoned. Lesson and resources were already deepened, so I left them unchanged. Grep was disabled, so I read DEPTH_AUDIT.md directly. I did not open CODE_CHECK.md. The topic's code-check.md showed no failures. The unverified items (unevaluatedProperties, dependent*, json_path, extra='forbid') are marked as lab observations.

## History

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://python-jsonschema.readthedocs.io/en/stable/validate/ (matched: schema-then-instance check, ValidationError and SchemaError, default draft when `$schema` is absent, lazy `iter_errors`, `format` not enforced, `FORMAT_CHECKER`, silent pass without extras, `[format]` and `[format-nongpl]`, 'email' as a sanity check, '[2, 3, 4] is too long'); https://json-schema.org/understanding-json-schema/reference/object (matched: ignored properties, nothing required by default, null differs from absent, `additionalProperties` default and false, same-subschema limit with the allOf caveat, `unevaluatedProperties` new in 2019-09); https://pypi.org/project/jsonschema/ (matched: 4.26.0, released January 7, 2026, Python 3.10 or later). Also opened and matched: https://json-schema.org/understanding-json-schema/reference/numeric (1.0 counts as an integer, `minimum` inclusive, both `multipleOf` examples, Draft 4 booleans) and https://pydantic.dev/docs/validation/latest/concepts/json_schema/ (the TypeAdapter output, Draft 2020-12, default mode 'validation')

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lesson.md — Section 3.4 `pattern`; lab.md step 10; solution.md A.4 and B.5: The lesson says an anchored pattern accepts 'only a string that is exactly three capital letters' and that `^...$` makes it cover the whole string. resources.md fact 16 only supports 'anchor with ^...$'. It says nothing about how `$` treats a trailing newline. The jsonschema library runs Python regular expressions, and in Python `$` also matches just before a final newline, so 'PNQ\n' would pass. The 'exactly' wording is stronger than the source. FIX: Soften 'exactly' to 'anchored, as the docs advise'. Optionally add a one-line note in the lab marked 'observed in lab, not from docs' that a trailing newline may still pass.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/review.md — Header and team notes: The record is stale. It says 'Status: NOT REVIEWED' and 'Review rounds: 1'. It cites '26 key facts' when resources.md now has 28. It says the 1.2 lesson 'does not exist yet', but it exists and is now aligned. FIX: Have the coordinator update the status, round count, fact count and the 1.2 note after this round.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lab.md — Step 14 part B: The step points the learner to '1.2 lesson section 5, part 2' and 'section 4'. These match the 1.2 lesson (Order is in section 5 Part 2; `model_json_schema()` is in section 4 step 7). However the step only says 'record what you see' and gives no expected result, so the optional step cannot be self-checked. FIX: Optional. Add a short expected-keywords list marked 'not run', for example `additionalProperties: false`, `exclusiveMinimum: 0` and an `enum` for status, or leave as is since the step is optional.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/exercise.md — Input rules table, `suite` row: The row says 'The whole value must match, nothing else.' This points the learner at anchoring, which is the lesson's key trap. The hint is deliberate and the debug task still tests it separately, so this is only a mild leak. FIX: Optional. Reword to 'a value like "smoke tests" must be rejected' and let the learner work out the anchor.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/resources.md with all eight sections and 26 key facts. No notes in TOPICS.md name 1.3. Could not verify: pages were read only as WebFetch summaries, not raw. I did not run the code samples. Not read: the Pydantic package version, the Python docs version, and whether Python bool passes as a JSON Schema integer. The 1.2 lesson did not exist yet, so names are not aligned to it.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/lesson.md

Missing from brief (left out, listed in the lesson):
- JSON syntax rules (quoting, commas); the only malformed example is truncated text.
- Exact error message wording and the root-level `json_path` output.
- Whether `bool` passes as `integer`.
- R2 wording was taken from the 2.2 lesson, not JD.md.

Unsure:
- Expected results for sample 1 (0 errors, 1 parse error, 3 validation errors) are reasoned, not run.
- The 1.2 lesson does not exist yet, so names are not aligned to it.
- The 2.2 forward link has no URL in this brief.
- No TOPICS.md note names 1.3.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.3-json-and-json-schemas/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run; expected outputs are reasoned, including the hand-counted "38 of 38" check total.
- Exact error wording, `json_path` format and bool-as-integer are not in the brief, so the learner records them.
- The import path `jsonschema.exceptions.best_match` (lab step 6) is not in the brief; flagged in the lab.
- No TOPICS.md note names 1.3.
