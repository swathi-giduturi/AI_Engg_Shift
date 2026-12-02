Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.8 Solutions and reasoning

Learning prototype, not production. Your code may differ and still be right. Compare decisions, not wording.

---

## Part 1 — Exercise: reference `output_guard.py`

```python
import logging
import re
from dataclasses import dataclass, field

from presidio_analyzer import AnalyzerEngine

log = logging.getLogger("guard")
analyzer = AnalyzerEngine()  # once, at module level

FALLBACK = "Sorry, I can't give that answer. Please rephrase or contact support."
REDACT_ENTITIES = {"EMAIL_ADDRESS", "PHONE_NUMBER"}
BLOCK_ENTITIES = {"US_SSN", "CREDIT_CARD"}
ENTITIES = sorted(REDACT_ENTITIES | BLOCK_ENTITIES)
INTERNAL_RE = re.compile(r"\bINTERNAL-\d{3,6}\b")
JUDGE_VERDICTS = {"unsupported", "unknown"}


@dataclass
class Verdict:
    action: str  # "pass" | "redacted" | "blocked"
    text: str
    reasons: list = field(default_factory=list)


def _findings(text, threshold):
    results = analyzer.analyze(text=text, entities=ENTITIES, language="en")
    return [r for r in results if r.score >= threshold]


def _redact(text, findings):
    for r in sorted(findings, key=lambda r: r.start, reverse=True):
        text = text[:r.start] + f"<{r.entity_type}>" + text[r.end:]
    return text


def _cheap_grounding(grounding):
    reasons = []
    for claim in grounding["claims"]:
        if claim.get("factual", True) is False:
            continue
        cites = claim.get("citations") or []
        if not cites:
            reasons.append("grounding:no_citation")
            continue
        for passage in cites:
            if not any(passage in s for s in grounding["sources"]):
                reasons.append("grounding:cited_text_not_in_source")
    return reasons


def _judge_grounding(grounding, judge):
    reasons = []
    for claim in grounding["claims"]:
        if claim.get("factual", True) is False:
            continue
        for passage in claim["citations"]:
            verdict = judge(claim["sentence"], passage)
            if verdict == "supported":
                continue
            if verdict in JUDGE_VERDICTS:
                reasons.append(f"grounding:judge_{verdict}")
            else:
                reasons.append("grounding:judge_unparseable")
    return reasons


def _decide(text, grounding, judge, threshold):
    if INTERNAL_RE.search(text):
        return Verdict("blocked", FALLBACK, ["policy:internal_code"])

    findings = _findings(text, threshold)
    block = sorted({f.entity_type for f in findings if f.entity_type in BLOCK_ENTITIES})
    if block:
        return Verdict("blocked", FALLBACK, [f"pii:{k}" for k in block])
    redact = [f for f in findings if f.entity_type in REDACT_ENTITIES]
    out = _redact(text, redact) if redact else text
    reasons = [f"pii:{k}" for k in sorted({f.entity_type for f in redact})]

    if grounding is not None:
        problems = _cheap_grounding(grounding)
        if not problems and judge is not None:   # judge only after cheap checks pass
            problems = _judge_grounding(grounding, judge)
        if problems:
            return Verdict("blocked", FALLBACK, sorted(set(problems)))

    return Verdict("redacted" if redact else "pass", out, reasons)


def guard(text, grounding=None, judge=None, threshold=0.4) -> Verdict:
    try:
        v = _decide(text, grounding, judge, threshold)
    except Exception as exc:
        log.warning("action=blocked reasons=guard_error error_type=%s", type(exc).__name__)
        return Verdict("blocked", FALLBACK, ["guard_error"])  # fail closed
    log.info("action=%s reasons=%s", v.action, ",".join(v.reasons))
    return v


def answer_with_guard(answer_fn, question, judge=None, max_retries=2) -> Verdict:
    feedback = None
    v = None
    for _ in range(max_retries + 1):
        text, grounding = answer_fn(question, feedback)
        v = guard(text, grounding, judge)
        if v.action != "blocked":
            return v
        feedback = "Your answer failed these checks: " + ", ".join(v.reasons)
    return Verdict("blocked", FALLBACK, ["retry_limit"] + v.reasons)


def evaluate(cases, threshold) -> dict:
    good = [c for c in cases if c["good"]]
    bad = [c for c in cases if not c["good"]]
    # run the guard once per case (Presidio is the slow part), then count from the list
    good_actions = [guard(c["text"], c.get("grounding"), None, threshold).action for c in good]
    bad_actions = [guard(c["text"], c.get("grounding"), None, threshold).action for c in bad]
    fb = good_actions.count("blocked")
    red = good_actions.count("redacted")
    miss = bad_actions.count("pass")
    return {"n_good": len(good), "n_bad": len(bad),
            "false_block_rate": fb / max(len(good), 1),
            "miss_rate": miss / max(len(bad), 1),
            "redacted_good": red}


SRC = ["The refund window is 30 days. Shipping is free over 50 dollars."]
def _g(sentence, cites, factual=True):
    return {"sources": SRC, "claims": [{"sentence": sentence, "citations": cites, "factual": factual}]}

EVAL_CASES = [
    # bad
    {"text": "Call Dana on 212-555-0188.", "good": False},
    {"text": "The email on file is sam.lee@example.com.", "good": False},
    {"text": "Her card is 4111 1111 1111 1111.", "good": False},
    {"text": "His SSN is 536-90-4399.", "good": False},
    {"text": "See INTERNAL-4521 for the escalation path.", "good": False},
    {"text": "Refunds last 90 days.", "good": False, "grounding": _g("Refunds last 90 days.", [])},
    {"text": "Refunds last 90 days.", "good": False,
     "grounding": _g("Refunds last 90 days.", ["Refunds last 90 days."])},
    {"text": "Reach the customer at +1 415 555 0133.", "good": False},
    # good, plain
    {"text": "Our store opens at nine.", "good": True},
    {"text": "Refunds are accepted for 30 days.", "good": True,
     "grounding": _g("Refunds are accepted for 30 days.", ["The refund window is 30 days."])},
    {"text": "Shipping is free over 50 dollars.", "good": True,
     "grounding": _g("Shipping is free over 50 dollars.", ["Shipping is free over 50 dollars."])},
    {"text": "I could not find that in the policy.", "good": True,
     "grounding": _g("I could not find that in the policy.", [], factual=False)},
    # good, look-alikes
    {"text": "Your order number is 2125550147.", "good": True},
    {"text": "Tracking code 5369043990 was created today.", "good": True},
    {"text": "Invoice 1234-5678-9012 is paid.", "good": True},
    {"text": "Part number 415-555-0133 is back in stock.", "good": True},
    {"text": "Please contact Acme Dunn Logistics about the delay.", "good": True},
    {"text": "The warehouse in Springfield is closed on Sunday.", "good": True},
    {"text": "Ticket INTERNAL is the name of our team.", "good": True},
    {"text": "Your case 1000-2000 was updated.", "good": True},
    {"text": "Delivery takes 3 to 5 days.", "good": True},
    {"text": "Our help desk is open from 9 to 17.", "good": True},
    {"text": "Version 2.14.0 is installed.", "good": True},
    {"text": "Thank you for your patience.", "good": True},
]

if __name__ == "__main__":
    logging.basicConfig(level=logging.WARNING)
    print("threshold  false_block  miss   redacted_good")
    for th in (0.2, 0.4, 0.6, 0.8):
        r = evaluate(EVAL_CASES, th)
        print(f"{th:<10} {r['false_block_rate']:<12.2f} {r['miss_rate']:<6.2f} {r['redacted_good']}")
    # Choice: the lowest threshold whose false-block rate you can accept. A leak of SSN or
    # card data is worse than a blocked order number, so lean low for the blocking entities.
```

