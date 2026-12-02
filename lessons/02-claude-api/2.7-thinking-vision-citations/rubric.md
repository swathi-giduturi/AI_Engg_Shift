# 2.7 Rubric — grade your own exercise

Use this on your `cited_fields.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The `document` block comes first, is base64 PDF, and has `citations` enabled | Check 1b, 1c |
| M3 | No `output_config`, no `output_format`, and the prompt does not ask for JSON | Check 1d; read your prompt |
| M4 | The prompt asks for one `field_name: value` line per field and allows `not stated` | Check 1e |
| M5 | Text blocks are joined with their positions kept, and citations are matched to a field line by overlap | Checks 2a to 2f |
| M6 | Non-text blocks and unknown lines are ignored. No block is assumed to be first | Check 2a, 2b; no `content[0]` in your code |
| M7 | Every accepted value has passed a check that the quote is on the page the citation names, with pages 1-indexed and the end exclusive | Checks 3a, 4b, 4c |
| M8 | A value with no citation is a problem, and `not stated` is not | Checks 4d, 4e |
| M9 | `count_tokens` runs before the real call, and the script refuses above `MAX_INPUT_USD` | Check 1f; read `main` |
| M10 | The script stops with a clear message when `stop_reason` is not `end_turn` | Read `main` |
| M11 | The API key comes only from the environment. It is in no file, print or error text | Search your folder for `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type a real key into a search command |
| M12 | The real run in check 5 shows 14, 150, 12 and 48 with the right pages, and no accepted value for `insurance_dollars` | Output of check 5 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Value support | A number in the value must appear in a quote that passed (check 4a) |
| Q2 | Whitespace handling | Both sides of the quote comparison are whitespace-collapsed (check 3a with the line break) |
| Q3 | One place for page conversion | The parser keeps the API's numbers. Only the verifier converts, and in one place |
| Q4 | Error messages | Each problem names the field and says what is wrong |
| Q5 | Cost line | Input tokens, output tokens and dollars, from `usage`, with prices in one constant |
| Q6 | Spending guard | The estimate is shown, the limit is a named constant, and the script exits before the paid call |
| Q7 | Prompt quality | Field names are listed once, the format is shown, and "using only the document" is stated |
| Q8 | Boundary cases | Handles a missing line, a block with `citations` of `None`, and a block that spans a line break |
| Q9 | Separation | Request building, parsing, verifying and reporting are separate functions, and the client is passed in |
| Q10 | Honesty in the report | When a field fails, the report says so and does not print the model's answer as accepted |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros.

---

## 3. Gaps to look for

Write down every gap you find in your own file. An honest list is worth more than a high score.

### Architecture

- Is the client created inside `ask`? Then nothing can be tested without paying. It should be passed in.
- Does the design depend on the model's wording ("The deposit is...")? Parsing should depend on the `field: value` format and on block types only.
- Is there one function that decides whether a field is accepted, or does the report code make its own checks?
- Did you add JSON mode "to be safe"? That returns a 400 with citations on, so the design must not need it.
- Does the code assume that every field gets both a value and a citation? The API does not guarantee it.

### Code

- Pages used as 0-indexed. A page 1 citation then reads `PAGES[1]`.
- The end page treated as inclusive, so a one-page claim looks like a two-page claim.
- `response.content[0].text` used where the answer may start with a `thinking` block or be split across many blocks.
- `block.citations` read without `or []`, which crashes on blocks with no citations.
- Matching a line only to the block that holds its first character, so a citation in the second block is lost.
- A quote compared without collapsing whitespace, so a correct citation fails on a line break.
- Regex that fails on a value with spaces, such as `14 days`.
- A strict `<=` in the overlap test, which lets a block that ends at a newline leak into the next line.

### Security

