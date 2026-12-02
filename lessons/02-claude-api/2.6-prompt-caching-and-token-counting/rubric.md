# 2.6 Rubric — grade your own exercise

Use this on your `cost_meter.py` and your `results.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and all 32 lines start with `PASS` | Run it |
| M2 | Total input is the sum of `input_tokens`, `cache_creation_input_tokens` and `cache_read_input_tokens` | Checks 1c, 3d, 3e |
| M3 | Cost prices all four usage fields, each with its own price, divided by one million | Checks 1d, 1e |
| M4 | Prices are in one dictionary per model, with the date they were read in a comment | Check 1a; read the comment |
| M5 | The request puts the stable content first and the question last, and the prefix is identical for different questions | Checks 2c, 2d |
| M6 | With caching on, there is exactly one explicit breakpoint, on the runbook block. With caching off, there is none anywhere | Checks 2b, 2e |
| M7 | The request is counted with `count_tokens` before a cached batch, and no breakpoint is sent when the count is below the model's minimum | Checks 3j, 4a, 4b |
| M8 | The cached batch shows one write followed by reads against the fake | Check 3c |
| M9 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M10 | `results.md` holds three real runs, each with before and after totals, the model ID, the run date and the date the prices were read | Open the file |
| M11 | In your real run 1, the "after" batch shows a write then reads. In runs 2 and 3 it shows only reads | Your pasted output |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | 1-hour writes | Priced at `write_1h` from `usage.cache_creation`, with the rest at `write_5m`; works when the object is absent (checks 1g, 1h) |
| Q2 | Empty fields | A cache field of `None` never reaches arithmetic (check 1i) |
| Q3 | Per-model numbers | The price row and the caching minimum both come from the model in use; an unknown model is refused before any request, with a message that names it and says what to do (checks 4c, 4d) |
| Q4 | Fresh request each time | `build_request` builds new dictionaries on every call and changes no shared object |
| Q5 | Counting discipline | One count per cached batch, none for the uncached batch, and the count call is passed only `model`, `system` and `messages` |
| Q6 | Rows | Every row has the raw fields and the derived ones (`total_input`, `outcome`, `cost`), so a reader can redo the arithmetic |
| Q7 | Report | Shows calls, total input, write, read, output and cost for both batches; costs to 6 decimals; a saving line; no division by zero |
| Q8 | Testability | The client is passed in; no function except the script block creates one |
| Q9 | Evidence | `results.md` reports usage fields and cost together, over three runs, and says which run had a cold cache |
| Q10 | Explanation | The three written answers in `results.md` name the 1.25 times write price, the 5-minute lifetime that restarts on use, and why `input_tokens` alone misleads |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `run_batch`? Then the batch cannot be tested without paying for API calls.
- Does `cost_of` look the model up by itself, or reach for a global price row? Then one function can silently price a call with another model's numbers.
- Are prices or minimums written as plain numbers inside functions? When a price changes you will miss one.
- Is there one function for "total input", or do several places add the fields by hand? One of them will forget a field.
- Does building the request and sending it happen in the same function? Then you cannot inspect or test the request without a call.
- Does the decision "mark or do not mark" happen once per batch in one place, or is it scattered?
- Does the code assume the first cached call is always a write? On a warm cache it is a read. Nothing should break when it is.
- Is the changing content (the question) anywhere before the breakpoint?

### Code

- `usage.input_tokens` used as the total input anywhere, including in a print heading.
- A cost formula with fewer than four terms, or with the write and read prices swapped.
- Arithmetic on a cache field without `or 0`.
- `usage.cache_creation.ephemeral_1h_input_tokens` read without checking that `cache_creation` is there.
- 1-hour and 5-minute tokens both added on top of `cache_creation_input_tokens`, so writes are counted twice. The two parts add up to that field. They are not extra.
- A module-level block dictionary that gets `cache_control` added to it, so later "uncached" requests are cached too.
- `cache_control` on the intro block, or on both system blocks, where only the last stable block needs it.
- The whole request dictionary, including `max_tokens`, passed to `count_tokens`.
- A saving percentage divided by the after cost, or with the sign the wrong way round.
- A default price row for unknown models.
- Costs rounded before they are summed. Round only when printing.

### Security

- The API key in a file, a print, a row, the report or an error message.
- The runbook text printed in the report or in an error message. A cost report gets shared. The cached document may be confidential.
- Questions printed in a report that will be shared. In this exercise they are synthetic. With real users they may hold personal data, so think about who reads the report.
- A request ID, user name or timestamp added to the system prompt "for tracing". Apart from breaking the cache, it sends data to the model that the model does not need.
- Caches are isolated between organizations, and between workspaces on the Claude API. Does anything in your `results.md` claim or assume that a cache is shared more widely or more narrowly than that?
- No bound on the number of questions in a batch. Each question is a paid call. Who can call `run_batch`, and with how long a list?

### Performance (cost and speed)

- Counting on every question when the prefix is the same for the whole batch. Counting is free but has its own rate limit.
- A breakpoint sent when the prompt is below the model's minimum. It does nothing, and you believe you are caching.
- A measurement where the calls are further apart than 5 minutes, so every call is a write at 1.25 times the input price.
- A prefix sent only once with a breakpoint. You pay for the write and never get a read.
- A saving quoted from one run, or from the first cached call alone.
- "Before" and "after" measured with different questions, a different `max_tokens`, or a different model. Then the two numbers cannot be compared.
- A token count or a price reused from another model.
- `max_tokens` set far higher than a short answer needs. Output is the most expensive token and caching does not reduce it.
- Did you check whether the output cost is now the larger part of the "after" batch? If it is, more caching will not help much, and that is worth one line in `results.md`.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
