Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.3 Exercise — build a mock-round runner

Build a small Python tool that runs a mock round the way the lesson defines it: it draws six questions for a role, shows them one at a time, takes your scores, enforces the "lower only after checking" rule, applies the pass mark and records rows in the `INTERVIEW_NOTES.md` format.

Start from a blank file `mock_round.py`. Standard library only. No API calls, no cost, no environment variables.

## Goal

A command-line tool plus importable functions, so a check script can test the logic without typing into prompts.

## What to build

Constants and functions, all in `mock_round.py`.

**Constants**

- `AREAS`: the seven area names, exactly: `"MCP"`, `"Multi-agent"`, `"RAG"`, `"Context engineering"`, `"Evaluation"`, `"Security"`, `"Production debugging"`.
- `CRITERIA`: the five rubric criteria as keys: `"correct"`, `"decision"`, `"evidence"`, `"cost"`, `"followup"`.
- `ROLE_COUNTS`: for each of the four role names, how many questions come from each area. Take it from the lesson's table in section 3.6. Role names: `"Agentic AI Engineer"`, `"GenAI Engineer"`, `"Agentic Automation Architect"`, `"AI Engineering Lead"`.

**Functions**

1. `load_bank(path)` reads a JSON file holding a list of questions. Each question is an object with keys `id`, `area`, `question` and optionally `followup`. Raise `ValueError` for a missing key, an area not in `AREAS`, or a duplicate id. Return the list.
2. `draw_round(bank, role, seed, fallback=False)` returns a list of six questions for the role, with the area counts from `ROLE_COUNTS`. Requirements:
   - The ids `S1` and `P1` are built from your own Lab 10 and Lab 13 work. The ids `S1-fallback` and `P1-fallback` are for learners who have not done those labs. With `fallback=False` (the default), never draw `S1-fallback` or `P1-fallback`. With `fallback=True`, never draw `S1` or `P1`, and draw the fallback ids instead. `P2` and every other id can be drawn in both modes.
   - Same seed, same round. Different seeds can differ.
   - Questions are unique, and shuffled so the areas are mixed.
   - If the role has any Multi-agent question, the question with id `A2` (the "do not use multi-agent here" question) must be in the round.
   - Unknown role raises `ValueError`. Do not change the bank you were given.
3. `quality(total)` maps 0 to 4 to `"Weak"`, 5 to 7 to `"OK"`, 8 to 10 to `"Strong"`. Other values raise `ValueError`.
4. `score_answer(scores)` takes a dict of the five criteria, each an int 0, 1 or 2, and returns `{"total": ..., "quality": ...}`. Reject missing or extra keys, values outside 0 to 2, and non-int values (including `True` and `1.5` and `"2"`) with `ValueError`.
5. `apply_check(before, after)` returns the after-check scores. It raises `ValueError` if any criterion went up. Equal or lower is fine. Do not change the inputs.
6. `round_result(answers)` takes a list of exactly six score dicts (after-check scores). Return `{"total": int, "passed": bool, "reasons": [str]}`. It passes only if the total is 42 or more, no answer is Weak, and no answer has 0 on `correct`. `reasons` is empty on a pass, and on a fail it names every rule that was broken, with the question number. Not six answers raises `ValueError`.
7. `notes_row(date, area, question, quality, improve)` returns one markdown table row in the `INTERVIEW_NOTES.md` format: `| date | area | question | quality | improve |`. Escape any `|` inside the text as `\|`. Raise `ValueError` for an empty `improve` or a quality that is not Weak, OK or Strong.
8. `append_row(path, row)` appends the row to the file. If the file does not exist, first write the header line `| Date | Topic | Question | Answer quality (Weak / OK / Strong) | What to improve |` and the separator line `|---|---|---|---|---|`.
9. `main()` runs a round at the terminal, with `python mock_round.py bank.json "Role name" 7 notes_practice.md`, and an optional last argument `--fallback` that passes `fallback=True` to `draw_round`. For each of the six questions, in order:
   - Print only that question (never the others). Wait for Enter once you have answered.
   - Print the follow-up if the question has one. Wait for Enter.
   - Ask for the five scores, each 0 to 2.
   - Print "Now check the fact list", then ask for the five scores again. Reject a raise with a message and ask again.
   - Ask for one "what to improve" line.
   - Append the row. Use today's date.
   After six questions print the total, PASS or FAIL, and the reasons.

