# Review — 1.1 Python working environment: virtual environments, dependencies, running scripts, a first automated test

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 13 passed, 1 reported failures before fixes; not run: Not run: bash, TOML, INI, text and mermaid blocks (not Python). The shell and uv steps, mypy, ruff and pip-compile commands were not run. No LIVE samples exist and no API, Docker, cloud CLI or package install was used. Blocks named as failures in code-check.md: none exist. Per-block folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.1/, with raw results in results_0_27.json in that folder. The section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/code-check.md.
- Links checked: NOT CHECKED. All three attempted fetches failed with a tool rate-limit error ('You've hit your 5-hour limit'), so no page content was read. The three URLs were https://docs.pytest.org/en/stable/reference/customize.html (pytest.toml added in 9.0, precedence rules, pyproject.toml as configfile without a table), https://pip-tools.pypa.io/en/stable/ (pip-sync install/uninstall wording, and that it keeps pip-tools), and https://docs.astral.sh/uv/concepts/projects/sync/ (--locked, --frozen, lock --check, exact sync). The PASS covers completeness, internal consistency, practice design and the honesty labelling, all judged against resources.md. Whether these pages say what resources.md says was not confirmed in this round. resources.md records that facts 50, 73 and 46 were re-opened on 2026-12-01. Re-run the link check before treating accuracy as independently confirmed.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md — Section 10 Sources (and resources.md section 5 resource tables): Section 3.11 cites the pip install reference (https://pip.pypa.io/en/stable/cli/pip_install/) for `--group`, but section 10 does not list it. solution.md cites the built-in exceptions page and functions.html#all (resources.md facts 84 and 85), and neither section 10 nor the resources.md tables list them. The facts themselves are sourced in resources.md section 1. FIX: Add the three URLs to lesson.md section 10 under 'Sources added' with the date. Add one row for each to the resources.md section 5 tables, giving coverage, time and Optional rating.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md — Part 8, the pyproject.toml sample, line `requires-python = ">= 3.8"`: The sample keeps the guide's `>= 3.8`. Section 2, the lab (Steps 20 and 25) and interview Q9 all say to use 3.11 or newer because 3.10 is end-of-life. A learner who copies Part 8 gets a floor that contradicts the lesson's own advice. The text says to rename the name and script line, but it says nothing about this one. FIX: Add one bullet under Part 8: 'The `>= 3.8` is the guide's example value. For your project use `>= 3.11` (section 2), as the lab does.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lab.md — Step 22, 'Pin a Python', the expected result of `uv python find`: The lab says to expect a path inside `.venv` because `.venv` takes precedence over PATH. Fact 60 gives that precedence, but no source says what `uv python find` returns when the pinned version differs from the version the existing `.venv` was built with. The learner is told to pin any installed version, so this case can happen. FIX: Qualify the expectation: 'If the pinned version matches the one `.venv` was built with, expect a path inside `.venv`. If it differs, write down what is printed. resources.md does not cover this case.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/rubric.md — Section headings: The headings run 1, 2, 3, 5 (Part B), then 4 (After grading). The Part B block was inserted before section 4, so the numbering is out of order. Section 4's step 1 ('re-run checks 1 to 6') covers Part A only. FIX: Renumber so that Part B is section 4 and 'After grading' is section 5. Add 'or B-Checks 1 to 6 for Part B' to step 1 of 'After grading'. exercise.md line 520 says 'rubric.md, section 5 (Part B)', so update that reference to match.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/resources.md. It now has 54 added key facts (30-83), 5 new code samples, setup facts, versions, resources, maturity, team advice and could-not-verify notes. Every heading is marked "(added 2026-11, deepening)". No code was run. Grep was disabled, so I read DEPTH_AUDIT.md with Read.

Audit bullets:
- pyproject.toml / PEP 621: VERIFIED
- Lockfiles, reproducibility (uv.lock, pip-tools, --require-hashes, direct vs transitive): VERIFIED
- Version specifiers and pinning: VERIFIED (libraries vs applications is my advice)
- Dependency groups, dev vs runtime: VERIFIED
- uv as primary tool: PARTLY VERIFIED (docs read; the 0.x version number supports an Emerging label, but that is my judgement; `uv init` layout not run)
- Python version management: VERIFIED
- pytest beyond assert (fixtures, conftest.py, parametrize, raises, tmp_path, markers, -k/-x/-q): VERIFIED
- Editable installs: VERIFIED (PEP 660 not on the pip page)
- ruff, mypy, pre-commit: VERIFIED
- pyright: NOT VERIFIED
- `__main__` guard, entry points, running scripts as modules: VERIFIED
- zsh `$?` and passing-run output: VERIFIED
- Shallow items (src layout, pyproject in exercises, sys.exit codes): VERIFIED, with sources and exercise ideas added
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md and cheatsheet.md. Edits were additive and every new heading is marked "(added 2026-11, deepening)".

Caveat: Grep was disabled, so I read DEPTH_AUDIT.md directly. Its 1.1 bullets were all covered. They were pyproject/PEP 621, locks and hashes, specifiers, groups, uv, Python versions, pytest features, editable installs, ruff/mypy/pre-commit, `__main__` and `sys.exit`, and zsh `$?`. I did not read CODE_CHECK.md; code-check.md showed 20 PASS and no failures, so I made no code fixes.

Additions:
- Concept: sections 3.8-3.16.
- Internals: a uv lock diagram and a flag table.
- Example: Parts 6-12.
- Also: real-world use, an alternatives table, mistakes 13-25, explain-it-back prompts 4-6, and sources.

Replaced the earlier "not verified" notes for zsh `$?`, the passing run and the pytest flags.

Still not covered or not verified, and stated in the lesson: pyright, PEP 660, `pip lock`, `-c` constraints files, what `uv init` generates on the learner's version, and `pip-sync` removing pip-tools. Part 8's pyproject sample as printed has no `spam` module and installing it will not give a working `spam-cli` command; the lesson says it shows the shape only.
- Practice Builder: Deepening done for topic 1.1 in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. I did not edit lesson.md or resources.md.

Additions:
- lab.md: steps 17-24.
- exercise.md: Part B, a CLI with exit codes, a hashed install and richer tests.
- debug.md: a 4th planted fault, `main()` returning a string.
- solution.md: Part A2 and Fault 4.
- rubric.md: section 5.
- quiz.md: 7 new questions, 11-17.
- interview.md: 4 senior questions, 6-9.

Not done:
- Grep was disabled, so I read DEPTH_AUDIT.md by offset. The 1.1 work list was already covered by lesson.md.
- Nothing was run, so the new expected outputs are unconfirmed. Unverified outputs (strict-marker error text, hash-mismatch text, exit code for an all-deselected `-k` run, ruff findings) are marked in the steps as "read it yourself".
- code-check.md and CODE_CHECK.md showed no failures in my files, so I fixed nothing there.

## History

## Current status (deepening pass, 2026-11-27)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 13 passed, 1 reported failures before fixes; not run: Not run: bash, TOML, INI, text and mermaid blocks (not Python). The shell and uv steps, mypy, ruff and pip-compile commands were not run. No LIVE samples exist and no API, Docker, cloud CLI or package install was used. Blocks named as failures in code-check.md: none exist. Per-block folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.1/, with raw results in results_0_27.json in that folder. The section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/code-check.md.
- Links checked: none

### Open items

None.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/resources.md. It now has 54 added key facts (30-83), 5 new code samples, setup facts, versions, resources, maturity, team advice and could-not-verify notes. Every heading is marked "(added 2026-11, deepening)". No code was run. Grep was disabled, so I read DEPTH_AUDIT.md with Read.

Audit bullets:
- pyproject.toml / PEP 621: VERIFIED
- Lockfiles, reproducibility (uv.lock, pip-tools, --require-hashes, direct vs transitive): VERIFIED
- Version specifiers and pinning: VERIFIED (libraries vs applications is my advice)
- Dependency groups, dev vs runtime: VERIFIED
- uv as primary tool: PARTLY VERIFIED (docs read; the 0.x version number supports an Emerging label, but that is my judgement; `uv init` layout not run)
- Python version management: VERIFIED
- pytest beyond assert (fixtures, conftest.py, parametrize, raises, tmp_path, markers, -k/-x/-q): VERIFIED
- Editable installs: VERIFIED (PEP 660 not on the pip page)
- ruff, mypy, pre-commit: VERIFIED
- pyright: NOT VERIFIED
- `__main__` guard, entry points, running scripts as modules: VERIFIED
- zsh `$?` and passing-run output: VERIFIED
- Shallow items (src layout, pyproject in exercises, sys.exit codes): VERIFIED, with sources and exercise ideas added
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md and cheatsheet.md. Edits were additive and every new heading is marked "(added 2026-11, deepening)".

Caveat: Grep was disabled, so I read DEPTH_AUDIT.md directly. Its 1.1 bullets were all covered. They were pyproject/PEP 621, locks and hashes, specifiers, groups, uv, Python versions, pytest features, editable installs, ruff/mypy/pre-commit, `__main__` and `sys.exit`, and zsh `$?`. I did not read CODE_CHECK.md; code-check.md showed 20 PASS and no failures, so I made no code fixes.

Additions:
- Concept: sections 3.8-3.16.
- Internals: a uv lock diagram and a flag table.
- Example: Parts 6-12.
- Also: real-world use, an alternatives table, mistakes 13-25, explain-it-back prompts 4-6, and sources.

Replaced the earlier "not verified" notes for zsh `$?`, the passing run and the pytest flags.

Still not covered or not verified, and stated in the lesson: pyright, PEP 660, `pip lock`, `-c` constraints files, what `uv init` generates on the learner's version, and `pip-sync` removing pip-tools. Part 8's pyproject sample as printed has no `spam` module and installing it will not give a working `spam-cli` command; the lesson says it shows the shape only.
- Practice Builder: Deepening done for topic 1.1 in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. I did not edit lesson.md or resources.md.

Additions:
- lab.md: steps 17-24.
- exercise.md: Part B, a CLI with exit codes, a hashed install and richer tests.
- debug.md: a 4th planted fault, `main()` returning a string.
- solution.md: Part A2 and Fault 4.
- rubric.md: section 5.
- quiz.md: 7 new questions, 11-17.
- interview.md: 4 senior questions, 6-9.

Not done:
- Grep was disabled, so I read DEPTH_AUDIT.md by offset. The 1.1 work list was already covered by lesson.md.
- Nothing was run, so the new expected outputs are unconfirmed. Unverified outputs (strict-marker error text, hash-mismatch text, exit code for an all-deselected `-k` run, ruff findings) are marked in the steps as "read it yourself".
- code-check.md and CODE_CHECK.md showed no failures in my files, so I fixed nothing there.


- Status: PASS with minor items
- Review rounds: 3 (final review 2026-11, then a blocker fix that closed its item 1; see the records check note at the end of History)
- Open items: 2 (Blockers: 0)
- Links checked by reviewer: Not listed in the final review or the blocker fix (2026-11). The round-3 list is under History. The records check on 2026-11-26 read local files only and opened no links.

## Open items

2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/review.md: The record is stale. The team notes still say '24 key facts', but resources.md now has 28. The lesson-builder note 'split ... relies on `python -m pytest` adding cwd to sys.path' describes a claim that has since been removed. The open items list round-3 issues that this round finds fixed: the causal sys.path claim, the zsh hedge in lab Step 9, the pinned install line in lesson 3.4, and the 'running less than everything' note. FIX: The coordinator should close items 1 to 4, update the fact count to 28, and record this round's result.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lab.md: Step 8, the note on `requests.__file__`: it calls this 'a standard attribute that holds the path a module was loaded from'. resources.md section 8 says no opened page covers it. The command is flagged in the top table, but the definition in Step 8 is stated flatly. FIX: Add 'not verified from a source page; compare with what you see' to the Step 8 note. Or cite the Python import-system docs for `__file__` and add that fact to resources.md.


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 5 (Blockers: 1)
- Links checked by reviewer: https://docs.python.org/3/library/venv.html (matched: pip default since 3.4, .gitignore since 3.13, --clear and re-use, pyvenv.cfg keys, bin/lib layout, activation commands, ExecutionPolicy, full-path use); https://docs.pytest.org/en/stable/how-to/usage.html (matched: python -m pytest adds the current directory to sys.path, node-id forms, -q/-x not described; the lesson's causal claim about why imports work is not supported, see item 1); https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/ (matched: .venv suggestion, which python check, separate installations, .gitignore advice, requirements, freeze, pin, upgrade, closing the shell deactivates). Also matched: https://docs.pytest.org/en/stable/reference/exit-codes.html, https://docs.astral.sh/uv/guides/projects/, https://devguide.python.org/versions/. https://docs.pytest.org/en/stable/explanation/pythonpath.html was opened and contradicts the lesson's claim.

#### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md — Section 5 Part 4 (bullet 1, "That is what lets `from app import add_one` find `app.py`"); Section 8 mistake 7 fix; also lab.md Step 9 Why ("which is what lets `from app import add_one` find `app.py`"): The lesson says `python -m pytest` adding the current directory to sys.path is what lets the test import app.py, and offers it as the fix for an import error. Neither resources.md nor the usage page says that. The pytest pythonpath page says that in the default prepend mode pytest inserts the test file's own directory into sys.path. In this flat layout, bare `pytest` would therefore also import app.py. The causal claim is unsourced and contradicted by pytest's own documentation, and it teaches a wrong reason for using `python -m pytest`. FIX: Keep the sourced fact only: `python -m pytest` also adds the current directory to sys.path. Remove "that is what lets..." in lesson Part 4 and lab Step 9. Rewrite mistake 7 so it does not promise that `python -m pytest` cures an import error. Tell the learner to check the file name and the current folder. Add the pythonpath page (https://docs.pytest.org/en/stable/explanation/pythonpath.html) to resources.md if the prepend behaviour is mentioned. Justify the `python -m pytest` habit only as team advice: the run uses the interpreter you just checked.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lab.md — Table at the top (`echo $?` row, "zsh and bash"); Step 9 note: The lab states as fact that `echo $?` prints the last exit code in zsh and bash. resources.md fact 28 only covers an old Bash 2.05a manual mirror, and section 8 admits that no zsh page was opened. The lesson hedges this in Part 5, but the lab's wording is flat. FIX: Add the same hedge in lab Step 9 ("documented for Bash only; zsh not checked, compare with what you see"). Or open the zsh manual's `?` parameter entry, add it to resources.md and cite it.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/exercise.md — R2 ("Use the pinned form of the install command from the lesson"): The lesson only mentions the pinned form in passing (the definition of "pin" in 3.4 and a requirements example). It never shows a full pinned install command line, so the learner must infer it. The quoting `'requests==X.Y.Z'` appears only in solution.md. FIX: Add one pinned install line to lesson section 3.4 or Part 1, copied from the packaging guide (`python3 -m pip install 'requests==2.18.4'`). Or give the command shape in exercise R2 without a real version number.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md — Section 5 Part 4, "Running less than everything": The examples use bare `pytest` and a `tests/` path, while the lesson tells the learner to use `python -m pytest` everywhere. The learner has no `tests/` folder. FIX: Add one sentence saying these forms work the same after `python -m pytest`, and that the paths are examples. Or rewrite them with `python -m pytest test_app.py::test_add_one`, as lab Step 13 already does.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/review.md — Status, review rounds and team notes: The record is stale: it says "NOT REVIEWED", "Review rounds: 1" and "24 key facts". resources.md now has 28 key facts, and this is round 3. FIX: Have the coordinator update the status, round count and fact count after this round.

#### Notes from the team

- Researcher: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/resources.md, with all 8 sections and 24 key facts. No TOPICS.md note names 1.1.

Could not verify:
- Current pip version.
- Current uv version.
- pytest `-q` and `-x` flag definitions. The usage page does not define them.
- Latest Python 3.14.x patch number.
- Windows `py` launcher details beyond what the packaging guide shows.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lesson.md

Missing from brief (listed in lesson section 10, not filled from memory):
- No sourced command for running a plain script (`python app.py`), though the title says "running scripts"; lesson runs code only via `python -m pytest`.
- No reference code importing `requests`; it is installed and recorded, never imported.
- No commands for checking Python version or reading the exit code.
- Passing-run output text, test-function naming rule, Windows pip/pytest forms.

Unsure: `python` vs `python3` mixing inside an active venv; split of reference test into app.py + test_app.py relies on `python -m pytest` adding cwd to sys.path.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. Nothing was run.

Could not do from inputs alone: lesson.md delegates several unsourced commands to the lab. I supplied them, each flagged in lab.md as not in the brief: `python3 --version`, `python main.py`, `echo $?`, `requests.__file__`, basic shell commands. Passing-run output text and non-create/activate Windows forms remain unverified. Debug fault 3 is in run notes (RUNNING.md), not Python code. No TOPICS.md note names 1.1.

---

### Final review — 1.1 (2026-11)

- Status: NEEDS FIX (blockers open)
- Rounds: 3
- Open items: 3 (Blockers: 1)

#### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.1-python-environment/lab.md: Step 7, Why paragraph: 'The `from app import add_one` line works because `app.py` sits in the same folder as the script you ran.' This states how import lookup works. resources.md has no fact about it: fact 25 covers running a script, and fact 18 covers only `python -m pytest`. It is not listed in the lab's table of commands the lesson does not cover. Under the review rules, a claim with no source in resources.md is a Blocker. The statement is probably correct, but it is unsourced. FIX: Open https://docs.python.org/3/using/cmdline.html (or the sys.path docs). Add a key fact to resources.md saying that running a script puts the script's directory first on sys.path, and cite it in Step 7. Or rewrite Step 7 to drop the reason: 'Check that it prints 4; keep app.py and main.py in the same folder.'
(Item 1: closed by the blocker fix below.)
(Items 2, 3 are still open and moved to the Open items list at the top of this file.)


---

### Blocker fix — 1.1 (2026-11)

- Status: blocker resolved (import-lookup fact sourced)

#### Records check (2026-11-26)

Added when this record was tidied. It is a check of the local files, not a new content review, and no links were opened.

- What was checked for final-review item 1: resources.md now has key fact 29, from https://docs.python.org/3/library/sys.html, which says that for `python script.py` Python puts the script's directory at the start of `sys.path`. lab.md Step 7 'Why' now gives that reason and cites 'resources.md key fact 29'. This is the first FIX option in item 1, so item 1 is closed.
- Open items after the fix: 2 (Blockers: 0). These are final-review items 2 and 3, both Minor.
- Status in standard form: PASS with minor items. The blocker fix recorded no verdict of its own. This status comes from the open items that remain, using the rule in START_HERE.md.
- Review rounds: 3. The blocker fix did not record a new round number.
