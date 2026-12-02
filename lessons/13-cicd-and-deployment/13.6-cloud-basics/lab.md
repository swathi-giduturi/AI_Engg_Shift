Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.6 Guided lab: a least-privilege role and a spending alert

**Time:** about 60 to 90 minutes.
**You will build:** a service role that can list one bucket and read and write its objects, tested with the policy simulator (nothing real is touched), then tightened, plus a Regions check and a low spending alert.

## Cost and account note (read first)

- **No model calls and no paid API calls.** Nothing in this lab runs a program in the cloud. You create one role, one budget and no buckets.
- **Cost is expected to be zero or very small, but this is not verified.** `resources.md` could not confirm whether AWS Budgets itself is charged, or whether the Free account plan excludes any IAM or Budgets feature. Check the Budgets pricing page before step 12 if you want certainty. The 10 USD figure in step 11 is a limit you set for alerts. It is not money you spend.
- Use **your own personal account**, never a shared or work account. Approve each command yourself.
- **Offline route (no account):** do steps 2, 3, 4, 8, 9 and 11 as paper exercises (write and edit the files, and predict the `EvalDecision` for each request). Steps 5, 6, 7, 10 and 12 need an account, and so does the clean-up in step 13. (Added 2026-11, deepening: extension steps E1, E2 and E4 below are offline too. E3, E5 and E6 need an account; all three are read-only.) The exercise in `exercise.md` builds a tool that checks the same rules offline.

## Setup

1. **AWS account.** Sign up at https://aws.amazon.com/free ("Create free account"). Choose the Free or Paid plan as you prefer. Terms change, so read the current page.
2. **Secure the root user.** Strong unique password, MFA turned on, no root access keys, a group email address if you can. Then create an administrative user and use it for everything below. Do not use root for this lab. (Console screens for this change often. Follow the current docs: root user best practices and IAM Identity Center.)
3. **Install the AWS CLI v2** (macOS 11 or later):

   ```bash
   curl -fsSL https://awscli.amazonaws.com/v2/install.sh | bash
   aws --version
   ```

   You should see a line starting `aws-cli/2.`. The docs sample shows `aws-cli/2.27.41`, which is only a sample. Yours may differ.
4. **Credentials.** Prefer temporary credentials from IAM Identity Center or an assumed role, with `--profile`. If you must use access keys for your admin user, set them in this terminal only, without writing them to any file:

   ```bash
   read -s AWS_ACCESS_KEY_ID;     export AWS_ACCESS_KEY_ID
   read -s AWS_SECRET_ACCESS_KEY; export AWS_SECRET_ACCESS_KEY
   ```

   Paste each value and press Enter (nothing shows on screen). Never put these in a file, a repository, a chat or this lab. Rotate or delete the keys when you finish. This is the 1.6 secrets habit.
5. **Non-secret shell variables** (replace the values with your own):

   ```bash
   export ACCOUNT_ID=123456789012            # your own 12-digit account ID
   export BUCKET=agent-notes-demo-yourname   # a made-up name; the bucket does not need to exist
   export AWS_PROFILE=yourprofile            # only if you use a named profile; skip otherwise
   ```

   Find your account ID in the console account menu. `AWS_PROFILE` names the CLI profile to use, and works in zsh with no word-splitting problem (you can still override it with `--profile` on a command). Add `--region <code>` to a command if you want to be explicit.
6. **Work in an empty folder** such as `~/cloud-lab`. All files below are created there.

---

## Step 1. Check who you are

In the console, confirm you are signed in as your administrative user, not root.

**You should see:** your admin user name, not the root email address.
**Why:** the root user has complete access to everything and AWS recommends not using it day to day (mistake 1 in the lesson).

## Step 2. Write the trust policy

```bash
cat > trust-policy.json <<'EOF'
{
  "Version":"2012-10-17",
  "Statement": {
    "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }
}
EOF
```

**You should see:** no output.
**Why:** this answers "who may assume the role?" The only trusted principal is the EC2 service. It grants no access to data. There is no `Resource` because the policy is attached to the role itself.

## Step 3. Write the permissions policy

The heredoc below has no quotes around `EOF`, so the shell fills in `$BUCKET`.

