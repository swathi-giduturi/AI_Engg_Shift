# 8.5 Debug task — a pipeline that looks right and is not

**The situation:** a colleague wrote this Northwind policy pipeline. It runs without errors, and a quick look at the output seems fine. It has **4 faults** (the fourth was added in the 2026-11 deepening pass). Each one matches a common mistake from the lesson. Find them, fix them, and show that each fix works.

**Time:** about 40 to 55 minutes.

**Cost:** none. The script uses a fake in-memory store and a fake model that behaves like the real one (it builds citations from the `search_result` blocks it receives). No API key and no network are needed. Do not put a key in this file.

**Not run by the content team:** the stand-ins and the expected output were traced by hand. If your output differs, print `hits` and `response.content` before assuming your fix is wrong.

Do not open `solution.md` until you have found all four, or have spent your time and are stuck.

---

## The code

Save as `debug_rag.py` and run `python debug_rag.py`.

```python
from types import SimpleNamespace

MODEL = "claude-haiku-5-5"
SYSTEM = (
    "Answer using only the search results in the user message. "
    "If they do not contain the answer, say \"I don't know\" and nothing else. "
    "Do not use outside knowledge."
)

DOCS = {
    "leave-policy.md": (
        "Northwind leave policy. Full-time staff at Northwind get 24 days of paid "
        "leave each year. A leave request must reach the line manager at least 10 "
        "working days before the first day off. Up to 5 unused days carry over into "
        "the next year. Carried-over days expire on 31 March."),
    "expenses-policy.md": (
        "Northwind expenses policy. Staff claim travel costs through the Ledgerly "
        "tool within 30 days of the trip. Any single claim above 200 euros needs a "
        "receipt and approval from the finance lead. Meals on a travel day are paid "
        "back up to 45 euros per day."),
}


def chunk(text, size=30, overlap=5):
    words = text.split()
    starts = range(0, max(len(words) - overlap, 1), size - overlap)
    return [" ".join(words[s:s + size]) for s in starts]


def index(docs, collection):
    for name, text in docs.items():
        pieces = chunk(text)
        ids = [f"{name}#{n}" for n in range(len(pieces))]
        collection.add(ids=ids, documents=pieces,
                       metadatas=[{"source_file": name}] * len(pieces))


# A policy update arrives: the leave file is rewritten and is now shorter.
NEW_LEAVE = (
    "Northwind leave policy. Full-time staff at Northwind get 24 days of paid "
    "leave each year. A leave request must reach the line manager at least 10 "
    "working days ahead.")


def reindex_file(name, text, collection):
    pieces = chunk(text)
    ids = [f"{name}#{n}" for n in range(len(pieces))]
    collection.add(ids=ids, documents=pieces,
                   metadatas=[{"source_file": name}] * len(pieces))
    return len(pieces)


def retrieve(question, collection, k=3):
    res = collection.query(query_texts=[question], n_results=k)
    return list(zip(res["ids"][0], res["documents"][0]))


def answer(question, hits, client):
    content = [
        {
            "type": "search_result",
            "source": chunk_id.split("#")[0],
            "title": chunk_id.split("#")[0],
            "content": [{"type": "text", "text": text}],
            "citations": {"enabled": True},
        }
        for chunk_id, text in hits
    ]
    content.append({"type": "text", "text": question})
    return client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": content}],
    )


def show(response, hits):
    block = response.content[0]
    print(block.text, end="")
    for c in getattr(block, "citations", None) or []:
        print(f" [{c.source}]", end="")
    print(f"\n  stop_reason: {response.stop_reason}")


# ---- stand-ins so the script runs offline (not part of the task) ----
class WordCollection:
    """Ranks chunks by how many words they share with the question."""

    def __init__(self):
        self.items = {}  # id -> (text, metadata)

    def add(self, ids, documents, metadatas=None):
        metadatas = metadatas or [{} for _ in ids]
        for i, t, m in zip(ids, documents, metadatas):
            self.items[i] = (t, m)

    def delete(self, where):
        for i, (_, m) in list(self.items.items()):
            if all(m.get(k) == v for k, v in where.items()):
                del self.items[i]

    def query(self, query_texts, n_results=10):
        q = set(query_texts[0].lower().replace("?", "").split())
        ranked = sorted(self.items.items(),
                        key=lambda it: -len(q & set(it[1][0].lower().split())))
        ranked = ranked[:n_results]
        return {"ids": [[i for i, _ in ranked]], "documents": [[v[0] for _, v in ranked]]}


class FakeClient:
    """Cites the first two search results it is given, like a real cited answer."""

    def __init__(self):
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kw):
        content = kw["messages"][0]["content"]
        question = content[-1]["text"]
        if "dress code" in question:
            return SimpleNamespace(
                content=[SimpleNamespace(type="text", text="Staff must wear a blue jacket.")],
                stop_reason="end_turn")
        blocks = [b for b in content if b["type"] == "search_result"][:2]
        out = [
            SimpleNamespace(
                type="text",
                text=f"Fact from {b['title']}: {b['content'][0]['text'][:40]}... ",
                citations=[SimpleNamespace(source=b["source"], title=b["title"],
                                           cited_text=b["content"][0]["text"][:40])])
            for b in blocks
        ]
        out.append(SimpleNamespace(type="text", text="That is all.", citations=None))
        return SimpleNamespace(content=out, stop_reason="end_turn")


if __name__ == "__main__":
    collection = WordCollection()
    index(DOCS, collection)
    client = FakeClient()
    for q in ["How many days of paid leave do full-time staff get?",
              "What is the office dress code?"]:
        print(f"\nQ: {q}")
        hits = retrieve(q, collection)
        show(answer(q, hits, client), hits)

    # ---- the policy update ----
    print("\n--- policy update: leave-policy.md is now shorter ---")
    print("chunks in the new file:", reindex_file("leave-policy.md", NEW_LEAVE, collection))
    print("stored ids:", sorted(collection.items))
    q = "How many unused days carry over into the next year?"
    print(f"\nQ: {q}")
    hits = retrieve(q, collection)
    show(answer(q, hits, client), hits)
```

