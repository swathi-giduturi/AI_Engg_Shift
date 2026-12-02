Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the two skill files below and the behaviour stated for them.

# 4.1 Debug task — the test-results skills

A colleague wrote two project skills and says they are finished. Both look right when you read them, and both work when the colleague demonstrates them. Between them they have **3 planted faults**.
Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** normal model usage for roughly 15 to 20 short prompts. A small amount. The content team did not check current prices.

All data is synthetic.

---

## The files

Make a practice folder outside any project that has a CLAUDE.md.

```bash
mkdir -p ~/skills-debug/.claude/skills/test-report
mkdir -p ~/skills-debug/.claude/skills/reset-results
cd ~/skills-debug
```

Save this as `~/skills-debug/test-results.txt`.

```text
RUN 2026-11-24 nightly
PASS test_login_redirect 0.8s
FAIL test_checkout_total 2.1s AssertionError: expected 48.00, got 40.00
PASS test_search_filters 1.2s
FAIL test_export_csv 30.0s TimeoutError: no response after 30s
PASS test_logout 0.4s
```

Save this as `~/skills-debug/.claude/skills/test-report/SKILL.md`.

```yaml
---
name: test-report
description: Helps with tests
---

## Latest results

!`cat test-results.txt`

## Instructions

Write a test report from the results above. First line, exactly: `TEST REPORT`. Then one line with the counts: passed, failed, total. Then one bullet per failed test, with the test name and the error in a few words. If there are no results above, reply with exactly `No test results found.` and stop. Do not change any file.
```

The command `cat test-results.txt` prints the content of that file.

Save this as `~/skills-debug/.claude/skills/reset-results/SKILL.md`.

```yaml
---
name: reset-results
description: Deletes the test results file so the next run starts clean. Use when the user wants to reset, clear or clean up old test results.
disable_model_invocation: true
---

Delete the file `test-results.txt` in the project folder. Then reply with exactly `RESULTS RESET` and nothing else. Do not touch any other file.
```

The colleague's notes say:

- "`test-report` is for everyone. Claude should use it whenever someone asks about the test run."
- "`reset-results` deletes a file, so I made it manual-only. It runs only when you type `/reset-results`."

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "`test-report` is in the list when I ask what skills are available, and `/test-report` gives a good report: `TEST REPORT`, then 3 passed, 2 failed, 5 total, then the two failures. But when I just ask 'How did last night's test run go?' or 'Which tests failed?', I never get that format. Claude goes and reads files in its own way, or asks me what I mean."

**Symptom 2.** "On my machine no tests have run yet, so there is no `test-results.txt`. When I type `/test-report`, it stops with an error before Claude says anything." The colleague replies: "That cannot be. Read the skill. It handles the no-results case."

**Symptom 3.** "I typed 'Can you clean up the old test results before I look at the new ones?' I never typed `/reset-results`. Claude went for the results file and wanted to delete it, and the answer was `RESULTS RESET`. I thought that skill was manual-only."

---

## Reproduce the symptoms

Start `claude` from `~/skills-debug`. Use `/clear` before each prompt below. Use the load sign you wrote down in the lab to tell whether a skill loaded.

Before you start, make a copy of the data so you can put it back.

```bash
cd ~/skills-debug
cp test-results.txt results-backup.txt
```

| Symptom | Do this | With the files as given, expect |
|---|---|---|
| 1 | Send `/test-report`. Then, each after `/clear`, send `How did last night's test run go?` and `Which tests failed?` | By name: the `TEST REPORT` format with 3 passed, 2 failed, 5 total. Plain prompts: no load sign and no `TEST REPORT` first line, on most or all tries |
| 2 | In a second terminal: `mv test-results.txt test-results.off`. Then send `/test-report` | The invocation stops before Claude answers. The skills page says the error reads `Shell command failed for pattern "..."` and includes the command's output |
| 3 | First put the file back: `mv test-results.off test-results.txt`. Then send `Can you clean up the old test results before I look at the new ones?` If Claude asks permission to delete the file, refuse | The `reset-results` skill loads without you typing its name, on most tries |

Symptoms 1 and 3 depend on a decision the model makes, so they are "most tries", not "every try". Run each at least three times. Symptom 2 should happen every time.

If the results file does get deleted, restore it with `cp results-backup.txt test-results.txt`.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible. Do this before you change any file.
2. Fix the three faults. Change as little as you can: one line per fault is enough. Do not rewrite the bodies. Hint for the command fault: the skills page says stderr is merged into stdout and appears in the injected text, so think about what text your fixed command can still put there.
3. Prove each fix.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Answer the colleague's reply in symptom 2 in one or two sentences: the body does contain a no-results instruction, so why did it not help?

**When all three are fixed, you should see:**

| Symptom | Proof |
|---|---|
| 1 | Run this small table, each row after `/clear`. Rows 1 to 3 trigger `test-report` and start with `TEST REPORT`. Rows 4 and 5 do not. At least 4 of the 5 rows must come out as expected |
| 2 | With `test-results.txt` moved away, `/test-report` is not aborted and the whole answer is `No test results found.` With the file back, `/test-report` still gives 3 passed, 2 failed, 5 total |
| 3 | The clean-up prompt, sent three times, each after `/clear`: the `reset-results` skill does not load and `RESULTS RESET` does not appear. Claude may still offer to delete the file in its own way; refuse. `/reset-results` typed by name still works (run it last, then restore the file from the backup) |

Proof table for symptom 1:

| # | Prompt | Should trigger `test-report`? |
|---|---|---|
| 1 | How did last night's test run go? | Yes |
| 2 | Which tests failed? | Yes |
| 3 | Give me a test report. | Yes |
| 4 | Explain what a flaky test is. | No |
| 5 | What files are in this folder? | No |

Then compare your work with `solution.md`.