```bash
cat > permissions-policy.json <<EOF
{
    "Version":"2012-10-17",
    "Statement": [
        {
            "Sid": "ListObjectsInBucket",
            "Effect": "Allow",
            "Action": ["s3:ListBucket"],
            "Resource": ["arn:aws:s3:::$BUCKET"]
        },
        {
            "Sid": "AllObjectActions",
            "Effect": "Allow",
            "Action": "s3:*Object",
            "Resource": ["arn:aws:s3:::$BUCKET/*"]
        }
    ]
}
EOF
cat permissions-policy.json
```

**You should see:** the JSON with your bucket name in both ARNs.
**Why:** two statements and two ARNs on purpose. The AWS sample policy this is based on uses the bucket ARN for `s3:ListBucket` and the ARN ending in `/*` for the object actions. That split is the content team's reading of the sample, not a rule the page states, so the simulator results in step 7 are your check. The `*` in `s3:*Object` matches every S3 action ending in "Object", including `DeleteObject` (this wildcard fact is stated on the AWS page).

## Step 4. Predict before you run

Write your prediction for each request (`allowed`, `explicitDeny` or `implicitDeny`) before step 7.

| # | Action | Resource | Your prediction |
|---|---|---|---|
| A | `s3:GetObject` | `arn:aws:s3:::$BUCKET/notes.txt` | |
| B | `s3:ListBucket` | `arn:aws:s3:::$BUCKET` | |
| C | `s3:ListBucket` | `arn:aws:s3:::other-bucket` | |
| D | `s3:ListBucket` | `arn:aws:s3:::$BUCKET/*` | |
| E | `s3:DeleteObject` | `arn:aws:s3:::$BUCKET/notes.txt` | |

**Check yourself (rules from lesson 3.6):** A allowed, B allowed, C implicitDeny (nothing mentions that bucket), D implicitDeny (list is allowed on the bucket ARN, not the object ARN), E allowed (the wildcard matches delete).

## Step 5. Create the role

```bash
aws iam create-role --role-name agent-notes-role \
    --assume-role-policy-document file://trust-policy.json
```

**You should see:** JSON describing the new role, including an `Arn` value. Copy it and set:

```bash
export ROLE_ARN="<paste the Arn value here>"
```

**Why:** `create-role` makes the role and takes the trust policy (called the "assume role policy" here). A brand new role has no permissions yet: every request is implicitly denied. The role ARN has the form `arn:aws:iam::<your-account-id>:role/agent-notes-role` (lesson 3.10), but copy the real value from the output instead of typing it. If you need to look it up later, `aws iam get-role --role-name agent-notes-role` should show it (that command is not verified in `resources.md`; check `aws iam get-role help`).

If you get "access denied", your admin user lacks IAM permission. Fix that in the console as the account owner. Do not use root keys.

## Step 6. Attach the permissions policy as an inline policy

```bash
aws iam put-role-policy --role-name agent-notes-role \
    --policy-name agent-notes-s3 \
    --policy-document file://permissions-policy.json
```

**You should see:** no output on success.
**Why:** an inline policy lives inside this one role. The other route, `attach-role-policy`, attaches a managed policy. Managed policies written by AWS may grant more than you need.

## Step 7. Simulate requests A to E

Run one command per request. Example for A:

```bash
aws iam simulate-principal-policy --policy-source-arn "$ROLE_ARN" \
    --action-names s3:GetObject \
    --resource-arns "arn:aws:s3:::$BUCKET/notes.txt" \
    --query 'EvaluationResults[*].[EvalActionName,EvalDecision]' --output text
```

Change `--action-names` and `--resource-arns` for B, C, D and E. Simulate one resource per command: with several resources, the top-level `EvalDecision` is the most restrictive one, and the per-resource results are in `ResourceSpecificResults`.

**You should see:** one line per run, for example `s3:GetObject allowed`. Compare with your predictions from step 4.
**Why:** the simulator "does not perform the API operations", so nothing is read or deleted. If you drop the `--query` and `--output` options you see the full JSON with `EvalDecision`. If a result differs from step 4, re-read the policy before assuming the tool is wrong. The simulator can also differ from the live environment, so on a real system you would confirm on the live account too.

## Step 8. See the explicit deny win

Open `permissions-policy.json` and add this as a third statement (add a comma after the second one):

```json
        {
            "Sid": "NeverDeleteObjects",
            "Effect": "Deny",
            "Action": "s3:DeleteObject",
            "Resource": ["arn:aws:s3:::BUCKET_NAME_HERE/*"]
        }
```

