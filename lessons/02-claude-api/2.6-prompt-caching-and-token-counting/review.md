# Review record — 2.6 Prompt caching and token counting

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: 1) https://platform.claude.com/docs/en/build-with-claude/token-counting: matched (free, RPM 5,000/10,000/20,000, estimate and system-added tokens, invalid_request_error list, cache_control ignored, ~30% tokenizer note, `{ "input_tokens": 14 }`). 2) https://platform.claude.com/docs/en/about-claude/pricing: matched (Sonnet 5.5 $2/$2.50/$4/$0.10/$10, 0.05x on Sonnet 5.5 and Opus 5.5, break-even after one and two reads, 286 tool-use tokens, automatic caching as recommended starting point). It does not contain the "breakpoints add no cost" sentence, which the lesson cites to it at 3.8. 3) https://platform.claude.com/docs/en/build-with-claude/prompt-caching: matched in the first 100,000 of 155,417 characters (minimums table, 4-breakpoint 400 errors, Bedrock, invalidation rows, usage fields, 20-block lookback, max_tokens=0 pre-warm, workspace isolation, TTL syntax). The last 55,417 characters were not read, which the brief also says.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md — Section 3.8, line 158: "Breakpoints themselves add no cost. ([pricing](...))": Attributed to the pricing page only. The pricing page I opened does not say this. The prompt-caching page does ("Cache breakpoints themselves don't add any cost"). resources.md fact 19 cites both pages, so the lesson narrows the citation to the wrong one. FIX: Change the citation on that line to the prompt-caching page (or to both pages, as resources.md fact 19 does).
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/resources.md — Fact 19 (and fact 22, last sentence): Fact 19 cites the pricing page for the whole bundle, including "Breakpoints themselves add no cost", which only the prompt-caching page states. Fact 22 calls the Opus 5.5 read example "the pricing page's worked example" without saying it sits in the Claude Managed Agents section, so a reader looking at the prompt-caching pricing section will not find it. FIX: Split fact 19 so the breakpoint-cost sentence cites only prompt-caching. In fact 22, say the worked example is under "Claude Managed Agents pricing, Worked example".
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md — Section 10, "Not verified" bullet on the pricing page's worked example: Says the pricing page's worked-example numbers were not recorded. The page does have one (Opus 5.5, 40,000 cache reads x $4 x 0.05 = $0.008, total $0.428). The Part 2 test uses made-up numbers instead. This is a harmless gap, but the statement is now stale. FIX: Either reword the bullet to say the example sits in the Managed Agents section and is not used in the test, or use its numbers as a second assert.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md — Section 2, "Nothing else is assumed beyond basic Python": The lab also assumes virtual environments (1.1) and setting an environment variable (1.6). Neither is listed as a prerequisite in TOPICS.md (2.2, 1.8). FIX: Add one sentence in section 2 or lab Step 0 saying that 1.1 and 1.6 are assumed for setup, or give the two commands inline. Step 0 already gives the venv commands, so this is small.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/resources.md with all 8 sections and 28 key facts.

Could not verify:
- The prompt-caching page tail (best practices, concurrent requests, troubleshooting) was not fully read.
- The count_tokens API reference page was not opened.
- No code was run.
- The docs snippets omit `import anthropic`, and the placeholder text in them is below the cache minimum.
- The PyPI version, 2.14.0, came from a page summary.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md

Missing from brief (lesson written without them):
- Pricing page's worked-example numbers; the cost_of test uses our own made-up arithmetic.
- Any latency claim for caching.
- Consequences of the 20-block lookback; concurrent-request cache timing.

Unsure:
- SDK accepting top-level `cache_control` (Part 4 depends on it).
- Attribute access on `response.usage` cache fields.
- Whether the generated 300-line policy text exceeds 512 tokens; learner counts it first.
- Arithmetic table in 3.8 is illustrative, labelled not measured.
- Practice Builder: No files written: all seven practice files for 2.6 already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.6-prompt-caching-and-token-counting/ (lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md). I did not overwrite them.

I read each against the spec, lesson.md and resources.md, and traced the code and arithmetic by hand (32 offline checks, the three debug faults, quiz sums). I found no defects, so I changed nothing.

Could not do: run any code. There is no review.md for this topic, so no review fixes were applied.
