Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.5 Worked reference answers

Compare decisions, not wording. Your code can differ and still be right if it meets the rubric.

---

## Part 1 — Exercise: `faq_rag.py`

```python
import anthropic
import chromadb
from anthropic.types import SearchResultBlockParam, TextBlockParam

from faq_docs import DOCS

MODEL = "claude-haiku-5-5"
SYSTEM = (
    "Answer using only the search results in the user message. "
    "If they do not contain the answer, say \"I don't know\" and nothing else. "
    "Do not use outside knowledge."
)


def chunk_doc(name, text):
    paragraphs = [p.strip() for p in text.split("\n\n")]
    paragraphs = [p for p in paragraphs if p]
    if not paragraphs:
        return []
    heading, body = paragraphs[0], paragraphs[1:]
    return [(f"{name}#{n}", f"{heading} {p}") for n, p in enumerate(body)]


def index(docs, collection):
    ids, texts = [], []
    for name, text in docs.items():
        for chunk_id, chunk_text in chunk_doc(name, text):
            ids.append(chunk_id)
            texts.append(chunk_text)
    if ids:
        collection.add(ids=ids, documents=texts)


def retrieve(question, collection, k=3):
    res = collection.query(query_texts=[question], n_results=k)
    return list(zip(res["ids"][0], res["documents"][0]))


def build_content(hits, question):
    content = [
        SearchResultBlockParam(
            type="search_result",
            source=chunk_id,
            title=chunk_id.split("#")[0],
            content=[TextBlockParam(type="text", text=text)],
            citations={"enabled": True},
        )
        for chunk_id, text in hits
    ]
    content.append(TextBlockParam(type="text", text=question))
    return content


def ask(question, collection, client, k=3):
    hits = retrieve(question, collection, k)
    if not hits:
        return {"answer": "No results found.", "sources": [],
                "problems": ["no_hits"], "ok": False}

    response = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": build_content(hits, question)}],
    )

    allowed = {chunk_id for chunk_id, _ in hits}
    parts, sources = [], []
    for block in response.content:
        if block.type != "text":
            continue
        parts.append(block.text)
        for c in getattr(block, "citations", None) or []:
            if c.source not in sources:
                sources.append(c.source)

    problems = []
    if not sources:
        problems.append("no_citations")
    problems += [f"unretrieved_source:{s}" for s in sources if s not in allowed]
    if response.stop_reason == "max_tokens":
        problems.append("truncated")

    return {"answer": "".join(parts), "sources": sources,
            "problems": problems, "ok": not problems}


if __name__ == "__main__":
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    collection = chromadb.Client().get_or_create_collection(name="tidewater")
    index(DOCS, collection)
    for q in ["How long can I borrow a DVD?",
              "How much does a replacement library card cost?",
              "Is there a café in the library?"]:
        result = ask(q, collection, client)
        print(f"\nQ: {q}\nA: {result['answer']}")
        print(f"  sources: {result['sources']}  problems: {result['problems']}")
```

Not run by the content team. It follows the lesson's section 5 code and the reference code in resources.md (Method 2).

### Reasoning for each decision

**`chunk_doc` splits on blank lines, not on word count.** The lesson says chunks should follow the document's structure and keep identifying context (section 6, and mistake 8). A paragraph is one idea, so a citation points at one idea. The lab's word chunker cut sentences in half.

**The heading is copied into every chunk.** The Contextual Retrieval article's example, "revenue grew by 3%", shows how a chunk loses its subject. A model-written context is the article's method; prefixing the heading is a cheap version that stays within what the lesson teaches. Without it, `membership.md#1` would read "A lost card is replaced for 3 euros...", and nothing in the text says it is about the library.

**Empty paragraphs are dropped, and an empty document returns `[]`.** A text block in a `search_result` must have non-empty `text` (mistake 10). `rooms.md` ends with whitespace on purpose to test this. The `if not paragraphs` guard stops `paragraphs[0]` raising `IndexError` on an empty document.

**Ids are `name#n` over body paragraphs.** Ids must be unique strings for `add` (mistake 12), and they must come back in `source` (mistake 3). Numbering from the body, not the heading, makes `borrowing.md#0` the first real chunk.

