Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.7 Guided lab — measure thinking, then answer from a PDF with checked citations

**What you build:** three small scripts. One measures thinking on versus off over a synthetic task set. One asks a question about a synthetic PDF and checks every citation against the page. One sends a synthetic image and compares the token count with the formula. You also trigger two real API errors on purpose, so you recognise them later.

**Time:** about 90 to 120 minutes.

**Code quality:** learning prototype, not production.

**Cost and spending limit — read this first.** Every model call in this lab costs money. Thinking tokens are billed as output tokens. PDF pages are billed as input tokens (roughly 1,500 to 3,000 text tokens plus up to 1,568 image tokens per page). The lab uses `claude-sonnet-5-5` at $2 input and $10 output per million tokens (pricing page read by the content team on 2026-11-26; re-check it). Plan: about 12 calls in steps 2 to 7, 48 calls in step 8, about 5 calls in steps 10 to 11. The content team measured nothing, so we cannot state a total. A thinking call may return several thousand output tokens, and 1,000 output tokens cost $0.01 at these prices. Expect cents to a few dollars, with step 8 the largest part.

Do these two things before step 1:

1. Set a spending limit in the Anthropic Console. The content team did not open that page, so look for the setting yourself.
2. Keep the per-script spend counter that you write in step 1. It stops the script when the total passes `MAX_SPEND`.

There is no free route for the model calls, because the point is to measure real responses. Steps 1 and 6 and the offline checks in the exercise and debug task cost nothing.

---

## Step 0 — Setup

**Do this**

1. Check Python (3.10 or later).

   ```bash
   python3 --version
   ```

2. Make a work folder and a virtual environment (topic 1.1). Use `work/` inside this topic folder.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```

3. Set `ANTHROPIC_API_KEY` in your shell (topic 1.6). Never write it in a file.

4. Check that Python can see it, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher, a clean install, and `key set`.

**Why:** `anthropic.Anthropic()` reads the key from the environment. The brief records SDK version 2.14.0. If `pip install` or a later call fails, check the SDK page in the official docs.

**Model rules for this lab.** All steps use `claude-sonnet-5-5`. On this model, thinking ON means omit `thinking` or send `{"type": "adaptive"}`. Thinking OFF means `{"type": "between_tools"}`. Do not send `"disabled"`. If the API says the model ID is unknown, pick a current ID from the docs and change `MODEL`.

---

## Step 1 — A shared helper with a spend counter (free)

**Do this.** Create `common.py`:

```python
import os

import anthropic

MODEL = "claude-sonnet-5-5"
IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens; re-check the pricing page
MAX_SPEND = 2.00                   # USD. The script stops when its own counter passes this.


def get_client():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise SystemExit("ANTHROPIC_API_KEY is not set.")
    return anthropic.Anthropic()


def cost_of(usage):
    # output_tokens already includes thinking tokens, so do not add them again.
    return (usage.input_tokens * IN_PRICE + usage.output_tokens * OUT_PRICE) / 1_000_000


def thinking_tokens(usage):
    details = getattr(usage, "output_tokens_details", None)
    return getattr(details, "thinking_tokens", 0) or 0


class SpendGuard:
    def __init__(self, limit):
        self.limit = limit
        self.total = 0.0

    def add(self, usage):
        self.total += cost_of(usage)
        if self.total > self.limit:
            raise SystemExit(f"Spend limit reached: ${self.total:.4f} is over ${self.limit:.2f}. Stopping.")


GUARD = SpendGuard(MAX_SPEND)
```

Test the arithmetic with no API call:

```bash
python -c "
from types import SimpleNamespace as NS
import common
print(common.cost_of(NS(input_tokens=1000, output_tokens=1000)))
"
```

**You should see:** `0.012` (maybe `0.012000000000000002` from rounding).

**Why:** this is your `cost_of` idea from 2.6. The guard exists because thinking length is not under your control. `output_tokens_details` is read with `getattr` because a run with no thinking may not fill it the way you expect.

---

## Step 2 — Thinking on, with a visible summary

**Do this.** Create `step2.py`:

```python
from common import MODEL, GUARD, get_client, thinking_tokens

client = get_client()
response = client.messages.create(
    model=MODEL,
    max_tokens=16000,
    thinking={"type": "adaptive", "display": "summarized"},
    messages=[{"role": "user",
               "content": "What is the greatest common divisor of 1071 and 462?"}],
)
GUARD.add(response.usage)

for block in response.content:
    print("block type:", block.type)
    if block.type == "thinking":
        print("  summary:", block.thinking)
    elif block.type == "text":
        print("  text:", block.text)

print("stop_reason:", response.stop_reason)
print("output_tokens:", response.usage.output_tokens,
      "thinking_tokens:", thinking_tokens(response.usage))
```

Run `python step2.py` two or three times.

**You should see:** a `text` block that says 21 and a line with both token counts. Sometimes there is a `thinking` block first, with a summary. Sometimes there is no `thinking` block and `thinking_tokens` is 0. Both are normal.

**Why:** in adaptive mode the model decides whether to think. This task is easy, so it may skip thinking. That is why step 6 uses harder items. `thinking_tokens` is never larger than `output_tokens`. If a `thinking` block appears, its text is a summary and not the raw reasoning.

---

## Step 3 — The same call with the default display

**Do this.** In `step2.py`, change the `thinking=` line to `thinking={"type": "adaptive"}` (no `display`). Run it a few times.

**You should see:** if a `thinking` block appears, its `summary:` is empty. The `output_tokens` and `thinking_tokens` lines are still printed and are not smaller than before (they vary a little from run to run).

**Why:** on Sonnet 5.5 the default `display` is `"omitted"`. You get the block with an empty `thinking` field, but you are still billed for the full thinking. Omitting reduces latency, not cost. Do not read an empty summary as "no thinking happened". Read `thinking_tokens`.

---

## Step 4 — Thinking off

**Do this.** Change the `thinking=` line to `thinking={"type": "between_tools"}`. Run it.

**You should see:** only a `text` block, and `thinking_tokens: 0`. The `output_tokens` value is small.

**Why:** with no tools, `between_tools` gives no up-front thinking, and "the response contains only text". It accepts no other field, so adding `display` here would be invalid.

---

## Step 5 — Provoke the 400 on purpose

**Do this.** Create `step5.py`:

```python
import anthropic
from common import MODEL, get_client

