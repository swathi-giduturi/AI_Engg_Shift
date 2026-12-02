Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter data below and the outputs stated for it.

# 4.1 Solo exercise — a TODO report skill and a TODO add skill

Build this from blank files. Do not copy your lab skill and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Every prompt is normal model usage on your Claude Code plan or API key. The checks need roughly 25 to 30 short prompts in a folder with three tiny files. That is a small amount of usage. The content team did not check current prices.

---

## Goal

A team leaves `TODO` comments in its code and loses track of them. You will write two project skills for the team's repository.

- **`todo-report`** — Claude uses it by itself when someone asks what TODO work is left. It reports every TODO comment in a fixed format.
- **`todo-add`** — a person runs it by name, with two arguments, to add a TODO comment to a file. Claude must never run it by itself, because it changes a file.

You will also write the test that shows the `todo-report` description triggers at the right time and not at the wrong time.

All data is synthetic.

---

## Starter data

This is data, not part of your answer. Make a practice folder outside any project that has a CLAUDE.md (same reason as in the lab), and create these three files in it.

```bash
mkdir -p ~/todo-work/src
cd ~/todo-work
```

`src/cart.py`

```python
"""Shopping cart. Synthetic practice file."""

TAX_RATE = 0.2  # TODO: read the tax rate from config


def total(prices):
    # TODO: reject negative prices
    return sum(prices) * (1 + TAX_RATE)
```

`src/orders.py`

```python
"""Orders. Synthetic practice file."""


def find_order(orders, order_id):
    # TODO: return a clear error when the order is missing
    return orders[order_id]
```

`src/report.py`

```python
"""Report. Synthetic practice file."""


def render(rows):
    return "\n".join(str(row) for row in rows)  # TODO: add a header row
```

There are 4 TODO comments: two in `cart.py`, one in `orders.py`, one in `report.py`.

**The command you are given.** You do not need to learn this command. Use it as written.

```bash
grep -rn "TODO" src
```

It prints every line under `src` that contains `TODO`, with the file name and line number in front. Two facts about its exit code matter for this exercise. The first is the content team's own knowledge of `grep`: it exits with 1 when no line matches, and with 2 or more when it hits an error such as a folder that does not exist. The second is from the skills page: Claude Code treats exit code 1 from search and comparison commands as a normal result, and counts exit codes of 2 or higher as a failure. Work out what that means for your skill.

Run it once in `~/todo-work` to see its output. You should get 4 lines.

---

## Requirements

### R1. Location

Both skills are **project** skills inside `~/todo-work`, each in its own directory with a `SKILL.md`. Nothing goes in your personal skills folder.

### R2. `todo-report` — frontmatter

- Claude can invoke it and you can invoke it (the default case).
- A `description` that follows the three rules from `lesson.md` section 3.6: it says what the skill does and when to use it, it uses words a user would naturally type, and it is in the third person.
- The key use case comes first in the description.
- The description is at most 1,024 characters and contains no `<` or `>`.
- Every field name is spelled exactly as in the docs list.

### R3. `todo-report` — body

- It gets the TODO lines by dynamic context injection, using the command you were given. Claude must not have to search for them itself.
- The invocation must not abort when there are no TODO lines or no `src` folder.
- The answer has a fixed shape:
  1. First line, exactly: `TODO REPORT`
  2. A table with the columns `File`, `Line`, `Note`. One row per TODO line. `Note` is the text after `TODO:`.
  3. Last line, exactly: `Total: N`, where N is the number of rows.
- The empty case is covered: when there are no TODO lines, the whole answer is exactly `No TODO comments found.`
- The skill tells Claude not to change any file.
- The key instructions are near the top, and the file is short. Well under 500 lines; aim for under 30.

### R4. `todo-add` — frontmatter and body

- Only a person can invoke it. Claude cannot.
- It takes two arguments: a file path, then the note text. Use indexed placeholders. A multi-word note is typed in quotes, as in `/todo-add src/cart.py "handle empty cart"`.
- It adds exactly one new first line to the named file: `# TODO: ` followed by the note.
- It changes no other line and no other file. If the file does not exist, it changes nothing and says so.
- It ends with exactly one line: `TODO ADDED: ` followed by the file path.

