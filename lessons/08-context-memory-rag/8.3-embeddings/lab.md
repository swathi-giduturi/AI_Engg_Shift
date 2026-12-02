Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.3 Guided lab — from hand-made vectors to a ranked table you can explain

**What you build:** first the similarity maths by hand, with vectors small enough to check on paper. Then a script that embeds real sentences, ranks them against a question and prints every score. Then you break it on purpose in three ways, so that you recognise each failure later.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost and accounts — read this first.** Steps 1 and 2 use no service and cost nothing. From step 3 you pick one of two routes.

| Route | Needs | Cost |
|---|---|---|
| **A. Hosted (Voyage AI)** | A MongoDB Atlas account and a model API key | Paid per token. Each run of the lab script sends 6 to 8 short sentences, a few hundred tokens. The whole lab is about 15 to 20 runs, so we estimate a few thousand tokens in total. That is an estimate, not a measurement. Updated 2026-11-27: the Voyage pricing page lists `voyage-4` at $0.06 per million tokens, with the first 200 million tokens free per account, so a few thousand tokens is about $0.0003 (our arithmetic) or free. The Anthropic page points to a MongoDB pricing page that was not opened, so the two could differ, and the pages read do not say whether an Atlas key needs a payment method. Check before you start. |
| **B. Local (`sentence-transformers`)** | No account, no key. Python 3.10 or newer | No API cost. The model downloads to your machine on first use. The content team did not check the download size or speed, so use a connection where a large download is acceptable. |

No Anthropic API key is needed for this topic.

Both routes teach the same thing. The code for route B is a sketch assembled from single lines of the Sentence Transformers quickstart, which the content team could not read in full. If a route B line fails, open the quickstart listed in `resources.md`.

---

## Step 0 — Setup

**Do this**

1. Check your Python version.

   ```bash
   python3 --version
   ```

   Route A needs Python 3.9 or later (and below 3.15). Route B needs Python 3.10 or later.

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the packages for your route.

   Route A:

   ```bash
   pip install -U voyageai numpy
   ```

   Route B:

   ```bash
   pip install -U sentence-transformers numpy
   ```

4. **Route A only.** Create the key: in a MongoDB Atlas project choose "AI Model APIs", then "Create model API key". Set it in your shell, the way you learned in topic 1.6:

   ```bash
   export VOYAGE_API_KEY="<your model API key>"
   ```

   Type this in the terminal only. Do not write the key into any file in this folder, and do not paste it into code.

