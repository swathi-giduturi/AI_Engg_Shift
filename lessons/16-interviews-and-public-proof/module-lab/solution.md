Try the lab before reading this.
Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 16 reference solution

This is one good answer, not the only one. Facts come from the three lessons: 16.1 (`../16.1-python-coding-interviews/lesson.md`), 16.2 (`../16.2-agentic-system-design/lesson.md`) and 16.3 (`../16.3-mock-interviews/lesson.md`). Their `resources.md` files back the same facts. All code is a learning prototype. Nobody has run it.

## 1. The scoring program

Design choices:

- The rules live in one dictionary, so a reader sees every pass mark in one place.
- `check_round` validates before it scores. A typo in a criterion name must not turn into a silent zero or a silent pass.
- It collects every reason. A learner who fails should see all causes at once.
- `final_scores` enforces "lower, never raise" in code. (16.3 lesson, section 4, step 8.)
- A design item has `min_item` 0 because it is a single item. The "no Weak answer" rule does not apply to it.

`score.py`

```python
import json
import sys

ROUNDS = {
    "coding": {
        "criteria": ["works", "rules", "routine", "failing_test", "explain"],
        "min_total": 21, "min_item": 5, "no_zero": ["works"],
    },
    "design": {
        "criteria": ["clarify", "estimate", "simplest", "failure_modes",
                     "evaluation", "security", "cost", "defence"],
        "min_total": 12, "min_item": 0, "no_zero": ["clarify", "simplest"],
    },
    "deep_dive": {
        "criteria": ["correct", "decision", "evidence", "cost", "follow_up"],
        "min_total": 42, "min_item": 5, "no_zero": ["correct"],
    },
}


def quality(points):
    if points <= 4:
        return "Weak"
    if points <= 7:
        return "OK"
    return "Strong"


def check_round(name, items):
    if name not in ROUNDS:
        raise ValueError(f"Unknown round '{name}'. Known rounds: {sorted(ROUNDS)}")
    cfg = ROUNDS[name]
    reasons, total = [], 0
    for item in items:
        scores = item["scores"]
        missing = [c for c in cfg["criteria"] if c not in scores]
        extra = [c for c in scores if c not in cfg["criteria"]]
        if missing or extra:
            raise ValueError(f"{item['id']}: missing {missing}, unexpected {extra}")
        for crit, pts in scores.items():
            if pts not in (0, 1, 2):
                raise ValueError(f"{item['id']}: {crit} must be 0, 1 or 2, got {pts!r}")
        item_total = sum(scores.values())
        total += item_total
        if item_total < cfg["min_item"]:
            reasons.append(
                f"{item['id']} scored {item_total} ({quality(item_total)}), "
                f"below the minimum of {cfg['min_item']}")
        for crit in cfg["no_zero"]:
            if scores[crit] == 0:
                reasons.append(f"{item['id']} scored 0 on {crit}")
    if total < cfg["min_total"]:
        reasons.append(f"total {total} is below {cfg['min_total']}")
    return (not reasons), total, reasons


def final_scores(first_items, checked_items):
    checked_by_id = {i["id"]: i["scores"] for i in checked_items}
    final = []
    for item in first_items:
        new_scores = checked_by_id[item["id"]]
        for crit, pts in item["scores"].items():
            if new_scores[crit] > pts:
                raise ValueError(
                    f"{item['id']}/{crit}: {pts} -> {new_scores[crit]}. "
                    "You may lower a score after checking, never raise it.")
        final.append({"id": item["id"], "scores": dict(new_scores)})
    return final


def load(path):
    with open(path) as f:
        return json.load(f)


def main(argv):
    if len(argv) not in (2, 3):
        print("usage: python score.py scores_first.json [scores_checked.json]")
        return 2
    data = load(argv[1])
    if len(argv) == 3:
        checked = load(argv[2])
        data = {name: final_scores(items, checked[name]) for name, items in data.items()}
    all_passed = True
    for name, items in data.items():
        passed, total, reasons = check_round(name, items)
        print(f"{name}: {'PASS' if passed else 'FAIL'} ({total} points)")
        for reason in reasons:
            print(f"  - {reason}")
        all_passed = all_passed and passed
    return 0 if all_passed else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

`test_score.py`

```python
from score import check_round, final_scores