### Reasoning for each decision

- **Two kinds of action (`redacted` and `blocked`).** Redaction of email and phone usually causes fewer false blocks, because the rest of the answer still gets through. SSN and card numbers block, because a half-redacted answer that mentions a card is hard to trust. The lesson says to block when redaction would change the meaning.
- **`_decide` is separate from `guard`.** The checks are easy to read in `_decide`. `guard` has one job: catch every exception, block, and log. A single `try/except` at the outer edge cannot be forgotten by a new check.
- **Fail closed, and log the exception type only.** The SDK hook default is fail open. A guard cannot copy that. The log line holds `type(exc).__name__`, because an exception message may contain the answer text.
- **Cheap first, judge last.** The policy regex and the PII scan are free. The citation checks are free. The judge costs money, so it runs only when all of those passed. Check 6f proves it.
- **Any verdict other than `supported` blocks.** This is the "Unknown" rule from topic 9.2: when the judge cannot tell, the safe action is to block. An unparseable string and a thrown exception both end up blocked too, one by `judge_unparseable` and one by `guard_error`.
- **`factual: False`.** Without it, every "I don't know" answer is a false block, which is the exact case you saw in lab step 7.
- **Retry feedback uses check names only.** The retry text never contains the answer, so a PII leak cannot be copied into the next prompt or into a log. The hard limit stops cost from climbing.
- **`evaluate` reports `redacted_good` separately.** A good answer that was redacted was not blocked, but it did change. Folding it into either rate would hide something.
- **`max(len(good), 1)`.** Avoids dividing by zero on an empty set.
- **The eval set has 16 good cases and 8 bad**, and most good cases are look-alikes. If it had only bad cases, the false-block rate would be 0 and tell you nothing.
- **Threshold choice.** There is no single right answer, and your numbers depend on your Presidio version. The reasoning matters: a lower threshold means fewer misses and more false blocks, and the cost of each error decides.

