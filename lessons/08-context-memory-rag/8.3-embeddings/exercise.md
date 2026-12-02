Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_embedder.py`, `check_ranker.py`) and the outputs stated for it.

# 8.3 Solo exercise — an FAQ ranker with a cache and an honest explanation

Build this from a blank file. Do not copy your lab `rank.py` and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 to 5 use a fake embedder with hand-made vectors. They cost nothing and need no account, no key and no network. Check 6 makes real embedding calls. On the hosted route that is two tiny paid requests on the first run and one on each later run, about 100 tokens in total by our estimate. At the price in the lesson ($0.06 per million tokens for `voyage-4`, re-check it) that is a tiny fraction of a cent. On the local route check 6 has no API cost.

**Before you start.** Checks 1 to 5 need only the Python standard library. Check 6 needs the virtual environment from the lab.

---

## Goal

A made-up product called Tallybook has a short FAQ. Support staff type a customer's question and want to see which FAQ entries are closest in meaning, with scores, and a short report on how firmly one entry ranked where it did.

You will write a small module that:

- ranks the FAQ entries against a question,
- embeds the FAQ entries once and keeps the vectors on disk, so that later questions do not pay for them again,
- refuses to compare vectors that cannot be compared,
- reports a rank with numbers only, and never claims a reason it cannot prove.

All data is synthetic. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `faq_ranker.py`. Do not change the texts or their order. The check kit relies on them.

```python
FAQ = [
    "Exports are available as CSV files and include all notes created in the selected date range.",
    "Invoices are emailed on the first day of each month to the billing contact.",
    "To reset your password, open Settings, choose Security, and select Reset password.",
    "The mobile app works offline and syncs your changes when the device reconnects.",
    "To change the billing contact, an account owner must edit it under Billing settings.",
    "If you are locked out after five failed sign-in attempts, wait 15 minutes and try again.",
]

TIE_GAP = 0.05  # a gap smaller than this is reported as "close to a tie"
```

`TIE_GAP` is a choice made for this exercise. It is not a rule from the lesson or the docs. The lesson only says that a win by 0.30 is clear and a win by 0.01 is close to a tie.

---

## Requirements

### R1. Module layout

`faq_ranker.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `FAQ`, `TIE_GAP` | The starter data. |
| `dot(a, b)` | The dot product of two vectors. |
| `normalize(vec)` | Returns a new list: the same direction, length 1. |
| `rank(query_vec, doc_vecs, texts)` | Scores and sorts. Returns a list of rows. |
| `load_or_embed(texts, embedder, cache_path)` | Returns the normalized document vectors, from the cache file if it is valid, from the embedder if not. |
| `search(question, texts, embedder, cache_path)` | The whole flow for one question. Returns the same list of rows as `rank`. |
| `explain(ranked, position)` | Returns a multi-line string about one row. |

The file must not import `voyageai` or `sentence_transformers` at the top. The embedder is passed in.

### R2. The embedder is passed in

An **embedder** is any object with:

- an attribute `model_id` (a string), and
- a method `embed(texts, role)`, where `texts` is a list of strings and `role` is `"document"` or `"query"`. It returns a list of vectors, one per text.

Your code calls `embedder.embed(...)` and nothing else on it. The FAQ entries are embedded with the role `"document"`. The question is embedded with the role `"query"`. Remember that `embed` takes a list and returns a list, also for one question.

### R3. The maths

- `dot(a, b)` multiplies matching components and adds the results. If the two vectors have different dimensions it raises `ValueError`. It must never return a number for mismatched vectors (you saw in lab step 7 how `zip` can hide this).
- `normalize(vec)` returns a list of floats with length 1 and the same direction. A vector whose length is 0 raises `ValueError`. The input is not changed.
- Every vector is normalized before it is stored or scored: the document vectors in `load_or_embed`, the query vector in `search`. After that, the dot product is the cosine similarity, whatever the embedder returned.

### R4. `rank`