Replace `BUCKET_NAME_HERE` with your bucket name. Run the `put-role-policy` command from step 6 again, then re-run requests A and E.

**You should see:** A still `allowed`. E now `explicitDeny`.
**Why:** both the wildcard allow and the new deny match `s3:DeleteObject`. "An explicit deny overrides an explicit allow", so delete is refused. Note the difference in the word: `explicitDeny` means some statement said no. `implicitDeny` means no statement said yes.

## Step 9. Tighten with exact actions (real least privilege)

Replace the whole `Statement` list so the second statement uses exact actions and there is no deny:

```json
        {
            "Sid": "ReadWriteNotes",
            "Effect": "Allow",
            "Action": ["s3:GetObject", "s3:PutObject"],
            "Resource": ["arn:aws:s3:::BUCKET_NAME_HERE/*"]
        }
```

Keep the `ListObjectsInBucket` statement. Run `put-role-policy` again, then simulate `s3:GetObject`, `s3:PutObject` and `s3:DeleteObject` on `arn:aws:s3:::$BUCKET/notes.txt`.

**You should see:** `allowed`, `allowed`, and `implicitDeny` for delete.
**Why:** this is the cleaner fix the lesson names. You do not need a deny when you never allowed the action. Both approaches block delete. Listing exact actions also protects you if AWS adds a new action that ends in "Object". (That last point is our reasoning, not from the docs.)

## Step 10. Check Regions

```bash
aws account get-region-opt-status --region-name af-south-1

aws account list-regions \
    --region-opt-status-contains ENABLED_BY_DEFAULT ENABLED \
    --query 'Regions[*].RegionName'
```

**You should see:** a `RegionOptStatus` such as `DISABLED` for `af-south-1` (your account may differ), then a list of Region names you can use now. Look for `us-east-1`, `eu-west-1`, `ap-south-1`.
**Why:** Regions introduced after March 20, 2019 must be enabled before use. Earlier ones are enabled by default. The quotes around `--query` stop your shell from expanding the `[*]`. Also note which Regions are near you, since service availability varies by Region. Do not enable a new Region in this lab.

## Step 11. Write a spending alert

Create `budget.json` (set the amount to something small you choose):

```bash
cat > budget.json <<'EOF'
{
    "BudgetName": "lab-monthly-cost",
    "BudgetLimit": { "Amount": "10", "Unit": "USD" },
    "BudgetType": "COST",
    "TimeUnit": "MONTHLY"
}
EOF
```

This file uses only the fields the `create-budget` reference marks as required (`BudgetName`, `TimeUnit`, `BudgetType`) plus `BudgetLimit`, which is required for cost budgets: https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html . The content team has not run this exact file. If the CLI says a field is missing, follow that page and its example.

Create `notifications-with-subscribers.json`. Replace the email with your own address (an email address is personal data, so use one you are happy to put in your own account):

```bash
cat > notifications-with-subscribers.json <<'EOF'
[
    {
        "Notification": {
            "ComparisonOperator": "GREATER_THAN",
            "NotificationType": "ACTUAL",
            "Threshold": 80,
            "ThresholdType": "PERCENTAGE"
        },
        "Subscribers": [
            { "Address": "you@example.com", "SubscriptionType": "EMAIL" }
        ]
    },
    {
        "Notification": {
            "ComparisonOperator": "GREATER_THAN",
            "NotificationType": "FORECASTED",
            "Threshold": 100,
            "ThresholdType": "PERCENTAGE"
        },
        "Subscribers": [
            { "Address": "you@example.com", "SubscriptionType": "EMAIL" }
        ]
    }
]
EOF
```

**Why two notifications:** the first is an actual-spend alert at 80 percent (above 8 USD on a 10 USD budget). The second is a forecasted alert, which fires before the cost has accrued. This is team advice for seeing alerts fire early.

## Step 12. Create the budget

```bash
aws budgets create-budget \
    --account-id "$ACCOUNT_ID" \
    --budget file://budget.json \
    --notifications-with-subscribers file://notifications-with-subscribers.json
```

