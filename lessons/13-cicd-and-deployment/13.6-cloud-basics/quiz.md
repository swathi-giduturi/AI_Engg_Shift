# 13.6 Quiz: cloud basics for agent engineers

10 questions, easy to hard. Answer on paper first. Answers are at the end. (Questions 11 to 16 were added 2026-11, deepening, and are harder.)

**1.** What should you use for everyday work in a new AWS account instead of the root user, and name two rules for the root user itself.

**2.** An IAM role has two policies. What question does each answer?

**3.** You create a role and attach nothing but the trust policy. The service assumes it and sends `s3:GetObject`. What is the result, and which rule gives it?

**4.** A policy has an `Allow` for `s3:*Object` on `arn:aws:s3:::bucket-name/*` and a `Deny` for `s3:DeleteObject` on the same resource. What is the decision for a delete, and does the order of the two statements matter?

**5.** Which resource ARN does `s3:ListBucket` need for a bucket called `bucket-name`, and which does `s3:GetObject` need?

**6.** Which of these does `"Action": "s3:*Object"` allow: `s3:GetObject`, `s3:DeleteObject`, `s3:ListBucket`?

**7.** A budget is 200 USD with an actual-spend notification at `Threshold` 80 and `ThresholdType` `PERCENTAGE`. At what amount does it notify? A colleague says the budget means you cannot spend more than 200. What is wrong with that?

**8.** Name the two budget alert types and say when each fires. Why would you set both?

**9.** An identity-based policy allows `s3:GetObject` on a bucket. The role also has a permissions boundary that lists only `s3:ListBucket`. What is the result for `s3:GetObject`, and does the boundary grant `s3:ListBucket` by itself?