You also need a `bank.json` of your own. Include these 19 ids with their area, and write the question text from the lesson's section 6 (your own short wording is fine): M1 to M4 (MCP), A1 to A3 (Multi-agent), G1 and G2 (RAG), C1 and C2 (Context engineering), E1 to E3 (Evaluation), S1 and S1-fallback (Security), P1, P1-fallback and P2 (Production debugging). Add the lesson's follow-up where you want one.

`P2` is a new question that you write yourself, so the Lead round (which needs two Production debugging questions) never has to ask both the Lab 13 question and its fallback. Build it only from lesson section 6.7's facts, for example: "A long run fails at step 40 of 50. How do you find the cause, and do you restart it?" (facts: tracing, resume from checkpoints, and drawing eval tasks from real failures). Give it a follow-up too.

## Constraints

- Standard library only.
- No score may be accepted without validation. A `bool` is not a valid score.
- The pass logic must be one function that does not read files or print, so it can be tested.
- Never put a secret anywhere. The tool needs none.
- The tool must show one question at a time. Printing all six at the start is a failure of the lesson's method.

## How to check it works

Save this as `check_round.py` next to your file and run `python check_round.py`. Every line must start with `PASS`.

```python
import json
import os
import tempfile

import mock_round as m

CRIT = ("correct", "decision", "evidence", "cost", "followup")
BANK_AREAS = {
    "M1": "MCP", "M2": "MCP", "M3": "MCP", "M4": "MCP",
    "A1": "Multi-agent", "A2": "Multi-agent", "A3": "Multi-agent",
    "G1": "RAG", "G2": "RAG",
    "C1": "Context engineering", "C2": "Context engineering",
    "E1": "Evaluation", "E2": "Evaluation", "E3": "Evaluation",
    "S1": "Security", "S1-fallback": "Security",
    "P1": "Production debugging", "P1-fallback": "Production debugging",
    "P2": "Production debugging",
}
FALLBACK_IDS = {"S1-fallback", "P1-fallback"}
LAB_IDS = {"S1", "P1"}
EXPECTED = {
    "Agentic AI Engineer": {"MCP": 2, "Multi-agent": 1, "Context engineering": 1,
                            "Security": 1, "Production debugging": 1},
    "GenAI Engineer": {"RAG": 2, "Context engineering": 1, "Evaluation": 2, "Security": 1},
    "Agentic Automation Architect": {"MCP": 1, "Multi-agent": 2, "RAG": 1,
                                     "Evaluation": 1, "Security": 1},
    "AI Engineering Lead": {"Multi-agent": 1, "Context engineering": 1, "Evaluation": 1,
                            "Security": 1, "Production debugging": 2},
}
BANK = [{"id": i, "area": a, "question": "q " + i} for i, a in BANK_AREAS.items()]
failures = []


def check(name, fn):
    try:
        fn()
        print("PASS", name)
    except Exception as e:  # any error is a failure
        print("FAIL", name, "-", repr(e))
        failures.append(name)


def raises(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return True
    return False


def make(*values):
    return dict(zip(CRIT, values))


def write_json(obj):
    fd, path = tempfile.mkstemp(suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(obj, f)
    return path


def t_load():
    path = write_json(BANK)
    assert len(m.load_bank(path)) == 19
    dup = write_json(BANK + [BANK[0]])
    assert raises(m.load_bank, dup)
    bad_area = write_json([{"id": "X1", "area": "Cooking", "question": "q"}])
    assert raises(m.load_bank, bad_area)
    missing = write_json([{"id": "X1", "area": "MCP"}])
    assert raises(m.load_bank, missing)


def t_counts():
    for role, expected in EXPECTED.items():
        for fb in (False, True):
            for seed in range(50):
                rnd = m.draw_round(BANK, role, seed, fallback=fb)
                assert len(rnd) == 6, (role, seed)
                ids = [q["id"] for q in rnd]
                assert len(set(ids)) == 6, (role, seed, ids)
                counts = {}
                for q in rnd:
                    counts[q["area"]] = counts.get(q["area"], 0) + 1
                assert counts == expected, (role, seed, counts)


def t_fallback():
    for role in EXPECTED:
        for seed in range(50):
            ids = {q["id"] for q in m.draw_round(BANK, role, seed)}
            assert not (ids & FALLBACK_IDS), (role, seed, ids)
            ids_fb = {q["id"] for q in m.draw_round(BANK, role, seed, fallback=True)}
            assert not (ids_fb & LAB_IDS), (role, seed, ids_fb)
    # Security is in every role, so a fallback round always has S1-fallback
    for role in EXPECTED:
        ids_fb = {q["id"] for q in m.draw_round(BANK, role, 1, fallback=True)}
        assert "S1-fallback" in ids_fb, role
    # Lead fallback round: P1-fallback and P2 are the two debugging questions
    lead = {q["id"] for q in m.draw_round(BANK, "AI Engineering Lead", 1, fallback=True)}
    assert {"P1-fallback", "P2"} <= lead
    # Lead normal round: P1 and P2, never a question and its own fallback together
    lead = {q["id"] for q in m.draw_round(BANK, "AI Engineering Lead", 1)}
    assert {"P1", "P2"} <= lead


def t_a2():
    for role in ("Agentic AI Engineer", "Agentic Automation Architect", "AI Engineering Lead"):
        for seed in range(50):
            ids = [q["id"] for q in m.draw_round(BANK, role, seed)]
            assert "A2" in ids, (role, seed)


def t_seed():
    a = m.draw_round(BANK, "GenAI Engineer", 3)
    b = m.draw_round(BANK, "GenAI Engineer", 3)
    assert a == b
    seen = {tuple(q["id"] for q in m.draw_round(BANK, "GenAI Engineer", s)) for s in range(30)}
    assert len(seen) > 1


def t_no_mutation():
    before = [dict(q) for q in BANK]
    m.draw_round(BANK, "AI Engineering Lead", 1)
    assert BANK == before


def t_unknown_role():
    assert raises(m.draw_round, BANK, "Chef", 1)


def t_quality():
    expected = {0: "Weak", 4: "Weak", 5: "OK", 7: "OK", 8: "Strong", 10: "Strong"}
    for total, label in expected.items():
        assert m.quality(total) == label, total
    assert raises(m.quality, 11)
    assert raises(m.quality, -1)


def t_score():
    assert m.score_answer(make(2, 2, 2, 2, 2)) == {"total": 10, "quality": "Strong"}
    assert m.score_answer(make(0, 0, 0, 0, 0)) == {"total": 0, "quality": "Weak"}
    assert m.score_answer(make(1, 1, 1, 1, 1))["quality"] == "OK"
    good = make(1, 1, 1, 1, 1)
    for k in CRIT:
        for bad in (3, -1, "2", True, 1.5, None):
            test = dict(good)
            test[k] = bad
            assert raises(m.score_answer, test), (k, bad)
    short = dict(good)
    del short["cost"]
    assert raises(m.score_answer, short)
    extra = dict(good)
    extra["style"] = 1
    assert raises(m.score_answer, extra)


def t_apply_check():
    before = make(2, 1, 1, 2, 1)
    after = make(2, 1, 0, 1, 1)
    snapshot_before, snapshot_after = dict(before), dict(after)
    assert m.apply_check(before, after) == after
    assert before == snapshot_before and after == snapshot_after
    assert m.apply_check(before, before) == before
    assert raises(m.apply_check, before, make(2, 2, 1, 2, 1))


def t_round():
    ok = [make(2, 1, 1, 2, 1)] * 6  # 7 each, total 42
    r = m.round_result(ok)
    assert r["total"] == 42 and r["passed"] is True and r["reasons"] == []
    low = [make(2, 1, 1, 2, 1)] * 5 + [make(2, 1, 1, 1, 1)]  # 41
    r = m.round_result(low)
    assert r["total"] == 41 and r["passed"] is False and len(r["reasons"]) == 1
    weak = [make(2, 2, 2, 2, 2)] * 5 + [make(1, 1, 1, 1, 0)]  # 54 but one Weak
    r = m.round_result(weak)
    assert r["total"] == 54 and r["passed"] is False and any("6" in x for x in r["reasons"])
    zero = [make(2, 2, 2, 2, 2)] * 5 + [make(0, 2, 2, 2, 2)]  # 58 but Correct is 0
    r = m.round_result(zero)
    assert r["passed"] is False and any("6" in x for x in r["reasons"])
    both = [make(0, 0, 0, 0, 0)] * 6
    r = m.round_result(both)
    assert len(r["reasons"]) >= 3
    assert raises(m.round_result, ok[:5])
    assert raises(m.round_result, ok + ok[:1])


def t_row():
    row = m.notes_row("2026-11-26", "MCP", "M2: Stdio or HTTP?", "OK", "Name transport first")
    assert row == "| 2026-11-26 | MCP | M2: Stdio or HTTP? | OK | Name transport first |", row
    piped = m.notes_row("2026-11-26", "MCP", "a|b", "OK", "c")
    assert "a\\|b" in piped
    assert raises(m.notes_row, "2026-11-26", "MCP", "q", "OK", "")
    assert raises(m.notes_row, "2026-11-26", "MCP", "q", "Great", "x")


def t_append():
    d = tempfile.mkdtemp()
    path = os.path.join(d, "notes.md")
    m.append_row(path, "| 1 | 2 | 3 | OK | 5 |")
    m.append_row(path, "| 6 | 7 | 8 | OK | 10 |")
    with open(path, encoding="utf-8") as f:
        lines = f.read().strip().splitlines()
    assert len(lines) == 4, lines
    assert lines[0] == "| Date | Topic | Question | Answer quality (Weak / OK / Strong) | What to improve |"
    assert lines[1] == "|---|---|---|---|---|"


for name, fn in [
    ("load_bank", t_load), ("area counts per role", t_counts),
    ("fallback ids only when asked", t_fallback), ("A2 always included", t_a2),
    ("seed behaviour", t_seed), ("bank not changed", t_no_mutation),
    ("unknown role", t_unknown_role), ("quality bands", t_quality),
    ("score_answer validation", t_score), ("apply_check lower only", t_apply_check),
    ("round_result pass mark", t_round), ("notes_row", t_row), ("append_row", t_append),
]:
    check(name, fn)

print("ALL PASS" if not failures else f"{len(failures)} FAILED")
```

