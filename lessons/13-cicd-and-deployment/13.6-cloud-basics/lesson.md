# 13.6 Cloud basics for agent engineers: accounts, identity and access, regions, spending alerts

**Outcome:** you can set up a least-privilege identity for a service and a spending alert, and explain what each permission allows.

**Maturity:** the practice in this lesson is **Established**. IAM roles, least privilege, regions and budget alerts are long-standing, stable cloud practice. Three details change often, so re-check them each time: the console screens, the Free Tier plan terms, and CLI minor versions. (Maturity as stated in this topic's `resources.md`.) (Added 2026-11, deepening: OIDC federation from CI is **Established** in practice, but its details move fast, for example the July 2026 immutable `sub` change in section 3.13. Bedrock cross-Region inference profiles in section 3.17 are newer: treat them as **Emerging**.)

**Cloud used:** AWS (Amazon Web Services). Topic 15.1 uses Amazon Bedrock, so AWS keeps the names consistent. The same ideas exist on other clouds. (Updated 2026-11, deepening: the brief now also has one identity page and one budget page each for Azure and Google Cloud. Section 3.19 uses them. Their role models, policy languages and CLI commands were not researched.)

**Cost and account note:** the hands-on parts need an AWS account. Use your own personal account, never a shared or work account, and approve each action yourself. The brief could not verify whether AWS Budgets itself is charged. There is a no-account route: you can write and review the policy files offline. The commands `simulate-principal-policy` and `create-budget` need an account.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." A pipeline that touches cloud resources needs an identity to act as. This lesson teaches how to give it one that can do its job and nothing more.
- **P5** — "Experience with Claude via Amazon Bedrock or Google Cloud Vertex AI." Both are cloud services. Before you can call Claude through one, you need an account, an identity with permission, and a region. Topic 15.1 reuses the least-privilege pattern from this lesson for Bedrock. (Team advice in the brief.)

**In real systems**

An agent service is a program that runs without a person watching it. Whatever its cloud identity is allowed to do, the agent can do, and so can anyone who steals its credentials. A cloud account also bills by use, and a program that loops can spend money while you sleep. So two habits come first: a narrow identity, and a spending alert.

This lesson is used directly by 13.7 (deploying an agent service) and 15.1 (Claude on Bedrock).

---

## 2. Prerequisites

You need one earlier topic.

- **1.6 Environment variables and secrets.** You must know what a secret is, why it must never be in code, logs or error text, what an environment variable is, and what it means to rotate a key. This lesson builds on those habits: cloud access keys are secrets, and two of them are read from environment variables.

You also need to read JSON. The policy files in this lesson are JSON documents. If JSON syntax is new to you, read topic 1.3 first. (1.3 is a prerequisite of 1.5, which is a prerequisite of 1.6.)

Nothing else is assumed. You do not need earlier cloud experience.

---

## 3. Concept in plain English

We take one idea at a time.

A note on names. The AWS pages in the brief use several product names without defining them. The short glosses below are the content team's plain-English wording, not quotes from those pages.

| Name | Gloss (content team's wording) |
|---|---|
| Cloud | Computers and services you rent from a provider and reach over the internet. |
| IAM | The AWS service that manages identities and their permissions. |
| S3, bucket, object | S3 is the AWS file storage service. A bucket is a named container in it. An object is one stored file. |
| EC2, Lambda | Two AWS services that run your code. The docs call this kind of service "compute". |
| STS | The AWS service that hands out temporary credentials. |
| MFA | Multi-factor authentication: a second proof of identity besides the password. |
| ARN | The full, unique name of one AWS resource, such as `arn:aws:s3:::bucket-name`. |
| CLI | Command-line interface: the `aws` program you run in a terminal. |
| SDK | A library that lets your code call AWS. |
| SNS | Amazon Simple Notification Service: an AWS message channel that can pass alerts to people or programs. |
| IAM Identity Center | An AWS sign-in service for people. It gives them temporary credentials instead of long-term keys. |
| SAML 2.0, OIDC | Two standards that let an outside login system (an identity provider) prove who a user is to AWS. |
| X.509 certificate | A digital certificate that proves an identity. Used in section 6 for IAM Roles Anywhere. |
| JWT | A signed token from an identity provider. |
| Instance profile | The holder that passes a role to an EC2 machine so the machine can use it. |
| AWS Organizations | An AWS service that groups many accounts under one owner. |
| SCP, RCP | Limits set at the organisation level on what accounts may do. They only limit; they grant nothing. |
| Container provider, process provider | Two places the SDK can look for credentials: from a container's setup, or from a program it runs. If you do not know them, skip them in step 4. |
| Management event (added 2026-11, deepening) | A CloudTrail record of a control action on your account, such as creating a role or a budget. Used in 3.15. |
| Data event (added 2026-11, deepening) | A CloudTrail record of activity on the data inside a resource, such as an S3 object read. The brief's CloudTrail page names S3 data events (see the December 2026 notice in 3.15); `lookup-events` covers management and Insights events only, so data events do not show up there. |
| Insights event (added 2026-11, deepening) | A third kind of CloudTrail event that `lookup-events` can return. The brief names it but does not define it; treat the meaning as not verified here. |
| CloudWatch Logs, EventBridge (added 2026-11, deepening) | Two other AWS services. A CloudTrail trail can optionally send events to them. The brief does not define them; all you need here is that they are optional extra destinations. |
| Cost Explorer (added 2026-11, deepening) | The AWS cost reporting tool. Cost Anomaly Detection reads its data, and activated cost allocation tags show up in it (3.18). |
| JWKS (added 2026-11, deepening) | A published set of public keys. AWS uses the identity provider's set to check that a JWT's signature is genuine. Used in 3.13. |
| `azp` (added 2026-11, deepening) | A claim (a named field) that can appear inside a JWT. If it is present, STS uses it as the audience (`aud`) instead. Used in 3.13. |
| HSM (added 2026-11, deepening) | Hardware security module: tamper-resistant hardware that holds keys. In 3.14, KMS-encrypted data can only be decrypted on one, through a KMS call. |
| Provisioned Throughput (added 2026-11, deepening) | A Bedrock option to reserve model capacity. The brief says only that it is not supported with inference profiles (3.17). |
| Azure RBAC (added 2026-11, deepening) | Azure's role-based access control: you give an identity a role, and the role carries the permissions. The Azure equivalent of attaching a permissions policy (3.19). |
| Pub/Sub (added 2026-11, deepening) | Google Cloud's messaging service. Google budget alerts can be sent to it, much as AWS alerts can go to SNS (3.19). |

### 3.1 The account and the root user

An **AWS account** is the container for everything you create and everything you are billed for.

A new account starts with a **root user**. AWS describes it as "a default set of credentials with complete access to all AWS resources in your account." AWS strongly recommends that you do not use it, except for the few tasks that require root credentials. ([root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html))

The rules for the root user: ([root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html))

- Use a strong, unique password (8 to 128 characters).
- Turn on MFA. Up to eight MFA devices can be registered. MFA must be registered within 14 days of the first console sign-in attempt.
- Do not create access keys for root.
- Use a group email address.

Instead of root, create an **administrative user** for everyday tasks. Then create other identities from that user. ([root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html))

### 3.2 Credentials: long-term and temporary

A **credential** is the proof an identity shows to AWS. It is a secret, in the sense you learned in 1.6.

There are two kinds.

- **Long-term credentials** do not expire by themselves. A password is one. An **access key** is another: a pair of values your code sends, named `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` when they are set as environment variables. ([credentials](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html))
- **Temporary credentials** expire. You get them by assuming a role (next section). ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

An **IAM user** is an identity that has long-term credentials. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

### 3.3 The IAM role

An **IAM role** is an identity with specific permissions that "is intended to be assumable by anyone who needs it". It has no long-term credentials: no password and no access keys. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

To **assume** a role means to ask AWS to let you act as that role for a while. If AWS agrees, you receive temporary security credentials for the **role session**. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

A **principal** is whoever is asking. A role can be assumed by: ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

- an IAM user, in the same account or another account;
- IAM roles in the same account;
- a **service principal**, which is an AWS service such as EC2 or Lambda acting for you;
- external users from a SAML 2.0 or OIDC identity provider.

A **workload** is a program that runs by itself, such as your agent service. AWS best practice is that workloads use IAM roles, so that they get temporary credentials. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

A role used by a service is called a **service role** in this lesson. That is the "least-privilege identity for a service" in the outcome.

### 3.4 A role has two policies

A **policy** is a JSON document that states permissions. A role has two. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

| Policy | Question it answers | Notes |
|---|---|---|
| **Trust policy** | Who may assume this role? | It defines "the principals that you trust to assume the role". It is required. It is a resource-based policy attached to the role. |
| **Permissions policy** | What may the role do once assumed? | It defines "what actions and resources the role can use". |

Keep the two questions apart. Mixing them up is the most common beginner error (see section 8).

### 3.5 Reading a policy

A policy is built from named elements. The reference page lists these: `Version`, `Id`, `Statement`, `Sid`, `Effect`, `Principal`, `NotPrincipal`, `Action`, `NotAction`, `Resource`, `NotResource`, `Condition`. The order of elements does not matter. ([policy elements](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html))

The reference page gives only the list. The descriptions below are the content team's reading of the two sample policies in section 5, not text from that page.

- `Version` — the version of the policy language. Every sample in the brief uses `2012-10-17`.
- `Statement` — one rule, or a list of rules.
- `Sid` — a label you give a statement, so that people can tell statements apart.
- `Effect` — whether the statement allows or denies.
- `Principal` — who the statement is about. It appears in the trust policy.
- `Action` — what operation, written as `service:Operation`, for example `s3:ListBucket`.
- `Resource` — which resource, written as an ARN.
- `Condition` — extra conditions that must hold. The samples in section 5 Parts 1 to 6 do not use it. Section 3.11 explains it, and Parts 7 and 9 use it.

One rule about pairs: `Action` and `NotAction` cannot both be in one statement. The same holds for `Principal` and `NotPrincipal`, and for `Resource` and `NotResource`. ([policy elements](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html))

### 3.6 How AWS decides: three rules

Every request is checked. Three rules decide the result. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))