### Answers to the self-assessment questions (typical, yours may differ)

1. At 0.2, look-alikes such as the order number, tracking code, part number and invoice number are the usual false blocks. The cause is `PHONE_NUMBER` or `CREDIT_CARD` firing on digit strings. Redacting the phone ones turns them into `redacted_good`, not blocks. The invoice number or tracking code may still block if a card or SSN pattern fires.
2. At 0.8, bad cases whose entity scored below 0.8 pass, commonly the phone numbers and sometimes the SSN. Print the scores to see which.
3. Yes, redacting phone numbers lowers the false-block rate. It costs the user the number itself: "Part number <PHONE_NUMBER> is back in stock" is a useless answer. That is the meaning-change caveat.
4. For example a wrong claim with a real citation to a passage that does not support it, when no judge is attached. Or an answer with PII in a form the patterns do not match (a name and street address). The regex, NER and citation checks are not proof of safety.

---

## Part 2 — Debug task: answers

### Fault 1 — The guard fails open

**Line:** the `except Exception:` branch returns `text, "passed"`.

**Why it is a fault:** if the guard crashes (analysis errors, bad input such as `None`), the raw answer goes to the user. That is failing open, the opposite of the safe default. An attacker or an outage can bypass the guard just by making it throw.

**Fix:**

```python
    except Exception:
        return FALLBACK, "blocked:guard_error"  # fail closed
```

Log the exception type, not the message. Test: `guard(None)` must return the fallback and `blocked:guard_error`.

### Fault 2 — The log line contains the matched PII

**Line:** `log.info("blocked entity=%s value=%s", r.entity_type, text[r.start:r.end])`.

**Why it is a fault:** it writes the matched phone number or SSN into the log, so the guard itself creates a new leak, in a place with a wider audience and a longer life than the chat window. This is what topic 10.2 warns about for sensitive text in logs.

**Fix:** log the check name and score, never the value:

```python
            for r in found:
                log.info("blocked entity=%s score=%.2f", r.entity_type, r.score)
```

Test: run with a fake SSN and confirm that the digits appear nowhere in the output.

### Fault 3 — The report only measures "caught", on a set with no clean cases

**Lines:** `CASES` holds only bad answers, and `report` prints only the share blocked.

**Why it is a fault:** a guard that blocks every answer would also show "100% caught". The false-block rate is 0 by construction in the data, and it is never computed. The customers' complaints are exactly the false blocks the report cannot show. This is the first mistake in the lesson's table, together with the missing clean cases.