5. **Route A only.** Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('VOYAGE_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version that fits your route, an install that finishes without errors, and on route A `key set`.

**Why:** `voyageai.Client()` reads `VOYAGE_API_KEY` from the environment, so nothing in this lab needs the key in a file. A key from Atlas needs `voyageai` version 0.3.7 or later. The `-U` in the install command gives you the latest version.

**Model IDs.** Route A uses `voyage-4`. Route B uses `Qwen/Qwen3-Embedding-0.6B`. Model IDs change. If the service says a model is unknown, pick a current ID from the docs in `resources.md` and change the `MODEL` line.

---

## Step 1 — Rank four hand-made vectors (free)

**Do this.** Before you type any code, work out on paper the dot product of `[1.0, 0.0]` with each of these four vectors: `[1.0, 0.0]`, `[0.6, 0.8]`, `[0.0, 1.0]`, `[-1.0, 0.0]`. Write the four numbers down.

Then create `vecmath.py` with one function:

```python
def dot(a, b):
    return sum(x * y for x, y in zip(a, b))
```

And create `handmade.py`:

```python
from vecmath import dot

query = [1.0, 0.0]
texts = {
    "same direction": [1.0, 0.0],
    "close": [0.6, 0.8],
    "unrelated": [0.0, 1.0],
    "opposite": [-1.0, 0.0],
}

ranked = sorted(texts.items(), key=lambda item: dot(query, item[1]), reverse=True)
for name, vector in ranked:
    print(f"{dot(query, vector):+.1f}  {name}")
```

Run it:

```bash
python handmade.py
```

**You should see:**

```text
+1.0  same direction
+0.6  close
+0.0  unrelated
-1.0  opposite
```

The four numbers should match what you wrote on paper.

**Why:** the dot product multiplies matching components and adds the results. For "close" that is `1.0 * 0.6 + 0.0 * 0.8 = 0.6`. `sorted(..., reverse=True)` is the whole ranking step: highest score first. These vectors are made up by hand. No model produced them. They stand in for embeddings so that you can check the arithmetic.

---

## Step 2 — Three measures, and what normalizing does (free)

**Do this.** Add four functions to `vecmath.py`, so that the file is:

```python
import math


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def length(a):
    return math.sqrt(dot(a, a))


def cosine(a, b):
    return dot(a, b) / (length(a) * length(b))


def euclidean(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def normalize(a):
    size = length(a)
    return [x / size for x in a]
```

A note on `length`. The lesson describes length as how long the arrow is. To compute it, square each component, add the squares, and take the square root. For `[0.6, 0.8]` that is the square root of `0.36 + 0.64`, which is 1. This is basic geometry written by the content team. It is not from a source in `resources.md`.

Create `metrics.py`:

```python
from vecmath import cosine, dot, euclidean, length, normalize

query = [1.0, 0.0]
texts = {
    "same direction": [1.0, 0.0],
    "close": [0.6, 0.8],
    "unrelated": [0.0, 1.0],
    "opposite": [-1.0, 0.0],
    "long": [3.0, 4.0],
}

print("name            length     dot  cosine  euclidean")
for name, v in texts.items():
    print(f"{name:<15} {length(v):6.4f} {dot(query, v):+7.4f} {cosine(query, v):+7.4f} {euclidean(query, v):10.4f}")

print("long, normalized:", normalize(texts["long"]))
```

Run it:

```bash
python metrics.py
```

**You should see** these values (the column spacing may differ):

| name | length | dot | cosine | euclidean |
|---|---|---|---|---|
| same direction | 1.0000 | +1.0000 | +1.0000 | 0.0000 |
| close | 1.0000 | +0.6000 | +0.6000 | 0.8944 |
| unrelated | 1.0000 | +0.0000 | +0.0000 | 1.4142 |
| opposite | 1.0000 | -1.0000 | -1.0000 | 2.0000 |
| long | 5.0000 | +3.0000 | +0.6000 | 4.4721 |

The last line prints `[0.6, 0.8]`.

**Why:** look at the first four rows. Each vector has length 1, so the cosine divides the dot product by 1 times 1. The dot and cosine columns are the same. This is why the docs say that for Voyage embeddings, which are normalized to length 1, dot product and cosine similarity are the same.

Now read the Euclidean column for those four rows from smallest to largest: same direction, close, unrelated, opposite. It is the same order as the cosine column from largest to smallest. For normalized vectors the two measures give identical rankings. But the direction is reversed: with Euclidean distance a **smaller** number is closer.

Now look at "long". It points in exactly the same direction as "close", but it is 5 times longer. The three measures disagree about it:

- The dot product says it is the best match of all (3.0 is higher than 1.0).
- The cosine says it ties with "close" (0.6), because cosine looks at direction only.
- The Euclidean distance says it is the farthest (4.4721).

After `normalize`, "long" becomes `[0.6, 0.8]`, which is "close". Its direction did not change. This is why the advice for semantic search is "normalize and use dot product".

---

## Step 3 — Embed real sentences and look at the vectors

From here on, steps cost a little on route A.

**Do this.** Create `embedder.py` for your route. The rest of the lab uses only the two functions `embed` and `score`, so the later steps are the same on both routes.

Route A:

```python
import numpy as np
import voyageai

MODEL = "voyage-4"
vo = voyageai.Client()  # reads VOYAGE_API_KEY from the environment


def embed(texts, role):
    """texts is a list of strings. role is "document" or "query"."""
    return vo.embed(texts, model=MODEL, input_type=role).embeddings


def score(query_vec, doc_vecs):
    # Voyage AI embeddings are normalized to length 1, so dot-product
    # and cosine similarity are the same.
    return [float(s) for s in np.dot(doc_vecs, query_vec)]
```

Route B:

```python
import numpy as np
from sentence_transformers import SentenceTransformer

MODEL = "Qwen/Qwen3-Embedding-0.6B"
model = SentenceTransformer(MODEL)  # downloads the model on first use


def embed(texts, role):
    """texts is a list of strings. role is "document" or "query"."""
    if role == "query":
        return [model.encode_query(text) for text in texts]
    if role == "document":
        return model.encode_document(texts)
    raise ValueError(f"role must be 'document' or 'query', got {role!r}")


def score(query_vec, doc_vecs):
    scores = model.similarity(
        np.asarray(query_vec, dtype=np.float32),
        np.asarray(doc_vecs, dtype=np.float32),
    )[0]
    return [float(s) for s in scores]
```

Then create `rank.py`:

```python
import numpy as np

from embedder import MODEL, embed, score
from vecmath import dot, length, normalize

documents = [
    "The Mediterranean diet emphasizes fish, olive oil, and vegetables, believed to reduce chronic diseases.",
    "Photosynthesis in plants converts light energy into glucose and produces essential oxygen.",
    "20th-century innovations, from radios to smartphones, centered on electronic advancements.",
    "Rivers provide water, irrigation, and habitat for aquatic species, vital for ecosystems.",
    "Apple's conference call to discuss fourth fiscal quarter results and business updates is scheduled for Thursday, November 2, 2023 at 2:00 p.m. PT / 5:00 p.m. ET.",
    "Shakespeare's works, like 'Hamlet' and 'A Midsummer Night's Dream,' endure in literature.",
]
query = "When is Apple's conference call scheduled?"

doc_vecs = embed(documents, "document")
query_vec = embed([query], "query")[0]

print("model:", MODEL)
print("document vectors:", len(doc_vecs))
print("dimensions:", len(doc_vecs[0]), "and", len(query_vec))
print("first 5 numbers:", [round(float(x), 4) for x in doc_vecs[0][:5]])
print("length of the first document vector:", round(float(length(doc_vecs[0])), 4))
```

Run it:

```bash
python rank.py
```

On route B the first run takes longer, because the model downloads.

**You should see**

- `document vectors: 6`. One vector per text.
- Two dimensions that are equal to each other. On route A both are `1024`. On route B, the Sentence Transformers quickstart reports a dimension of 1024 for this model; check your own run.
- Five small decimal numbers. They mean nothing to a person on their own.
- On route A, a length of `1.0`. On route B, read the value and write it down. The model card's Transformers example L2-normalizes (lesson 3.8). Whether the Sentence Transformers route also normalizes is not recorded, so read the length from your run.

**Why:** an embedding model does not write text. You give it text and it gives you a list of numbers. `embed` takes a list and returns a list, which is why the query goes in as `[query]` and comes out with `[0]`. The documents get the role `"document"` and the question gets the role `"query"`. On route A the service puts a different short instruction in front of the text for each role before it embeds it. On route B, `encode_document` and `encode_query` are the local version of the same two roles.

The length of 1 on route A is the fact that lets you use the quick dot product in `score`. On route B, `score` uses the library's own `model.similarity`, as the Sentence Transformers quickstart does.

---

## Step 4 — Rank, and print every score

**Do this.** Add this to the end of `rank.py` and run it again.

```python
scores = score(query_vec, doc_vecs)
ranked = sorted(zip(scores, documents), reverse=True)

print()
print("Query:", query)
previous = None
for position, (s, text) in enumerate(ranked, start=1):
    gap = "" if previous is None else f"   gap above: {previous - s:.4f}"
    print(f"{position}. {s:.4f}  {text[:60]}{gap}")
    previous = s
```

**You should see:** the query, then six numbered rows, highest score first. Each row from the second on shows its gap to the row above.

On route A the docs say the best match is the Apple conference call text, so it should be row 1. On route B the brief has no recorded result. If the Apple text is not row 1 on your run, do not change the code to force it. Write down what you got.

The brief does not record the score values, so none are shown here. Copy your six rows into your notes. You need them in step 8.

**Why:** no chat model was called and nothing was "asked". Ranking is arithmetic on numbers you already have: one score per document, then a sort. The official quickstart ends with `np.argmax(similarities)` and prints only the winner. That hides whether it won clearly or barely. Printing every row with its gap is what lets you explain a rank.

Look at your gaps. The gap between row 1 and row 2 is probably much larger than the gaps among the other five rows. Five of the texts have nothing to do with the question, so their scores sit close together, and the order among them means little.

---

## Step 5 — Where embeddings help and where they mislead

**Do this.** Add two texts to the end of the `documents` list in `rank.py`:

```python
    "The iPhone maker will hold its earnings briefing for investors in early November.",
    "Call me when the apple pie is ready, the conference room is scheduled for cleaning.",
```

The first is a **paraphrase**: it is about the same event as the query, and shares no word with it. The second is a **keyword trap**: it shares "call", "when", "apple", "conference" and "scheduled" with the query, and is about something else.

Before you run it, write down a prediction: at which positions will these two texts land, out of eight?

Run it.

**You should see:** `document vectors: 8` and eight ranked rows. The lesson does not predict where the two new texts land, and neither does this lab. Compare your run with your prediction. Write down the position, the score and the gap above for each of the two.

**Why:** this is a measurement. An embedding carries meaning, so a paraphrase with no shared words can still score well. That is the case where embeddings help, and plain word matching would miss it. A text that shares words but not meaning can also score higher than you would like. That is the case where embeddings mislead. One pair of sentences proves nothing general. It shows you how to test your own data, which you do properly in topic 8.6.

Keep both texts in the list for the next steps.

---

## Step 6 — Swap the roles on purpose

The docs say to set `input_type` for all retrieval use cases, and: "Do not omit `input_type` or set `input_type=None`." You are about to break that rule deliberately, only to see what the mistake looks like.

**Do this.** Add this to the end of `rank.py` and run it.

```python
swapped_docs = embed(documents, "query")        # wrong on purpose
swapped_query = embed([query], "document")[0]   # wrong on purpose
swapped = score(swapped_query, swapped_docs)

print()
print("correct  swapped  text")
for right, wrong, text in sorted(zip(scores, swapped, documents), reverse=True):
    print(f"{right:.4f}   {wrong:.4f}   {text[:50]}")
```

**You should see:** no error and no warning. Two columns of scores for the same eight texts. The brief has no measured result, so we cannot say how far the two columns differ on your run. Check two things and write them down: are the numbers different, and is the order of the swapped column the same as the order of the correct column?

**Why:** each role puts a different instruction in front of the text before it is embedded, so the same sentence gives a different vector depending on the role. The code runs either way. Nothing in the output tells you the roles are wrong. Only reading the `embed` calls finds this mistake.

**Route A only, optional.** To see the effect of leaving `input_type` out, add these lines, run once, then delete them:

```python
from embedder import vo

plain_docs = vo.embed(documents, model=MODEL).embeddings        # wrong on purpose
plain_query = vo.embed([query], model=MODEL).embeddings[0]      # wrong on purpose
print("no input_type:", [round(s, 4) for s in score(plain_query, plain_docs)])
print("correct:      ", [round(s, 4) for s in scores])
```

If the package refuses the call, that is a result too. Note it and move on.

**Then delete** everything you added in this step. It doubles the cost of each run on route A.

---

## Step 7 — Mismatched dimensions, and shortening without normalizing

**Do this.** Add this to the end of `rank.py` and run it.

```python
k = len(query_vec) // 4
short_query = query_vec[:k]
print()
print("full dimension:", len(query_vec), " short dimension:", k)

print("hand-written dot, mismatched:", round(float(dot(short_query, doc_vecs[0])), 4))
try:
    np.dot(doc_vecs, short_query)
except ValueError as exc:
    print("np.dot refused:", exc)
```

**You should see:** on route A, `full dimension: 1024  short dimension: 256`. Then a number from the hand-written `dot`, with no error. Then a line starting `np.dot refused:` with a message about shapes that do not fit.

**Why:** the query vector now has a quarter of the numbers that the document vectors have. They are no longer comparable. `np.dot` notices and raises an error. Your own `dot` from step 1 does not: `zip` stops at the end of the shorter list, so it returns a number that looks like a score and means nothing. A silent wrong number is worse than a crash. This is the mistake of comparing vectors of different dimensions. The same applies to vectors from unrelated models, even when the dimensions happen to match. (Voyage documents that the voyage-4 models share an embedding space, but as a safe default use one model for documents and queries.)

**Do this next.** Add this and run again.

```python
short_docs = [vec[:k] for vec in doc_vecs]
print("length of a full vector:   ", round(float(length(doc_vecs[0])), 4))
print("length of a short vector:  ", round(float(length(short_docs[0])), 4))

fixed_docs = [normalize(vec) for vec in short_docs]
fixed_query = normalize(short_query)
print("length after normalizing:  ", round(float(length(fixed_docs[0])), 4))

raw = [float(dot(short_query, vec)) for vec in short_docs]
fixed = [float(dot(fixed_query, vec)) for vec in fixed_docs]
print("normalized  raw     text")
for f, r, text in sorted(zip(fixed, raw, documents), reverse=True):
    print(f"{f:.4f}      {r:.4f}  {text[:50]}")
```

**You should see:** the short vector's length is smaller than the full vector's length. On route A that is a number below 1. After normalizing, the length is `1.0`. In the table, the raw column is not the same as the normalized column. Check whether sorting by the raw column would give a different order from the one printed.

**Why:** cutting numbers off a vector makes it shorter, so it no longer has length 1. From step 2 you know that the dot product equals the cosine only when both lengths are 1. So after cutting, the raw dot product is no longer cosine similarity, and each document has lost a different amount of length. The docs give the fix: keep the leading dimensions and normalize again. On route A you can also ask the API for the shorter size directly with `output_dimension`.

On route B this step is practice in the arithmetic only. The brief does not record whether shortened vectors from this model stay useful.

**Then delete** everything you added in this step.

---

## Step 8 — Explain one rank in writing

**Do this.** Run `rank.py` once more to get the clean eight-row table. Pick the keyword-trap text from step 5. In your notes, write an explanation of why it ranked where it did. Use the three parts from lesson section 3.7:

1. **The full table.** Paste the query and all eight rows.
2. **The gap.** Give the gap to the row above and the gap to the row below. Say if each one is a clear separation or close to a tie.
3. **The meaning overlap.** Say in words what meaning the text shares with the query and what it does not. Begin this part with "My reading:".

**You should see** an explanation that passes these checks:

- [ ] It quotes actual scores from your run, not rounded impressions.
- [ ] It names both neighbours and both gaps.
- [ ] It never says the text ranked there "because it contains the word ...".
- [ ] The meaning part is marked as your reading, not as something the model reported.

**Why:** an embedding score cannot be broken down word by word. There is no line in the output that says which word caused the score. You can show the score, the gap and your reading. You cannot prove a keyword reason, even for a text that was built to share keywords.

---

## Step 9 (optional, route A only) — The same call as raw HTTP

This step costs a few tokens.

**Do this.** Run this in the terminal. It is the kind of request you wrote by hand in topic 1.5.

```bash
curl -s https://ai.mongodb.com/v1/embeddings \
  -H "Authorization: Bearer $VOYAGE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input": ["Rivers provide water."], "model": "voyage-4", "input_type": "document"}' \
  | python -c "import json,sys; d=json.load(sys.stdin); print('items:', len(d['data'])); print('index:', d['data'][0]['index']); print('dimension:', len(d['data'][0]['embedding'])); print('total_tokens:', d['usage']['total_tokens'])"
```

Do not add `-v` to this command. It prints the request headers, and the `Authorization` header holds your key.

**You should see:** `items: 1`, `index: 0`, `dimension: 1024`, and a small number for `total_tokens`. If Python reports a `KeyError`, the service returned an error body. Run the `curl` part alone, without the `| python ...` part, and read the JSON.

**Why:** the `voyageai` package makes this HTTP call for you. The response has one item per input text: `data[i].embedding` is the vector and `data[i].index` says which input it belongs to. `usage.total_tokens` is what you are billed on, and it is the number to log per call. It links to topic 1.8: the service counts tokens, not characters or sentences.

---

## Part 2 (added 2026-11, deepening) — limits, thresholds, evaluation and sparse vectors

Steps 10 to 14 run **offline, free, on the standard library only**. They use made-up numbers and stand-ins for the real service, so that you can check every output by hand. The made-up numbers show a mechanism. They are not measurements of any real model. Steps 15 and 16 are optional and use a real model. Run steps 10 to 14 in the same `work/` folder, so that `from vecmath import dot` works (the full `vecmath.py` from step 2).

---

## Step 10 (added 2026-11, deepening) — Scores are not calibrated, so a fixed cutoff does not move between models

**Do this.** Create `threshold.py`:

```python
from vecmath import dot

MODELS = {
    "model-x": {"q": [1.0, 0.0], "A": [0.8, 0.6], "B": [0.6, 0.8], "C": [0.0, 1.0]},
    "model-y": {"q": [0.96, 0.28], "A": [0.8, 0.6], "B": [0.6, 0.8], "C": [0.28, 0.96]},
}
RELEVANT = {"A"}  # your labels: only text A answers the question

for name, vecs in MODELS.items():
    scores = {d: dot(vecs["q"], vecs[d]) for d in "ABC"}
    ranked = sorted(scores, key=scores.get, reverse=True)
    kept = [d for d in ranked if scores[d] > 0.7]
    lowest_relevant = min(scores[d] for d in RELEVANT)
    highest_irrelevant = max(scores[d] for d in scores if d not in RELEVANT)
    cutoff = (lowest_relevant + highest_irrelevant) / 2
    print(name, [f"{d}={scores[d]:.4f}" for d in ranked], "kept at 0.7:", kept,
          f"calibrated cutoff: {cutoff:.3f}")
```

Run it: `python threshold.py`

**You should see:**

```text
model-x ['A=0.8000', 'B=0.6000', 'C=0.0000'] kept at 0.7: ['A'] calibrated cutoff: 0.700
model-y ['A=0.9360', 'B=0.8000', 'C=0.5376'] kept at 0.7: ['A', 'B'] calibrated cutoff: 0.868
```

**Why:** both "models" put the texts in the same order, A then B then C. But their scores sit on different scales, so the same cutoff of 0.7 keeps one text for model-x and two for model-y. The calibrated cutoff (halfway between the lowest relevant score and the highest irrelevant one on your labelled pairs) is different for each model: 0.700 and 0.868. This is the lesson's section 3.11 advice: do not hard-code a cutoff like 0.7, and calibrate per model on your own labelled pairs. Ranks travel between models better than raw scores do. Honest limit: the numbers here are invented to show the effect. The lesson found no official page that says cutoffs are not portable, so this is team advice, not a documented fact.

---

## Step 11 (added 2026-11, deepening) — Silent truncation, with a stand-in for the model

**Do this.** Create `truncate.py`. The stand-in counts words as "tokens" and its "vector" is the set of tokens it kept. Real Voyage tokens are not words (the lesson gives about 5 characters per token), so this shows the mechanism only.

```python
CONTEXT = 8  # stand-in for the model's context length


def fake_embed(text, truncation=True):
    tokens = text.split()
    if len(tokens) > CONTEXT:
        if not truncation:
            raise ValueError(
                f"text has {len(tokens)} tokens, context length is {CONTEXT}. Chunk it first."
            )
        tokens = tokens[:CONTEXT]
    return set(tokens)


manual = ("Tallybook exports notes as CSV files. Invoices are emailed monthly. "
          "Refunds take five days.")
print("tokens:", len(manual.split()), " context:", CONTEXT)

kept = fake_embed(manual)
print("kept:", len(kept), "distinct tokens")
print("'CSV' kept:", "CSV" in kept)
print("'Refunds' kept:", "Refunds" in kept)

try:
    fake_embed(manual, truncation=False)
except ValueError as exc:
    print("truncation=False ->", exc)

words = manual.split()
chunks = [" ".join(words[i:i + CONTEXT]) for i in range(0, len(words), CONTEXT)]
print("chunks:", len(chunks))
print("'Refunds' in some chunk:", any("Refunds" in fake_embed(c) for c in chunks))
```

Run it: `python truncate.py`

**You should see:**

```text
tokens: 14  context: 8
kept: 8 distinct tokens
'CSV' kept: True
'Refunds' kept: False
truncation=False -> text has 14 tokens, context length is 8. Chunk it first.
chunks: 2
'Refunds' in some chunk: True
```

**Why:** with the default `truncation=True` the text is cut at the context length. Nothing fails and nothing warns, so the end of the text is simply not in its vector, and a search for the refund sentence cannot find it. With `truncation=False` the same input raises an error, which is why the lesson says to use it in tests. Splitting into chunks keeps every sentence inside some vector. That is a naive fixed window, shown only to make the point. Proper chunking is topic 8.5.

---

## Step 12 (added 2026-11, deepening) — Batching, backoff on 429, and the cost arithmetic

**Do this.** Create `batching.py`. `FakeClient` stands in for the hosted service: it refuses the first two requests with a rate-limit error, then works. The wait is modelled on the docs' "exponential backoff with jitter" (wait longer after each failure, with a random part). It is not the tenacity code from the lesson, and it does not really sleep.

```python
import math
import random


class RateLimitError(Exception):
    pass


class FakeClient:
    def __init__(self, fail_first):
        self.fail_first = fail_first
        self.attempts = 0
        self.ok_requests = 0
        self.texts_embedded = 0

    def embed(self, texts):
        self.attempts += 1
        if self.attempts <= self.fail_first:
            raise RateLimitError("429 Too Many Requests (simulated)")
        self.ok_requests += 1
        self.texts_embedded += len(texts)
        return [[1.0, 0.0] for _ in texts]


def embed_with_backoff(client, batch, caps, max_attempts=6):
    for attempt in range(max_attempts):
        try:
            return client.embed(batch)
        except RateLimitError:
            if attempt == max_attempts - 1:
                raise
            cap = min(60, 2 ** attempt)
            caps.append(cap)
            wait = random.uniform(0, cap)  # real code would call time.sleep(wait) here


texts = [f"text {i}" for i in range(300)]
client = FakeClient(fail_first=2)
caps = []
vectors = []
batches = [texts[i:i + 128] for i in range(0, len(texts), 128)]
for batch in batches:
    vectors.extend(embed_with_backoff(client, batch, caps))

print("batches:", len(batches), "sizes:", [len(b) for b in batches])
print("attempts:", client.attempts, "(2 were rate limited)")
print("ok requests:", client.ok_requests, "texts embedded:", client.texts_embedded)
print("wait caps in seconds:", caps)
print("vectors:", len(vectors))

tokens = 50_000 * 300
price = 0.06  # voyage-4, dollars per million tokens, from the lesson; re-check
print("tokens:", tokens)
print(f"cost: ${tokens / 1_000_000 * price:.2f}")
print("min requests (1,000 text cap):", math.ceil(50_000 / 1_000))
print("min requests (320K token cap):", math.ceil(tokens / 320_000))
print("requests at batch size 128:", math.ceil(50_000 / 128))
```

Run it: `python batching.py`

**You should see:**

```text
batches: 3 sizes: [128, 128, 44]
attempts: 5 (2 were rate limited)
ok requests: 3 texts embedded: 300
wait caps in seconds: [1, 2]
vectors: 300
tokens: 15000000
cost: $0.90
min requests (1,000 text cap): 50
min requests (320K token cap): 47
requests at batch size 128: 391
```

**Why:** 300 texts at 128 per request is 3 requests (128, 128, 44). The first request fails twice, so there are 5 attempts, 3 of them successful. The caps double after each failure (1 then 2 seconds); the real wait is a random number up to the cap, so that many clients do not retry at the same moment. Only a rate-limit error is retried. Any other error would be a bug, and retrying it hides it. The cost line is the lesson's arithmetic (tokens divided by a million, times the price): 50,000 chunks of 300 tokens is 15 million tokens, $0.90 at $0.06, inside the 200 million free tokens. A request may carry at most 1,000 texts and (for `voyage-4`) 320K tokens. Here the text cap is the tighter limit: 50 requests, not 47. Batch size 128, which the docs' examples use, means 391 requests. That is far under the 2,000 requests per minute of Tier 1, so for this job the token rate is the limit that matters: 15 million tokens at 8 million tokens per minute is at least about 1.9 minutes (our arithmetic from the lesson's numbers).

---

## Step 13 (added 2026-11, deepening) — A toy sparse vector, and a failure that both kinds share

**Do this.** Create `sparse_toy.py`. This is a toy bag of words: one dimension per word, weight 1. It is **not** SPLADE, which learns its weights. It only shows the one property the lesson names for sparse vectors: each non-zero dimension is a specific token, so you can list which tokens produced a score.

```python
def sparse(text):
    return {token: 1.0 for token in text.lower().split()}


def sparse_dot(a, b):
    shared = sorted(token for token in a if token in b)
    return sum(a[t] * b[t] for t in shared), shared


query = sparse("apple conference call scheduled")
docs = {
    "trap": "call me when the apple pie is ready conference room scheduled for cleaning",
    "earnings": "apple holds its earnings call on thursday",
    "paraphrase": "the iphone maker will hold its earnings briefing for investors",
}
rows = []
for name, text in docs.items():
    score, shared = sparse_dot(query, sparse(text))
    rows.append((score, name, shared))
for score, name, shared in sorted(rows, key=lambda row: row[0], reverse=True):
    print(f"{score:.1f}  {name:<10} {shared}")

print()
negation_query = sparse("are refunds available")
for text in ("refunds are available", "refunds are not available"):
    print(sparse_dot(negation_query, sparse(text))[0], text)
```

Run it: `python sparse_toy.py`

**You should see:**

```text
4.0  trap       ['apple', 'call', 'conference', 'scheduled']
2.0  earnings   ['apple', 'call']
0.0  paraphrase []

3.0 refunds are available
3.0 refunds are not available
```

**Why:** the sparse score can be explained word by word: the list shows exactly which tokens matched. That is the lesson's point that sparse vectors are "often more interpretable". The same property is the weakness. The keyword trap wins with 4.0, and the paraphrase, which is about the right event, gets 0.0, because exact words are all this toy sees. A dense embedding (steps 3 to 5) is the other way round: it can place the paraphrase well but cannot show you a token list. The two are described as complementary, and topic 8.7 combines them. The last two lines show a failure that the toy cannot see at all: "available" and "not available" tie. The lesson reports that most dense retrieval models also do not consider negation (the NevIR benchmark, read from the abstract only). The toy does not prove anything about dense models. It shows what the test looks like, so that you can build one for your own data.

---

## Step 14 (added 2026-11, deepening) — Choosing a model by hit rate at k on your own questions

**Do this.** Create `hitrate.py`. Two made-up models rank the same four documents for four questions. The right document for question `qN` is `dN`. Real models would also produce different document vectors. They are shared here only to keep the numbers small.

```python
from vecmath import dot

DOCS = {"d1": [1.0, 0.0], "d2": [0.0, 1.0], "d3": [-1.0, 0.0], "d4": [0.0, -1.0]}
QUESTIONS = ["q1", "q2", "q3", "q4"]
QUERY_VECS = {
    "model-m1": {"q1": [0.8, 0.6], "q2": [0.6, 0.8], "q3": [-0.6, 0.8], "q4": [0.8, 0.6]},
    "model-m2": {"q1": [1.0, 0.0], "q2": [0.8, 0.6], "q3": [-0.6, 0.8], "q4": [0.0, -1.0]},
}


def rank_of_right(query_vec, right):
    scores = {d: dot(query_vec, v) for d, v in DOCS.items()}
    order = sorted(scores, key=scores.get, reverse=True)
    return order.index(right) + 1


def hit_rate(ranks, k):
    return sum(1 for r in ranks if r <= k) / len(ranks)


for model, queries in QUERY_VECS.items():
    ranks = [rank_of_right(queries[q], "d" + q[1:]) for q in QUESTIONS]
    print(f"{model} ranks={ranks} hit@1={hit_rate(ranks, 1):.2f} hit@2={hit_rate(ranks, 2):.2f}")
```

Run it: `python hitrate.py`

**You should see:**

```text
model-m1 ranks=[1, 1, 2, 3] hit@1=0.50 hit@2=0.75
model-m2 ranks=[1, 2, 2, 1] hit@1=0.50 hit@2=1.00
```

**Why:** hit rate at k is the share of questions where the right text is in the top k. At k = 1 the two models tie at 0.50. At k = 2 model-m2 wins, 1.00 against 0.75. So the answer depends on k, and k should be the number of texts you really pass on to the next stage. Four questions is far too few. The lesson's team advice is 20 to 50 real question and answer pairs from your own data, with MTEB used only to shortlist two or three models (MTEB itself found that no method wins on every task). Write down which model you would pick for k = 3 and say why you cannot tell from this table alone.

---

## Step 15 (added 2026-11, deepening), optional, route B — What the query prompt does on your data

This step downloads the model from step 3, with no API cost.

**Do this.** Create `prompt_check.py`. It is lesson Example 5 with the second document shortened:

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")
queries = ["What is the capital of China?", "Explain gravity"]
documents = [
    "The capital of China is Beijing.",
    "Gravity is a force that attracts two bodies towards each other.",
]
with_prompt = model.encode(queries, prompt_name="query")
without = model.encode(queries)
docs = model.encode(documents)
print(model.similarity(with_prompt, docs))
print(model.similarity(without, docs))
```

**You should see:** two 2 by 2 tables of scores. The numbers are not recorded in the lesson, so none are shown. The model card says that leaving out the query prompt lowers retrieval performance by about 1% to 5% in most retrieval scenarios (the vendor's own figure). On two easy sentences the two tables may be almost the same. Note whether the diagonal (each query against its own document) is higher than the off-diagonal cells in both tables. If an error says `KeyError: 'qwen3'`, upgrade `transformers` (the model card asks for 4.51.0 or later).

**Why:** the prompt tells an asymmetric-search model that this text is a question. It is the local counterpart of Voyage's `input_type`. If a model was not trained with prompts, `encode`, `encode_query` and `encode_document` return identical embeddings, so nothing is lost by using the right method.

---

## Step 16 (added 2026-11, deepening), optional, route A — Count tokens, then see truncation fail loudly

This step sends one long text to the service. At the lesson's price, 40,000 tokens is about $0.0024 (our arithmetic). The pages read do not say whether a truncated text is billed for its cut or full length, so treat this as "at most a fraction of a cent".

**Do this.** Create `count_check.py`:

```python
from embedder import MODEL, vo

long_text = "word " * 40000
print("tokens:", vo.count_tokens([long_text], model=MODEL))

try:
    vo.embed([long_text], model=MODEL, input_type="document", truncation=False)
except Exception as exc:
    print("truncation=False raised:", type(exc).__name__)
```

**You should see:** a token count that is probably above 32,000 (the context length of `voyage-4`), then a line that names an exception class. The lesson does not name that class, so read it from your output. If the count is 32,000 or less, make the text longer and run again. The lesson does not say if `count_tokens` is a local computation or a network call, so note which it seems to be (does it work with the network off?). Do not run the same text through the default `truncation=True` in a loop. It is the call that hides the problem.

**Why:** `count_tokens` with the `model` argument tells you before you spend whether a text fits. `truncation=False` turns the silent cut into an error you can catch.

---

## Finish

1. Keep `vecmath.py`, `embedder.py` and `rank.py`. Topic 8.4 builds on embedded documents. The `threshold.py`, `truncate.py`, `batching.py`, `sparse_toy.py` and `hitrate.py` files are small enough to throw away, but the ideas go into exercise part B.
2. Every run of `rank.py` embeds the documents again. On route A each run is billed. The exercise fixes that with a cache.
3. Leave the virtual environment with `deactivate` when you stop for the day.
4. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] Four dot products that match your working on paper.
- [ ] Dot product and cosine equal for vectors of length 1, and different for a longer vector.
- [ ] Euclidean distance giving the same ranking in the reverse direction.
- [ ] A real embedding: its dimension and its length.
- [ ] A full ranked table with a gap per row.
- [ ] Where a paraphrase and a keyword trap landed, against your prediction.
- [ ] Swapped roles running without any error.
- [ ] `np.dot` refusing mismatched dimensions, and a `zip`-based dot product silently accepting them.
- [ ] A shortened vector with a length below the original, and 1.0 again after normalizing.
- [ ] A written explanation of one rank with no keyword claim.
- [ ] (added 2026-11, deepening) The same cutoff keeping different texts for two models, and two different calibrated cutoffs.
- [ ] A text cut silently at the context length, then an error with `truncation=False`.
- [ ] A batch that was retried after a simulated 429, and the cost and request arithmetic for 50,000 chunks.
- [ ] A token list that explains a sparse score, and a paraphrase that the sparse toy misses.
- [ ] Two models that tie at hit@1 and differ at hit@2.