Then do a manual check. Run a real round with a fixed seed:

```
python mock_round.py bank.json "AI Engineering Lead" 7 notes_practice.md
```

Confirm by eye that: only one question is on screen at a time; entering a higher after-check score is refused; and the file `notes_practice.md` has six new rows and a PASS or FAIL line at the end. If you have not done Lab 10 or Lab 13, add `--fallback` to the command and confirm that only fallback versions of S1 and P1 appear.

## Required final part: one round per role

The topic outcome is to pass a mock round for each of the four target roles. Building the runner is not that. Now use it.

1. Make a file `ROUND_RESULTS.md` with this table:

```
| Role | Seed | Total (of 60) | PASS or FAIL | Reasons if FAIL |
|---|---|---|---|---|
```

2. Run one full six-question round for each role, with your runner, answering from your own projects (four-part answers, scoring before checking). Use a real notes file, `INTERVIEW_NOTES.md`, for these real rounds: `python mock_round.py bank.json "Agentic AI Engineer" 1 INTERVIEW_NOTES.md`, then the same for `"GenAI Engineer"`, `"Agentic Automation Architect"` and `"AI Engineering Lead"`. Use `--fallback` only for a role whose Lab 10 or Lab 13 you have not done. For the Lead round, answer each question as if mentoring a junior engineer.
3. After each round, add one row to `ROUND_RESULTS.md` with the total, PASS or FAIL, and the reasons the runner printed.
4. If a round fails, revise the Weak areas using the lesson and that area's module (do not just retry). Then run that role again with a new seed (for example 2, then 3) and add a new row. Keep the failed rows. They are your progress record.
5. Rows in `INTERVIEW_NOTES.md` may hold real project decisions. Check them before you publish anything (topic 16.4).

