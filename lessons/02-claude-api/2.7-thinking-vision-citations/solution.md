Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.7 Worked reference answers

Compare decisions, not wording. Your code may differ and still be right. Code quality: learning prototype, not production.

---

## Part 1 — Exercise: `cited_fields.py`

Starter data (`FIELDS`, `PAGES`) is as given in `exercise.md`. The rest follows. It assumes `handbook.py` from the lab is in the same folder.

```python
import base64
import os
import re
import sys

import anthropic

from handbook import make_pdf

MODEL = "claude-sonnet-5-5"
IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens; re-check the pricing page
MAX_INPUT_USD = 0.10

FIELDS = ["max_rental_days", "deposit_dollars", "late_fee_per_day",
          "free_cancellation_hours", "insurance_dollars"]

PAGES = [
    ["Northfield Equipment Rental Terms.",
     "Rentals are available to customers aged 18 or over.",
     "A rental may last at most 14 days."],
    ["A refundable deposit of 150 dollars is taken at pickup.",
     "The deposit is returned within 5 days of safe return.",
     "A late return costs 12 dollars per day."],
    ["Damage beyond normal wear is charged at repair cost, up to the deposit.",
     "Lost equipment is charged at the listed replacement price.",
     "Cancellations more than 48 hours before pickup are free."],
]


def cost_of(usage):
    return (usage.input_tokens * IN_PRICE + usage.output_tokens * OUT_PRICE) / 1_000_000


def _question():
    lines = "\n".join(f"{name}: <value>" for name in FIELDS)
    return ("Using only the document, report these fields. Write exactly one line per field "
            "in the form `field_name: value`, using these names:\n" + lines +
            "\nWrite `not stated` as the value for any field the document does not give. "
            "Add no other lines.")


def _messages(pdf_b64):
    return [{
        "role": "user",
        "content": [
            {"type": "document",
             "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64},
             "title": "Northfield rental terms",
             "citations": {"enabled": True}},
            {"type": "text", "text": _question()},
        ],
    }]


def ask(client, pdf_b64):
    return client.messages.create(model=MODEL, max_tokens=1024, messages=_messages(pdf_b64))


def estimate_input_usd(client, pdf_b64):
    est = client.messages.count_tokens(model=MODEL, messages=_messages(pdf_b64))
    return est.input_tokens * IN_PRICE / 1_000_000


def collect_blocks(response):
    text, spans = "", []
    for block in response.content:
        if block.type != "text":
            continue
        start = len(text)
        text += block.text
        spans.append((start, len(text), list(block.citations or [])))
    return text, spans


_LINE = re.compile(r"\s*([a-z_]+)\s*:\s*(.*?)\s*$")


def parse_fields(response):
    text, spans = collect_blocks(response)
    result = {name: {"value": None, "citations": []} for name in FIELDS}
    pos = 0
    for line in text.split("\n"):
        line_start, line_end = pos, pos + len(line)
        pos = line_end + 1  # skip the newline
        match = _LINE.match(line)
        if not match or match.group(1) not in result:
            continue
        name, value = match.groups()
        info = result[name]
        info["value"] = None if value == "" or value.lower().startswith("not stated") else value
        for start, end, cites in spans:
            if start < line_end and end > line_start:  # the block overlaps this line
                for c in cites:
                    if c.type == "page_location":
                        info["citations"].append({"quote": c.cited_text,
                                                  "start_page": c.start_page_number,
                                                  "end_page": c.end_page_number})
    return result


def _norm(s):
    return " ".join(s.split())


def verify_field(name, info):
    if info["value"] is None:
        return []
    if not info["citations"]:
        return [f"{name}: has a value but no citation"]
    problems, good_quotes = [], []
    for c in info["citations"]:
        quote = _norm(c["quote"])
        pages = range(c["start_page"], c["end_page"])  # 1-indexed, end exclusive
        if any(1 <= p <= len(PAGES) and quote in _norm(" ".join(PAGES[p - 1])) for p in pages):
            good_quotes.append(quote)
        else:
            problems.append(f"{name}: quote not found on cited page(s) "
                            f"{c['start_page']} to {c['end_page'] - 1}")
    numbers = set(re.findall(r"\d+", info["value"]))
    in_quotes = set(re.findall(r"\d+", " ".join(good_quotes)))
    if numbers and not numbers <= in_quotes:
        problems.append(f"{name}: value {info['value']!r} is not supported by a verified quote")
    return problems


def main():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set.")
    client = anthropic.Anthropic()
    pdf_b64 = base64.standard_b64encode(make_pdf(PAGES)).decode()

    estimate = estimate_input_usd(client, pdf_b64)
    print(f"estimated input cost: ${estimate:.4f}")
    if estimate > MAX_INPUT_USD:
        sys.exit(f"Estimate is above ${MAX_INPUT_USD:.2f}. Not sending.")

    response = ask(client, pdf_b64)
    if response.stop_reason != "end_turn":
        sys.exit(f"Stopped with stop_reason={response.stop_reason}. Not a finished answer.")

    for name, info in parse_fields(response).items():
        problems = verify_field(name, info)
        pages = sorted({c["start_page"] for c in info["citations"]})
        print(f"{name:25} {str(info['value']):10} pages={pages} "
              f"{'OK' if not problems else '; '.join(problems)}")
    u = response.usage
    print(f"input {u.input_tokens}, output {u.output_tokens}, cost ${cost_of(u):.5f}")


if __name__ == "__main__":
    main()
```

