Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.3 Lab — one mock question, start to finish

You will run the two small pieces of code from the lesson, do the pass-mark arithmetic by hand, then run one full question cycle (question, answer, follow-up, score, check, record) on your own project.

Time: about 60 minutes for steps 1 to 8, plus about 90 minutes for steps 9 to 16 (added 2026-11, deepening). Cost: nothing, unless you choose the optional step 8, which uses a paid API. Steps 9 to 15 run offline with stand-ins and cost nothing. Step 16 is optional and downloads a package with `npx`.

## Setup

1. Python 3 (any current version) and a text editor. No Python packages to install. Step 15 part B also needs `jq` (`brew install jq` on macOS) and a shell. Step 16 needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+.
2. Make a scratch folder, for example `mock-lab`, and open a terminal in it.
3. Environment variables: none are needed. The optional step 8 needs an API key if you call Claude from code. Set it in your shell only, never type it into a file:
   `export ANTHROPIC_API_KEY=...` (use your own key from topic 2.1; do not paste a real key into any file in this lab).
4. Have these open but closed before you answer anything: your `DECISIONS.md` and your Lab 10 and Lab 13 notes (the lesson's security and production-debugging questions use them).
5. Use a scratch notes file, `notes_practice.md`, for this lab. Rows go into the real `INTERVIEW_NOTES.md` only for real rounds.

---

## Step 1 — the exact-match grader

Create `grader.py`:

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

Create `try_grader.py` in the same folder:

```python
from grader import evaluate_exact_match

cases = [
    ("  Paris \n", "paris"),
    ("PARIS", "Paris"),
    ("Paris.", "paris"),
    ("The capital is Paris", "Paris"),
    ("", "paris"),
    ("Paris", " Paris "),
]
for output, answer in cases:
    print(repr(output), repr(answer), evaluate_exact_match(output, answer))
```

Run: `python try_grader.py`

**You should see**

```
'  Paris \n' 'paris' True
'PARIS' 'Paris' True
'Paris.' 'paris' False
'The capital is Paris' 'Paris' False
'' 'paris' False
'Paris' ' Paris ' False
```

**Why.** `.strip()` and `.lower()` are applied to the model output, so spaces and capitals do not matter there. A right answer with a full stop or extra words returns `False`: this is the brittleness the lesson names for code-based graders. The last line shows that `.strip()` is applied only to the model output, not to `correct_answer`. In a round, this is the evidence for "when I would not use it".

## Step 2 — pass@k and pass^k

Create `passk.py`:

```python
p = 0.75
print("k  pass@k  pass^k")
for k in (1, 2, 3, 5):
    at_least_one = 1 - (1 - p) ** k
    all_succeed = p ** k
    print(f"{k}  {at_least_one:.4f}  {all_succeed:.4f}")
```

Run it.

**You should see**

```
k  pass@k  pass^k
1  0.7500  0.7500
2  0.9375  0.5625
3  0.9844  0.4219
5  0.9990  0.2373
```

**Why.** pass@k is the chance of at least one success in k tries, so it rises with k. pass^k is the chance that all k tries succeed, so it falls. The k=3 row, 0.4219, matches the source's example (75% per trial gives about 42% for three out of three). The two formulas are plain arithmetic that assumes each trial is independent with the same chance. That assumption is ours, not the source's. Now say out loud, without looking: "Is 3 out of 4 good enough to ship?" Your answer must start with "it depends on whether the user needs it to work once or every time".

## Step 3 — recall the MCP tool shape

1. Close the lesson. In a file `tools_list.json`, write from memory a `tools/list` reply with one tool. Include `jsonrpc`, `id`, `result`, a `tools` array, and for the tool its four fields.
2. Now open the lesson, section 5, and compare. Fix your file so it is valid JSON. Check that you can explain the last three fields in one line each: `resultType` `"complete"` marks the result, `ttlMs` is a freshness hint in milliseconds (`300000` means the list can be cached for five minutes), and `cacheScope` says who may reuse the response.
3. Create `check_tool.py`:

```python
import json

with open("tools_list.json", encoding="utf-8") as f:
    msg = json.load(f)

tool = msg["result"]["tools"][0]
for field in ("name", "title", "description", "inputSchema"):
    print(field, "present" if field in tool else "MISSING")
print(tool["inputSchema"]["required"])
```

Run it.

**You should see**

```
name present
title present
description present
inputSchema present
['location']
```

**Why.** These are the four fields of a tool in `tools/list`. `inputSchema` is a JSON Schema. If a line says `MISSING`, note which field you forgot; that is a Correct-criterion risk in a real round. If you used a different tool name, `required` will show your own property.

## Step 4 — pass-mark arithmetic by hand

Rule from the lesson: total 42 or more, no Weak answer (0 to 4 points), and no 0 on Correct. Decide pass or fail for each round and write your four answers down. The worked answers are at the end of this file, under "Step 4 answers": try it first. Each list holds the six question totals; the Correct scores are listed under it.

| Round | Question totals | Correct scores |
|---|---|---|
| A | 8, 7, 9, 6, 8, 5 | 2, 2, 1, 0, 2, 2 |
| B | 7, 7, 7, 7, 7, 6 | 1, 1, 1, 1, 1, 1 |
| C | 8, 7, 7, 7, 7, 6 | 2, 1, 1, 1, 1, 1 |
| D | 10, 10, 10, 10, 10, 4 | 2, 2, 2, 2, 2, 1 |

**Why this matters.** A high total does not rescue a wrong technical statement or a Weak answer. This is why you will be strict on Correct. Check your four answers at the end of the file.

## Step 5 — draw one question, face down

1. Pick one role from the lesson's table (section 3.6). For the lab, use **Agentic AI Engineer**.
2. Section 6.1 has four MCP questions (M1 to M4). Write the four IDs on four paper slips or four lines in a file. Shuffle. Without reading the others, take one.
3. Read the question text for that ID and its printed follow-up only. Do not open the fact list.

## Step 6 — one full cycle

Do this in order. Set a timer for 3 minutes for the first answer.

1. **Answer** in four parts: Decision, Rejected alternative, Evidence, Cost. Speak it or write it in `answer_1.txt`. Start from your own project: "In my project...". If you built no MCP server yet, stop and finish that project first; the lesson says a round before the project only tests recall.
2. **Follow-up.** Read the printed follow-up. Answer it, 1 to 2 minutes, in `answer_1_followup.txt`.
3. **Score.** Write five numbers (0, 1 or 2) in `notes_practice.md` under this heading, using the lesson's rubric table:

```
Correct:
Decision and alternative:
Evidence:
Cost:
Follow-up:
Total (out of 10):
```

4. Only now open section 6.1 "Facts to check against". Read your answer against it. If you find a wrong statement, set Correct to 0. You may lower a score. You may not raise one.
5. Write the final total and map it: 0 to 4 Weak, 5 to 7 OK, 8 to 10 Strong.

**You should see:** a file with five numbers written before the check, and at most one change after it, always downward. If you had no number or artefact in your Evidence part, that criterion is 1 at best.

**Why.** Scoring before checking measures what you said, not what you now know. If every number is 8 or more and your "What to improve" is empty, you are probably scoring generously (lesson, mistake 3).

## Step 7 — record the row

Create `notes_practice.md` with this table, then add your row. Use the same columns as `INTERVIEW_NOTES.md`:

```
| Date | Topic | Question | Answer quality (Weak / OK / Strong) | What to improve |
|---|---|---|---|---|
| 2026-11-26 | MCP | M2 Stdio or Streamable HTTP? | OK | Name the transport and the reason in the first sentence |
```

Use today's date, your question and your own result. "What to improve" must be one specific action. "Be clearer" is not specific.

**You should see:** one row in the table with a concrete improvement item.

## Step 8 (optional, may cost a little) — Claude as the interviewer

Skip this if you prefer. Calling Claude through the API costs normal model usage. A short exchange of one question, one follow-up and your two answers is small, but I did not measure it, and the lesson names no model, so use the one you set up in topic 2.1. Check your usage page after.

Give the interviewer this instruction, in your own words, keeping these rules:

```
You are an interviewer for the role of Agentic AI Engineer. Ask ONE question
about MCP and wait. After my answer, ask ONE follow-up that challenges the
weakest part of my answer. Do not give feedback or scores yet.
```

Then answer, and score yourself as in step 6. The interviewer's follow-up is chosen from what you actually said, which the printed one cannot do. Do not treat its fact-checking as a source. Check against the lesson's fact list.

## Steps 9 to 16 (added 2026-11, deepening): the depth banks, as code you can run

Each step turns one fact from lesson section 6 (the "A" depth banks and sections 6.8 to 6.10) into a small offline script. All data is synthetic. The scripts are stand-ins: they show the arithmetic or the rule, not a real server, database or API. Each script prints the lines shown. Last digits can differ if your Python prints floats differently, but the signs and the order must match.

### Step 9 (added 2026-11, deepening) — "78% against 81% on 40 cases": paired difference

Create `stats_demo.py`. The data is built so both models pass the same 29 cases, A alone passes 2, B alone passes 3, and both fail 6. A passes 31 of 40, B passes 32 of 40.

```python
import math

A = [1] * 29 + [1] * 2 + [0] * 3 + [0] * 6
B = [1] * 29 + [0] * 2 + [1] * 3 + [0] * 6
assert len(A) == len(B) == 40


def mean(x):
    return sum(x) / len(x)


def sem(x):
    m = mean(x)
    var = sum((v - m) ** 2 for v in x) / (len(x) - 1)
    return math.sqrt(var / len(x))


def ci(m, se):
    return m - 1.96 * se, m + 1.96 * se


def corr(x, y):
    mx, my = mean(x), mean(y)
    cov = sum((a - mx) * (b - my) for a, b in zip(x, y))
    sx = math.sqrt(sum((a - mx) ** 2 for a in x))
    sy = math.sqrt(sum((b - my) ** 2 for b in y))
    return cov / (sx * sy)


print(f"A: mean {mean(A):.4f}  SEM {sem(A):.4f}")
print(f"B: mean {mean(B):.4f}  SEM {sem(B):.4f}")

diff = mean(B) - mean(A)
se_unpaired = math.sqrt(sem(A) ** 2 + sem(B) ** 2)
lo, hi = ci(diff, se_unpaired)
print(f"Unpaired difference: {diff:.4f}  SE {se_unpaired:.4f}  95% CI ({lo:.4f}, {hi:.4f})")

d = [b - a for a, b in zip(A, B)]
se_paired = sem(d)
lo, hi = ci(mean(d), se_paired)
print(f"Paired difference:   {mean(d):.4f}  SE {se_paired:.4f}  95% CI ({lo:.4f}, {hi:.4f})")
print(f"Correlation of A and B: {corr(A, B):.4f}")
```

Run: `python stats_demo.py`

**You should see**

```
A: mean 0.7750  SEM 0.0669
B: mean 0.8000  SEM 0.0641
Unpaired difference: 0.0250  SE 0.0926  95% CI (-0.1565, 0.2065)
Paired difference:   0.0250  SE 0.0565  95% CI (-0.0857, 0.1357)
Correlation of A and B: 0.6286
```

**Why.** The lesson (section 3.8) says: report an SEM with each score, a 95% CI is the mean plus or minus 1.96 times the SEM, and compare two models on the same questions with paired differences. The paired standard error (0.0565) is smaller than the unpaired one (0.0926) because the two models' scores are correlated (0.6286): pairing removes the variance caused by question difficulty. Even so, the paired interval runs from below zero to above zero, so on 40 cases you cannot say B is better. Say it out loud: "my interval is wide". The 1.96 rule assumes enough questions for a normal approximation; with 40 pass or fail items that is rough, which is the lesson's own caution (team advice, not from the article). Not covered here: clustered errors (you would need the group labels) and power analysis (the article gives no numbers).

### Step 10 (added 2026-11, deepening) — RRF, and the permission-filter pitfall

Create `rag_demo.py`:

```python
def rrf(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0.0) + 1.0 / (rank + k)
    return sorted(scores.items(), key=lambda kv: -kv[1])


bm25 = ["d1", "d2", "d3", "d4"]
vector = ["d3", "d1", "d5", "d2"]
for doc, score in rrf([bm25, vector]):
    print(doc, f"{score:.6f}")

print("---")

TOTAL = 1000
EF_SEARCH = 40


def allowed(doc_id):
    return doc_id % 10 == 0  # this user may see 10% of documents


# Documents are numbered by similarity rank: 0 is the closest.
def post_filter(want):
    candidates = range(min(EF_SEARCH, TOTAL))
    return [d for d in candidates if allowed(d)][:want]


def iterative(want, max_scan=20000):
    found, scanned = [], 0
    for d in range(TOTAL):
        if scanned >= max_scan:
            break
        scanned += 1
        if allowed(d):
            found.append(d)
            if len(found) == want:
                break
    return found, scanned


print("post-filter:", post_filter(10))
found, scanned = iterative(10)
print("iterative:", found, "scanned", scanned)
```

Run it.

**You should see**

```
d1 0.032522
d3 0.032266
d2 0.031754
d5 0.015873
d4 0.015625
---
post-filter: [0, 10, 20, 30]
iterative: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90] scanned 91
```

**Why.** RRF gives each document `1/(rank + k)` in every list and sums the scores. `d1` is high in both lists, so it wins even though `d3` is first in the vector list. The page says experiments show `k = 60` works best; that `k` has nothing to do with the nearest-neighbour `k` (lesson 6.3A). The second half is a stand-in for the pgvector pitfall in lesson 6.3A: with an approximate index the `WHERE` filter runs after the index scan, so a filter that matches 10% of rows with `ef_search` 40 returns about 4 rows (here exactly 4). pgvector 0.8.0 adds `hnsw.iterative_scan` (`strict_order` or `relaxed_order`), which keeps scanning until it has enough rows or reaches `hnsw.max_scan_tuples` (default 20000). Real pgvector internals are more complex than this loop, and the brief did not read how it orders the extra scanning, so do not claim more in a round. Your answer to G6: "permission filters can silently reduce recall; I would check the row count returned, and use iterative scan or a partitioned store (OWASP LLM08: strict logical and access partitioning)".

### Step 11 (added 2026-11, deepening) — prompt-cache arithmetic

Create `cache_cost.py`. Prices are in "base-price token units", so no real price is needed.

```python
WRITE_5M = 1.25   # 5-minute cache write, times base input price
READ = 0.1        # cache read, times base input price (0.05 on Opus 5.5 and Sonnet 5.5)
SYSTEM_TOKENS = 8000
TURNS = 10

no_cache = SYSTEM_TOKENS * TURNS
cached = SYSTEM_TOKENS * WRITE_5M + SYSTEM_TOKENS * READ * (TURNS - 1)
# A tool-definition edit before turn 6 invalidates the prefix, so turn 6 is a write again.
edited = 2 * SYSTEM_TOKENS * WRITE_5M + SYSTEM_TOKENS * READ * (TURNS - 2)
print(f"no cache: {no_cache:.1f}")
print(f"cache, no edits: {cached:.1f}")
print(f"cache, tool edit before turn 6: {edited:.1f}")

itpm = 2_000_000
hit = 0.8
print(f"effective input tokens per minute: {itpm / (1 - hit):.0f}")
```

Run it.

**You should see**

```
no cache: 80000.0
cache, no edits: 17200.0
cache, tool edit before turn 6: 26400.0
effective input tokens per minute: 10000000
```

**Why.** Multipliers on the base input price: 1.25 for a 5-minute write, 0.1 for a read (lesson 6.4A). The script assumes the 8,000 tokens exceed the minimum cacheable length, each turn arrives inside the 5-minute TTL (it refreshes on each use), and the prefix is 100% identical. Those assumptions are yours to state in a round. Changing tool definitions invalidates tools, system and messages, so the edit costs a second write: this is the "two edits that would silently kill your savings" follow-up in C3. The last line reproduces the rate-limits page example: cache reads do not count toward ITPM, so 2,000,000 ITPM at an 80 percent hit rate processes 10,000,000 total input tokens per minute. Check `cache_read_input_tokens` in real responses; total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`.

### Step 12 (added 2026-11, deepening) — triage a 429 and a 529

Create `triage_demo.py`:

```python
def triage(status, body, headers):
    code = (body.get("error", {}).get("details") or {}).get("error_code")
    if status == 429:
        if code == "enforced_spend_limit_reached":
            return "STOP: monthly tier spend cap, retrying will not help"
        if code == "ramp_limit_exceeded":
            wait = headers.get("retry-after")
            prefix = f"wait at least {wait} seconds, then " if wait else ""
            return f"SLOW: ramp limit, {prefix}hold traffic where it works, raise one step per minute"
        if "retry-after" in headers:
            return f"WAIT: rate limit, wait {headers['retry-after']} seconds"
        return "BACK OFF: rate limit, exponential backoff"
    if status == 529:
        return "RETRY: overloaded, back off and retry"
    return "OTHER: read the error type and log the request_id"


def make_body(kind, code=None):
    error = {"type": kind, "message": "demo"}
    if code:
        error["details"] = {"error_code": code}
    return {"type": "error", "error": error, "request_id": "req_demo"}


cases = [
    (429, make_body("rate_limit_error"), {"retry-after": "12"}),
    (429, make_body("rate_limit_error", "enforced_spend_limit_reached"), {}),
    (429, make_body("rate_limit_error", "ramp_limit_exceeded"), {"retry-after": "30"}),
    (529, make_body("overloaded_error"), {}),
    (400, make_body("invalid_request_error"), {}),
]
for status, body, headers in cases:
    print(status, triage(status, body, headers))
```

Run it.

**You should see**

```
429 WAIT: rate limit, wait 12 seconds
429 STOP: monthly tier spend cap, retrying will not help
429 SLOW: ramp limit, wait at least 30 seconds, then hold traffic where it works, raise one step per minute
529 RETRY: overloaded, back off and retry
400 OTHER: read the error type and log the request_id
```

**Why.** One status code, three 429 causes (lesson 6.7A): a rate limit (token bucket, `retry-after` header), the tier monthly spend cap (`enforced_spend_limit_reached`, no `retry-after`, keeps failing until access resumes) and ramp limits (`ramp_limit_exceeded`, a cap on how fast usage may grow). For a ramp-limit 429 the rate-limits page says to wait at least the `retry-after` seconds, so the script reads that header in the ramp case too (if it is absent, the script just says to slow down). A 529 `overloaded_error` is temporary overload across all users, so it is not a limit you set. A workspace or org spend limit you set yourself normally returns 400 `invalid_request_error`, not 429, which is why the last case falls through to "read the error". Exception, as the rate-limits page puts it: Claude Code workspace limits are checked separately and can return a 429 that carries `retry-after` instead of a 400, so do not treat "400 only" as absolute; check the status and the `retry-after` header. (Source: the rate-limits page, resources.md fact 105A; the lesson's 429 bullet in section 6.7A says the same. Cite the page in a round.) The synthetic bodies copy the shape in the errors page: `error.details.error_code` and a `request_id` to log. The SDK retries up to 2 times by default and honours `retry-after`; it does not retry an error inside a stream.

### Step 13 (added 2026-11, deepening) — the first three MCP messages, with a fake server

Create `mcp_lifecycle.py`. Everything below is a stand-in written for this lab. The spec says the client SHOULD NOT send requests other than pings before the server has answered `initialize`. The refusal message here is this fake server's own choice, not a spec error code.

```python
SERVER_VERSIONS = ["2025-11-25"]


class FakeServer:
    def __init__(self):
        self.answered_init = False

    def handle(self, msg):
        method = msg.get("method")
        if method == "ping":
            return {"jsonrpc": "2.0", "id": msg["id"], "result": {}}
        if method == "initialize":
            wanted = msg["params"]["protocolVersion"]
            version = wanted if wanted in SERVER_VERSIONS else SERVER_VERSIONS[0]
            self.answered_init = True
            return {"jsonrpc": "2.0", "id": msg["id"], "result": {
                "protocolVersion": version,
                "capabilities": {"tools": {"listChanged": True}},
                "serverInfo": {"name": "fake", "version": "0.1"},
            }}
        if method == "notifications/initialized":
            return None
        if not self.answered_init:
            return {"jsonrpc": "2.0", "id": msg.get("id"),
                    "error": {"code": -32600, "message": "not initialized"}}
        return {"jsonrpc": "2.0", "id": msg.get("id"), "result": {"tools": []}}


def connect(server, supported):
    """supported[0] is the client's latest version."""
    request = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
        "protocolVersion": supported[0],
        "capabilities": {"elicitation": {}},
        "clientInfo": {"name": "lab-client", "version": "0.1"},
    }}
    reply = server.handle(request)
    got = reply["result"]["protocolVersion"]
    if got not in supported:
        return f"disconnect: server answered {got}, I support {supported}"
    server.handle({"jsonrpc": "2.0", "method": "notifications/initialized"})
    caps = sorted(reply["result"]["capabilities"])
    return f"connected with {got}, server capabilities {caps}"


