# 13.6 Solo exercise: build an offline policy checker

**Time:** about 90 minutes. **Cost:** none. No cloud account, no network, no model calls, no secrets.

## Goal

In the lab you used the cloud's policy simulator. Here you write your own small, offline version in Python, starting from a blank file `iamcheck.py`. It does three jobs:

1. **Decide.** Given a permissions policy, an action and a resource, return `allowed`, `explicitDeny` or `implicitDeny`, using the three rules from lesson 3.6.
2. **Audit.** Read a trust policy or a permissions policy and report the common mistakes from the lesson.
3. **Check a budget alert.** Work out the money amount of a notification threshold, say whether it would fire, and warn about weak alert setups.

This is a **learning prototype**. It is not a full IAM engine and must not be used to approve real policies.

## Requirements

### A. Loading

1. `load_policy(path)` reads a JSON file and returns a dict. It raises `ValueError` with a clear message if the file has no `Statement`.
2. `Statement` may be a single object or a list. (The trust policy sample in the lesson uses a single object.) Action and Resource values may each be a string or a list of strings.

### B. Deciding

3. `decide(policy, action, resource)` returns exactly one of `"allowed"`, `"explicitDeny"`, `"implicitDeny"`.
4. Matching of `Action` and `Resource` patterns supports `*` (any run of characters, including none) and `?` (exactly one character). Everything else matches literally. Matching is case-sensitive in this exercise. The whole value must match, not just part of it.
5. Rules: no matching statement gives `implicitDeny`. A matching `Allow` gives `allowed`. Any matching `Deny` gives `explicitDeny`, whatever order the statements are in.
6. A statement that uses `NotAction`, `NotResource`, `NotPrincipal` or `Condition` must make `decide` raise `ValueError` naming the element. Do not guess. A statement whose `Effect` is not `Allow` or `Deny` also raises `ValueError`.

### C. Auditing

7. `audit(policy, kind)` takes `kind` as `"trust"` or `"permissions"` (anything else raises `ValueError`) and returns a list of `(code, label)` pairs. The label is the statement's `Sid`, or `#<index>` if it has none. No duplicate pairs.
8. For `"permissions"`, report these codes:
   - `PRINCIPAL_IN_PERMISSIONS`: the statement has a `Principal`.
   - For `Allow` statements only:
     - `FULL_WILDCARD_ACTION`: an action that is `*` or ends in `:*`.
     - `WILDCARD_GRANTS_DELETE`: any other action containing `*` or `?` that matches `s3:DeleteObject`.
     - `WILDCARD_RESOURCE`: a resource that is exactly `*`.
     - `LIST_ON_OBJECT_ARN`: `s3:ListBucket` with a resource whose part after `:::` contains `/`.
     - `OBJECT_ACTION_ON_BUCKET_ARN`: an `s3:` action ending in `Object` with a resource (other than `*`) whose part after `:::` has no `/`.
9. For `"trust"`, report `NO_PRINCIPAL` (statement has no `Principal`) and `TRUST_HAS_NON_ASSUME_ACTION` (any action other than `sts:AssumeRole`).

### D. Budget alerts

10. `threshold_amount(limit, notification)` returns the money amount at which the notification triggers. `PERCENTAGE` means a percentage of `limit`. `ABSOLUTE_VALUE` means the number itself. A 200 limit with an 80 percent threshold gives 160. Any other `ThresholdType` raises `ValueError`.
11. `would_alert(limit, notification, actual_spend, forecast_spend)` returns `True` or `False`. It compares `actual_spend` when `NotificationType` is `ACTUAL`, and `forecast_spend` when it is `FORECASTED`, using `ComparisonOperator` (`GREATER_THAN`, `LESS_THAN`, `EQUAL_TO`). Unknown values raise `ValueError`.
12. `check_notifications(notifications)` takes the list in the shape of `notifications-with-subscribers.json` and returns a list of warning codes: `NO_FORECASTED` (no forecasted notification), `NO_ACTUAL`, and `NO_SUBSCRIBER` (a notification with an empty or missing `Subscribers` list). Subscriber `SubscriptionType` must be `EMAIL` or `SNS`, else `ValueError`.

### E. Command line

13. `python3 iamcheck.py decide <policy.json> <action> <resource>` prints the decision.
14. `python3 iamcheck.py audit <trust|permissions> <policy.json>` prints one finding per line, or `no findings`. It exits with code 1 if there are findings, 0 if none.
15. Bad input (missing file, invalid JSON, `ValueError`) prints a one-line error to standard error and exits with code 2. No traceback.

## Constraints

- Python 3 standard library only. No `boto3`, no network, no calls to the `aws` command.
- Policies are synthetic JSON files you write. Use the placeholder bucket `bucket-name`. Never put real account IDs, keys or email addresses in any file.
- Pure functions for B, C and D, so that they are easy to test. Only the command line code reads files and prints.
- Do not use `fnmatch` or `eval`. Write the matching yourself (hint: translate the pattern into something you can match safely, and escape every other character).

## How to check it works

