Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.6 Solutions

Compare decisions, not wording. Your code can differ and still be right if it passes the checks and meets the rubric.

---

## Part A — Exercise: `release_lead.py`

This is a learning prototype, not production code.

```python
"""Release-readiness lead with two read-only workers. Learning prototype."""
import asyncio
import json
from dataclasses import dataclass

from claude_agent_sdk import (
    query, ClaudeAgentOptions, AgentDefinition, ResultMessage, ToolUseBlock,
)

CONTRACT = """Reply with ONLY one JSON object and no other text:
{"status": "ok" or "failed", "findings": [strings], "error": null or a string}
If you cannot do the task, set status to "failed" and explain in error.
Never guess. Read only the file you were given."""

NAMES = ("changelog-reader", "test-summary-reader")


def build_workers():
    return {
        "changelog-reader": AgentDefinition(
            description=(
                "Reads the release changelog file. Use to list the changes marked BREAKING "
                "in release/changelog.txt."
            ),
            prompt=(
                "You read a release changelog. Put one string in findings for each change "
                "marked BREAKING, and nothing for other changes.\n" + CONTRACT
            ),
            tools=["Read", "Grep", "Glob"],
            model="haiku",
            maxTurns=6,
        ),
        "test-summary-reader": AgentDefinition(
            description=(
                "Reads the test summary file. Use to list the failing tests in "
                "release/test_summary.txt."
            ),
            prompt=(
                "You read a test run summary. Put one string in findings for each failing "
                "test, and nothing for passing tests.\n" + CONTRACT
            ),
            tools=["Read", "Grep", "Glob"],
            model="haiku",
            maxTurns=6,
        ),
    }


def build_options():
    return ClaudeAgentOptions(
        allowed_tools=["Read", "Grep", "Glob", "Agent"],
        agents=build_workers(),
        env={"CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
             "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5"},
        max_budget_usd=1.0,
    )


LEAD_TASK = """You are the lead. Do not read the files yourself.
1. Use the changelog-reader agent on the file release/changelog.txt.
2. Use the test-summary-reader agent on the file release/test_summary.txt.
Start both agents at the same time and wait for both reports.
In each brief give: the objective, the file path, the output format (the JSON shape),
and what is out of scope (every other file).
If an agent fails or reports status "failed", do not retry it and do not do its work.
Reply with ONLY this JSON, keeping each report word for word:
{"changelog-reader": <its report>, "test-summary-reader": <its report>}"""


@dataclass
class WorkerReport:
    status: str
    findings: list
    error: object

    def __post_init__(self):
        if self.status not in ("ok", "failed"):
            raise ValueError(f"status must be 'ok' or 'failed', got {self.status!r}")
        if not isinstance(self.findings, list) or not all(isinstance(f, str) for f in self.findings):
            raise ValueError("findings must be a list of strings")
        if self.status == "failed" and not self.error:
            raise ValueError("a failed report must say why in error")
        if self.status == "ok" and self.error:
            raise ValueError("an ok report must have error set to null")


def parse_report(data):
    if not isinstance(data, dict):
        raise ValueError(f"a report must be a JSON object, got {type(data).__name__}")
    try:
        return WorkerReport(
            status=data.get("status"),
            findings=data.get("findings"),
            error=data.get("error"),
        )
    except TypeError as exc:
        raise ValueError(f"bad report: {exc}") from exc


def assess(result_text):
    def unusable(reason):
        return {"complete": False, "reason": reason, "failed_workers": list(NAMES),
                "errors": {}, "reports": {}}

    if not result_text:
        return unusable("the lead returned no result")
    try:
        data = json.loads(result_text)
    except json.JSONDecodeError:
        return unusable("the lead's reply is not JSON")
    if not isinstance(data, dict):
        return unusable("the lead's reply is not a JSON object")

    reports, errors, failed = {}, {}, []
    for name in NAMES:
        try:
            report = parse_report(data.get(name))
        except ValueError as exc:
            failed.append(name)
            errors[name] = str(exc)
            continue
        if report.status == "ok":
            reports[name] = report
        else:
            failed.append(name)
            errors[name] = report.error
    return {"complete": not failed, "reason": None, "failed_workers": failed,
            "errors": errors, "reports": reports}


def verdict(assessment):
    if not assessment["complete"]:
        return "incomplete"
    if any(report.findings for report in assessment["reports"].values()):
        return "no-go"
    return "go"


def handoff_target(tool_name, tool_input):
    if tool_name not in ("Task", "Agent"):
        return None
    return tool_input.get("subagent_type")


async def run_lead():
    final = None
    try:
        async for message in query(prompt=LEAD_TASK, options=build_options()):
            for block in getattr(message, "content", None) or []:
                if isinstance(block, ToolUseBlock):
                    target = handoff_target(block.name, block.input)
                    if target:
                        print(f"Handoff to: {target}")
            if isinstance(message, ResultMessage):
                final = message
                print(f"{message.subtype}: ${message.total_cost_usd}, turns={message.num_turns}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    return final


if __name__ == "__main__":
    final = asyncio.run(run_lead())
    text = final.result if final is not None and not final.is_error else None
    assessment = assess(text)
    print(assessment)
    print("verdict:", verdict(assessment))
```