1. "By default, all requests are implicitly denied" (except for the root user). This is an **implicit deny**: nothing said yes.
2. A request must be **explicitly allowed** by a statement.
3. "An explicit deny overrides an explicit allow." An **explicit deny** is a statement that says no.

So a brand new role can do nothing. You add only what the job needs.

### 3.7 Least privilege

**Least privilege** means to "grant only the permissions required to perform a task". You do it by defining actions, on specific resources, under specific conditions. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

Three facts help in practice. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

- You may start broad and narrow the permissions as the use case matures.
- **AWS managed policies** are ready-made policies written by AWS. They are a start, but they "might not grant least-privilege permissions for your specific use cases". The docs recommend **customer managed policies**, written by you for your use case.
- **IAM Access Analyzer** can generate a fine-grained policy from CloudTrail access activity (the record of what an identity actually did). It also validates policies with "more than 100 policy checks".

### 3.8 Regions

A **Region** is a location you choose for your resources. Pick one that has the services and features you need and is close to your users. Service availability varies by Region. ([regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html))

Each Region has a code. ([regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html))

| Code | Place |
|---|---|
| `us-east-1` | N. Virginia |
| `us-east-2` | Ohio |
| `us-west-2` | Oregon |
| `eu-west-1` | Ireland |
| `eu-central-1` | Frankfurt |
| `ap-southeast-1` | Singapore |
| `ap-south-1` | Mumbai |

The page says there are currently 34 Regions. Regions introduced after March 20, 2019 must be enabled before use. Earlier ones are enabled by default. ([regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html))

### 3.9 Spending alerts

**AWS Budgets** tracks your cost and usage. It sends optional notifications when you exceed, or are forecasted to exceed, the amount you budgeted. An alert can go to an email address, to an Amazon SNS topic (an AWS message channel; content team's gloss), or to both. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))

There are two alert types. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))

- **Actual** — fires after the cost has accrued.
- **Forecasted** — fires before the cost has accrued, based on a forecast.

The most important fact in this section: **a budget alert is a warning, not a spending cap.** Budget data is "updated up to three times a day", typically 8 to 12 hours apart. There can be a delay between a charge and the notification, so "you might incur additional costs ... that exceed your budget notification threshold" before you are told. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))

### 3.10 ARN formats and how to read a role ARN (added 2026-11, deepening)

Earlier we said an ARN is the full, unique name of a resource. It has a general form: `arn:partition:service:region:account:resource`. ([identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html))

Examples from the identifiers page. ([identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html))

| Thing | ARN |
|---|---|
| IAM role | `arn:aws:iam::123456789012:role/S3Access` |
| IAM role with a path | `role/service-role/QuickSightAction` (the optional path is part of the name) |
| A running role session | `arn:aws:sts::123456789012:assumed-role/Accounting-Role/Mary` |
| OIDC provider | `arn:aws:iam::123456789012:oidc-provider/server.example.org` |
| Account root | `arn:aws:iam::123456789012:root` |

- The region field is blank for IAM, because IAM is global. The account field is your 12-digit account ID.
- A role and a role **session** have different ARNs. The role is `...:role/NAME`. The session is `arn:aws:sts::...:assumed-role/NAME/SESSION-NAME`. Policies attach to the role. Logs show the session.
- So the `<role-arn>` for `--policy-source-arn` in section 5 has the form `arn:aws:iam::<your-account-id>:role/agent-notes-role`.
- Unique ID prefixes: `AROA` is a role, `AIDA` is a user, `AKIA` is a long-term access key, `ASIA` is a temporary (STS) access key. If a leaked key starts with `AKIA`, it is long-term and does not expire. ([identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html))
- In an identity-based policy, an ARN with fewer than six fields is auto-completed with `*`. `arn:aws:sqs` equals `arn:aws:sqs:*:*:*`. So a short ARN can grant far more than you meant. ([identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html))

### 3.11 The Condition element (added 2026-11, deepening)

Section 3.5 said `Condition` holds extra conditions. Here is how it works. `Condition` is optional. Its shape is: ([condition element](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html))

```text
"Condition": { "condition-operator": { "condition-key": "condition-value" }}
```

- A **condition key** is a fact about the request, such as who is calling or from where. Global keys start with `aws:`. Service keys use the service prefix, for example `ec2:InstanceType` and `s3:prefix`. Key names are not case-sensitive. Whether the value is case-sensitive depends on the operator: `StringEquals` is, `StringEqualsIgnoreCase` is not. ([condition element](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html))
- A **condition operator** says how to compare. Families: String (`StringEquals`, `StringNotEquals`, `StringEqualsIgnoreCase`, `StringLike`, `StringNotLike`), Numeric (`NumericLessThanEquals` and others), Date (`DateGreaterThan` and others), `Bool`, `BinaryEquals`, IP (`IpAddress`, `NotIpAddress`), ARN (`ArnEquals`, `ArnLike`; they behave identically), the `...IfExists` forms, and `Null`. `StringLike` supports `*` and `?`. ([operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html))
- Example keys from the pages: `aws:SourceIp` (not reliable when a service calls on your behalf), `aws:MultiFactorAuthAge`, `aws:TokenIssueTime` (present only with temporary credentials), `aws:PrincipalTag/job-category`, `aws:RequestTag/environment`, `aws:TagKeys`, `aws:SecureTransport`, `aws:username`, `aws:PrincipalArn`, `sts:ExternalId`, `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID`, `aws:SourceOrgPaths`. ([operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html), [confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

**How several conditions combine.** ([condition logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-logic-multiple-context-keys-or-values.html))

| Written as | Logic |
|---|---|
| Several operators in one `Condition` | AND |
| Several keys under one operator | AND |
| Several values for one key | OR |
| Several values under a negated operator (for example `StringNotEquals`) | NOR (none may match) |

All keys must be true before the statement's `Effect` applies.

**What happens when a key is missing from the request.** This is where most Condition bugs live. ([operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html), [condition element](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html))

- If the key is absent, the condition is **false**. The exception is negated operators such as `StringNotLike` and `ArnNotLike`, which are **true** when the key is absent.
- `...IfExists` (for example `StringLikeIfExists`) is true when the key is absent.
- `Null` tests whether a key exists. `"Null":{"aws:TokenIssueTime":"false"}` means the key must exist, which means the caller used temporary credentials.
- `ForAllValues:` returns true when the key is missing or empty. Add the `Null` operator with `false` to stop that.

**A worked reading.** Take a trust statement with `"StringEquals": {"sts:ExternalId": "12345"}`. One operator, one key, one value. The caller must present exactly `12345` (case-sensitive, because `StringEquals` is). If the caller sends no ExternalId, the key is absent, so the condition is false and the assume-role request is refused.

### 3.12 The confused deputy problem (added 2026-11, deepening)

A **confused deputy** is "an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action." ([confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

Two fixes, depending on who the deputy is. ([confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

- **Cross-account (a third-party vendor assumes your role).** The vendor gives you a unique `ExternalId`. Your role's trust policy requires it: `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` (`12345` is AWS's example value).
- **Cross-service (an AWS service acts on your resource).** In a resource policy that grants an AWS service principal access, add one of `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID` or `aws:SourceOrgPaths`.

AWS's example for CloudTrail writing to a bucket: the bucket policy grants `cloudtrail.amazonaws.com` `s3:GetBucketAcl` and `s3:PutObject`, but only with `"StringEquals": {"aws:SourceAccount": "111122223333"}`. ([confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

**For an agent builder (team advice, not from the docs):** if a third-party agent platform asks for your role ARN, insist on an `ExternalId` condition.

### 3.13 Federation: letting CI assume a role with no stored keys (added 2026-11, deepening)

STS has a call, `AssumeRoleWithWebIdentity`, that swaps a JWT for temporary credentials (section 6 lists it with the other outside-AWS routes). The common case is GitHub Actions. GitHub signs a short-lived JWT for each workflow run (OIDC). AWS checks it and hands back temporary credentials. No AWS key is stored in GitHub.

Setup has three parts. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))

1. **An IAM OIDC identity provider** with Provider URL `https://token.actions.githubusercontent.com` and audience `sts.amazonaws.com` (when you use the official action).
2. **A role** whose trust policy has a `Condition` using `StringEquals` on `token.actions.githubusercontent.com:aud` (`sts.amazonaws.com`) and `token.actions.githubusercontent.com:sub` (the allowed repo and branch).
3. **A workflow** with `permissions: id-token: write`. This lets the workflow request the JWT. It does not grant write access to any resource. `contents: read` is also needed for `actions/checkout`.

**The `sub` claim** says which repo and branch or environment the token is for. Formats: ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))

- Branch: `repo:ORG/REPO:ref:refs/heads/BRANCH`
- Environment: `repo:ORG-NAME/REPO-NAME:environment:ENVIRONMENT-NAME`
- A `StringLike` with `repo:octo-org/octo-repo:*` allows any branch, pull-request merge branch or environment in that repo.

**Why the condition is the most important line.** AWS recommends evaluating `sub` in any trust policy that trusts GitHub's provider. At least one condition must be defined so untrusted repositories cannot get tokens. Without one, "any GitHub user or repository could potentially assume the role". AWS does not support custom OIDC claims. The `event_name` claim says which kind of event started the workflow run. Dependabot update jobs have an `event_name` of `dynamic`, and they request tokens too. The GitHub page's advice: if your provider supports `event_name` conditions, allow only the event names your workflows expect. Note that AWS does not support custom OIDC claims, so check whether a condition on `event_name` is possible in your trust policy before relying on it; this lesson did not verify that for AWS. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials))

