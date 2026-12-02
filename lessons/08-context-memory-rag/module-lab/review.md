# Review — Lab 8 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 3 (Blockers: 0)

## Open items

1. [Minor] lessons/08-context-memory-rag/module-lab/lab.md: M5 hints, line 201, say "The 8.5 brief records that forced tool use returned a 400 on some newer models". The 8.5 resources.md (line 299) says this claim comes from the 2.2 brief and was not tested. The lab gives the wrong source for the claim. FIX: Change the wording to: "The 2.2 brief (repeated in 8.5 resources.md, not verified) says forced tool use returns a 400 on some newer models."
2. [Minor] lessons/08-context-memory-rag/module-lab/README.md: Time table: the nine milestones add up to exactly 5 h, which matches TOPICS.md. But M3 (golden check, scorer, grader, 10 hand checks, notes) and M5 (an agent loop, 8 questions x 3 runs, a two-by-two report) each have only 0.75 h. That is tight for a learner working alone, and the README does not say so. FIX: Add one line under the Time table saying that M3 and M5 are the milestones most likely to run over. If the learner falls behind, they can use the starter fallbacks (sections 4 and 6) to stay near the 5 h total.
3. [Minor] lessons/08-context-memory-rag/module-lab/solution.md: In section 7, _check_write requires a date and 'source:' on every non-empty text. That includes str_replace new_str and insert_text. A correction such as replacing just the name 'Dana' with 'Priya' will be refused. The learner may read this as an agent fault in process 3, when the handler caused it. FIX: Add a sentence after the code: a str_replace must replace the whole fact line, including its date and source. Say so in system_extra, or relax the check for str_replace.

## Builder notes

Lab 8 is built in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/module-lab/. Nothing was run, as the brief required.

Files: README.md, lab.md (milestones M0 to M8 plus stretch goals), starter.md, solution.md, rubric.md.

- **Gap analysis:** GAP_ANALYSIS.md Step 6 lists no extension for Lab 8, so none was added. README says this.
- **Fallback starters:** starter.md holds the corpus, a 25-question golden set, the pipeline, scorer, hybrid search, agent loop, memory handler, and an injection test. It also has offline checks for use without a key.
- **Unverified call shapes, flagged in the files:**
  - Memory tool, custom tool and search_result blocks sent together on the beta endpoint.
  - The shape of `usage.iterations`.
  - Where `instructions` goes in a compaction request.
  - Prices come from the topic briefs and may be out of date.
