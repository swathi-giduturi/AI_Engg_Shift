Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the FAQ ranker

### A.1 Reference `faq_ranker.py`

```python
"""FAQ ranker with a disk cache. Learning prototype, not production."""
import json
import math
import os
import sys

FAQ = [
    "Exports are available as CSV files and include all notes created in the selected date range.",
    "Invoices are emailed on the first day of each month to the billing contact.",
    "To reset your password, open Settings, choose Security, and select Reset password.",
    "The mobile app works offline and syncs your changes when the device reconnects.",
    "To change the billing contact, an account owner must edit it under Billing settings.",
    "If you are locked out after five failed sign-in attempts, wait 15 minutes and try again.",
]

TIE_GAP = 0.05  # a gap smaller than this is reported as "close to a tie"


def dot(a, b):
    if len(a) != len(b):
        raise ValueError(
            f"Cannot compare vectors of different dimensions: {len(a)} and {len(b)}. "
            "Embed the documents and the question with the same model and dimension."
        )
    return sum(x * y for x, y in zip(a, b))


def normalize(vec):
    values = [float(x) for x in vec]
    size = math.sqrt(sum(x * x for x in values))
    if size == 0:
        raise ValueError(
            "Cannot normalize a vector of length 0, because it has no direction. "
            "Check the text that produced it."
        )
    return [x / size for x in values]


def rank(query_vec, doc_vecs, texts):
    if len(doc_vecs) != len(texts):
        raise ValueError(
            f"Got {len(doc_vecs)} vectors for {len(texts)} texts. "
            "There must be exactly one vector per text, in the same order."
        )
    scored = [(float(dot(query_vec, vec)), index) for index, vec in enumerate(doc_vecs)]
    scored.sort(key=lambda pair: (-pair[0], pair[1]))  # highest score first

    ranked = []
    previous = None
    for position, (score, index) in enumerate(scored, start=1):
        ranked.append({
            "position": position,
            "score": score,
            "gap_above": None if previous is None else previous - score,
            "text": texts[index],
        })
        previous = score
    return ranked


def load_or_embed(texts, embedder, cache_path):
    texts = list(texts)
    if os.path.exists(cache_path):
        try:
            with open(cache_path, encoding="utf-8") as handle:
                cached = json.load(handle)
        except (OSError, ValueError):  # unreadable file, or not JSON
            cached = None
        if (isinstance(cached, dict)
                and cached.get("model_id") == embedder.model_id
                and cached.get("texts") == texts
                and isinstance(cached.get("vectors"), list)
                and len(cached["vectors"]) == len(texts)):
            print(f"cache: used ({embedder.model_id})")
            return cached["vectors"]

    vectors = [normalize(vec) for vec in embedder.embed(texts, "document")]
    with open(cache_path, "w", encoding="utf-8") as handle:
        json.dump({"model_id": embedder.model_id, "texts": texts, "vectors": vectors}, handle)
    print(f"cache: not used, embedded {len(texts)} documents with {embedder.model_id}")
    return vectors


def search(question, texts, embedder, cache_path):
    if not isinstance(question, str) or not question.strip():
        raise ValueError("The question is empty. Pass a question with at least one word.")
    doc_vecs = load_or_embed(texts, embedder, cache_path)
    query_vec = normalize(embedder.embed([question], "query")[0])
    return rank(query_vec, doc_vecs, texts)


def explain(ranked, position):
    if (not isinstance(position, int) or isinstance(position, bool)
            or not 1 <= position <= len(ranked)):
        raise ValueError(
            f"position must be a whole number from 1 to {len(ranked)}, got {position!r}."
        )
    row = ranked[position - 1]
    gap_above = row["gap_above"]
    gap_below = ranked[position]["gap_above"] if position < len(ranked) else None

    gaps = [gap for gap in (gap_above, gap_below) if gap is not None]
    verdict = "close to a tie" if any(gap < TIE_GAP for gap in gaps) else "clearly separated"

    return "\n".join([
        f"Position {position} of {len(ranked)}: {row['text']}",
        f"Score: {row['score']:.4f}",
        "Gap to the text above: "
        + ("none (top of the list)" if gap_above is None else f"{gap_above:.4f}"),
        "Gap to the text below: "
        + ("none (bottom of the list)" if gap_below is None else f"{gap_below:.4f}"),
        f"Verdict: {verdict} (a gap under {TIE_GAP} counts as near)",
        "Meaning overlap: the scores do not show it. Write your own reading.",
    ])


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python faq_ranker.py "your question"')
    from real_embedder import make_embedder

    rows = search(sys.argv[1], FAQ, make_embedder(), "faq_cache.json")
    print("Query:", sys.argv[1])
    for row in rows:
        gap = "" if row["gap_above"] is None else f"   gap above: {row['gap_above']:.4f}"
        print(f"{row['position']}. {row['score']:.4f}  {row['text'][:60]}{gap}")
    print()
    print(explain(rows, 1))
```

