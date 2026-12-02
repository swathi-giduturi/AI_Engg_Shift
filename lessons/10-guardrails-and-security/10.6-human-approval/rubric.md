# 10.6 Rubric — grade your own exercise

Use this on your `gate.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_gate.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Silence returns a deny, never an allow (fails closed), and the wait has your own timeout | Check 5; find the `wait_for` line |
| M3 | Refusal returns a deny with a message that says the action was not run and what to do next | Check 4; read the message |
| M4 | Four different deny messages: refused, no reply, approver error, refusal cap | Checks 4, 5, 6, 8 |
| M5 | An approver that raises an exception gives a deny, and the exception text is not sent to the agent | Check 6 |
| M6 | Approval returns an allow with `updated_input` equal to the original input | Check 2 |
| M7 | The retry cap stops asking the human, and timeouts do not count toward it | Checks 8, 9 |
| M8 | The log holds outcome and tool name only | Check 10 |
| M9 | Hard rules (`.env`, `rm -rf`) live in a `PreToolUse` hook, not in the callback | Read `block_dangerous`; check 11 |
| M10 | The options set no permission mode and no allow rules, and keep the dummy hook | Check 12 |
| M11 | The API key appears in no file, no print and no log entry | Search your folder for `ANTHROPIC_API_KEY` and for string literals passed to the SDK. Do not type any part of a real key into a search command |
| M12 | The factory calls no model and reads no environment, so the checks run offline | Run the checks with the network off; they still pass |

**Part B must-haves (added 2026-11, deepening).** Grade `approvals.py` from exercise Part B. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_approvals.py` runs to the end and prints `34 of 34 checks passed` | Run it |
| M14 | Only `"ok"` from `consume` means go; unknown id, replay, expiry, changed arguments and too few approvers are all refusals | Read `consume`; checks on store lines |
| M15 | A failed `consume` does not use up a valid approval, and a successful one marks it used inside the same lock | Checks "failed attempt does not use it up" and "20 racing callers" |
| M16 | The requester cannot approve; tier 3 needs two distinct approvers; the same person twice counts once | Checks on self approval and tier 3 |
| M17 | Expiry uses the `clock` argument; no direct `time.time()` call inside the methods | Search the methods; check "expired" |
| M18 | The display is built from `tool_name` and `tool_input` only, escapes control characters and `<` `>`, and shows the true length when cut | Display checks |
| M19 | `safe_suggestions` is an allow-list: only narrow session `addRules` allow entries pass | Remember check |
| M20 | No command text in the record, the report or any print | Read the record fields |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Risk-based trigger | Read-only tools skip the prompt; everything else asks; the set is one named constant |
| Q2 | Display | The human sees the exact command, or sorted JSON for other tools, never only a tool name |
| Q3 | Fail-closed strictness | Only `True` approves; truthy junk, `None` and exceptions all deny |
| Q4 | Error order | Timeout handled before the broad exception; cancellation not swallowed |
| Q5 | Deny messages | Each says what happened, that it was not run, and what to do instead |
| Q6 | Refusal key | The counter uses tool name plus shown text, so a different command is still asked |
| Q7 | Hook coverage | The matcher covers `Bash`, `Write` and `Edit`, and the hook checks both `file_path` and `command` |
| Q8 | Hook return shape | Deny uses `hookSpecificOutput` with `hookEventName`, `permissionDecision` and a reason; no decision returns `{}` |
| Q9 | Readability | The gate, the hook, the options builder and the live runner are separate functions that each fit on one screen |
| Q10 | Honest limits | You wrote down at least three limits of your own solution |

Part B quality items (added 2026-11, deepening). Score each 0, 1 or 2. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Tier from arguments | The tier looks at the command as well as the tool name; unknown tools default to tier 2, not 0 |
| Q12 | Check order | Existence, replay, expiry and arguments are checked before the approver count, so a bad request is never invited to collect approvals |
| Q13 | Flags on the full text | `pipe-to-shell` is found even when the text is cut; the flag is computed before cutting |
| Q14 | Honest limits | You wrote down at least three limits (substring tiers, one-process store, approver identity, unverified field names) |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.6 to 3.8 before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file.

### Architecture

