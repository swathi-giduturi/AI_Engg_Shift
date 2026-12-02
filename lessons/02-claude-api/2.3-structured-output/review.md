# Review record — 2.3 Structured output

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/structured-outputs - matched (both halves read; output_config.format, parse()/parsed_output, SDK transformation, refusal/max_tokens/enum casing, complexity limits 20/24/16 and 180s, v1.0 TypeError, citations/prefilling, grammar scope, Managed Agents not available, 24h grammar cache, extra system prompt). The only gap is the one the lesson already states: the page does not say what parse() does on failure. https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use - matched (strict: true top-level, "2" vs 2, computer/browser toolset entries reject strict, claude-sonnet-5-5 in supported models). https://pydantic.dev/docs/validation/latest/api/pydantic_core/ - matched (errors() returns list[ErrorDetails] with type, loc tuple, msg, input, optional ctx and url).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/solution.md — Part A, A.1 'Source note' after the reference code: The note says resources.md lists only the Pydantic models page and does not confirm mode="before", Field(max_length=...) or the field_validator import. This is out of date. resources.md items 24a, 24b and 24c now record the validators, fields and ConfigDict pages, which cover before-validators, max_length and extra='forbid'. The note also says extra="forbid" and field_validator 'come from topic 1.2' when resources.md has a source for them. The learner is told a source gap exists that has been closed. FIX: Rewrite the note to cite the three Pydantic pages (validators, fields, ConfigDict API) from resources.md items 24a to 24c. Keep only the true gap: the exact `from pydantic import field_validator` line is not shown on a page opened for this topic. Add those URLs to the solution's source mentions.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/lesson.md — Section 3.7 table, 'Refusal' row, column 'What the docs say to do': The cell reads '(Handle it as a refusal, not as data.)' under a column headed 'What the docs say to do'. The docs page lists no action for refusals (it gives only billing, 200 status, and 'refusal message takes precedence'). The parenthesis is the lesson author's advice, shown in a docs-attributed column. FIX: Rename the column 'What to do' and mark the refusal cell as the lesson author's advice. Alternatively write 'The docs give no action' and move the advice to the 3.9 paragraph, where it is already labelled.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/quiz.md — Answer 8 (also debug.md Symptom 3 and solution.md B.2 Symptom 3, exercise R2 severity): The answer says the model 'may return "done" or "DONE"'. The docs page says the model might return a value that differs only in capitalization, 'typically in the first letter of a word following a space' (example: 'Conversation Topic 3'). Single-word flips such as 'Travel' or 'DONE' go beyond the documented example, so the stated behaviour is stronger than the source. FIX: Add one sentence in the quiz answer, the debug solution and the lesson 3.7 enum row that the docs show a capital after a space as the typical case, and that the symptom is a plausible instance of 'differs only in capitalization', not a documented single-word example.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/resources.md — Section 8, bullet about 'last 12853 characters ... were not re-read on 2026-11-26': The statement is correct about process but the section reads as though the unread tail may hold unverified claims. I opened that tail: it states the Invalid outputs section, complexity limits, the 180 second timeout, the v1.0 TypeError, citations and prefilling, grammar scope and Managed Agents. Each matches resources items 11 to 14, 16, 19 to 22. The caveat now misleads about confidence. FIX: Add a line that the tail was re-checked and matches items 11-14, 16, 19-22, or drop the caveat.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/lab.md — Step 3 heading 'Send two schemas the API rejects': The heading says both schemas are rejected, but the first part (missing additionalProperties) is explicitly an experiment whose outcome is undocumented. The heading contradicts the step body. FIX: Rename to 'Step 3: Try two schemas the API may reject' or 'Break the schema two ways'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/lesson.md — Section 10 Sources: The list omits the Pydantic validators, fields and ConfigDict pages and the 'Define tools' page. They are in resources.md section 5 and back the exercise and solution code (mode='before', max_length, extra='forbid'). The section says 'all taken from this topic's resources.md' but is not complete. FIX: Add the validators, fields (via 24b) and ConfigDict API URLs as optional reading with one line each on what they back.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/resources.md with all 8 sections and 26 key facts. Could not verify:
- `parse()` behaviour on invalid output.
- The Python raw-schema call shape for `output_config`.
- An official sample that combines structured output with the tool loop.
- The Pydantic version and its install command.
- The two-step PyPI/"raw JSON schema" sections, which came only from processed page summaries.
- Fact 26 (is_error tool results) was not re-opened in this run; it was carried over from the 2.2 brief.
Nothing was run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/lesson.md

Missing from brief (flagged in lesson, not filled from memory):
- `parse()` behaviour on invalid output.
- Python call shape for `output_config` in `messages.create` (built from cURL sample B).
- Official sample combining `output_config.format` with a tool loop.
- `transform_schema()` arguments.

Unsure:
- Part 2 uses `Field(gt=0)`, sourced from the 1.2 brief, not this one.
- `end_turn` as the normal final stop reason is taken from the 2.2 lesson.
- Team-advice items (repair loop, caps, two layers) are labelled as such.
- No TOPICS.md note names 2.3; only the generic cost note applied.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.3-structured-output/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run, including the scripted fake client and the 35-line offline check script.
- Three items are unverified in resources.md; lab steps test them: the Python `output_config=` form, `transform_schema()` arguments, `parse()` behaviour on invalid output.
- The debug task assumes `model_validate_json` raises `ValidationError` on non-JSON text; the solution assumes `from pydantic import field_validator`. Neither is in resources.md.
- Cost figures are rough estimates from the resources.md prices.