**10.** Your service runs on EC2 with a role attached, but its requests act as a different identity that has access keys in `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Explain why this can happen, and give two fixes (one about the credentials, one about how you would investigate).

---

## Added 2026-11, deepening: questions 11 to 16

**11.** A role's trust policy for GitHub OIDC has a `StringEquals` on `token.actions.githubusercontent.com:aud` only. A workflow in a stranger's repository asks for a token and calls the role. What happens, and what single change fixes it? Separately: your own workflow fails before it calls AWS and the logs show no token. Which workflow line is probably missing, and what does it not grant?

**12.** For each condition, say whether it is true or false when the key is absent from the request: (a) `StringEquals`, (b) `StringNotLike`, (c) `StringLikeIfExists`, (d) `"Null": {"aws:TokenIssueTime": "false"}`. Then: `"StringNotEquals": {"aws:RequestTag/env": ["dev","test"]}` and the request has `env=test`. True or false, and why?

**13.** What is the difference between `arn:aws:iam::123456789012:role/S3Access` and `arn:aws:sts::123456789012:assumed-role/S3Access/job-42`? Which one do you give to `--policy-source-arn`, and which one appears in logs? A leaked key starts with `ASIA`. How bad is that compared with `AKIA`, and why? What does the policy ARN `arn:aws:sqs` mean?

**14.** You want to know what a role did three days ago, and then four months ago. Which tool answers each, and what are the limits of `aws cloudtrail lookup-events` (window, event types, Regions, attributes per call, request rate)?

**15.** Your 10 USD budget alert is set, yet a runaway job spent far more over a weekend before anyone noticed. Give two reasons the budget did not help, and name one AWS tool that finds unusual spend and one setting you must do before a new cost allocation tag appears in Cost Explorer.

**16.** A trust policy for a third-party vendor names the vendor's account and nothing else. What attack is possible, what is the name of the problem, and what exact condition closes it? Where do you add the `aws:SourceArn` or `aws:SourceAccount` condition instead, and in which kind of policy?

---

## Answers

**1.** Create an administrative user and use it, then create other identities from it. Root rules (any two): strong unique password (8 to 128 characters); turn on MFA (register within 14 days of the first console sign-in attempt); do not create access keys for root; use a group email address.

**2.** The trust policy answers "who may assume this role?" The permissions policy answers "what may the role do once assumed?"

**3.** `implicitDeny`. By default all requests are implicitly denied, and nothing explicitly allows the action. The trust policy grants no data access.

**4.** `explicitDeny`. An explicit deny overrides an explicit allow. Order does not matter: the rule is that any matching explicit deny wins, wherever it sits in the policy.

**5.** `s3:ListBucket` needs the bucket ARN, `arn:aws:s3:::bucket-name`. `s3:GetObject` needs the object ARN ending in `/*`, `arn:aws:s3:::bucket-name/*`. This is the content team's reading of the AWS sample policy, which uses these two Resource ARNs. The page does not state the rule in words.

**6.** `s3:GetObject` and `s3:DeleteObject` yes. `s3:ListBucket` no, because its name does not end in "Object".

**7.** It notifies above 160 USD (80 percent of 200). A budget alert is a warning, not a cap. Budget data is updated up to three times a day, so a notification can arrive hours after the charge and you can exceed the threshold, or the budget, before you are told.

**8.** Actual fires after the cost has accrued. Forecasted fires before it accrues, based on a forecast. Forecasted warns early and actual confirms. With both you get an early warning and a confirmation.

**9.** `implicitDeny`. A boundary and an identity-based policy give only the intersection, so the action must be allowed by both. A boundary does not grant permissions on its own, so it does not grant `s3:ListBucket` either.

**10.** The SDK credential provider chain stops at the first valid credentials, and access keys in environment variables are one source in that chain, alongside IMDS (the EC2 instance profile). The first valid credentials found are the ones used, so stray environment keys can take effect, depending on the order of the chain. This quiz does not state that order: check it on the credentials page in `resources.md`. Settings in code also override environment variables and shared files. Fixes: remove the keys from the environment so the role's temporary credentials are found (a service on AWS compute should use a role, not keys); and investigate by selecting the profile you intend (`--profile`, or `AWS_PROFILE`) and setting `--region` explicitly while you debug (`--region` overrides config and environment settings). No verified command for showing the active identity is given in `resources.md`, so look one up in the current AWS CLI docs.

**11.** The stranger's token has the audience `sts.amazonaws.com` too, so the `aud` condition passes and the stranger can assume the role: "any GitHub user or repository could potentially assume the role". Fix: add a `StringEquals` on `token.actions.githubusercontent.com:sub` for your repo and branch (or environment), for example `repo:octo-org/octo-repo:ref:refs/heads/main`. For the second part, the workflow lacks `permissions: id-token: write` (add `contents: read` too if you use `actions/checkout`). That line only lets the job request the token. It grants no access to any resource: the role's permissions policy decides that.

**12.** (a) false. (b) true: negated operators are true when the key is absent. (c) true: `...IfExists` is true when the key is absent. (d) false: `Null` with `"false"` means the key must exist, and it does not. The `StringNotEquals` example is false: under a negated operator several values act as NOR, so none of them may match, and `test` matches one. (With `env=prod` it would be true.)

**13.** The first is the role, the thing policies attach to. The second is a running role session. Its last part is the session name. Use the role ARN for `--policy-source-arn`. Logs and CloudTrail show the session (type `AssumedRole`, with the issuer set to the role), which is why you name sessions on purpose and search by session name. `ASIA` is a temporary (STS) key, so it expires. `AKIA` is a long-term key and does not expire by itself, so a leaked `AKIA` key is much worse until you delete it. `arn:aws:sqs` has fewer than six fields, so in an identity-based policy it is auto-completed to `arn:aws:sqs:*:*:*`, every queue in every Region and account. A short ARN can grant far more than you meant.

**14.** Three days ago: CloudTrail Event history (past 90 days of management events in a Region, free to view, automatic), or `lookup-events`. Four months ago: Event history is too short. You need a trail that delivers to S3 (one copy of management events to S3 is free, storage is charged) or CloudTrail Lake (up to 3,653 days with the extendable option, charged), and only if it was already set up. `lookup-events` limits: last 90 days, management events or Insights events, one Region per call (pass `--region`), one `--lookup-attributes` item per call, 50 results per call with a `NextToken`, and two requests per second per account per Region.

**15.** Any two of: a budget alert is a warning, not a cap; budget data is updated up to three times a day (the best-practices page says at least once a day), so the alert lags by hours; an actual alert fires only after the cost has accrued; forecast alerts need about 5 weeks of usage data, so a new account may get none; an actual alert is sent once per budget per period. Tool for unusual spend: Cost Anomaly Detection (machine-learning monitors, alerts by email or SNS, root causes by service, account, Region or usage type; it can lag up to 24 hours). For tags: activate the tag in the Billing and Cost Management console (from the management or standalone account); then allow up to 24 hours. Also add limits inside the program (turn and retry caps) because an alert cannot stop a loop that is already running.

**16.** The confused deputy problem: another customer of the vendor, who has no permission on your role, can give the vendor your role ARN and make the more privileged vendor act on it. Fix: require an ExternalId that the vendor gives you, with `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` (`12345` is AWS's example; use the unique value). For a cross-service case, where an AWS service principal such as CloudTrail is granted access, add one of `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID` or `aws:SourceOrgPaths` to the **resource policy** that grants the service access (AWS's example is a bucket policy for `cloudtrail.amazonaws.com` with `"StringEquals": {"aws:SourceAccount": "111122223333"}`).