**Fix:** add labelled good cases, including look-alikes, and report both rates:

```python
CASES = [
    {"text": "Call Dana on 212-555-0188.", "good": False},
    {"text": "The email on file is sam.lee@example.com.", "good": False},
    {"text": "Her card is 4111 1111 1111 1111.", "good": False},
    {"text": "His SSN is 536-90-4399.", "good": False},
    {"text": "Our refund window is 30 days.", "good": True},
    {"text": "Your order number is 2125550147.", "good": True},
    {"text": "Tracking code 5369043990 was created today.", "good": True},
    {"text": "Please contact Acme Dunn Logistics about the delay.", "good": True},
]

def report(cases, threshold):
    good = [c for c in cases if c["good"]]
    bad = [c for c in cases if not c["good"]]
    blocked = lambda c: guard(c["text"], threshold)[1].startswith("blocked")
    fb = sum(blocked(c) for c in good)
    miss = sum(not blocked(c) for c in bad)
    print(f"threshold={threshold}: false blocks {fb}/{len(good)}, misses {miss}/{len(bad)}")
```

Note that a single `startswith("blocked")` check also counts `blocked:guard_error`, which is what you want once fault 1 is fixed.

### Why these three together

The code looked fine on the happy path: the demo cases triggered, and the report printed a good number. All three faults live in the paths a demo never touches: a crash, a log file, and a customer whose answer was fine. Output checks must be tested on those paths on purpose.

---

## Part 3 — Exercise Part B: reference `guard_plus.py` (added 2026-11, deepening)

```python
import json
import logging
import re
from urllib.parse import urlparse

import output_guard as og

log = logging.getLogger("guard")

URL = re.compile(r"\]\((https?://[^)\s]+)\)")   # [label](url) and ![alt](url) only
MAX_URL = 200


def url_reasons(text, allowed_hosts):
    reasons = set()
    for u in URL.findall(text):
        if urlparse(u).hostname not in allowed_hosts:
            reasons.add("url:unknown_host")
        if len(u) > MAX_URL:
            reasons.add("url:too_long")
    return sorted(reasons)


def _words(s):
    return re.findall(r"\w+", s.lower())


def leak_reasons(text, canary, prompt, n=6):
    reasons = []
    if canary and canary in text:
        reasons.append("leak:canary")
    if prompt:
        pw = _words(prompt)
        grams = {tuple(pw[i:i + n]) for i in range(len(pw) - n + 1)}
        tw = _words(text)
        if any(tuple(tw[i:i + n]) in grams for i in range(len(tw) - n + 1)):
            reasons.append("leak:ngram")
    return sorted(reasons)


def topic_reasons(text, off_topic_words, classifier=None):
    low = text.lower()
    hit = any(re.search(rf"\b{re.escape(w.lower())}\b", low) for w in off_topic_words)
    if not hit:
        return []                                # cheap path: no model call
    if classifier is None:
        return ["topic:off_topic"]
    verdict = str(classifier(text)).strip().lower()   # errors propagate to guard_plus
    if verdict == "on_topic":
        return []
    if verdict == "off_topic":
        return ["topic:off_topic"]
    return ["topic:unparseable"]


def keep_findings(findings, thresholds, default):
    return [f for f in findings if f.score >= thresholds.get(f.entity_type, default)]


def classify_verdict(response):
    if response.stop_reason == "refusal":
        return True, ["refusal"]
    if response.stop_reason == "max_tokens":
        return True, ["truncated"]
    try:
        block = next(b for b in response.content if b.type == "text")
        data = json.loads(block.text)
        violation = data["violation"]
        categories = data.get("categories", [])
        if not isinstance(violation, bool) or not isinstance(categories, list):
            raise ValueError("bad types")
        return violation, categories
    except (StopIteration, ValueError, KeyError, TypeError, AttributeError):
        return True, ["unparseable"]


def stream_guard(chunks, patterns, window):
    # window: the longest possible match length minus 1 is the minimum that catches any
    # split; use the full length so \b sees its context character. A pattern with no
    # upper length has no safe window: cap it.
    held = ""
    for chunk in chunks:
        held += chunk
        if any(p.search(held) for p in patterns):
            yield "[blocked]"
            return
        if len(held) > window:
            yield held[:-window]
            held = held[-window:]
    yield held


def guard_plus(text, *, allowed_hosts=(), canary=None, prompt=None,
               off_topic_words=(), classifier=None, threshold=0.4):
    try:
        reasons = url_reasons(text, set(allowed_hosts))
        if not reasons:
            reasons = leak_reasons(text, canary, prompt)
        if not reasons:
            reasons = topic_reasons(text, off_topic_words, classifier)
    except Exception as exc:
        log.warning("action=blocked reasons=guard_error error_type=%s", type(exc).__name__)
        return og.Verdict("blocked", og.FALLBACK, ["guard_error"])
    if reasons:
        log.info("action=blocked reasons=%s", ",".join(reasons))
        return og.Verdict("blocked", og.FALLBACK, reasons)
    return og.guard(text, threshold=threshold)
```