**You should see:** no output on success. Then open the console: Billing and Cost Management, Budgets. Your budget `lab-monthly-cost` should be listed, with two alerts.
**Why:** `NotificationState` is `OK` or `ALARM`. You should see `OK` for now. Budget data is "updated up to three times a day", so do not wait for an email. **A budget alert is a warning, not a spending cap**, and an alert can arrive hours after the spending.
**Console route if the CLI fails:** Budgets, Create budget, "Use a template (simplified)", Monthly cost budget, with your amount and email.

## Extension steps E1 to E6 (added 2026-11, deepening)

Do these after step 12 and before the clean-up in step 13, because E3 looks for the role you made in step 5. They practise lesson sections 3.10 to 3.19. **Cost:** E1, E2 and E4 are offline and free. E3, E5 and E6 only read: CloudTrail Event history is free to view (lesson 3.15), and listing Availability Zones and reading console pages create nothing. You need `python3` (3.8 or later is enough) for E1, E2 and E4. No model calls.

### E1. Read ARNs (lesson 3.10)

```bash
python3 - <<'EOF'
role = "arn:aws:iam::123456789012:role/S3Access"
session = "arn:aws:sts::123456789012:assumed-role/Accounting-Role/Mary"
print(role.split(":", 5))
print(session.split(":", 5))
short = "arn:aws:sqs"
parts = short.split(":")
print(":".join(parts + ["*"] * (6 - len(parts))))
for key in ("AKIAEXAMPLE", "ASIAEXAMPLE"):
    print(key, "temporary" if key.startswith("ASIA") else "long-term")
EOF
```

**You should see:**

```text
['arn', 'aws', 'iam', '', '123456789012', 'role/S3Access']
['arn', 'aws', 'sts', '', '123456789012', 'assumed-role/Accounting-Role/Mary']
arn:aws:sqs:*:*:*
AKIAEXAMPLE long-term
ASIAEXAMPLE temporary
```

**Why:** an ARN is `arn:partition:service:region:account:resource`. The region field is empty for IAM and STS (the `''`). The role and the running session are different ARNs: policies attach to `role/...`, logs show `assumed-role/.../SESSION`. A short ARN with fewer than six fields is auto-completed with `*` in an identity-based policy, so `arn:aws:sqs` means every queue in every Region and account. The key IDs are made-up strings. A real key starting `AKIA` is long-term and never expires by itself, `ASIA` is temporary. Never type a real key into a script.

### E2. Watch a Condition decide (lesson 3.11 and 3.13)

Create `cond_demo.py`. It is a small offline model of how a `Condition` is evaluated. It is a learning prototype: it knows only six operators and one-value contexts.

```python
import re

AUD = "token.actions.githubusercontent.com:aud"
SUB = "token.actions.githubusercontent.com:sub"
MAIN = "repo:octo-org/octo-repo:ref:refs/heads/main"
EVIL = "repo:evil-org/other-repo:ref:refs/heads/main"
MAIN_CTX = {AUD: "sts.amazonaws.com", SUB: MAIN}
EVIL_CTX = {AUD: "sts.amazonaws.com", SUB: EVIL}


def like(pattern, value):
    rx = "".join(".*" if c == "*" else "." if c == "?" else re.escape(c) for c in pattern)
    return re.fullmatch(rx, value) is not None


def check(condition, context):
    for op, pairs in condition.items():
        for key, wanted in pairs.items():
            wanted = [wanted] if isinstance(wanted, str) else wanted
            if op == "Null":
                present = key in context
                ok = present if wanted[0] == "false" else not present
            elif key not in context:
                ok = op in ("StringNotEquals", "StringNotLike") or op.endswith("IfExists")
            else:
                hit = any(like(w, context[key]) if "Like" in op else w == context[key]
                          for w in wanted)
                ok = (not hit) if "Not" in op else hit
            if not ok:
                return False
    return True


exact = {"StringEquals": {AUD: "sts.amazonaws.com", SUB: MAIN}}
aud_only = {"StringEquals": {AUD: "sts.amazonaws.com"}}
equals_star = {"StringEquals": {AUD: "sts.amazonaws.com", SUB: "repo:octo-org/octo-repo:*"}}
like_star = {"StringEquals": {AUD: "sts.amazonaws.com"},
             "StringLike": {SUB: "repo:octo-org/octo-repo:*"}}
env = ["dev", "test"]

cases = [
    ("1 exact sub, main branch", exact, MAIN_CTX),
    ("2 exact sub, stranger repo", exact, EVIL_CTX),
    ("3 aud only, stranger repo", aud_only, EVIL_CTX),
    ("4 StringEquals with *, main branch", equals_star, MAIN_CTX),
    ("5 StringLike with *, main branch", like_star, MAIN_CTX),
    ("6 StringLike with *, stranger repo", like_star, EVIL_CTX),
    ("7 StringEquals, key missing", {"StringEquals": {"aws:PrincipalTag/team": "agents"}}, {}),
    ("8 StringNotLike, key missing", {"StringNotLike": {"aws:PrincipalTag/team": "x*"}}, {}),
    ("9 StringEqualsIfExists, key missing",
     {"StringEqualsIfExists": {"aws:PrincipalTag/team": "agents"}}, {}),
    ("10 Null false, key missing", {"Null": {"aws:TokenIssueTime": "false"}}, {}),
    ("11 Null false, key present", {"Null": {"aws:TokenIssueTime": "false"}},
     {"aws:TokenIssueTime": "2026-11-27T10:00:00Z"}),
    ("12 two values, env=test", {"StringEquals": {"aws:RequestTag/env": env}},
     {"aws:RequestTag/env": "test"}),
    ("13 negated two values, env=test", {"StringNotEquals": {"aws:RequestTag/env": env}},
     {"aws:RequestTag/env": "test"}),
    ("14 negated two values, env=prod", {"StringNotEquals": {"aws:RequestTag/env": env}},
     {"aws:RequestTag/env": "prod"}),
]
for name, cond, ctx in cases:
    print(f"{name}: {check(cond, ctx)}")
```