**Immutable `sub` (a July 2026 change).** Repos created after July 15, 2026, or that opted in, include numeric owner and repo IDs, for example `repo:octo-org@123456/octo-repo@456789:ref:refs/heads/octo-branch`. It is not available on GitHub Enterprise Server. The two pages differ on the boundary day (the GitHub page says "after July 15, 2026", the action README says "on or after 15 July 2026"), so check your repo's actual `sub`. If the trust policy still uses the name-only form, the README says the workflow fails with "Not authorized to perform sts:AssumeRoleWithWebIdentity". Update the condition to the immutable form. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials))

**The IAM OIDC provider rules.** The URL must start with `https://`, is case-sensitive, has no port number, and is unique per account. The token's `aud` must match the Audience set on the provider. A provider needs at least one audience (maximum 100). If the token has `azp`, STS uses `azp` as the `aud`. CLI: `aws iam create-open-id-connect-provider` and `list-open-id-connect-providers`. AWS trusts its own CA library to verify the JWKS TLS certificate, and falls back to thumbprints only if the CA is not trusted. ([OIDC provider](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html))

**Action details.** `aws-actions/configure-aws-credentials` has current major tag `v6` (the README example pins `@v6.3.1`). Inputs: `role-to-assume` and `aws-region`. `role-duration-seconds` defaults to 3600 and accepts 900 to 43200. README warnings: avoid `ForAllValues:` in `Allow` statements (true when a claim is absent or misspelled), be careful with non-ephemeral runners and `pull_request_target`, and run `actions-oidc-debugger` only in private repos. GitHub's own page pins by commit SHA. ([configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials))

### 3.14 Secrets Manager, Parameter Store and KMS (added 2026-11, deepening)

Topic 1.6 said: keep secrets out of code. In AWS, secrets live in a secrets store and the role fetches them at run time.

- **Secrets Manager** "helps you manage, retrieve, and rotate database credentials, application credentials, OAuth tokens, API keys, and other secrets". You replace hard-coded credentials with a runtime call. It supports automatic rotation. Secrets are encrypted with the AWS managed key `aws/secretsmanager` (free) or your own KMS key (KMS rates apply). Pricing is pay per use, with no charge for secrets marked for deletion. Secrets Manager supports cost allocation tags per secret. The exact prices are on a pricing page that was not opened. ([Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html))
- **Parameter Store** (part of Systems Manager) has types `String`, `StringList` and `SecureString` (encrypted with KMS). For database credentials, API keys or tokens, the page recommends Secrets Manager over `SecureString`. Standard tier: no extra charge, 4 KB maximum value, 10,000 parameters per account and Region. Advanced tier: charged, 8 KB, 100,000. An update takes effect on the next read, with no gradual rollout or rollback. IAM can limit a role to a path such as `/myapp/prod/*`. ([Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html))
- **KMS** (Key Management Service) holds encryption keys. Key types: ([KMS concepts](https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html))

| Key type | Who controls it | Cost and rotation |
|---|---|---|
| Customer managed | You create and control it | Monthly fee plus usage; rotation optional |
| AWS managed (alias `aws/service-name`) | The service; you cannot change its policy | No monthly fee; rotated every year |
| AWS owned | A service account; you cannot see or audit it | No fees |

  - `DescribeKey` field `KeyManager` is `CUSTOMER` or `AWS`. Key ARN: `arn:partition:kms:region:account-id:key/key-id`. Alias format: `alias/alias-name`. The `aws/` alias prefix is reserved. ([KMS concepts](https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html))
  - The KMS key wraps **data keys**. A data key is generated under a KMS key and returned encrypted, in plaintext, or both. Objects encrypted under a KMS key can be decrypted only on an HSM through a KMS call. Use of customer managed and AWS managed keys is auditable in CloudTrail. ([KMS concepts](https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html))

**Agent-specific team advice (not from the docs):** never put an LLM provider API key in Parameter Store as plain `String`. Use Secrets Manager or `SecureString`, and limit the role to that one path or secret ARN. Not opened: the Secrets Manager `get-secret-value` CLI page, KMS key policy defaults and KMS grants.

### 3.15 CloudTrail: auditing what the service identity did (added 2026-11, deepening)

**CloudTrail** records actions by "a user, role, or an AWS service" as events, including Console, CLI and SDK calls. Three ways to keep them: ([CloudTrail guide](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html))

| Way | What it is |
|---|---|
| Event history | A searchable, immutable record of the past 90 days of management events in a Region. Automatic on account creation. No charge to view. |
| CloudTrail Lake | Event data stores, up to 3,653 days with the one-year extendable option. Charged. |
| Trails | Deliver to S3, optionally to CloudWatch Logs and EventBridge. One copy of management events to S3 is free; S3 storage charges apply. |

A role session shows in an event as `userIdentity.type` `AssumedRole`, with the `arn:aws:sts::...:assumed-role/my-role/my-session-name` ARN and `sessionContext.sessionIssuer.arn` set to the role. So the **role session name** is what you search by as `Username`. ([lookup-events](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html))

`aws cloudtrail lookup-events` looks up management events or Insights events in one Region from the last 90 days. `--lookup-attributes` takes a single item `AttributeKey=...,AttributeValue=...`. Valid keys: `EventId`, `EventName`, `ReadOnly`, `Username`, `ResourceType`, `ResourceName`, `EventSource`, `AccessKeyId`. It returns up to 50 results per call with a `NextToken`. "The rate of lookup requests is limited to two per second, per account, per Region." ([lookup-events](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html))

Bedrock cross-Region requests are logged in your source Region. Look for `additionalEventData.inferenceRegion`. ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))

CloudTrail notice: from December 21, 2026 two new S3 data event types (S3 Lifecycle and S3 authentication failure) may be delivered to trails that already log S3 data events, billed at data-event rates. ([CloudTrail guide](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html))

### 3.16 Many accounts, Organizations and IAM Identity Center (added 2026-11, deepening)

**AWS Organizations** lets you create accounts, group them into organizational units (OUs), apply policies (SCPs, RCPs, tag policies) and get one consolidated bill. The page says: "AWS accounts are natural boundaries for permission, security, costs, and workloads. Using a multi-account environment is a recommended best-practice." CloudTrail can be turned on across accounts, with a log that member accounts cannot turn off or modify. ([Organizations](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html))

**IAM Identity Center** connects workforce users to AWS accounts and managed applications through one point of federation, with a web "AWS access portal". ([Identity Center](https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html))

- Two instance types. The **organization instance** is best practice, is the only type that manages access to AWS accounts, and is deployed in the Organizations management account. The **account instance** is bound to one account, for isolated deployments of select AWS managed applications.
- **Permission sets** create permissions for job functions (such as admin) centrally. They are available only for organization instances.
- AWS Single Sign-On was renamed IAM Identity Center on July 26, 2022. The CLI command `aws configure sso` and the `sso` and `identitystore` namespaces keep the old names.

**A budget trap.** If a member account leaves an Organization, its AWS Budgets only track costs after it leaves, with no notification. ([budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))

Team advice (not a documented rule): use a separate AWS account for experiments, with its own budget. Identity Center and Organizations need an Organizations management account, so they are optional for the lab. Identity Center setup steps and Organizations account-creation steps were not opened.

### 3.17 Availability Zones, data residency and Region choice for model access (added 2026-11, deepening)

Each Region has at least three **Availability Zones** (AZs). An AZ code is the Region code plus a letter, for example `us-east-2a`. An **AZ ID** (for example `use2-az1`, `euw1-az1`) names the same physical location in every account. For accounts created before November 2025, in the oldest Regions, AZ codes are mapped independently per account. Accounts created from November 2025 get the same mapping. ([AZs](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html))

- List them with IDs: `aws ec2 describe-availability-zones --filters Name=zone-type,Values=availability-zone --region us-east-2 --query "AvailabilityZones[].{ZoneName:ZoneName,ZoneId:ZoneId}"`. Quote the `--query` in zsh. ([AZs](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html))
- AZ geography "can help you meet your regulatory, compliance, and operational requirements". A constrained AZ may block new zonal resources, so accounts can see different AZ counts. ([AZs](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html))

**Region choice for Claude on Bedrock (Emerging).** Bedrock cross-Region inference uses **inference profiles**. ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))

| Profile | Where requests may go | Notes |
|---|---|---|
| Geographic (US, EU, APAC) | Within that geography | Data stays in the geography. For SCPs, "Allow all destination Regions in profile". The page advises this one for data residency rules. |
| Global | Any supported commercial Region | An SCP must allow `"aws:RequestedRegion": "unspecified"`. "Approximately 10% savings". |

- No extra routing cost; price is by the Region you call from. Routing can reach Regions you have not enabled. Data stays on the AWS network and is encrypted in transit. Provisioned Throughput is not supported with inference profiles.
- The page says cross-Region inference does not require manual Region enablement. The opt-in rule from 3.8 still applies to direct calls.
- The page advises bounded retries and multi-Region or multi-model fallback to meet an availability target.
- Not opened: the "Supported Regions and models for inference profiles" page. So which model is in which Region, and whether the 10 percent figure holds for your model, is unverified. Topic 15.1 covers Bedrock.

### 3.18 Cost Anomaly Detection, cost allocation tags and per-service attribution (added 2026-11, deepening)

A budget tells you when a total crosses a line. Two more tools tell you what changed.

**Cost Anomaly Detection.** Machine-learning detection of unusual spend. Alerts go by email or SNS topic. Root causes are split across AWS service, AWS account, Region or usage type. Monitors can cover all services or specific member accounts, cost allocation tags or cost categories. ([anomaly detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html))

- It runs about three times a day on Cost Explorer data, with a delay of up to 24 hours. A new monitor can take 24 hours to start. A new service needs 10 days of history.
- It does not monitor AWS Marketplace products, except third-party foundation models on Bedrock. Use AWS Budgets for other Marketplace charges.