### Reasoning for each decision

- **One-line-per-field and no JSON.** Citations on a `document` block plus `output_config.format` returns a 400. Asking for "only JSON" is also unsafe, because the response might contain few or no citations. Lines like `field: value` keep the text blocks that carry citations.
- **Document block first, then the question.** This is the PDF best practice. Citations are enabled on the one document, so there is no mix of cited and uncited documents.
- **`collect_blocks` keeps positions.** A cited answer arrives as many `text` blocks, cut at sentence edges. A field line can be built from several blocks, and one block can hold the end of one line and the start of the next. So the code joins the text and keeps each block's character span. Overlap is `start < line_end and end > line_start`. The strict comparisons stop a block that ends exactly at a newline from leaking into the next line.
- **Ignoring non-text blocks and unknown lines.** Adaptive mode may or may not add a `thinking` block, and the model may add a lead-in line. The code walks blocks by `type` and ignores lines that are not for a known field.
- **Pages stay as the API gives them.** The parser keeps `start_page` and `end_page` unchanged (1-indexed, end exclusive). Only the verifier converts, using `range(start, end)` and `PAGES[p - 1]`. One place does the conversion, so the off-by-one has one place to go wrong.
- **Verify against the source, not the model.** The quote must be in the page text with whitespace collapsed on both sides. The PDF text can break lines differently from your source strings. A citation is evidence and your code is the judge.
- **The number check.** A real quote on the wrong subject would pass the page check. Requiring the numbers of the value to appear in a passed quote catches a model that states 99 while citing a sentence about 14.
- **`not stated` is a valid answer.** The API does not guarantee every field has a value and a citation, so an unsupported field must come back as `None`. The code never invents a value, and it never accepts a value without a citation.
- **Cost safety.** `count_tokens` runs before the real call, and the script refuses above a limit. PDF input is billed at about 1,500 to 3,000 text tokens plus up to 1,568 image tokens per page. This version ignores cache fields, so it is correct only for uncached calls.
- **No `thinking` setting.** This task does not need reasoning. Leaving it out keeps the model's default, so the cost line is for whatever the model decides. If you need a fixed cost, measure it as in the lab and set the mode on purpose.

---

## Part 2 — Debug task

### Fault 1 — `"disabled"` on Sonnet 5.5

**Cause.** Sonnet 5.5 rejects `{"type": "disabled"}` at every effort level. The off switch is model specific. Sonnet 5 accepts `"disabled"`, Haiku 4.5 is off by default, and Opus 5.5 cannot turn thinking off.

**Fix.**

```python
thinking={"type": "between_tools"},
```

**What the response contains afterwards.** With no tools, only `text` blocks, and `thinking_tokens` of 0. Do not add `display` to this setting, because `between_tools` accepts no other field.

**How you would check.** Print `[b.type for b in r.content]` and the thinking tokens from `usage.output_tokens_details`. You should see only `text`.

### Fault 2 — indexing blocks by position