CODING = ["works", "rules", "routine", "failing_test", "explain"]


def item(item_id, value=2, **overrides):
    scores = {c: value for c in CODING}
    scores.update(overrides)
    return {"id": item_id, "scores": scores}


def raises(func, *args):
    try:
        func(*args)
    except ValueError:
        return True
    return False


def test_all_twos_pass():
    passed, total, reasons = check_round("coding", [item("A"), item("B"), item("C")])
    assert passed and total == 30 and reasons == []


def test_zero_on_works_fails_despite_high_total():
    passed, total, reasons = check_round(
        "coding", [item("A", works=0), item("B"), item("C")])
    assert total == 28 and not passed
    assert any("works" in r for r in reasons)


def test_weak_problem_fails():
    weak = {"id": "C", "scores": {"works": 2, "rules": 2, "routine": 0,
                                  "failing_test": 0, "explain": 0}}
    passed, total, reasons = check_round("coding", [item("A"), item("B"), weak])
    assert total == 24 and not passed
    assert any("Weak" in r for r in reasons)


def test_final_scores_lower_ok_raise_rejected():
    first = [item("A", rules=1)]
    assert final_scores(first, [item("A", rules=0)])[0]["scores"]["rules"] == 0
    assert raises(final_scores, first, [item("A", rules=2)])


def test_bad_input_raises():
    assert raises(check_round, "coding", [item("A", works=3)])
    assert raises(check_round, "interview", [item("A")])
    assert raises(check_round, "coding", [{"id": "A", "scores": {"works": 2}}])


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
```

Why test 3 gives 24: A and B are 10 each, C is 4. The total is above 21 but C is Weak (4 is below 5). The round still fails.

## 2. Coding round

### Problem A: the loop

`loop.py`

```python
import json
from base import MODEL, run_tool


def run_agent(client, tool_defs, task, max_turns=5):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_turns):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
        if response.stop_reason != "tool_use":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return response.stop_reason, text
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                out = {"content": json.dumps(run_tool(block.name, block.input))}
            except Exception as exc:
                out = {"content": f"{type(exc).__name__}: {exc}", "is_error": True}
            results.append({"type": "tool_result", "tool_use_id": block.id, **out})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return "max_turns", ""
```

This follows 16.1 lesson, Sample 2. Reasons for each decision:

- `for _ in range(max_turns)` is the stopping condition. Agents should have one, such as a maximum number of iterations. It is also a cost cap, because each turn is a model call. (16.1 lesson, section 6, Cost.)
- The only exit test is `stop_reason != "tool_use"`. `max_tokens` and `refusal` are not final answers, so the function returns the reason with the text, and the caller checks it.
- The inner loop visits every block. One `tool_result` per `tool_use` block, even if the tool failed.
- `results.append` sits outside the `try`, so each block gets exactly one result.
- `tool_use_id` is `block.id`, never the name.
- The assistant message is `response.content` unchanged. The results go in one `user` message, with no text before them.
- Error text names the exception and the message, and `run_tool` lists the real tool names for an unknown tool. That is instructive error text.

What the code leaves out, to say aloud: a limit on repeated retries of the same failing call, retrying `max_tokens` with a larger limit when a `tool_use` was cut off, logging of each turn's stop reason and tool names, and tests against the real API.

`test_loop.py`

```python
from fake import Block, FakeClient, reply
from loop import run_agent


def text(t):
    return Block(type="text", text=t)


def call(call_id, name, **tool_input):
    return Block(type="tool_use", id=call_id, name=name, input=tool_input)