**Cost allocation tags.** A tag is a key and a value. Two kinds: AWS-generated (`aws:` prefix, for example `createdBy`) and user-defined (`user` prefix). Both must be activated separately in the Billing and Cost Management console before they show in Cost Explorer or the cost allocation report (CSV). "All tags can take up to 24 hours to appear." Only the management account (or a standalone account) can use the cost allocation tags manager. Do not put sensitive data in tags. Tag Editor creates and updates tags. ([cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html))

**Per-service attribution** in AWS therefore means two things: Cost Anomaly Detection root causes by service, and tags in Cost Explorer. Team advice: tag the lab role, secret and budget with the same tag (for example `project=agent-lab`) and activate it, so you see per-project cost after about 24 hours. The page also lists "Backfill cost allocation tags" and "Using IAM principal for cost allocation" (attributing cost to an IAM principal). Those two pages were not opened, so this lesson does not teach them.

**More budget details.** ([budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))

- Budget tags control access to budget resources. They do not support cost allocation.
- Each alert: up to 10 email addresses and one SNS topic. Actual alerts are sent once per budget per period. Forecast alerts can repeat. About 5 weeks of usage data are needed before forecast alerts fire. So a brand-new account may get no forecast alert at first.
- For SNS: the budget needs permission to publish to the topic, and you must accept the subscription.
- Budget actions need two managed policies: one so the user can pass a role to Budgets, and one so Budgets can run the action. A stop-instance action on an Auto Scaling group is undone by Auto Scaling unless a second action removes permissions.
- To create budgets in the console, a user needs to view billing information, create CloudWatch alarms and create SNS notifications.

**Two AWS pages disagree on refresh speed.** The Budgets page says data is "updated up to three times a day", typically 8 to 12 hours apart. The best-practices page says billing data is "updated at least once per day". The brief did not reconcile them. Plan for alerts that lag by hours.

### 3.19 The same ideas on Azure and Google Cloud (added 2026-11, deepening)

Only one identity page and one budget page per cloud were opened. Treat this as a map, not a tutorial. Topic 13.7 switches to Google Cloud.

| Idea | AWS | Azure | Google Cloud |
|---|---|---|---|
| Identity with no stored credential | IAM role | **Managed identity**: system-assigned (lives and dies with the resource) or user-assigned (a stand-alone, shareable resource). Permissions come from Azure RBAC role assignments. "Managed identities can be used at no extra cost." ([Azure](https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview)) | **Service account**, identified by an email address, attached to a resource, with IAM roles granted to it. Give it only the permissions it needs. ([Google](https://docs.cloud.google.com/iam/docs/service-account-overview)) |
| Outside workloads (CI) | OIDC / `AssumeRoleWithWebIdentity` | Workload Identity Federation | Workload Identity Federation: external workloads authenticate "without a key" |
| Long-lived keys | Access keys | not covered by the opened page | Service account keys work anywhere but are the least secure option per the fetched page; the page says to choose a more secure alternative whenever possible. The exact ranking wording was not confirmed. |
| Spending alert | AWS Budgets | Budgets: "Notifications are triggered when the budget thresholds are exceeded. Resources aren't affected, and your consumption isn't stopped." Cost and usage data is "typically available within 8-24 hours" and budgets are evaluated against it every 24 hours; emails normally within an hour of evaluation; up to five thresholds and five emails; limits 0.01% to 1000%; can call an action group. Roles per subscription, as the page states them: Owner can create, modify or delete budgets for a subscription. Contributor and Cost Management contributor can create, modify or delete their own budgets, and can change the amount of budgets others created. Reader and Cost Management reader can view budgets they have permission to. The page also says "To create and manage budgets, you must have contributor permission." ([Azure budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)) | "Setting an alerts-only budget doesn't automatically cap Google Cloud or Google Maps Platform usage or spending." Default thresholds 50%, 90%, 100%; email and Pub/Sub; creating needs `billing.budgets.create` (Billing Account Costs Manager or Administrator); first notification can take "several hours". ([Google budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets)) |

Compare the lags. Azure: data 8 to 24 hours old, then a check every 24 hours. AWS: budget data refreshed up to three times a day (3.9), and some AWS pages say once a day (3.18). In all three clouds, plan for alerts that arrive hours after the spend. ([Azure budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets), [AWS budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))

Azure and Google Cloud both state in words that a budget alert does not cap spending. For AWS, the opened page shows only that costs can pass the threshold before you are told. Not covered: the IAM role models, policy languages and CLI commands of Azure and Google Cloud.

---

## 4. Architecture and execution flow

### Diagram 1 — one request from an agent service

```mermaid
flowchart TD
    A["Agent service running on compute (for example EC2)"] -->|"asks to assume the role"| B{"Trust policy: is this principal trusted?"}
    B -->|"no"| X["Refused. No credentials."]
    B -->|"yes"| C["Temporary credentials for the role session"]
    C -->|"SDK finds them through the credential provider chain"| D["Request: action + resource, in one Region"]
    D --> E{"Any explicit Deny matches?"}
    E -->|"yes"| F["explicitDeny"]
    E -->|"no"| G{"Any explicit Allow matches?"}
    G -->|"yes"| H["allowed"]
    G -->|"no"| I["implicitDeny"]
```

The three results at the bottom use the same words as the policy simulator you meet in section 5. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))

### Diagram 2 — the spending alert

```text
Charges accrue --> Budget data refresh --> Compare with threshold --> Notification
                   (up to 3 times a day,     ACTUAL or FORECASTED      email and/or SNS
                    8 to 12 hours apart)

Nothing in this chain stops the spending. It only tells you.
```

Source for the timing and the alert types: [budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html).

### Step by step: the request

1. **The service starts on compute.** The role is attached to the compute it runs on. On compute such as EC2 or Lambda, AWS delivers the role's temporary credentials. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
2. **The trust policy is checked.** Only a principal named in the trust policy may assume the role. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))
3. **Temporary credentials exist for the role session.** No long-lived IAM user keys need to be distributed. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html), [best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
4. **The SDK finds the credentials.** It searches a list of places called the **credential provider chain**. The search stops at the first valid credentials. Sources in the chain include access keys in environment variables, IAM Identity Center, assume role, a container provider, a process provider, and IMDS (the EC2 instance profile). ([credentials](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html))
5. **The SDK renews them.** SDKs auto-renew expiring credentials. ([credentials](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html))
6. **The service sends a request** for one action on one resource, for example `s3:ListBucket` on `arn:aws:s3:::bucket-name`.
7. **AWS evaluates the request.** An explicit deny wins. Otherwise an explicit allow is needed. Otherwise the request is implicitly denied. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))

### A precedence rule in step 4

Settings given in code take precedence over environment variables and over the shared `config` and `credentials` files. ([credentials](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html)) In the CLI, the global option `--region` "overrides config/env settings", and `--profile` selects a named profile from your credential file. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html)) The CLI environment-variable page adds that a parameter on the command line overrides the matching environment variable or config profile, and that `--profile` overrides the `AWS_PROFILE` variable. ([CLI environment variables](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html))

This matters when a request runs as a different identity than you expected. The first valid credentials found are the ones used.

### How several policies combine

| Combination | Result |
|---|---|
| Identity-based policy plus resource-based policy, same account | The **union**: what either one allows. |
| Identity-based policy plus a permissions boundary | The **intersection**: only what both allow. |