The part below the line `# ---- stand-ins ...` imitates the store and the model. The faults are above that line.

---

## Symptoms

Run the script and look at the output for both questions.

1. **Citation labels.** For the leave question, the citation label printed after the answer is a bare file name. It carries no chunk number. If the retrieved chunks came from the same file, you could not tell them apart from the label. You want a label that names one chunk and that you could look up in the store.

2. **Short answer.** The leave answer is one short fragment. The fake model is built to cite more than one chunk and to add a closing sentence. The output shows only a part of what the response holds, and only one citation, although more than one chunk was sent.

3. **Silent invention.** For the dress-code question, no document mentions a dress code. The script prints a confident statement as if it were a fact. Nothing in the output marks it as unsupported, and the script finishes as if everything were fine.

4. **Ghost rule (added 2026-11, deepening).** The run ends with a policy update. The new leave file is shorter and no longer has the carry-over rule. The script prints how many chunks the new file has, and then the ids in the store. The store holds more leave chunks than the new file has. When the carry-over question is asked again, the answer is still built from leave text that the new policy does not contain.

---

## Your job

1. Find the cause of each symptom. The four faults are in the code above the stand-ins. (The stand-in store below the line copies Chroma's documented delete-by-where and query shapes. Its add-overwrite behaviour, where adding an existing id silently replaces it, is the stand-in's own. It is not documented for Chroma, so do not rely on it for the real store.)
2. Fix each one with the smallest change you can.
3. Show by running the script that each symptom is gone. For symptom 3, the fix is in the script's checks: the fake model will keep returning the same unsupported text, so the proof is that your code now reports it. For symptom 4, the proof is the "stored ids" line.
4. Write one sentence per fault: what the rule is, and how you would have caught it without being told.

**If stuck.** Read the lesson's section 8 (common mistakes, including 13) and match each symptom to the "How to spot it" line of one mistake. Compare this code line by line with the lesson's section 5 code. Print intermediate values (`hits`, the raw `response.content`) before you guess.
