Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_offline.py`) and the outputs stated for it.

# 2.7 Solo exercise — a cited field extractor

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 to 4 are offline and free. Check 5 makes two real calls: one `count_tokens` call and one request with a 3-page PDF (a few thousand input tokens, about 1,000 output tokens at most). The content team did not measure this, but at $2 input and $10 output per million tokens it should be cents. The script refuses to send if its own estimate passes a limit.

**Before you start.** Activate the lab's virtual environment. Copy `handbook.py` from your lab folder into this exercise folder (you only use its `make_pdf` function). The offline checks need no API key.

---

## Goal

A company's rental terms are in a PDF. You will write a script that reads five facts from the PDF, returns each fact with the page and the exact quote that supports it, and checks every citation in code. One of the five facts is not in the document. The script must not accept an answer for it.

You cannot ask for JSON here. Citations cannot be combined with `output_config.format`, so the model must return one `field_name: value` line per field, and your code parses the lines.

---

## Starter data

Copy this to the top of a new file named `cited_fields.py`, then add `from handbook import make_pdf`. This is data, not logic.

```python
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
```

Expected truth: `max_rental_days` is 14 (page 1), `deposit_dollars` is 150 (page 2), `late_fee_per_day` is 12 (page 2), `free_cancellation_hours` is 48 (page 3), and `insurance_dollars` is not stated anywhere.

---

## Requirements

### R1. Module layout

`cited_fields.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `MODEL`, `FIELDS`, `PAGES` | The model ID from the lab, and the starter data |
| `cost_of(usage)` | Dollar cost from `input_tokens` and `output_tokens`, using the lab's prices |
| `ask(client, pdf_b64)` | Sends one request and returns the response |
| `estimate_input_usd(client, pdf_b64)` | Calls `client.messages.count_tokens` for the same messages and returns the estimated input cost in dollars |
| `collect_blocks(response)` | Returns `(full_text, spans)`. `full_text` joins the text of all `text` blocks in order. `spans` is a list of `(start, end, citations)`, one per `text` block, with positions in `full_text` and a list of that block's citations (an empty list when the block has none) |
| `parse_fields(response)` | Returns a dictionary with one entry per name in `FIELDS` (see R3) |
| `verify_field(name, info)` | Returns a list of problem strings. An empty list means the field passed (see R4) |

When run as a script it builds the PDF from `PAGES` with `make_pdf`, writes nothing secret to disk, and prints the report in R5.

### R2. The request

- One `document` block first, then one `text` block with the question.
- The document source is base64 with `media_type` `application/pdf`. Citations are enabled on it.
- The question asks for exactly one line per field in the form `field_name: value`, using the names in `FIELDS`, and says to write `not stated` for a field the document does not give. It does not ask for JSON.
- No `output_config` and no `output_format`. `max_tokens` is set.
- Do not put the API key in any file, print or error message.

### R3. Parsing

`parse_fields(response)` returns `{name: {"value": str or None, "citations": [...]}}` for every name in `FIELDS`.

- Each citation in the list is a dictionary with `quote` (the `cited_text`), `start_page` and `end_page` (as the API gives them, end exclusive). Only `page_location` citations count. Ignore other types.
- Citations belong to a field when their text block overlaps that field's line in `full_text`. A line can be built from several blocks, and a block can hold more than one line.
- A value of `not stated` (any case), an empty value, or a field with no line at all gives `value` of `None`.
- Lines that are not `field_name: value` for a known field are ignored. Blocks that are not `text` blocks (for example a `thinking` block) are ignored. Do not assume any block is first.

### R4. Verification

`verify_field(name, info)` returns problems for these cases. Messages must name the field.

- The value is not `None` and there is no citation.
- A quote is not found on the page it names. Compare with whitespace collapsed on both sides. Pages are 1-indexed and the end is exclusive. A citation that spans several pages passes if the quote is on any of them.
- The value is not `None`, and a number in the value does not appear in any quote that passed.
- A field whose value is `None` has no problems.

### R5. Report and spending limit

The script, in order:

1. Prints the estimated input cost, and stops without sending if it is above `MAX_INPUT_USD = 0.10`.
2. Sends the request, and stops with a clear message if `stop_reason` is not `end_turn`.
3. Prints one line per field: name, value, pages cited, and `OK` or the problems.
4. Prints one cost line: input tokens, output tokens and dollars.

---

## Constraints

- Only the standard library, the `anthropic` package and your lab's `handbook.py`.
- No thinking settings are needed in this exercise. Leave `thinking` out.
- Never ask for JSON output and never set `output_config`.
- Do not treat a citation as proof. Every accepted value must have passed `verify_field`.

---

## How to check it works

### Check kit — `check_offline.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It builds fake responses with the same field names as the real citation objects, and a fake client. It checks less than the real API does.

```python
"""Offline checks for cited_fields.py. No API calls, no cost."""
from types import SimpleNamespace as NS

import cited_fields as cf


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def pl(start, quote):
    return NS(type="page_location", cited_text=quote, document_index=0,
              document_title="t", start_page_number=start, end_page_number=start + 1)


def tb(text, *cits):
    return NS(type="text", text=text, citations=list(cits) or None)


def resp(*blocks):
    return NS(content=list(blocks), stop_reason="end_turn",
              usage=NS(input_tokens=1000, output_tokens=100))


class FakeMessages:
    def __init__(self, response):
        self.response, self.kwargs = response, None

    def create(self, **kwargs):
        self.kwargs = kwargs
        return self.response

    def count_tokens(self, **kwargs):
        return NS(input_tokens=5000)


class FakeClient:
    def __init__(self, response=None):
        self.messages = FakeMessages(response)


GOOD = resp(
    NS(type="thinking", thinking="", signature="x"),
    tb("Here are the facts:\n"),
    tb("max_rental_days: "),
    tb("14", pl(1, "A rental may last at most 14 days.")),
    tb("\ndeposit_dollars: 150", pl(2, "A refundable deposit of 150 dollars is taken at pickup.")),
    tb("\nlate_fee_per_day: 12", pl(2, "A late return costs 12 dollars per day.")),
    tb("\nfree_cancellation_hours: 48",
       pl(3, "Cancellations more than 48 hours\nbefore pickup are free.")),
    tb("\ninsurance_dollars: not stated"),
)

BAD = resp(
    tb("max_rental_days: 99", pl(1, "A rental may last at most 14 days.")),
    tb("\ndeposit_dollars: 150", pl(2, "The deposit is 150 dollars.")),
    tb("\nlate_fee_per_day: 12", pl(3, "A late return costs 12 dollars per day.")),
    tb("\nfree_cancellation_hours: 48"),
    tb("\ninsurance_dollars: not stated"),
)

# --- Check 1: the request ---
fake = FakeClient(GOOD)
cf.ask(fake, "BASE64DATA")
kw = fake.messages.kwargs
content = kw["messages"][0]["content"]
check("1a model and max_tokens are set", kw["model"] == cf.MODEL and "max_tokens" in kw)
check("1b the document block comes first, the text block second",
      content[0]["type"] == "document" and content[1]["type"] == "text")
check("1c document is base64 pdf with citations enabled",
      content[0]["source"]["type"] == "base64"
      and content[0]["source"]["media_type"] == "application/pdf"
      and content[0]["citations"] == {"enabled": True})
check("1d no structured-output setting", "output_config" not in kw and "output_format" not in kw)
check("1e the question names every field and allows 'not stated'",
      all(name in content[1]["text"] for name in cf.FIELDS)
      and "not stated" in content[1]["text"].lower())
check("1f estimate uses count_tokens: 5000 tokens at $2 per million",
      abs(cf.estimate_input_usd(fake, "BASE64DATA") - 0.01) < 1e-9)
check("1g cost_of: 1000 in and 100 out", abs(cf.cost_of(NS(input_tokens=1000, output_tokens=100)) - 0.003) < 1e-9)

# --- Check 2: collect_blocks and parse_fields on a good answer ---
text, spans = cf.collect_blocks(GOOD)
check("2a full_text joins only text blocks", text.startswith("Here are the facts:\nmax_rental_days: 14"))
check("2b one span per text block, none for the thinking block", len(spans) == 7)
parsed = cf.parse_fields(GOOD)
check("2c every field is present", sorted(parsed) == sorted(cf.FIELDS))
check("2d values", [parsed[n]["value"] for n in cf.FIELDS] == ["14", "150", "12", "48", None])
check("2e a line built from two blocks gets the citation of the second",
      [c["start_page"] for c in parsed["max_rental_days"]["citations"]] == [1])
check("2f each field got only its own citation",
      [len(parsed[n]["citations"]) for n in cf.FIELDS] == [1, 1, 1, 1, 0])
check("2g page numbers are kept as the API gives them (end exclusive)",
      parsed["deposit_dollars"]["citations"][0]["start_page"] == 2
      and parsed["deposit_dollars"]["citations"][0]["end_page"] == 3)

# --- Check 3: verification on the good answer ---
check("3a a good answer has no problems",
      all(cf.verify_field(n, parsed[n]) == [] for n in cf.FIELDS))

# --- Check 4: verification catches faults ---
bad = cf.parse_fields(BAD)
problems = {n: cf.verify_field(n, bad[n]) for n in cf.FIELDS}
check("4a value not supported by its quote is caught", len(problems["max_rental_days"]) >= 1)
check("4b quote that is not on the page is caught", len(problems["deposit_dollars"]) >= 1)
check("4c quote on page 2 cited as page 3 is caught", len(problems["late_fee_per_day"]) >= 1)
check("4d a value with no citation is caught", len(problems["free_cancellation_hours"]) >= 1)
check("4e 'not stated' passes", problems["insurance_dollars"] == [])
check("4f every message names its field",
      all(n in p for n in cf.FIELDS[:4] for p in problems[n]))
check("4g a missing line gives value None",
      cf.parse_fields(resp(tb("deposit_dollars: 150")))["max_rental_days"]["value"] is None)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If it crashes, read the error. An `IndexError` from your page lookup usually means you treated pages as 0-indexed. An `AttributeError` on `.text` usually means you assumed every block is a text block.

### Check 5 — one real run (small cost)

```bash
python cited_fields.py
```

Expected: an estimate line first, then five field lines, then a cost line. The first four fields should show values 14, 150, 12 and 48, with pages 1, 2, 2 and 3 and `OK`. `insurance_dollars` should show `None` (or "not stated"), no pages and `OK`. The model's wording differs between runs, so some runs may show a problem line. If one does, print the quote and the page text and decide whether your code or the model is wrong. That is part of the exercise.

Also compare the printed cost line with the usage you see in your Console usage page, and say in one sentence whether they agree.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `cited_fields.py`. Module 8 builds on cited answers.

---

## Part B — a replay-safe tool loop, cited rows and image cost (added 2026-11, deepening)

Do Part A first. Part B is a second blank file, `agent_extras.py`. It is **fully offline and free**: no API key, no network. It covers lesson sections 3.9, 3.14 and 3.16. The code you write is for a real client, but you test it with fakes. Not run by the content team — if a check fails, re-read the lesson section named in each requirement.

### Goal

Write three small, testable pieces that an agent service needs:

1. A tool loop that sends thinking blocks back safely.
2. A mapper that turns `search_result_location` citations into verified references to your own chunks.
3. An image cost estimator.

### Requirements

**B1. `thinking_tokens(usage)`.** Returns `usage.output_tokens_details.thinking_tokens` as an int, or `0` when `output_tokens_details` or the field is missing.

**B2. `run_tool_turn(client, messages, tools, run_tool, max_rounds=5)`.** Returns `(final_response, history, thinking_total)`.

- Each request uses `model=MODEL` (the same constant as Part A), `max_tokens=16000`, `thinking={"type": "adaptive"}`, `tools=tools` and the current history. The thinking setting is identical in every request of the turn. Do not pass `temperature`, `top_p` or `top_k`.
- After each response, append `{"role": "assistant", "content": response.content}` to the history. Do not filter, rebuild or reorder the blocks.
- If `stop_reason` is not `"tool_use"`, stop and return.
- Otherwise run every `tool_use` block in order with `run_tool(block.name, block.input)` (it returns a string) and append ONE user message holding one `tool_result` block per `tool_use` block (`tool_use_id`, `content`), in the same order.
- Do not change the list the caller passed in. Sum the thinking tokens of all responses.
- If the model still asks for a tool after `max_rounds` rounds of tool results, raise `RuntimeError("too many tool rounds")`. With `max_rounds=2` that means three requests are made before the error.

**B3. `map_citations(response, chunks)`.** `chunks` is a dictionary from a source string (for example `kb://faq-1`) to your stored chunk text. Return a list with one dictionary per `search_result_location` citation, in order: `{"source": ..., "quote": cited_text, "ok": bool}`. Ignore blocks that are not text, blocks with no citations, and other citation types. `ok` is true only if the source is one of your chunks, `end_block_index` is greater than `start_block_index`, and the quote is inside that chunk's text with whitespace collapsed on both sides.