Source: [evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html). An **identity-based policy** is attached to an identity such as a role. A **resource-based policy** is attached to a resource. (Content team's gloss.)

A **permissions boundary** sets the maximum permissions an identity-based policy can grant a role. It "does not grant permissions on its own". SCPs and RCPs, from AWS Organizations, are guardrails only and also grant nothing. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

### Diagram 3 — a CI job assumes a role through OIDC (added 2026-11, deepening)

```mermaid
sequenceDiagram
    participant W as GitHub Actions job
    participant G as GitHub OIDC provider
    participant S as AWS STS
    participant R as Role (trust + permissions policy)
    W->>G: request JWT (needs id-token: write)
    G-->>W: signed JWT with aud and sub claims
    W->>S: AssumeRoleWithWebIdentity (JWT, role ARN)
    S->>R: check trust policy Condition on aud and sub
    R-->>S: match or no match
    S-->>W: temporary credentials, or "Not authorized"
    W->>R: later calls use the role's permissions policy
```

Source for the flow: [GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials). The diagram's ordering is the content team's summary of those pages.

**Step by step: the OIDC route**

1. The workflow declares `permissions: id-token: write`. Without it, the job cannot request a token.
2. The `configure-aws-credentials` action asks GitHub for a JWT. The token carries `aud` and `sub`.
3. The action calls STS `AssumeRoleWithWebIdentity` with the token and `role-to-assume`.
4. STS checks the token against the IAM OIDC provider you registered. The token's `aud` must match the provider's Audience. (If the token has `azp`, STS uses `azp` as the `aud`.) ([OIDC provider](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html))
5. STS evaluates the role's trust-policy `Condition` on `aud` and `sub`. All keys must be true.
6. If they match, temporary credentials come back. Their length is `role-duration-seconds` (default 3600). If not, the job fails with an "Not authorized to perform sts:AssumeRoleWithWebIdentity" style error.
7. Later steps in the job use the role's permissions policy. Everything it does appears in CloudTrail under the role session name.

**How a Condition is evaluated (added 2026-11, deepening).** For each statement: collect the keys from the request; compare each key with its operator; AND across keys and operators; OR across values of one key. If a key is absent, the condition is false (true for negated operators and `...IfExists`). Only if all are true does the statement's `Effect` apply. ([condition logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-logic-multiple-context-keys-or-values.html), [operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html))

---

## 5. Small working example

The example gives a small agent service a role that can list one bucket and read and write the objects in it. Then it tests the role without running anything real, checks Regions, and adds a spending alert.

Run these with your administrative user, not the root user, in your own account. Read each command before you run it. `123456789012`, `bucket-name` and `example@example.com` are placeholders from the docs. Replace them with your own values.

### Part 1 — `trust-policy.json`: who may assume the role (production-ready pattern, copied from the docs)

```json
{
  "Version":"2012-10-17",
  "Statement": {
    "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs. Only change: tab characters removed from the `Version` line. Source: [create a service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html)

**What each important part does**

- `"Effect": "Allow"` — this statement says yes.
- `"Principal": {"Service": "ec2.amazonaws.com"}` — the one trusted principal is the EC2 service. Nothing else may assume this role.
- `"Action": "sts:AssumeRole"` — the one thing that principal may do with this role: assume it.
- There is no `Resource`. The policy is attached to the role, so the role is the resource. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))
- This file grants no access to any data. It only answers "who may become this role?".

### Part 2 — `permissions-policy.json`: what the role may do (learning prototype)

```json
{
    "Version":"2012-10-17",
    "Statement": [
        {
            "Sid": "ListObjectsInBucket",
            "Effect": "Allow",
            "Action": ["s3:ListBucket"],
            "Resource": ["arn:aws:s3:::bucket-name"]
        },
        {
            "Sid": "AllObjectActions",
            "Effect": "Allow",
            "Action": "s3:*Object",
            "Resource": ["arn:aws:s3:::bucket-name/*"]
        }
    ]
}
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs. Changes: the placeholder `{{bucket-name}}` is written as plain `bucket-name`, and tab characters were removed from the `Version` line. Source: [S3 read and write example](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html)

**What each permission allows**

| Statement | Action | Resource | What it allows |
|---|---|---|---|
| `ListObjectsInBucket` | `s3:ListBucket` | `arn:aws:s3:::bucket-name` (the bucket itself) | Listing what is in this one bucket. |
| `AllObjectActions` | `s3:*Object` | `arn:aws:s3:::bucket-name/*` (the objects inside it) | `GetObject`, `DeleteObject`, `PutObject`, and any other S3 action whose name ends in "Object". |

Source for the table: the fact that `s3:*Object` matches `GetObject`, `DeleteObject`, `PutObject` and any other S3 action ending in "Object" is from the [S3 read and write example](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html). The notes "the bucket itself" and "the objects inside it" are the content team's reading of the sample policy, not text from that page.

- **Two ARNs, on purpose (content team's reading).** The sample policy puts `s3:ListBucket` on the bucket ARN and the object actions on the ARN ending in `/*`. That suggests listing is scoped to the bucket and object actions to the objects. The page shows the JSON only and does not state this rule. Confirm it in the lab with the simulator (step 3).
- **The `*` is a wildcard.** `s3:*Object` matches every S3 action ending in "Object". That includes `DeleteObject`.
- **What is not allowed.** Any other bucket, and any action not matched above. Nothing allows them, so they are implicitly denied. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))
- **Why this is labelled a learning prototype.** The wildcard grants delete. If your agent only reads and writes notes, that is more than the task needs. Section 5, Part 4 tightens it.

### Part 3 — create the role and test it (learning prototype)

```bash
aws iam create-role --role-name agent-notes-role \
    --assume-role-policy-document file://trust-policy.json

aws iam put-role-policy --role-name agent-notes-role \
    --policy-name agent-notes-s3 \
    --policy-document file://permissions-policy.json

aws iam simulate-principal-policy --policy-source-arn <role-arn> \
    --action-names s3:GetObject \
    --resource-arns arn:aws:s3:::bucket-name/notes.txt

aws iam simulate-principal-policy --policy-source-arn <role-arn> \
    --action-names s3:ListBucket \
    --resource-arns arn:aws:s3:::other-bucket
```

Not run by the content team — you will run and verify it in the lab.

Command forms from the docs. The role name, policy name, file names and resource ARNs are ours. Sources: [create a service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html), [simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html)

**What each important part does**

- `create-role` makes the role. `--assume-role-policy-document` is where the trust policy goes. "Assume role policy" is another name for the trust policy.
- `put-role-policy` adds the permissions policy to the role as an **inline policy**: a policy that lives inside this one role. The other route is `attach-role-policy --policy-arn ...`, which attaches a managed policy. ([create a service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html))
- `simulate-principal-policy` tests what the policies decide. It "does not perform the API operations", so nothing is read, written or deleted. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))
- `<role-arn>` is the ARN of the role you just created. (Updated 2026-11, deepening: the format is `arn:aws:iam::<account-id>:role/agent-notes-role`. IAM is global, so the region field is blank. See 3.10. ([identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html)))
- Each result has an `EvalDecision`. Its values are `allowed`, `explicitDeny` and `implicitDeny`. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))
- **What you should expect, from the three rules in 3.6:** the first test should say `allowed`, because `s3:GetObject` ends in "Object" and the resource is inside `bucket-name`. The second should say `implicitDeny`, because no statement mentions `other-bucket`. This is the content team's prediction. Confirm it in the lab.
- The simulator can differ from the live environment. Confirm important results on the live account as well. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))
- **Simulate one resource per command.** The simulator returns a single result per action. With several `--resource-arns`, the top-level `EvalDecision` is the most restrictive decision across all of them. Per-resource decisions are in `ResourceSpecificResults`. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))

### Part 4 — tighten it with an explicit deny (learning prototype)

Add this as a third entry in the `Statement` list of `permissions-policy.json`, then run `put-role-policy` again.

```json
{
    "Sid": "NeverDeleteObjects",
    "Effect": "Deny",
    "Action": "s3:DeleteObject",
    "Resource": ["arn:aws:s3:::bucket-name/*"]
}
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the exercise idea in the brief. It is not copied from a docs page. It uses only element names and the action name that appear in the brief's sources.

**What each important part does**

- `"Effect": "Deny"` makes this an explicit deny.
- `s3:DeleteObject` is also matched by the `s3:*Object` allow. Both statements now match a delete request. "An explicit deny overrides an explicit allow", so the delete is refused. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))
- Simulate `s3:DeleteObject` on `arn:aws:s3:::bucket-name/notes.txt`. Before this change you should see `allowed`. After it you should see `explicitDeny`. (Content team's prediction. Confirm it in the lab.)
- A cleaner fix is to replace the wildcard with the exact actions the agent needs. That is least privilege as the docs define it. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

### Part 5 — check Regions (learning prototype)

```bash
aws account get-region-opt-status --region-name af-south-1

aws account list-regions \
    --region-opt-status-contains ENABLED_BY_DEFAULT ENABLED \
    --query 'Regions[*].RegionName'
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs. Source: [regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html)

**What each important part does**

- The first command asks whether one Region is enabled for your account. The output has a `RegionOptStatus`, such as `DISABLED`.
- The second lists the Regions you can use now: those enabled by default and those you enabled.
- `--query 'Regions[*].RegionName'` trims the output to the Region names only. The quotes matter: in zsh, an unquoted `[*]` is read as a file pattern and the command fails with "no matches found". The docs example is unquoted; the quotes are the content team's change.

### Part 6 — a spending alert (learning prototype)

```bash
aws budgets create-budget \
    --account-id 123456789012 \
    --budget file://budget.json \
    --notifications-with-subscribers file://notifications-with-subscribers.json
```

`notifications-with-subscribers.json`:

```json
[
    {
        "Notification": {
            "ComparisonOperator": "GREATER_THAN",
            "NotificationType": "ACTUAL",
            "Threshold": 80,
            "ThresholdType": "PERCENTAGE"
        },
        "Subscribers": [
            {
                "Address": "example@example.com",
                "SubscriptionType": "EMAIL"
            }
        ]
    }
]
```

Not run by the content team — you will run and verify it in the lab.

Command and notifications file copied unchanged from the docs. Source: [create-budget](https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html)

**What each important part does**

- `--account-id` is your own account's ID. `123456789012` is a placeholder.
- `--budget file://budget.json` holds the budget itself. (Updated 2026-11, deepening: a minimal file is shown in Part 6b below.) The docs example is a 100 USD monthly cost budget, filtered by a tag, with the fields `BudgetName`, `BudgetLimit` (`Amount`, `Unit`), `BudgetType`, `TimeUnit`, `CostTypes`, `TimePeriod` and `CostFilters`.
- `NotificationType` is `ACTUAL` or `FORECASTED`.
- `ComparisonOperator` is `GREATER_THAN`, `LESS_THAN` or `EQUAL_TO`.
- `Threshold` with `ThresholdType` set to `PERCENTAGE` means a percentage of the budget. The other type is `ABSOLUTE_VALUE`. The docs example: a 200 dollar budget with a `PERCENTAGE` threshold of 80 notifies above 160 dollars.
- `SubscriptionType` is `EMAIL` or `SNS`, and `Address` is where the alert goes.
- A notification's `NotificationState` is `OK` or `ALARM`.

Source for the field values: [create-budget](https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html).

**Team advice (from the brief, not from the docs):** set a low amount, for example 5 to 10 USD, and add a second notification with `"NotificationType": "FORECASTED"`, so that you see an alert fire early.

