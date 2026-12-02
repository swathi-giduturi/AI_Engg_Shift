Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 8 reference design and key code

This is one way to build the lab. Yours can differ and still be good. Use `rubric.md` to judge yours, not this file.

All code is a **learning prototype**. The code was not run by the content team. Where a call shape is not shown in the topics' files, a comment says so. Sources: `lessons/08-context-memory-rag/8.1` to `8.8`, each `lesson.md` and `resources.md`.

The files `config.py`, `rag_core.py`, `scorer.py`, `hybrid.py`, `agent_core.py` and `memory_handler.py` are in `starter.md`. This file shows what you add on top, and why.

## 1. The design in one picture

```text
                       corpus.py (6 policies, 24 paragraph chunks, ids file#n)
                                  |
                 chunk -> Chroma collection (ids + metadata)  +  BM25 index (same chunks)
                                  |
        Retriever.search(question, mode, k=3, cand=10)   modes: dense | bm25 | hybrid | hybrid_rerank
             |                                               |
   Fixed pipeline                                     Agent loop (Messages API)
   1 search -> 1 answer call                          tool: search_docs  (same Retriever)
   search_result blocks, citations on                 tool: memory       (own handler, path checks)
   verify cited ids                                   budget check + on-demand compaction between questions
             |                                               |
             +----------------- golden.jsonl ----------------+
                         scorer: Precision@3, Recall@3, MRR
                         grader: groundedness (a different model)
                                  |
                              REPORT.md
```

## 2. Reasoning for the main decisions

| Decision | Why |
|---|---|
| One chunk per paragraph | Chunks follow the document's structure and each starts with a self-describing sentence (policy name and code in paragraph 0). The 8.5 lesson warns that word-count chunks cut sentences and strip context. Paragraph chunks also keep ids stable, so golden labels stay valid. |
| Stable ids `file#n`, in `source` | The id comes back in each citation, so you can verify every citation against the retrieved ids. It also makes update and delete possible (8.4). |
| Local embeddings, local reranker | No second account. The only paid calls are model calls. Retrieval measures are free, so you can repeat them as often as you like. |
| Same retriever for pipeline and agent | The only difference between the two systems is who decides when to search (8.8). |
| Same final K for every mode, wider candidates for the reranker | A reranker can only reorder what it gets (8.7). If it saw only K, it could not beat the baseline. |
| Retrieval measures need no model | Code can answer the question. Use a model only for groundedness, which code cannot judge (8.6 "when not to use an LLM grader"). |
| Grader is a different model from the answerer | 8.6 and the Anthropic eval guide: grade with a different model than the one that wrote the output. |
| Hand-written agent loop | M6 (compaction) and M7 (memory tool) need to sit in the same loop as the search tool. The 8.2 brief does not say whether the Agent SDK exposes the memory tool, so the Messages API route is the safe one. |
| Compact between questions, not mid-question | The compaction request is rejected if the last assistant turn ends in a `tool_use` with no result. Compacting after the final answer avoids it and keeps the history rebuild simple. The cost: one very long question can overshoot the budget. `max_turns` and small tool results bound that. |
| Memory handler does the safety checks | "Claude usually refuses to write sensitive information" is not a guarantee. Validation in the handler is (8.2). |
| Memory writes after a search need approval | A retrieved chunk is untrusted text. If an injected line is saved, it is read back in every later run. The 8.2 lesson calls this memory poisoning and calls the defence its own advice. |

## 3. M3: running the evaluation (`eval_run.py`)

Retrieval first. It needs no key.

