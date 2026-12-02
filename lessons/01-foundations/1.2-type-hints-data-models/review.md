# Review — 1.2 Type hints and data models

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 6 (Blockers: 0)
- New problems from the fixes: The fixes introduced no new contradiction. Item 1 is closed in three places. exercise.md line 288 now uses `calls[1].refund.order_id` and cites pet.dog.barks, marked as expected. The FAIL hint at line 439 now uses `calls.1.refund.order_id` versus `calls[1].refund.order_id`. The solution.md C.1 `_path` docstring (lines 392-394) now reads ('calls', 1, 'refund', 'order_id') -> 'calls[1].refund.order_id'. These now agree with the lab and the lesson. I opened https://pydantic.dev/docs/validation/latest/concepts/unions/ and it confirms the location pet.dog.barks. One older leftover was outside item 1's listed scope and is not caused by the fixes: interview.md line 149 still gives `calls[1].order_id` as an example path, without the tag. Minor fix: change it to `calls[1].refund.order_id` so it matches the exercise and solution.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md: Section 3.5 uses model_validate and section 3.7 uses mode= before either is defined (both are defined only in section 4). FIX: In 3.5 add: '`model_validate` takes a dict and validates it, like calling the class.' In 3.7 add: '`mode` says when the validator runs. `after` means once Pydantic has checked the type. Section 4 lists the other modes.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md: Section 4: the sentence 'The diagram shows the stages the Pydantic docs describe.' claims too much. The docs never show the after model validator placed after the after field validators. FIX: Add: 'Placing the model validator after the field validators is our reading of "after the whole model has been validated".'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md: Section 3.14: there is no basic dump-then-validate round-trip example. Only the round_trip parameter is marked as unverified. FIX: Add a 3-line example: `Ticket.model_validate_json(t.model_dump_json()) == t`. Note that by_alias output needs validate_by_alias to load back, and that a SecretStr dumped as ********** cannot round-trip.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/debug.md: Line 7 still says 'all three' but line 5 says the file has 4 faults. Symptom 3 names python -O as the only difference, which gives away the assert cause. FIX: Change line 7 to 'fixed faults 1 to 3'. In Symptom 3 say only that the server and the laptop behave differently, and keep python -O only in the repro command block.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md: Section 2 cites a PyPI 'metadata line "Python >=3.10"'. The PyPI page shows the description wording 'Python 3.10+'. FIX: Quote the description wording ('Python 3.10+') and the v2.14.0 note that Python 3.9 support was dropped.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/quiz.md: The opening (line 5, '10 questions') and line 7 (pass mark 8/10) describe a 10-question quiz. The quiz now has 17 questions, and a second pass mark is on line 72. FIX: Change the opening to '17 questions (1 to 10 core, 11 to 17 deeper)' and state both pass marks in one place.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 30 run, 30 passed, 0 reported failures before fixes; not run: Not run: (1) mypy checks for lab step 21 (static_demo.py with init_typed false and true) and the lesson 1.2 Part 10 type-checker sample. mypy is not in the venv and installing packages was not allowed. (2) Named failure blocks from non-deepening lab steps 5, 6 and 13 (break check): they need the cumulative orders.py and order_lab.py build, which was not redone in this pass; the earlier run's results were kept. Lab step 21 runtime and debug Fault 1-3 symptom runs were executed. Results appended as "## Deepening run (2026-11-27)" in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/code-check.md. Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.2/. Counts: 23 deepening Python blocks run, all PASS (lesson 9, lab 8, exercise 1, debug 2, solution 3); 26 invocations in deepening scope plus 4 debug symptom invocations, all matched the text; 0 real failures. The only non-zero exit is lab step 21 static_demo.py, which the text says raises ValidationError at the PM(x='a') line at run time.
- Links checked: https://pydantic.dev/docs/validation/latest/concepts/unions/ matched: smart mode 'valid fields set' from v2.8.0 with exactness as tiebreaker, may change in minor releases; left_to_right int|str '456' -> 456; 'both more performant and more predictable than untagged unions'; union_tag_invalid/union_tag_not_found messages; pet.dog.barks; callable discriminator must handle dict and model input; custom_error_*; plain unions give one error per member. https://pydantic.dev/docs/validation/latest/errors/errors/ matched: errors()/error_count()/json()/str(e); the six keys; loc as a list with field first; ('recursive_model','lng'), ('list_of_ints',2); raise ValueError/AssertionError, not ValidationError; CUSTOM_MESSAGES/convert_errors; loc_to_dot_sep ('items',1,'value') -> 'items[1].value'. https://pydantic.dev/docs/validation/latest/concepts/models/ matched: model_construct does no validation; model_copy updates not validated; model_post_init wording; list_of_ints.2 and nested.inner; extra argument on validate methods; RootModel[list[str]]; model_fields -> FieldInfo. I also opened https://pydantic.dev/docs/validation/latest/concepts/fields/, which matched: it does not list ge/le/min_length/pattern; list[Annotated[int, Field(gt=0)]] valid [1,3] invalid [-1,2]; deprecated/frozen/repr; non-hashable defaults deep-copied.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/exercise.md — Part B, B5 'path' bullet (example `calls[1].order_id`) and the FAIL hint under check_calls.py ('A path such as `calls.1.order_id` instead of `calls[1].order_id`'); also solution.md C.1 `_path` docstring `('calls', 1, 'order_id')`: `calls` is a discriminated union. The Unions page shows that an error inside a tagged member has the tag name in its location (`pet.dog.barks`). Lab step 15 already expects `('call', 'search', 'query')`. So the learner will really see `calls[1].refund.order_id`, not `calls[1].order_id`. The exercise and solution contradict the lesson and lab here. The checks only use `startswith`/`in`, so they still pass, but the stated example is wrong and will confuse a learner working alone. FIX: Change the B5 example to `calls[1].refund.order_id` and add one sentence: a discriminated-union location includes the tag (Unions page, `pet.dog.barks`). Update the FAIL hint to `calls.1.refund.order_id` versus `calls[1].refund.order_id`, and change the `_path` docstring in solution.md C.1 to `('calls', 1, 'refund', 'order_id') -> 'calls[1].refund.order_id'`. Mark it 'expected; record what you see'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 3.5 (script uses `model_validate`) and section 3.7 (`mode=...`): Carried over from the review record (item 5) and still open. `model_validate` is used in 3.5 but first defined in section 4, step 1. `mode=` is used in 3.7 but explained only in the section 4 modes table. Each term is used before it is defined. FIX: In 3.5 add: '`model_validate` takes a dict and validates it, like calling the class.' In 3.7 add: '`mode` says when the validator runs. `after` means once Pydantic has checked the type. Section 4 lists the other modes.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 4, the sentence under the diagram: 'The diagram shows the stages the Pydantic docs describe.': Carried over from review item 6 and still open. The diagram puts the `after` model validator after all `after` field validators. The Validators page says only that after model validators run 'after the whole model has been validated'. The exact order is not drawn on any page, yet the sentence says the docs describe every stage shown. FIX: Add: 'Placing the model validator after the field validators is our reading of "after the whole model has been validated".'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 3.14 Serialization, the 'Could not verify: `round_trip`' line: The audit bullet asks for round-tripping. Only the `round_trip` parameter is honestly marked as unverified. The basic dump-and-validate-back round trip is never shown, even though it can be built from documented methods (`model_dump(mode='json')` / `model_dump_json()` followed by `model_validate` / `model_validate_json`). FIX: Add a 3-line example: `Ticket.model_validate_json(t.model_dump_json()) == t`. Note that `by_alias=True` output needs `validate_by_alias` (the default) to load back, and that a `SecretStr` dumped as `**********` cannot round-trip.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/debug.md — Line 7 ('Do not open it until you have fixed all three') versus line 5 ('4 planted faults'); Symptom 3 text: The file now has four faults, but the instruction still says 'all three'. Review item 4 is also still open: Symptom 3 says the only difference is `python -O`, which points straight at the `assert` cause. FIX: Change line 7 to 'fixed faults 1 to 3'. In Symptom 3 say only that the server and the laptop behave differently, and leave `python -O` in the repro command block.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md — Section 2, 'PyPI metadata line "Python >=3.10"': Review item 7 is still open. The PyPI text that was read says 'Python 3.10+' in the description. It does not show a metadata line worded 'Python >=3.10'. FIX: Quote the description wording ('Python 3.10+') and the v2.14.0 note that Python 3.9 support was dropped.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/quiz.md — Line 5 ('10 questions') and line 7 (pass mark 8 out of 10): The quiz now has 17 questions, with a second pass mark on line 72. The opening still describes a 10-question quiz. FIX: Change the opening to '17 questions (1 to 10 core, 11 to 17 deeper)' and state both pass marks in one place.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md. Added key facts 31-83 (subsections 1b-1h), setup additions, reference samples E-I (I is illustrative, unverified), resources rows, team advice, and could-not-verify items. Existing content is kept.