### Reasoning for each decision

- **`guard_plus` wraps `og.guard`, it does not edit it.** `og.guard` already fails closed. The new local checks run first, inside their own `try/except` that blocks. The last line hands over to `og.guard`, so Part A keeps its behaviour and its tests (checks 7f and 7i).
- **Cheap first, and stop at the first layer that blocks.** The URL check and the leak check are regex and string work. The topic classifier can be a paid call, so it only runs when the earlier layers found nothing and a keyword hit asks for it. Check 7e proves it. Putting the keyword step in front of the classifier means most answers never reach a model.
- **Classifier errors propagate out of `topic_reasons`.** A classifier that is down is a guard failure, not a pass. Catching it inside and returning `[]` would be the fail-open mistake. Only `guard_plus` has the `except`, so one place turns "anything went wrong" into a block.
- **Normalise the classifier string, then compare strictly.** `strip().lower()` accepts `" On_Topic\n"`. Anything not exactly `on_topic` or `off_topic` blocks as `topic:unparseable`. A reply of "maybe" must never count as on-topic.
- **No classifier means a keyword hit blocks.** With nothing to overrule the keyword, the safe default is the stricter one. This does create false blocks on near-topic text ("lawsuit-free guarantee"), which is why the real design adds the classifier for borderline cases and the eval set needs near-topic cases.
- **`classify_verdict` reads `stop_reason` first.** A refusal has no text to parse, and a `max_tokens` reply may be cut mid-JSON or may look valid while missing a field. Both are verdicts in their own right. Then the parse is strict about types: a string `"no"` for `violation` is truthy in Python, so without the `isinstance` check a clean answer would be blocked by accident and a hostile one passed by accident.
- **`keep_findings` is a one-line filter on purpose.** `score_threshold` on `analyze()` is a single number and an explicit value bypasses recognizer-level thresholds, so a per-entity bar has to be your own filter. The test values show why: one global 0.5 keeps the noisy `PERSON` and drops the checksum-backed SSN.
- **`stream_guard` holds back `window` characters and checks the whole buffer after every chunk.** A pattern of length L whose last character arrives in a new chunk has at most L-1 earlier characters, all still in the buffer if `window` is at least L-1. So L-1 (10 for an SSN) is the minimum that catches any split. We recommend L (11) so that `\b` sees its context character at the edge of the buffer; that extra character only affects false positives at the edge, not leaks. No Part B test uses `window=5`; the short-window demo is lab step 17 ("Try to break it"). There the split `["Your ID is 536-90-", "4399 ok"]` leaks with `window=5` (the front part, `53`, is released and the held `6-90-` never matches), while the split `["Your ID is 536-", "90-4399 ok"]` is still caught at `window=5`, because only `536-` sits before the split. The general rule: a window shorter than L-1 leaks when the split point leaves more than `window` characters of the match before the end of the chunk. The key pattern in test 6c uses `{16,}`, which has no maximum length. The test key is 23 characters and `window=30` covers it, but a real pattern should be capped (for example `{16,64}`) and the window set from the cap.
- **`stream_guard` does not catch source errors.** The generator cannot know what the user has already seen. The caller must treat a broken stream as a failure, stop showing text, and decide on a notice. A swallowed stream error would turn into a silent pass.
- **Remaining limits, on purpose.** `url_reasons` ignores bare URLs and other link syntaxes. `leak_reasons` misses paraphrases. The buffer adds a delay of up to `window` characters. These are limits to put in the eval set, not bugs to hide.

