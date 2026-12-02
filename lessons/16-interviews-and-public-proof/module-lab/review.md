# Review — Lab 16 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 3 (Blockers: 0)

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/module-lab/README.md: Time table: the parts add up to 200 minutes (25+65+55+45+10), but the README and the TOPICS.md row say about 3 hours. lab.md also says the design and deep-dive rounds come 'then scoring', yet the README puts the scoring inside the 55 and 45 minutes. FIX: Either say 'about 3 hours 20 minutes' or cut the time boxes to 180 minutes. Also make lab.md milestones 3 and 4 say whether the scoring time is inside the stated minutes.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/module-lab/lab.md: Milestone 2, Problem B, 'How to check' tells the learner the fault list has six items. That gives away the number of faults before the learner looks for them. FIX: Change it to 'Each fault you list maps to a rule in 16.1 lesson, section 3.4 to 3.5' and leave the count to solution.md.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/module-lab/README.md: The Cost section says 'no model is named', but starter.md base.py sets MODEL = "claude-sonnet-5-5". That ID is backed by 16.1 resources.md, but the two statements read as a contradiction. FIX: Say that no model is chosen for the optional interviewer route, and that the MODEL in base.py is only for the fake client.

## Builder notes

Lab 16 is written. All five files are in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/module-lab/: README.md, lab.md, starter.md, solution.md, rubric.md. I could not run any code.

- **Extension:** GAP_ANALYSIS Step 6 lists none for Lab 16, so none was added. The README says so.
- **Pass rules:** the sources set a pass mark only for the deep-dive (16.3). The coding and design pass rules, and the per-criterion scoring tables for those two rounds, are lab-defined. The lab says this.
- **Fallbacks:** the starters cover 2.2, 15.4, the projects' DECISIONS.md, Lab 10 and Lab 13. The invented numbers in them are marked INVENTED.
- **Not covered:** 16.4 is excluded because it publishes.
- **Cost:** no paid calls by default. The optional Claude-interviewer route has a suggested 5 USD limit that is a suggestion, not a sourced fact.