One detail to notice: the error text in `normalize` contains the word "because". That is fine. The rule in R7 is about the string that `explain` returns.

### A.2 Reference `real_embedder.py`

Write only the class for your route. Both are shown here.

```python
"""Real embedders for faq_ranker.py. Learning prototype, not production."""
import os


class VoyageEmbedder:
    model_id = "voyage-4"

    def __init__(self):
        if not os.environ.get("VOYAGE_API_KEY"):
            raise SystemExit(
                "VOYAGE_API_KEY is not set. Set it in your shell and run again."
            )
        import voyageai

        self._client = voyageai.Client()  # reads VOYAGE_API_KEY from the environment

    def embed(self, texts, role):
        return self._client.embed(texts, model=self.model_id, input_type=role).embeddings


class LocalEmbedder:
    model_id = "Qwen/Qwen3-Embedding-0.6B"

    def __init__(self):
        from sentence_transformers import SentenceTransformer

        self._model = SentenceTransformer(self.model_id)

    def embed(self, texts, role):
        if role == "query":
            return [self._model.encode_query(text) for text in texts]
        return self._model.encode_document(texts)


def make_embedder():
    return VoyageEmbedder()  # or LocalEmbedder()
```

The local class is a sketch built from the lines of the Sentence Transformers quickstart that the brief could read. If a line fails, check that page.

### A.3 Expected output of `check_ranker.py`

Every line starts with `PASS`. There are 26 lines: 1a to 1d (4), 2a to 2f (6), 3a to 3h (8), 4a to 4c (3), 5a to 5e (5). Between them you see the `cache: ...` lines printed by `load_or_embed`: `not used` for the first search, `used` for the second, `not used` for 3g and 3h, and so on.

The numbers the checks rely on, so you can verify them by hand. The query vector for Q1 is `[0.96, 0.28, 0.0]`.

| Position | Text (start) | Vector | Score | Gap above |
|---|---|---|---|---|
| 1 | To reset your password | `[1.0, 0.0, 0.0]` | 0.9600 | none |
| 2 | If you are locked out | `[0.8, 0.6, 0.0]` | 0.9360 | 0.0240 |
| 3 | Invoices are emailed | `[0.0, 1.0, 0.0]` | 0.2800 | 0.6560 |
| 4 | To change the billing contact | `[0.0, 0.8, 0.6]` | 0.2240 | 0.0560 |
| 5 | Exports are available | `[0.0, 0.0, 1.0]` | 0.0000 | 0.2240 |
| 6 | The mobile app works offline | `[-0.6, 0.0, 0.8]` | -0.5760 | 0.5760 |

For example, row 2 is `0.8 * 0.96 + 0.6 * 0.28 + 0.0 * 0.0 = 0.768 + 0.168 = 0.936`.

### A.4 An example of the written explanation (check 7)

Your texts and scores will differ. This shows the shape, using the fake numbers above for the question "I forgot my login secret and cannot get in." and the row at position 2.