client = get_client()
try:
    client.messages.create(
        model=MODEL, max_tokens=1024, thinking={"type": "disabled"},
        messages=[{"role": "user", "content": "Say hello."}],
    )
    print("accepted")
except anthropic.BadRequestError as exc:
    print("400:", exc)
```

Run it. Then, if you want, change `"disabled"` to `"enabled"` and add `"budget_tokens": 2048` to see a second kind of 400.

**You should see:** a 400 whose message tells you how to turn thinking off on this model. For the second variant, a 400 is expected, because `enabled` with `budget_tokens` is rejected on Claude 4.7 and later models. The content team has no source that confirms the exact message text for Sonnet 5.5, so read what your run prints and do not expect any particular wording. A rejected request returns no answer; check your usage page to see what it cost you.

**Why:** the off switch is model specific. Sonnet 5.5 rejects `"disabled"` at every effort level. The old manual budget is rejected on Claude 4.7 and later. Reading the error text is the fast way to find the right setting.

---

## Step 6 — A task set with known answers (free)

**Do this.** Create `tasks.py`. The items are made by code, and the right answers are computed by code, so there is nothing to look up.

```python
import math
import random


def make_items(per_type=4, seed=7):
    rng = random.Random(seed)
    items = []
    for _ in range(per_type):  # greatest common divisor with a hidden common factor
        g, p, q = rng.randint(7, 40), rng.randint(20, 200), rng.randint(20, 200)
        a, b = g * p, g * q
        items.append((f"What is the greatest common divisor of {a} and {b}? "
                      "Reply with the number only.", math.gcd(a, b)))
    for _ in range(per_type):  # remainder of a big product
        a, b, m = rng.randint(100000, 999999), rng.randint(100000, 999999), rng.randint(1000, 9999)
        items.append((f"What is ({a} x {b}) mod {m}? Reply with the number only.", (a * b) % m))
    for _ in range(per_type):  # digit sum of a product
        a, b = rng.randint(1000, 9999), rng.randint(1000, 9999)
        items.append((f"What is the sum of the digits of {a} x {b}? "
                      "Reply with the number only.", sum(int(d) for d in str(a * b))))
    return items


def parse_int(text):
    cleaned = text.strip().replace(",", "")
    return int(cleaned) if cleaned.lstrip("-").isdigit() else None


if __name__ == "__main__":
    for prompt, answer in make_items():
        print(answer, "<-", prompt)
```

Run `python tasks.py`.

**You should see:** 12 lines, each with a number and a question. You may check two of them by hand or in a Python shell.

**Why:** the lesson says to use 10 or more multi-step items with a known right answer. Python computes the truth, so "correct" is a code check and not your opinion. Use `parse_int` to compare, because the model may add a comma or a space.

---

## Step 7 — The experiment script, as a small pilot

**Do this.** Create `think_experiment.py`:

```python
import argparse
import json
import time

from common import MODEL, GUARD, cost_of, get_client, thinking_tokens
from tasks import make_items, parse_int

CONDITIONS = {
    "on": {"type": "adaptive"},
    "off": {"type": "between_tools"},
}


def run_one(client, prompt, thinking):
    start = time.time()
    r = client.messages.create(
        model=MODEL, max_tokens=16000, thinking=thinking,
        messages=[{"role": "user", "content": prompt}],
    )
    secs = time.time() - start
    GUARD.add(r.usage)
    text = "".join(b.text for b in r.content if b.type == "text")
    return {
        "secs": secs, "in": r.usage.input_tokens, "out": r.usage.output_tokens,
        "think": thinking_tokens(r.usage), "cost": cost_of(r.usage),
        "stop": r.stop_reason, "text": text,
    }


def summarize(rows):
    print(f"{'cond':5} {'runs':>4} {'correct':>8} {'avg $':>9} {'avg secs':>9} "
          f"{'avg think':>10} {'with think':>10} {'max_tokens':>10}")
    for label in CONDITIONS:
        rs = [r for r in rows if r["cond"] == label]
        if not rs:
            continue
        n = len(rs)
        print(f"{label:5} {n:>4} {sum(r['ok'] for r in rs):>4}/{n:<3} "
              f"{sum(r['cost'] for r in rs) / n:>9.5f} {sum(r['secs'] for r in rs) / n:>9.2f} "
              f"{sum(r['think'] for r in rs) / n:>10.0f} "
              f"{sum(r['think'] > 0 for r in rs):>10} {sum(r['stop'] == 'max_tokens' for r in rs):>10}")
    print(f"total spend this run: ${GUARD.total:.4f}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--items", type=int, default=12)
    ap.add_argument("--repeats", type=int, default=2)
    ap.add_argument("--out", default="results.jsonl")
    args = ap.parse_args()

    client = get_client()
    rows = []
    with open(args.out, "w") as f:
        for prompt, answer in make_items()[:args.items]:
            for label, cfg in CONDITIONS.items():
                for rep in range(args.repeats):
                    row = run_one(client, prompt, cfg)
                    row.update(cond=label, rep=rep, expected=answer,
                               ok=parse_int(row["text"]) == answer)
                    rows.append(row)
                    f.write(json.dumps(row) + "\n")
    summarize(rows)