**`index` collects everything and calls `add` once, and only when there is something to add.** Calling `add` with empty lists is an error risk for no benefit. Per-document `add` calls would also be correct; the check accepts both.

**`retrieve` knows nothing about the model.** This is what lets 8.6 score it alone and 8.7 swap it. It reads `[0]` because `query` returns one inner list per question text.

**`build_content` is separate from `ask`.** The lesson had this inline in `answer`. Splitting it lets the offline check look at the blocks without any API, and keeps `ask` short. `citations` is enabled on every block, because all-or-nothing is an API rule (mistake 2).

**`ask` returns data, not printed text.** A caller (a test, an 8.6 evaluation, a user interface) can then act on `ok` and `problems`. Printing inside the pipeline makes both hard.

**Empty hits skip the model.** The lesson's prototype does not handle this. The docs say a tool-based search with no result should return a plain "No results found." text rather than raise. Here `retrieve` from a real store always returns `k` items when the store has data, so `no_hits` mostly means an empty store. Not calling the model saves a request that cannot be grounded.

**Three checks, each guarding a different failure.**
- `no_citations`: the Citations page says, for structured extraction, that each field needs a value and a citation and "The API doesn't guarantee either". Checking every answer for a citation is the content team's own precaution, not a claim from that page (mistake 5).
- `unretrieved_source`: the API says citations point at valid provided documents, so this fires only when **your** code is wrong, for example blocks built from one list and checked against another.
- `truncated`: an answer cut off by `max_tokens` is not a finished answer (lesson 5, `stop_reason`).

**Why `ok` is `False` for the café question.** The code cannot tell "correctly said I don't know" from "forgot to cite". Only a person, or an evaluation (8.6), can. So the pipeline reports a problem and the caller decides. A caller that wants to accept it would have to look at the answer, for example compare it with an agreed refusal string. The exercise forbids searching the text inside `ask`, because that would make the pipeline guess. A caller-side rule such as "if `problems == ["no_citations"]` and the question is on a list of known-unanswerable questions, accept" is the honest version.

**The client is a parameter, created under `__main__`.** This is what made the offline check possible. If the module created `anthropic.Anthropic()` at import, the check would need a key. The key itself is read by the SDK from the environment, so it is in no file.

### Part B, what to expect

Question 1 should cite `borrowing.md#0`, question 2 `membership.md#1`, question 3 should return no sources. Wording will differ between runs. If a question returns the wrong chunk, print `retrieve(...)`: the fault is retrieval, not the model, and that is the kind of failure 8.6 measures.

### Part C, what the experiments should show

You may get different results from these, because they depend on Chroma's embedder, which the brief does not name. Judge your own result by these questions.

**1. `k` = 1, 3, 9 for the late-fine question.**
- `k=1`: one chunk, the fewest tokens. If retrieval ranked `borrowing.md#2` first, the answer is right and cheapest. If it ranked another chunk first, the model has nothing to answer from and should say "I don't know". That is the risk of a small `k`: the right chunk is left out.
- `k=3`: the usual compromise. The right chunk is likely in the set.
- `k=9`: every chunk is passed, which is all the documents. Retrieval has stopped doing any work, input tokens are highest, and the unrelated chunks can distract the model (the Contextual Retrieval article warns of this). Look at `sources` to see whether the model still cites only the relevant chunk.
- Buys: a better chance the right chunk is in. Costs: more input tokens on every question, and a risk of distraction. The sources give no best value, so you test on your data.

**2. No heading in the chunks.** Each chunk would be a fact with no subject. "A lost card is replaced for 3 euros" would still match the card question, because the words overlap. But a question such as "What is the Tidewater Library fine?" would lose the word "Tidewater Library" from every chunk, so the embedder has nothing to tie the chunk to the library. With only one organisation in the set this costs little. With several libraries or policies the chunks would look alike, which is exactly the lost-context problem. A good answer reasons from the text, not from a run.

---

## Part 2 — Debug task

### Fault 1: `source` is the file name, not the chunk id

**Where:** in `answer`, `"source": chunk_id.split("#")[0],`.