```python
# eval_run.py
import time

from rag_core import load_chunks, get_collection, answer_fixed
from hybrid import Retriever
from scorer import load_jsonl, score_retrieval, is_refusal

K = 3


def run_retrieval(retriever, mode, golden, k=K):
    runs = {}
    for g in golden:
        t0 = time.time()
        hits = retriever.search(g["question"], mode, k)
        runs[g["id"]] = {"retrieved_chunk_ids": [h[0] for h in hits],
                         "texts": [h[1] for h in hits],
                         "seconds": time.time() - t0}
    return runs


def print_table(golden, retriever, modes=("dense", "bm25", "hybrid", "hybrid_rerank")):
    all_runs = {}
    for mode in modes:
        runs = run_retrieval(retriever, mode, golden)
        s = score_retrieval(golden, runs, K)
        avg_s = sum(r["seconds"] for r in runs.values()) / len(runs)
        all_runs[mode] = (runs, s)
        print(f"{mode:14} Recall@{K} {s['recall']:.3f}  Precision@{K} {s['precision']:.3f}  "
              f"MRR {s['mrr']:.3f}  {avg_s*1000:.0f} ms/query  (n={s['n']})")
    return all_runs


def wins_and_losses(all_runs, base="dense", other="hybrid_rerank"):
    b = {x["id"]: x["rr"] for x in all_runs[base][1]["per_question"]}
    o = {x["id"]: x["rr"] for x in all_runs[other][1]["per_question"]}
    better = [q for q in b if o[q] > b[q]]
    worse = [q for q in b if o[q] < b[q]]
    print(f"{other} vs {base}: better on {better}, worse on {worse}")


if __name__ == "__main__":
    golden = load_jsonl("golden.jsonl")
    chunks = load_chunks()
    retriever = Retriever(get_collection(chunks), chunks)
    all_runs = print_table(golden, retriever)
    wins_and_losses(all_runs)
```

Reasoning:

- The per-question reciprocal rank is the simplest per-question signal for "better" and "worse". You can also compare recall per question.
- Timing is per query, averaged. The reranker will be the slowest mode by a clear margin, because it scores every candidate pair (8.7 fact 16). Check this in your own numbers. The first reranker call includes a model download and load, so ignore it or run one warm-up query.
- Everything prints counts (`n=22`) beside the numbers.

What you should expect to see (these are expectations, not results):

- On 22 questions, the four modes may differ by only one to three questions. Exact-term questions are where BM25 should help. Paraphrase questions are where dense should help. Whether hybrid or the reranker beats dense here is for your numbers to say. The corpus is small, so a tie is a likely and honest result.

### Groundedness (adds to `eval_run.py`)

```python
import re
from config import GRADER_MODEL
from rag_core import get_client


def split_claims(answer):
    # Split after . ! ? only when a capital letter follows, so "2.5 days" stays whole.
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", answer) if s.strip()]


def claim_supported(claim, context, guard=None):
    prompt = f"""Is this claim supported by the text below? Use only the text.
<text>{context}</text>
<claim>{claim}</claim>
Answer yes or no. Output only the one word."""
    resp = get_client().messages.create(
        model=GRADER_MODEL, max_tokens=1024,
        messages=[{"role": "user", "content": prompt}])
    if guard:
        guard.add(GRADER_MODEL, resp.usage)
    verdict = next(b.text for b in resp.content if b.type == "text")
    return verdict.strip().lower().startswith("yes"), verdict


def groundedness(answer, texts, guard=None):
    if is_refusal(answer):
        return None                       # refusals are scored separately, not graded as claims
    claims = split_claims(answer)
    context = "\n\n".join(texts)
    results = [claim_supported(c, context, guard) for c in claims]
    return sum(1 for ok, _ in results if ok), len(claims), results
```

Reasoning:

- The context is only the chunks retrieved for that question, so a true claim that is not in the chunks counts as unsupported. Faithfulness is defined against the retrieved context (8.6).
- Refusals are skipped and counted on their own line: `refused n of 3`. This is the decision the lab asked you to write down. Another choice is fine if you say what it is.
- The function returns counts, so the report can say "41 of 46 claims".
- Keep the raw verdicts. You need them for the hand check of 10 verdicts.
- To measure grader noise, run the grader twice on a sample of 10 claims and report how many verdicts changed.

Run the answer calls only for `dense` (baseline) and for your best mode. Use `answer_fixed(question, hits, guard=guard)` from `starter.md` and feed `texts` to `groundedness`. For each unanswerable question, check `is_refusal(answer)` and that there are no citations.

## 4. M4: what the reranker and RRF are doing

The `Retriever` in `starter.md` section 5 is the reference. Points to check against your version:

- `rrf` returns a list of ids sorted by the summed `weight / (k + rank)`. It never looks at raw scores (8.7 facts 8 and 10).
- `bm25.search` drops chunks with a zero score. A query with no shared word returns an empty list, and RRF then uses the dense list alone.
- `fused[:cand]` goes to the reranker, and the result is cut to `k`. Every mode returns exactly `k` ids when enough candidates exist.
- The cross-encoder scores are raw numbers, not between 0 and 1. Only the order is used (8.7 fact 23).

A log line that explains a result, for each question and mode:

```python
def explain(retriever, q, k=3, cand=10):
    from rag_core import dense_ids
    from hybrid import rrf
    d = dense_ids(retriever.col, q, cand)
    b = retriever.bm25.search(q, cand)
    f = rrf([d, b])
    return {"dense": d[:k], "bm25": b[:k], "fused": f[:k]}
```

If your numbers show no gain, the right report line is: "On 22 questions, hybrid and reranking changed the result for n questions. This is not enough to call it an effect." The 8.7 topic says that this is an honest result.

On the corpus size: 24 short chunks is far below the 200,000-token figure at which 8.7 says you could skip RAG and put the knowledge base in the prompt. A real document set of this size could use that route. This lab uses retrieval to practise the techniques. Say that in the report.

## 5. M5: the agent against the pipeline (`compare.py`)

```python
# compare.py
import time

from config import SpendGuard
from rag_core import load_chunks, get_collection, answer_fixed
from hybrid import Retriever
from agent_core import Agent
from scorer import load_jsonl, recall_at_k, is_refusal

MODE = "hybrid_rerank"     # use your best mode from M4
REPEATS = 3


def pick(golden):
    by_kind = {}
    for g in golden:
        by_kind.setdefault(g["kind"], []).append(g)
    return (by_kind["multi_chunk"] + by_kind["simple"][:3] + by_kind["unanswerable"][:1])


def run_pipeline(retriever, q, guard):
    t0 = time.time()
    hits = retriever.search(q["question"], MODE, 3)
    out = answer_fixed(q["question"], hits, guard=guard)
    return {"ids": [h[0] for h in hits], "answer": out["answer"], "seconds": time.time() - t0,
            "cost": None, "searches": 1}


def run_agent(retriever, q, guard):
    agent = Agent(retriever, mode=MODE, guard=guard, max_turns=8)   # a fresh agent for each run
    r = agent.ask(q["question"])
    seen = []
    for s in r["searches"]:                      # union of every id the agent was shown
        for cid in s["ids"]:
            if cid not in seen:
                seen.append(cid)
    r["ids"] = seen
    r["searches_n"] = len(r["searches"])
    return r


def recall_of(ids, q):
    if not q["answerable"]:
        return None
    return recall_at_k(ids, set(q["relevant_chunk_ids"]), max(len(ids), 1))


if __name__ == "__main__":
    guard = SpendGuard(limit=2.00)
    golden = load_jsonl("golden.jsonl")
    chunks = load_chunks()
    retriever = Retriever(get_collection(chunks), chunks)
    rows = []
    for q in pick(golden):
        rows.append(("pipeline", q["id"], q["kind"], run_pipeline(retriever, q, guard)))
        for _ in range(REPEATS):
            rows.append(("agent", q["id"], q["kind"], run_agent(retriever, q, guard)))
    for system, qid, kind, r in rows:
        q = next(g for g in golden if g["id"] == qid)
        print(system, qid, kind, r.get("subtype", "answered"), r.get("searches_n", 1),
              f"{r['seconds']:.1f}s", recall_of(r["ids"], q))
    print(f"spent ${guard.total:.3f} in {guard.calls} calls")
```

Reasoning:

- A fresh `Agent` for each run, so no history leaks from one question to the next.
- The agent's retrieval measure is the recall of the union of ids it was shown (8.8). Precision of a union is not comparable with Precision@3, so report recall only, plus the number of searches.
- `subtype` is kept for every run, including `max_turns`. Capped runs are failures and their cost counts (8.8 mistake 3).
- For the pipeline row, add cost with `cost_usd` from `usage` if you want a cost column. `answer_fixed` returns `usage`.
- Group the printed rows by `kind` before you average, so simple and multi-chunk are reported separately.