```

First run a pilot of 3 items and 1 repeat (6 calls):

```bash
python think_experiment.py --items 3 --repeats 1 --out pilot.jsonl
```

**You should see:** a small table with a row for `on` and a row for `off`. Do not trust the numbers yet. Check that: `off` has 0 in the `with think` column; no `max_tokens` stops; the `correct` counts make sense. If `with think` for `on` is 0, adaptive mode skipped thinking on these items. That is a finding, so write it down.

**Why:** a pilot checks that the script works before you spend on 48 calls. `results.jsonl` keeps every raw row, so you can recompute anything without paying again. The rows hold only synthetic prompts and numbers.

---

## Step 8 — The full experiment, and your decision

**Before you run it, write down a rule in your notes.** Example shape: "I will keep thinking ON for this task only if accuracy rises by at least N runs out of 24 and the extra cost per run is under M cents." Choose N and M yourself. Writing the rule first stops you from fitting the rule to the result.

**Do this.**

```bash
python think_experiment.py
```

(12 items, 2 repeats, 2 conditions: 48 calls.)

**You should see:** a table of 24 runs per condition. The likely shape, which you must confirm and not assume: `on` shows a higher average cost, a higher average latency and a non-zero `avg think`. `off` shows `avg think` of 0. Accuracy may differ, or not. The content team did not run this and states no numbers.

If any run has `stop` equal to `max_tokens`, its answer was cut off. Raise `max_tokens` and re-run, or say so in your report.

**Then write the report** (five lines, in your notes):

1. The model and which mode: ON means adaptive, OFF means between_tools.
2. For each condition: correct out of N, average cost, average seconds, average thinking tokens.
3. How many ON runs actually thought (the `with think` column).
4. Your decision against the rule you wrote first.
5. One reason the result could be wrong (for example: only 2 repeats, one task type, one model).

**Why:** this is the outcome of the topic: measured cost, latency and correctness for one task. Averages over 24 runs are far better than one run, but still a small sample. The honest report names that.

---

## Step 9 (optional) — Lower effort instead of turning thinking off

**Do this.** Copy `think_experiment.py` to `think_effort.py`. Change `CONDITIONS` to two conditions that both use `{"type": "adaptive"}`, and pass `output_config={"effort": "low"}` in one of the two `client.messages.create` calls (keep the other at the default). Run with `--items 6 --repeats 1`.

**You should see:** `low` effort tends to think less than the default, but no level guarantees a thinking block or a number of tokens.

**Why:** effort is a soft hint set at `output_config.effort`, not inside `thinking`. If the SDK rejects the argument name, check the current docs. Do not change effort between turns of one conversation, because that can invalidate cache breakpoints (see 2.6).

---

## Step 10 — A PDF question with citations you check yourself

**Do this.** Create `handbook.py`. It holds the text of a synthetic PDF and a tiny function that writes a valid PDF with no extra library:

```python
PAGES = [
    ["Harbor Lane Library: Member Handbook.",
     "The library opens at 9am on weekdays.",
     "A member may borrow up to 8 items at one time."],
    ["Loans are for 21 days.",
     "A late fee of 25 cents per day applies to each overdue item.",
     "The late fee for one item never exceeds 10 dollars."],
    ["Study rooms may be booked up to 14 days ahead.",
     "Each booking lasts at most 2 hours.",
     "Bookings can be cancelled free of charge until 1 hour before the start."],
    ["A lost item is charged at its replacement cost plus a 5 dollar fee.",
     "Membership is free for anyone under 18.",
     "Renewal of an adult membership costs 20 dollars per year."],
]