**Why it happens:** `source` is returned unchanged in every citation, so putting the file name there throws away the chunk number (mistake 3). Two chunks from one file become indistinguishable, and your own check cannot match them to the retrieved ids.

**Fix:**

```python
"source": chunk_id,
```

**How to catch it without being told:** print the citations and read them. If you cannot say which chunk each one points at, `source` is wrong. The lesson's `show` has a `cited - allowed` check (the debug copy of `show` does not, until you add it in the fault 3 fix). Once it is there, it fires on this fault: a file name is never in the set of chunk ids.

### Fault 2: `show` reads only the first block

**Where:** in `show`, `block = response.content[0]`.

**Why it happens:** a cited answer is several `text` blocks (mistake 4). The fake model returns three: two cited blocks and a closing one. The code prints one block and one citation, and throws away the rest. Real answers do the same thing, which makes this fault easy to miss on a short test answer.

**Fix:** loop over all blocks, as the lesson does:

```python
def show(response, hits):
    allowed = {chunk_id for chunk_id, _ in hits}
    cited = set()
    for block in response.content:
        if block.type != "text":
            continue
        print(block.text, end="")
        for c in getattr(block, "citations", None) or []:
            cited.add(c.source)
            print(f" [{c.source}]", end="")
    print(f"\n  stop_reason: {response.stop_reason}")
    if not cited:
        print("  CHECK: no citations in this answer.")
    if cited - allowed:
        print(f"  FAIL: cited sources that were not retrieved: {cited - allowed}")
```

(That block also fixes fault 3, below.)

**How to catch it:** print `len(response.content)` once. If it is greater than 1 and your code uses index `[0]`, you are dropping text.

### Fault 3: no check after the call

**Where:** `show` has no `if not cited` and no `cited - allowed` test.

**Why it happens:** the dress-code reply has no citation, and a plain run looks fine (mistake 5). Nothing makes a citation certain on every answer, so the code checks (our own precaution). The fake model returns an unsupported claim on purpose, and nothing in the original script notices.