**Cause.** `r.content[0]` is assumed to be a thinking block and `r.content[1]` the text. Adaptive mode can skip thinking on easy questions, and then there is only one `text` block. The first line fails with `AttributeError` on a text block, or the second with `IndexError`.

**Fix.** Loop by block type.

```python
def show_thinking(client, question):
    r = client.messages.create(
        model=MODEL, max_tokens=16000,
        thinking={"type": "adaptive", "display": "summarized"},
        messages=[{"role": "user", "content": question}],
    )
    summary = "".join(b.thinking for b in r.content if b.type == "thinking")
    answer = "".join(b.text for b in r.content if b.type == "text")
    return summary, answer
```

**Check.** The offline harness prints `('', '21')` and `('Euclid steps', '21')`.

**Measuring thinking.** A summary is not the thinking cost. Read `usage.output_tokens_details.thinking_tokens`. It is billed as output tokens even when the summary is omitted, and it is at most `output_tokens`.

### Fault 3 — 0-indexed pages

**Cause.** Page numbers in `page_location` are 1-indexed. `PAGES[c.start_page_number]` reads the next page: a quote from page 2 is looked up on page 3 (so it is reported as not found), and a quote from page 4 reads past the end of a four-item list (`IndexError`).

**Fix.**

```python
page_text = " ".join(PAGES[c.start_page_number - 1])
```

The end page is exclusive, so a claim on page 2 has `end_page_number` of 3. A stricter version loops `for page in range(c.start_page_number, c.end_page_number)` and passes if the quote is on any of those pages.

**Check.** The offline harness prints `page 2: ok` and `page 4: ok`.

### Fault 4 — rebuilding the assistant turn by filtering on type (added 2026-11, deepening)

**Cause.** `next_assistant_turn` keeps only blocks whose type is `thinking` or `tool_use`. A `redacted_thinking` block (opaque `data`, produced when part of the reasoning is safety-redacted) is silently dropped. The run of thinking blocks in the latest assistant message then no longer matches what the model produced, so the API returns the 400 "cannot be modified". It is intermittent because the model only sometimes writes a `redacted_thinking` block, and in adaptive mode it sometimes writes no thinking at all. Retrying the same body fails again because the body is the problem.

**Fix.**

```python
def next_assistant_turn(response):
    return {"role": "assistant", "content": response.content}
```

**Check.** The offline harness prints `blocks produced: 3 blocks sent back: 3` and `types sent back: ['thinking', 'redacted_thinking', 'tool_use']`.

**Why this is the right fix.** The rule is "echo the assistant turn verbatim". A filter that lists the types you know about breaks the first time the API adds or varies a block type (progress-update `thinking` blocks, `redacted_thinking`). Whole `response.content` is the only version that cannot be wrong. If you ever need to build your own blocks, you must keep every `thinking` and `redacted_thinking` block, with its `signature` or `data`, in the original order.

### Which check would have caught each fault

- Fault 1: one real call at set-up time, or a table of per-model settings that your code reads. The 400 appears at once. It is a request error, so no answer is generated.
- Fault 2: a scripted response with only a text block, as in the harness. Always test the "no thinking block" case.
- Fault 3: a scripted citation on the first page and one on the last page. Edge pages find off-by-one faults.
- Fault 4: a scripted turn that contains a `redacted_thinking` block, and an assertion that the blocks sent back equal the blocks received (the offline harness, or `blocks_check.py` from lab step 12). Test the unusual block types on purpose, because the live API only produces them sometimes.

---

## Part 3 — Exercise Part B: `agent_extras.py` (added 2026-11, deepening)

Learning prototype. Offline, standard library only.