def test_two_calls_one_unknown():
    client = FakeClient([
        reply("tool_use", call("t1", "add", a=2, b=3), call("t2", "nope")),
        reply("end_turn", text("The sum is 5.")),
    ])
    assert run_agent(client, [], "Add 2 and 3") == ("end_turn", "The sum is 5.")
    sent = client.messages.last_messages
    assert sent[-2]["role"] == "assistant"
    assert sent[-1]["role"] == "user"
    blocks = sent[-1]["content"]
    assert [b["tool_use_id"] for b in blocks] == ["t1", "t2"]
    assert blocks[0]["content"] == "5" and "is_error" not in blocks[0]
    assert blocks[1]["is_error"] is True and "add" in blocks[1]["content"]


def test_turn_cap():
    client = FakeClient([reply("tool_use", call("t1", "add", a=1, b=1))] * 3)
    assert run_agent(client, [], "loop", max_turns=2) == ("max_turns", "")
    assert len(client.messages.script) == 1


def test_max_tokens_is_not_a_final_answer():
    client = FakeClient([reply("max_tokens", text("The sum is"))])
    assert run_agent(client, [], "x") == ("max_tokens", "The sum is")


def test_bad_tool_input_is_an_error_result():
    client = FakeClient([
        reply("tool_use", call("t1", "add", a=1)),
        reply("end_turn", text("done")),
    ])
    run_agent(client, [], "x")
    block = client.messages.last_messages[-1]["content"][0]
    assert block["is_error"] is True and "TypeError" in block["content"]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
```

Note on test 2: `[reply(...)] * 3` repeats the same reply object three times. That is fine here because the loop never changes a reply.

### Problem B: the broken loop

The six faults in `broken.py`, with the rule each breaks:

| # | Fault | Rule | Real API effect |
|---|---|---|---|
| 1 | The assistant message is never appended. | Add the response `content` unchanged as an `assistant` message. (handle-tool-calls, in 16.1 lesson, section 3.4.) | A 400 error: tool results with no matching `tool_use` before them. |
| 2 | A text block comes before the `tool_result` blocks. | `tool_result` first, text after. | A 400 error with "tool_use ids were found without tool_result blocks immediately after". |
| 3 | `tool_use_id` is `block.name`. | It is the `id` of the `tool_use` block. | The same 400 error. |
| 4 | A failing tool gives the text `"failed"` with no `is_error`. | Return `is_error: true` with an instructive message. | A failure looks like success. The model may repeat the same call. |
| 5 | The loop exits only on `end_turn`. | Stop reasons differ. Leave on anything other than `tool_use`. | On `max_tokens` or `refusal` the loop spins and calls the model again. In the fake it raises `IndexError`. |
| 6 | There is no turn cap. | Keep a stopping condition. | A run that never ends, with growing cost. |

Fixing order, said aloud: first the shape of the two appended messages (faults 1 to 3), because they break every run. Then every block answered with `is_error` set (4). Then the exits (5 and 6). (16.1 lesson, section 5, Sample 6 closing note.)

`fixed.py` is `run_agent` from `loop.py`. To prove it:

```python
from fake import Block, FakeClient, reply
from loop import run_agent
from broken import run_agent_broken

script = [reply("max_tokens", Block(type="text", text="cut off"))]
try:
    run_agent_broken(FakeClient(script), [], "x")
except IndexError:
    print("broken loop called the model again and ran off the end of the script")
print(run_agent(FakeClient([reply("max_tokens", Block(type="text", text="cut off"))]), [], "x"))
```

Expected, not measured: the first line prints, then `('max_tokens', 'cut off')`.

The fake did not catch faults 1 to 3 for you. Only reading `last_messages` does. (16.1 lesson, Sample 6 note.)

### Problem C: retry

`retry.py`

```python
import asyncio

RETRYABLE_CODES = {408, 409, 429}


class ApiError(Exception):
    def __init__(self, status_code):
        super().__init__(f"HTTP {status_code}")
        self.status_code = status_code


def is_retryable(exc):
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)