early = FakeServer()
print("tools/list before initialize:", early.handle({"jsonrpc": "2.0", "id": 9, "method": "tools/list"})["error"]["message"])
print("ping before initialize:", FakeServer().handle({"jsonrpc": "2.0", "id": 3, "method": "ping"})["result"])
print(connect(FakeServer(), ["2025-11-25"]))
print(connect(FakeServer(), ["2025-06-18"]))
```

Run it.

**You should see**

```
tools/list before initialize: not initialized
ping before initialize: {}
connected with 2025-11-25, server capabilities ['tools']
disconnect: server answered 2025-11-25, I support ['2025-06-18']
```

**Why.** This is the `2025-11-25` lifecycle (lesson 6.1A): the client sends `initialize` with `protocolVersion`, `capabilities` and `clientInfo`; the server answers with its own `protocolVersion`, `capabilities` and `serverInfo`; the client then sends the `notifications/initialized` notification. Version negotiation: if the server supports the requested version it answers with the same one, otherwise with another version it supports, and a client that does not support that one SHOULD disconnect (the last line). Both sides may only use capabilities that were negotiated. Over HTTP the client also sends the `MCP-Protocol-Version` header on later requests, which this stand-in does not model. The `2026-07-28` design on the architecture page is stateless and has no `initialize` handshake in the way shown here: every request carries version and capabilities in `_meta`. The brief did not read that lifecycle page, so in a round say which era you are describing (lesson mistake 12).

### Step 14 (added 2026-11, deepening) — elicitation: three actions, and no secrets in a form

Create `elicit_demo.py`:

```python
SECRET_WORDS = ("password", "api_key", "apikey", "token", "secret", "credential")


