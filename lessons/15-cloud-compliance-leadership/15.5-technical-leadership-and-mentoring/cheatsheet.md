# 15.5 Cheat sheet: Technical leadership (patterns guide, design review, mentoring)

**What it is:** turn evidence from your three projects into a short patterns guide, a labelled written design review and a teaching session, so other engineers can use it (JD line R9).

**Maturity:** Established = writing and review practices (ADRs, review standards). Emerging = agent pattern vocabulary (one vendor's article; no widely adopted standard catalogue). "Content team's advice" = not a source statement. The main tasks need no code; lab steps 7 to 9 and exercise Part D use Python 3 standard-library scripts (offline, no key). The lesson's ADR outline, guide entry, review and teaching plan are learning prototypes, "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Pattern | Named, reusable solution shape plus when it fits |
| Patterns guide | Short doc: patterns your team uses, when each fits and when not |
| Workflow | LLMs and tools orchestrated through predefined code paths; your code decides the steps |
| Agent | LLM dynamically directs its own process and tool use; the model decides the steps |
| Prompt chaining | LLM steps in fixed order, optional checks between |
| Routing | Classify input, send to a specialised follow-up task |
| Parallelization | Sectioning (subtasks at once) or voting (same task several times) |
| Orchestrator-workers | Central LLM splits the task, delegates to workers, combines results |
| Evaluator-optimizer | One LLM generates, another evaluates and gives feedback, in a loop |
| Autonomous agent | LLM uses tools in a loop, guided by environment feedback |
| ADR / decision log | Record of one architectural decision and its rationale / the collection of ADRs |
| Design review | Written response to someone else's design before it is built |
| Sandbox | Test environment that cannot change real data |
| Poka-yoke your tools | Change tool arguments so mistakes are harder (e.g. absolute paths) |

## 2. How it works (knowledge loop)

1. Collect evidence: each pattern you built, its ADR, its measured result.
2. Write one guide entry per pattern; add "do not use if" plus simplest alternative; keep it a few pages.
3. Review a design: read it all once, decide workflow or agent, check against the checklist.
4. Write each comment with a severity label and a reason; ask before dictating; say what is good.
5. End with a verdict and top required changes. Disagreement: consensus, then meet and write it down, then escalate.
6. Teach one pattern: one diagram, one tiny example, listener restates, listener tries a question.
7. Record what the listener got wrong as revision items.
8. Feed back: recurring review flaws and listener confusion become lines in the guide.

```text
Projects -> ADRs -> Guide -> Review / Teaching -> (flaws, confusion) -> Guide
```

## 3. Syntax and templates

ADR outline (Nygard, condensed; 15.4 uses MADR headings instead):

```text
Title:        short noun phrase, numbered
Context:      forces at play; value-neutral
Decision:     "We will ..." in full sentences, active voice
Status:       proposed | accepted | deprecated/superseded
Consequences: all of them, not only the positive ones
```

Guide entry (fields are content team's design):

```text
Pattern:        Routing
It fit when:    <case>
It did not fit: <case and why>
Measured:       <number, project, how measured>
Do not use if:  <condition>. Simplest alternative: <...>
Decision record: <ADR number and title>
Maturity:       Emerging
```

Review comment labels:

```text
Nit: <minor point; technically should be done but low impact>
Optional (or Consider): <idea that is not required>
FYI: <information, no action needed in this change>
```

"Required:" is the content team's own label, not Google's. Files: `refarch/adr/ADR-001-<short-name>.md`, `refarch/glossary.md`.

## 4. Decision rules

- Use a fixed prompt chain when steps never change; not an agent. Use an agent only when step count is hard to predict.
- Use routing when distinct input categories are better handled separately.
- Use evaluator-optimizer when evaluation criteria are clear and iteration measurably helps.
- Use orchestrator-workers when subtasks cannot be predicted; not when agents share context or have many dependencies ("not a good fit"), nor assume coding is parallelizable (fewer parallel tasks than research).
- Approve when the design definitely improves things; not only when perfect.
- Mark "Required" only with a fact, measurement or principle; not a preference. No fact: downgrade to "Optional:" or drop.
- Accept the author's choice when they show several approaches are equally valid.
- Write a pattern entry only with evidence; otherwise link the source and say "not yet used here".
- Let the author choose the fix; do not rewrite their design.

## 5. Common mistakes

- Guide copies vendor table -> add "It fit when", "Measured", "Decision record" fields.
- Only good news -> add "did not fit" / "do not use if" and list all consequences.
- Published number quoted as yours -> name the source, mark "not ours", give your own figure separately.
- No severity labels -> label every comment.
- Comments about the person -> comment on the design and explain why.
- Opinion as requirement -> give a fact or downgrade.
- Holding out for perfect -> ask "is it definitely better?"; if yes, approve.
- Rewriting the design -> point out the problem, give direction, let the author decide.
- No verdict -> end with verdict and top changes.
- Disagreement left open -> consensus, written outcome, escalate.
- Explanations only in review thread -> move them into the design doc or guide.
- Teaching by talking only -> restate, try-a-question, record what was wrong.

## 6. Numbers and limits

- Agents use about 4x the tokens of chat; multi-agent about 15x (Anthropic's own data, not ours; multi-agent research system post).
- Start evaluation with about 20 real queries (same post).
- Simple fact-finding: 1 agent, 3 to 10 tool calls; comparisons: 2 to 4 subagents, 10 to 15 calls each (same post).
- ADR length: "one or two pages" (Nygard). Guide length: a few pages (content team's advice).
- Each subagent needs: objective, output format, tool guidance, boundaries (same post).
- Three projects are thin evidence: state counts of use.

## 7. Interview one-liners

- **Why not just link the vendor article?** It has no evidence from your systems; your entry adds when it fit, when it did not, a measured result and an ADR link.
- **How do you review a flawed agent design?** Read once, decide workflow or agent, check principles, labelled comments with reasons, note what is good, end with a verdict.
- **Author disagrees with your main point?** Check if it is only preference; else consensus, then meet and record in writing, then escalate; do not let it sit.
- **How do you mentor a junior?** Aim for less review over time: give direction, let them choose the fix, reinforce what is good, teach one pattern at a time and record what they got wrong.
- **Why trust a guide from three projects?** You do not claim authority: state use counts, keep published and own figures separate, link decisions, keep it living.

## 8. Limits, alternatives and trade-offs

Limits:

- Pattern vocabulary is Emerging: one vendor's article; other teams may use other names, so define each name in your guide.
- Published numbers (4x, 15x) are Anthropic's, not yours.
- Three projects are thin evidence: say how many times you used a pattern.
- Review rules were written for code; applying them to design documents is the content team's transfer.
- Mentoring outside review is sourced (re:Work, CCL, Hogan, staffeng). Teaching technique is partly sourced (Teach Tech Together, formative assessment). The session plan itself is content team's advice, and the TTT chapters on live coding, peer instruction and feedback could not be read.
- A guide goes stale; a link to a superseded ADR is the usual sign.

Alternatives:

| Alternative | Trade-off |
|---|---|
| Decision log only, no guide | Nothing extra to maintain, but a reader must read every record to find the general lesson |
| Vendor article only | No writing, but no evidence from your systems and no "when it did not fit for us" |
| Review in a meeting | Faster, but nothing remains unless the outcome is written down |
| Fix the design yourself | Fast, but the author learns less; fixing is the author's responsibility |

## 8A. Added 2026-11 (deepening): key new facts

Maturity: Established for 1:1s, GROW, SBI, design docs/RFCs, postmortems, STAR. Emerging for the agent anti-pattern catalogue and prompt-diff review (one tool).

- **1:1:** consistent time, 30-60 min, every week or two; shared agenda; ask "Is there anything I should be doing for you that I am not doing?" (re:Work).
- **GROW:** Goal "What do you want?", Reality "What's happening now?", Options "What could you do?", Will "What will you do?". Teaching coach = pass on expertise; facilitating coach = ask and listen.
- **SBI(I):** Situation, Behavior (observable), Impact, optional Intent "What were you hoping to accomplish with that?" (CCL).
- **Sponsorship:** raise their name for visible work; not just advice (Hogan). Staff engineers: moderate mentorship, considerably more sponsorship (staffeng).
- **Design doc:** context/scope, goals and non-goals, design, alternatives, cross-cutting concerns; mini doc 1-3 pages, larger 10-20ish (Ubl).
- **Rust RFC:** template to `text/0000-my-feature.md`, PR number = RFC number, FCP = 10 calendar days, open at least 5 business days; consensus "not required".
- **Influence:** never surprise your manager; working group researches together, one person writes; ask for feedback as documents; disagree-and-commit (staffeng, Larson).
- **Blameless postmortem:** contributing causes, no individual blamed; triggers incl. data loss, on-call rollback, monitoring failure; review every one (SRE book).
- **Community:** golden path (optional, supported tutorial), InnerSource (guest/host, trusted committer). Spotify results are the author's account.
- **Measure:** DORA = one application's delivery, never a goal or personal score; eval suite start 20-50 tasks from real failures.

Anti-pattern catalogue (symptom -> fix):

| Symptom | Fix |
|---|---|
| Agent where a workflow would do | Simplest solution first |
| 50 subagents for simple query | Scaling rules in prompt |
| Vague delegation | Objective, output format, tool guidance, boundaries |
| Bad tool descriptions | Test and rewrite them |
| "Done" with no check | Pass/fail check plus evidence |
| Never-rule only in prompt | Deny rule, hook or managed setting |
| Auto mode as only guard | Deny rules or hooks |
| `prompt`/`agent` hook as enforcement | `command`, `http` or `mcp_tool` hook; `onFailure: "block"` |
| Over-eager reviewer | Spec plus "skip style" |

Config: `deny` holds in every mode, but "Rules match tool calls, not intent": a `Read` deny catches `cat .env` yet not a script that opens the file, and a `WebFetch` deny does nothing about `curl` unless the sandbox is on; turn on the sandbox with `/sandbox` for OS-level limits. By default Claude can still ask to retry a blocked command outside the sandbox through the normal permission flow; strict sandbox mode (the `/sandbox` Overrides tab) turns that retry off, so for a never-rule use strict mode. Stop `command` hook exit 2 blocks, overridden after 8 blocked stops in a row (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`).

Prompt-diff review: `promptfoo/promptfoo-action@v1`; inputs `github-token`, `prompts`, `config` (required), `openai-api-key`, `cache-path` (optional); `pull-requests: write`; Node.js `>=22.22.0`. Read transcripts; 0% across many trials (i.e. 0% pass@100) "is most often a signal of a broken task, not an incapable agent" (with 3 trials: read transcripts, check the grader); pass@k rises with k, pass^k falls; pass^k matters for customer-facing agents users expect to work every time, pass@k for tools where one success matters; at k=1 both equal the per-trial rate.

STAR: Situation ~20%, Task ~10%, Action ~60% ("I"), Result ~10% with a number.

Not verified: office-hours format, a definition of mentorship, mentoring metrics beyond DORA, promptfoo workflow YAML, Teach Tech Together chapters on live coding/peer instruction/feedback.

## 9. Links

- Added 2026-11 (deepening): re:Work 1:1s https://rework.withgoogle.com/intl/en/guides/hold-effective-one-on-one-meetings ; GROW https://rework.withgoogle.com/intl/en/guides/coach-using-the-grow-model ; CCL https://www.ccl.org/blog/feedback-you-can-fathom/ ; Hogan https://larahogan.me/blog/what-sponsorship-looks-like/ ; Design docs https://www.industrialempathy.com/posts/design-docs-at-google/ ; Rust RFCs https://github.com/rust-lang/rfcs/blob/master/README.md ; SRE postmortems https://sre.google/sre-book/postmortem-culture/ ; Larson https://lethain.com/socializing-strategy/ ; DORA https://dora.dev/guides/dora-metrics/ ; Evals https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents ; promptfoo https://www.promptfoo.dev/docs/integrations/github-action/ ; Claude Code best practices https://code.claude.com/docs/en/best-practices ; STAR https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews

- Building effective agents (Anthropic, Essential): https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system (Anthropic, Essential): https://www.anthropic.com/engineering/multi-agent-research-system
- Documenting Architecture Decisions (Nygard, Essential): https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- Google, The Standard of Code Review (Essential): https://google.github.io/eng-practices/review/reviewer/standard.html
- Google, How to Write Code Review Comments (Essential): https://google.github.io/eng-practices/review/reviewer/comments.html
- Architecture Decision Records, adr.github.io (Optional): https://adr.github.io/
