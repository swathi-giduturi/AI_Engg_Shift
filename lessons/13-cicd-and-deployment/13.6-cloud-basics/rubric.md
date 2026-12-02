# 13.6 Rubric: grade your own exercise

Grade `iamcheck.py` and your tests from `exercise.md`. Be strict: mark an item only if you can point at the line or test that proves it. Do not read `solution.md` until you have scored yourself once.

## Must-have (all required to pass)

- [ ] `decide` returns only `allowed`, `explicitDeny` or `implicitDeny`.
- [ ] A matching deny gives `explicitDeny` regardless of statement order (you have a test with the deny first and one with it last).
- [ ] No matching statement gives `implicitDeny`, including an empty `Statement` list.
- [ ] `s3:*Object` matches `s3:DeleteObject`. `ListBucket` on `bucket-name/*` is `implicitDeny` when the allow is on `bucket-name`.
- [ ] `Statement` as a single object works (the lesson's trust policy).
- [ ] `Action` and `Resource` accept a string or a list.
- [ ] Unsupported elements (`NotAction`, `NotResource`, `NotPrincipal`, `Condition`) raise `ValueError`. They are not silently ignored.
- [ ] `audit` returns exactly one finding for `good.json` (`WILDCARD_GRANTS_DELETE`), none for the trust sample, and the right code for each of the other cases in the table.
- [ ] `threshold_amount(200, 80 percent)` is 160. `would_alert` is `False` at 8 and `True` at 8.01 for a 10 limit.
- [ ] Command line exit codes are 0, 1 and 2 as specified, and bad input prints no traceback.
- [ ] Standard library only. No `fnmatch`, no `eval`, no network, no `aws` calls.
- [ ] No real account ID, key or email address in any file you wrote.

## Quality items

- [ ] Functions for decide, audit and budget are pure. Only `main` reads files and prints.
- [ ] Tests cover the full table in `exercise.md`, plus a `?` pattern, an unsupported element, and a CLI exit code of 2.
- [ ] Error messages name the problem (which element, which value), not just "invalid".
- [ ] Names and codes match the lesson's words (trust policy, permissions policy, bucket ARN, object ARN).
- [ ] A short comment or README note says this is a learning prototype and lists what it does not model.
- [ ] You can state, for each audit code, which lesson mistake it catches.
- [ ] You can explain, without notes, why `explicitDeny` and `implicitDeny` are different and how each is fixed.

## Gaps to look for

### Architecture

- Is the logic split so that matching, evaluating, auditing and budget code can be tested without files?
- Does the design reflect the lesson's model: one decision per request, deny first, then allow, then default deny?
- Does the checker keep the trust question ("who may assume") apart from the permissions question ("what may it do")? Mixing them in one function is the lesson's mistake 3 in code form.
- Are the unsupported parts explicit (an error) rather than hidden (ignored)?

### Code

- Is `*` matched against the whole value? A pattern `s3:Get` must not match `s3:GetObject`.
- Are regex special characters in patterns escaped? Test an ARN with a `.` or `[` in it.
- Does the order of statements change any result? It must not.
- Is a missing `Resource` or `Action` handled without a crash or a wrong `allowed`?
- Are percentages and amounts compared as numbers (no string comparison)? Is the boundary (exactly equal to the threshold) right for `GREATER_THAN`?
- Do exit codes distinguish "findings" from "could not run"?

### Security

- A wrong `allowed` is the worst bug in a policy tool. Did you try inputs that should be denied and confirm they are?
- Does an unknown element fail closed (raise) rather than open (ignore)?
- Are there any real secrets, account IDs or addresses in files, tests or comments? Policies should use `bucket-name` and `example` values.
- Did you avoid `eval` and avoid executing anything from the policy file?
- Do your notes say the checker cannot replace the simulator and a live-account check?

### Performance

- Matching is simple string work, so speed is not a concern at this size. Did you avoid recompiling or re-reading files inside loops without a reason?
- Does your tool run with no network and no account, so a pipeline can run it in seconds?
- Cost awareness: can you say that budget alerts only update up to three times a day, so your `would_alert` models the comparison and not the delay?

## Part 2 rubric: `condcheck.py` (added 2026-11, deepening)

Grade `condcheck.py` and its tests from `exercise.md` Part 2. Same strictness: tick an item only if you can point at the line or test that proves it.

### Part 2 must-have (all required to pass Part 2)

- [ ] `eval_condition` gives `True` for the main-branch context and `False` for the stranger's repo against an exact `sub` condition, and `True` for the stranger when only `aud` is checked (your tests show both).
- [ ] Missing key rules are right and tested: normal operator `False`, negated operator `True`, `...IfExists` `True`, `Null` `"false"` `False` when absent.
- [ ] Several values for one key are OR. Several values under a negated operator are NOR. Both are tested.
- [ ] `StringEquals` is case-sensitive, `StringEqualsIgnoreCase` is not, key names ignore case. A `*` under `StringEquals` is treated literally.
- [ ] An unsupported operator (for example `ForAllValues:StringEquals`) raises `ValueError` naming it. A bad `Null` value raises too.
- [ ] `can_assume` returns only `allowed`, `explicitDeny` or `implicitDeny`, checks action, principal and condition, and a deny wins in any order. `Not...` elements raise.
- [ ] `audit_trust_conditions` gives exactly the codes in the exercise table: `[]` for the full CI policy and the ExternalId policy, one code for each faulty version.
- [ ] `parse_arn`, `arn_kind`, `expand_short_arn` and `id_kind` pass the table, and `parse_arn` rejects a short ARN.
- [ ] Standard library only, no `eval`, no `fnmatch`, no real account ID, repo, key or email in any file.

### Part 2 quality items

- [ ] The matcher from Part 1 is reused, not copied.
- [ ] A comment says `Null` with `"true"` is an inference, not shown on the pages the lesson cites.
- [ ] The two wildcard codes are separate, and you can explain why the opposite risks need separate codes.
- [ ] `EXTERNALID_MISSING` is documented as a prompt to review, since it also fires for your own account.
- [ ] You can map each code to a lesson mistake: 15 (`OIDC_NO_SUB`, `OIDC_NO_CONDITION`, `OIDC_SUB_BROAD`), 16 (`OIDC_STRINGEQUALS_WILDCARD`), 17 (`FORALLVALUES_IN_ALLOW`), 18 (`EXTERNALID_MISSING`).
- [ ] You can explain, without notes, what `id-token: write` allows and does not allow.

### Part 2 gaps to look for

**Architecture**

- Is condition evaluation separate from principal and action matching, so each can be tested alone?
- Does `can_assume` keep the trust question (who, under what facts) apart from the permissions question? A trust check that also reads S3 actions is mistake 3 again.
- Is every unsupported feature an error, with the limits written down (one value per key, six operators, no token signature check)?

**Code**

- Is an absent key handled before any string method is called on it? A `None` value must not crash `.lower()`.
- Does an empty `Condition` (`{}`) mean "no extra condition" and give `True`? Does a missing `Condition` key behave the same?
- Do the `Null` strings `"true"` and `"false"` compare as strings, not as booleans?
- Does `expand_short_arn` leave a full six-field ARN unchanged, and does `parse_arn` keep an empty region as `""`?
- Does the audit avoid reporting `OIDC_NO_SUB` as well as `OIDC_NO_CONDITION` for one fault?

**Security**

- A wrong `allowed` from `can_assume` is the worst bug. Did you test a stranger's context, a missing `sub` and a missing ExternalId, and see each refused?
- Does an unknown operator fail closed?
- Did you check that your tool could not tell you a policy is safe? It cannot see the real token, the provider setup or `azp`. Is that stated?
- Do tests and comments hold only placeholder IDs? An `ExternalId` of `12345` is AWS's example, never a real one.

**Performance**

- Work is small string comparison. Is `ctx` lowered once per call, not once per key?
- Can the tests run offline in a CI job in seconds, with no account?
- Cost awareness: can you say which of these ideas has real-account costs (Secrets Manager, customer managed KMS keys, CloudTrail Lake) and which are free to try (Event history view)?

### Scoring Part 2

- **Pass:** every Part 2 must-have ticked.
- **Strong:** pass, plus at least four quality items and no unexplained gap.
- **Revisit:** any must-have missing. Fix it, re-run, and add the topic to your revision list.

## Scoring yourself

- **Pass:** every must-have ticked.
- **Strong:** pass, plus at least six quality items, and no unexplained gap under any heading.
- **Revisit:** any must-have missing. Fix it, re-run the tests, and add the gap to your revision list.