def check_form_schema(schema):
    problems = []
    for name, spec in schema.get("properties", {}).items():
        if any(word in name.lower() for word in SECRET_WORDS):
            problems.append(f"{name}: secrets must use URL mode, not form mode")
        if spec.get("type") == "object":
            problems.append(f"{name}: nested objects are not supported in requestedSchema")
    return problems


def handle_result(result, mode="form"):
    action = result["action"]
    if action == "accept":
        if mode == "url":
            return "url accept: consent only, wait for notifications/elicitation/complete"
        return f"use content {result['content']}"
    if action == "decline":
        return "user refused: offer an alternative"
    if action == "cancel":
        return "user dismissed: ask again later, do not treat as refusal"
    raise ValueError(f"unknown action {action!r}")


name_schema = {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]}
key_schema = {"type": "object", "properties": {"api_key": {"type": "string"}}, "required": ["api_key"]}
print(check_form_schema(name_schema))
print(check_form_schema(key_schema))
print(handle_result({"action": "accept", "content": {"name": "octocat"}}))
print(handle_result({"action": "decline"}))
print(handle_result({"action": "cancel"}))
print(handle_result({"action": "accept"}, mode="url"))
```

Run it.

**You should see**

```
[]
['api_key: secrets must use URL mode, not form mode']
use content {'name': 'octocat'}
user refused: offer an alternative
user dismissed: ask again later, do not treat as refusal
url accept: consent only, wait for notifications/elicitation/complete
```

**Why.** Lesson Example 3: servers MUST NOT request passwords, API keys, access tokens or payment credentials in form mode; use URL mode so the secret does not pass through the client. `requestedSchema` is a flat object of primitives, so nested objects are rejected. The three actions need three different reactions, and in URL mode `accept` only means the user agreed to open the URL, not that the interaction finished. The word list is a crude stand-in check, not a spec rule: a field named `pw` would slip through, so a real review reads the schema. The phishing rule (the user who opens the URL must be the user who started the elicitation, for example by comparing the `sub` claim with the session) is not modelled here.

### Step 15 (added 2026-11, deepening) — rule order and the protect-files hook

**Part A, rule order (stand-in).** Create `perm_demo.py`. It uses `fnmatch` as a stand-in for the real rule matcher, whose exact matching rules you have not verified here. Only the order is the point.

```python
from fnmatch import fnmatchcase


