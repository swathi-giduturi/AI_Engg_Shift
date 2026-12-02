# 8.4 Debug task — the policy tool that looks fine

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

**Time:** about 30 to 45 minutes. **Cost:** nothing, offline, no API key.

The script below runs without crashing. It still has **three faults**. Run it, compare the output with the expected behaviour, and find and fix each fault. A second, shorter script in Part 2 (added 2026-11, deepening) has a **fourth fault**. Do not read `solution.md` until you have tried.

Setup: `pip install chromadb`, then save this as `policy_tool.py` and run `python policy_tool.py`.

```python
import math
import zlib
import chromadb

DIM = 256


def embed(text):
    vec = [0.0] * DIM
    for word in text.lower().replace(".", "").replace(",", "").split():
        vec[zlib.crc32(word.encode()) % DIM] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


client = chromadb.Client()
collection = client.get_or_create_collection(
    name="debug_policies", configuration={"hnsw": {"space": "cosine"}}
)


def load_initial(records):
    """records: list of (id, text, department, year)."""
    collection.upsert(
        ids=[r[0] for r in records],
        documents=[r[1] for r in records],
        embeddings=[embed(r[1]) for r in records],
        metadatas=[{"department": r[2], "year": r[3]} for r in records],
    )


def apply_changes(records):
    """Bring revised or newly written records into the collection."""
    collection.update(
        ids=[r[0] for r in records],
        documents=[r[1] for r in records],
        embeddings=[embed(r[1]) for r in records],
        metadatas=[{"department": r[2], "year": r[3]} for r in records],
    )


def show_search(question, department=None, n=2):
    kwargs = {"where": {"department": department}} if department else {}
    results = collection.query(query_embeddings=[embed(question)], n_results=n, **kwargs)
    for doc_id, text in zip(results["ids"], results["documents"]):
        print("  ", doc_id, "|", text)


def retire_before(year):
    """Remove records that are older than the given year."""
    collection.delete(where={"year": {"$lte": year}})


def stored_ids():
    return sorted(collection.get()["ids"])


initial = [
    ("leave#chunk-0", "Employees receive 20 days of paid annual leave per year.", "hr", 2025),
    ("leave#chunk-1", "Unused annual leave can be carried over for three months.", "hr", 2023),
    ("travel#chunk-0", "Flights over six hours may be booked in premium economy.", "finance", 2025),
    ("security#chunk-0", "Laptops must be locked when left unattended in the office.", "it", 2024),
    ("old#chunk-0", "Fax machines are located on the second floor.", "it", 2021),
]
load_initial(initial)
print("1. stored:", stored_ids())

print("2. search for holiday days, hr only:")
show_search("How many holiday days do I get", department="hr")

apply_changes([
    ("leave#chunk-0", "Employees receive 25 days of paid annual leave per year.", "hr", 2026),
    ("expenses#chunk-0", "Meals while travelling are reimbursed up to 40 euros per day.", "finance", 2026),
])
print("3. stored after changes:", stored_ids())
print("   search for meals:")
show_search("meal allowance per day", n=1)

retire_before(2023)
print("4. stored after retiring records older than 2023:", stored_ids())
```

---

## Expected behaviour

1. Stored: all five ids.
2. Two result lines, one per hit, each showing one id and one text. Both ids start with `leave#`.
3. After the changes, six stored ids: the five originals plus `expenses#chunk-0`. The meal search finds `expenses#chunk-0`. The "25 days" text replaces the "20 days" text.
4. After retiring records older than 2023: only `old#chunk-0` (year 2021) is removed. Records from 2023 and later stay.

---

## Symptoms you will see

- **Symptom A.** In step 2 the printed lines look wrong compared with the expected behaviour.
- **Symptom B.** In step 3 the list of stored ids has no `expenses#chunk-0`, and the meal search does not find it. No exception is raised. You may see a message from Chroma in the terminal.
- **Symptom C.** In step 4, a record from 2023 that should have stayed is gone, and nothing warned you before it went.

---

## Your task

1. Run the script and write down what you see for each symptom.
2. For each symptom, form a hypothesis about the cause, then test it (read the Chroma docs listed in resources.md if you need to).
3. Fix each fault with the smallest change you can. Prove each fix by re-running the script and comparing with the expected behaviour.
4. For fault C, also add the safety habit the lesson recommends, so the same kind of mistake would be visible before data is lost.
5. Write one sentence per fault: what the mistake was, and how you would spot it next time.

---

# Part 2 — the tenant search that looks fine (added 2026-11, deepening)

**Time:** about 15 minutes. **Cost:** nothing, offline, no API key, no model download (it passes its own two-number vectors).

Save as `tenant_tool.py` and run `python tenant_tool.py`. It runs without crashing.

```python
import chromadb

client = chromadb.Client()
col = client.get_or_create_collection(name="debug_tenants")
col.upsert(
    ids=["tenant-a/doc1", "tenant-a/doc2", "tenant-b/doc1"],
    documents=["A leave policy", "A travel policy", "B leave policy"],
    embeddings=[[1.0, 0.0], [0.9, 0.1], [1.0, 0.05]],
    metadatas=[{"tenant_id": "tenant-a"}, {"tenant_id": "tenant-a"}, {"tenant_id": "tenant-b"}],
)


def search_for_user(user_id, embedding, k=3):
    where = {"tenant_id": user_id} if user_id else None
    kwargs = {"where": where} if where else {}
    res = col.query(query_embeddings=[embedding], n_results=k, **kwargs)
    return res["ids"][0]


print("tenant-a asks:", search_for_user("tenant-a", [1.0, 0.0]))
print("tenant-b asks:", search_for_user("tenant-b", [1.0, 0.0]))
print("anonymous asks:", search_for_user("", [1.0, 0.0]))
```

## Expected behaviour

Tenant A sees only tenant A's records. Tenant B sees only tenant B's record. A request with no user must be refused, because nobody may search without being identified.

## Symptom you will see

- **Symptom D.** The third line prints a list of ids and the script ends normally. No error is raised for the anonymous request, and the list is not empty. Look at which tenants' ids it contains.

## Your task

1. Run the script and write down the three lines.
2. Form a hypothesis about the cause, then test it by printing what `where` is for each call.
3. Fix it with the smallest change, and add the test the lesson recommends so that a regression would be caught.
4. Write one sentence: what the mistake was, and how you would spot it next time.

Then read `solution.md`.