async def call_with_retry(call, max_attempts=3, base_delay=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            await sleep(base_delay * 2 ** (attempt - 1))
```

Copied from 16.1 lesson, Sample 4, without the demo `main`. Decisions:

- The whole policy is in `is_retryable`: timeouts, 408, 409, 429 and any 5xx. A 400 is never retried. This copies the SDK's documented defaults, including three attempts in all.
- A capped `for` loop gives a hard stop. A bare `raise` re-raises the same error for a non-retryable error, or when attempts run out.
- The wait doubles: 0.5, then 1.0.
- `sleep` is a parameter, so a test records the waits and finishes at once.
- `await sleep(...)`, never `time.sleep(...)`.
- Left out, and said aloud: jitter, a cap on total time, and reading `retry-after`. The lesson has no source for a random-number API, so no jitter code is shown.
- If you wrap an SDK call in your own retry, the attempts multiply: three of yours times three of the SDK's is nine calls. Pick one layer to own retries. (16.1 lesson, section 6. This is the content team's conclusion.)

`test_retry.py`

```python
import asyncio
from retry import ApiError, call_with_retry


def make(outcomes):
    outcomes = list(outcomes)

    async def flaky():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    return flaky


def fake_sleeper():
    waits = []

    async def fake_sleep(seconds):
        waits.append(seconds)
    return waits, fake_sleep


def test_retries_then_succeeds():
    waits, fake_sleep = fake_sleeper()
    result = asyncio.run(call_with_retry(
        make([ApiError(429), ApiError(500), "ok"]), sleep=fake_sleep))
    assert result == "ok" and waits == [0.5, 1.0]


def test_bad_request_is_not_retried():
    waits, fake_sleep = fake_sleeper()
    try:
        asyncio.run(call_with_retry(make([ApiError(400), "ok"]), sleep=fake_sleep))
    except ApiError as exc:
        assert exc.status_code == 400
    else:
        raise AssertionError("expected ApiError")
    assert waits == []


def test_attempts_run_out():
    waits, fake_sleep = fake_sleeper()
    try:
        asyncio.run(call_with_retry(make([ApiError(503)] * 3), sleep=fake_sleep))
    except ApiError as exc:
        assert exc.status_code == 503
    else:
        raise AssertionError("expected ApiError")
    assert waits == [0.5, 1.0]


def test_timeout_is_retried():
    waits, fake_sleep = fake_sleeper()
    result = asyncio.run(call_with_retry(
        make([TimeoutError(), "ok"]), sleep=fake_sleep))
    assert result == "ok" and waits == [0.5]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
```

### What a scored coding round looks like

A learner who wrote a correct loop but never tested a failing input, and wrote no routine notes, might score A as works 2, rules 2, routine 0, failing_test 0, explain 1. That is 5, which is OK but weak overall. The pattern to fix is the routine, not the code. This is why the routine is scored.

## 3. System design round: reference design for a code review agent

This is a learning prototype. Nobody has built or measured it. Everything marked *assumed* is a made-up round number. Your design can differ. What matters is that you can defend each box.

### Clarify (about 5 minutes)

| Question | Assumed answer |
|---|---|
| What is one finished task? | A pull request gets a short list of review comments, each tied to a line. |
| What may it do without a person? | Read the diff and the repository, run tests, draft comments. A person approves before any comment is posted. |
| How many pull requests? | 200 per day. *Assumed.* |
| What is sensitive? | Source code of the company. It must not leave the approved environment. |
| Are most diffs small? | Yes, most are small and routine. A few are large and cross many files. *Assumed.* |

The last answer decides the shape. Small routine diffs are a well-defined task, so a workflow fits. Large cross-file diffs may be open-ended, so an agent may fit. (16.2 lesson, section 3.2.)

### Estimate (about 5 minutes)

| Item | Working | Result |
|---|---|---|
| Average load | 200 per 8 hours | 25 per hour, under 1 per minute |
| Peak load | 3 times average. *Assumed.* | about 1.5 per minute, 0.025 QPS |
| Plain chat baseline | *Assumed* | 4,000 tokens per review |
| Single agent on every review | about 4 times | about 16,000 tokens per review, 3.2 million per day |
| Multi-agent on every review | about 15 times | about 60,000 tokens per review, 12 million per day |

The 4 times and 15 times figures are Anthropic's, from one research system with older models. Say so. (16.2 lesson, section 3.4.) No prices are in the sources, so the estimate stops at tokens. In an interview, multiply by a price you state as an assumption.

### Sketch, simplest first

```mermaid
flowchart TD
    PR["Pull request opened"] --> SAFE["Safety layer: size limit, secret check"]
    SAFE --> R{"Router: small or large diff?"}
    R -->|small| W["Fixed workflow: fetch diff, run tests, draft comments"]
    R -->|large| A["Single agent with 3 tools, max iterations set"]
    W --> G["Post-LLM guardrails"]
    A --> G
    G --> H["Person approves, then comments are posted"]
    O["Observability: traces"] -.watches.- R
    O -.watches.- W
    O -.watches.- A
```

Defence of the boxes (simplest replacement, then evidence):

- Router. Simplest: send every diff to one agent. Fails because every review pays the agent's token cost and most are small. Evidence: your own 15.4 record, or invented record R1 in `starter.md`. Keep it only if your evaluation shows the workflow is good enough for small diffs.
- Fixed workflow. This is prompt chaining. Simplest: one model call on the diff with no tests. Try that first and keep the test step only if evaluation shows it helps.
- Single agent for large diffs. The steps cannot be predicted. It has a maximum number of iterations. Simplest: route large diffs to a person. This is a real option. Compare both on the evaluation set.
- No multi-agent box. Check the poor-fit list. Coding is on it. Agents would share one repository context. A review is a low-value task per item given about 15 times the tokens. (16.2 lesson, section 3.4.)
- Person approves. From the clarify answer. Evidence: your approval gate from 10.6.
- Streaming removed. Nobody watches the reply being typed. A removed default box, with a reason.

### Deep dive: the agent branch

1. Tools. A minimal viable set: read file, list changed files, run tests. Make mistakes hard: for example, require full paths from the repository root. That is the same idea as requiring absolute file paths. (16.2 lesson, section 3.6.)
2. Context. Just-in-time retrieval: keep file paths in context and load a file only when needed. Clear old tool results as a low-risk form of compaction.
3. State. Save checkpoints so a failed run resumes. Errors compound in long runs.
4. Untrusted text. The diff and the files can hold text that tries to instruct the model. Keep them in `tool_result` blocks and treat them as untrusted. (16.1 lesson, section 6, Security.)

### Trade-offs, failures, evaluation, evolution

Trade-offs:

- The router saves tokens, but a wrong route sends a hard diff down the cheap path.
- The agent branch handles large diffs better, at the price of latency, cost and compounding errors.
- The approval step adds delay and gives safety.

Failure modes with detection (the detection column is a suggestion. Replace each with what you did in your projects):

| Failure | Detection |
|---|---|
| Hallucination (a comment about code that is not there) | A person's rejections before posting. A faithfulness check on drafts. |
| Prompt injection | Guardrail hits logged. Traces of unexpected tool calls. |
| Provider outage | Error rate in traces. Runs that resumed from a checkpoint. |
| Embedding drift (only if retrieval is used) | A falling context-recall score on the evaluation set. |
| Multi-tenant isolation | A test pull request from one team that must never read another team's code. |

Evaluation: about 20 real pull requests with known defects to start. An LLM judge with a rubric, scored on the end state (was the defect found, was the comment correct), not on the path. Keep human review, because human testing caught a bias that automation missed in Anthropic's work. (16.2 lesson, section 5, Step 5.)

Security: injection and the approval gate as above. Least privilege on the tools. No write tool at all. Cost: the multipliers above, a turn cap, and a size limit in the safety layer.

Evolution: A/B prompt tests, an evaluation gate before each release, gradual model migration. If the large-diff branch proves too weak, the next step up is orchestrator-workers. Say what evidence would make you take it.

### Scoring the reference

Against the lab's criteria this design scores: clarify 2, estimate 2, simplest 2, failure_modes 2, evaluation 2, security 2, cost 2, defence 2. A weaker answer often scores 0 on simplest (starts with several agents) or 0 on clarify (starts drawing at minute one). Those two zeros fail the round whatever else is good. The clarify rule is there because the community source calls skipping Clarify the most reported failure. (16.2 lesson, section 8, mistake 1.)

## 4. Project deep-dive: reference answers and checks

Use the six cards in `starter.md`. The Correct score depends on the fact lists in 16.3 lesson, section 6. The minimum facts for each card:

| Card | Minimum facts for Correct |
|---|---|
| M1 | Host: the AI application. Client: keeps a connection to one server. Server: provides context. The host creates one client per server. (16.3 lesson, section 6.1.) |
| M2 | Stdio: local processes, no network overhead. Streamable HTTP: HTTP POST with optional Server-Sent Events. It supports bearer tokens, API keys and custom headers, and MCP recommends OAuth for tokens. Name your protocol version. The architecture page shows `2026-07-28`, which is stateless. |
| A2 | Check the four poor-fit questions: shared context, many dependencies, a coding task, low value. Agents use about 4 times and multi-agent about 15 times the tokens of chat, as Anthropic reports. Start with the simplest design. |
| C1 | Context rot. Compaction, structured note-taking, sub-agents returning summaries, or just-in-time retrieval. Name what you lost. |
| S1 | Name your Lab 10 attack and its OWASP category. LLM01 Prompt Injection and LLM06 Excessive Agency are the likely ones. Excessive Agency has three root causes: excessive functionality, excessive permissions and excessive autonomy. A second layer of defence is a different control, such as an approval step or least privilege. |
| S1-fallback | Token Passthrough. A server must not accept tokens that were not issued for it. Start with minimal scopes and avoid wildcard scopes such as `*`. |
| P1 | What you saw first, how you found the cause (traces), what you changed. Without traces: logs and replaying inputs, and say what you would add. |
| P1-fallback | Diagnose with tracing. The vague-instruction cause. Give each worker an objective, output format, tool guidance and task boundaries. Release with a rainbow deployment. A failure at step 40 of 50: resume from a checkpoint, do not restart. |

### One worked pair: M2 with the invented TicketBot project

Weak answer, which is heading for Weak:

> "I used stdio because it is simpler. It worked fine."

Scores: correct 1, decision 1, evidence 0, cost 0. The follow-up "How would authentication work if you switched?" gets "I would add a login", so follow_up 0. Total 2 of 10. It states a choice and nothing else.

Strong answer, using invented record D1 (the numbers are invented, so this is practice only):

> "**Decision:** stdio, because the server ran as a local process next to the agent. **Rejected:** Streamable HTTP, which is the transport for a networked server. I did not need a network hop. **Evidence:** in my runs the tool list loaded in under a second with four tools, and the decision record is D1. **Cost:** a stdio server cannot be shared by other machines. I would switch to Streamable HTTP when a second team needs it. I built against protocol version [your version]. The architecture page now shows 2026-07-28, which is stateless."
>
> Follow-up: "Streamable HTTP supports bearer tokens and API keys, and MCP recommends OAuth to get tokens. I would use OAuth. I have not verified the details of the flow, so I would read the spec."

Scores: correct 2, decision 2, evidence 1 (the evidence is invented, so in a real round you would need your own number), cost 2, follow_up 2. That is 9. The honest "I have not verified" keeps Correct at 2. A confident wrong detail would drop it to 0 and fail the round. (16.3 lesson, mistake 10.)

## 5. Final verdict and report: what good looks like

A good `lab16_report.md` has:

- Three rows with totals from the program, not typed by hand.
- The weakest criterion per round from the numbers, such as "routine" in coding.
- One specific fix per weak area, such as "Say the six routine steps aloud with a timer before typing".
- A named repeat plan for any failed round, using new questions or a new prompt.

If your round failed, that is useful information. The lab does not require a pass. It requires that you sit, score honestly and record. The scorer is how you stay honest.