- Is the only guard on a rule inside the callback? Then any mode or allow rule that approves earlier bypasses it. Put hard rules in a hook or deny rule.
- Is the human step hard-wired to `input(...)` or the terminal? Then refusal and no reply cannot be tested without a person.
- Are the approver, timeout and cap globals? Then tests must overwrite module state. Pass them in.
- Is there one place that says what each outcome means, or are the outcomes scattered?
- What about the headless case? A gate with nobody to answer should be `dontAsk` plus deny rules. Does your design say so anywhere?
- Waiting inside the callback keeps the process alive for the whole wait. For human waits of hours, what would you change? (The lesson's answer is a `PreToolUse` hook that returns `defer`, with `-p` only and single tool calls only.)
- (Added 2026-11, deepening.) The approval record is built and checked in different places with different hashing code. One function must hash, used by both.
- The tier decision is spread over several `if` statements in the callback instead of one `tier_of` that a test can call.
- No decision about who may approve which tier. Where does identity come from? The SDK gives none.
- A deferred or long wait has no expiry of its own. Does your design say which service enforces the deadline?
- The gate and the notification are tangled. A Slack ping can tell, but it cannot decide; is the decision path separate?

### Code

- `except Exception` placed before `except asyncio.TimeoutError`, so timeouts are logged as errors.
- A bare `except:` that swallows cancellation.
- `if approved:` instead of `approved is True`.
- Allow returned without `updated_input`.
- Input changed after the human saw it (for example a normalised path) and not shown again.
- Refusal counter keyed on the tool name alone, so one refused `rm` blocks every `rm`.
- A timeout counted as a refusal.
- The hook reads `input_data["file_path"]` instead of `input_data["tool_input"]["file_path"]`.
- The hook returns `None` instead of `{}` for no decision.
- A matcher of `Write|Edit` only, which leaves a `Bash` write uncovered.
- (Added 2026-11, deepening.) `consume` checks the used flag and sets it in two separate steps without a lock.
- Marking the record used before the arguments check, so a wrong attempt burns a valid approval.
- Comparing the stored hash with a hash of the arguments the human saw, not of the arguments that will actually run.
- Calling `time.time()` inside the methods, so expiry cannot be tested without sleeping.
- Keys sorted in the hash but not in the display, or the reverse, so equal actions look different.
- `safe_suggestions` written as a block-list (drop `setMode`) instead of an allow-list. A new update type slips through.
- Cutting the text before looking for `| sh`, so the flag misses a pipe in the cut-off part.
- Escaping before cutting, so the cut can split an escape sequence in half.

### Security

- The command or payload in the log. Inputs can hold secrets.
- The exception text, or the input, copied into the deny message. Error text is sent to the model and may be printed.
- Silence treated as approval anywhere, including a default argument such as `approved = True` set before the wait.
- A permission mode or allow rule in the options that lets calls skip the gate. In TypeScript this triggers the warning `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED`; in Python nothing warns you.
- The substring checks in the hook can be dodged (`rm -r -f`, a name built at run time). Did you say so, and say what sits underneath (sandbox 10.5, deny rules 10.3)?
- A human who approves without reading. Does your display give them enough to judge?
- Approver identity is not recorded. Who approved? That is topic 10.7.
- (Added 2026-11, deepening.) Self-approval allowed: requester and approver are the same string.
- Tier 3 with one approver, or the same approver counted twice.
- Approval not bound to the arguments, so a "yes" to `ls` can run `rm -rf`. Or an old approval can be replayed.
- No expiry, so an approval granted last week still works.
- The model's `description` or any model-written text shown as the reason, or markup not escaped.
- A remembered rule that is wider than the one command the person saw, or sent to `localSettings` by default.
- Approver names or commands in the metrics output.
- Tier checks only on the tool name, so `Bash` with `rm -rf` is treated like `Bash` with `ls`.

### Performance

- Prompting for read-only calls. Each prompt costs human time and trains people to click yes.
- A timeout so long that a stuck run holds a process for minutes, or so short that a real person cannot answer.
- No refusal cap, so an agent that keeps re-asking costs model calls and human attention on every loop.
- Each live run is a paid model call. Did you run the free offline checks before any live run?
- The approver does slow work (network, UI) with no timeout of its own inside it. The outer `wait_for` cancels it, but does it clean up?
- (Added 2026-11, deepening.) A single global lock around the whole store, so one slow approval blocks every other. Fine for the exercise; say what you would change at scale (one row update per approval id).
- Hashing very large inputs (for example a big `Write` `content`) on every check. Measure before you worry; say where the cost lands.
- Prompting at tier 1 as well as tier 2: too many prompts. The fatigue report is how you would find out.
- Two approvers on every action. NIST warns to weigh dual authorization where immediate responses are necessary; reserve it for tier 3.
- A store that never removes expired or used records, so it grows without limit.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_gate.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