Audit bullets:
- Nested models/error paths: PARTLY VERIFIED (the nested-model example was paraphrased by the page tool, not copied)
- Discriminated unions: VERIFIED (the JSON Schema oneOf output was not seen)
- smart vs left_to_right: VERIFIED
- errors()/error_count()/json(): VERIFIED
- Field metadata/aliases to JSON Schema: VERIFIED
- Serialization: PARTLY VERIFIED (round_trip and exclude_none/exclude_defaults examples were not on the page)
- Enum vs Literal: PARTLY VERIFIED (enum lax/strict not stated)
- dataclass/TypedDict/NamedTuple/attrs/msgspec comparison: PARTLY VERIFIED (msgspec only via its README)
- mypy/pyright/Protocol/TypeVar/Callable/Any: PARTLY VERIFIED (no install commands; pyright read via its GitHub docs)
- computed_field/model_copy/model_construct: VERIFIED
- ge/le/min_length/pattern: PARTLY VERIFIED (names and signatures only, no usage examples)
- SecretStr: VERIFIED
- TypeAdapter/performance: VERIFIED
- Shallow Section 6 (PydanticCustomError, AfterValidator, frozen): VERIFIED
- Shallow Section 7 alternatives: PARTLY VERIFIED
- Shallow Section 3.7 (model validators and other modes): VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/. Existing content was kept.