def decide(call, deny, ask, allow):
    for label, rules in (("deny", deny), ("ask", ask), ("allow", allow)):
        for rule in rules:
            if fnmatchcase(call, rule):
                return f"{label} (matched {rule})"
    return "no rule matched: the permission mode decides"


deny = ["Bash(aws *)", "Edit(/.env)"]
allow = ["Bash(aws s3 ls *)", "Bash(git status)"]
for call in ("Bash(aws s3 ls my-bucket)", "Bash(git status)", "Edit(/.env)", "Bash(ls)"):
    print(call, "->", decide(call, deny, [], allow))
```

Run it.

**You should see**

```
Bash(aws s3 ls my-bucket) -> deny (matched Bash(aws *))
Bash(git status) -> allow (matched Bash(git status))
Edit(/.env) -> deny (matched Edit(/.env))
Bash(ls) -> no rule matched: the permission mode decides
```

**Why.** Rule order is deny, then ask, then allow, and the first match wins. Being more specific does not change that, so the broad deny beats the narrower allow on the first line (lesson 6.6A, K2). There is no parameter for a CLAUDE.md line, because "permission rules are enforced by Claude Code, not by the model": an instruction in text cannot change the result.

**Part B, the hook (needs `jq`).** Create `protect-files.sh` exactly as in lesson Example 5, then `chmod +x protect-files.sh`. Run these three commands:

```
echo '{"tool_input":{"file_path":"/app/.env"}}' | ./protect-files.sh; echo "exit=$?"
echo '{"tool_input":{"file_path":"src/main.py"}}' | ./protect-files.sh; echo "exit=$?"
echo '{"tool_input":{"command":"echo x >> .env"}}' | ./protect-files.sh; echo "exit=$?"
```

**You should see**

```
Blocked: /app/.env matches protected pattern '.env'
exit=2
exit=0
exit=0
```

**Why.** Exit code 2 blocks the call and the stderr message goes back to Claude as feedback. The third command is a shell command: it has no `file_path`, so the script finds nothing to match and allows it. That is the limit the hooks guide warns about: Claude can still change protected files through shell commands, so add `Edit` deny rules and consider the sandbox, which itself does not cover built-in Read, Edit and Write (K4, K5). The match is a substring test, so a file called `my.environment.py` would also be blocked. This tests the script only. You have not run it inside Claude Code, and the brief did not say how to enable it beyond the settings file in Example 5.

### Step 16 (added 2026-11, deepening, optional) — the MCP Inspector in CLI mode

If you have an MCP server from your project, run the Inspector's CLI mode against it. `npx` downloads the package from the network and no API key is needed. The page's example uses a Node server:

```
npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list
```

Replace `node path/to/server/index.js` with the command that starts your own server.

**You should see:** a JSON `tools/list` result with each tool's `name`, `description` and `inputSchema`. If you see `Unsupported engine` or a Node error, check your Node version against step setup item 1.

**Why.** This answers M9 (test a server without writing a client). Web mode is the default; `--cli` and `--tui` are the other modes; for a remote server the page gives `--server-url <url> --transport http`. Secrets entered in the Inspector go to the OS keychain, or else to unencrypted `~/.mcp-inspector/secrets.json`, so never type a real secret into a shared machine. If you have no server yet, skip this step and finish your MCP project first.

## Wrap-up

- Keep `notes_practice.md`. Copy a row into the real `INTERVIEW_NOTES.md` only after a real, full round.
- If you scored Weak on this question, do not repeat the question. Go back to the MCP lesson and lab, then draw a different question.
- On a repeat round (added 2026-11, deepening), draw from the depth banks in lesson section 6 (M5 to M9, A4 to A8, G3 to G8 and so on). Steps 9 to 16 are your practice for the "Level 3" follow-ups of those banks.
- Next: `exercise.md` has you build a round runner in code (Part 1), then four small helpers for the deeper banks (Part 2). Its section "Required final part: one round per role" is where the topic outcome is shown. This lab (one question) is practice for it, not proof of it. The topic is complete only when all four rounds meet the pass mark.

---

## Step 4 answers

Try step 4 first.

- A: total 43, no Weak, but the fourth answer has 0 on Correct. **Fail.**
- B: total 41. **Fail** (one point short).
- C: total 42, no Weak, no 0 on Correct. **Pass**, with no margin.
- D: total 54, but the last answer is 4 points, which is Weak. **Fail.**