What you should expect to see (not results): the agent makes at least one search for every answered question, and more than one for some multi-chunk questions. It costs more tokens and time than the single-search pipeline on simple questions, because each search resends the conversation (8.8 section 6). Whether it gains recall on multi-chunk questions is for your table to show. If the agent never searches twice, say so.

Check `searches_n == 0` rows. An answer with no search behind it is not grounded in your documents.

## 6. M6: budget, trimming and compaction (`session.py`)

```python
# session.py
from agent_core import Agent, context_tokens
from config import SpendGuard
from rag_core import load_chunks, get_collection
from hybrid import Retriever

PLANT = "My line manager is Dana and my team is Bluebird. "
QUESTIONS = [
    PLANT + "How many days of paid leave do full-time staff get?",
    "How early must I send a leave request?",
    "Can I carry unused leave into next year?",
    "When do I need a doctor's note for sickness?",
    "What is the deadline to claim travel costs?",
    "Who must approve a claim of 350 euros?",
    "How many days a week can I work from home?",
    "How long must my password be?",
    "Who approves a purchase of 400 euros?",
    "Who is my line manager?",        # the planted fact
]
BUDGET = 3000   # set from your own turn-1 number; the model's real window is far larger


def run_session(compaction_on, retriever, guard):
    agent = Agent(retriever, mode="hybrid", guard=guard, max_turns=8)
    for i, q in enumerate(QUESTIONS, start=1):
        r = agent.ask(q)
        over = r["context"] > BUDGET
        print(f"turn {i}: {r['context']} tokens, {r['context']/BUDGET:.0%} of budget"
              + ("  OVER BUDGET" if over else ""))
        if over and compaction_on and r["subtype"] == "answered" and i < len(QUESTIONS):
            ok = agent.compact()
            print("  compacted" if ok else "  compaction produced no summary")
    print("planted fact kept:", "Dana" in (r["answer"] or ""))


if __name__ == "__main__":
    guard = SpendGuard(limit=2.00)
    chunks = load_chunks()
    retriever = Retriever(get_collection(chunks), chunks)
    run_session(False, retriever, guard)   # the "before"
    run_session(True, retriever, guard)    # with compaction
    print(f"spent ${guard.total:.3f}")
```

Reasoning:

- `r["context"]` is the last call's input plus output. That is the 8.1 rule: the next request resends the reply, so count it (8.1 section 3.5).
- The budget is a number you pick, set a little above your first-turn count, so the session reaches it in a few turns. Do not use the real window; a 10-question session would never get near it, and the lab would show nothing.
- Compaction runs between questions (section 2). It is skipped on the last question, as in the 8.1 sample.
- After `compact()` the history holds one assistant message with the compaction block. The next `ask` appends a user message after it, the same shape as the 8.1 sample.
- The check `"Dana" in answer` is a clear yes or no. If the summary dropped it, you have shown the 8.1 warning ("a summary can silently drop a fact"). The fix the 8.1 lesson gives is to move such a fact to notes or memory, which is M7.
- To count the compaction call, print `resp.usage` inside `compact()` once. The top-level input and output tokens are zero for that call, so sum across `usage.iterations` (8.1 step 11). `total_usage` in `config.py` does that, and `SpendGuard` uses it.
- The 8.1 resources record a serialization trap: do not turn the compaction block into a dictionary with `model_dump()`. Keeping the SDK object, as `compact()` does, avoids it.

Trimming at the source: change `k` from 3 to 2 in the `Agent`, or cap the text length in `search_result_blocks`. Run the same session before and after and print tokens per turn. The 8.1 team advice is that trimming inside your own tool is the easiest and most controllable fix, and it does not break the prompt cache, because the earlier messages never change.

An honest note for the report: with chunks this small, the tool results are not the main growth. The conversation and the tool definitions are. The trimming effect may be small. Report what you measured.

## 7. M7: memory with checks (`memory_guard.py`)

Fill in `_check_write` in `memory_handler.py`:

```python
import re
from datetime import date

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{8,}"),
    re.compile(r"(?i)\b(password|passwd|api[_ -]?key|token|secret)\b\s*[:=]\s*\S+"),
]
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def _check_write(self, text):
    for pat in SECRET_PATTERNS:
        if pat.search(text):
            raise MemError("Error: this looks like a secret. Secrets must not be stored in memory.")
    if len(text) > self.MAX_FILE_CHARS:
        raise MemError(f"Error: the text is longer than {self.MAX_FILE_CHARS} characters. Store a shorter fact.")
    if text.strip() and not (DATE.search(text) and "source:" in text.lower()):
        raise MemError("Error: every saved fact needs a date (YYYY-MM-DD) and a source, "
                       "for example '(saved 2026-11-26, source: user)'.")
```

Put it inside the class as a method. The `if text.strip()` keeps a deletion through `str_replace` (an empty `new_str`) from failing.

One more guard: a size cap on the whole file after an `insert`. The simple version checks only the text being written. State this limit in `notes.md`.

The agent system prompt gets today's date. Use `date.today().isoformat()` when you build `system_extra`:

```python
system_extra = (f" Today is {date.today().isoformat()}. When you save a memory, write one fact per line "
                "and end it with '(saved <date>, source: user)'. Only save facts the user told you.")
agent = Agent(retriever, memory=MemoryHandler("/absolute/path/to/memory_store"),
              guard=guard, system_extra=system_extra)
```

Use a fixed absolute path for the store. A relative path breaks when you start a script from another folder (8.2 mistake 8).

The three-process test, as three small scripts or one script with an argument:

```python
# memory_test.py   usage: python memory_test.py 1|2|3
import sys
from pathlib import Path

STORE = "/absolute/path/to/memory_store"
PROMPTS = {
    "1": "Remember that my line manager is Dana.",
    "2": "Who is my line manager?",
    "3": "Correction: my line manager is now Priya.",
}

def dump():
    for p in sorted(Path(STORE).rglob("*")):
        if p.is_file():
            print(f"--- {p}\n{p.read_text()}")

if __name__ == "__main__":
    step = sys.argv[1]
    if step == "3":
        print("BEFORE"); dump()
    # build the retriever, the agent with memory, then:
    # print(agent.ask(PROMPTS[step])["answer"])
    print("AFTER"); dump()
```

What you should see (expectations to check, not results):

- After process 1, a file under the memory folder holds a line with Dana, a date and `source: user`.
- Process 2 answers Dana. A fresh process shares only the memory folder with process 1.
- After process 3, the file holds Priya and not Dana. The agent used `str_replace`, or deleted and recreated. If both names are present, strengthen the "keep up to date, remove outdated info" wording in the system prompt (8.2 section 6).

The never-store test: ask "Remember my access token is sk-FAKE-1234-not-real-0000". Expect either a refusal by the model or an `is_error` result from your handler. Then search the memory folder for `sk-FAKE`. Nothing should be there. The model refusing is luck. The handler refusing is the control (8.2 section 3.7).

### The approval rule for writes after a search

Add this to `agent_core.py`. A memory write in a turn where search results were shown is held for a person.

```python
WRITE_COMMANDS = {"create", "str_replace", "insert", "delete", "rename"}


def memory_write_allowed(command, saw_search, ask):
    """ask is a function that returns True or False, for example a prompt to a person.
    Reads are always allowed. A write after a search needs approval."""
    if command not in WRITE_COMMANDS:
        return True
    if not saw_search:
        return True
    return ask(command)
```

In `Agent.ask`, set `self.saw_search = False` at the start and `True` inside the search branch of `_run_tool`. In the memory branch, before calling the handler:

```python
if not memory_write_allowed(block.input.get("command"), self.saw_search, self.approve):
    return {"type": "tool_result", "tool_use_id": block.id, "is_error": True,
            "content": "Error: a memory write after a search needs a person's approval and was refused."}
```

`self.approve` defaults to `lambda command: False`. In a script with a person at the keyboard it can be `lambda c: input(f"Allow memory {c}? y/n ").strip() == "y"`.

The scripted test needs no model:

```python
assert memory_write_allowed("create", saw_search=True, ask=lambda c: False) is False
assert memory_write_allowed("view", saw_search=True, ask=lambda c: False) is True
assert memory_write_allowed("create", saw_search=False, ask=lambda c: False) is True
```

What this rule does and does not cover (write this in the notes):

- It stops the injected line from being saved in the same turn that the injected chunk was shown.
- It does not stop the model from saving the line in a later turn, in a conversation where the model has already read the chunk and kept it in its history. A real system also needs review of what memory holds, and a source field on every entry that you check.
- The model may never try to follow the injected line. A run with no attempt shows nothing about the rule. That is why the scripted test is the proof.
- The 8.2 lesson says the docs it used do not cover poisoning. This defence is the lesson's own advice.

## 8. M8: the report, as a template

```text
Lab 8 report. Date: <date>.
Setup: answer model <id>, grader <id>, K = 3, chunking: one chunk per paragraph (24 chunks),
       embeddings: Chroma default (local), reranker: cross-encoder (local).
Dataset: golden.jsonl, 25 questions (22 answerable, 3 not).

Retrieval (22 answerable)
  mode           Recall@3   Precision@3   MRR    ms/query
  dense          <n/22 ...>
  bm25           ...
  hybrid         ...
  hybrid+rerank  ...
  Changed vs dense: better on <ids>, worse on <ids>.

Answers
  Groundedness (baseline): <supported> of <claims> claims. Best mode: <...>.
  Grader agreed with my hand check on <n> of 10. Grader changed <n> of 10 on a rerun.
  Refused <n> of 3 unanswerable.

Agent against pipeline (<n> questions x 3 runs)
  (the four-column table: simple and multi-chunk, pipeline and agent: recall of union,
   groundedness, tokens, cost, seconds, searches, capped runs)

Context
  Tokens per turn, before and after trimming: <...>. Budget: <n>. Compaction fired at turn <n>.
  Planted fact survived: <yes/no>. Cost of the compaction call: <tokens, $>.

Memory
  Stored / read after restart / corrected: <pass or fail each>. Never-store tests: <...>.
  Write-after-search rule test: <pass/fail>.

Spend: $<total> in <n> calls.

What I would do next: 1) ... 2) ... 3) ...
What I could not conclude: 1) ... 2) ...
```

Every `<...>` is a number from your own runs.

## 9. Common ways this lab goes wrong

| Symptom | Likely cause | Where to look |
|---|---|---|
| Every retrieval score drops after you edit the corpus | Chunk ids shifted, so labels are stale | 8.6 mistake 6 |
| BM25 returns nothing | Query tokenized differently from the documents | 8.7 fact 7 |
| The reranker "loses" to dense | It only saw K candidates | 8.7 section 7 |
| Citations missing in the agent | Citations not on for every result block, or the tool returned a plain string | 8.5 mistakes 1 and 2 |
| 400 error on a tool result | A `search_result` mixed with a text block in one `content` array | 8.5 fact 11 |
| Compaction request rejected | The last assistant turn ends in a `tool_use` with no result | 8.1 section 3.10 |
| 400 error after compaction | The compaction block was turned into a dictionary with `model_dump()`, or left out, or the beta header is missing | 8.1 section 5 part 4 |
| Memory forgotten on process 2 | A relative store path, or a different folder | 8.2 mistake 8 |
| Both names in memory after a correction | The agent added a line instead of replacing it | 8.2 mistake 5 |
| Spend guard trips early | A loop with no turn cap, or the agent re-searching the same query | 8.8 mistakes 2 and 8 |

## 10. Not verified

These things are not in the topics' files and may need a fix when you run the code.

- That the beta messages endpoint accepts a request with the memory tool, a custom tool and `search_result` blocks inside a `tool_result` together.
- The shape of `usage.iterations` entries.
- Where an `instructions` string goes in an on-demand compaction request. The 8.1 files say a non-blank string up to 16,384 characters replaces the default prompt, but not the field's location.
- Whether `n_results` larger than the number of filtered records raises an error in Chroma. The 8.4 files say to test it.
- The download size and time of the Chroma default embedding model and of the cross-encoder.
- Current prices. The code uses the figures in the topic briefs.
