# 15.5 Debug task — a guide entry and two reviews with four faults

**Time:** 40 minutes. **Cost:** none.

The three documents below look reasonable. A team lead says: "The guide entry misleads people, and the author of the design felt attacked and did not know whether to go ahead." Three faults are planted across the first two documents, and one more in Document 3 (added 2026-11, deepening), so four in total. Find all four, say where each is, and rewrite the affected lines. Do not read `solution.md` first.

All content is made up for this task. The team experiences and numbers in the entry are invented and belong to a made-up team.

## Document 1 — a guide entry

```text
Pattern:         Orchestrator-workers
What it is:      A central LLM breaks the task down, delegates to worker LLMs
                 and combines their results.
It fit when:     We built a research helper for a made-up analytics team. The
                 subtasks could not be predicted in advance.
It did not fit:  Tried it for a single-file fix on the same team; the
                 subtasks depended on each other, so the workers had little
                 to do in parallel.
Measured:        Multi-agent systems use 15 times the tokens of chat.
Do not use if:   The task has shared context or many dependencies, or its value is low. Simplest
                 alternative: a fixed prompt chain.
Decision record: ADR 9: Lead agent with subagents for the research helper
Maturity:        Emerging (pattern name from one vendor's article)
```

**Symptom reported by a reader:** "I read this entry and told my manager our new multi-agent helper would cost 15 times a chat. It cost about 6 times when we measured it."

## Document 2 — a written review

The design under review is a "Invoice checker": an agent that reads invoices and marks them as paid in a finance system, in a loop, until it decides it is done.

```text
Review of "Invoice checker"

Good: the list of allowed invoice states is short and closed.

Required: There is no iteration cap. Why: a run with no hard stop has no
upper bound on cost.

Required: Marking an invoice paid changes the finance system. Please add a
human approval step before the write. Why: a wrong write is hard to undo.

Optional: Consider logging each tool call. Why: it helps debugging.

You clearly did not think about cost. Anyone who has built agents would have
spotted that the loop has no limit, and you should have asked someone.

FYI: the vendor's published figures put agents at about 4 times the tokens of
chat (Anthropic's own data, not ours).
```

**Symptom reported by the author:** "I read the whole review, fixed the three labelled comments, and then asked my lead whether I could build. Nobody knew. I also felt the review was about me, not the design."

## Document 3 — a design excerpt and its review (added 2026-11, deepening)

Made-up design: an "Ops cleanup agent" that runs shell commands to remove old files.

```text
Design excerpt:
The agent may run shell commands to clean up old files. The system prompt says:
"NEVER delete anything under /data/prod." As a second layer, a hook of type
"prompt" asks a model whether each cleanup looks safe.

Review comment on this excerpt:
Good: two layers, a prompt rule and a hook.
Verdict: approved. Top changes: (1) none.
```

**Symptom reported by the team:** "In a test run the agent deleted a file under /data/prod after a long task. The prompt rule was in place, and the hook said the cleanup looked safe. The review had approved the design."

## Your task (a fourth fault was added in 2026-11, deepening: four faults in total)

1. For each of the three reports, find the cause in the documents.
2. Name each fault in the lesson's words, and say which of the lesson's common mistakes it matches.
3. Rewrite only the affected lines.
4. Explain, for each fix, which source or principle supports it.

## Hints you may use without losing the exercise

- Start from the three symptom reports and read each document line by line, asking what a reader would take from each line.
