# Review — Lab 15 (2026-11)

- Status: PASS with minor items
- Rounds: 2
- Open items: 3 (Blockers: 0)

## Open items

1. [Should fix] starter.md: S11 qr.md, row QR-2 says 'The chosen route has no wanted feature on its unsupported list' (evidence E2 or E3). solution.md QR-2 and checklist row 6 instead use FINAL_FEATURES (gaps(FINAL_FEATURES, route) == []). With the starter wording, Bedrock and Vertex both fail QR-2 for the six wanted features, so a learner using the starter gets a requirement that contradicts the solution's Bedrock choice. FIX: Change S11 QR-2 to 'The chosen route supports every feature in the final design (gaps(FINAL_FEATURES, route) == [])', with evidence 'pytest test_final_design_has_no_<route>_gaps', so it matches solution.md section 5.
2. [Minor] lab.md: Milestone 3, requirement 4 lists four required tests but does not mention the FINAL_FEATURES test. solution.md checklist row 6 and QR-2 depend on test_final_design_has_no_bedrock_gaps, so a learner who follows only the lab has no evidence for that row. FIX: Add a fifth suggested test to Milestone 3: 'the features your final design uses have no gaps on the route you lean towards'. Or point to FINAL_FEATURES in S5.
3. [Minor] README.md: The Time table gives 15 min for the Milestone 6 written review. That review needs six labelled comments checked against evidence from M2 to M5 plus a verdict, which is tight for a learner working alone. FIX: Raise it to 20-25 min, or say that the 15 min assumes the M2-M5 evidence files are already open.

## Builder notes

Lab 15 is written in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/module-lab/: README.md, lab.md, starter.md, solution.md and rubric.md. Nothing was run.

- **Structure:** lab.md has a made-up insurer, Northgate Mutual, and six milestones. Milestone 6 is the leadership part: review a flawed route proposal and teach one pattern.
- **Starters:** starter.md has a fallback for every reused item (2.2, 15.1, 15.2, 12.2, 10.7, 14.3/15.4 and 15.5), and a no-account fake route.
- **Extensions:** GAP_ANALYSIS Step 6 lists none for Lab 15. The 15.3 NIST/EU AI Act content is in milestone 4.
- **Unknowns:** Vertex retention, EU model availability, prices and error texts are marked OPEN or unverified.
