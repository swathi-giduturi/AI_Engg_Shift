# 8.7 Exercise: a hybrid retrieval library with a checked report

**Time:** about 2 hours. **Cost:** none. Local route only: `rank-bm25`, `sentence-transformers`, `numpy`. No API key.

**Prerequisite state:** the lab environment from `lab.md` (same virtual environment). Work in a new folder, `ex87/`. This is a different task from the lab. In the lab you followed the code. Here you design the functions yourself, with a different dataset, and make them testable without loading a model.

## Goal

Write a small, tested library `hybrid_kb.py` that does BM25 search, weighted rank fusion and reranking, plus a script `report.py` that measures four configurations and explains the results. The data is an IT helpdesk knowledge base.

## Start from a blank file

Create `hybrid_kb.py` empty. Create the three data files below first.

`kb_chunks.json`

```json
{
  "h01": "Connect to the VPN before opening the finance portal; the client is called NetLink.",
  "h02": "Error E-4021 means the VPN certificate has expired and must be renewed in the self-service portal.",
  "h03": "To add an office printer, open Settings and choose Add Printer; the queue name is on the printer label.",
  "h04": "Use the self-service portal to reset a forgotten password; the link expires after 15 minutes.",
  "h05": "Lost phone? Ask the helpdesk to remove the old device, then enrol the new one for multi-factor codes.",
  "h06": "New software needs approval from your manager and a ticket in category SW-REQ.",
  "h07": "Laptops are backed up every night at 02:00 when connected to power and the network.",
  "h08": "Guests use the network Guest-Net; staff devices join Corp-Net automatically.",
  "h09": "Access to a shared drive is granted by its owner, not by the helpdesk.",
  "h10": "Forward suspicious emails to the phishing mailbox and do not click any links."
}
```

`kb_golden.jsonl`

```json
{"id": "g01", "question": "What does E-4021 mean?", "reference_answer": "The VPN certificate has expired.", "relevant_chunk_ids": ["h02"], "answerable": true}
{"id": "g02", "question": "Which ticket category do I use for new software?", "reference_answer": "SW-REQ.", "relevant_chunk_ids": ["h06"], "answerable": true}
{"id": "g03", "question": "My authenticator device was stolen, how do I get back in?", "reference_answer": "Ask the helpdesk to remove the old device.", "relevant_chunk_ids": ["h05"], "answerable": true}
{"id": "g04", "question": "I cannot remember my login secret", "reference_answer": "Use the self-service portal.", "relevant_chunk_ids": ["h04"], "answerable": true}
{"id": "g05", "question": "How do I get the finance portal over a remote link?", "reference_answer": "Connect to the VPN first.", "relevant_chunk_ids": ["h01"], "answerable": true}
{"id": "g06", "question": "When do my files get saved automatically?", "reference_answer": "Every night at 02:00.", "relevant_chunk_ids": ["h07"], "answerable": true}
{"id": "g07", "question": "Who decides whether I can open the team folder?", "reference_answer": "The owner of the shared drive.", "relevant_chunk_ids": ["h09"], "answerable": true}
{"id": "g08", "question": "What is the queue name of a printer and where is it?", "reference_answer": "On the printer label.", "relevant_chunk_ids": ["h03"], "answerable": true}
{"id": "g09", "question": "How do I book a meeting room?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
```

`kb_dense.json` (a simulated dense search, as in the lab: hand-written ranked lists, not a real embedding model; each is keyed by question ID)

```json
{
  "g01": ["h01", "h04", "h02", "h05", "h06", "h07"],
  "g02": ["h06", "h03", "h09", "h07", "h05", "h04"],
  "g03": ["h05", "h04", "h01", "h08", "h09", "h10"],
  "g04": ["h04", "h05", "h06", "h01", "h09", "h08"],
  "g05": ["h03", "h08", "h01", "h09", "h05", "h10"],
  "g06": ["h07", "h08", "h03", "h09", "h10", "h01"],
  "g07": ["h09", "h06", "h05", "h03", "h08", "h01"],
  "g08": ["h08", "h03", "h04", "h06", "h01", "h07"],
  "g09": ["h08", "h03", "h06", "h01", "h02", "h07"]
}
```