Work list: all audit bullets are covered, each in a section marked "(added 2026-11, deepening)". New material is sections 3.8-3.17, an internals section, example Parts 4-10, deeper real-world use, a comparison table and limits, mistakes 12-25, explain-it-back prompts 4-8, sources and an unverified list. The cheatsheet now has a new quick-reference block, mistakes, links and an unverified line.

Edits to old text: three contradicting statements (the "need only after" line, "names no type checker", and the "not covered" bullets in section 10) were replaced. The model_validate JSON-string mistake now names the model_type error type.

Code check: there were no real defects, so no code fixes were needed.

Caveats:
- I did not read curriculum/CODE_CHECK.md, and Grep was disabled.
- ge/le/min_length/pattern have no usage examples in the brief.
- Parts 4-8 output is unconfirmed.
- The @computed_field decorator order and the ValidatorFunctionWrapHandler import path are reconstructed.
- Enum lax/strict behaviour, mypy/pyright install commands, discriminated-union schema output and attrs/msgspec benchmarks are unverified.
- The lesson lists all of these.
- Practice Builder: Deepened the 1.2 practice set. All edits are in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/. Nothing was run, and I could not use Grep.

lesson.md and resources.md already held the deepened material. The practice files did not cover it, so that is what I added.

- **lab.md:** steps 14 to 21 (nested models, unions, enum and constraints, validators, schema and aliases, bypasses and secrets, TypeAdapter, mypy). The old wrap-up is now step 22.
- **exercise.md:** Part B, with a 23-line check kit.
- **debug.md:** fault 4 (`model_copy(update=)` on outside data) with its own repro script.
- **solution.md:** fault 4 fix, Part C (reference code and tests) and Part D (lab notes).
- **rubric.md:** a Part B section with must-haves, quality items and the four gap headings.
- **quiz.md:** questions 11 to 17.
- **interview.md:** questions 6 to 9.

Some expected outputs are marked "we expect" because the sources never confirmed them: constraint error types, `exclude_unset` with an alias, strict mode on an Enum, and the plain-union error count.

