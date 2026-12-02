Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `debug_task.py` and `debug_offline.py` below and the outputs stated for them.

# 2.7 Debug task — four faults in code that looks fine

Below is a small module that looks correct. It has **four planted faults** (the fourth was added 2026-11, deepening), each one a common mistake from the lesson. Your job is to find each fault from its symptom, fix it, and say why it happened. Do not open `solution.md` until you have tried all four.

**Time:** about 60 minutes.

**Cost.** Faults 2, 3 and 4 have a free offline route (`debug_offline.py`). Fault 1 needs one real call to `claude-sonnet-5-5` that is rejected by the API. A rejected request returns no answer; check your usage page to see what it cost.

**Setup.** Work in the lab's `work/` folder with the virtual environment active. It needs `common.py` and `handbook.py` from the lab.

---

## The code

Save as `debug_task.py`.

```python
"""Debug task for 2.7. Four faults are planted. Learning prototype."""
from common import MODEL
from handbook import PAGES


def ask_no_thinking(client, question):
    """Answer a question with thinking turned off. Returns the answer text."""
    r = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        thinking={"type": "disabled"},
        messages=[{"role": "user", "content": question}],
    )
    return "".join(b.text for b in r.content if b.type == "text")


def show_thinking(client, question):
    """Return (thinking summary, answer text) for a question."""
    r = client.messages.create(
        model=MODEL,
        max_tokens=16000,
        thinking={"type": "adaptive", "display": "summarized"},
        messages=[{"role": "user", "content": question}],
    )
    summary = r.content[0].thinking
    answer = r.content[1].text
    return summary, answer


def check_citations(response):
    """For each page citation, print its page and whether the quote is on that page."""
    for block in response.content:
        if block.type != "text":
            continue
        for c in (block.citations or []):
            if c.type != "page_location":
                continue
            page_text = " ".join(PAGES[c.start_page_number])
            found = " ".join(c.cited_text.split()) in " ".join(page_text.split())
            print(f"page {c.start_page_number}: {'ok' if found else 'NOT FOUND'}")


def next_assistant_turn(response):
    """Build the assistant message to send back before the tool_result. (added 2026-11)"""
    kept = [b for b in response.content if b.type in ("thinking", "tool_use")]
    return {"role": "assistant", "content": kept}
```

Save as `debug_offline.py`. It is test scaffolding: scripted responses, no API calls.

```python
"""Offline harness for debug_task.py. No API calls, no cost."""
from types import SimpleNamespace as NS

import debug_task as d


class FakeClient:
    def __init__(self, response):
        self.messages = NS(create=lambda **kw: response)


def page_cite(page, quote):
    return NS(type="page_location", cited_text=quote, document_index=0, document_title="t",
              start_page_number=page, end_page_number=page + 1)


print("--- fault 2 scenario: the model did not think ---")
no_think = NS(content=[NS(type="text", text="21")])
try:
    print(d.show_thinking(FakeClient(no_think), "What is 7 x 3?"))
except Exception as exc:
    print("crashed:", type(exc).__name__, exc)

print("--- fault 2 scenario: the model did think ---")
did_think = NS(content=[NS(type="thinking", thinking="Euclid steps", signature="x"),
                        NS(type="text", text="21")])
print(d.show_thinking(FakeClient(did_think), "GCD of 1071 and 462?"))

print("--- fault 3 scenario: two correct citations ---")
cited = NS(content=[
    NS(type="text", text="Loans are for 21 days.",
       citations=[page_cite(2, "Loans are for 21 days.")]),
    NS(type="text", text=" Membership is free under 18.",
       citations=[page_cite(4, "Membership is free for anyone under 18.")]),
])
try:
    d.check_citations(cited)
except Exception as exc:
    print("crashed:", type(exc).__name__, exc)

print("--- fault 4 scenario: a redacted_thinking block is in the turn ---")
tool_turn = NS(content=[NS(type="thinking", thinking="", signature="s1"),
                        NS(type="redacted_thinking", data="enc"),
                        NS(type="tool_use", id="t1", name="get_weather", input={})])
sent = d.next_assistant_turn(tool_turn)
print("blocks produced:", len(tool_turn.content), "blocks sent back:", len(sent["content"]))
print("types sent back:", [b.type for b in sent["content"]])
```

---

## Symptoms

### Fault 1 — a real call fails

You call `ask_no_thinking(client, "Say hello.")` with a real client on `claude-sonnet-5-5`. It raises a `BadRequestError` (HTTP 400). The error message talks about how to turn thinking off on this model. You had read that "disabled" is how you turn thinking off, and the same line worked on another model.

Your task: make the function work on `claude-sonnet-5-5`, and say what the response should contain afterwards.

### Fault 2 — crashes on some inputs only

Run `python debug_offline.py`. The "did think" scenario prints a pair. The "did not think" scenario crashes. With a real client, `show_thinking` works for hard questions and crashes for easy ones.

Your task: make `show_thinking` return a pair on every run, with an empty summary when there is no thinking block. Also say which usage field you would read to measure thinking, since a summary alone does not show it. After the fix, the offline "did not think" scenario should print `('', '21')` and the "did think" scenario should print `('Euclid steps', '21')`.

### Fault 3 — good citations flagged, and a crash

The "two correct citations" scenario in `debug_offline.py` has two citations whose quotes really are on the pages they name. The first prints `page 2: NOT FOUND`, which is wrong. The second crashes with an exception. With a real PDF the same thing happens: correct citations are reported as not found, and a citation to the last page crashes.

Your task: make both scenarios print `ok`. After the fix, the output should be `page 2: ok` and `page 4: ok`.

### Fault 4 — a tool loop that fails on some runs only (added 2026-11, deepening)

An agent built on `next_assistant_turn` runs a tool loop on `claude-sonnet-5-5` with adaptive thinking. Most runs finish. Some runs fail on the second request of a turn (the one that carries the `tool_result`) with a 400 `invalid_request_error`. The message contains `` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified ``. Retrying the same request body fails the same way. Runs where the model wrote no `redacted_thinking` block never fail.

Run `python debug_offline.py`. The fault 4 scenario prints:

```
--- fault 4 scenario: a redacted_thinking block is in the turn ---
blocks produced: 3 blocks sent back: 2
types sent back: ['thinking', 'tool_use']
```

Your task: change `next_assistant_turn` so the offline scenario sends back every block the model produced, in the original order. Then say why the failure is intermittent, and name the test that would have caught it.

---

## Rules

- Change only what is needed for each fault. Do not rewrite the module.
- For each fault, write: what you saw, the cause, your fix, and how you checked it.
- Then write one sentence: which automated check would have caught each fault before you ran it for real?

When you are done, read `solution.md`.