## Requirements

### Part A: `hybrid_kb.py`

Write these six functions with exactly these names and signatures. Chunk IDs are strings. `chunks` is a dict of chunk ID to text.

1. `tokenize(text) -> list[str]`: lowercase, keep only runs of letters and digits.
2. `make_bm25_search(chunks) -> search`: builds the index once and returns a function `search(query, n) -> list[str]` of chunk IDs, best first, with at most `n` items. Chunks with a score of zero are not returned.
3. `rrf(ranked_lists, k=60, weights=None) -> list[str]`: Reciprocal Rank Fusion, ranks counted from 1. `weights` is an optional list with one multiplier per list (default: 1.0 for each). Raise `ValueError` if the weights list is the wrong length. The result holds every distinct chunk once. `k` must not limit the number of results.
4. `rerank(query, candidate_ids, chunks, top_k, order_fn) -> list[str]`: `order_fn(query, passages)` receives the query and the candidate **texts** (in the order of `candidate_ids`) and returns a list of positions in `passages`, best first. `rerank` maps positions back to chunk IDs and returns at most `top_k`. This keeps the reranker replaceable and the function testable without a model.
5. `cross_encoder_order_fn() -> order_fn`: loads `cross-encoder/ms-marco-MiniLM-L6-v2` once and returns a real `order_fn` for `rerank`.
6. `explain(query, chunks, dense_search, bm25_search, order_fn, candidates, final_k) -> list[dict]`: runs dense search, BM25, fusion and rerank on all fused candidates (fused list cut to `candidates`). Returns one dict per candidate, in final (reranked) order, with these keys: `id`, `dense_rank`, `bm25_rank`, `fused_rank`, `rerank_rank` (all ranks count from 1; `None` where the chunk was not in that list), and `kept` (`True` if `rerank_rank <= final_k`).

Also write `recall_at_k(got, relevant, k) -> float`.

### Part B: `report.py`

With `FINAL_K = 2` and `CANDIDATES = 6`, load the three data files, skip questions with no relevant chunk, and print:

1. A line stating how many questions were scored and how many skipped.
2. A table with one row per configuration, each showing Recall@2, the count of questions fully found (for example `6/8`) and milliseconds per query:
   - `dense only`
   - `bm25 only`
   - `hybrid (RRF)`
   - `hybrid + rerank`
   - `hybrid (bm25 weight 2.0)`: RRF with weights `[1.0, 2.0]`, no reranker. Note: the Azure page documents weights only for vector queries in a hybrid query (a multiplier, default 1.0, scaling a list's reciprocal-rank score). Weighting the BM25 list is the content team's extension of the same formula, `weight / (k + rank)`. It is not shown on the Azure page, so treat it as an experiment to test on your data.
3. For every row except `dense only`: the question IDs it won and lost against `dense only`.
4. The `explain` output for every question where `hybrid + rerank` lost against `dense only`, or if there is none, for `g01`.

Then write `findings.md` (6 to 10 lines, your own words): what each stage changed, whether the weighted row is justified by this data, which differences are within noise, and what stage 1 could never have fixed.

### Part C: measure on your own 8.6 dataset

The topic outcome is the measured effect of each stage on your 8.6 dataset, so the synthetic helpdesk set alone is not enough.

1. Run `report.py` (or lab step 14) on your own 8.6 `golden.jsonl`, with your 8.5 chunks and your real dense search in place of `kb_dense.json`. Keep your 8.6 `FINAL_K`, and set `CANDIDATES` to at least 3 times `FINAL_K`.
2. Write the results to `findings_8_6.md`. It must contain the four-row table (`dense only`, `bm25 only`, `hybrid (RRF)`, `hybrid + rerank`) with Recall@K, the count of questions fully found out of the number scored, and ms per query. It must also list the wins and losses against dense only by question ID, say which differences are within noise, and say what you would do next.
3. Fallback: if your 8.6 work is unusable, say so on the first line of `findings_8_6.md` and give the reason. Then run the same four rows on the synthetic set from the lab and report those instead.

### Part D: contextual retrieval library (added 2026-11)

**Cost:** none. The model call is replaced by a fake in every required step, and the contexts for the report are hand-written. No API key.

Start from a blank file `contextual_kb.py`. Create these data files first. All data is invented.

`kb_ctx_chunks.json`

```json
{
  "v1": "It expires after 90 days and must be renewed.",
  "v2": "It expires after 15 minutes.",
  "v3": "Use code HW-12 on the ticket.",
  "v4": "The fee is 25 euros.",
  "v5": "Staff devices join Corp-Net automatically."
}
```

`kb_ctx_docs.json` (the whole documents, and which document each chunk came from)

```json
{
  "docs": {
    "vpn_guide": "VPN guide. Staff connect to the company network with the NetLink client. The VPN certificate is checked at each login. It expires after 90 days and must be renewed.",
    "account_guide": "Account guide. Passwords are reset in the self-service portal. A reset link is emailed to you. It expires after 15 minutes.",
    "device_policy": "Device policy. Request a laptop replacement through a ticket. Use code HW-12 on the ticket. A lost staff badge can be replaced at reception. The fee is 25 euros. Staff devices join Corp-Net automatically."
  },
  "doc_of": {"v1": "vpn_guide", "v2": "account_guide", "v3": "device_policy", "v4": "device_policy", "v5": "device_policy"}
}
```

`kb_ctx_golden.jsonl`

```json
{"id": "k1", "question": "How long is a VPN certificate valid before renewal?", "reference_answer": "90 days.", "relevant_chunk_ids": ["v1"], "answerable": true}
{"id": "k2", "question": "When does the password reset link stop working?", "reference_answer": "After 15 minutes.", "relevant_chunk_ids": ["v2"], "answerable": true}
{"id": "k3", "question": "Which code goes on a laptop replacement ticket?", "reference_answer": "HW-12.", "relevant_chunk_ids": ["v3"], "answerable": true}
{"id": "k4", "question": "How much does a replacement badge cost?", "reference_answer": "25 euros.", "relevant_chunk_ids": ["v4"], "answerable": true}
{"id": "k5", "question": "How do staff devices connect to Corp-Net?", "reference_answer": "Automatically.", "relevant_chunk_ids": ["v5"], "answerable": true}
```

`kb_ctx_mock.json` (hand-written stand-ins for model-written contexts, keyed by chunk ID)

```json
{
  "v1": "From the VPN guide: how long the VPN certificate is valid before it must be renewed.",
  "v2": "From the account guide: how long the password reset link in the self-service portal works before it expires.",
  "v3": "From the device policy: which code goes on the ticket when requesting a laptop replacement.",
  "v4": "From the device policy: the cost of a replacement badge when the old one is lost.",
  "v5": "From the device policy: how staff devices connect to Corp-Net."
}
```

Write these three functions in `contextual_kb.py` with exactly these names and signatures:

7. `build_contexts(chunks, doc_of, docs, situate_fn, cache_path) -> dict`: returns a context for every chunk ID in `chunks`. `situate_fn(chunk_id, doc_text, chunk_text) -> str` is passed in (a fake in tests; in real use a wrapper around a Claude call that returns the reply text). If `cache_path` exists, load it first and do not call `situate_fn` for chunk IDs already in it. Every newly generated context is saved to `cache_path` as JSON before moving on, so a crash loses at most one.
8. `contextualize(chunks, contexts) -> dict`: chunk ID to `context + "\n\n" + chunk`. Raise `ValueError` if any chunk has no context. Do not change the `chunks` dict you were given.
9. `show(chunk_id, chunks, contexts) -> str`: a text for human review with the context and the original chunk on separate, labelled lines. The label for the context must say it is generated and not source.

Then write `report_ctx.py`. It loads the four files, uses a fake `situate_fn` that returns the entry from `kb_ctx_mock.json`, builds contexts into `ctx_cache.json`, and prints a table with `FINAL_K = 1`: `plain bm25` (on the original chunks) and `contextual bm25` (on `contextualize` output), each with Recall@1, the count fully found out of 5, and ms per query. It then prints the questions each row found and missed. Reuse `make_bm25_search` and `recall_at_k` from Part A. Run it twice and confirm the second run makes no `situate_fn` calls (print a call counter).

Write `findings_ctx.md` (5 to 8 lines, your own words): what changed and for which questions; why the hand-written contexts make this result unreliable (who wrote them, and when, relative to the questions); why 5 questions cannot show an effect; which text the answer step would be given and why; and how you would estimate the cost of a real run on your 8.6 chunks before starting it (what you would count, and where you would get the price).

**Optional, paid (skip unless you want to):** replace the fake with a real `situate_fn` (the lesson's Part 5 call, reading `response.content[0].text`), run it on these five chunks only, and rerun the report with real contexts. Set `ANTHROPIC_API_KEY` in your shell, never in a file. Keep the JSON cache so a rerun costs nothing.

## Constraints

- Same `FINAL_K` in every row. The reranker gets the wider fused candidate list, and its output is cut to `FINAL_K`.
- One tokenizer, used for both chunks and queries.
- No framework for search or fusion. Write `rrf` yourself. `rank_bm25` and `sentence_transformers` are the only search libraries.
- No printing inside `rerank` or `search` (it would distort the timing).
- No API key, no secret in any file.
- Use different names for RRF's `k` and the result count (for example `rrf_k` or `k` for fusion and `final_k` or `top_k` for results).
- (added 2026-11, Part D) The required steps make no API call and need no key. Contexts are cached to a JSON file keyed by chunk ID. The index is built from `context + chunk`, but any answer step would receive either the original chunk, or the context labelled as generated and kept separate from the chunk. Never the merged, unlabelled `context + chunk` text. Do not write the questions after reading the contexts if you do the optional real run.

## How to check it works

1. Save `check_hybrid.py` below next to your files and run `python check_hybrid.py`. Every line must start with `PASS`. It uses fakes, so it needs no model download.

```python
import hybrid_kb as h

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

check("tokenize lowercases and splits on punctuation",
      h.tokenize("Error E-4021!") == ["error", "e", "4021"])

small = {"a": "Error E-4021 means the certificate expired.",
         "b": "Printers are added in Settings.",
         "c": "Passwords are reset in the portal."}
search = h.make_bm25_search(small)
check("bm25 finds the exact code", search("What is E-4021?", 3) == ["a"])
check("bm25 returns nothing when no word matches", search("zzz qqq", 3) == [])
check("bm25 respects n", len(search("the", 1)) <= 1)

dense, bm = ["c3", "c1", "c4"], ["c2", "c3"]
check("rrf worked example", h.rrf([dense, bm]) == ["c3", "c2", "c1", "c4"])
check("rrf deduplicates", len(h.rrf([dense, bm])) == 4)
check("rrf weights change the order",
      h.rrf([dense, bm], weights=[0.0, 1.0])[:2] == ["c2", "c3"])
check("rrf k does not limit results",
      len(h.rrf([["a", "b", "c", "d", "e"]], k=2)) == 5)
try:
    h.rrf([dense, bm], weights=[1.0])
    check("rrf rejects wrong weights length", False)
except ValueError:
    check("rrf rejects wrong weights length", True)

calls = []
def reverse_order(query, passages):
    calls.append(list(passages))
    return list(range(len(passages)))[::-1]

words = {"a": "alpha", "b": "beta", "c": "gamma"}
out = h.rerank("q", ["b", "c", "a"], words, 2, reverse_order)
check("rerank maps positions back to candidate ids", out == ["a", "c"])
check("rerank sends texts in candidate order", calls[0] == ["beta", "gamma", "alpha"])
check("rerank cuts to top_k", len(out) == 2)

texts = {"a": "t1", "b": "t2", "c": "t3", "d": "t4"}
rows = h.explain("q", texts,
                 lambda q, n: ["a", "b", "c"][:n],
                 lambda q, n: ["c", "a"][:n],
                 reverse_order, candidates=4, final_k=2)
by_id = {r["id"]: r for r in rows}
check("explain returns candidates in reranked order", [r["id"] for r in rows] == ["b", "c", "a"])
check("explain ranks for a chunk in one list only",
      (by_id["b"]["dense_rank"], by_id["b"]["bm25_rank"], by_id["b"]["fused_rank"], by_id["b"]["rerank_rank"])
      == (2, None, 3, 1))
check("explain ranks for a chunk in both lists",
      (by_id["a"]["dense_rank"], by_id["a"]["bm25_rank"], by_id["a"]["fused_rank"], by_id["a"]["rerank_rank"])
      == (1, 2, 1, 3))
check("explain marks kept chunks", (by_id["b"]["kept"], by_id["c"]["kept"], by_id["a"]["kept"]) == (True, True, False))
```

2. Run `python report.py`. Sanity number: the `dense only` row must show Recall@2 of `0.75` and `6/8` fully found. If it does not, your recall function or your data loading is wrong. Eight questions scored, one skipped.
3. Read `findings.md` aloud. Every sentence about a difference must name a count of questions, not just a percentage.
4. Check that `findings_8_6.md` exists, has the four rows with counts and latency, lists wins and losses, and does not claim an effect that is within a question or two of noise.
5. (added 2026-11) Save `check_ctx.py` below next to `contextual_kb.py` and run it. Every line must start with `PASS`. It uses a fake `situate_fn`, so it needs no key and makes no API call.

```python
import json, os, tempfile
import contextual_kb as c

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

chunks = {"a": "alpha text", "b": "beta text"}
doc_of = {"a": "d1", "b": "d1"}
docs = {"d1": "whole document"}
calls = []

def fake(chunk_id, doc, chunk):
    calls.append((chunk_id, doc, chunk))
    return "ctx-" + chunk_id

path = os.path.join(tempfile.mkdtemp(), "ctx.json")
out = c.build_contexts(chunks, doc_of, docs, fake, path)
check("returns a context for every chunk", out == {"a": "ctx-a", "b": "ctx-b"})
check("situate_fn gets id, whole document and chunk", calls[0] == ("a", "whole document", "alpha text"))
check("one call per chunk", len(calls) == 2)
with open(path) as f:
    check("contexts are saved to disk", json.load(f) == out)

calls.clear()
again = c.build_contexts(chunks, doc_of, docs, fake, path)
check("second run makes no calls and returns the same contexts", calls == [] and again == out)

with open(path, "w") as f:
    json.dump({"a": "ctx-a"}, f)
calls.clear()
c.build_contexts(chunks, doc_of, docs, fake, path)
check("only missing chunks are generated", [x[0] for x in calls] == ["b"])

texts = c.contextualize(chunks, out)
check("contextualize prepends the context", texts["a"] == "ctx-a\n\nalpha text")
check("contextualize leaves the original chunks unchanged", chunks["a"] == "alpha text")
try:
    c.contextualize(chunks, {"a": "ctx-a"})
    check("contextualize rejects a missing context", False)
except ValueError:
    check("contextualize rejects a missing context", True)

shown = c.show("a", chunks, out)
check("show keeps the chunk text and the context, labelled",
      "alpha text" in shown and "ctx-a" in shown and "CONTEXT" in shown and "CHUNK" in shown)
check("show puts the context and the chunk on different lines",
      shown.splitlines()[0] != shown.splitlines()[-1] and "alpha text" not in shown.splitlines()[0])
```

6. (added 2026-11) Run `python report_ctx.py`. Sanity facts, from the data: `plain bm25` for k1 must return an empty list or a wrong chunk, because "VPN certificate valid before renewal" shares no word with "It expires after 90 days and must be renewed."; k5 should be found by both rows, because its words are already in the chunk. Beyond that, no number is promised, because the content team did not run this code. Read `findings_ctx.md` aloud and check that it says the contexts were hand-written and that 5 questions prove nothing.
7. Grade yourself with `rubric.md` before you open `solution.md`.