Write tests (`unittest` from the standard library, or `pytest` if you have it) from this table. Create `good.json` with the two statements from the lesson's permissions policy (bucket `bucket-name`).

| Policy | Action | Resource | Expected |
|---|---|---|---|
| `good.json` | `s3:GetObject` | `arn:aws:s3:::bucket-name/notes.txt` | `allowed` |
| `good.json` | `s3:ListBucket` | `arn:aws:s3:::bucket-name` | `allowed` |
| `good.json` | `s3:ListBucket` | `arn:aws:s3:::other-bucket` | `implicitDeny` |
| `good.json` | `s3:ListBucket` | `arn:aws:s3:::bucket-name/*` | `implicitDeny` |
| `good.json` | `s3:DeleteObject` | `arn:aws:s3:::bucket-name/notes.txt` | `allowed` |
| `good.json` plus a `Deny` on `s3:DeleteObject` for `bucket-name/*` | `s3:DeleteObject` | `arn:aws:s3:::bucket-name/notes.txt` | `explicitDeny` |
| same file, with the `Deny` statement listed first | `s3:DeleteObject` | `arn:aws:s3:::bucket-name/notes.txt` | `explicitDeny` |
| same file | `s3:GetObject` | `arn:aws:s3:::bucket-name/notes.txt` | `allowed` |
| empty `Statement` list | any | any | `implicitDeny` |

More expected results:

- `audit` of `good.json` as `permissions` gives exactly one finding: `WILDCARD_GRANTS_DELETE` on `AllObjectActions`.
- `audit` of the lesson's trust policy (single-object `Statement`) as `trust` gives no findings.
- A permissions policy with `ListBucket` on `arn:aws:s3:::bucket-name/*` gives `LIST_ON_OBJECT_ARN`.
- A trust policy that holds `s3:GetObject` gives `TRUST_HAS_NON_ASSUME_ACTION`.
- `threshold_amount(200, {"Threshold": 80, "ThresholdType": "PERCENTAGE", ...})` is `160`. `threshold_amount(10, {"Threshold": 8, "ThresholdType": "ABSOLUTE_VALUE", ...})` is `8`.
- With limit 10, an `ACTUAL` `GREATER_THAN` 80 percent notification: `would_alert` is `False` at actual spend 8, `True` at 8.01.
- A notifications list with only an `ACTUAL` entry gives `NO_FORECASTED`.
- Also test one `?` pattern, one unsupported `NotAction` statement (must raise), and one command line run that exits with 2.

You are done when all your tests pass and you can explain, for each audit code, which lesson mistake it catches. Then compare with `rubric.md`. Do not open `solution.md` before you have tried.

## Stretch (optional)

Add a `--resource-file` option so `decide` can run many requests from a JSON list and print a table. Or add an audit code for a wildcard `Principal` in a trust policy, and decide for yourself what the lesson does and does not tell you about it.

---

## Part 2: conditions, CI trust and ARNs (added 2026-11, deepening)

**Time:** about 75 minutes. **Cost:** none. Same rules as Part 1: no account, no network, no secrets, standard library only, synthetic values only.

Part 1 refuses any policy with a `Condition`. Real trust policies for CI depend on conditions. In a second blank file, `condcheck.py`, build the missing piece. It may import `as_list`, `glob_match` and `statements` from your own `iamcheck.py`. It is a **learning prototype**, not an IAM engine.

### F. Requirements