```python
import math

MODEL = "claude-sonnet-5-5"
STANDARD_CAP, HIGHRES_CAP = 1568, 4784


def thinking_tokens(usage):
    details = getattr(usage, "output_tokens_details", None)
    return getattr(details, "thinking_tokens", 0) or 0


def run_tool_turn(client, messages, tools, run_tool, max_rounds=5):
    history = list(messages)  # never change the caller's list
    total_thinking = 0
    for round_no in range(max_rounds + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=16000,
            thinking={"type": "adaptive"},  # the same setting for the whole turn
            tools=tools, messages=history,
        )
        total_thinking += thinking_tokens(response.usage)
        history.append({"role": "assistant", "content": response.content})  # unchanged
        if response.stop_reason != "tool_use":
            return response, history, total_thinking
        if round_no == max_rounds:
            break
        results = [
            {"type": "tool_result", "tool_use_id": b.id, "content": run_tool(b.name, b.input)}
            for b in response.content if b.type == "tool_use"
        ]
        history.append({"role": "user", "content": results})  # tool_result blocks only
    raise RuntimeError("too many tool rounds")


def _norm(s):
    return " ".join(s.split())


def map_citations(response, chunks):
    rows = []
    for block in response.content:
        if block.type != "text":
            continue
        for c in (block.citations or []):
            if c.type != "search_result_location":
                continue
            chunk = chunks.get(c.source)
            ok = (chunk is not None
                  and c.end_block_index > c.start_block_index
                  and _norm(c.cited_text) in _norm(chunk))
            rows.append({"source": c.source, "quote": c.cited_text, "ok": ok})
    return rows


def image_cost(w, h, usd_per_mtok):
    tokens = math.ceil(w / 28) * math.ceil(h / 28)  # raw estimate, before the API downscales
    return {"tokens": tokens,
            "over_standard_cap": tokens > STANDARD_CAP,
            "over_highres_cap": tokens > HIGHRES_CAP,
            "usd_per_1000": tokens * usd_per_mtok / 1_000_000 * 1000}
```

Expected: `check_offline_b.py` prints 20 lines, all `PASS`.

### Reasoning for each decision

- **Echo `response.content`, never rebuild.** The only way to meet "the thinking and redacted blocks must match what the model produced" without knowing every block type is to send the object back whole. This also keeps progress-update blocks and signatures.
- **One thinking config for the turn.** Every request in the loop sends `{"type": "adaptive"}`. Toggling inside a turn does not error: the API silently turns thinking off for that request, so you would lose thinking without a message. The fake client records the config on every call, so the check can catch a toggle.
- **`tool_result` blocks only, in order.** One user message with one `tool_result` per `tool_use`, matched by `tool_use_id`. If you add text, it goes after the results.
- **`range(max_rounds + 1)` and the break.** The count of requests is `max_rounds + 1`: one first request plus one per round of tool results. A model that keeps asking for tools hits the limit and raises, instead of looping and billing forever. Thinking can make each round expensive, so the guard is a cost control as well as a safety control.
- **Copy the list.** `list(messages)` keeps the caller's history unchanged. The fake snapshots the list at call time because the history grows after each call.
- **`thinking_tokens` with `getattr`.** A response without thinking may not fill the details. The total is for reporting; billing still uses `output_tokens`, which already includes thinking.
- **No sampling parameters.** On 5.5-era models a non-default `temperature`, `top_p` or `top_k` is a 400.
- **`map_citations` checks the quote against YOUR stored chunk.** The model's citation says which block it points at, and your code decides whether that is real. Four failure cases are separated: unknown source, empty or reversed block range, quote not in the chunk, and other citation types (ignored, not crashed on). Whitespace is collapsed on both sides, as with PDF text.
- **Whole-block citations.** A `search_result` citation covers whole blocks, not substrings, so for finer citations you split content into smaller blocks. The quote check is therefore "inside the chunk", not "equals the chunk".
- **`image_cost` returns a raw estimate and cap flags.** The API downscales over-cap images by its own rule (for 1920x1080 on the standard tier the docs give 1,560 tokens after resizing), so the code reports "over cap" and not a guessed final count. Measure the real count with `usage.input_tokens`. The `usd_per_1000` figure is the lever for deciding to resize before upload.

### Written answer for the last task of Part B

Editing `system` (or `tools`, or an earlier message) between turns changes the prefix that the preserved thinking blocks were bound to. On models with the preserved-thinking prefix check (Sonnet 5.5 included), thinking blocks after the change fail it and the request can get a 400 `Invalid signature in thinking block. The block is bound to a different conversation`. Retrying the same body does not help. Fixes are to drop the named block and every later thinking block, or to use `thinking.block_binding.prefix_mismatch_behavior: "drop_block"` (beta header `thinking-binding-controls-2026-08-01`). The better prevention is an append-only history: add new instructions as a mid-conversation system message instead of editing `system`. Changing the system prompt also breaks cache breakpoints, so it costs money even when it does not fail.