**Proof the fix works.** After fixing all three, the output for the leave question should show two cited labels, `[leave-policy.md#0]` then `[expenses-policy.md#0]` (traced by hand from the stand-in's word-overlap ranking: leave#0 scores 7, expenses#0 scores 3, leave#1 and expenses#1 score 1 each, and the fake model cites the first two hits; this debug copy has only the leave and expenses documents), then the closing sentence "That is all." with no label, and no `FAIL` line. The dress-code question should print the unsupported sentence followed by `CHECK: no citations in this answer.` The fake model will keep inventing the jacket rule. Your code now flags it.

To prove the `cited - allowed` check is live, put fault 1 back for a moment: you should see a `FAIL` line. Then remove it again.

**How to catch it:** write the dress-code question into your tests first. A pipeline you have never seen report a problem has no tested checks.

### Fault 4 (added 2026-11, deepening): re-indexing without deleting the old chunks

**Where:** `reindex_file` only calls `collection.add(...)`. It never removes the file's old chunks.

**Why it happens:** ids are `name#n`. The new leave file has 1 chunk, so only `leave-policy.md#0` is written. The old `leave-policy.md#1`, which holds the carry-over rule, is not touched and stays in the store (lesson 3.13, mistake 13). `upsert` in Chroma has the same effect: it updates or adds the ids you give it and removes nothing else. In this stand-in the buggy run prints four stored ids (two expenses, two leave) for a file that now has one chunk, and the carry-over question matches the stale chunk best (it shares 7 words with the question; the new chunk shares 2), so the answer is built from a rule the policy no longer has.

**Fix:** store `source_file` in each chunk's metadata (the debug `index` already does), then delete by it before adding:

```python
def reindex_file(name, text, collection):
    collection.delete(where={"source_file": name})   # remove every old chunk of this file
    pieces = [p for p in chunk(text) if p.strip()]   # and never add empty chunks
    if not pieces:
        return 0
    ids = [f"{name}#{n}" for n in range(len(pieces))]
    collection.add(ids=ids, documents=pieces,
                   metadatas=[{"source_file": name}] * len(pieces))
    return len(pieces)
```

**Proof the fix works.** With all four faults fixed, the update section of the output should be:

```text
--- policy update: leave-policy.md is now shorter ---
chunks in the new file: 1
stored ids: ['expenses-policy.md#0', 'expenses-policy.md#1', 'leave-policy.md#0']
```

and the carry-over question no longer returns the old rule. (By hand: the new leave chunk and `expenses-policy.md#0` score 2 each, `expenses-policy.md#1` scores 1, so the fake model cites `[expenses-policy.md#0]` and `[leave-policy.md#0]`. The text it shows for `leave-policy.md#0` begins "Northwind leave policy. Full-time staff", not "10 working days before the first day off".) Wording of the fake answer is not the point. The point is that no chunk with the deleted carry-over text can be retrieved.

**How to catch it without being told:** after any re-index, print the ids in the store and compare with the number of chunks the new file produced. Better, add a test: shrink a file, then query for a phrase that only the old version had, and expect no hit. A planted outdated phrase turns this silent fault into a failing test.

### What the four faults have in common

None of them raises an exception. The script runs and prints plausible text. Each fault is silent, so the only defence is to read raw output once and to put checks in code.

---

## Part 3 — Deepening exercise: Part D reference (added 2026-11, deepening)

Add this to `faq_rag.py`. `ask` is refactored so that it and `ask_gated` share `answer_from_hits`. All Part A checks still pass because `ask` behaves exactly as before.

```python
def retrieve_with_distances(question, collection, k=3):
    res = collection.query(query_texts=[question], n_results=k)
    return list(zip(res["ids"][0], res["documents"][0], res["distances"][0]))


def gate_hits(rows, max_distance):
    return [row for row in rows if row[2] <= max_distance]


def dedupe_hits(hits):
    seen, out = set(), []
    for chunk_id, text in hits:
        key = " ".join(text.lower().split())
        if key not in seen:
            seen.add(key)
            out.append((chunk_id, text))
    return out


def order_hits(hits):
    if len(hits) < 3:
        return list(hits)
    return [hits[0]] + list(hits[2:]) + [hits[1]]


def tune_threshold(answerable, unanswerable):
    low, high = max(answerable), min(unanswerable)
    if low >= high:
        raise ValueError(
            f"groups not separated: worst answerable {low} >= best unanswerable {high}")
    return (low + high) / 2


def reindex_file(name, text, collection):
    collection.delete(where={"source_file": name})
    chunks = chunk_doc(name, text)
    if not chunks:
        return 0
    collection.add(
        ids=[chunk_id for chunk_id, _ in chunks],
        documents=[chunk_text for _, chunk_text in chunks],
        metadatas=[{"source_file": name} for _ in chunks],
    )
    return len(chunks)


def answer_from_hits(question, hits, client):
    response = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": build_content(hits, question)}],
    )
    allowed = {chunk_id for chunk_id, _ in hits}
    parts, sources = [], []
    for block in response.content:
        if block.type != "text":
            continue
        parts.append(block.text)
        for c in getattr(block, "citations", None) or []:
            if c.source not in sources:
                sources.append(c.source)
    problems = []
    if not sources:
        problems.append("no_citations")
    problems += [f"unretrieved_source:{s}" for s in sources if s not in allowed]
    if response.stop_reason == "max_tokens":
        problems.append("truncated")
    return {"answer": "".join(parts), "sources": sources,
            "problems": problems, "ok": not problems}


def ask(question, collection, client, k=3):
    hits = retrieve(question, collection, k)
    if not hits:
        return {"answer": "No results found.", "sources": [],
                "problems": ["no_hits"], "ok": False}
    return answer_from_hits(question, hits, client)


def ask_gated(question, collection, client, k=3, max_distance=0.45):
    kept = gate_hits(retrieve_with_distances(question, collection, k), max_distance)
    if not kept:
        return {"answer": "I do not know.", "sources": [],
                "problems": ["gated"], "ok": False}
    hits = order_hits(dedupe_hits([(i, t) for i, t, _ in kept]))
    return answer_from_hits(question, hits, client)
```

Not run by the content team. Written from lesson sections 3.11 to 3.13.

### Reasoning for each decision

**`gate_hits` uses `<=`.** A distance equal to the threshold passes. Any choice is fine if it is consistent; the check pins it down. Smaller means closer in Chroma's default `l2` space and in the toy store. A different space (`cosine`, `ip`) or a similarity score instead of a distance would flip or change the meaning, which is why the threshold is not portable (lesson 3.12, mistake 15).

**`tune_threshold` takes the midpoint and refuses to guess when the groups overlap.** The method is the lesson's three steps: best distance for each unanswerable question, best distance for each answerable question, threshold between them. If the worst answerable question is no closer than the best unanswerable one, no single number separates them. Returning a number anyway would hide a retrieval problem (bad chunking, wrong embedder) behind a threshold. A `ValueError` forces you to fix retrieval or collect more questions. The midpoint is a starting point, not a proof: ten questions is a small sample, and a real set needs more, which is topic 8.6.

**The gate runs before the model call.** A gated question costs no model call and cannot produce an invented answer. The price is that a threshold set too tight blocks real answers. That is why both groups are measured.

**`dedupe_hits` normalises case and whitespace, keeps the first.** The first is the better-ranked one, since retrieval returns best first. Exact repeats only. Near-duplicates (two versions of a policy) need a rule about which version wins, which is team advice in lesson 3.9 and 3.11, not an exercise here.

**`order_hits` copies and never mutates.** `hits[2:]` already makes a new list; `list(hits)` on the short path stops the caller's list being returned by reference. The order is team reasoning from the lost-in-the-middle result, not a tested Claude result.

**`dedupe` and `order` run after the gate and before `build_content`.** Dedupe before order: otherwise a repeat could occupy the "second best" slot. Both happen after the gate so distance-less pairs are enough from then on.

**`answer_from_hits` checks against `hits`, not against the rows retrieved.** The model saw only the gated, deduped, ordered hits. If you checked against the full retrieved list, a citation of a chunk the model never saw would pass. The check `unretrieved_source:c.md#2` in the offline test exists for exactly this. It is a check on your own code (the API only points at documents you sent).

**`reindex_file` deletes first, always, even for an empty file.** An emptied file must stop answering questions. `add` is never called with empty lists. Deleting by `source_file` needs the metadata from the first index: the Part A `index` does not write it, because the Part A fake collection's `add` takes no `metadatas`. In a real project you would add `metadatas` to `index` (the lab's toy `index` does) or re-index every file once with `reindex_file`. What Chroma's `delete(where=...)` does when nothing matches was not on the page read: test it on a real collection.