- `doc_vecs[i]` belongs to `texts[i]`.
- Returns one row per text, highest score first. Each row is a dictionary:

  | Key | Value |
  |---|---|
  | `position` | 1 for the best match, then 2, 3, ... |
  | `score` | The dot product of the query vector and this text's vector, as a float |
  | `gap_above` | The score of the row above minus this score. `None` for position 1 |
  | `text` | The text |

- It does not change `doc_vecs` or `texts`.

### R5. `load_or_embed` and the cache

- The cache is one JSON file at `cache_path` with exactly these keys: `model_id`, `texts`, `vectors`. `vectors` holds the normalized vectors as lists of numbers.
- The cache is used only if the file exists, can be read as JSON, its `model_id` equals `embedder.model_id`, and its `texts` equal the texts asked for. In that case the embedder is not called at all for the documents.
- In every other case, embed all the texts in one `embed` call, normalize, write the file again, and return the vectors.
- Print one line that says whether the cache was used, and the model ID.

### R6. `search`

- A question that is not a string, or is empty, or is only spaces, raises `ValueError` before any `embed` call is made.
- Embeds the question, normalizes it, and returns `rank(...)`.
- If the query vector and the document vectors have different dimensions, the caller gets a `ValueError`. No scores are returned.

### R7. `explain`

`explain(ranked, position)` returns a string with one fact per line, for the row at that position:

- the position, the total number of rows, and the text,
- the score, with 4 decimal places,
- the gap to the text above, with 4 decimal places, or a note that this is the top of the list,
- the gap to the text below, with 4 decimal places, or a note that this is the bottom of the list,
- a verdict. It contains the words `close to a tie` if the gap above or the gap below is smaller than `TIE_GAP`. Otherwise it contains the words `clearly separated`,
- a last line that says the scores do not show the meaning overlap, and that the reader must write their own reading.

Rules for the wording:

- The string must not contain the word "because". The scores cannot prove a reason, so the report does not give one.
- A `position` that is not a whole number from 1 to the number of rows raises `ValueError`.

### R8. Every error message is useful

Each `ValueError` message says what went wrong and what to do next. "invalid" or "error" is not enough.

### R9. A real embedder, in its own file

Write `real_embedder.py` with one class for your route from the lab, and a function `make_embedder()` that returns an instance of it.

- The class has `model_id` and `embed(texts, role)` as in R2.
- Hosted route: the key comes from the `VOYAGE_API_KEY` environment variable only. If it is missing, stop with a clear message that names the variable and does not print any key (topic 1.6). Pass the role to the API as `input_type`.
- Local route: use the query method for the role `"query"` and the document method for the role `"document"`.

When `faq_ranker.py` is run as a script, it imports `make_embedder` (inside the `if __name__ == "__main__":` block, not at the top), takes the question from the first command-line argument, uses the cache file `faq_cache.json`, prints the query and the full ranked table with score and gap per row, and then prints `explain(ranked, 1)`.

---

## Constraints

- `faq_ranker.py` uses only the Python standard library.
- `real_embedder.py` uses only the package of your route.
- No key in any file, print, cache file or error message.
- No chat model. Ranking is arithmetic.
- Use the same model ID as in the lab. Documents and question are always embedded by the same embedder.
- No vector database and no splitting of texts into pieces. Those are topics 8.4 and 8.5.

---

## How to check it works

### Check kit, part 1 — `fake_embedder.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It stands in for an embedding model. Its vectors are made up by hand and carry no real meaning. It is deterministic: the same input gives the same output every time.