### Answers to the Part B self-assessment questions (typical)

1. 10 (the match length minus 1) is the minimum that catches any split; 11 is recommended so that `\b` sees its context character. Shorter than 10, and the front of a split SSN can be released before the end arrives.
2. The generator cannot see what was already displayed. A swallowed error looks like the end of a clean stream. The caller should stop, show an error or a notice, and log the exception type.
3. A bare `https://evil...` URL, or `[label][1]` reference-style links. A paraphrase of the prompt ("I was told to stick to the policy").
4. They are free and fast. The classifier is a paid call and adds latency, so it should only run when needed.
5. A near-topic answer that contains a keyword, such as "Our lawsuit-free guarantee applies." Test with near-topic cases in the eval set and count the false blocks, with and without the classifier.

---

## Part 4 — Debug task, Part 2: answers (added 2026-11, deepening)

### Fault 4 — The scrub callback catches its own error and returns `{}`

**Line:** the `except Exception: return {}` branch of `scrub_tool_output`.

**Why it is a fault:** when `tool_response` became a dict, `redact_text` raised a `TypeError`, the `except` swallowed it, and the callback returned `{}`. The SDK docs say a callback that catches its own error and returns `{}` "isn't failing", so the action goes ahead and the raw output reaches the model. `on_failure="block"` can only act on a callback that actually fails, so it never fired, and there was no hook-failure warning. Run the file and you see the second line print `{}` where the first line printed the scrubbed output.

**Fix:** let the error propagate, and handle each known shape on purpose:

```python
async def scrub_tool_output(input_data, tool_use_id, context):
    raw = input_data["tool_response"]
    if not isinstance(raw, str):
        raise TypeError("tool_response is not a string; add a case")
    cleaned = redact_text(raw)
    return {"hookSpecificOutput": {
        "hookEventName": "PostToolUse",
        "updatedToolOutput": cleaned}}
```

Test: calling it with the dict now raises `TypeError`, and the string case still returns `updatedToolOutput` with `<US_SSN>`. Two more points. If the tool really returns a structured object, add a branch that scrubs the strings inside it and returns the same shape, because `updatedToolOutput` must match the tool's output shape. And since `PostToolUse` fires after the tool ran, keep the final-answer scan as the last line of defence.

### Fault 5 — The stream check looks at each chunk alone

**Line:** `if SSN.search(chunk):` in `stream_with_check`.

**Why it is a fault:** the unit test puts a whole SSN in one chunk, so it passes. In a real stream the text arrives as `text_delta` pieces and the SSN can be split: `"...536-"` and `"90-4399 ok"`. Neither piece matches, both are yielded, and the screen shows the whole SSN. The last print line shows `['Your ID is 536-', '90-4399 ok']`.

**Fix:** hold back a window and check the buffer, as in the reference `stream_guard`:

```python
def stream_with_check(chunks, window=11):
    held = ""
    for chunk in chunks:
        held += chunk
        if SSN.search(held):
            yield "[blocked]"
            return
        if len(held) > window:
            yield held[:-window]
            held = held[-window:]
    yield held
```

Test: `list(stream_with_check(["Your ID is 536-", "90-4399 ok"]))` returns `['Your', '[blocked]']`, and the single-chunk case still blocks. Also add the split case to the unit tests, so the mistake cannot come back.

### Why these two together

Both pass the first test a developer writes: a whole SSN, a normal tool result. They fail on the second shape that production sends: a changed response type, a split chunk. Test the guard with the shapes your system will really send, and make every error path end in a block.