**The console route.** If you prefer screens: Billing and Cost Management console, then Budgets, then Create budget, then "Use a template (simplified)". Two templates fit a learner. The Zero spend budget notifies after spending exceeds Free Tier limits. The Monthly cost budget notifies if you exceed, or are forecasted to exceed, the amount. ([budget templates](https://docs.aws.amazon.com/cost-management/latest/userguide/budget-templates.html))

### Part 6b — a minimal `budget.json` (learning prototype) (added 2026-11, deepening)

```json
{
    "BudgetName": "lab-monthly-cost",
    "BudgetLimit": { "Amount": "10", "Unit": "USD" },
    "BudgetType": "COST",
    "TimeUnit": "MONTHLY"
}
```

Not run by the content team — you will run and verify it in the lab.

Assembled by the content team from the required fields on the [create-budget reference](https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html). The docs' own example is tag-filtered, so this untagged file was not seen on a page and was not run against a live account.

**What each part does**

- Required fields: `BudgetName` (unique in the account; `:` and `\` not allowed), `TimeUnit` (`DAILY`, `MONTHLY`, `QUARTERLY`, `ANNUALLY`, `CUSTOM`) and `BudgetType` (`USAGE`, `COST`, `RI_UTILIZATION`, `RI_COVERAGE`, `SAVINGS_PLANS_UTILIZATION`, `SAVINGS_PLANS_COVERAGE`).
- `BudgetLimit` is required for cost or usage budgets. `Amount` and `Unit` are both **strings**: write `"10"`, not `10`.
- `CostFilters`, `CostTypes` and `TimePeriod` are not marked required. The page says to use either `FilterExpression` with `Metrics`, or `CostFilters` with `CostTypes`, not both, and recommends the first pair.
- Use it with the `notifications-with-subscribers.json` above and your 12-digit `--account-id`. Replace `example@example.com` with your own address.
- Failure mode: an email subscriber is added, but the first alert can still arrive hours after the spend (see 3.9 and 3.18). A new account may get no forecast alert for about 5 weeks of data. Add an ACTUAL alert too.
- To make an SNS alert work, the budget needs permission to publish to the topic and you must accept the subscription. ([budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))

### Part 7 — let CI assume the role with OIDC (learning prototype) (added 2026-11, deepening)

First the trust policy. Replace the account ID, org, repo and branch with your own.

```json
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
```

Then the workflow (from the `configure-aws-credentials` README; I added `contents: read` and a checkout step as the GitHub page describes):

```yaml
permissions:
  id-token: write
  contents: read
jobs:
  run_job_with_aws:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v6.3.1
        with:
          role-to-assume: <Role ARN you created>
          aws-region: <AWS Region you want to use>
```

Not run by the content team — you will run and verify it in the lab.

Honest provenance: the workflow snippet is the README's, as returned by a fetch tool that may have condensed it. The trust-policy JSON is **reassembled** by the content team, because the fetch tool paraphrased GitHub's own JSON. GitHub's page shows the `Principal.Federated` ARN `arn:aws:iam::123456123456:oidc-provider/token.actions.githubusercontent.com`, the action `sts:AssumeRoleWithWebIdentity` and `StringEquals` on the `aud` and `sub` keys, so the `Principal` form is confirmed. This sample is that page's with placeholders changed: the account ID is `123456789012`, and `sub` is a `StringEquals` on one branch instead of the page's `StringLike` `repo:octo-org/octo-repo:*`. Check against [GitHub's page](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).

**What each important part does**

- `Principal.Federated` names the IAM OIDC provider you registered (`create-open-id-connect-provider`, URL `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`).
- `Action: sts:AssumeRoleWithWebIdentity` is the call the action makes with the JWT.
- The `aud` condition pins the audience. The `sub` condition pins the repo and branch. Remove the `sub` line and "any GitHub user or repository could potentially assume the role".
- To allow every branch and environment in one repo, use `StringLike` with `repo:octo-org/octo-repo:*`. That is wider. Prefer an exact branch or an environment for a deploy role.
- `id-token: write` only lets the job request a token. The role's permissions policy decides what it can do.
- Do not use `ForAllValues:` in an `Allow` here. It is true when a claim is absent or misspelled.
- **Failure drill (team advice, untested for this case):** change the `sub` to a wrong branch and run the workflow. Expect "Not authorized to perform sts:AssumeRoleWithWebIdentity", the message the README gives for the immutable-sub mismatch. Then fix the `sub`. If your repo uses the immutable `sub` form (3.13), the name-only value fails the same way.

### Part 8 — audit what the role did, with CloudTrail (learning prototype) (added 2026-11, deepening)

```bash
aws cloudtrail lookup-events \
    --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin
```

Not run by the content team — you will run and verify it in the lab.

Copied from the [lookup-events reference](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html). To audit a role session, swap to `AttributeKey=Username,AttributeValue=<role-session-name>`. `Username` is a valid key on the page, but the swap itself is untested.

- Only one lookup attribute per call. Results cover the last 90 days of management events in one Region, 50 per call with `NextToken`, at most two requests per second per account per Region.
- To find your own role's actions, give the session a name you can recognise. In the GitHub action that is the `role-session-name` input (named on the lookup-events page's sample only as the session name; the input itself is not shown in the opened README snippet). Search by that name as `Username`.
- The IAM permission to run `lookup-events` is probably `cloudtrail:LookupEvents`. That name is inferred from the API name; no permissions page was opened.

### Part 9 — a confused-deputy guard (learning prototype) (added 2026-11, deepening)

A trust statement for a third-party vendor, assembled by the content team from the Condition shape in 3.11 and AWS's `sts:ExternalId` example. Not copied from a page. Replace the placeholders.

```json
{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::<vendor-account-id>:root" },
  "Action": "sts:AssumeRole",
  "Condition": { "StringEquals": { "sts:ExternalId": "12345" } }
}
```

Not run by the content team — you will run and verify it in the lab.

- The vendor account is trusted only when it also sends the ExternalId. `12345` is AWS's example; use the unique value your vendor gives you.
- The account-root principal ARN form is in 3.10. Using `Principal.AWS` with an account ARN is the content team's assembly; this page set did not show a full sample of it.

### Clean up

Delete the test role, the test budget, and (if you made it) the OIDC provider when you finish. (Team advice in the brief.) Commands from the CLI reference pages. Role, policy and budget names are this lesson's (the budget name matches the lab); use your own if you chose others. ([delete-role-policy](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role-policy.html), [delete-role](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role.html), [delete-budget](https://docs.aws.amazon.com/cli/latest/reference/budgets/delete-budget.html), [delete-open-id-connect-provider](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-open-id-connect-provider.html))

```bash
aws iam delete-role-policy --role-name agent-notes-role --policy-name agent-notes-s3
aws iam delete-role --role-name agent-notes-role
aws budgets delete-budget --account-id 123456789012 --budget-name "lab-monthly-cost"

# Only if you registered an OIDC provider in Part 7:
aws iam list-open-id-connect-providers
aws iam delete-open-id-connect-provider \
    --open-id-connect-provider-arn arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com
```

Not run by the content team — you will run and verify it in the lab.

- `delete-role-policy` needs both `--role-name` and `--policy-name`. It prints nothing.
- `delete-role` prints nothing. "When you delete a role programmatically, you must delete the items attached to the role manually, or the deletion fails." Remove inline policies (`delete-role-policy`), detach managed policies (`detach-role-policy`) and remove instance profiles first. Order matters: policy first, then role.
- `delete-budget` needs both `--account-id` and `--budget-name`. "Deleting a budget also deletes the notifications and subscribers that are associated with that budget."
- `delete-open-id-connect-provider` requires `--open-id-connect-provider-arn` and prints nothing. The ARN has the form from 3.10 (`arn:aws:iam::<account-id>:oidc-provider/<url-host>`); `list-open-id-connect-providers` shows yours. The reference page warns: "Deleting an IAM OIDC provider resource does not update any roles that reference the provider as a principal in their trust policies. Any attempt to assume a role that references a deleted provider fails." So delete the role that trusts the provider too (`delete-role`, after its policies). ([delete-open-id-connect-provider](https://docs.aws.amazon.com/cli/latest/reference/iam/delete-open-id-connect-provider.html))
- For reference, the create command is `aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com` (`--url` is required; `--client-id-list` holds the audiences, maximum 100; optional `--thumbprint-list` and `--tags`). Creating the same URL twice in one account is an error. The `--client-id-list` value here is the team's pairing of the audience from 3.13 with the option name on the reference page. ([create-open-id-connect-provider](https://docs.aws.amazon.com/cli/latest/reference/iam/create-open-id-connect-provider.html))
- Tags: the opened page shows tags only at create time (`--tags`). A command to remove tags was not opened, so this lesson gives none. Delete the provider instead of editing its tags.
- If your lab did not create a provider (lab step E4 says not to), skip the OIDC commands.

---

## 6. Real-world use

A production system keeps the same shape: a role per service, a narrow permissions policy, a chosen Region, and alerts. The differences are in how credentials arrive and who is allowed to change things.

**How the service gets credentials**

- **On AWS compute.** The role is attached to the compute. AWS delivers the temporary credentials and the SDK discovers them. No keys are stored anywhere. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- **Outside AWS, including managed CI/CD platforms.** Temporary credentials still work, but you must deliver them. The docs list three ways: IAM Roles Anywhere (with an X.509 certificate), STS `AssumeRoleWithSAML`, and STS `AssumeRoleWithWebIdentity` (with a JWT, a signed token, from an identity provider). ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- **For your pipelines from 13.2 to 13.5.** Team advice in the brief: prefer web-identity federation (OIDC) over access keys stored as pipeline secrets. (Updated 2026-11, deepening: this is now a recipe. See 3.13 for the setup, section 4 Diagram 3 for the flow, and section 5 Part 7 for the trust policy and workflow. The IAM best-practices page itself still names no CI vendor. The GitHub and `configure-aws-credentials` pages cover the GitHub Actions route.)
- **Long-term access keys** are for cases that cannot use roles, for example third-party clients that do not support IAM Identity Center. Rotate or remove them when needed, using the "IAM access last used information". ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

**Who may create roles**

A person who can create a role and attach any policy "can escalate their own permissions". So AWS recommends that only administrators create arbitrary service roles. Also check `PassRole`, so that users cannot pass a role with more permissions than they hold themselves. ([create a service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html))

This matters for agents. If an agent's role could create roles, the agent could give itself more access. (Content team's reasoning from the fact above.)

**Getting to least privilege over time**

- Start from a customer managed policy written for the use case, not a broad AWS managed policy. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- Use IAM Access Analyzer to generate a fine-grained policy from what the service actually did, and to validate the policy. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- Put a permissions boundary on roles, as a ceiling. It grants nothing by itself. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- Test changes with `simulate-principal-policy`, then confirm on the live account. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))

**Cost control**

- Use both alert types: forecasted to warn early, actual to confirm. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))
- Send alerts to an SNS topic as well as email, so that a system can react, not only a person. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))
- **Budget actions** can automatically apply a custom IAM policy at, for example, 80 percent of the budget, such as a policy that denies provisioning more resources. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)) This is the nearest thing to a brake in the pages the brief opened.

**Secrets habits from 1.6 still apply**

Never paste access keys into repositories, chat or lesson files. (Team advice in the brief.) An access key is a secret like any API key.

**A production layout for an agent service (added 2026-11, deepening)**

Put the pieces from 3.10 to 3.19 together. Each line names the fact it rests on.

- **Separate accounts.** One account for experiments, one for production, under one Organization with one bill. Organizations is documented as best practice for multi-account. ([Organizations](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html))
- **People sign in through IAM Identity Center** with permission sets, so humans also get temporary credentials. ([Identity Center](https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html))
- **CI deploys through OIDC** into a deploy role whose trust policy pins `aud` and `sub` to one repo and branch or environment. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))
- **The service's runtime role** has one narrow permissions policy, plus read access to one secret or one Parameter Store path for its LLM API key. ([Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html), [Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html))
- **Audit.** CloudTrail Event history covers 90 days of management events for free. For longer, use a trail to S3 or CloudTrail Lake (charged). Search by role session name. ([CloudTrail guide](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html), [lookup-events](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html))
- **Cost.** A low budget with actual and forecasted alerts, Cost Anomaly Detection for unusual spend, and a shared tag activated for per-project cost. ([anomaly detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html), [cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html))
- **Region.** Choose the Region for the services you need. For Claude on Bedrock with data-residency rules, the page advises a Geographic inference profile, and bounded retries plus fallback for availability. ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))

Whether this is the right size for your project is a judgement call. A one-person lab needs only the first lines of this list.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A budget alert does not stop spending.** Data refreshes up to three times a day, and costs can pass the threshold before you are told. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))
- **The simulator is not the live system.** Its results can differ from the live environment. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))
- **Wildcards grant more than they look like.** `s3:*Object` includes delete. ([S3 read and write example](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html))
- **Guardrails grant nothing.** A permissions boundary, an SCP or an RCP only limits. You still need an allow. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- **Not every Region has every service,** and newer Regions are off until you enable them. ([regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html))
- **Free plan terms change.** At the time of the brief, new accounts choose a Free account plan (up to six months; it ends at six months or when credits are used; some services are excluded) or a Paid account plan. New customers get USD 100 in credits, with up to USD 100 more from activities. Re-check before you rely on it. ([free tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html))

**More limits (added 2026-11, deepening)**

- **OIDC trust is only as tight as its `sub` condition.** No condition means any GitHub repository could assume the role. A broad `repo:ORG/REPO:*` allows every branch, pull-request merge branch and environment. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))
- **The `sub` format can change under you.** The immutable form from July 2026 breaks name-only trust policies, and is not available on GitHub Enterprise Server. AWS does not support custom OIDC claims. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))
- **Conditions fail quietly on missing keys.** Absent key means false, except negated operators and `...IfExists`. `ForAllValues:` is true when the key is missing. `aws:SourceIp` is not reliable when a service calls for you. ([operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html))
- **Parameter Store has no gradual rollout or rollback** for updates, and the standard tier has a 4 KB value limit. Secrets Manager and customer managed KMS keys cost money. ([Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html), [Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html), [KMS concepts](https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html))
- **CloudTrail `lookup-events` is narrow.** 90 days, management events, one Region, one attribute per call, two requests per second. ([lookup-events](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html))
- **Cost tools lag.** Anomaly Detection can be up to 24 hours behind, needs 10 days of history for a new service, and misses most Marketplace products. Tags take up to 24 hours to appear and must be activated. Forecast alerts need about 5 weeks of data. ([anomaly detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html), [cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html), [budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))
- **Global Bedrock profiles can route to Regions you have not enabled.** Provisioned Throughput is not supported with inference profiles. Use a Geographic profile for data residency. ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))
- **A budget that leaves its Organization stops notifying** and tracks only from then on. ([budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| IAM role with temporary credentials | No long-term secret to leak. AWS's stated best practice for workloads. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)) | Outside AWS you must deliver the credentials yourself. | Established |
| IAM user with access keys | Works with clients that cannot use roles. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)) | A long-term secret you must store, rotate and remove. | Established |
| AWS managed policy | Quick start. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)) | May grant more than your use case needs. | Established |
| Customer managed or inline policy | Fits the task exactly. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)) | You write and maintain it. | Established |
| Budget alert only | A warning by email or SNS. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)) | No brake. | Established |
| Budget action | Applies a restricting IAM policy automatically at a threshold. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)) | Still depends on budget data that refreshes a few times a day. More to set up and test. | Not rated in the brief |
| (added 2026-11, deepening) OIDC federation from CI | No stored AWS key in the pipeline. ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)) | You must write and maintain a tight `sub` condition. | Established |
| (added 2026-11, deepening) Secrets Manager vs Parameter Store `SecureString` | Secrets Manager: rotation, built for API keys. Parameter Store: free standard tier. ([Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html), [Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html)) | Secrets Manager costs per use; the page recommends it over `SecureString` for API keys. | Established |
| (added 2026-11, deepening) Geographic vs global inference profile | Geographic keeps data in a geography; global gives about 10 percent savings. ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html)) | Global may route anywhere; SCPs must allow it. | Emerging |
| (added 2026-11, deepening) Budgets vs Cost Anomaly Detection | Budgets: a line you set. Anomaly Detection: finds unusual spend and root causes. ([anomaly detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html)) | Both lag by hours; anomaly detection needs history. | Established |

**When not to use these**

- **Do not use the root user** for any of this. ([root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html))
- **Do not use long-term access keys** when a role is possible. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))
- **Do not use a cloud account at all** when the task runs fine on your own machine. Until module 13, this curriculum works locally. A cloud account adds cost and an attack surface. (Content team's advice.)
- **Do not rely on a budget alert** as your only protection for a program that can loop. Pair it with limits inside the program, such as the turn cap from topic 2.2. (Content team's advice.)

---

## 8. Common mistakes

**1. Working as the root user**

- *How to spot it:* you sign in with the account's email address for everyday work, or root has access keys.
- *How to fix it:* create an administrative user and use that. Turn on MFA for root. Do not create root access keys. ([root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html))

**2. Giving a service an IAM user with access keys**

- *How to spot it:* `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are stored in a `.env` file, a pipeline secret or a container setting for a service that runs on AWS.
- *How to fix it:* give the service a role, so that it gets temporary credentials. ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

**3. Confusing the trust policy with the permissions policy**

- *How to spot it:* S3 actions appear in the trust policy, or a `Principal` appears in the permissions policy. Or the role has the right permissions but the service cannot assume it.
- *How to fix it:* trust policy answers "who may assume the role". Permissions policy answers "what may the role do". Check each file against its question. ([roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html))

**4. A wildcard that grants more than intended**

- *How to spot it:* a `*` in `Action` or `Resource`. Simulate an action you did not mean to allow, such as `s3:DeleteObject`, and see `allowed`.
- *How to fix it:* list the exact actions, or add an explicit deny. ([S3 read and write example](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html), [deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))

**5. Using the bucket ARN for object actions, or the reverse**

- *How to spot it:* listing works but reading an object is denied, or the reverse. The simulator shows `implicitDeny` for an action you thought you allowed.
- *How to fix it:* follow the sample policy: `s3:ListBucket` on the bucket ARN, object actions on the ARN ending in `/*`. This is the content team's reading of the sample policy in the [S3 read and write example](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html), which does not state the rule. Check it with the simulator.

**6. Expecting a new role to be able to do something**

- *How to spot it:* every request is denied right after you create the role.
- *How to fix it:* all requests are implicitly denied by default. Add an explicit allow for each thing the task needs. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html))

**7. Adding an allow and still being denied**

- *How to spot it:* the simulator says `explicitDeny`, not `implicitDeny`.
- *How to fix it:* some statement denies the action, and a deny overrides an allow. Find and change the deny. If the result is `implicitDeny` instead, check whether a permissions boundary is limiting the role, because a boundary and an identity-based policy give only the intersection. ([deny and allow](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html), [evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html))

**8. Expecting a permissions boundary or SCP to grant access**

- *How to spot it:* the boundary lists an action, the role's own policy does not, and the request is denied.
- *How to fix it:* add the allow to the role's permissions policy. A boundary "does not grant permissions on its own". ([best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html))

**9. Treating the budget alert as a cap**

- *How to spot it:* the bill is above the budget, and the alert email arrived hours after the spending.
- *How to fix it:* set a low threshold, add a forecasted alert, and consider a budget action. Know that data refreshes only up to three times a day. ([budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html))

**10. Running as the wrong identity or in the wrong Region**

- *How to spot it:* a command succeeds or fails in a way that does not match the role you thought you were using, or a resource you created "is missing".
- *How to fix it:* remember that the provider chain stops at the first valid credentials, and that code settings beat environment variables and shared files. Pass `--profile` (to choose a named profile) and `--region` (which overrides config and environment settings) explicitly while you debug. ([credentials](https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html), [simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html), [CLI environment variables](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html))

**11. Using a Region that is not enabled, or lacks the service**

- *How to spot it:* `get-region-opt-status` returns `DISABLED`, or the service you need is not offered there.
- *How to fix it:* enable the Region, or pick one that has the services and features you need. ([regions](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html))

**12. Letting a non-admin, or an agent, create roles freely**

- *How to spot it:* an identity that is not an administrator can create a role and attach any policy.
- *How to fix it:* limit role creation to administrators and check `PassRole`. ([create a service role](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html))

**13. Trusting the simulator alone**

- *How to spot it:* the simulator says `allowed`, but the live request is denied, or the reverse.
- *How to fix it:* confirm on the live account. The simulator can differ from the live environment. ([simulate](https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html))

**14. Leaving test resources behind**

- *How to spot it:* roles and budgets from old exercises are still in the account.
- *How to fix it:* delete test roles and budgets when you finish. (Team advice in the brief.) The commands are in section 5, Clean up.

**Added 2026-11, deepening**

**15. An OIDC trust policy with no `sub` condition (or a very broad one)**

- *How to spot it:* the trust policy checks only `aud`, or uses `repo:ORG/REPO:*` for a production deploy role.
- *How to fix it:* add a `StringEquals` on `token.actions.githubusercontent.com:sub` for one repo and branch or environment. Without a condition "any GitHub user or repository could potentially assume the role". ([GitHub OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials))

**16. "Not authorized to perform sts:AssumeRoleWithWebIdentity" in CI**

- *How to spot it:* the action step fails. Check four things: the workflow lacks `id-token: write`; the `sub` in the trust policy does not match the real token (wrong branch, or a repo on the immutable form such as `repo:octo-org@123456/octo-repo@456789:...`); the `aud` does not match the provider's Audience; the provider URL has a port or a typo.
- *How to fix it:* correct the condition. For the immutable `sub`, update the trust policy to that form. ([configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials), [OIDC provider](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)) The wrong-branch case giving this same message is the team's expectation, untested.

**17. A condition that is silently true or false because a key is missing**

- *How to spot it:* a `StringNotLike` allows a request you expected to be blocked, or a `ForAllValues:` allow matches when the claim is absent.
- *How to fix it:* remember that negated operators are true when the key is absent. Add `Null` with `false` to require the key. Avoid `ForAllValues:` in `Allow` statements. ([operators](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html), [condition element](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html))

**18. Giving a third party your role with no ExternalId**

- *How to spot it:* the trust policy names the vendor's account and has no `sts:ExternalId` condition.
- *How to fix it:* ask for a unique ExternalId and require it in the trust policy. ([confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

**19. An LLM API key in plain Parameter Store `String`, or in a role anyone can read**

- *How to spot it:* the parameter type is `String`, or the role can read `/myapp/*` for every environment.
- *How to fix it:* use Secrets Manager or `SecureString`. Limit the role to the one path or secret. Prefer Secrets Manager for API keys. ([Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html), [Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html))

**20. Searching CloudTrail with the wrong tool or window**

- *How to spot it:* `lookup-events` returns nothing for an older event, another Region, or a data event; or you get throttled.
- *How to fix it:* `lookup-events` covers 90 days of management events in one Region. Pass `--region`. For longer history use a trail or CloudTrail Lake. Stay under two requests per second. ([lookup-events](https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html), [CloudTrail guide](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html))

**21. Expecting cost tags or anomaly alerts to work at once**

- *How to spot it:* a new tag is missing in Cost Explorer; a new monitor is quiet.
- *How to fix it:* activate the tag in the Billing and Cost Management console from the management or standalone account, and wait up to 24 hours. A new monitor can take 24 hours to start. A new service needs 10 days of history. ([cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html), [anomaly detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html))

**22. Using a global inference profile when data must stay in a geography**

- *How to spot it:* an SCP allows `"aws:RequestedRegion": "unspecified"`, or your profile ID is a global one, while a residency rule applies.
- *How to fix it:* choose a Geographic profile (US, EU or APAC). ([cross-Region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))

**23. A one-sided budget action**

- *How to spot it:* a stop-instance action on an Auto Scaling group, and the instances come back.
- *How to fix it:* add a second action that removes permissions. Also check the two managed policies the action needs. ([budgets best practices](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A role has two policies. Say what question each one answers. Then take the two files from section 5 and explain, statement by statement, what each permission allows and on which resource. Why are there two different ARNs in the permissions policy?
2. Your agent's role has the `s3:*Object` allow from section 5. You simulate three requests: read an object in `bucket-name`, list `other-bucket`, and delete an object in `bucket-name` after the `NeverDeleteObjects` statement was added. Give the `EvalDecision` you expect for each, and name the rule that produces it.
3. A colleague says, "We set a 10 dollar budget, so we cannot spend more than 10 dollars." Explain what is wrong with that, using what you know about how often budget data refreshes and the two alert types. Then explain why a service should use a role instead of an IAM user's access keys, and how this connects to what you learned about secrets in 1.6.

**Added 2026-11, deepening: three more prompts**

4. Draw the OIDC flow from a GitHub job to temporary AWS credentials. Say what `id-token: write` does and does not allow. Then say which one trust-policy line stops a stranger's repo from assuming your role, and what the error looks like when it does not match.
5. A trust policy has `"StringEquals": {"sts:ExternalId": "12345"}`. Explain the AND/OR rules for several conditions, what happens when the key is missing, and which problem the ExternalId solves.
6. You must keep an agent's data in the EU, watch its spend per project, and audit what its role did last week. Name the Region or inference-profile choice, the cost tools and the CloudTrail command you would use. Say what each one cannot do.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Security best practices in IAM — https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
- Root user best practices — https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html
- IAM roles — https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
- Create a role for an AWS service — https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html
- IAM JSON policy elements reference — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html
- Policy evaluation logic — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
- Explicit and implicit denies — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html
- S3 read and write policy example — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html
- `simulate-principal-policy` CLI reference — https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html
- SDK standardized credential providers — https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html
- AWS Regions — https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
- Managing your costs with AWS Budgets — https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- Budget templates — https://docs.aws.amazon.com/cost-management/latest/userguide/budget-templates.html
- `create-budget` CLI reference — https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html
- AWS CLI environment variables — https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html
- AWS Free Tier — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html
- Installing the AWS CLI — https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html (setup only; the lab covers installation. The page's sample output shows `aws-cli/2.27.41`, which is a sample and not necessarily current.)

Added 2026-11, deepening (all from this topic's `resources.md`):

- GitHub: Configuring OpenID Connect in AWS — https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- configure-aws-credentials README — https://github.com/aws-actions/configure-aws-credentials
- Create an OIDC identity provider in IAM — https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html
- IAM identifiers (ARNs) — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html
- IAM Condition element — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html
- Condition operators — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
- Multiple condition keys or values — https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-logic-multiple-context-keys-or-values.html
- The confused deputy problem — https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
- Secrets Manager intro — https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html
- Parameter Store — https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
- KMS concepts — https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
- CloudTrail user guide — https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
- `lookup-events` CLI reference — https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html
- AWS Organizations — https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html
- IAM Identity Center — https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html
- Availability Zones — https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html
- Bedrock cross-Region inference — https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
- Cost Anomaly Detection — https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html
- Cost allocation tags — https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
- Budgets best practices — https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html
- `delete-role-policy` — https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role-policy.html
- `delete-role` — https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role.html
- `delete-budget` — https://docs.aws.amazon.com/cli/latest/reference/budgets/delete-budget.html
- `delete-open-id-connect-provider` — https://docs.aws.amazon.com/cli/latest/reference/iam/delete-open-id-connect-provider.html
- `create-open-id-connect-provider` — https://docs.aws.amazon.com/cli/latest/reference/iam/create-open-id-connect-provider.html
- Azure managed identities — https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview
- Azure budgets tutorial — https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets
- Google Cloud service accounts — https://docs.cloud.google.com/iam/docs/service-account-overview
- Google Cloud budgets — https://docs.cloud.google.com/billing/docs/how-to/budgets

**Not verified in the brief — check in the lab before relying on it**

- No code or command in this lesson has been run.
- The glosses in section 3 are the content team's wording, and so are the ones added in 3.10 to 3.19 where marked: (cloud, IAM, S3, EC2, Lambda, STS, MFA, ARN, SNS) and the one-line meanings of the policy elements in 3.5 are the content team's wording. The brief's pages list the names but the brief quotes no definitions.
- The rule that `s3:ListBucket` uses the bucket ARN and object actions use the `/*` ARN. It is the content team's reading of the sample policy; no S3 actions page was opened.
- (Resolved 2026-11) The IAM role ARN format is now in 3.10. The minimal `budget.json` is in Part 6b, but it is assembled from the required fields and was not seen on a page or run.
- Whether AWS Budgets is free or charged, and how many budgets are free. (Still unconfirmed after the deepening pass.)
- The `NeverDeleteObjects` deny statement and the predicted simulator results in section 5. They follow from the evaluation rules but were written by the content team.
- (Resolved 2026-11) The delete commands are now in Clean up (syntax from the CLI reference pages; not run).
- The console click path for creating a role or policy, and IAM Identity Center and Organizations setup steps.
- Whether the Free account plan excludes any IAM or Budgets feature.
- The current AWS CLI version number.
- Bedrock action names. They belong to topic 15.1.
- (Updated 2026-11) Azure and Google Cloud: only one identity page and one budget page each were opened (3.19). Their role models, policy languages and CLI commands were not researched.

**Not verified, added 2026-11, deepening**

- GitHub's full trust-policy JSON was returned only as key lines, so the Part 7 trust policy is reassembled from them. (The `Principal.Federated` ARN form is now confirmed by GitHub's page.)
- The Part 9 ExternalId trust statement is assembled (the `Principal` form was not seen in a sample).
- Whether a wrong-branch `sub` gives the same error text as the immutable-sub mismatch (team expectation, untested).
- The IAM action name `cloudtrail:LookupEvents` (inferred from the API name).
- The two AWS Budgets refresh statements ("up to three times a day" vs "at least once per day") are not reconciled.
- The cost allocation "Backfill" and "IAM principal for cost allocation" pages, KMS key policy defaults and grants, the Secrets Manager `get-secret-value` CLI page, the CloudTrail event record field list, and the Secrets Manager price page were not opened.
- Google's exact wording for service account keys being the "least secure option".
- Bedrock supported-Region and model lists, and whether the 10 percent global-profile saving holds for your model.
- A command to remove tags from an IAM OIDC provider (not opened; the lesson gives none).
- Whether the GitHub-page advice on `event_name` conditions can be applied in an AWS trust policy.
- The meaning of Insights events and the glosses added to the table in section 3 (team wording).