```python
"""Hand-made vectors standing in for an embedding model. Costs nothing. Test scaffolding only."""
from faq_ranker import FAQ

Q1 = "I forgot my login secret and cannot get in."
Q2 = "Can I get my notes out as a spreadsheet file?"

_VECTORS = {
    ("document", FAQ[0]): [0.0, 0.0, 1.0],
    ("document", FAQ[1]): [0.0, 1.0, 0.0],
    ("document", FAQ[2]): [1.0, 0.0, 0.0],
    ("document", FAQ[3]): [-0.6, 0.0, 0.8],
    ("document", FAQ[4]): [0.0, 0.8, 0.6],
    ("document", FAQ[5]): [0.8, 0.6, 0.0],
    ("query", Q1): [0.96, 0.28, 0.0],
    ("query", Q2): [0.0, 0.28, 0.96],
}


class FakeEmbedder:
    def __init__(self, model_id="fake-3d-v1", scale=1.0, query_dimension=3):
        self.model_id = model_id
        self.scale = scale
        self.query_dimension = query_dimension
        self.calls = []  # one (role, number of texts) entry per embed call

    def embed(self, texts, role):
        if isinstance(texts, str):
            raise TypeError("embed takes a list of texts, not one string. Pass [text].")
        if role not in ("document", "query"):
            raise ValueError(f"role must be 'document' or 'query', got {role!r}.")
        self.calls.append((role, len(texts)))
        vectors = []
        for text in texts:
            if (role, text) not in _VECTORS:
                raise KeyError(
                    f"FakeEmbedder has no {role} vector for: {text!r}. Check which role "
                    "you gave this text, and that the text is unchanged."
                )
            vector = [x * self.scale for x in _VECTORS[(role, text)]]
            if role == "query":
                vector = vector[: self.query_dimension]
            vectors.append(vector)
        return vectors
```

### Check kit, part 2 — `check_ranker.py`

Copy this into the same folder too.