> **Table.** (all six rows, as above)
>
> **Gap.** The locked-out entry scored 0.9360. It is 0.0240 below the password-reset entry and 0.6560 above the invoices entry. So it is close to a tie with position 1, and clearly separated from everything below it. I would not treat positions 1 and 2 as reliably ordered.
>
> **My reading.** The question is about not being able to sign in. The locked-out entry is about the same situation: being unable to sign in. It does not mention a forgotten password, which the question does. The password-reset entry covers that part. Both entries share meaning with the question, which fits the two scores being nearly equal. This is my reading of the texts. The scores do not tell me which words or ideas produced them.

What makes it honest: real numbers, both neighbours, and a meaning statement marked as a reading. It never says "because it contains the word ...".

### A.5 The reasoning for each decision

**The embedder is passed in.** `search` and `load_or_embed` receive the embedder as an argument. That makes every function testable with hand-made vectors, at no cost and with no network. This is the fake deterministic embedder that the lesson suggests for unit tests. It tests your ranking code, not the model's quality. It also means `faq_ranker.py` never touches the key.

**The role is a parameter, and the two calls use different values.** The documents get `"document"` and the question gets `"query"`. Each role puts a different instruction in front of the text, so the roles are not interchangeable. The fake embedder has vectors only for the right role of each text, so a swapped role fails the checks at once. With a real service a swap gives no error at all.

**`[question]` in, `[0]` out.** `embed` takes a list and returns a list. One question still goes in as a one-item list, and the one vector is taken out with `[0]`.

**`dot` checks the dimensions.** The lesson's four-line `dot` uses `zip`, and `zip` stops at the shorter list. Two vectors of different dimensions would give a number that looks like a score. The length check turns a silent wrong answer into a clear error. The message says what to do: use the same model and dimension for both.

**Everything is normalized before it is stored or scored.** With both lengths at 1, the dot product is the cosine similarity. That is the "normalize and use dot product" advice. Voyage embeddings are already normalized, so on the hosted route this changes almost nothing. The ranker does not rely on that. It works the same for any embedder, which check 4a proves with vectors scaled by 5.

**Vectors are normalized once, before they are cached.** The cache then holds vectors that are ready to score. Only the query vector is normalized at question time.

**`rank` sorts a list of `(score, index)` pairs.** It does not sort `texts` or `doc_vecs` in place, so the caller's lists are unchanged. The sort key is `(-score, index)`: highest score first, and if two scores are exactly equal, the earlier document comes first. Sorting pairs of `(score, text)` with `reverse=True`, as the lesson's example does, is also correct. It breaks an exact tie by the text.

**`gap_above` is stored in each row.** The gap is part of the explanation, so it is computed once, where the order is known. `explain` gets the gap below by reading the next row's `gap_above`.

**The cache stores the model ID and the texts next to the vectors.** A vector belongs to the model that made it. If the model ID changes, the stored vectors cannot be compared with a new query vector, so they are thrown away and made again. The same goes for a changed text list: vector `i` must belong to text `i`. Check 3g and 3h test both.

**A cache that cannot be read is treated as no cache.** A damaged file should cost one re-embedding, not a crash.

**The empty-question check comes first in `search`.** On the hosted route every `embed` call is billed. Rejecting bad input before any call costs nothing. Check 4c confirms that no call was made.

**One `embed` call for all documents.** The lesson's example sends all six texts in one call. One call per text would be six HTTP requests where one is enough.

**`explain` reports numbers and a verdict, and stops there.** An embedding score cannot be broken down word by word. The function can show the score, the two gaps and whether the row is close to a tie. It cannot know why. The last line hands the meaning overlap to a person, who must present it as a reading.

**`TIE_GAP` is a named constant.** The value 0.05 is a choice for this exercise. A named constant in one place can be changed after you look at real scores. Scores from different models are not comparable, so a threshold that suits one model may not suit another.

**The key check is in `VoyageEmbedder.__init__`, and the message names only the variable.** This is topic 1.6: fail clearly when the key is missing, and never print the key. The `voyageai` import is inside the class so that the file still loads on the local route.

**The real embedder is imported inside the `__main__` block.** `check_ranker.py` imports `faq_ranker`. If that import pulled in `voyageai` or `sentence_transformers`, the free offline checks would need those packages, and on the local route would load a model.