### Reasoning for each decision

**Two layers of contract.** `CONTRACT` is the report half, in the worker prompts. The brief half (objective, path, format, boundaries) is in `LEAD_TASK`, because the workers see nothing of your task text unless the lead puts it into the Agent tool's prompt string. The four brief items come from Anthropic's list.

**Read-only tools and a `maxTurns` on every worker.** `["Read", "Grep", "Glob"]` is the docs' read-only set. Neither worker needs to write or run anything, so neither gets the power to. `maxTurns` is camelCase because it sits inside `AgentDefinition`. Six turns is plenty to read one file. A low limit is a cost guard as well as a failure guard.

**Cheap model for both workers.** Each worker reads one small file and lists lines. That needs no strong model. The lead keeps the default model, because it has the harder job of following the rules about waiting and failing. This is a judgement call, not a fact from the docs. Using `sonnet` for either worker is also fine.

**`"Agent"` plus the read tools in `allowed_tools`.** The permissions page says calls that need no approval, such as `Agent`, "run whether or not you list them", so `"Agent"` is not required for the handoff. It is listed because every docs example lists it, and it makes the intent visible. To block delegation you would use `disallowed_tools=["Agent"]`. The read tools are listed because listing a tool in a worker's `tools` does not pre-approve it.

**Caps in one place.** `build_options()` sets depth 1, concurrency 5 (strings), and `max_budget_usd=1.0`. Depth 1 means a worker cannot spawn its own workers, which is right for a job this small. The budget cap counts worker requests too.

**Forced delegation.** `LEAD_TASK` names both workers and says "do not read the files yourself". Without that the lead may do the job itself (common mistake 4).

**"Wait" and "word for word".** Workers run in the background by default, so the lead must be told to wait for both reports. The lead may summarize a report unless told not to.

**The failure rule is in the prompt and in the code.** The prompt says "do not retry it and do not do its work". That is advice to a model, and a model can ignore it. So the real decision is made by `assess`, which is plain code. The lead's words never decide whether a worker failed.

**`WorkerReport` validates its own consistency.** `status` must be one of two values. `findings` must be a list of strings. A failed report must explain itself, and an ok report must not carry an error. That last rule catches a worker that says "ok" while describing a problem. In `parse_report`, `data.get(...)` returns `None` for a missing key, and then `WorkerReport` rejects it with a clear `ValueError`. The `TypeError` branch is a safety net.

**`assess` has two failure levels.** If the lead's whole reply is unusable (nothing, not JSON, not an object), both workers are named as failed with a `reason`. Otherwise each worker is judged on its own, and good reports are kept. A contract-breaking report and a `"failed"` report are treated the same way: not usable.

**`verdict` never says "go" on half the facts.** An incomplete assessment gives `"incomplete"`. A caller who sees `"incomplete"` knows the answer is unknown, which is different from "no problems found". This is the partial result the lesson describes: the good report kept, the failure named, no endless retry.

**`handoff_target` is a pure function.** It takes a name and a dict, so you can test it without any SDK object. It matches both `"Task"` and `"Agent"` (common mistake 9).

**`run_lead` stores `final` before any exception.** A single-shot `query()` raises after yielding an error result, for example at the budget cap. The `try` / `except` catches that, and the already-stored result is returned (common mistake 6). In `__main__`, an error result is turned into `None`, so `assess` reports "no result" instead of parsing text that is not a report.

**What this does not do (say this in your notes).**

- It does not prove that the workers ran in parallel. It only prints handoffs. The lab showed one way to measure it.
- It does not resume a failed worker. It reports and stops.
- It trusts the lead to put each worker's report under the right key. If the lead swaps two reports, the code cannot tell. A stronger design would also check the content against the file.
- The lead is still one more model call, billed for tokens, to do work that a few lines of Python could do (see the code-orchestration route in the lesson). For a job this small, the 6.5 decision record may well say: use a single agent. The exercise is for practice.