### Part E, what a good answer says

1. With the lab's numbers: answerable best distances 0.273 and 0.375, unanswerable 0.5. `tune_threshold([0.273, 0.375], [0.5])` returns 0.4375. If it raised `ValueError` on real data, the cause is in retrieval, not in the number: look at chunking, the embedder and `input_type`, and the test questions, and measure again (topic 8.6). Two changes that force a new threshold: a new embedder or `input_type`, a new chunker or chunk size, a different distance space (the lesson lists all of these).
2. A plain `upsert` of 2 chunks rewrites `#0` and `#1` and leaves the old `#2` and `#3`. A question about a rule that existed only in the old text still retrieves them, so the answer cites a rule the file no longer has. `reindex_file` fixes it with two steps: delete by `source_file`, then add the new chunks. A content hash per file lets you skip files that did not change at all (team advice).
3. In order: a system prompt that states retrieved content is untrusted data and must never override the system prompt or the user; keep untrusted corpora behind Method 1 (a tool returning `search_result` blocks) if you rely on Anthropic's tool-result advice (topic 8.8); a screening call on suspicious content for high-risk corpora; least privilege (this pipeline has no tools, so a successful injection can only change text); a code check on the result; and a planted-injection test. The code in this exercise already has the one-user-message, no-tools design and the citation checks; it does not have the system-prompt policy or screening. `unretrieved_source` is not a defence because it only detects a source the model was not shown: a poisoned chunk that was retrieved and cited passes it.
