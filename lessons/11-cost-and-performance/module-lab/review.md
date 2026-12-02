# Review — Lab 11 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 5 (Blockers: 0)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/module-lab/starter.md: Part E, run_variant.py, writes `ledger.record(..., row["cost_usd"] or 0)`. The note under it says the ledger "must never miss money", but this line records $0 for every no_result run (connection or process failure) and for any run where total_cost_usd is None. The cost-tracking page (11.1 resources, fact 16 / cost-tracking URL) also says a crash result may carry zeroed cost fields. So the $12 spending stop can undercount. FIX: Record a cautious amount instead: use cost_usd if it is above 0, otherwise own_cost_usd, otherwise the per-run max_budget_usd (0.25). Also add a note that zeroed costs after a crash are counted at the cap.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/module-lab/lab.md: Milestones 3 to 6 say held-out tasks must stay unread until milestone 7. But the decision tools (`report_tools.compare` in starter Part F, and `decide()` in solution section 4) default to ids=None, so every keep or revert decision is made on numbers that include the held-out tasks. That quietly breaks the held-out check. FIX: In milestones 4 to 6, require the comparison and the pass-rule decision to use the tuning ids only. Add a TUNING_IDS constant to the starter and pass it as the default, or add an ids parameter to decide().
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/module-lab/README.md: The cost section counts 6 variants (144 runs) against a $12 default cap. It does not mention that the optional rival-effort run in milestone 4 and the batch option in milestone 5 add more runs. It also does not say that at the stand-in's $0.25 per-run cap the worst case is about $36, so the ledger may stop the lab partway through. FIX: Add one line: worst case is runs x $0.25. If the ledger stops the lab, cut the trials or tasks (as solution section 7 already says). Also say that optional variants add 24 runs each.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/module-lab/README.md: The 3-hour estimate adds up correctly across the milestones (3.0 h). But 144 sequential agent runs, plus a one-off check run, may take more than an hour of waiting on their own, and no per-run time is given. FIX: Add a line saying wall-clock time depends on run length. Tell the learner to time the single run in milestone 0, multiply it by 144, and cut the trials if the total is too long.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/module-lab/solution.md: Section 4: variants.py sets the model through LAB11_VARIANT, but starter Part E's run_variant.py writes the model to the metadata from LAB11_MODEL. The solution warns about this, but only in one sentence, so a learner can easily end up with a model_haiku results file whose metadata says Sonnet. FIX: Show the exact one-line edit to run_variant.py (MODEL = variants.current()["model"]) as a code block, and add a check that compares the metadata model with the model_usage keys.

## Note

Recreated on 2026-11-26 from the review run log; the recording step had not saved this file.