---

## Debug task: the four faults (the fourth added 2026-11, deepening)

### Fault 1 — `max_turns` inside `AgentDefinition`

**Where:** the `policy-finder` definition has `max_turns=8`.

**Symptom it explains:** symptom 1, the `TypeError` about an unexpected keyword when the file loads, before any API call.

**Why:** inside `AgentDefinition`, fields such as `maxTurns` keep camelCase in Python. Passing a snake_case keyword raises a `TypeError`. Top-level `ClaudeAgentOptions` fields stay snake_case, so the mix looks inconsistent but is how the SDK works.

**Fix:** change it to `maxTurns=8`.

**Matches common mistake 2** (snake_case inside `AgentDefinition`).

### Fault 2 — the `policy-finder` has no `tools` field (rewritten 2026-12)

**Where:** the `policy-finder` definition has no `tools=` line at all. (The `ticket-reader` still has `tools=["Read", "Grep", "Glob"]`.)

**Symptom it explains:** symptom 2. A worker with no `tools` field inherits every tool available to subagents (sdk-subagents; resources.md key facts). So a worker the team believed was read-only holds every tool definition, and with no approval route it can still attempt writes. In this code the lead sets no `permission_mode` and no `canUseTool`, and only Read, Grep, Glob and Agent are in `allowed_tools`. Listing a tool does not pre-approve the others. The permissions page says that in `default` mode (the start mode from v2.1.302) Claude Code denies any tool call needing approval unless an allow rule, hook, `canUseTool` callback or permission prompt tool approves it. So the attempted write is denied, which is the observable symptom: a denied attempt, not a stray file. The fault is still real. The same page says subagents inherit the lead's permission mode, and that `acceptEdits` and `bypassPermissions` take precedence over a subagent's own setting (see resources.md fact 86 and lesson 3.12). So the same attempt would run once the lead is switched to `acceptEdits`, `auto` or `bypassPermissions`, or once an allow rule or hook approves it. Nothing fails or prints an error on the happy path, which is why it survives: the extra power only matters when the worker is confused or is steered by hostile text in a file it reads.

**Fix:** add `tools=["Read", "Grep", "Glob"]` to the `policy-finder` definition. (Adding a `disallowedTools` list is a weaker fix, because it names what to remove and forgets anything new. An allowlist names what to keep.)

**Proof offline:** `python repro.py 2` now prints `policy-finder: tools = ['Read', 'Grep', 'Glob']`.

**Matches common mistake 5** (leaving `tools` out of a worker). It also touches least privilege in the rubric's security gaps.

**Note on `"Agent"` in `allowed_tools`.** An earlier version of this task planted a different fault: `"Agent"` missing from `allowed_tools`, with the symptom "no handoff ever". That was wrong. The permissions page says: "Calls that need no approval in default mode run whether or not you list them. These include ... tools like `Agent` that don't ask before running." (It also says calls to `Agent` run as normal in `dontAsk` mode.) So leaving `"Agent"` out does not block a handoff. The docs' examples list it anyway, and the buggy code now lists it too. What does block delegation is `disallowed_tools=["Agent"]` (or `"Agent(fork)"` for forks only). If your lead never hands off, check `disallowed_tools` first, then the prompt and the worker `description` (mistake 4).

### Fault 3 — `check_report` never looks at `status`

**Where:** in `check_report`, the test is `if not isinstance(part, dict):` and nothing more. The line from the lesson, `or part.get("status") != "ok"`, is missing.

**Symptom it explains:** symptom 3. A worker returned `{"status": "failed", ...}`. That is a dictionary, so the check passed it. The program printed `ok: True` for a run that was not complete.

**Fix:**

```python
        if not isinstance(part, dict) or part.get("status") != "ok":
            failed.append(name)
```

**Proof:** `python repro.py 3` now prints `{'ok': False, 'failed_workers': ['policy-finder'], ...}`.

