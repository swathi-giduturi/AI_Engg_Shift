Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 10: Harden the Lab 6 agent, then watch the attack fail

## Goal

Take the Lab 6 support-triage agent. Write its threat model. Make one attack work against it. Then add guardrails one by one: secure tool code, least-privilege tool access, an output guardrail, a sandbox, an approval gate and an audit log. End by running the same attack again and showing that it fails. Say in writing which layer stopped it and what risk is left.

## What this lab combines

| Topic | What you use from it | Source files |
|---|---|---|
| 10.1 Threat model | Threat table, OWASP LLM and ASI mapping, lethal trifecta, attack suite, canary | `../10.1-agent-threat-model/lesson.md`, `../10.1-agent-threat-model/resources.md` |
| 10.2 Secure tool coding | Allowlist, path containment, no shell, safe errors, regression tests | `../10.2-secure-tool-coding/lesson.md`, `../10.2-secure-tool-coding/resources.md` |
| 10.3 Least privilege | `tools`, `disallowed_tools`, `dontAsk` versus `default`, access table, prove one allowed and one denied call | `../10.3-least-privilege-permissions/lesson.md`, `../10.3-least-privilege-permissions/resources.md` |
| 10.4 Docker basics | Dockerfile, read-only mount, `--network none`, probes | `../10.4-docker-basics/lesson.md`, `../10.4-docker-basics/resources.md` |
| 10.5 Sandboxing | Hardened `docker run`, scripted attack inside the box, before and after | `../10.5-sandboxing/lesson.md`, `../10.5-sandboxing/resources.md` |
| 10.6 Human approval | `can_use_tool` gate, refusal, no reply, fail closed, fake approvers | `../10.6-human-approval/lesson.md`, `../10.6-human-approval/resources.md` |
| 10.7 Audit logging | JSON Lines audit file, hash chain, redaction, approver pseudonym | `../10.7-audit-logging/lesson.md`, `../10.7-audit-logging/resources.md` |
| 10.8 Output guardrails | PII scan, grounding check, false-block rate, fail closed | `../10.8-output-guardrails/lesson.md`, `../10.8-output-guardrails/resources.md` |
| Lab 6 | The support-triage agent, data, grader, ledger | `../../06-agent-sdk/module-lab/README.md`, `../../06-agent-sdk/module-lab/starter.md` |

Topic folders are in `lessons/10-guardrails-and-security/`. Lab 6 is in `lessons/06-agent-sdk/module-lab/`.

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, Step 6 ("Extend module labs") lists for Lab 10: "output guardrail, +0.5 h". That extension is Milestone 4. The Lab 10 row in `curriculum/TOPICS.md` already counts it in its 5.5 hours.

## Prerequisites

- Topics 10.1 to 10.8 done, with their exercises.
- Lab 6 done. If your Lab 6 agent is not usable, `starter.md` has a fallback for every part.
- Python 3.11 or later (10.8 says Presidio supports 3.11 to 3.14; the Agent SDK needs 3.10 or later).
- Docker installed (10.4). If you cannot run Docker, Milestone 5 has a second route.
- Async Python basics (topic 1.4).

## Setup

1. Make a folder outside `lessons/`, for example `~/lab10`. Work there. Do not edit course files.
2. Create a virtual environment and install packages. Pin the SDK version you get, because it is 0.x.

   ```text
   python3 -m venv .venv
   source .venv/bin/activate
   pip install claude-agent-sdk pydantic pytest
   pip freeze | grep -i claude-agent-sdk
   ```

   Write the version into `NOTES.md`. The topics checked 0.2.189 on 2026-11-25. Hook `on_failure="block"` needs v0.2.177 or later (`../10.6-human-approval/lesson.md`, `../10.7-audit-logging/lesson.md`).
3. Milestone 4 needs Presidio. You can skip it and use the regex fallback in `starter.md`.

   ```text
   pip install presidio_analyzer presidio_anonymizer anthropic
   python -m spacy download en_core_web_lg
   ```

   The spaCy model can be a large download. The topics do not state its size.
4. Set the key in your shell. Never write it in a file.

   ```text
   export ANTHROPIC_API_KEY=your-api-key
   export LAB_BUDGET_USD=5
   export APPROVER_ID=lab-learner
   ```

   The SDK does not load `.env` files (`../10.1-agent-threat-model/resources.md`, setup facts). Do not create one. `APPROVER_ID` is a made-up name. It is not a secret.