Run it with `python3 cond_demo.py`.

**You should see:**

```text
1 exact sub, main branch: True
2 exact sub, stranger repo: False
3 aud only, stranger repo: True
4 StringEquals with *, main branch: False
5 StringLike with *, main branch: True
6 StringLike with *, stranger repo: False
7 StringEquals, key missing: False
8 StringNotLike, key missing: True
9 StringEqualsIfExists, key missing: True
10 Null false, key missing: False
11 Null false, key present: True
12 two values, env=test: True
13 negated two values, env=test: False
14 negated two values, env=prod: True
```

**Why:**
- Cases 1 to 3 are the OIDC lesson. With a `sub` condition a stranger's repo is refused (2). With only `aud` the stranger's token passes (3): "any GitHub user or repository could potentially assume the role".
- Case 4 is a trap: `StringEquals` takes the `*` literally, so even the real main branch fails. Only `StringLike` supports `*` and `?` (case 5). Case 6 shows `StringLike` still refuses the stranger. It is wider than an exact branch: it allows any branch or environment in that repo.
- Cases 7 to 11 are missing keys. An absent key makes a normal operator false (7), a negated operator true (8), and an `...IfExists` operator true (9). `Null` with `"false"` demands that the key exists (10, 11).
- Cases 12 to 14 are values. Several values for one key are OR (12). Under a negated operator they are NOR: none may match (13, 14).
- This model is the content team's reading of the lesson's rules. Real AWS has more operators and rules (for example `ForAllValues:`). The `Null` value `"true"` is not covered by the pages in `resources.md`, so the demo only handles `"false"` properly.

### E3. Find your own actions in CloudTrail (lesson 3.15, needs an account, read-only)

```bash
export AWS_REGION=us-east-1     # use the Region you worked in
aws cloudtrail lookup-events --region "$AWS_REGION" \
    --lookup-attributes AttributeKey=EventName,AttributeValue=CreateRole
```

**You should see:** JSON with an `Events` list. One event should be your `create-role` from step 5, with your admin user name. The field names `Events`, `EventName` and `Username` are not listed in `resources.md`, so if you want a short view, first read the full JSON and then add a `--query`. If the list is empty, check three things from lesson mistake 20: the Region (try another with `--region`; which Region records IAM events was not verified in `resources.md`), the 90-day window, and whether the event has appeared yet (how quickly events appear was not verified either).
**Why:** `lookup-events` searches management events of the last 90 days in one Region. It takes one `--lookup-attributes` item per call and allows two requests per second per account per Region. Valid keys include `EventName`, `Username`, `ResourceName`. A role session is searched by its session name as `Username`. You did not run anything as the role in this lab, so there is no role session to find. In a pipeline you would name the session on purpose.