code-check.md showed no failures. I did not read CODE_CHECK.md, because I could not search it.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://pydantic.dev/docs/validation/latest/concepts/validators/ matched (assert skipped under -O, ValueError, return value, field order, is_even error text). https://pydantic.dev/docs/validation/latest/concepts/models/ matched (extra values, frozen, model_validate/model_validate_json, single ValidationError, coercion, error text). https://pydantic.dev/docs/validation/latest/concepts/strict_mode/ partly matched (strict error text and ConfigDict override matched; the page shows three top-level approaches, not four). I also opened https://pypi.org/project/pydantic/ (2.14.4 released 2026-11-19 and 3.9 dropped in 2.14.0 matched; the '>=3.10' wording differs slightly) and https://pydantic.dev/docs/validation/latest/concepts/conversion_table/ (matched).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md — Section 1, fact 28 (and Sample D 'joined four separate fragments'): Fact 28 says the strict mode page shows 'four ways' to enable strict mode. When opened, the page lists three top-level approaches (per call, per field, per model). The field-level approach has two syntaxes, Field(strict=True) and Strict() metadata, and the StrictInt/StrictBool/StrictFloat/StrictStr/StrictBytes aliases belong to the second. The 'four ways' count is the content team's own regrouping, but it is attributed to the page. FIX: Reword fact 28 to say the page shows per-call, per-field (Field(strict=True) or Strict() metadata, including the Strict* aliases) and per-model (ConfigDict, with Field(strict=False) override). Say that grouping them as four is the team's own. Make the same change wherever lesson.md section 3.5 says 'The strict mode page shows four ways'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 3.5, 'How to switch strict mode on' (and the matching mention in lab.md step 7): The text says 'The strict mode page shows four ways.' The page does not count four. This attributes the team's grouping to the page. FIX: Change to 'The strict mode page shows these switches' and keep the list. Or keep the list of four and say the grouping is ours, matching the resources.md fix.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/solution.md and debug.md — solution.md B.5 and debug.md task step 6: Task 6 says two of the three faults produced no error at all on the developer's laptop. B.5 answers 'Faults 1 and 3'. But Symptom 3 says that on a laptop the unknown sku IS rejected with a clear message, so fault 3 gave correct behaviour there. B.5 then says fault 2 'did raise one', which does not match the task's own wording. The learner cannot tell which answer is right. FIX: Reword task 6 to 'which faults did the developer's own demo inputs never reveal, and what test would have caught each?'. Rewrite B.5 so all three are explained consistently: fault 1 gave no error anywhere, fault 2 never showed because the demo always sent note, and fault 3 hid until Python was run with -O.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/debug.md — Symptom 3 and the repro commands (python -O): The symptom states that the only difference is `python -O` and gives the command. That gives away the cause of fault 3 (assert being skipped), which the debug task says should be symptoms only. The scenario 1 symptom also shows the misspelt key in the input line, though that is less of a leak. FIX: Say only that the server and laptop behave differently and that repro.py can be run both ways. Name `python -O` only in the repro command block, or leave it for the learner to find. Do not follow it with a pointer to assert.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 3.5 (first use of model_validate) and 3.7 (mode=...): model_validate is used in the 3.5 script before it is defined (defined in section 4, step 1). `mode=` in @field_validator is used in 3.7 before the modes table in section 4. This breaks the no-term-before-definition rule. FIX: Add one sentence in 3.5: 'model_validate takes a dict and validates it, like calling the class.' Add one sentence in 3.7: 'mode says when the validator runs; after means once Pydantic has checked the type. Section 4 lists the others.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md — Section 4 diagram and step 5: The diagram and step 5 place the 'after' model validator after the 'after' field validators. resources.md fact 24 describes the model validator but gives no ordering relative to field validators. The line 'The diagram shows the stages the Pydantic docs describe' overstates the support. FIX: Add a note that the placement of the model validator after the field validators is inferred (it receives the whole instance). Or remove it from the diagram and mention it only in the 3.7 text.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md — Section 2, 'Python 3.10 or later required (PyPI metadata line "Python >=3.10")': The PyPI page text I read says 'pure, canonical Python 3.10+' in its description. The fetched text did not show a metadata line 'Python >=3.10'. The 2.14.0 note (3.9 dropped) matched, and so did version 2.14.4 released 2026-11-19. FIX: Quote the description wording ('Python 3.10+') and the v2.14.0 changelog line, not a 'metadata line'.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/resources.md with 27 key facts and all eight sections.

Could not verify:
- Exact error message text for `missing`, `int_parsing`, `literal_error` and `extra_forbidden`.
- Full verbatim `field_validator` / `model_validator` code samples. The fetch returned a summary only, so no validator sample is included.
- `Field` constraints `ge`, `le`, `min_length` and `pattern` by name.
- The `TypedDict` definition section of the typing page, which was cut off.
- Any type-checker docs (mypy, pyright).
- The 1.1 lesson, which does not exist yet.

pydantic 2.14.4 is current, and Python 3.10 or later is required.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/lesson.md (Established; no TOPICS.md note names 1.2).

Missing from the brief:
- Full `field_validator`/`model_validator` example and its import line; Part 3 is a flagged fragment.
- Exact message text for `missing`, `int_parsing`, `literal_error`, `extra_forbidden`.
- How to enable strict mode.
- How to read `ValidationError` faults as a list.
- `pytest.raises` syntax; no 1.1 lesson.md exists.

Unsure of:
- Validator parameter names (`cls`, `value`) are my inference.
- JD R1/R2 wording is copied from the 2.2 reference lesson, not JD.md.
- "When not to use" is labelled team judgement.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.2-type-hints-data-models/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. No code was run.

Could not do from the inputs:
- Strict mode is concept-only; the brief does not confirm how to switch it on.
- Tests use a try/except helper, not `pytest.raises`, whose form is unverified.
- The `field_validator` import and signature are unconfirmed; lab step 9 sends the learner to the docs first.
- Several exact error messages are unknown; the lab has the learner record them.
- The missing-`return` result (`None`) is predicted, not sourced.