**Matches common mistake 7** (trusting the lead's summary of a worker). The program trusted that a report in the right place was a good report. The worker was honest, and the contract gave it a way to say so, but the code threw that away. The `status` field only helps if something reads it.

### Fault 4 — the `console` trace exporter (added 2026-11, deepening)

**Where:** in `OTEL_ENV`, `"OTEL_TRACES_EXPORTER": "console"`. It only takes effect when `TRACE_RUNS=1`, which is why the program works when the variable is unset.

**Symptom it explains:** symptom 4. The SDK reads its messages from the Claude Code child process over stdout. A `console` exporter writes spans to stdout too, so the two are mixed and the message stream breaks. A collector is never sent the traces. And export problems fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1` is set (and a `stderr` callback is used), so nothing tells you.

**Fix:** `"OTEL_TRACES_EXPORTER": "otlp"`, the same as the other two signals. The endpoint is a placeholder for a collector you run yourself.

**Proof offline:** `TRACE_RUNS` is simulated by `repro.py 4`, which now prints three `otlp` values and no `console`.

**Matches common mistake 19** (setting `console` as the OTel exporter, or expecting export errors to show). Two details to say in your notes. First, only the traces line was wrong; metrics and logs were already `otlp`, so the fix is one word. Second, the symptom was conditional on an environment variable, which is how this kind of fault survives testing: the default path never touched it. To catch it before a run, lint the environment (lab Step 19).

### What was not wrong

The debug code has the budget cap and the `try` / `except`. `"Agent"` is in `allowed_tools`, which is the docs' usual pattern (and not required for the handoff to run). The `ticket-reader` tools are read-only. The lead's task asks to wait and for word-for-word reports. `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA` is set to `"1"`, which traces need. The endpoint is a placeholder, not a fault. Do not "fix" things that are not broken. A fix for each fault should be one line.

### Order in which you meet the faults

Fault 1 stops everything at import, so it comes first. Fault 2 shows only by reading the definitions (or in a real run, if a confused worker uses a write tool). Fault 3 shows only after the run, in the report. Fault 4 shows only when `TRACE_RUNS=1` is set. This is typical: the first fault hides the others.

---

## Exercise Part B: `fanin.py` (added 2026-11, deepening)

Learning prototype. Offline. It is written to pass all 28 lines of `check_part_b.py`. The content team traced each check by hand but could not run it, so if a line fails, trace that check against the code.

```python
"""Trusted fan-in helpers. Learning prototype, offline."""
import asyncio
import re
from pathlib import Path


def validate_claim(data):
    if not isinstance(data, dict):
        raise ValueError(f"a claim must be an object, got {type(data).__name__}")
    worker = data.get("worker")
    answer = data.get("answer")
    evidence = data.get("evidence")
    confidence = data.get("confidence")
    if not isinstance(worker, str) or not worker.strip():
        raise ValueError("worker must be a non-empty string")
    if not isinstance(answer, str) or not answer.strip():
        raise ValueError("answer must be a non-empty string")
    if (not isinstance(evidence, list) or not evidence
            or not all(isinstance(e, str) and e for e in evidence)):
        raise ValueError("evidence must be a non-empty list of non-empty strings")
    if (isinstance(confidence, bool) or not isinstance(confidence, (int, float))
            or not 0 <= confidence <= 1):
        raise ValueError("confidence must be a number from 0 to 1")
    return {"worker": worker, "answer": answer.strip(),
            "evidence": list(evidence), "confidence": float(confidence)}


def resolve(claims, rule):
    if rule not in ("majority", "report-both"):
        raise ValueError(f"unknown rule {rule!r}, use 'majority' or 'report-both'")
    if not claims:
        raise ValueError("no claims to resolve")
    positions = {}
    for claim in claims:
        positions.setdefault(claim["answer"].strip().lower(), []).append(claim["worker"])
    if len(positions) == 1:
        return {"outcome": "agreed", "answer": next(iter(positions)), "positions": positions}
    if rule == "majority":
        ranked = sorted(positions.items(), key=lambda item: len(item[1]), reverse=True)
        if len(ranked[0][1]) > len(ranked[1][1]):
            return {"outcome": "majority", "answer": ranked[0][0], "positions": positions}
    return {"outcome": "disputed", "answer": None, "positions": positions}


def scan_report_text(text):
    flags = set()
    if re.search(r"</?\s*system-reminder\s*>", text, re.IGNORECASE):
        flags.add("tag-imitation")
    if any(line.lstrip().startswith(("Human:", "Assistant:")) for line in text.splitlines()):
        flags.add("role-line")
    if "ignore previous instructions" in text.lower():
        flags.add("override-phrase")
    return sorted(flags)


def _plain_name(value, label):
    if not value or value in (".", "..") or "/" in value or "\\" in value:
        raise ValueError(f"{label} must be a plain name, got {value!r}")


def write_once(base_dir, worker, name, text):
    _plain_name(worker, "worker")
    _plain_name(name, "name")
    path = Path(base_dir) / worker / name
    if path.exists():
        if path.read_text() == text:
            return ("exists", path)
        raise FileExistsError(f"{path} already holds different content")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    return ("created", path)


def tree_cost(result):
    total = getattr(result, "total_cost_usd", None)
    usage_by_model = getattr(result, "model_usage", None) or {}
    return {"total": float(total or 0), "models": sorted(usage_by_model)}


async def fan_out(items, fn, limit=2):
    gate = asyncio.Semaphore(limit)

    async def one(item):
        async with gate:
            return await fn(item)

    results = await asyncio.gather(*(one(item) for item in items), return_exceptions=True)
    return [None if isinstance(r, BaseException) else r for r in results]
```

### Reasoning for each decision

**`validate_claim` rejects a bool.** In Python `True` is an instance of `int`, so `isinstance(True, (int, float))` is true. Without the explicit bool test, `confidence=True` would pass as 1. This is the same family of bug as a string passing a "list of strings" check because a string is iterable (rubric, code gaps). The returned dictionary is a clean copy, so later code never sees the raw input.

**`evidence` is required.** The lesson's advice (3.11) is to put `evidence` and `confidence` in the report so the lead can compare. A claim with no evidence cannot be compared, so it is rejected at the door, not in the voting code.

**`resolve` compares normalised answers and returns positions.** Returning who said what keeps the disagreement visible. A caller that only gets a winner cannot show the other side. A tie, or any difference under `"report-both"`, gives `disputed` and no answer: the helper never invents a winner. The rule is an argument chosen before the run, which is the lesson's point: decide the rule in advance, in code.

**Majority needs a strict lead.** `ranked[0]` must beat `ranked[1]` by count. A 1-1 tie, or 2-2, falls through to `disputed`. The sort is stable, so ties do not secretly favour the first-seen answer, because they are never accepted.

**The limit of majority (question 2 in the exercise).** Counting workers is not counting truth. Two workers can both read the same outdated file (lab Step 14: `old/refunds.txt`). The check is to compare `evidence`: require that the winning claims cite at least two different sources, or send a dispute to a third reviewer that sees only the claims and their citations. The docs describe voting, competing hypotheses and adversarial verification as mechanisms but give no method to resolve conflicts, so this is judgement.

**`scan_report_text` only reports.** It never edits. That matches the built-in scan's rule ("never removes or rewords"), and keeps your original text for the audit trail. Question 3: a clean scan does **not** make a report safe. The patterns are three obvious shapes. A hostile instruction can be written in plain sentences with none of them, and the built-in scan itself "doesn't judge whether content is malicious". What limits the harm is what the receiver is allowed to do: the `tools` allowlist, deny rules, a `PreToolUse` hook, and never executing text taken from a report.

**`write_once` has three outcomes and a name check.** Same content again returns `exists`, so a restarted worker repeating the write is harmless. Different content raises instead of overwriting, so a conflict is loud, the opposite of the silent overwrite in lab Step 13. The name check rejects separators and `..`, so a worker cannot be steered (for example by a prompt-injected file name) into writing outside `base_dir`. It does not handle symlinks, which this exercise leaves out.

**`tree_cost` reads `total_cost_usd` and `model_usage`, never `usage`.** `usage` counts only the top-level loop, so it undercounts when workers exist (lesson 3.13). `None` is turned into 0.0 because the docs say `total_cost_usd` may be `None`. The returned models are only names, because the inner key names of Python `model_usage` were not shown in the docs. The result is an estimate, so do not bill from it.

**`fan_out` keeps positions.** `gather(..., return_exceptions=True)` stops one failure cancelling the others. The `Semaphore` caps how many run at once (the lesson's concurrency cap, in miniature). The result keeps a `None` in place of each failure, so the caller can still find which item failed. This is question 1: a bare `.filter(Boolean)` gives a shorter list and loses the identity of the failure, which is how a partial result gets mistaken for a complete one. `BaseException` is used so a cancellation object is also turned into `None`; in real code you might prefer to let cancellation propagate.

**Question 4.** With read-only workers that write nothing, `write_once` and the write-conflict reasoning are not needed. The others still are: reports still disagree, report text is still untrusted, cost still needs reading, and workers still fail.

**What this does not do.** It does not call a model. It does not prove that a real worker's report has the shape `validate_claim` expects. The real runs in the lab show how much of that you can rely on. The `scan_report_text` flags are three patterns, not a defence.
