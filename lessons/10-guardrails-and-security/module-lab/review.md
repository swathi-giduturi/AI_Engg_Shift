# Review — Lab 10 (2026-11)

- Status: PASS with minor items
- Rounds: 2
- Open items: 2 (Blockers: 0)

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/module-lab/solution.md: Section 8, hardened_options: the audit_request HookMatcher has no explicit matcher, while the dummy hook has matcher=None. It is not clear that leaving out the matcher is the same as None, so a learner may not know whether audit_request runs for every tool. FIX: Write matcher=None on the audit_request HookMatcher, or add one sentence saying the default matcher covers all tools and citing the 10.7 source.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/module-lab/lab.md: Milestone 2, requirement 1: the second case (payload at the start of the file) has no OWASP IDs. Requirement 2 says every case needs target OWASP IDs. FIX: Add '(LLM01, ASI01)' to the file-start case so it matches starter Part B and the solution table.

## Note

Recreated on 2026-11-26 from the review run log; the recording step had not saved this file.