**B4. `image_cost(w, h, usd_per_mtok)`.** Returns a dictionary: `tokens` (`ceil(w/28) x ceil(h/28)`), `over_standard_cap` (above 1,568), `over_highres_cap` (above 4,784) and `usd_per_1000` (dollars for 1,000 images of that raw size).

### Constraints

- Standard library only. No `anthropic` import is needed.
- Never rebuild assistant content by filtering on block type.
- A citation is evidence: `ok` comes from your code, never from the model.

### Check kit — `check_offline_b.py`

Test scaffolding, not part of your answer.

```python
"""Offline checks for agent_extras.py. No API calls, no cost."""
from types import SimpleNamespace as NS

import agent_extras as ax


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


THINK = NS(type="thinking", thinking="", signature="sigA")
REDACTED = NS(type="redacted_thinking", data="encB")


def tool(tool_id, city):
    return NS(type="tool_use", id=tool_id, name="get_weather", input={"location": city})


def response(blocks, stop, think=0):
    usage = NS(input_tokens=10, output_tokens=50, output_tokens_details=NS(thinking_tokens=think))
    return NS(content=blocks, stop_reason=stop, usage=usage)


class FakeMessages:
    def __init__(self, responses):
        self.responses, self.calls = list(responses), []

    def create(self, **kw):
        self.calls.append({"thinking": kw.get("thinking"), "keys": sorted(kw),
                           "messages": list(kw["messages"])})
        return self.responses.pop(0) if len(self.responses) > 1 else self.responses[0]


class FakeClient:
    def __init__(self, responses):
        self.messages = FakeMessages(responses)


# --- B1 and B2 ---
check("1a thinking_tokens reads the field", ax.thinking_tokens(response([], "end_turn", 7).usage) == 7)
check("1b thinking_tokens is 0 when the details are missing",
      ax.thinking_tokens(NS(input_tokens=1, output_tokens=2)) == 0)

r1 = response([THINK, REDACTED, tool("t1", "Paris"), tool("t2", "Oslo")], "tool_use", 120)
r2 = response([NS(type="text", text="Paris is warmer.")], "end_turn", 0)
client = FakeClient([r1, r2])
start = [{"role": "user", "content": "Compare."}]
seen = []


def run_tool(name, args):
    seen.append((name, args["location"]))
    return "88F" if args["location"] == "Paris" else "41F"


final, history, think = ax.run_tool_turn(client, start, ["TOOLS"], run_tool)
calls = client.messages.calls
check("2a two requests: the second carries user, assistant, tool results",
      len(calls) == 2 and len(calls[0]["messages"]) == 1 and len(calls[1]["messages"]) == 3)
check("2b the final response is the second one", final is r2)
check("2c the assistant turn is the whole content, redacted block included",
      history[1]["role"] == "assistant" and history[1]["content"] == r1.content
      and len(history[1]["content"]) == 4)
res = history[2]["content"]
check("2d one user message, tool_results in order, with ids and string content",
      history[2]["role"] == "user" and [x["tool_use_id"] for x in res] == ["t1", "t2"]
      and all(x["type"] == "tool_result" for x in res)
      and [x["content"] for x in res] == ["88F", "41F"])
check("2e tools ran in order", seen == [("get_weather", "Paris"), ("get_weather", "Oslo")])
check("2f same thinking config on both requests",
      calls[0]["thinking"] == calls[1]["thinking"] == {"type": "adaptive"})
check("2g no sampling parameters sent",
      all(k not in calls[0]["keys"] for k in ("temperature", "top_p", "top_k")))
check("2h thinking tokens are summed", think == 120)
check("2i the caller's list is unchanged and history ends with the final assistant turn",
      len(start) == 1 and len(history) == 4 and history[-1]["role"] == "assistant")

skip = FakeClient([response([NS(type="text", text="21")], "end_turn")])
f2, h2, t2 = ax.run_tool_turn(skip, start, [], run_tool)
check("2j a turn with no thinking block and no tool call works",
      len(skip.messages.calls) == 1 and len(h2) == 2 and t2 == 0)

loop = FakeClient([response([tool("t9", "Paris")], "tool_use")])
try:
    ax.run_tool_turn(loop, start, [], run_tool, max_rounds=2)
    raised = False
except RuntimeError:
    raised = True
check("2k a runaway loop raises after three requests", raised and len(loop.messages.calls) == 3)

# --- B3 ---
CHUNKS = {"kb://faq-1": "Refunds are issued within 14 days.",
          "kb://faq-2": "Shipping is free over 50 dollars."}


def sr(source, quote, start=0, end=1):
    return NS(type="search_result_location", source=source, title="t", cited_text=quote,
              search_result_index=0, start_block_index=start, end_block_index=end)


page = NS(type="page_location", cited_text="x", document_index=0, document_title="t",
          start_page_number=1, end_page_number=2)
cited = NS(content=[
    NS(type="thinking", thinking="", signature="s"),
    NS(type="text", text="a", citations=[sr("kb://faq-1", "Refunds are issued within 14 days.")]),
    NS(type="text", text="b", citations=[sr("kb://faq-2", "Shipping is free\nover 50 dollars.")]),
    NS(type="text", text="c", citations=[sr("kb://faq-1", "Returns are easy.")]),
    NS(type="text", text="d", citations=[sr("kb://faq-9", "Gifts wrap free.")]),
    NS(type="text", text="e", citations=[sr("kb://faq-2", "Shipping is free over 50 dollars.", 1, 1)]),
    NS(type="text", text="f", citations=[page]),
    NS(type="text", text="g", citations=None),
])
rows = ax.map_citations(cited, CHUNKS)
check("3a five search-result citations, others ignored", len(rows) == 5)
check("3b sources in order", [r["source"] for r in rows] ==
      ["kb://faq-1", "kb://faq-2", "kb://faq-1", "kb://faq-9", "kb://faq-2"])
check("3c ok flags: good, whitespace-different, quote absent, unknown source, empty range",
      [r["ok"] for r in rows] == [True, True, False, False, False])

# --- B4 ---
a = ax.image_cost(1000, 1000, 1.0)
check("4a 1000x1000 is 1296 tokens, under both caps, $1.296 per 1000 at $1/MTok",
      a["tokens"] == 1296 and not a["over_standard_cap"] and not a["over_highres_cap"]
      and abs(a["usd_per_1000"] - 1.296) < 1e-9)
b = ax.image_cost(1920, 1080, 4.0)
check("4b 1920x1080 is 2691 tokens, over the standard cap only",
      b["tokens"] == 2691 and b["over_standard_cap"] and not b["over_highres_cap"])
c = ax.image_cost(3840, 2160, 4.0)
check("4c 3840x2160 is 10764 tokens, over both caps",
      c["tokens"] == 10764 and c["over_standard_cap"] and c["over_highres_cap"])
check("4d 560x280 is 200 tokens", ax.image_cost(560, 280, 2.0)["tokens"] == 200)
```

Run `python check_offline_b.py`.

**Pass mark:** 20 lines (1a and 1b, 2a to 2k, 3a to 3c, 4a to 4d), every one starting with `PASS`. If check 2c fails, you probably filtered the blocks. If 2k hangs, your loop has no limit. If 3c fails on the whitespace case, you compared without collapsing whitespace.

### Then

Grade Part B with section 3b of `rubric.md`. Then compare with Part 3 of `solution.md`. Part B also needs a short written answer: in three sentences, say what would break in a real conversation if you also edited the `system` prompt between turns of a Sonnet 5.5 conversation that kept its thinking blocks (lesson 3.11, prefix check).
