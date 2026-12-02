# 13.6 Cheat sheet: Cloud basics for agent engineers (AWS)

**What it is:** give a service a least-privilege cloud identity (a role with temporary credentials), pick a Region, and set a spending alert, knowing the alert warns but does not cap.

Maturity: **Established** (re-check console screens, Free Tier plan terms, CLI minor versions); Bedrock cross-Region inference profiles are **Emerging**. Cloud used: AWS; Azure and Google Cloud only as a small map (one identity page and one budget page each, see section 10). All code is **not run by the content team**; you verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Root user | Default credentials with complete access to the account. Do not use for everyday work. |
| Administrative user | Everyday identity you create instead of root; create other identities from it. |
| Access key | Long-term credential pair: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`. A secret (see 1.6). |
| IAM user | Identity with long-term credentials. |
| IAM role | Identity with permissions, no password or keys; assumed to get temporary credentials. |
| Principal | Whoever is asking (user, role, service such as EC2/Lambda, SAML/OIDC user). |
| Trust policy | Who may assume the role. Required, attached to the role. |
| Permissions policy | What the role may do once assumed. |
| Implicit deny | Default: nothing said yes. |
| Explicit deny | A statement says no; overrides any allow. |
| Least privilege | Grant only the permissions the task needs, on specific resources, under specific conditions. |
| Permissions boundary | Ceiling on what an identity policy can grant. Grants nothing itself. SCP/RCP are the same: guardrails only. |
| Credential provider chain | Places the SDK searches for credentials; stops at the first valid ones. |
| Region | Location you choose for resources, for example `eu-west-1`. |
| Budget alert | AWS Budgets notification: ACTUAL (after cost accrues) or FORECASTED (before). |

## 2. How it works (one request)

1. Service starts on compute (EC2, Lambda) with the role attached; AWS delivers temporary credentials.
2. Trust policy checked: only a named principal may assume the role.
3. Temporary credentials exist for the role session; no long-lived keys distributed.
4. SDK finds them via the credential provider chain and auto-renews them.
5. Service sends a request: one action on one resource, in one Region.
6. AWS evaluates: any explicit Deny matches -> `explicitDeny`.
7. Else any explicit Allow matches -> `allowed`.
8. Else -> `implicitDeny`.

```text
Charges accrue --> Budget data refresh --> Compare with threshold --> Notification
                   (up to 3x a day,         ACTUAL or FORECASTED      email and/or SNS
                    8 to 12 hours apart)
Nothing in this chain stops the spending. It only tells you.
```

## 3. Syntax and commands

Trust policy (`trust-policy.json`):
```json
{ "Version":"2012-10-17",
  "Statement": { "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole" } }
```

Permissions policy (`permissions-policy.json`, learning prototype; `s3:*Object` includes delete):
```json
{ "Version": "2012-10-17",
  "Statement": [
    { "Sid": "ListObjectsInBucket", "Effect": "Allow",
      "Action": ["s3:ListBucket"], "Resource": ["arn:aws:s3:::bucket-name"] },
    { "Sid": "AllObjectActions", "Effect": "Allow",
      "Action": "s3:*Object", "Resource": ["arn:aws:s3:::bucket-name/*"] }
  ] }
```

Explicit deny added in the lesson (add this statement to the `Statement` array above):
```json
{ "Sid": "NeverDeleteObjects", "Effect": "Deny",
  "Action": "s3:DeleteObject", "Resource": ["arn:aws:s3:::bucket-name/*"] }
```

Create role and test (no real API call is made by the simulator):
```bash
aws iam create-role --role-name agent-notes-role \
    --assume-role-policy-document file://trust-policy.json
aws iam put-role-policy --role-name agent-notes-role \
    --policy-name agent-notes-s3 --policy-document file://permissions-policy.json
aws iam simulate-principal-policy --policy-source-arn <role-arn> \
    --action-names s3:GetObject --resource-arns arn:aws:s3:::bucket-name/notes.txt
```
Managed policy instead of inline: `aws iam attach-role-policy --policy-arn ... --role-name ...`. `EvalDecision` values: `allowed`, `explicitDeny`, `implicitDeny`.

Regions:
```bash
aws account get-region-opt-status --region-name af-south-1
aws account list-regions \
    --region-opt-status-contains ENABLED_BY_DEFAULT ENABLED \
    --query 'Regions[*].RegionName'