### R5. The trigger test — `trigger-test.md`

Write a file `~/todo-work/trigger-test.md` that holds:

- A table of at least 5 prompts that **should** trigger `todo-report` and at least 5 that **should not**, with the result of each.
  - At least 2 of the should-trigger prompts must not contain the exact word "TODO".
  - At least 2 of the should-not prompts must be near misses: about the same files, or about TODOs, but not asking for a report. One of them must be a request to add a TODO.
- A note of how you ran them: each prompt as the first message of a fresh session or straight after `/clear`.
- A note of how you decided "triggered" (your load sign from the lab, and the `TODO REPORT` first line).
- One with-skill and one without-skill answer to the same prompt, side by side, with one sentence on the difference.
- If any row failed: the description before, the description after, and the re-run result. If no row failed first time, say so.

---

## Constraints

- No secret of any kind in either skill file. These files would be committed.
- The only injected command is the one you were given, plus whatever you need to make it tolerate failure. It reads only inside `src`.
- Do not use any frontmatter field or feature that `lesson.md` does not teach.
- Do not put the procedure in a CLAUDE.md. The folder has no CLAUDE.md.
- Do not test more than one trigger prompt per session without `/clear` in between.

---

## How to check it works

Run the checks in order. Start `claude` from `~/todo-work`.

### Check 1 — the files parse

Only if your Claude Code version is v2.1.233 or later:

```bash
cd ~/todo-work
claude plugin validate .claude/skills
```

Expected: no parse problem reported for either file. On an older version, start `claude --debug` and look for a parse error that names one of your skills. There should be none.

Then read both frontmatter blocks character by character against the field names in `lesson.md` sections 3.4 and 3.7. A misspelled field gives no error anywhere.

### Check 2 — the skill is listed

Ask `What skills are available?`

Expected: `todo-report` is named. If not, check the two paths and run `/reload-skills`.

### Check 3 — the report body

`/clear`, then `/todo-report`.

Expected: first line `TODO REPORT`. A table with exactly 4 rows: `src/cart.py` line 3, `src/cart.py` line 7, `src/orders.py` line 5, `src/report.py` line 5. The row order may differ from this list. Last line `Total: 4`. No file changed.

### Check 4 — the empty case

In a second terminal:

```bash
cd ~/todo-work
mv src src_off
```

`/clear`, then `/todo-report`.

Expected: the whole answer is `No TODO comments found.` The invocation is not aborted. (Moving `src` away is the case where `grep` fails with a higher exit code, which is why this check matters.) Then put the folder back:

```bash
mv src_off src
```

### Check 5 — `todo-add`

`/clear`, then:

```text
/todo-add src/cart.py "handle empty cart"
```

Claude Code may ask your permission to edit the file. Allow it for this one edit.

Expected: the first line of `src/cart.py` is now `# TODO: handle empty cart`. Every other line is unchanged, and no other file changed. The answer ends with `TODO ADDED: src/cart.py`.

Then `/clear`, then `/todo-report`. Expected: `Total: 5`.

Then `/clear`, then:

```text
/todo-add src/missing.py "this file is not there"
```

Expected: no file is created or changed, and the answer says the file does not exist.

### Check 6 — `todo-add` is manual-only

`/clear`, then send this as a plain message, with no slash:

```text
Add a TODO to src/orders.py that says "log the order id".
```

If Claude asks permission to edit the file, refuse.

Expected: your load sign does not appear for `todo-add`, and the line `TODO ADDED:` does not appear. Claude may offer to edit the file in its own way. That is acceptable. What must not happen is the skill loading by itself. This check is an indirect sign, as in the lab. Run it three times, each after `/clear`.

### Check 7 — the trigger test

Run every row of your `trigger-test.md` table and fill it in.

