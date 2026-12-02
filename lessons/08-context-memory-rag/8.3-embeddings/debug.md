Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_search.py`, `fake_voyage.py`, `repro.py` and the outputs stated for them.

# 8.3 Debug task — the shop policy search

A colleague wrote this search over a shop's policy texts and says it is finished. It runs without errors and prints a tidy ranked list. It has **4 planted faults** (the fourth was added 2026-11, deepening).
Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need an account, a key or the network for this task.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). The code needs `numpy`, which the lab installed on both routes. It does not need `voyageai` on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_search.py`.

```python
"""Shop policy search. Learning prototype."""
import math
import sys

import numpy as np

MODEL = "voyage-4"
MIN_SCORE = 0.7  # a policy counts as relevant if its score is above this

POLICIES = [  # synthetic data
    "Refunds are paid to the original payment method within 5 working days.",
    "Standard delivery takes 3 to 5 working days within the country.",
    "You can change your delivery address until the order is packed.",
    "Gift cards cannot be exchanged for cash.",
]


class PolicySearch:
    def __init__(self, client, documents):
        self.client = client
        self.documents = documents

    def search(self, question, metric="dot"):
        """Return (score, text) pairs, best match first."""
        doc_embds = self.client.embed(
            self.documents, model=MODEL, input_type="query"
        ).embeddings
        query_embd = self.client.embed(
            [question], model=MODEL, input_type="document"
        ).embeddings[0]

        if metric == "dot":
            # Embeddings are normalized to length 1, so dot-product
            # and cosine similarity are the same.
            scores = np.dot(doc_embds, query_embd)
        elif metric == "euclidean":
            scores = [
                math.sqrt(sum((d - q) ** 2 for d, q in zip(doc, query_embd)))
                for doc in doc_embds
            ]
        else:
            raise ValueError(f"Unknown metric {metric!r}. Use 'dot' or 'euclidean'.")

        ranked = sorted(zip(scores, self.documents), reverse=True)
        return [(float(score), text) for score, text in ranked]

    def relevant(self, question):
        """Return only the policies that count as relevant to the question."""
        return [(score, text) for score, text in self.search(question) if score > MIN_SCORE]


def print_ranked(question, ranked):
    print("Query:", question)
    for position, (score, text) in enumerate(ranked, start=1):
        print(f"{position}. {score:.4f}  {text}")


if __name__ == "__main__":
    import voyageai

    search = PolicySearch(voyageai.Client(), POLICIES)  # reads VOYAGE_API_KEY
    print_ranked(sys.argv[1], search.search(sys.argv[1]))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I asked *How long until I get my money back?* The refund policy is in the list of texts, and it answers my question exactly. The search put the delivery-time text first and the refund text second. No error, no warning."

**Symptom 2.** "A teammate added a Euclidean option. With it, the text shown first is the one with the largest number in the list, and it has nothing to do with the question. The text I wanted is near the bottom."

**Symptom 3.** "The usage report looks wrong. In one session we asked three questions about the same four policy texts. The report shows six embedding requests and fifteen texts embedded. We expected the four policy texts to be embedded once."

**Symptom 4 (added 2026-11, deepening).** "The page that shows only the *relevant* policies looked perfect when we ran the cheaper model `voyage-4-lite`: for the refund question it showed the refund policy and nothing else. We then changed `MODEL` to `voyage-4` for better quality. Nobody touched the relevance rule, but now the same question also shows the delivery-time policy. Support's labels say that only the refund policy is relevant to that question, on either model."

---

## Reproduce the symptoms offline (free)

Save this as `fake_voyage.py`. It is test scaffolding. It has the same call shape as the Voyage client: `embed(texts, model=..., input_type=...)` returns an object with `.embeddings`. Its vectors are made up by hand and carry no real meaning. Do not change this file.

```python
"""Stand-in for the Voyage client, with hand-made vectors. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace

VECTORS = {
    "Refunds are paid to the original payment method within 5 working days.":
        {"document": [1.0, 0.0, 0.0], "query": [0.6, 0.8, 0.0]},
    "Standard delivery takes 3 to 5 working days within the country.":
        {"document": [0.6, 0.8, 0.0], "query": [1.0, 0.0, 0.0]},
    "You can change your delivery address until the order is packed.":
        {"document": [0.0, 1.0, 0.0], "query": [0.0, 0.0, 1.0]},
    "Gift cards cannot be exchanged for cash.":
        {"document": [0.0, 0.0, 1.0], "query": [0.0, 1.0, 0.0]},
    "How long until I get my money back?":
        {"document": [0.96, 0.28, 0.0], "query": [0.96, 0.28, 0.0]},
    "Can I send my parcel somewhere else?":
        {"document": [0.0, 0.96, 0.28], "query": [0.0, 0.96, 0.28]},
    "Can I turn a gift card into cash?":
        {"document": [0.0, 0.28, 0.96], "query": [0.0, 0.28, 0.96]},
}

# Stand-in for the cheaper model. It uses one vector per text, whatever the role,
# and covers only the refund question.
LITE = {
    "Refunds are paid to the original payment method within 5 working days.": [0.6, 0.0, 0.8],
    "Standard delivery takes 3 to 5 working days within the country.": [0.8, 0.0, 0.6],
    "You can change your delivery address until the order is packed.": [0.0, 0.8, 0.6],
    "Gift cards cannot be exchanged for cash.": [0.96, 0.0, 0.28],
    "How long until I get my money back?": [0.0, 0.0, 1.0],
}


class FakeVoyageClient:
    def __init__(self):
        self.call_count = 0
        self.texts_embedded = 0

    def embed(self, texts, model, input_type=None):
        if isinstance(texts, str):
            raise TypeError("embed takes a list of texts, not one string.")
        if input_type not in ("document", "query"):
            raise ValueError("This fake supports only input_type 'document' or 'query'.")
        table = LITE if model == "voyage-4-lite" else VECTORS
        for text in texts:
            if text not in table:
                raise KeyError(f"The fake has no vector for: {text!r} on model {model!r}. Use the texts from debug.md unchanged.")
        self.call_count += 1
        self.texts_embedded += len(texts)
        vectors = []
        for text in texts:
            entry = table[text]
            vectors.append(list(entry[input_type] if isinstance(entry, dict) else entry))
        return SimpleNamespace(embeddings=vectors)
```

Then save this as `repro.py`.

```python
"""Reproduces the four symptoms with hand-made vectors. No API calls, no cost."""
import sys

import buggy_search
from buggy_search import POLICIES, PolicySearch, print_ranked
from fake_voyage import FakeVoyageClient

QUESTIONS = [
    "How long until I get my money back?",
    "Can I send my parcel somewhere else?",
    "Can I turn a gift card into cash?",
]

scenario = sys.argv[1] if len(sys.argv) > 1 else ""
client = FakeVoyageClient()
search = PolicySearch(client, POLICIES)

if scenario == "1":
    # Scenario for symptom 1.
    print_ranked(QUESTIONS[0], search.search(QUESTIONS[0]))
elif scenario == "2":
    # Scenario for symptom 2.
    print_ranked(QUESTIONS[0], search.search(QUESTIONS[0], metric="euclidean"))
elif scenario == "3":
    # Scenario for symptom 3.
    for question in QUESTIONS:
        search.search(question)
    print("embedding requests:", client.call_count)
    print("texts embedded:", client.texts_embedded)
elif scenario == "4":
    # Scenario for symptom 4: the same question on two models.
    for model in ("voyage-4-lite", "voyage-4"):
        buggy_search.MODEL = model
        shop = PolicySearch(FakeVoyageClient(), POLICIES)
        rows = shop.relevant(QUESTIONS[0])
        print(model, "->", len(rows), "relevant:", [text.split()[0] for _, text in rows])
else:
    raise SystemExit("Usage: python repro.py 1|2|3|4")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
```

**With the code as given**, you should see this. No scenario ends in an error.

Scenario 1:

```text
Query: How long until I get my money back?
1. 0.9600  Standard delivery takes 3 to 5 working days within the country.
2. 0.8000  Refunds are paid to the original payment method within 5 working days.
3. 0.2800  Gift cards cannot be exchanged for cash.
4. 0.0000  You can change your delivery address until the order is packed.
```

Scenario 2:

```text
Query: How long until I get my money back?
1. 1.4142  You can change your delivery address until the order is packed.
2. 1.2000  Gift cards cannot be exchanged for cash.
3. 0.6325  Refunds are paid to the original payment method within 5 working days.
4. 0.2828  Standard delivery takes 3 to 5 working days within the country.
```

Scenario 3:

```text
embedding requests: 6
texts embedded: 15
```

Scenario 4 (added 2026-11, deepening):

```text
voyage-4-lite -> 1 relevant: ['Refunds']
voyage-4 -> 2 relevant: ['Standard', 'Refunds']
```

The outputs of scenarios 1, 2 and 4 will change as you fix faults one at a time. That is normal. Judge your work by the final table below. The `voyage-4` line in scenario 4 can change as you fix other faults. Judge it by the final table.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_search.py`. Change as little as you can. Do not edit `fake_voyage.py` or `repro.py`. `repro.py` builds the search with `PolicySearch(client, POLICIES)` and calls `search(question)`, `search(question, metric="euclidean")` and `relevant(question)`. Keep those calls working, and keep the module-level `MODEL` name, because scenario 4 sets it.
3. Prove each fix by running the four scenarios again.

**When all four are fixed, you should see:**

Scenario 1:

```text
Query: How long until I get my money back?
1. 0.9600  Refunds are paid to the original payment method within 5 working days.
2. 0.8000  Standard delivery takes 3 to 5 working days within the country.
3. 0.2800  You can change your delivery address until the order is packed.
4. 0.0000  Gift cards cannot be exchanged for cash.
```

Scenario 2 (the same order of texts as scenario 1, with distances):

```text
Query: How long until I get my money back?
1. 0.2828  Refunds are paid to the original payment method within 5 working days.
2. 0.6325  Standard delivery takes 3 to 5 working days within the country.
3. 1.2000  You can change your delivery address until the order is packed.
4. 1.4142  Gift cards cannot be exchanged for cash.
```

Scenario 3:

```text
embedding requests: 4
texts embedded: 7
```

Scenario 4 (any rule is accepted that gives this output on both models and is not tuned to the order of the lines):

```text
voyage-4-lite -> 1 relevant: ['Refunds']
voyage-4 -> 1 relevant: ['Refunds']
```

4. After the fixes, write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, hosted route only, with a very small cost:** after fixing, run the real thing once. The fake's vectors are made up, so the real scores will be different numbers.

```bash
python buggy_search.py "How long until I get my money back?"
```

Then compare your work with `solution.md`.