def make_pdf(pages):
    """Write a minimal text PDF. Each string is one line. Keep lines under 80 characters."""
    n = len(pages)
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        ("<< /Type /Pages /Kids [" + " ".join(f"{4 + 2 * i} 0 R" for i in range(n))
         + f"] /Count {n} >>").encode(),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    for i, lines in enumerate(pages):
        objs.append((f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                     f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>").encode())
        ops = ["BT", "/F1 12 Tf", "16 TL", "72 720 Td"]
        for line in lines:
            esc = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            ops.append(f"({esc}) Tj T*")
        ops.append("ET")
        stream = "\n".join(ops).encode("latin-1")
        objs.append(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for num, body in enumerate(objs, start=1):
        offsets.append(len(out))
        out += f"{num} 0 obj\n".encode() + body + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n".encode() + b"0000000000 65535 f \n"
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += (f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref}\n%%EOF\n").encode()
    return bytes(out)
```

Now create `pdf_cited.py`:

```python
import base64
import pathlib
import sys

from common import MODEL, GUARD, cost_of, get_client
from handbook import PAGES, make_pdf


def norm(s):
    return " ".join(s.split())


def verify(c):
    """Is the quote really on the page the citation names? Pages are 1-indexed, end exclusive."""
    if c.type != "page_location":
        return "not a page citation"
    quote = norm(c.cited_text)
    for page in range(c.start_page_number, c.end_page_number):
        if quote in norm(" ".join(PAGES[page - 1])):
            return f"ok, found on page {page}"
    return "NOT FOUND on the cited page(s)"


pdf = make_pdf(PAGES)
pathlib.Path("handbook.pdf").write_bytes(pdf)  # open it in a PDF viewer to look at it
pdf_b64 = base64.standard_b64encode(pdf).decode()

question = sys.argv[1] if len(sys.argv) > 1 else \
    "How long is the loan period, and what is the late fee per day? Answer in two sentences."

messages = [{
    "role": "user",
    "content": [
        {"type": "document",
         "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64},
         "title": "Harbor Lane Library handbook",
         "citations": {"enabled": True}},
        {"type": "text", "text": question},
    ],
}]

client = get_client()
estimate = client.messages.count_tokens(model=MODEL, messages=messages)
print("estimated input tokens before the call:", estimate.input_tokens)

response = client.messages.create(model=MODEL, max_tokens=1024, messages=messages)
GUARD.add(response.usage)

for i, block in enumerate(response.content):
    if block.type != "text":
        continue
    print(f"[block {i}] {block.text!r}")
    for c in (block.citations or []):
        print("    cited_text:", repr(c.cited_text))
        print("    pages:", c.start_page_number, "to", c.end_page_number, "(end exclusive)")
        print("    check:", verify(c))

print("stop_reason:", response.stop_reason)
print(f"input {response.usage.input_tokens}, output {response.usage.output_tokens}, "
      f"cost ${cost_of(response.usage):.5f}")
```

Run `python pdf_cited.py`.

**You should see:** a line with the estimated input tokens (a few thousand at most for four short pages), then the answer in several `text` blocks. Blocks that make a claim have citations with `page_location` type. The loan period (21 days) and the late fee (25 cents) are both on page 2, so expect `pages: 2 to 3`. Each `check:` line should say `ok, found on page 2`. Some blocks, such as joining words, may have no citations. The real input token count should be close to the estimate.

**Why:** the document block comes first and the question second, as the PDF advice says. `citations: {"enabled": True}` is what makes the model return citations. A claim on page 2 reads `2 to 3` because pages are 1-indexed and the end is exclusive. Your `verify` function is the point of this step: the API gives you evidence, and your code checks it against the source. If a check says NOT FOUND, print the `cited_text` and the page text side by side. The citations page says the API returns valid pointers into the documents you provided, so a persistent NOT FOUND most likely points to a bug in your own pipeline: a wrong page list, an off-by-one in the page range, a wrong `document_index` mapping, or a whitespace or text-extraction difference. Decide which. Separately, a quote that is found may still not support the claim, so read it.

Now ask something the PDF does not say:

```bash
python pdf_cited.py "What is the fee for printing a page?"
```

**You should see:** an answer that says the handbook does not state this, with no invented citation. If a citation does appear, run `verify` on it by reading the output, and judge whether it supports the claim.

**Why:** citations are not proof. The API does not guarantee every claim has a citation, and a quote that exists is not always a quote that supports the answer. Your code and your own reading close that gap.

---

## Step 11 — An image, and the token formula

**Do this.** Create `image_demo.py`. It builds a 560 by 280 PNG (left half red, right half blue) with the standard library only:

```python
import base64
import struct
import zlib

from common import MODEL, GUARD, get_client


def make_png(w, h, pixel):
    raw = b"".join(b"\x00" + b"".join(bytes(pixel(x, y)) for x in range(w)) for y in range(h))

    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw))
            + chunk(b"IEND", b""))