16. `eval_condition(condition, context)` returns `True` or `False`. `condition` has the shape `{operator: {key: value_or_list}}`. `context` is a dict of key to one string value (the facts about the request).
17. Supported operators: `StringEquals`, `StringNotEquals`, `StringEqualsIgnoreCase`, `StringLike`, `StringNotLike` and `Null`, and the `...IfExists` form of the first five. Any other operator (for example `ForAllValues:StringEquals` or `IpAddress`) raises `ValueError` naming it.
18. Combination rules from lesson 3.11: all operators and all keys must be true (AND). Several values for one key: any one may match (OR). Under a negated operator (`StringNotEquals`, `StringNotLike`) none of the values may match (NOR).
19. Missing key rules: a normal operator is `False` when the key is absent. A negated operator is `True`. An `...IfExists` operator is `True`. `Null` with `"false"` means the key must exist, and `Null` with `"true"` means it must not (the lesson's pages show only the `"false"` form, so treat `"true"` as its mirror and say so in a comment). Any other `Null` value raises `ValueError`.
20. Key names match without regard to case. Values follow the operator: `StringEquals` is case-sensitive, `StringEqualsIgnoreCase` is not, `StringLike` uses your `*` and `?` matcher and is case-sensitive.
21. `can_assume(trust_policy, action, principal, context)` returns `allowed`, `explicitDeny` or `implicitDeny`. `principal` is a pair such as `("Federated", "<arn>")` or `("AWS", "<arn>")`. A statement counts only if its action matches, its `Principal` names that principal, and its `Condition` is true for the context. A deny wins, as in Part 1. `NotPrincipal`, `NotAction` and `NotResource` raise `ValueError`.
22. `audit_trust_conditions(trust_policy)` looks only at `Allow` statements and returns `(code, label)` pairs (label as in Part 1, no duplicates):
    - `OIDC_NO_CONDITION`: the `Principal.Federated` value contains `token.actions.githubusercontent.com` and there is no `Condition`.
    - `OIDC_NO_SUB` and `OIDC_NO_AUD`: the same kind of statement has a `Condition` but no `...:sub` key (or no `...:aud` key). Report neither when there is no `Condition` at all.
    - `OIDC_STRINGEQUALS_WILDCARD`: a `sub` value contains `*` or `?` under the exact operator `StringEquals`. It can never match a real token.
    - `OIDC_SUB_BROAD`: a `sub` value contains `*` or `?` under an operator whose name contains `Like`. It is allowed, and it is wide.
    - `FORALLVALUES_IN_ALLOW`: any operator in the `Condition` starts with `ForAllValues:`.
    - `EXTERNALID_MISSING`: the statement has `Principal.AWS` and no `sts:ExternalId` key in its `Condition`. (This also fires for your own account. It is a prompt to review, not proof of a fault.)
23. ARN helpers. `parse_arn(arn)` returns a dict with the six parts (`arn`, `partition`, `service`, `region`, `account`, `resource`) and raises `ValueError` if the string is not a full six-part ARN. `arn_kind(arn)` returns `role`, `role-session`, `account-root`, `oidc-provider` or `other`. `expand_short_arn(arn)` pads an ARN that has fewer than six fields with `*`, so `arn:aws:sqs` becomes `arn:aws:sqs:*:*:*`. `id_kind(identifier)` maps the prefixes `AKIA`, `ASIA`, `AROA`, `AIDA` to `long-term access key`, `temporary access key`, `role`, `user`, and anything else to `unknown`.

### Constraints

- Pure functions, no file reading, no printing in the functions.
- No `eval`, no `fnmatch`, no network, no `boto3`.
- Use the placeholder ARNs `arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com` and `arn:aws:iam::111122223333:root`, and `octo-org/octo-repo`. No real account IDs, repos or keys.

### How to check it works

Write tests. Use `AUD = "token.actions.githubusercontent.com:aud"`, `SUB = "token.actions.githubusercontent.com:sub"`, and `MAIN = "repo:octo-org/octo-repo:ref:refs/heads/main"`. The CI trust policy is one `Allow` statement for `sts:AssumeRoleWithWebIdentity` with the provider ARN as `Principal.Federated`, and a `StringEquals` condition with `AUD` equal to `sts.amazonaws.com` and `SUB` equal to `MAIN`.

| Check | Expected |
|---|---|
| `can_assume` with the CI policy, the provider principal, context `{AUD: "sts.amazonaws.com", SUB: MAIN}` | `allowed` |
| same, with `SUB` set to `repo:evil-org/other-repo:ref:refs/heads/main` | `implicitDeny` |
| same, context has no `SUB` key | `implicitDeny` |
| CI policy but the condition holds only the `AUD` line, stranger's context | `allowed` |
| `audit_trust_conditions` on the full CI policy | `[]` |
| `audit_trust_conditions` on the `AUD`-only version | `[("OIDC_NO_SUB", "#0")]` |
| `StringEquals` on `SUB` with `repo:octo-org/octo-repo:*`, `can_assume` for the main context | `implicitDeny`, and audit gives `OIDC_STRINGEQUALS_WILDCARD` |
| the same value under `StringLike` (with `AUD` still under `StringEquals`) | `allowed`, and audit gives `OIDC_SUB_BROAD` |
| an `Allow` with `Principal.AWS` `arn:aws:iam::111122223333:root` and no `Condition` | audit gives `EXTERNALID_MISSING`; `can_assume` with `("AWS", ...)` and an empty context is `allowed` |
| the same statement plus `{"StringEquals": {"sts:ExternalId": "12345"}}` | audit gives `[]`; empty context is `implicitDeny`; context `{"sts:ExternalId": "12345"}` is `allowed` |
| `eval_condition` for the 14 cases in lab step E2 | the same True or False values as the lab |
| `eval_condition({"ForAllValues:StringEquals": {"k": "v"}}, {})` | raises `ValueError` |
| `parse_arn` on the lesson's role ARN | `service` is `iam`, `region` is `""`, `resource` is `role/S3Access` |
| `arn_kind` on the lesson's session ARN | `role-session` |
| `expand_short_arn("arn:aws:sqs")` | `arn:aws:sqs:*:*:*` |
| `id_kind("AKIAEXAMPLE")`, `id_kind("ASIAEXAMPLE")` | `long-term access key`, `temporary access key` |

You are done when the tests pass and you can say, for each audit code, which lesson mistake (15 to 18) it catches. Then grade yourself with the Part 2 items in `rubric.md`. Do not open the Part 3 answers in `solution.md` before you have tried.

### Stretch for Part 2 (optional)

Add an `ArnLike` operator (the lesson says it behaves like `ArnEquals`; decide how you would use `glob_match`). Or add an audit code for a Condition under `Allow` that uses `StringNotLike` on a key that may be absent, and explain which lesson rule makes it risky.
