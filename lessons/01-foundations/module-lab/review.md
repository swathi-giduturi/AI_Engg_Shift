# Review — Lab 1 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/module-lab/lab.md: Milestone 6, 'Check it works' step 4 (and rubric M17) says `grep -r "sk-ant-" .` will find only the fake key in test files. But the starter `mock_server.py`, which the learner is told to copy into the project, contains `VALID_KEY_PREFIX = "sk-ant-"`, so the grep will also match there. A learner working alone may think something is wrong. FIX: Change the expected result to: matches only the fake key in the test files and the `VALID_KEY_PREFIX` line in `mock_server.py`. Or grep for `sk-ant-[A-Za-z0-9]` and say that the prefix line is expected.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/module-lab/README.md: In Setup, `pip install anthropic` sets no lower version. The rule 'leave out temperature/top_p/top_k or get a 400' depends on API version 2026-10-21, and 1.7/1.9 resources.md say the SDK sends that version only from 2.0.0 on. A learner with an older cached anthropic package would see different behaviour. FIX: Install with `"anthropic>=2.0.0"`, or add a check step `python -c "import anthropic; print(anthropic.__version__)"` that expects 2.x. Cite fact 113 of 1.9 resources.md.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/module-lab/lab.md: Milestone 4 'Check it works' says the two timing tests take 'about 1 s and 3 s'. It does not say that the `limit=0.2` deadline test also takes about 1 s in total: `asyncio.run` waits for the sleeping worker thread to finish. solution.md section 7 touches on this, but only in general terms. A learner may read the slow test as a bug. FIX: Add one sentence to Milestone 4 saying the deadline test still takes about 1 s, because the worker thread keeps sleeping after the deadline record comes back (observed in lab, not from docs).
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/module-lab/README.md: The worst-case cost figures are rounded differently in three places: README says $0.03 + <$0.01 and $0.12 + $0.02, lab.md says $0.04 and $0.14, and solution.md says a total of about $0.17. The numbers are consistent with each other but look different. FIX: Use one set of figures (for example M6 about $0.04, M8 about $0.14, total about $0.18) in README.md, lab.md and solution.md section 6.

## Builder notes

Lab 1 is written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/module-lab/. Nothing was run.

Files: README.md, lab.md (milestones 0–8), starter.md, solution.md, rubric.md.

- **Gap analysis:** Step 6 lists no Lab 1 extension, so README says that and adds no milestone.
- **Mock first:** milestones 0–5 and 7 run on a mock model. The real route (milestones 6 and 8) is optional and capped. Worst case is about $0.17, from prices in the 1.8 resources that were not re-checked. Milestone 8 also has a free local stub.
- **Async via threads:** the sources show no async HTTP client, so async code uses `to_thread` around blocking calls.
- **Unverified SDK details:** SDK option names (`max_retries`, `timeout`) and error classes are flagged as unverified.
- **solution.md headers:** line 1 is the required sentence. The "Not run" line is line 3.