W, H = 560, 280
png = make_png(W, H, lambda x, y: (220, 30, 30) if x < W // 2 else (30, 30, 220))
b64 = base64.standard_b64encode(png).decode()
QUESTION = "Describe the colors in this image in one short sentence."

client = get_client()
with_image = client.messages.create(
    model=MODEL, max_tokens=300, thinking={"type": "between_tools"},
    messages=[{"role": "user", "content": [
        {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": b64}},
        {"type": "text", "text": QUESTION},
    ]}],
)
text_only = client.messages.create(
    model=MODEL, max_tokens=300, thinking={"type": "between_tools"},
    messages=[{"role": "user", "content": QUESTION}],
)
GUARD.add(with_image.usage)
GUARD.add(text_only.usage)

print("answer:", "".join(b.text for b in with_image.content if b.type == "text"))
expected = -(-W // 28) * -(-H // 28)  # ceil(W/28) * ceil(H/28)
print("formula says:", expected, "image tokens")
print("measured extra input tokens:", with_image.usage.input_tokens - text_only.usage.input_tokens)
```

Run it.

**You should see:** an answer that mentions red and blue (left and right). The formula line says `200 image tokens` (20 patches wide by 10 high). The measured difference may or may not be close to 200. It may not match exactly; the content team did not measure this. Record the difference you see.

**Why:** each 28 by 28 pixel patch is one visual token, so tokens are `ceil(width / 28) x ceil(height / 28)`. This is under the 1,568-token standard cap, so there is no resizing. The image block comes before the text. Keeping the image small keeps the cost small.

---

## Steps 12 to 19 — deeper practice (added 2026-11, deepening)

These steps cover the deepening sections of `lesson.md` (3.9 to 3.16). Extra time: about 90 minutes. Steps 12, 14, 15, 16, 17 and 18 are **offline and free**: they use stand-in objects (`types.SimpleNamespace`) that copy the field names in resources.md. The stand-ins are ours, so they test your code, not the API. Steps 13, 14b and 19 make real calls (a few small requests; at $2 input and $10 output per million tokens expect cents, not measured by the content team). Do not set `temperature`, `top_p` or `top_k` anywhere: on Sonnet 5.5 a non-default value is a 400. Put every new script in the same `work/` folder.

### Step 12 — Why you echo `response.content` whole (offline, free)

**Do this.** Create `blocks_check.py`:

```python
from types import SimpleNamespace as NS

THINK = NS(type="thinking", thinking="", signature="sigA")
REDACTED = NS(type="redacted_thinking", data="encB")
TOOL = NS(type="tool_use", id="t1", name="get_weather", input={"location": "Paris"})


def same_blocks(sent, produced):
    """Our stand-in for the API rule (not the real check): the thinking and
    redacted_thinking blocks you send back must match what the model produced,
    in the same order. The text in a thinking block is ignored; the opaque value counts."""
    def run(blocks):
        return [(b.type, getattr(b, "signature", None) or getattr(b, "data", None))
                for b in blocks if b.type in ("thinking", "redacted_thinking")]
    return run(sent) == run(produced)


produced = [THINK, REDACTED, TOOL]
cases = {
    "echo whole content": list(produced),
    "filter by type == 'thinking'": [b for b in produced if b.type == "thinking"],
    "reordered blocks": [REDACTED, THINK, TOOL],
    "dropped all thinking": [TOOL],
    "text put in an omitted block's empty field": [
        NS(type="thinking", thinking="my edit", signature="sigA"), REDACTED, TOOL],
}
for label, sent in cases.items():
    print(f"{label}: {same_blocks(sent, produced)}")
```

Run `python blocks_check.py`.

**You should see:**

```
echo whole content: True
filter by type == 'thinking': False
reordered blocks: False
dropped all thinking: False
text put in an omitted block's empty field: True
```

**Why:** the real API returns a 400 (`` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified ``) when the run of blocks does not match. The exception is text in the empty `thinking` field of an `omitted` block, which is ignored. The filter case is the trap: it keeps the `thinking` block and silently drops the `redacted_thinking` block, so the sequence no longer matches. The only safe habit is `{"role": "assistant", "content": response.content}`. The `signature` and `data` values are opaque: never parse them. (lesson 3.9)

### Step 13 — A real tool loop with thinking (small cost)

**Do this.** Create `tool_loop.py`:

```python
from common import MODEL, GUARD, get_client, thinking_tokens

TOOLS = [{
    "name": "get_weather",
    "description": "Get current weather for a location",
    "input_schema": {"type": "object",
                     "properties": {"location": {"type": "string", "description": "City name"}},
                     "required": ["location"]},
}]


def get_weather(location):
    return {"Paris": "88F, sunny", "Oslo": "41F, rain"}.get(location, "unknown city")


client = get_client()
messages = [{"role": "user", "content": "Compare the weather in Paris and Oslo in one sentence."}]
for round_no in range(5):
    r = client.messages.create(model=MODEL, max_tokens=16000,
                               thinking={"type": "adaptive"}, tools=TOOLS, messages=messages)
    GUARD.add(r.usage)
    print("round", round_no, [b.type for b in r.content], r.stop_reason,
          "thinking_tokens:", thinking_tokens(r.usage))
    messages.append({"role": "assistant", "content": r.content})  # whole content, unchanged
    if r.stop_reason != "tool_use":
        break
    messages.append({"role": "user", "content": [
        {"type": "tool_result", "tool_use_id": b.id, "content": get_weather(b.input["location"])}
        for b in r.content if b.type == "tool_use"]})
print("".join(b.text for b in r.content if b.type == "text"))
```

Run it twice.

**You should see:** a first line for round 0 whose `stop_reason` is `tool_use` and whose block list contains one or two `tool_use` blocks (Claude may ask for both cities at once). It may also contain a `thinking` block (reasoning or a progress update) and a `text` block. A later round ends with `end_turn` and a sentence about both cities. Block lists differ between runs, and a run may have no `thinking` block at all. The content team did not run this, so record what you see.

**Why:** one tool loop is one assistant turn and keeps one thinking config (`adaptive` in every call). The `tool_result` blocks go first in the user message. `max rounds = 5` is your own guard against a runaway loop. (lesson 3.9, flow diagram in section 4)

**Optional 13b.** In a copy, replace the appended assistant content with `[b for b in r.content if b.type == "tool_use"]` and run until a round 0 that did contain a `thinking` block. The docs say thinking blocks must be passed back inside a tool-use turn. What you see (a 400 or a silent change) depends on what the model produced, so write down what happened. A rejected request returns no answer; check your usage page for its cost.

### Step 14 — Streaming events, rebuilt offline (free), then time to first text (optional, small cost)

**Do this.** Create `stream_mock.py`. The event shapes follow the thinking page; the exact attribute path to `thinking_tokens` on `message_delta` is our assumption, so check it against a real event when you stream for real.

```python
from types import SimpleNamespace as NS


def start(i, kind):
    return NS(type="content_block_start", index=i, content_block=NS(type=kind))


def delta(i, **d):
    return NS(type="content_block_delta", index=i, delta=NS(**d))


def final(n):
    return NS(type="message_delta", usage=NS(output_tokens=n + 50, output_tokens_details=NS(thinking_tokens=n)))


SUMMARIZED = [
    start(0, "thinking"),
    delta(0, type="thinking_delta", thinking="1071 = 2 x 462 + 147. "),
    delta(0, type="thinking_delta", thinking="462 = 3 x 147 + 21."),
    delta(0, type="signature_delta", signature="sigA"),
    start(1, "text"),
    delta(1, type="text_delta", text="The GCD is "),
    delta(1, type="text_delta", text="21."),
    final(250),
]
OMITTED = [
    start(0, "thinking"),
    delta(0, type="thinking_delta", thinking=""),
    delta(0, type="signature_delta", signature="sigB"),
    start(1, "text"),
    delta(1, type="text_delta", text="Loans are for 21 days."),
    delta(1, type="citations_delta",
          citation=NS(type="char_location", cited_text="Loans are for 21 days.")),
    final(90),
]


def consume(events):
    blocks, think = {}, None
    for e in events:
        if e.type == "content_block_start":
            blocks[e.index] = {"type": e.content_block.type, "thinking": "", "signature": "",
                               "text": "", "citations": [], "deltas": 0}
        elif e.type == "content_block_delta":
            b, d = blocks[e.index], e.delta
            b["deltas"] += 1
            if d.type == "thinking_delta":
                b["thinking"] += d.thinking
            elif d.type == "signature_delta":
                b["signature"] += d.signature
            elif d.type == "text_delta":
                b["text"] += d.text
            elif d.type == "citations_delta":
                b["citations"].append(d.citation)  # one citation per delta, per text block
        elif e.type == "message_delta":
            think = e.usage.output_tokens_details.thinking_tokens
    return blocks, think


for name, events in [("summarized", SUMMARIZED), ("omitted", OMITTED)]:
    blocks, think = consume(events)
    print("==", name, "thinking_tokens:", think)
    for i, b in sorted(blocks.items()):
        print(i, b["type"], "deltas:", b["deltas"], "thinking:", repr(b["thinking"]),
              "signature:", b["signature"], "text:", repr(b["text"]), "citations:", len(b["citations"]))
```

Run `python stream_mock.py`.

**You should see:**

```
== summarized thinking_tokens: 250
0 thinking deltas: 3 thinking: '1071 = 2 x 462 + 147. 462 = 3 x 147 + 21.' signature: sigA text: '' citations: 0
1 text deltas: 2 thinking: '' signature:  text: 'The GCD is 21.' citations: 0
== omitted thinking_tokens: 90
0 thinking deltas: 2 thinking: '' signature: sigB text: '' citations: 0
1 text deltas: 2 thinking: '' signature:  text: 'Loans are for 21 days.' citations: 1
```

**Why:** the order is `thinking_delta` events, then one `signature_delta`, then the text block. With `omitted` the thinking block is one empty `thinking_delta` and a signature, then the text starts at once. `citations_delta` events append one citation each to the current text block, so you collect them per block index. `thinking_tokens` only arrives on the last `message_delta`. This `consume` is for display and counting only. To send blocks back, use `stream.get_final_message()` (it rebuilds the blocks with signatures); do not rebuild them from deltas. (lesson 3.12, 3.16)

**Optional 14b (small cost).** Create `ttft.py` and run it three times:

```python
import time

from common import MODEL, GUARD, get_client, thinking_tokens

client = get_client()
for display in ["summarized", "omitted"]:
    start, first_text = time.time(), None
    with client.messages.stream(
        model=MODEL, max_tokens=16000,
        thinking={"type": "adaptive", "display": display},
        messages=[{"role": "user",
                   "content": "What is (48213 x 7731) mod 9973? Reply with the number only."}],
    ) as stream:
        for event in stream:
            if (first_text is None and event.type == "content_block_delta"
                    and event.delta.type == "text_delta"):
                first_text = time.time() - start
        final_message = stream.get_final_message()
    GUARD.add(final_message.usage)
    print(display, "| first text:", None if first_text is None else round(first_text, 2), "s",
          "| total:", round(time.time() - start, 2), "s",
          "| thinking_tokens:", thinking_tokens(final_message.usage))
```

**You should see:** two lines. The docs say `omitted` lowers the time to first text and does not change billing, so expect a similar `thinking_tokens` in both lines and a first-text time that is not longer for `omitted`. One run proves little, and the model may skip thinking on some runs (then both times are short). Record all three runs.

### Step 15 — An effort sweep table, with failed runs kept out (offline, free)

**Do this.** Create `sweep_table.py`. The rows are **synthetic numbers made up for this step**, not measurements. Replace them with your own `results` later (lesson Part 8).

```python
ROWS = [  # effort, thinking tokens, output tokens, seconds, correct, stop_reason
    ("low", 0, 20, 1.0, True, "end_turn"),
    ("low", 150, 200, 2.0, True, "end_turn"),
    ("low", 0, 20, 1.0, False, "end_turn"),
    ("default", 800, 900, 6.0, True, "end_turn"),
    ("default", 1200, 1300, 8.0, True, "end_turn"),
    ("default", 3900, 4000, 30.0, False, "max_tokens"),
    ("high", 2000, 2100, 12.0, True, "end_turn"),
    ("high", 2600, 2700, 15.0, True, "end_turn"),
    ("high", 1800, 1900, 11.0, True, "end_turn"),
]


def sweep_table(rows):
    print(f"{'effort':8} {'valid':>5} {'failed':>6} {'correct':>7} {'avg think':>9} {'avg secs':>8}")
    for effort in ["low", "default", "high"]:
        rs = [r for r in rows if r[0] == effort]
        valid = [r for r in rs if r[5] != "max_tokens"]  # a max_tokens stop is a failed measurement
        n = len(valid)
        correct = sum(r[4] for r in valid)
        print(f"{effort:8} {n:>5} {len(rs) - n:>6} {str(correct) + '/' + str(n):>7} "
              f"{sum(r[1] for r in valid) / n:>9.0f} {sum(r[3] for r in valid) / n:>8.2f}")
    print("failed runs are left out of the averages")


sweep_table(ROWS)
```

Run it.

**You should see** (column spacing may differ by a space; the numbers must match):

```
effort   valid failed correct avg think avg secs
low          3      0     2/3        50     1.33
default      2      1     2/2      1000     7.00
high         3      0     3/3      2133    12.67
failed runs are left out of the averages
```

**Why:** the sweep compares effort levels the way the docs advise: same items, same `max_tokens`, and a log of `stop_reason`, `thinking_tokens`, seconds and correctness. A run that stopped on `max_tokens` is a failed measurement, so it is counted apart and not averaged into accuracy. Note what the `default` row hides: one run needed more than 4,000 tokens, so your `max_tokens` is too small for that condition. Fix that and re-run before you compare. Remember effort is a soft hint set at `output_config.effort`, calibrated per model, and changing it mid-conversation can drop `cache_read_input_tokens` to 0. (lesson 3.13)

To run the live version, use the lesson's Part 8 change to `run` in a copy of `think_experiment.py`, with `["low", None, "high"]` and `--items 6 --repeats 1`, and write one `results` row per call in this tuple shape.

### Step 16 — The image token formula and what it costs (offline, free)

**Do this.** Create `image_math.py`:

```python
import math

STANDARD_CAP, HIGHRES_CAP = 1568, 4784  # visual tokens per image (vision page)


def visual_tokens(w, h):
    """Raw estimate before the API downscales anything."""
    return math.ceil(w / 28) * math.ceil(h / 28)


def per_thousand_usd(tokens, usd_per_mtok):
    return tokens * usd_per_mtok / 1_000_000 * 1000


for w, h in [(560, 280), (1000, 1000), (1920, 1080), (3840, 2160)]:
    t = visual_tokens(w, h)
    print(f"{w}x{h}: raw {t} tokens, over standard cap: {t > STANDARD_CAP}, "
          f"over high-res cap: {t > HIGHRES_CAP}")
for label, price in [("Haiku 4.5 ($1/MTok)", 1.0), ("Opus 5.5 ($4/MTok)", 4.0)]:
    print(label, "1000x1000 per 1000 images: $%.2f" % per_thousand_usd(1296, price))
print("Opus 5.5 at the 4784-token cap per 1000 images: $%.2f" % per_thousand_usd(4784, 4.0))
```

Run it.

**You should see:**

```
560x280: raw 200 tokens, over standard cap: False, over high-res cap: False
1000x1000: raw 1296 tokens, over standard cap: False, over high-res cap: False
1920x1080: raw 2691 tokens, over standard cap: True, over high-res cap: False
3840x2160: raw 10764 tokens, over standard cap: True, over high-res cap: True
Haiku 4.5 ($1/MTok) 1000x1000 per 1000 images: $1.30
Opus 5.5 ($4/MTok) 1000x1000 per 1000 images: $5.18
Opus 5.5 at the 4784-token cap per 1000 images: $19.14
```

**Why:** the first two rows match the docs table (1000x1000 is 1,296 tokens on both tiers). 1920x1080 is 2,691 on the high-resolution tier. On the standard tier the API downscales it, and the docs give 1,560 tokens after it becomes 1456x819. Your code cannot know the downscaled size without the API's rule, so treat the raw number as an upper estimate and measure with `usage.input_tokens` as in step 11. The dollar figures match the docs' worked costs ($1.30, $5.18 and $19.14 per thousand images). The practical lesson: resize an image before upload to the smallest size that keeps its text legible, because every extra patch is billed on every request that carries it. Base64 images are resent each turn, so for long conversations upload once and use a `file_id`. (lesson 3.14)

### Step 17 — Files API, ownership and cleanup, with a fake client (offline, free)

**Do this.** Create `files_mock.py`. `FakeFiles` stands in for `client.files`. The real calls are `client.files.upload(file=(name, fileobj, mime))` (returns an object with `.id`) and `client.files.delete(file_id)`.

```python
from types import SimpleNamespace as NS


class FakeFiles:
    def __init__(self):
        self.store, self.n = {}, 0

    def upload(self, file):
        self.n += 1
        file_id = f"file_{self.n:03d}"
        self.store[file_id] = file[0]
        return NS(id=file_id)

    def delete(self, file_id):
        del self.store[file_id]


OWNERS = {}  # file_id -> user. This table lives in YOUR app, not in the API.


def upload_for(user, files, name, data):
    f = files.upload(file=(name, data, "application/pdf"))
    OWNERS[f.id] = user
    return f.id


def resolve(user, file_id):
    if OWNERS.get(file_id) != user:
        raise PermissionError(f"{user} does not own {file_id}")
    return {"type": "document", "source": {"type": "file", "file_id": file_id},
            "citations": {"enabled": True}}


def ask_with_cleanup(files, user, name, data, fail):
    file_id = upload_for(user, files, name, data)
    try:
        block = resolve(user, file_id)
        if fail:
            raise RuntimeError("model call failed")
        return block
    finally:
        files.delete(file_id)
        OWNERS.pop(file_id, None)


files = FakeFiles()
fa = upload_for("alice", files, "a.pdf", b"x")
print("alice resolves her own file:", resolve("alice", fa)["source"]["file_id"])
try:
    resolve("bob", fa)
except PermissionError as exc:
    print("bob refused:", exc)
try:
    resolve("alice", "file_999")  # an id that arrived from the client
except PermissionError as exc:
    print("unknown id refused:", exc)
try:
    ask_with_cleanup(files, "alice", "b.pdf", b"y", fail=True)
except RuntimeError as exc:
    print("call failed:", exc)
print("files left in store:", sorted(files.store))
```

Run it.

**You should see:**

```
alice resolves her own file: file_001
bob refused: bob does not own file_001
unknown id refused: alice does not own file_999
call failed: model call failed
files left in store: ['file_001']
```

**Why:** files belong to the workspace, not to a user, so any key in the workspace can use any file in it. Your own table decides who may use which `file_id`, and a `file_id` that arrives from a client is never trusted. The `try/finally` removes the temporary file even when the call fails (uploaded files stay until deleted or expired, and are not eligible for zero data retention). For real use, `expires_in_seconds` at upload (3,600 to 7,776,000) is a second safety net; the lesson names it as a form field, and we did not verify the SDK argument name, so check the files page before using it. Use a lab-only workspace key. (lesson 3.15)

### Step 18 — Citation types and mapping them to your own rows (offline, free)

**Do this.** Create `cite_types.py`:

```python
from types import SimpleNamespace as NS


def describe(c):
    if c.type == "char_location":
        return f"chars {c.start_char_index} to {c.end_char_index} (0-indexed, end exclusive) of document {c.document_index}"
    if c.type == "page_location":
        return f"pages {c.start_page_number} to {c.end_page_number - 1} of document {c.document_index}"
    if c.type == "content_block_location":
        return f"blocks {c.start_block_index} to {c.end_block_index - 1} of document {c.document_index}"
    if c.type == "search_result_location":
        return (f"search result #{c.search_result_index} ({c.source}), "
                f"blocks {c.start_block_index} to {c.end_block_index - 1}")
    return "unknown citation type " + c.type


CITES = [
    NS(type="char_location", start_char_index=0, end_char_index=24, document_index=0),
    NS(type="page_location", start_page_number=2, end_page_number=3, document_index=0),
    NS(type="content_block_location", start_block_index=1, end_block_index=2, document_index=1),
    NS(type="search_result_location", source="kb://article-1234", search_result_index=0,
       start_block_index=0, end_block_index=1),
    NS(type="web"),
]
for c in CITES:
    print(c.type, "->", describe(c))
```

Run it.

**You should see:**

```
char_location -> chars 0 to 24 (0-indexed, end exclusive) of document 0
page_location -> pages 2 to 2 of document 0
content_block_location -> blocks 1 to 1 of document 1
search_result_location -> search result #0 (kb://article-1234), blocks 0 to 0
web -> unknown citation type web
```

**Why:** each source type gives its own citation type and its own position fields. Pages are 1-indexed and the end is exclusive, so a one-page claim on page 2 is `2` to `3` and your report prints the last page as `end - 1`. `document_index` counts all `document` blocks in the request, from 0. `search_result_index` counts all `search_result` blocks in the request in order, across messages and tool results. A `search_result` citation covers whole blocks, not substrings. When your chunks come from a database, put your own stable ID in `source` (for example `kb://article-1234`) and map the citation back to the row in code. Always handle an unknown type instead of crashing. (lesson 3.16)

**Optional 18b (two small calls).** Run the lesson's Part 7 script. You should see `search_result_location` for the first request and `content_block_location` for the second. If a block has no citations the list is empty, which is normal.

### Step 19 (optional) — Cache a cited PDF and prove it worked (small cost)

**Do this.** Create `cache_pdf.py`:

```python
import base64

from common import MODEL, GUARD, get_client
from handbook import PAGES, make_pdf

b64 = base64.standard_b64encode(make_pdf(PAGES)).decode()
doc = {"type": "document",
       "source": {"type": "base64", "media_type": "application/pdf", "data": b64},
       "title": "Harbor Lane Library handbook",
       "citations": {"enabled": True},
       "cache_control": {"type": "ephemeral"}}  # on the document block, before the question
client = get_client()
for question in ["How long is a loan?", "How many items may a member borrow?"]:
    r = client.messages.create(
        model=MODEL, max_tokens=300,
        messages=[{"role": "user", "content": [doc, {"type": "text", "text": question}]}],
    )
    GUARD.add(r.usage)  # note: this guard ignores cache write and read prices
    u = r.usage
    print(question, "| created:", getattr(u, "cache_creation_input_tokens", 0),
          "| read:", getattr(u, "cache_read_input_tokens", 0), "| input after breakpoint:", u.input_tokens)
```

Run it once, within a minute.

**You should see:** on the first line `created` above 0 and `read` 0. On the second line `read` above 0 and `created` 0, with a small `input after breakpoint` (just the question). If both are 0 on both lines, the prompt may be under the minimum cacheable length (512 tokens on Sonnet 5.5; 4,096 on Haiku 4.5), or something changed between the calls; write down which. The content team measured no numbers.

**Why:** the cited answer blocks cannot be cached but the source document can, with `cache_control` on the top-level `document` block. The default lifetime is 5 minutes, refreshed on each use. A write costs 1.25 times the base input price and a read costs 0.1 times (0.05 on Sonnet 5.5), so the cache pays off only if you ask more than once within its lifetime. `GUARD` uses only `input_tokens` and `output_tokens`, so it under-counts cached calls: your own cost line must add the cache fields with their prices if you rely on caching. Do not change `thinking` or `effort` between the two calls, or the cache can miss. (lesson 3.16, 3.11)

---

## Finish

1. Keep `common.py`, `think_experiment.py`, `pdf_cited.py` and `handbook.py`. The exercise and the debug task reuse `common.py` and `handbook.py`.
2. Keep `results.jsonl`. You will use your measured numbers in the quiz and in the interview answers.
3. Answer the three "Explain it back" questions in `lesson.md` section 9 in writing before you start `exercise.md`.
4. Run `deactivate` when you stop.

**Checklist — you have seen each of these with your own eyes**

- [ ] A run where adaptive mode wrote no `thinking` block, or an empty summary with a non-zero `thinking_tokens`.
- [ ] `thinking_tokens` of 0 with `between_tools`, and a response with only `text` blocks.
- [ ] A 400 for `"disabled"` on Sonnet 5.5.
- [ ] A results table with cost, latency and correctness for ON and OFF, from repeated runs.
- [ ] A `page_location` citation with `cited_text` and 1-indexed pages, and your code finding the quote on the page.
- [ ] A question the PDF cannot answer, and what came back.
- [ ] A measured image token difference compared with the formula.
- [ ] (added 2026-11, deepening) The five-line output of `blocks_check.py`, and your own words for why the type filter breaks a tool loop.
- [ ] A real tool loop that printed block types per round and ended with `end_turn`.
- [ ] The output of `stream_mock.py`, and a note on where `thinking_tokens` arrives when streaming.
- [ ] A sweep table where a `max_tokens` run was counted as failed, not averaged.
- [ ] Image token and dollar figures that match the docs ($1.30, $5.18, $19.14 per thousand).
- [ ] A `file_id` refused for the wrong user, and a temporary file deleted after a failed call.
- [ ] One citation of each type (`char_location`, `page_location`, `content_block_location`, `search_result_location`) described correctly, with exclusive ends handled.