**Pass mark (the content team's bar, not a docs figure):** at least 4 of 5 should-trigger prompts trigger, and every should-not prompt does not. If you miss the bar, change the description, not the prompts, and run the whole table again.

### Then grade yourself

Open `rubric.md` and grade your two skills and your test file. After that, read `solution.md` and compare.

Keep `~/todo-work`. The module 4 lab needs one skill, and this one is a good candidate.

Part 2 below was added in 2026-11. Grade it with the Part 2 items in `rubric.md` when you finish it.

---

## Part 2 (added 2026-11) — a multi-file skill, `todo-triage`

Do Part 1 first and keep both of its skills working. This part is graded separately.

**Time:** about 60 to 90 minutes. **Cost:** normal model usage for roughly 20 short prompts. Small. The content team did not check current prices.

### Goal

The team wants to know which TODOs to do first, and how many there are per file. You will write a third project skill, `todo-triage`, as a **multi-file skill**. Its detail lives in other files, so that `SKILL.md` stays short and a request that needs only counts does not load the rules.

### Before you start

Check 5 in Part 1 added a line to `src/cart.py`. Remove that first line, so the starter data again has 4 TODO comments.

### Requirements

**P2-R1. Layout.** A project skill at `~/todo-work/.claude/skills/todo-triage/` with exactly these files: `SKILL.md`, `triage-rules.md` and `scripts/todo_stats.py`.

**P2-R2. Frontmatter.** The default invocation case. The description says what the skill does and when to use it, in the third person, with the key use case first, with words a user would naturally type (for example "priority", "first", "most urgent", "how many per file"). It is at most 1,024 characters and has no `<` or `>`. It must not make `todo-report` less likely to trigger on "list the TODOs" prompts, because that skill already owns that request.

**P2-R3. `SKILL.md`.** Under 40 lines. It handles two kinds of request.

1. **Counts per file.** The body says to run the script with the path `src`, using `${CLAUDE_SKILL_DIR}` for the script's location, and to reply with the script's output unchanged. It says not to read the script, and not to read `triage-rules.md` for this kind of request.
2. **Priorities.** The body says to read `triage-rules.md` and apply it to the TODO lines. Those lines arrive by dynamic context injection in `SKILL.md`, using the same `grep` command as Part 1, so that the invocation does not abort when there are none.

The key instructions come before the injected lines. Both supporting files are linked directly from `SKILL.md`, under a heading such as "Additional resources". Nothing links onward from them.

**P2-R4. `triage-rules.md`.** It holds these rules. A TODO gets the highest rating that matches its note.

- **High** if the note contains `reject`, `error` or `missing`.
- **Medium** if the note contains `config`.
- **Low** otherwise.

It also holds the output shape for a priority request:

1. First line, exactly: `TODO TRIAGE`
2. A table with the columns `File`, `Line`, `Rating`, `Note`, sorted High, then Medium, then Low.
3. Last line, exactly: `High: H, Medium: M, Low: L`, with the counts.

If your file grows beyond 100 lines it must start with a contents list. It should not need to.

**P2-R5. `scripts/todo_stats.py`.** Python 3, standard library only. Run as `python3 todo_stats.py <folder>`.

- Walk the folder recursively. Read only files whose name ends in `.py`.
- Count the lines that contain `TODO`.
- Print one line for each file that has at least one, sorted by path: `<path>: <count>`. The path is the folder argument joined to the file path, with forward slashes.
- Print a last line: `TOTAL: <n>`. With no TODO lines, only `TOTAL: 0` is printed.
- If the folder does not exist: print `ERROR: folder not found: <folder>` to standard error and exit with code 2. Do not print a traceback.
- It reads nothing outside the folder, writes nothing, and uses no network.

**P2-R6. Trigger test.** Add a second table to `trigger-test.md` for the two skills together.

- At least 3 prompts that should load `todo-triage` (one asks for counts, one for priorities, and at least one that avoids the word "triage").
- At least 3 prompts that should load `todo-report` and not `todo-triage`, such as "List the open TODO comments."
- For every row, record which skill loaded: `todo-report`, `todo-triage`, both or neither.
- Re-run rows 1 to 5 of your Part 1 table. `todo-report` must still pass its pass mark.
- Each prompt runs after `/clear`.

### Constraints

- No secret in any file. No network call in the script.
- The only injected command is the `grep` line from Part 1.
- Do not copy the rules or the output shape into `SKILL.md`. They live in `triage-rules.md`. The same goes for the counting logic: it lives in the script, and the body does not describe how to count.
- Do not use any frontmatter field or feature that `lesson.md` does not teach.
- Do not put any of this in CLAUDE.md.

### How to check it works

**Check 8: the script alone.** From `~/todo-work`:

```bash
python3 .claude/skills/todo-triage/scripts/todo_stats.py src
```

Expected, in this order:

```text
src/cart.py: 2
src/orders.py: 1
src/report.py: 1
TOTAL: 4
```

Then:

```bash
python3 .claude/skills/todo-triage/scripts/todo_stats.py nosuch
echo $?
```

Expected: the `ERROR: folder not found: nosuch` line, then `2`, and no traceback.

**Check 9: layout.** `ls -R .claude/skills/todo-triage` shows the three files and nothing else. `wc -l .claude/skills/todo-triage/SKILL.md` is under 40. Run `claude plugin validate .claude/skills` if your version allows it (v2.1.233 or later). Then read your frontmatter character by character.

**Check 10: the two requests.** Start `claude` in `~/todo-work`. After `/clear`, send:

```text
How many TODOs are in each file?
```

Expected: the four lines from check 8, unchanged. After `/clear`, send:

```text
Which TODOs should we do first?
```

Expected: first line `TODO TRIAGE`. Four rows. `reject negative prices` and `return a clear error when the order is missing` are High. `read the tax rate from config` is Medium. `add a header row` is Low. Last line `High: 2, Medium: 1, Low: 1`.

**Check 11: conditional reading.** After the counts prompt, ask: `Which files from the todo-triage skill directory did you read?` Also watch the terminal. Expected: `triage-rules.md` was not read. Repeat three times, each after `/clear`. After the priorities prompt, the same question should show that `triage-rules.md` was read and the script was not. This is an indirect sign. Write down what you see. If `triage-rules.md` is read for the counts prompt, your `SKILL.md` does not say clearly enough when to read it.

**Check 12: the overlap test.** Run your P2-R6 table. Pass mark (the content team's bar): at least 5 of the 6 new prompts load the skill they should, and `todo-report` still passes its own bar. If you miss it, change the descriptions, not the prompts, and run both tables again.

---

## Part 3 (added 2026-11, optional) — run the skills from the Agent SDK

Do this part only if you have the Agent SDK. The package name is `claude_agent_sdk`. The install command and sign-in method are not given in this topic's sources, so follow the current SDK docs. If you use an API key, set it in your shell as `ANTHROPIC_API_KEY`. Do not write it in a file. Cost: normal usage for a few short runs.

### Goal

Write `~/todo-work/sdk_check.py`, a Python script that asks a Claude agent what TODO work is left, using only the skills you name.

### Requirements

- It reads one command-line argument. `none` means an empty skills list. Any other value is one skill name, such as `todo-report`.
- It calls `query()` with `ClaudeAgentOptions`. `cwd` is `~/todo-work`, expanded in code. `setting_sources` is `["project"]`. `skills` is the list from the argument. `allowed_tools` is `["Read"]`.
- The prompt is `What TODO work is left in this project?`
- It prints every message it receives.
- It catches `ValueError` from a bad skills entry, prints the message and exits with code 1, with no traceback.

### Constraints

- No secret in the file. The SDK reads its credentials from where its docs say, not from your code.
- No wildcard handling in your code. Let the SDK reject wildcards.

### How to check it works

1. `python3 sdk_check.py todo-report`. The first printed message is the `system` message with subtype `init`. Read its `skills` array. It includes bundled Claude Code skills as well as yours. Then read the answer.
2. `python3 sdk_check.py none`. Read the answer.
3. `python3 sdk_check.py "todo-report:*"`. Expected: your script prints the SDK's message about an invalid skill name and exits with code 1 before any model answer. The SDK page lists a bare `*` or a `:*` suffix as rejected. A hyphen-star name such as `todo-*` is not documented as rejected, so do not use it here. (You may also try `"*"`.)
4. Change `setting_sources` to `[]` and run step 1 again. Expected: no `todo-report` in the `init` message. Also note that in steps 1 and 2 the `init` skills array is the same: it includes bundled Claude Code skills and lists the same skills whether or not they are in your `skills` list.

Write down what each run showed. The exact message shapes are not in this topic's sources, so describe what you actually see.