```python
"""Offline checks for faq_ranker.py. No API calls, no cost."""
import json
import os
import tempfile

import faq_ranker as fr
from fake_embedder import FakeEmbedder, Q1, Q2

FAQ = fr.FAQ
DOC_VECS = [
    [0.0, 0.0, 1.0],
    [0.0, 1.0, 0.0],
    [1.0, 0.0, 0.0],
    [-0.6, 0.0, 0.8],
    [0.0, 0.8, 0.6],
    [0.8, 0.6, 0.0],
]
Q1_VEC = [0.96, 0.28, 0.0]
Q1_ORDER = [FAQ[i] for i in (2, 5, 1, 4, 0, 3)]
Q2_ORDER = [FAQ[i] for i in (0, 4, 3, 1, 5, 2)]


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def close(a, b):
    return a is not None and abs(a - b) < 1e-9


def raises(function, *args):
    """True if the call raises ValueError with a message of some length."""
    try:
        function(*args)
    except ValueError as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


def texts_of(ranked):
    return [row["text"] for row in ranked]


# --- Check 1: the maths ---
check("1a dot multiplies matching components and adds", close(fr.dot([0.6, 0.8], [1.0, 0.0]), 0.6))
check("1b dot refuses different dimensions with a useful message",
      raises(fr.dot, [1.0, 0.0], [1.0, 0.0, 0.0]))
unit = fr.normalize([3.0, 4.0])
check("1c normalize([3.0, 4.0]) is [0.6, 0.8]",
      len(unit) == 2 and close(unit[0], 0.6) and close(unit[1], 0.8))
check("1d normalize refuses a vector of length 0", raises(fr.normalize, [0.0, 0.0]))

# --- Check 2: rank ---
texts_before = list(FAQ)
vecs_before = [list(v) for v in DOC_VECS]
ranked = fr.rank(Q1_VEC, DOC_VECS, FAQ)
check("2a six rows with the four keys",
      len(ranked) == 6
      and all({"position", "score", "gap_above", "text"} <= set(row) for row in ranked))
check("2b highest score first", texts_of(ranked) == Q1_ORDER)
check("2c positions run from 1 to 6", [row["position"] for row in ranked] == [1, 2, 3, 4, 5, 6])
check("2d scores are the dot products",
      close(ranked[0]["score"], 0.96) and close(ranked[1]["score"], 0.936)
      and close(ranked[5]["score"], -0.576))
check("2e gap_above is None at the top, then the difference to the row above",
      ranked[0]["gap_above"] is None and close(ranked[1]["gap_above"], 0.024)
      and close(ranked[2]["gap_above"], 0.656))
check("2f rank did not change its inputs", FAQ == texts_before and DOC_VECS == vecs_before)

# --- Check 3: search and the cache ---
with tempfile.TemporaryDirectory() as folder:
    path = os.path.join(folder, "cache.json")

    first = FakeEmbedder()
    ranked = fr.search(Q1, FAQ, first, path)
    check("3a first search: one call for 6 documents, one call for 1 query",
          sorted(first.calls) == [("document", 6), ("query", 1)])
    check("3b first search ranks correctly", texts_of(ranked) == Q1_ORDER)
    check("3c the cache file was written", os.path.exists(path))
    try:
        with open(path, encoding="utf-8") as handle:
            saved = json.load(handle)
    except Exception:
        saved = {}
    check("3d the cache holds model_id, texts and vectors",
          isinstance(saved, dict) and saved.get("model_id") == "fake-3d-v1"
          and saved.get("texts") == FAQ and len(saved.get("vectors", [])) == 6)

    second = FakeEmbedder()
    ranked = fr.search(Q2, FAQ, second, path)
    check("3e second search: the documents are NOT embedded again",
          second.calls == [("query", 1)])
    check("3f second search ranks correctly from cached vectors", texts_of(ranked) == Q2_ORDER)

    other_model = FakeEmbedder(model_id="fake-3d-v2")
    fr.search(Q1, FAQ, other_model, path)
    check("3g a different model ID embeds the documents again",
          ("document", 6) in other_model.calls)

    fewer = FakeEmbedder(model_id="fake-3d-v2")
    fr.search(Q1, FAQ[:5], fewer, path)
    check("3h a changed text list embeds the documents again", ("document", 5) in fewer.calls)

# --- Check 4: vectors that cannot be compared, and bad input ---
with tempfile.TemporaryDirectory() as folder:
    scaled = FakeEmbedder(scale=5.0)
    ranked = fr.search(Q1, FAQ, scaled, os.path.join(folder, "a.json"))
    check("4a vectors that are not length 1 are normalized first",
          texts_of(ranked) == Q1_ORDER and close(ranked[0]["score"], 0.96)
          and close(ranked[1]["score"], 0.936))

    short_query = FakeEmbedder(query_dimension=2)
    check("4b a query of another dimension is refused, not scored",
          raises(fr.search, Q1, FAQ, short_query, os.path.join(folder, "b.json")))

    blank = FakeEmbedder()
    check("4c an empty question is refused before any embed call",
          raises(fr.search, "   ", FAQ, blank, os.path.join(folder, "c.json"))
          and blank.calls == [])

# --- Check 5: explain ---
ranked = fr.rank(Q1_VEC, DOC_VECS, FAQ)
top = fr.explain(ranked, 1)
third = fr.explain(ranked, 3)
last = fr.explain(ranked, 6)
check("5a position 1: score, gap below, and a near tie",
      "0.9600" in top and "0.0240" in top and "close to a tie" in top)
check("5b position 3: score, both gaps, clearly separated",
      all(part in third for part in ("0.2800", "0.6560", "0.0560", "clearly separated"))
      and "close to a tie" not in third)
check("5c position 6: negative score and the gap above", last.count("0.5760") >= 2 and "-0.5760" in last)
check("5d a position outside the list is refused",
      raises(fr.explain, ranked, 0) and raises(fr.explain, ranked, 7))
check("5e no reason is claimed",
      all("because" not in report.lower() for report in (top, third, last)))
```

Run it:

```bash
python check_ranker.py
```

**Pass mark:** 26 lines, and every one starts with `PASS`. The one line that `load_or_embed` prints per search will appear between them. That is expected.

If the script crashes instead, read the last line of the traceback:

- `KeyError: 'FakeEmbedder has no ... vector for: ...'` means a text was embedded with the wrong role, or the text was changed.
- `TypeError: embed takes a list of texts ...` means the question was passed as a bare string.
- A traceback from inside your own function means it raised something other than what the requirement asks for, or raised when it should not.

### Check 6 — two real runs (small cost on the hosted route)

Activate the lab's virtual environment. On the hosted route, make sure `VOYAGE_API_KEY` is set in the shell. Then run the same command twice:

```bash
python faq_ranker.py "I forgot my login secret and cannot get in."
python faq_ranker.py "I forgot my login secret and cannot get in."
```

Expected:

- **First run:** a line saying the cache was not used and 6 documents were embedded, with your model ID. Then the query, six ranked rows with score and gap, and the report for position 1. A file `faq_cache.json` now exists.
- **Second run:** a line saying the cache was used. The same six rows with the same scores.
- The password-reset entry or the locked-out entry is most likely at the top. The brief has no recorded result for these texts. If another entry wins, do not change the code. Write it down as a finding.

Then open `faq_cache.json` and confirm it holds the model ID, the six texts and six lists of numbers, and nothing that looks like a key.

On the hosted route, also run it once with the key removed from the shell (`unset VOYAGE_API_KEY` in a new terminal tab). Expected: a clear message that names the variable. No traceback that shows a key.

### Check 7 — a written explanation

Create `explanation.md` in your work folder.

1. Write two questions of your own for this FAQ. One is a paraphrase of an FAQ entry that shares no words with it. One shares several words with an entry and means something different.
2. Run both through `faq_ranker.py`. Paste both tables.
3. For each question, pick one row and explain its rank in the three parts from lesson section 3.7: the full table, the gaps, and the meaning overlap as your own reading. No keyword claims.
4. Add one sentence: did the embeddings help, mislead, or neither, on each question?

## Part B (added 2026-11, deepening) — safe bulk embedding and model choice

Do Part A first. Part B is a second blank file. It practises the limits, retries, cost, thresholds, evaluation and migration material from lesson sections 3.10 to 3.16. It is **free and offline**: standard library only, with a fake client. Allow about 90 minutes.

### Goal

A made-up team will embed 50,000 support chunks, then maybe switch models later. Write a small module `embed_ops.py` with the tools that keep that job cheap, safe and checkable. The functions work on token counts and on a function you pass in, so no real service is touched.

### Requirements

`embed_ops.py` must expose these names, because the check script imports them.

| Name | What it must do |
|---|---|
| `RateLimitError` | An exception class. A client raises it for an HTTP 429. |
| `estimate(token_counts, price_per_million, max_texts=1000, max_tokens=320_000)` | Returns a dictionary with `tokens` (the total), `cost` (dollars: tokens divided by 1,000,000, times the price) and `min_requests` (the fewest requests that respect both caps: at most `max_texts` texts and at most `max_tokens` tokens per request). |
| `make_batches(token_counts, max_texts=128, max_tokens=320_000)` | Returns a list of batches. Each batch is a list of text indexes. Order is kept, no batch has more than `max_texts` texts or more than `max_tokens` tokens in total, and every index appears once. A single text over `max_tokens` raises `ValueError`. |
| `embed_all(texts, count_tokens, embed_batch, context=32_000, max_texts=128, max_tokens=320_000, max_attempts=6, sleep=time.sleep)` | Returns one vector per text, in the order of `texts`. See the rules below. |
| `check_compatible(meta, model_id, dimension, shared_space=frozenset())` | `meta` is a dictionary stored with the vectors, with keys `model_id`, `dimension` and `input_type`. Raises `ValueError` if the model differs, unless both model IDs are in `shared_space`; if the dimension differs; or if the stored `input_type` is not `"document"`. Returns `None` when all is well. |
| `hit_rate_at_k(rankings, right_ids, k)` | `rankings` is one list of ids per question, best first. `right_ids` is the right id for each question. Returns the share of questions whose right id is in the first `k` of its ranking. An empty list, or lists of different lengths, raise `ValueError`. |
| `calibrate_cutoff(relevant_scores, irrelevant_scores)` | Returns the cutoff halfway between the lowest relevant score and the highest irrelevant score. If the lowest relevant score is not above the highest irrelevant one, or either list is empty, raise `ValueError`: no single cutoff separates them. |

Rules for `embed_all`:

- `count_tokens(text)` gives the token count of one text. `embed_batch(list_of_texts)` returns a list of vectors, one per text.
- Before any call to `embed_batch`, refuse every text whose count is over `context`, with a `ValueError` that names the text's index and says to split it into chunks first. This is the loud version of the silent truncation in lesson section 3.13.
- Batch with `make_batches`, in order.
- If `embed_batch` raises `RateLimitError`, wait and try the same batch again, up to `max_attempts` attempts in total. Before attempt number `n + 1` (counting from n = 0) wait a random time between 0 and `min(60, 2 ** n)` seconds, using the `sleep` argument. After the last attempt fails, raise the `RateLimitError` again, with no wait after it.
- Any other exception is not retried. It goes straight to the caller.

All `ValueError` messages say what went wrong and what to do next (more than 20 characters is the check's rough test).

### Constraints

- Standard library only. No real service, no key, no network.
- The wait is a function you are given (`sleep`), so the check can run with no real waiting.
- Do not reuse code from `faq_ranker.py` beyond ideas. This is a different module.

### Check kit — `check_ops.py`

Copy this into the same folder as `embed_ops.py`. It is test scaffolding, not part of your answer.

```python
"""Offline checks for embed_ops.py. No API calls, no cost."""
import embed_ops as eo


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def close(a, b):
    return abs(a - b) < 1e-9


def raises(exc_type, function, *args, **kwargs):
    """True if the call raises exc_type with a message of some length."""
    try:
        function(*args, **kwargs)
    except exc_type as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


class FakeBatchClient:
    def __init__(self, fail_first=0, error=eo.RateLimitError):
        self.fail_first = fail_first
        self.error = error
        self.attempts = 0
        self.sizes = []

    def __call__(self, batch_texts):
        self.attempts += 1
        if self.attempts <= self.fail_first:
            raise self.error("simulated failure, try again later")
        self.sizes.append(len(batch_texts))
        return [[float(len(t.split())), 1.0] for t in batch_texts]


def count(text):
    return len(text.split())


TEXTS = ["a b", "a b c", "a", "a b c d", "a b c d e"]  # 2, 3, 1, 4, 5 tokens

# --- Check 1: estimate ---
big = eo.estimate([300] * 50_000, 0.06)
check("1a 50,000 x 300 tokens: 15M tokens, $0.90, 50 requests",
      big["tokens"] == 15_000_000 and close(big["cost"], 0.90) and big["min_requests"] == 50)
heavy = eo.estimate([100_000] * 10, 0.06)
check("1b the token cap can be the tighter one: 4 requests",
      heavy["tokens"] == 1_000_000 and close(heavy["cost"], 0.06) and heavy["min_requests"] == 4)

# --- Check 2: make_batches ---
sizes = [len(b) for b in eo.make_batches([1] * 300)]
check("2a 300 texts at 128 per batch: 128, 128, 44", sizes == [128, 128, 44])
check("2b the token cap splits batches", eo.make_batches([200_000, 200_000, 50_000]) == [[0], [1, 2]])
flat = [i for b in eo.make_batches([1] * 300) for i in b]
check("2c order kept, each index once", flat == list(range(300)))
check("2d one text over the token cap is refused", raises(ValueError, eo.make_batches, [400_000]))

# --- Check 3: embed_all ---
sleeps = []
client = FakeBatchClient()
vectors = eo.embed_all(TEXTS, count, client, sleep=sleeps.append)
check("3a one vector per text, in order",
      [v[0] for v in vectors] == [2.0, 3.0, 1.0, 4.0, 5.0] and sleeps == [])

client = FakeBatchClient()
eo.embed_all(TEXTS, count, client, max_texts=2, sleep=sleeps.append)
check("3b batches of 2, 2, 1", client.sizes == [2, 2, 1])

sleeps = []
client = FakeBatchClient(fail_first=2)
vectors = eo.embed_all(TEXTS, count, client, sleep=sleeps.append)
check("3c two 429s are retried, with waits up to 1 s and then 2 s",
      len(vectors) == 5 and len(sleeps) == 2 and 0 <= sleeps[0] <= 1
      and 0 <= sleeps[1] <= 2 and client.attempts == 3)

sleeps = []
client = FakeBatchClient(fail_first=10)
check("3d gives up after max_attempts, with no wait after the last",
      raises(eo.RateLimitError, eo.embed_all, TEXTS, count, client,
             max_attempts=3, sleep=sleeps.append)
      and client.attempts == 3 and len(sleeps) == 2)

client = FakeBatchClient()
message = ""
try:
    eo.embed_all(["a", "a", "a b c d e f", "a"], count, client, context=3)  # index 2 has 6 tokens
except ValueError as exc:
    message = str(exc)
check("3e an over-length text is refused before any call, and its index is named",
      client.attempts == 0 and "2" in message and len(message) > 20)

client = FakeBatchClient(fail_first=1, error=ValueError)
check("3f other errors are not retried",
      raises(ValueError, eo.embed_all, TEXTS, count, client, sleep=lambda s: None)
      and client.attempts == 1)

# --- Check 4: check_compatible ---
META = {"model_id": "voyage-4", "dimension": 1024, "input_type": "document"}
FAMILY = frozenset({"voyage-4", "voyage-4-lite", "voyage-4-large", "voyage-4-nano"})
check("4a same model and dimension is fine", eo.check_compatible(META, "voyage-4", 1024) is None)
check("4b a different model is refused", raises(ValueError, eo.check_compatible, META, "other-model", 1024))
check("4c a model in the same shared space is allowed",
      eo.check_compatible(META, "voyage-4-lite", 1024, FAMILY) is None
      and raises(ValueError, eo.check_compatible, META, "other-model", 1024, FAMILY))
check("4d a different dimension is refused", raises(ValueError, eo.check_compatible, META, "voyage-4", 256))
check("4e stored query-role vectors are refused",
      raises(ValueError, eo.check_compatible,
             {"model_id": "voyage-4", "dimension": 1024, "input_type": "query"}, "voyage-4", 1024))

# --- Check 5: hit_rate_at_k ---
RANKINGS = [["a", "b", "c"], ["b", "a", "c"]]
check("5a hit@1 is 0.5 and hit@2 is 1.0",
      close(eo.hit_rate_at_k(RANKINGS, ["a", "a"], 1), 0.5)
      and close(eo.hit_rate_at_k(RANKINGS, ["a", "a"], 2), 1.0))
check("5b an empty list is refused", raises(ValueError, eo.hit_rate_at_k, [], [], 1))
check("5c a right id that is not ranked counts as a miss",
      close(eo.hit_rate_at_k([["a", "b"]], ["z"], 2), 0.0))

# --- Check 6: calibrate_cutoff ---
check("6a cutoff between 0.8 and 0.6 is 0.7", close(eo.calibrate_cutoff([0.8], [0.6, 0.0]), 0.7))
check("6b cutoff between 0.936 and 0.8 is 0.868", close(eo.calibrate_cutoff([0.936], [0.8, 0.5376]), 0.868))
check("6c overlapping classes are refused", raises(ValueError, eo.calibrate_cutoff, [0.5, 0.9], [0.6]))
```

Run it: `python check_ops.py`

**Pass mark:** 23 lines, and every one starts with `PASS`. If a check crashes, read the last line of the traceback. An `AttributeError` means a required name is missing. A `FAIL` on 3c or 3d usually means the wait is applied at the wrong attempt or after the last attempt.

### Check 8 — a short written decision

Create `model_choice.md` with three short paragraphs, using your own numbers from lab steps 10 and 14 and the lesson sections 3.10, 3.11 and 3.16:

1. You must pick between model-m1 and model-m2 from lab step 14, and your pipeline passes 2 texts to the next stage. Which do you pick, and what would you do before trusting that choice?
2. A teammate wants to keep the "score above 0.7" rule after a model switch. Use lab step 10 to say what could go wrong and what you do instead.
3. The team wants to move from one model family to another and keep the old vectors. Say what you check in the vendor's docs, what you store with every vector, and in what order you cut over.

### Then grade yourself

Open `rubric.md` and grade your files for both parts. After that, read `solution.md` and compare.

Keep `faq_ranker.py`. Topic 8.4 replaces the JSON cache with a vector database.