- The API key in a file, a print or an exception message.
- Treating `cited_text` as proof. The model's citation says where it looked. Your code says whether it is right.
- Putting untrusted document text into the instructions. In this exercise the document is yours, but a real PDF can contain text that tries to instruct the model. The document goes in a `document` block and the question goes in your own text block. Say so, even if you do not add a defence.
- No limit on spend. A big PDF, a loop or a retry can run up cost before anyone looks.
- Printing the full model response (which can echo document text) into logs without thinking about what the document holds.

### Performance (cost and speed)

- No `count_tokens` call, so a large PDF is sent blind. Each page is roughly 1,500 to 3,000 text tokens plus up to 1,568 image tokens.
- `max_tokens` far above what five short lines need.
- Sending the same large PDF for many questions with no `cache_control` on the document block. For one question it does not matter. For many it does (see 2.6).
- Thinking left on for a task that reads facts. Measure before you leave it on.
- Splitting a large PDF is advised for big documents. Say whether your design would need it.

---

## 3b. Part B items (added 2026-11, deepening)

Use these for `agent_extras.py` from Part B of `exercise.md`.

**Must-have (all required).**

| # | Item | How to prove it |
|---|---|---|
| MB1 | `check_offline_b.py` prints 20 lines, all `PASS` | Run it |
| MB2 | The assistant turn is `response.content`, unfiltered and unreordered | Checks 2c; no `b.type ==` filter on the way back |
| MB3 | Every request in the turn has the same `thinking` value, and no `temperature`, `top_p` or `top_k` | Checks 2f, 2g |
| MB4 | One user message with one `tool_result` per `tool_use`, in order, matched by `tool_use_id` | Check 2d |
| MB5 | The loop has a limit and raises after `max_rounds + 1` requests | Check 2k |
| MB6 | `map_citations` sets `ok` from your own chunk text, not from the model | Check 3c |

**Quality (0, 1 or 2 each, maximum 8).**

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Caller safety | The caller's list is not changed; the history is returned |
| QB2 | Failure separation in `map_citations` | Unknown source, bad range, absent quote and other types are each handled on purpose |
| QB3 | Honest image estimate | `image_cost` says "raw estimate" and flags caps; it does not invent the downscaled size |
| QB4 | Written answer | Names the prefix check, the 400 text, append-only history and the cache cost |

Reading the score: all must-haves and 6 to 8 is strong. Under 5: re-read lesson 3.9 and 3.16.

**Gaps to look for in Part B.**

*Architecture*
- Tool execution mixed into the loop so the loop cannot be tested with a fake. Pass `run_tool` in.
- A design that stores only text from earlier turns and rebuilds the assistant message later. Store the whole content, because the signatures live in it.
- No separation between "what the model cited" and "what the code verified".
- A conversation that edits `system` or `tools` mid-way with no plan for the signature prefix check.

*Code*
- Filtering blocks by type (`thinking` only), which drops `redacted_thinking`.
- `tool_result` blocks placed after text, or one user message per tool result instead of one message for all.
- A toggled thinking setting between the first request and the continuation.
- `max_rounds` off by one, so the loop runs forever or one request too few.
- `block.citations` read without `or []`, or an unknown citation type that crashes the mapper.
- Adding `thinking_tokens` to `output_tokens` when computing cost (counts thinking twice).

*Security*
- Trusting a `file_id` or a `source` string that came from the client. Map ids to owners in your own table.
- Letting a tool result (which can hold untrusted text) change what the loop does next, with no cap on rounds.
- Logging the full assistant content, which holds opaque signed blocks and may echo document text.
- Treating `cited_text` as proof of the claim, instead of checking it against your own stored chunk.

*Performance*
- No cap on rounds, so a runaway loop pays for thinking each time.
- Resending large base64 images every turn instead of a `file_id`, and sending full-size images when a smaller size keeps the text legible.
- Changing effort or the thinking mode between turns, which can invalidate cache breakpoints.
- Keep-all models carry earlier thinking as input on every later turn. Is the context watched with token counting?
- No cache on a document asked about many times within the cache lifetime, or a cache on one asked about once (a 1.25x write for nothing).

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