**This topic is complete only when `ROUND_RESULTS.md` shows a PASS for each of the four roles** (total 42 or more, no Weak answer, no 0 on Correct, in each). If one role has not passed, the topic is not complete.

## Part 2 (added 2026-11, deepening): helpers for the deeper banks

Part 1 built the runner for the seven original areas. The lesson now has depth banks and three new areas (Claude Code and Agent SDK, cost and performance, behavioural), and its section 4 says a repeat round may swap at most two of the six questions for questions from those three areas. Part 2 builds four pure functions for that, in a new file `mock_ext.py` next to your `mock_round.py`. Standard library plus `from mock_round import ROLE_COUNTS`. No API calls, no cost.

**Constants**

- `NEW_AREAS`: `"Claude Code and Agent SDK"`, `"Cost and performance"`, `"Behavioural"`.

**Functions**

1. `rrf_fuse(rankings, k=60)`: Reciprocal Rank Fusion (lesson 6.3A). `rankings` is a list of ranked lists of document ids, best first. Each document scores `1/(rank + k)` in each list it appears in (rank starts at 1), and the scores are summed. Return a list of `(doc, score)` tuples, best first; ties keep the order in which the document was first seen. Raise `ValueError` for no rankings, a `k` that is not an int or is negative, or a document that appears twice in one ranking.
2. `paired_ci(a, b)`: paired comparison of two models on the same questions (lesson 3.8). `a` and `b` are equal-length lists of per-question scores (ints or floats; reject `bool` and anything else). Use differences `b[i] - a[i]`. Return a dict with `mean_diff`, `se` (the standard error of the mean of the differences, using the sample standard deviation, n - 1), `low` and `high` (mean plus or minus 1.96 times `se`) and `correlation` (Pearson correlation of `a` and `b`, or `None` if either list has no variance). Raise `ValueError` if the lengths differ or there are fewer than 2 questions.
3. `triage_error(status, body, headers)`: decide what to do with a failed API call (lesson 6.7A). `body` is the parsed error body, `headers` a dict (header names may be any case). Return a dict with keys `action`, `retry` (bool) and `wait_seconds` (float or `None`):
   - 429 with `error.details.error_code` equal to `enforced_spend_limit_reached`: action `"stop"`, `retry` False.
   - 429 with `ramp_limit_exceeded`: action `"slow"`, `retry` True. If there is a numeric `retry-after` header, `wait_seconds` is that number (wait at least that long, per the rate-limits page); otherwise `None`.
   - Other 429 with a numeric `retry-after` header: action `"wait"`, `retry` True, `wait_seconds` set to that number. A non-numeric value must not crash; treat it as no header.
   - Other 429: action `"backoff"`, `retry` True.
   - 408, 409 and any status 500 or above (this includes 529): action `"retry"`, `retry` True.
   - Anything else: action `"inspect"`, `retry` False.
   - Never raise on a missing `error` or `details` key.
