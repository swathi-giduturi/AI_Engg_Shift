Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.2 Debug task — correct a flawed design

**Cost:** nothing. No code and no model calls.

A candidate wrote the design below in a mock interview for "design a QA platform". The system reads new feature tickets and proposes test cases. It also triages failing automated tests in a nightly batch. The design looks complete and well organised. It has **6 planted faults** (the fourth was added 2026-11 in the deepening, the fifth and sixth in the second deepening pass). Each one matches a common mistake from the lesson. The interviewer's notes list only symptoms.

Your job: find the six faults, say which part of the design causes each symptom, and rewrite the affected parts. Do not read `solution.md` first.

## The candidate's design (as written)

**Clarify.** The candidate asked who the users are (a test team of 15), what one finished task is (a list of proposed test cases per ticket, or a triage note per failing test), what needs a person (a person approves every test case before it is added), and what is sensitive (internal product specs). Assumed load: 100 tickets and 400 failing tests per night.

**Estimate.** Plain chat baseline assumed at 3,000 tokens per item. Multi-agent at about 15x that, and the candidate judged the cost acceptable "because quality matters".

**Architecture**

```mermaid
flowchart TD
    IN["Ticket or failing test"] --> L["Lead agent<br/>stop after 12 iterations"]
    L --> S1["Subagent: research"]
    L --> S2["Subagent: helper"]
    L --> S3["Subagent: helper 2"]
    S1 --> L
    S2 --> L
    S3 --> L
    L --> G["Guardrails"]
    G --> H["Person approves"]
    O["Observability: traces"] -.watches.- L
```

- The lead agent handles every input, from one-line tickets to complex multi-service features, and always creates exactly three subagents.
- The subagents are given only these instructions: "research", "helper" and "helper 2".
- Each subagent returns a short summary to the lead.
- If a run fails part-way through the nightly batch, "the whole run starts again from the beginning".
- Rate limits (added 2026-11): the candidate wrote "any 429 means the limit will recover, so the nightly job waits 60 seconds and tries again, for as long as it takes. Limits always recover." The job logs each 429 and keeps going.

- Cost lever (added 2026-11, second pass): the candidate turned on prompt caching for the lead agent and expects "about 90 percent of input tokens to be cache reads". Each call builds its system prompt as: first line `Run started at <current time>, run id <id>.`, then the 6,000-token test-writing guidelines, then the tool definitions, then the ticket text.
- Observability (added 2026-11, second pass): the candidate wrote "traces will show every tool call and every wait for a person". The container is started with `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_TRACES_EXPORTER=console`. No other telemetry setting is present.

**Evaluation.** About 20 real tickets as the first set. An LLM judge with a rubric scores the end state: are the proposed test cases correct and complete? Humans review a sample.

**Failure modes.** Hallucination, prompt injection, provider outage, embedding drift and multi-tenant isolation, each with a detection method.

## Symptoms (from the interviewer's notes)

1. In a trial with 100 simple one-line tickets, the run used far more tokens than expected. The interviewer could not tell why a one-line ticket needed three subagents.
2. In the same trial, two subagents returned nearly the same list of test cases, and a third returned something unrelated to the ticket.
3. A nightly run that failed at item 70 of 100 repeated all of the first 69 items, which doubled the cost of that night.
4. (added 2026-11) On the 28th of one month the nightly run stopped making progress at item 12. The log shows one 429 error every 60 seconds until the morning. The responses carry no retry-after header. No item after 12 was finished, and the team found out only when the test team asked where the triage notes were.
5. (added 2026-11, second pass) After a week of traffic the bill shows no saving from caching. The usage record of every call shows a large `cache_creation_input_tokens` and a `cache_read_input_tokens` of 0. The input cost per run went up, not down. No call returned an error.
6. (added 2026-11, second pass) After the first deploy the trace backend shows nothing for the agent, and the container log shows no error. The team concluded the agent was idle, until the test team said it had been producing test cases all day.

## What to hand in

For each symptom write:

- The fault in the design, in one sentence.
- Which common-mistake number in the lesson (section 8) it matches.
- The corrected design text or diagram for that part. (For symptom 4, a short decision table is a good correction.)

## How to check yourself

- For each fix, ask: does the symptom go away if the fix is applied, and could a simpler change do it?
- Read your corrected design as an interviewer. Does every agent box still have a stopping condition? Does every subagent have enough instruction that two of them could not end up doing the same work?
- For symptoms 5 and 6, say which field or setting you would look at first to confirm your diagnosis, before you change anything.
- Then compare with `solution.md`.