```
Quote the `--query` value in zsh.

Spending alert:
```bash
aws budgets create-budget --account-id 123456789012 \
    --budget file://budget.json \
    --notifications-with-subscribers file://notifications-with-subscribers.json
```
Notification keys: `NotificationType` (`ACTUAL`/`FORECASTED`), `ComparisonOperator` (`GREATER_THAN`/`LESS_THAN`/`EQUAL_TO`), `Threshold`, `ThresholdType` (`PERCENTAGE`/`ABSOLUTE_VALUE`), `SubscriptionType` (`EMAIL`/`SNS`), `Address`. `budget.json` is not shown in the lesson; copy from the docs page and drop `CostFilters` (untested).

Clean up (role and policy names are the lesson's example; use your own budget name; syntax from the CLI reference pages, not run):
```bash
aws iam delete-role-policy --role-name agent-notes-role --policy-name agent-notes-s3
aws iam delete-role --role-name agent-notes-role
aws budgets delete-budget --account-id 123456789012 --budget-name "lab-monthly-cost"
# only if you registered an OIDC provider:
aws iam delete-open-id-connect-provider --open-id-connect-provider-arn arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com
```
Delete the role's inline policies, managed attachments and instance profiles before `delete-role`. Deleting a provider does not change roles that trust it; delete those roles too. No tag-removal command was verified.

CLI overrides: `--profile` (overrides `AWS_PROFILE`), `--region` (overrides config/env).

## 4. Decision rules

- Use a **role** when a workload needs cloud access; not an IAM user with keys, unless a client cannot use roles.
- Use **exact actions** (`s3:GetObject`, `s3:PutObject`) when least privilege matters; not a wildcard like `s3:*Object`. Alternative: keep the wildcard plus an explicit Deny.
- Use a **customer managed or inline policy** for the task; AWS managed policies may be broader than needed.
- Use `s3:ListBucket` on the bucket ARN and object actions on the `/*` ARN. This is the content team's reading of the sample, not stated by the docs page; confirm with the simulator.
- Use **both** FORECASTED (early warning) and ACTUAL (confirmation) alerts; add SNS so a system can react.
- Use a **budget action** when you want an automatic restricting IAM policy; still bound by the refresh delay. Not rated in the brief.
- Outside AWS (managed CI/CD): IAM Roles Anywhere, `AssumeRoleWithSAML`, or `AssumeRoleWithWebIdentity`. Team advice: prefer OIDC over stored keys (recipe in section 10 and lesson 3.13 / Part 7).
- Do not use root. Do not use a cloud account at all when the task runs fine locally.
- Do not rely on a budget alert alone for a looping agent; add in-program limits (turn cap, 2.2).
- Only administrators should create roles; check `PassRole`. An agent's role should not create roles.

## 5. Common mistakes

- Working as root -> create an admin user; MFA on root; no root keys.
- Keys in `.env` or pipeline secrets for a service on AWS -> give it a role.
- Trust vs permissions mixed up (S3 actions in trust, `Principal` in permissions) -> check each file against its question.
- Wildcard grants delete -> list exact actions or add an explicit Deny.
- Bucket ARN vs `/*` ARN swapped -> `ListBucket` on bucket, object actions on `/*`.
- New role denied everything -> default is implicit deny; add explicit allows.
- Allow added but `explicitDeny` -> find the Deny. If `implicitDeny`, check the permissions boundary (intersection).
- Expecting a boundary/SCP to grant access -> add the allow to the role's policy.
- Budget treated as a cap -> low threshold, forecasted alert, consider a budget action, in-code limits.
- Wrong identity or Region -> chain stops at first valid credentials, code beats env; pass `--profile` and `--region` while debugging.
- Region disabled or lacks service -> enable it or pick another.
- Trusting the simulator alone -> confirm on the live account.
- Test roles/budgets left behind -> delete them.

## 6. Numbers and limits

- Root password 8 to 128 characters; up to 8 MFA devices; register MFA within 14 days of first console sign-in attempt (root-user best practices).
- Budget data updated up to 3 times a day, typically 8 to 12 hours apart (Budgets page).
- Example: 200 USD budget, PERCENTAGE 80 -> notifies above 160 USD (create-budget reference).
- 34 Regions; Regions introduced after March 20, 2019 must be enabled; earlier ones are on by default (Regions page).
- Access Analyzer validation: "more than 100 policy checks" (best practices).
- Free Tier at time of brief: Free account plan up to 6 months, or Paid account plan; USD 100 credits plus up to USD 100 from activities. Terms change; re-check (Free Tier page).
- Region codes: `us-east-1` N. Virginia, `us-east-2` Ohio, `us-west-2` Oregon, `eu-west-1` Ireland, `eu-central-1` Frankfurt, `ap-southeast-1` Singapore, `ap-south-1` Mumbai.
- Not verified: whether AWS Budgets itself is charged; current CLI version.

## 7. Interview one-liners

- **Give an agent access to one bucket?** A role, not keys: trust policy names the EC2 service principal; permissions policy has `ListBucket` on the bucket ARN and object actions on `/*` (the sample uses `s3:*Object`; replace it with exact actions and keep delete out); test with the simulator, then the live account.
- **Least privilege in practice?** Only the actions the task needs, on specific resources; replace wildcards, write customer managed policies, narrow over time with Access Analyzer.
- **Denied despite an allow?** Read the decision: `explicitDeny` means find the Deny; `implicitDeny` means check action, ARN, boundary/SCP, identity in use, and Region.
- **Stop an agent running up a bill?** Forecasted plus actual alerts to email and SNS, a budget action as a brake, and turn/retry caps in code. An alert is not a cap.
- **Credentials for a pipeline?** Keys are non-expiring secrets; use temporary credentials (Roles Anywhere, `AssumeRoleWithSAML`, `AssumeRoleWithWebIdentity`/OIDC); never root; only admins create roles.

## 8. Quick checklist (lab order)

1. Work as an administrative user, not root; MFA on root.
2. Write `trust-policy.json` (who assumes) and `permissions-policy.json` (what is allowed); keep them separate.
3. `create-role`, then `put-role-policy`.
4. `simulate-principal-policy`: expect `allowed` for needed actions, `implicitDeny` for the rest, `explicitDeny` after adding the Deny.
5. Check the Region is enabled (`get-region-opt-status`, `list-regions`).
6. Create a low-amount budget with FORECASTED and ACTUAL notifications; remember it only warns.
7. Delete the test role (inline policies first) and the test budget.

## 10. Added 2026-11 (deepening): quick facts

**ARNs.** `arn:partition:service:region:account:resource`. Role: `arn:aws:iam::123456789012:role/S3Access` (region blank). Session: `arn:aws:sts::123456789012:assumed-role/ROLE/SESSION`. Prefixes: `AROA` role, `AIDA` user, `AKIA` long-term key, `ASIA` temporary key. A short ARN in an identity policy is padded with `*` (`arn:aws:sqs` = `arn:aws:sqs:*:*:*`).

**Condition.** Shape: `"Condition": {"operator": {"key": "value"}}`.
- Operators ANDed; keys under one operator ANDed; values of one key ORed; negated operator with many values = NOR.
- Missing key: condition false; except negated operators (true) and `...IfExists` (true).
- `Null` tests existence: `"Null":{"aws:TokenIssueTime":"false"}` = temporary credentials only.
- `ForAllValues:` is true on a missing key; add `Null` false. `StringEquals` is case-sensitive.
- Keys: `aws:SourceIp` (unreliable via services), `aws:MultiFactorAuthAge`, `aws:PrincipalTag/...`, `aws:RequestTag/...`, `aws:SecureTransport`, `aws:SourceArn`, `aws:SourceAccount`, `sts:ExternalId`.

**Confused deputy.** Cross-account vendor: require `"StringEquals": {"sts:ExternalId": "<unique>"}` in the trust policy. AWS service as principal: add `aws:SourceArn` or `aws:SourceAccount` (or `SourceOrgID`/`SourceOrgPaths`).

**GitHub Actions to AWS (OIDC), no stored keys.**
- IAM OIDC provider: URL `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`. URL: https, no port, unique per account.
- Trust policy: `Principal.Federated` = provider ARN; `Action` `sts:AssumeRoleWithWebIdentity`; `StringEquals` on `...:aud` and `...:sub`. (Lesson sample is GitHub's page sample with placeholders changed; the `Federated` ARN form is confirmed there.)
- `sub`: `repo:ORG/REPO:ref:refs/heads/BRANCH` or `repo:ORG/REPO:environment:NAME`. `repo:ORG/REPO:*` = any branch or environment (wide).
- No `sub` condition = any GitHub repo could assume the role.
- Repos created after July 15, 2026 (or opted in): immutable `sub` with IDs, `repo:octo-org@123456/octo-repo@456789:ref:...`. Name-only trust policy then fails: "Not authorized to perform sts:AssumeRoleWithWebIdentity".
- Workflow: `permissions: id-token: write` (+ `contents: read` for checkout); `aws-actions/configure-aws-credentials@v6` (README pin `v6.3.1`); inputs `role-to-assume`, `aws-region`; `role-duration-seconds` default 3600, range 900 to 43200. Avoid `ForAllValues:` in Allow. No custom OIDC claims on AWS.

**Secrets and keys.**
- Secrets Manager: rotation, API keys; encrypted with `aws/secretsmanager` (free) or your KMS key; pay per use.
- Parameter Store: `String`, `StringList`, `SecureString`; standard 4 KB, 10,000 params, free; advanced 8 KB, 100,000, charged; no rollback. Page recommends Secrets Manager for API keys. Limit role to a path like `/myapp/prod/*`.
- KMS: customer managed (fee, you control), AWS managed (`aws/service`, rotated yearly, no policy change), AWS owned (invisible). Alias `alias/name`; `aws/` reserved.

**CloudTrail.** Event history: 90 days of management events, per Region, free to view. Lake: up to 3,653 days, charged. Trails: to S3. `aws cloudtrail lookup-events --lookup-attributes AttributeKey=Username,AttributeValue=<role-session-name>` (swap untested). One attribute per call; keys `EventId`, `EventName`, `ReadOnly`, `Username`, `ResourceType`, `ResourceName`, `EventSource`, `AccessKeyId`; 50 per page; 2 requests per second.

**Accounts.** Organizations: OUs, SCPs/RCPs, one bill; multi-account is best practice. IAM Identity Center: organization instance (best practice, manages accounts) vs account instance; permission sets. A budget in an account that leaves the Organization tracks only from then on, no notification. `aws configure sso` keeps the old SSO name.

**AZs and Regions for models.** AZ code = Region + letter; AZ ID (`use2-az1`) is the same place in every account. `aws ec2 describe-availability-zones --filters Name=zone-type,Values=availability-zone --region us-east-2 --query "AvailabilityZones[].{ZoneName:ZoneName,ZoneId:ZoneId}"`. Bedrock inference profiles: Geographic (data stays in US/EU/APAC; advised for residency) vs Global (any commercial Region, SCP must allow `"aws:RequestedRegion": "unspecified"`, about 10% savings). Logged in CloudTrail in source Region (`additionalEventData.inferenceRegion`). No Provisioned Throughput with profiles.

**Cost tools.**
- `budget.json` minimal (assembled, untested): `BudgetName`, `BudgetLimit` {`Amount` "10", `Unit` "USD"} (strings), `BudgetType` `COST`, `TimeUnit` `MONTHLY`. Required: `BudgetName`, `TimeUnit`, `BudgetType`; `BudgetLimit` for cost/usage. Use `FilterExpression`+`Metrics` or `CostFilters`+`CostTypes`, not both. `BudgetName` may not contain `:` or `\`.
- Alerts: up to 10 emails and 1 SNS topic per alert; actual alerts once per budget per period; forecast needs about 5 weeks of data; SNS needs publish permission and a confirmed subscription.
- Budget actions: two managed policies; stop-instance on an Auto Scaling group is undone unless a second action removes permissions.
- Cost Anomaly Detection: ML, email or SNS, runs about 3 times a day, up to 24 h delay, new service needs 10 days history.
- Cost allocation tags: activate in the Billing console (management or standalone account); up to 24 h to appear; no sensitive data in tags.
- Refresh speed: Budgets page says up to 3 times a day; best-practices page says at least once a day. Plan for hours of lag.

**Other clouds.** Azure: managed identity (system-assigned or user-assigned) + RBAC, no extra cost; budgets evaluated every 24 h on data that is typically 8 to 24 h old, "consumption isn't stopped"; Owner creates/modifies/deletes budgets, Contributor and Cost Management contributor manage their own, Reader and Cost Management reader view. Google: service account + IAM roles, Workload Identity Federation; budget alerts do not cap spend, need `billing.budgets.create`.

**Not verified:** whether Budgets is free; a tag-removal command for OIDC providers; `cloudtrail:LookupEvents` action name; Bedrock Region and model lists.

## 9. Links

- IAM security best practices: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
- IAM roles: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
- Managing costs with AWS Budgets: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