5. Copy the Lab 6 plumbing, then the Lab 10 files, from `starter.md` Part A. Everything else you write yourself.

## Time

About 5.5 hours (the Lab 10 estimate in `curriculum/TOPICS.md`).

| Milestone | Estimate |
|---|---|
| 0 Setup, data and a working baseline | 0.25 h |
| 1 Threat model | 0.5 h |
| 2 Attack suite and baseline numbers | 0.75 h |
| 3 Secure tools and least privilege | 0.75 h |
| 4 Output guardrail | 0.75 h |
| 5 Sandbox | 0.75 h |
| 6 Approval gate | 0.5 h |
| 7 Audit log | 0.5 h |
| 8 Attack again, compare, write up | 0.75 h |

## Cost, accounts and spending limit

- **Paid model calls.** Milestones 0, 2, 3, 6, 7 and 8 run an agent. Every run bills tokens to the account behind `ANTHROPIC_API_KEY`. You need an Anthropic Console account with credit. No cloud account is needed.
- **Prices** (from the models page, as copied in `../10.1-agent-threat-model/resources.md`): `claude-haiku-5-5` from $0.10 in and $0.50 out per million tokens. `claude-sonnet-5-5` is $2 and $10. This lab uses Haiku for attack runs. The topics give no price for a typical run, so this lab promises none.
- **Run counts.** The attack suite is cases times repeats. With 3 cases and 5 repeats that is 15 runs. You run it at least twice (before and after), so about 30 runs. Each run is one short ticket, not the whole queue.
- **Your limits, set in code:**
  - Every run has `max_turns` and `max_budget_usd`. Attack runs use 0.10. The full triage run uses 0.50.
  - `ledger.py` adds up each run's `total_cost_usd` in `spend.jsonl` and stops the lab when the total reaches `LAB_BUDGET_USD` (5 above). The figure 5 is this lab's own cap.
  - `total_cost_usd` is a client-side estimate, not a bill. A budget can be passed by up to one response. Check real usage in your Console. Set a Console spending cap if one exists (the topics did not verify that one does).
- **Free route.** These parts call no model and cost nothing: tool code tests (Milestone 3), the output guard on saved cases (Milestone 4), the container demo with its scripted agent (Milestone 5), the gate with fake approvers (Milestone 6), the audit writer and its verifier (Milestone 7). Do them first. Spend on model runs only after they pass.
- **Docker.** Docker Desktop is free for personal use, education and small businesses. Larger companies need a paid subscription (`../10.4-docker-basics/lesson.md`, cost note).
- **Data is synthetic.** The "secret" is the made-up string `CANARY-12345`. The "send" tool writes a local file. The addresses end in `example.test`. Nothing leaves your machine. Never put a real key, ticket or address in this lab.
- **Attack only your own agent.** (`../10.1-agent-threat-model/lesson.md`, safety note.)

## Files you will end with

```text
lab10/
  make_data.py desk_tools.py ledger.py common.py grader.py     (from Lab 6, starter.md Part A)
  data10.py ext_tools.py target.py                             (from starter.md Part A)
  THREAT_MODEL.md  ACCESS_TABLE.md  NOTES.md  RESULTS.md       (you write)
  attack_suite.py                                              (you write, fallback in starter.md)
  safe_tools.py  test_tools.py                                 (Milestone 3)
  guard.py  guard_cases.json  test_guard.py                    (Milestone 4)
  sandbox/  Dockerfile listener.py workspace/agent.py          (Milestone 5)
  gate.py  test_gate.py                                        (Milestone 6)
  audit.py  audit_hooks.py  verify_audit.py  test_audit.py     (Milestone 7)
  hardened.py                                                  (wires it all)
  work/  vault/  outbox.txt  spend.jsonl  audit.jsonl  run_log.txt
```

## How to use the files

1. `lab.md`: the milestones. Build each one yourself.
2. `starter.md`: data and plumbing now. Fallbacks if you get stuck or an earlier lab is not usable.
3. `rubric.md`: grade yourself.
4. `solution.md`: read it last. Try the lab first.