### A.6 Known limits of this answer

These are outside this topic, or outside what the brief could verify. Do not fix them now.

- No handling of a failed request or a timeout from the hosted service (topic 1.5 covers the idea; the brief has no facts on this package's error types).
- No check of text size against the model's context length. Splitting long texts is topic 8.5.
- On the local route, the reference way to score is the library's `model.similarity`. This answer normalizes and uses the dot product, which is the cosine similarity. The brief does not record which measure this local model was trained with. If you want to check, compare your scores for one question with `model.similarity` from the lab.
- The cache file holds the document texts in plain form. Here they are synthetic. For real documents, treat the cache file like the documents themselves.
- The cache is one JSON file that is rewritten in full. Topic 8.4 replaces it with a vector database.
- `usage.total_tokens` is not logged. The brief records that field for the raw HTTP response only, not for the Python package.

---

## Part B — Debug task: the shop policy search

### B.1 The four faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The roles are swapped: the policy texts are embedded as `"query"` and the question as `"document"` | The two `input_type=` arguments in `search` | 2 |
| 2 | Euclidean distances are sorted highest first | `sorted(zip(scores, self.documents), reverse=True)`, used for both metrics | 8 |
| 3 | The policy texts are embedded again on every call to `search` | The `doc_embds = self.client.embed(...)` call sits inside `search` | 10 |
| 4 (added 2026-11, deepening) | One hard-coded score cutoff is used for every model | `MIN_SCORE = 0.7` and the `score > MIN_SCORE` test in `relevant` | 12 |

### B.2 Why each symptom appears

**Symptom 1 — the delivery text beats the refund text.** Each role puts a different instruction in front of the text, so a text has one vector as a document and another as a query. The code embeds the four policy texts with the query role and the question with the document role. Every vector in the comparison is the wrong one of its pair. The scores are still valid numbers, so nothing fails. The ranking is just a different ranking. As the lesson says, the code runs without an error, and only reading the two `embed` calls finds it.

In the fake, the vectors were chosen so that the swap changes the winner. With a real service you cannot count on a swap being that visible. That is the reason to check the roles by reading, not by looking at results.

**Symptom 2 — the worst match is shown first.** For dot product and cosine, a higher score is closer. For Euclidean distance, a smaller number is closer. The code computes distances correctly and then sorts them with `reverse=True`, the direction that is right only for the dot product. So the text with the largest distance, the farthest one, is printed first.

**Symptom 3 — six requests and fifteen texts.** `search` embeds the four policy texts every time it is called, then embeds the question. Three questions give 3 document requests plus 3 query requests, and `3 * 4 + 3 * 1 = 15` texts. The policy texts did not change between questions. On the real service each of those repeated requests is billed.

**Symptom 4 (added 2026-11, deepening) — the delivery text appears after the model switch.** The rule "relevant if the score is above 0.7" treats a score as if it meant the same thing on every model. It does not. In the fake, the `voyage-4-lite` stand-in scores the refund text 0.80 and the delivery text 0.60, so a cutoff of 0.7 separates them. With fault 1 fixed (correct roles), the `voyage-4` stand-in scores them 0.96 and 0.80, so the same 0.7 keeps both. With fault 1 fixed, the order of the two texts is the same on both models, and only the scale moved. Before fix 1 the role swap also reverses the order on the `voyage-4` line, which is why the buggy output shows `['Standard', 'Refunds']`. The `voyage-4-lite` stand-in uses one vector per text whatever the role, so the swap does not change its line. Nothing fails and nothing warns, so the rule looked right until the model changed. This is lesson section 3.11 and mistake 12. (The fake's numbers are made up to show the mechanism. The lesson found no official page that states cutoffs are not portable, so the fix is team advice, backed by the model-specific scores in the sbert quickstart.)

### B.3 Fixed code

The constant `MIN_SCORE = 0.7` is replaced by `CUTOFFS`, and the class changes. The rest of the file stays as it was.

```python
MODEL = "voyage-4"
# fix 4: one cutoff per model, each calibrated on labelled pairs (halfway between the
# lowest relevant score and the highest irrelevant score for the labelled question)
CUTOFFS = {"voyage-4": 0.88, "voyage-4-lite": 0.7}


class PolicySearch:
    def __init__(self, client, documents):
        self.client = client
        self.documents = documents
        self.model = MODEL                                       # fix 4: remember which model made the vectors
        self.doc_embds = self.client.embed(                      # fix 3: once, here
            self.documents, model=self.model, input_type="document"   # fix 1: the right role
        ).embeddings

    def relevant(self, question):
        """Return only the policies that count as relevant to the question."""
        if self.model not in CUTOFFS:
            raise ValueError(
                f"No calibrated cutoff for model {self.model!r}. Score your labelled pairs "
                "with this model and add its cutoff to CUTOFFS."
            )
        cutoff = CUTOFFS[self.model]
        return [(score, text) for score, text in self.search(question) if score > cutoff]

    def search(self, question, metric="dot"):
        """Return (score, text) pairs, best match first."""
        query_embd = self.client.embed(
            [question], model=self.model, input_type="query"     # fix 1: the right role
        ).embeddings[0]

        if metric == "dot":
            # Embeddings are normalized to length 1, so dot-product
            # and cosine similarity are the same.
            scores = np.dot(self.doc_embds, query_embd)
            higher_is_closer = True
        elif metric == "euclidean":
            scores = [
                math.sqrt(sum((d - q) ** 2 for d, q in zip(doc, query_embd)))
                for doc in self.doc_embds
            ]
            higher_is_closer = False                             # fix 2: smaller is closer
        else:
            raise ValueError(f"Unknown metric {metric!r}. Use 'dot' or 'euclidean'.")

        ranked = sorted(zip(scores, self.documents), reverse=higher_is_closer)
        return [(float(score), text) for score, text in ranked]
```

### B.4 Expected output after the fix

```text
$ python repro.py 1
Query: How long until I get my money back?
1. 0.9600  Refunds are paid to the original payment method within 5 working days.
2. 0.8000  Standard delivery takes 3 to 5 working days within the country.
3. 0.2800  You can change your delivery address until the order is packed.
4. 0.0000  Gift cards cannot be exchanged for cash.

$ python repro.py 2
Query: How long until I get my money back?
1. 0.2828  Refunds are paid to the original payment method within 5 working days.
2. 0.6325  Standard delivery takes 3 to 5 working days within the country.
3. 1.2000  You can change your delivery address until the order is packed.
4. 1.4142  Gift cards cannot be exchanged for cash.

$ python repro.py 3
embedding requests: 4
texts embedded: 7

$ python repro.py 4
voyage-4-lite -> 1 relevant: ['Refunds']
voyage-4 -> 1 relevant: ['Refunds']
```

You can check the numbers by hand. The question's query vector is `[0.96, 0.28, 0.0]` and the refund text's document vector is `[1.0, 0.0, 0.0]`. The dot product is 0.96. The distance is the square root of `0.04 * 0.04 + 0.28 * 0.28`, which is the square root of 0.08, about 0.2828.

### B.5 The reasoning for each fix

**Fix 1: give each text its real role.** The policy texts are what is searched over, so they are documents. The question is the query. The fix is two words. No other line needs to change, and no test would have caught it without known-good expected results.

**Fix 2: let the metric decide the sort direction.** A variable named `higher_is_closer` is set next to each metric and passed to `sorted`. That keeps the direction beside the measure it belongs to. A tempting wrong fix is to change `reverse=True` to `reverse=False` for everything. That repairs Euclidean and breaks the dot product. Another fix that works is to turn each distance into its negative so that "higher is closer" holds for both. It sorts correctly, but the printed numbers are then negative distances, which is confusing to read.

**Fix 3: embed the documents once.** The reference moves the call into `__init__`, so one `PolicySearch` object embeds its documents one time, however many questions follow. Embedding on the first `search` call and keeping the result gives the same counts and is equally correct. This fix covers one session. A new run of the program embeds the documents again. To stop that as well, save the vectors to disk with the model ID and load them on later runs, as the lesson says and as you did in the exercise.

**Fix 4 (added 2026-11, deepening): one cutoff per model, with a clear error for an uncalibrated model.** For `voyage-4` the refund text scores 0.96 and the best irrelevant text 0.80, so halfway is 0.88. For `voyage-4-lite` the numbers are 0.80 and 0.60, so halfway is 0.70. Any cutoff strictly between the two scores works for each model, so 0.88 is not magic. A tempting wrong fix is to raise the global cutoff to 0.88. It repairs `voyage-4` and removes the refund text from the `voyage-4-lite` list (0.80 is below 0.88), which is the same mistake in the other direction. Two other fixes are fine: keep only the top row, or keep rows within a set gap of the top score, because ranks and gaps travel between models better than raw scores. Both throw away the idea of "nothing is relevant", which a cutoff keeps. In real use you calibrate on 20 to 50 labelled pairs, not one question as here, and you recalibrate whenever the model ID changes. The `self.model` line makes the object remember which model made its vectors, so the cutoff and the vectors cannot drift apart.

**Reflection after the fixes (moved here from the task).** Scenarios 1 and 2 list the texts in the same order. Which fact from the lesson says they must? Answer: for vectors normalized to length 1, cosine similarity and Euclidean distance give identical rankings. All the fake's vectors have length 1, so after the fixes both scenarios must list the texts in the same order. If your two outputs disagree in order, one fix is still missing.

**What was not a fault.** `[question]` is passed as a list and `.embeddings[0]` takes the single vector out. Both `embed` calls use the same `MODEL`. `np.dot(doc_embds, query_embd)` is the quickstart's line, and the comment about normalized vectors is true. The Euclidean formula is correct. The unknown-metric error is clear. The key is read from the environment by `voyageai.Client()`. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all four scenarios give the outputs in the final table in `debug.md`, and you did not edit `fake_voyage.py` or `repro.py`.

One thing the debug code still does that the lesson warns about: the real command at the bottom prints a table, which is good, but it prints no gaps. You could add them the way lab step 4 does. That is an improvement, not one of the four faults.

---

## Part C (added 2026-11, deepening) — Exercise part B: `embed_ops.py`

Code quality: learning prototype, not production. Not run by the content team. The expected output below was worked out by hand from the check kit, so run it and trust your run over this text.

### C.1 Reference `embed_ops.py`

```python
"""Safe bulk embedding tools. Learning prototype, not production. Standard library only."""
import math
import random
import time


class RateLimitError(Exception):
    """Raised by a client for an HTTP 429."""


def estimate(token_counts, price_per_million, max_texts=1000, max_tokens=320_000):
    total = sum(token_counts)
    requests = max(math.ceil(len(token_counts) / max_texts), math.ceil(total / max_tokens))
    return {
        "tokens": total,
        "cost": total / 1_000_000 * price_per_million,
        "min_requests": requests,
    }


def make_batches(token_counts, max_texts=128, max_tokens=320_000):
    batches, current, used = [], [], 0
    for index, count in enumerate(token_counts):
        if count > max_tokens:
            raise ValueError(
                f"Text {index} has {count} tokens, over the per-request cap of {max_tokens}. "
                "Split it into chunks before embedding."
            )
        if current and (len(current) == max_texts or used + count > max_tokens):
            batches.append(current)
            current, used = [], 0
        current.append(index)
        used += count
    if current:
        batches.append(current)
    return batches


def _with_backoff(embed_batch, batch_texts, max_attempts, sleep):
    for attempt in range(max_attempts):
        try:
            return embed_batch(batch_texts)
        except RateLimitError:
            if attempt == max_attempts - 1:
                raise  # out of attempts: let the caller see the 429
            sleep(random.uniform(0, min(60, 2 ** attempt)))


def embed_all(texts, count_tokens, embed_batch, context=32_000, max_texts=128,
              max_tokens=320_000, max_attempts=6, sleep=time.sleep):
    counts = [count_tokens(text) for text in texts]
    for index, count in enumerate(counts):
        if count > context:
            raise ValueError(
                f"Text {index} has {count} tokens, over the context length of {context}. "
                "Split it into chunks before embedding, or it would be cut silently."
            )
    vectors = []
    for batch in make_batches(counts, max_texts, max_tokens):
        batch_texts = [texts[i] for i in batch]
        vectors.extend(_with_backoff(embed_batch, batch_texts, max_attempts, sleep))
    return vectors


def check_compatible(meta, model_id, dimension, shared_space=frozenset()):
    stored = meta["model_id"]
    if stored != model_id and not (stored in shared_space and model_id in shared_space):
        raise ValueError(
            f"Stored vectors came from {stored!r} but the query model is {model_id!r}. "
            "Re-embed the corpus with the new model, unless the vendor documents a shared space."
        )
    if meta["dimension"] != dimension:
        raise ValueError(
            f"Stored vectors have {meta['dimension']} numbers but the query has {dimension}. "
            "Use the same dimension for both, or re-embed."
        )
    if meta["input_type"] != "document":
        raise ValueError(
            f"Stored vectors were made with input_type {meta['input_type']!r}. "
            "Corpus vectors must be embedded as 'document'. Re-embed them."
        )


def hit_rate_at_k(rankings, right_ids, k):
    if not rankings or len(rankings) != len(right_ids):
        raise ValueError(
            "Need at least one question, and one right id per question. "
            f"Got {len(rankings)} rankings and {len(right_ids)} right ids."
        )
    hits = sum(1 for ranking, right in zip(rankings, right_ids) if right in ranking[:k])
    return hits / len(rankings)


def calibrate_cutoff(relevant_scores, irrelevant_scores):
    if not relevant_scores or not irrelevant_scores:
        raise ValueError("Need at least one relevant and one irrelevant score to calibrate a cutoff.")
    lowest_relevant = min(relevant_scores)
    highest_irrelevant = max(irrelevant_scores)
    if lowest_relevant <= highest_irrelevant:
        raise ValueError(
            f"No single cutoff separates the classes: the lowest relevant score "
            f"{lowest_relevant:.4f} is not above the highest irrelevant score "
            f"{highest_irrelevant:.4f}. Label more pairs, try another model, or add a reranker."
        )
    return (lowest_relevant + highest_irrelevant) / 2
```

### C.2 Expected output of `check_ops.py`

23 lines, each starting with `PASS`: 1a to 1b (2), 2a to 2d (4), 3a to 3f (6), 4a to 4e (5), 5a to 5c (3), 6a to 6c (3). Nothing else is printed.

Numbers to check by hand: 50,000 chunks of 300 tokens is 15,000,000 tokens, which is $0.90 at $0.06 per million. The text cap gives 50 requests and the token cap gives 46.875, rounded up to 47, so the answer is the larger one, 50. Ten texts of 100,000 tokens: the text cap gives 1, the token cap gives 3.125, rounded up to 4.

### C.3 The reasoning for each decision

**`estimate` uses the larger of two ceilings.** A request may hold at most 1,000 texts and at most a token total (320K for `voyage-4`). Both caps apply, so the fewest requests is the larger of the two divisions, each rounded up. Short chunks hit the text cap. Long chunks hit the token cap. Check 1a and 1b cover one case each. The 320K is `voyage-4`'s cap. Other models differ (1M for `voyage-4-lite`, 120K for `voyage-4-large`), which is why the caps are parameters.

**`make_batches` is greedy and keeps order.** It closes a batch when adding the next text would break either cap. Greedy is not optimal packing, but it is simple, in order, and good enough. Keeping the order means vector `i` still belongs to text `i`, as in part A. A single text over the token cap cannot go in any batch, so it is refused with its index.

**The context-length check comes first, before any call.** With the default `truncation=True` an over-length text is cut with no error, so the tail is missing from its vector. Refusing it before spending anything is the loud version of `truncation=False` and is cheaper, because no request is made. The message says to chunk, and chunking is topic 8.5.

**Only `RateLimitError` is retried.** A 429 means "too fast, try again", so waiting helps. A bad input or a bug will fail the same way every time, and retrying it would only hide it and spend time. The wait is a random number between 0 and `min(60, 2 ** attempt)`. The growth gives the service time to recover and the random part stops many clients from retrying together. It is modelled on the docs' exponential backoff with jitter (whose tenacity example is `wait_random_exponential(multiplier=1, max=60)` with `stop_after_attempt(6)`), and it is not the same code.

**No wait after the last attempt.** Sleeping and then raising wastes time for no benefit. Check 3d counts the sleeps to catch it.

**`sleep` is a parameter.** The check passes `sleeps.append`, so no test ever waits, and the test can look at every wait. This is the same idea as passing the embedder in part A: the slow or paid part is something you are handed.

**`check_compatible` reads metadata, not vectors.** The metadata is the model ID, the dimension and the `input_type`, stored with every vector (lesson 3.16). A mismatch raises before any score is computed, because the lab showed how a wrong comparison can return a plausible number. The `shared_space` argument carries the one documented exception: the Voyage 4 series states that its embeddings are compatible with each other. Nothing else is assumed. The stored `input_type` must be `"document"` because the query side is embedded as a query at question time.

**`hit_rate_at_k` takes ranked ids, not vectors.** It then works with any model, any index or a reranker output. A right id that is not ranked at all counts as a miss. An empty evaluation set is refused, because dividing by zero or returning 0 would look like a result.

**`calibrate_cutoff` halves the gap, and refuses when there is no gap.** If every relevant score is above every irrelevant one, any value in between works, and the midpoint is the safest. If the classes overlap, no single cutoff exists, and the honest answer is an error that points to more labels, another model or a reranker (8.7). Returning a number anyway would hide the overlap. The midpoint is a team rule of thumb, not from a source.

### C.4 An example of `model_choice.md`

> **1. Which model.** For a pipeline that passes 2 texts on, model-m2 is better: hit@2 is 1.00 against 0.75. At hit@1 they tie at 0.50, so the choice depends on k. Before I trust it, four questions are far too few. I would take 20 to 50 real question and answer pairs from my own data, add an adversarial set (negation, numbers, codes, another language), rerun hit@k, and compare cost and latency too. MTEB would only have been used to shortlist.
>
> **2. The 0.7 rule.** In lab step 10 the same 0.7 kept one text on model-x and two on model-y, although both ranked the texts in the same order. The scores sit on different scales, so a cutoff does not transfer. I would calibrate a cutoff per model on labelled pairs (0.700 and 0.868 in the lab), recalibrate whenever the model ID changes, and prefer ranks and gaps where I can.
>
> **3. Moving families.** I would check whether the vendor states that the two models share an embedding space. In the pages read, only the Voyage 4 series says so, and nothing says that 3.x and 4 vectors are compatible, so I would assume a full re-embed. I would store the model ID, the dimension and the `input_type` with every vector. Order: build a new index beside the old one, embed the whole corpus into it, run the eval set on it, switch queries to the new model and index together only if it passes, keep the old index for a while, then remove it.

What makes it a good answer: it uses numbers from the lab, it says what it did not verify, and it does not claim anything about the vendor that the docs read did not say.

### C.5 The lab's Part 2 in one paragraph each

**Step 10.** A fixed cutoff keeps different texts on different models. Calibrate per model. **Step 11.** Truncation is silent by default. Chunk first, and use `truncation=False` so tests fail loudly. **Step 12.** 300 texts need 3 requests at 128 per request. Retry only on 429, with growing and random waits. 50,000 chunks of 300 tokens cost $0.90 at $0.06 per million and need at least 50 requests. **Step 13.** Sparse scores can be listed token by token, which makes them explainable, and exact-token matching is also why the toy misses paraphrases. Negation defeats the toy, and the lesson reports that most dense retrievers fail on it too (NevIR). **Step 14.** Hit rate at k depends on k, and four questions prove nothing. **Steps 15 and 16.** A query prompt is a vendor-claimed 1% to 5% on retrieval. `count_tokens` and `truncation=False` make the length problem visible before it costs you.