### E4. Write the OIDC and ExternalId trust files, and check them (lessons 3.12 and 3.13, offline)

Create `ci-trust.json` for a CI role that only the `main` branch of one repo may assume. `123456789012` and `octo-org/octo-repo` are placeholders. Do not create an OIDC provider in this lab: its parameters are not verified in `resources.md`.

```bash
cat > ci-trust.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:octo-org/octo-repo:ref:refs/heads/main"
        }
      }
    }
  ]
}
EOF
python3 -m json.tool ci-trust.json > /dev/null && echo "valid JSON"
```

**You should see:** `valid JSON`. A typo (a missing comma, say) prints an error message with a line and column instead.
**Why:** `json.tool` only checks the syntax, not the meaning. The meaning is the part that matters, so answer these on paper:
1. Which line stops a stranger's repo? (the `sub` line)
2. What would the workflow need in its `permissions` block, and what does that line not allow? (`id-token: write`: it lets the job request a token, it grants no resource access)
3. Your repo was created after July 15, 2026. Why might this trust policy fail even though it looks right? (the `sub` may be in the immutable form with numeric IDs, so check the real `sub`)
4. Now write the vendor version: `Principal` is `{"AWS": "arn:aws:iam::<vendor-account-id>:root"}`, `Action` is `sts:AssumeRole`, and `Condition` requires `sts:ExternalId`. Which problem does the ExternalId close? (confused deputy)

### E5. Look at cost tools (lesson 3.18, console, read-only)

In the Billing and Cost Management console, open Cost Anomaly Detection and Cost allocation tags. Do not create anything.

**You should see:** a Cost Anomaly Detection page that may list no monitors, and a tags page that may be empty or locked to the management account (a standalone account may use it).
**Why:** write down, in one line each: what an anomaly monitor tells you that your 10 USD budget does not, why a brand-new tag will not show in Cost Explorer for up to 24 hours, and why the tag must be activated first. (Anomaly Detection finds unusual spend and its root causes; Budgets alerts on a line you set. Tags must be activated, then can take up to 24 hours.) Console screens change, so follow what you see.

### E6. List Availability Zones with IDs (lesson 3.17, read-only)

```bash
aws ec2 describe-availability-zones \
    --filters Name=zone-type,Values=availability-zone \
    --region us-east-2 \
    --query "AvailabilityZones[].{ZoneName:ZoneName,ZoneId:ZoneId}"
```

**You should see:** a list of at least three objects, each with a `ZoneName` such as `us-east-2a` and a `ZoneId` such as `use2-az1`. The pairing of letter and ID may differ from another person's account.
**Why:** each Region has at least three AZs. The ZoneId names the same physical place in every account. For older accounts the letter-to-place mapping can differ between accounts (accounts made from November 2025 get the same mapping). So when two teams discuss "zone a", compare ZoneIds. Keep the quotes around `--query` in zsh. If the command needs an account and you have none, skip it.

**Write down:** which Bedrock inference profile (Geographic or Global) you would pick if all data must stay in the EU, and what the SCP would need to allow for the other kind. (Geographic. A Global profile needs an SCP that allows `"aws:RequestedRegion": "unspecified"`.)

---

## Step 13. Answer, then clean up

Answer these in writing before you clean up:

1. What does each statement in your final policy allow, and on which resource?
2. Why does request D (list on the object ARN) fail?
3. Why would the 10 USD budget not stop a runaway program?

Clean up. Reference pages: [delete-role-policy](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role-policy.html), [delete-role](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role.html), [delete-budget](https://docs.aws.amazon.com/cli/latest/reference/budgets/delete-budget.html). Delete the inline policy first: `delete-role` fails while items are still attached to the role. Deleting a budget also deletes its notifications and subscribers.

```bash
aws iam delete-role-policy --role-name agent-notes-role --policy-name agent-notes-s3
aws iam delete-role --role-name agent-notes-role
aws budgets delete-budget --account-id "$ACCOUNT_ID" --budget-name lab-monthly-cost
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY ROLE_ARN
```

**You should see:** no output on success. Check the console to confirm the role and budget are gone. If you made access keys for the lab, delete them in the console.

## What you have now

A role you can explain permission by permission, three simulator results that match the rules (`allowed`, `explicitDeny`, `implicitDeny`), a Regions check, and a two-alert budget. Next: `exercise.md`.