4. `swap_questions(round_, bank, seed, count, role)`: swap `count` questions of a six-question round for questions from `NEW_AREAS`. Rules:
   - `count` must be an int from 0 to 2 (not a `bool`), else `ValueError`. Unknown role or a round that is not six questions: `ValueError`. A round that already holds a `NEW_AREAS` question: `ValueError`.
   - A bank question may carry an optional `"roles"` list. If present, the question is only eligible for roles in the list. Behavioural questions will carry `["AI Engineering Lead"]`.
   - Never remove `A2`. Never add a question whose id is already in the round. If there are fewer eligible questions than `count`, raise `ValueError`.
   - Same seed, same result. Use a local `random.Random(seed)`. The input round and bank are not changed. The result has six unique questions in six positions, and exactly `count` of them are from `NEW_AREAS`.

**Constraints**

- Pure functions: no printing, no files, no network.
- Reject `True` as a number wherever a number is required.

**How to check it works**

Save as `check_ext.py` next to `mock_ext.py`. The four check lines must each start with `PASS`, and the last line must read `ALL PASS`. Any `FAIL` line, or a last line ending in `FAILED`, means something is wrong.

```python
import mock_ext as e

failures = []


def check(name, fn):
    try:
        fn()
        print("PASS", name)
    except Exception as err:
        print("FAIL", name, "-", repr(err))
        failures.append(name)


def raises(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except ValueError:
        return True
    return False


def t_rrf():
    out = e.rrf_fuse([["d1", "d2", "d3", "d4"], ["d3", "d1", "d5", "d2"]])
    assert [d for d, _ in out] == ["d1", "d3", "d2", "d5", "d4"], out
    assert abs(out[0][1] - (1 / 61 + 1 / 62)) < 1e-12
    assert e.rrf_fuse([["a", "b"]], k=0) == [("a", 1.0), ("b", 0.5)]
    assert [d for d, _ in e.rrf_fuse([["x"], ["y"]])] == ["x", "y"]
    assert raises(e.rrf_fuse, [], 60)
    assert raises(e.rrf_fuse, [["a", "a"]])
    assert raises(e.rrf_fuse, [["a"]], -1)
    assert raises(e.rrf_fuse, [["a"]], 1.5)


def t_paired():
    A = [1] * 29 + [1] * 2 + [0] * 3 + [0] * 6
    B = [1] * 29 + [0] * 2 + [1] * 3 + [0] * 6
    r = e.paired_ci(A, B)
    assert abs(r["mean_diff"] - 0.025) < 1e-9, r
    assert abs(r["se"] - 0.0565) < 5e-4, r
    assert r["low"] < 0 < r["high"], r
    assert abs(r["correlation"] - 0.6286) < 1e-3, r
    flat = e.paired_ci([1, 1, 1], [1, 1, 1])
    assert flat["correlation"] is None and flat["se"] == 0.0
    assert raises(e.paired_ci, [1, 0], [1])
    assert raises(e.paired_ci, [1], [1])
    assert raises(e.paired_ci, [1, 0, True], [1, 0, 1])
    assert raises(e.paired_ci, [1, 0, "1"], [1, 0, 1])


def t_triage():
    spend = {"error": {"type": "rate_limit_error", "details": {"error_code": "enforced_spend_limit_reached"}}}
    ramp = {"error": {"type": "rate_limit_error", "details": {"error_code": "ramp_limit_exceeded"}}}
    plain = {"error": {"type": "rate_limit_error"}}
    r = e.triage_error(429, spend, {})
    assert r["action"] == "stop" and r["retry"] is False and r["wait_seconds"] is None
    r = e.triage_error(429, ramp, {})
    assert r["action"] == "slow" and r["retry"] is True and r["wait_seconds"] is None
    r = e.triage_error(429, ramp, {"Retry-After": "30"})
    assert r["action"] == "slow" and r["wait_seconds"] == 30.0
    assert e.triage_error(429, ramp, {"retry-after": "soon"})["wait_seconds"] is None
    r = e.triage_error(429, plain, {"Retry-After": "12"})
    assert r["action"] == "wait" and r["wait_seconds"] == 12.0 and r["retry"] is True
    r = e.triage_error(429, plain, {"retry-after": "soon"})
    assert r["action"] == "backoff" and r["retry"] is True
    assert e.triage_error(429, {}, {})["action"] == "backoff"
    r = e.triage_error(529, {"error": {"type": "overloaded_error"}}, {})
    assert r["action"] == "retry" and r["retry"] is True
    assert e.triage_error(500, {}, {})["retry"] is True
    assert e.triage_error(408, {}, {})["retry"] is True
    r = e.triage_error(400, {"error": {"type": "invalid_request_error"}}, {})
    assert r["action"] == "inspect" and r["retry"] is False


ROUND = [
    {"id": "A2", "area": "Multi-agent", "question": "q"},
    {"id": "E1", "area": "Evaluation", "question": "q"},
    {"id": "S1", "area": "Security", "question": "q"},
    {"id": "P1", "area": "Production debugging", "question": "q"},
    {"id": "P2", "area": "Production debugging", "question": "q"},
    {"id": "C1", "area": "Context engineering", "question": "q"},
]
BANK = [
    {"id": "K1", "area": "Claude Code and Agent SDK", "question": "q"},
    {"id": "K2", "area": "Claude Code and Agent SDK", "question": "q"},
    {"id": "Q1", "area": "Cost and performance", "question": "q"},
    {"id": "Q2", "area": "Cost and performance", "question": "q"},
    {"id": "B1", "area": "Behavioural", "question": "q", "roles": ["AI Engineering Lead"]},
    {"id": "B2", "area": "Behavioural", "question": "q", "roles": ["AI Engineering Lead"]},
]
LEAD = "AI Engineering Lead"


def t_swap():
    snap_round = [dict(q) for q in ROUND]
    snap_bank = [dict(q) for q in BANK]
    for seed in range(40):
        out = e.swap_questions(ROUND, BANK, seed, 2, LEAD)
        ids = [q["id"] for q in out]
        assert len(out) == 6 and len(set(ids)) == 6, ids
        assert "A2" in ids, ids
        assert sum(q["area"] in e.NEW_AREAS for q in out) == 2, ids
    assert ROUND == snap_round and BANK == snap_bank
    assert e.swap_questions(ROUND, BANK, 3, 2, LEAD) == e.swap_questions(ROUND, BANK, 3, 2, LEAD)
    assert [q["id"] for q in e.swap_questions(ROUND, BANK, 3, 0, LEAD)] == [q["id"] for q in ROUND]
    for seed in range(40):
        ids = {q["id"] for q in e.swap_questions(ROUND, BANK, seed, 2, "GenAI Engineer")}
        assert not ids & {"B1", "B2"}, ids
    assert raises(e.swap_questions, ROUND, BANK, 1, 3, LEAD)
    assert raises(e.swap_questions, ROUND, BANK, 1, -1, LEAD)
    assert raises(e.swap_questions, ROUND, BANK, 1, True, LEAD)
    assert raises(e.swap_questions, ROUND, BANK, 1, 1, "Chef")
    assert raises(e.swap_questions, ROUND[:5], BANK, 1, 1, LEAD)
    assert raises(e.swap_questions, ROUND[:5] + [BANK[0]], BANK, 1, 1, LEAD)
    tiny = [BANK[0]]
    assert raises(e.swap_questions, ROUND, tiny, 1, 2, LEAD)


for name, fn in [("rrf_fuse", t_rrf), ("paired_ci", t_paired),
                 ("triage_error", t_triage), ("swap_questions", t_swap)]:
    check(name, fn)

print("ALL PASS" if not failures else f"{len(failures)} FAILED")
```

**Part 2 final task (no code).** Write five new questions of your own for one of the three new areas, each with a three-level follow-up ladder (recall, mechanism, failure and trade-off) and a "facts to check against" line that names the lesson section the answer comes from. Do not use a fact the lesson lists as unverified (for example the Message Batches price discount, or "tool poisoning" as a named MCP attack). Then draw a repeat round for each role with `swap_questions`, run it with your runner, and add the rows to `ROUND_RESULTS.md` with a note "extended bank".

## Stretch (optional)

- Print a per-area summary at the end, so you can see which areas are Weak.
- Add a `--list` option that prints the question ids a round would draw, without asking anything, so you can check the area counts quickly. Use it for testing only, never before a real round: the questions must stay face down.

## When you finish

Grade yourself with `rubric.md` before opening `solution.md`.
