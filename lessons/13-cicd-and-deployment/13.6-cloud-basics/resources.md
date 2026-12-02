# Resources 13.6: Cloud basics for agent engineers (accounts, identity and access, regions, spending alerts)

Researched 2026-11-25; deepened 2026-11-27 (sections marked "added 2026-11, deepening"). Cloud chosen: AWS (the roadmap's 15.1 uses Amazon Bedrock, so AWS keeps names consistent). All facts below come from pages opened in the run that wrote them. The original facts are AWS only; the 2026-11-27 additions also include one Azure and one Google Cloud identity page and one budget page each (see 1.G).

## 1. Key facts

1. A new AWS account starts with a root user: "a default set of credentials with complete access to all AWS resources in your account." AWS strongly recommends not using it except for tasks that require root credentials. https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html
2. Instead of root, create an administrative user for everyday tasks, then create other identities from it. https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html
3. Root user rules: use a strong unique password (8 to 128 characters); turn on MFA (up to eight MFA devices can be registered; MFA must be registered within 14 days of first console sign-in attempt); do not create access keys for root; use a group email address. https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html
4. IAM role: an identity with specific permissions that "is intended to be assumable by anyone who needs it" and has no long-term credentials (no password or access keys). Assuming a role gives temporary security credentials for the role session. IAM users, in contrast, have long-term credentials. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
5. A role can be assumed by: an IAM user (same or other account), IAM roles in the same account, service principals (for example EC2 or Lambda), and external users from a SAML 2.0 or OIDC identity provider. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
6. Two policies on a role: the trust policy ("define the principals that you trust to assume the role"; a required resource-based policy attached to the role) and the permissions policy ("what actions and resources the role can use"). https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
7. Best practice for workloads: use IAM roles so they get temporary credentials. On compute such as EC2 or Lambda, AWS delivers the role's temporary credentials and SDK apps discover them, so no long-lived IAM user keys need to be distributed. https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
8. For workloads outside AWS (including managed CI/CD platforms), temporary credentials still work but you must deliver them. Listed ways: IAM Roles Anywhere (X.509 certificate), STS `AssumeRoleWithSAML`, STS `AssumeRoleWithWebIdentity` (a JWT from an identity provider). https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
9. Long-term access keys are for cases that cannot use roles (for example third-party clients that do not support IAM Identity Center). Rotate or remove them when needed, using "IAM access last used information". https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
10. Least privilege: "grant only the permissions required to perform a task" by defining actions on specific resources under specific conditions. You may start broad and narrow as the use case matures. https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
11. AWS managed policies are a start but "might not grant least-privilege permissions for your specific use cases"; the doc recommends customer managed policies specific to the use case. https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
12. IAM Access Analyzer can generate a fine-grained policy from CloudTrail access activity, and provides policy validation with "more than 100 policy checks". https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
13. Policy JSON elements (list from the reference page): `Version`, `Id`, `Statement`, `Sid`, `Effect`, `Principal`, `NotPrincipal`, `Action`, `NotAction`, `Resource`, `NotResource`, `Condition`. Order does not matter. `Action` and `NotAction` cannot both be in one statement (same for `Principal`/`NotPrincipal`, `Resource`/`NotResource`). https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html
14. Evaluation rules: "By default, all requests are implicitly denied" (except root). Requests must be explicitly allowed. "An explicit deny overrides an explicit allow." https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html
15. Same-account identity-based plus resource-based policies combine as a union; identity-based policy plus a permissions boundary gives the intersection. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
16. Permissions boundary: sets the maximum permissions an identity-based policy can grant a role; it "does not grant permissions on its own". SCPs and RCPs (AWS Organizations) are guardrails only and also grant nothing. https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
17. Policy wildcard example from AWS: `"Action": "s3:*Object"` allows `GetObject`, `DeleteObject`, `PutObject` and any other S3 action ending in "Object" (the page says: the `AllObjectActions` statement allows these). https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html
17b. Content team's reading, NOT stated by that page: the sample policy puts `s3:ListBucket` on `arn:aws:s3:::bucket-name` and `s3:*Object` on `arn:aws:s3:::bucket-name/*` (two Resource ARNs), which suggests listing is scoped to the bucket and object actions to the objects. The page shows the JSON only and does not state the rule. No S3 actions/resources page was opened to confirm it.
18. Creating a service role from the CLI: `aws iam create-role --role-name ... --assume-role-policy-document file://...json`, then either `aws iam attach-role-policy --policy-arn ... --role-name ...` (managed policy) or `aws iam put-role-policy --role-name ... --policy-name ... --policy-document file://...json` (inline policy). https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html
19. A person who can create a role and attach any policy "can escalate their own permissions", so AWS recommends only admins create arbitrary service roles. Also check `PassRole` so users cannot pass a role with more permissions than they hold. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html
20. Test a policy without running the action: `aws iam simulate-principal-policy --policy-source-arn <arn> --action-names <service:Action>` (optional `--resource-arns`). It "does not perform the API operations". `EvalDecision` values: `allowed`, `explicitDeny`, `implicitDeny`. The simulator can differ from the live environment, so confirm on the live account. The page also warns that the simulator "now returns a single `EvaluationResult` per action, regardless of how many resource ARNs are provided"; the top-level `EvalDecision` is the aggregate and "reflects the most restrictive decision across all resources", and per-resource decisions are in `ResourceSpecificResults` (`EvalResourceName`, `EvalResourceDecision`). So simulate one resource per command, or read `ResourceSpecificResults`. https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html
21. SDKs find credentials through a "credential provider chain"; the search stops at the first valid credentials, and SDKs auto-renew expiring credentials. Settings given in code take precedence over environment variables and shared `config`/`credentials` files. Sources include access keys (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`), web identity/OIDC assume role, login credentials, IAM Identity Center, assume role, container provider, process provider, IMDS (EC2 instance profile). The page says the distinct chain "used by each SDK varies" and gives no single order (it links to per-SDK chain pages, not opened); so the order of environment keys versus IMDS is not verified. https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html
22. A Region is a location you choose for resources. Pick one with the services you need and close to users. Region codes: `us-east-1` (N. Virginia), `us-east-2` (Ohio), `us-west-2` (Oregon), `eu-west-1` (Ireland), `eu-central-1` (Frankfurt), `ap-southeast-1` (Singapore), `ap-south-1` (Mumbai). The page says there are currently 34 Regions. https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
23. Regions introduced after March 20, 2019 must be enabled before use; earlier ones are enabled by default. Check with `aws account get-region-opt-status --region-name af-south-1` (output `RegionOptStatus` such as `DISABLED`) and list with `aws account list-regions --region-opt-status-contains ENABLED_BY_DEFAULT ENABLED --query Regions[*].RegionName`. https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
24. Service availability varies by Region (the page tells you to select a Region that has the services and features you need). https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
25. AWS Budgets tracks cost and usage and sends optional notifications when you exceed, or are forecasted to exceed, the budgeted amount. Alerts can go to an Amazon SNS topic, an email address, or both. Alert types: actual (after accruing) and forecasted (before accruing). https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
26. Budget data is "updated up to three times a day", typically 8 to 12 hours apart. There can be a delay between a charge and the notification, so "you might incur additional costs ... that exceed your budget notification threshold" before you are told (re-checked 2026-11-26). The page does not say "warning, not a cap" in those words; that reading is the content team's inference (see section 7). https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
27. Console route: Billing and Cost Management console, Budgets, Create budget, "Use a template (simplified)". Templates: Zero spend budget (notifies after spending exceeds Free Tier limits), Monthly cost budget (notifies if you exceed or are forecasted to exceed the amount), Daily Savings Plans coverage budget, Daily reservation utilization budget. https://docs.aws.amazon.com/cost-management/latest/userguide/budget-templates.html
28. Budget notification fields in the API/CLI: `NotificationType` (`ACTUAL` or `FORECASTED`), `ComparisonOperator` (`GREATER_THAN`, `LESS_THAN`, `EQUAL_TO`), `Threshold`, `ThresholdType` (`PERCENTAGE` or `ABSOLUTE_VALUE`), subscriber `SubscriptionType` (`SNS` or `EMAIL`) and `Address`. `NotificationState` is `OK` or `ALARM`. Example given: a 200 dollar budget with a PERCENTAGE threshold of 80 notifies above 160 dollars. https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html
29. Budget actions can automatically apply a custom IAM policy at, for example, 80 percent of budget, such as one that denies provisioning more resources. https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
30. New accounts choose a plan: Free account plan (up to six months, ends at six months or when credits are used, some services excluded) or Paid account plan. New customers get USD 100 in credits, with up to USD 100 more from activities. https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html

### 1.A CI-to-cloud OIDC federation: GitHub Actions to an AWS role (added 2026-11, deepening)

31. GitHub OIDC setup on AWS: add an OIDC identity provider in IAM with Provider URL `https://token.actions.githubusercontent.com` and audience `sts.amazonaws.com` (when using the official action). The role's trust policy `Condition` uses `StringEquals` on `token.actions.githubusercontent.com:aud` (`sts.amazonaws.com`) and `token.actions.githubusercontent.com:sub` (the allowed repo/branch). https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
32. `sub` claim formats (GitHub page): branch `repo:ORG/REPO:ref:refs/heads/BRANCH`; environment `repo:ORG-NAME/REPO-NAME:environment:ENVIRONMENT-NAME`. A `StringLike` with `repo:octo-org/octo-repo:*` allows any branch, pull-request merge branch or environment in that repo. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
33. Immutable `sub` (GitHub page, opened 2026-11-27): repos created after July 15, 2026, or that opted in, include numeric owner and repo IDs, for example `repo:octo-org@123456/octo-repo@456789:ref:refs/heads/octo-branch`; not available on GitHub Enterprise Server. The configure-aws-credentials README says a name-only trust policy then fails with "Not authorized to perform sts:AssumeRoleWithWebIdentity", so update the condition to the immutable form. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws and https://github.com/aws-actions/configure-aws-credentials
34. Workflow permissions: `id-token: write` lets the workflow request the OIDC JWT (it does not grant write access to resources); `contents: read` is needed for `actions/checkout`. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
35. The GitHub page says AWS recommends evaluating the `sub` condition key in any role trust policy that trusts GitHub's OIDC provider; at least one condition must be defined so untrusted repositories cannot get tokens. Without a condition, "any GitHub user or repository could potentially assume the role" (README wording). Dependabot update jobs have an `event_name` claim of `dynamic`; the GitHub page's advice (relayed in the 2026-11-27 review) is that if your provider supports `event_name` conditions, allow only the event names your workflows expect. AWS does not support custom OIDC claims. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws and https://github.com/aws-actions/configure-aws-credentials
36. `aws-actions/configure-aws-credentials` (README): current major tag `v6` (example pinned `@v6.3.1`); inputs `role-to-assume` and `aws-region`; `role-duration-seconds` defaults to 3600 and accepts 900 to 43200. Warnings: avoid `ForAllValues:` in `Allow` statements (true when a claim is absent or misspelled); be careful with non-ephemeral runners and `pull_request_target`; run `actions-oidc-debugger` only in private repos. https://github.com/aws-actions/configure-aws-credentials
37. IAM OIDC provider rules: URL must start with `https://`, be case-sensitive, have no port number, and be unique per account; the `aud` claim must match the Audience set on the IAM provider; a provider needs at least one audience (max 100). If the token has `azp`, AWS STS uses `azp` as the `aud`. CLI: `aws iam create-open-id-connect-provider`, `list-open-id-connect-providers`. AWS trusts its CA library to verify the JWKS TLS certificate and falls back to thumbprints only if the CA is not trusted. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html
38. Role ARN format and principal ARNs: general form `arn:partition:service:region:account:resource`; IAM role `arn:aws:iam::123456789012:role/S3Access` (region blank, IAM is global; optional path allowed, e.g. `role/service-role/QuickSightAction`); a running session is `arn:aws:sts::123456789012:assumed-role/Accounting-Role/Mary`; OIDC provider `arn:aws:iam::123456789012:oidc-provider/server.example.org`; account root `arn:aws:iam::123456789012:root`. Unique ID prefixes: `AROA` role, `AIDA` user, `AKIA` long-term access key, `ASIA` temporary (STS) access key. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html
39. A policy ARN that is incomplete (fewer than six fields) in an identity-based policy is auto-completed with `*` wildcards (`arn:aws:sqs` equals `arn:aws:sqs:*:*:*`). https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html

### 1.B The Condition element, key condition keys, confused deputy (added 2026-11, deepening)

40. `Condition` is optional and has the shape `"Condition": { "condition-operator": { "condition-key": "condition-value" }}`. Global keys start with `aws:`; service keys use the service prefix (for example `ec2:InstanceType`, `s3:prefix`). Key names are not case-sensitive; value case-sensitivity depends on the operator (`StringEquals` is case sensitive, `StringEqualsIgnoreCase` is not). https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html
41. Combination logic: multiple condition operators are ANDed; multiple keys under one operator are ANDed; multiple values for one key are ORed; multiple values under a negated operator (for example `StringNotEquals`) work as NOR. All keys must be true for the statement's Effect to apply. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-logic-multiple-context-keys-or-values.html
42. Missing keys: if a key is not in the request context the condition is false, except negated operators (`StringNotLike`, `ArnNotLike`), which are true when the key is absent. `...IfExists` (for example `StringLikeIfExists`) evaluates true if the key is absent. The `Null` operator tests existence: `"Null":{"aws:TokenIssueTime":"false"}` means the key must exist (temporary credentials). https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
43. `ForAllValues:` returns true when the key is missing or empty; the page says to add the `Null` operator with `false` to stop that. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html and https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
44. Operator families: String (`StringEquals`, `StringNotEquals`, `StringEqualsIgnoreCase`, `StringLike`, `StringNotLike`), Numeric (`NumericLessThanEquals` etc.), Date (`DateGreaterThan` etc.), `Bool`, `BinaryEquals`, IP (`IpAddress`, `NotIpAddress`), ARN (`ArnEquals`, `ArnLike`; they behave identically), `...IfExists`, `Null`. `StringLike` supports `*` and `?`. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
45. Example keys from the pages: `aws:SourceIp` (not reliable when a service calls on your behalf), `aws:MultiFactorAuthAge`, `aws:TokenIssueTime` (present only with temporary credentials), `aws:PrincipalTag/job-category`, `aws:RequestTag/environment`, `aws:TagKeys`, `aws:SecureTransport`, `aws:username`, `aws:PrincipalArn`, `sts:ExternalId`, `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID`, `aws:SourceOrgPaths`. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html and https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
46. Confused deputy: "an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action." Cross-account fix: a third party gets a unique `ExternalId` from the vendor, and the role's trust policy requires `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` (value from AWS's example). Cross-service fix: in resource policies where an AWS service principal is granted access, use `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID` or `aws:SourceOrgPaths`. https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
47. For CloudTrail writing to a bucket, AWS's sample bucket policy grants `cloudtrail.amazonaws.com` `s3:GetBucketAcl` and `s3:PutObject` only with `"StringEquals": {"aws:SourceAccount": "111122223333"}`. https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html

### 1.C Secrets store and KMS basics (added 2026-11, deepening)

48. Secrets Manager "helps you manage, retrieve, and rotate database credentials, application credentials, OAuth tokens, API keys, and other secrets"; you replace hard-coded credentials with a runtime call; it supports automatic rotation. It recommends IAM for AWS credentials and KMS for encryption keys. Secrets are encrypted with the AWS managed key `aws/secretsmanager` (free) or your own KMS key (KMS rates apply). Pricing is pay per use; no charge for secrets marked for deletion; exact prices are on the pricing page (not opened). https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html
49. Parameter Store types: `String`, `StringList`, `SecureString` (encrypted with KMS). For secrets such as database credentials, API keys or tokens the page recommends Secrets Manager over `SecureString`. Standard tier has no additional charge (4 KB max value, 10,000 parameters per account and Region); advanced tier is charged (8 KB, 100,000). A parameter update takes effect on the next read, with no gradual rollout or rollback. IAM can limit a role to a path such as `/myapp/prod/*`. https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
50. KMS key types: customer managed (you create and control; monthly fee plus usage; rotation optional), AWS managed (alias `aws/service-name`, no monthly fee, rotated every year, you cannot change policy), AWS owned (in a service account, no fees, not visible or auditable by you). `DescribeKey` field `KeyManager` is `CUSTOMER` or `AWS`. Key ARN format `arn:partition:kms:region:account-id:key/key-id`; alias name format `alias/alias-name`; `aws/` alias prefix is reserved. https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html
51. KMS key hierarchy: the KMS key wraps data keys. "Customer data keys" are generated under a KMS key and returned encrypted, in plaintext, or both; objects encrypted under a KMS key can be decrypted only on an HSM via a KMS call. Customer managed and AWS managed key use is auditable in CloudTrail. https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html

### 1.D CloudTrail auditing of the service identity (added 2026-11, deepening)

52. CloudTrail records actions by "a user, role, or an AWS service" as events, including Console, CLI and SDK calls. Three ways to record: Event history (viewable, searchable, immutable record of the past 90 days of management events in a Region; automatic on account creation; no charge to view), CloudTrail Lake (event data stores, up to 3,653 days with the one-year extendable option; charged), and Trails (deliver to S3, optional CloudWatch Logs and EventBridge; one copy of management events delivered to S3 free, S3 storage charges apply). https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
53. `aws cloudtrail lookup-events`: looks up management events or Insights events in a Region from the last 90 days. `--lookup-attributes` takes a single item `AttributeKey=...,AttributeValue=...`; `AttributeKey` values: `EventId`, `EventName`, `ReadOnly`, `Username`, `ResourceType`, `ResourceName`, `EventSource`, `AccessKeyId`. Up to 50 results per call with a `NextToken`. "The rate of lookup requests is limited to two per second, per account, per Region." https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html
54. A role session in an event appears as `userIdentity.type` `AssumedRole` with `arn:aws:sts::123456789012:assumed-role/my-role/my-session-name` and `sessionContext.sessionIssuer.arn` of the role (from the page's sample output). So the session name part of that ARN is what you search by as `Username` (`Username` is a valid `AttributeKey`). https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html
54b. The `role-session-name` input of `aws-actions/configure-aws-credentials` "Defaults to "GitHubActions", but may be changed if required"; the README says the default session name is "GitHubActions" and can be changed with `role-session-name` (re-opened 2026-11-27, inputs table, optional input). So a CI role session appears in CloudTrail under that name unless changed (the CloudTrail appearance is the team's inference, see section 7). https://github.com/aws-actions/configure-aws-credentials
55. Bedrock cross-Region inference requests are logged in CloudTrail in your source Region; look for `additionalEventData.inferenceRegion`. https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html

### 1.E Multi-account structure and IAM Identity Center (added 2026-11, deepening)

56. AWS Organizations: create accounts, group them into organizational units (OUs), apply policies (SCPs, RCPs, tag policies), one consolidated bill. "AWS accounts are natural boundaries for permission, security, costs, and workloads. Using a multi-account environment is a recommended best-practice." CloudTrail can be turned on across accounts, with a log that member accounts cannot turn off or modify. https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html
57. IAM Identity Center connects workforce users to AWS accounts and managed applications through one point of federation, with a web "AWS access portal". Two instance types: organization instance (best practice; only type that manages access to AWS accounts; deployed in the Organizations management account) and account instance (bound to one account, for isolated deployments of select AWS managed applications). Permission sets create permissions for job functions (such as admin) centrally, available only for organization instances. https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html
58. AWS Single Sign-On was renamed IAM Identity Center on July 26, 2022; the CLI command `aws configure sso` and the `sso` / `identitystore` namespaces keep the old names. https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html
59. If a member account leaves an Organization, its AWS Budgets only track costs after it leaves, with no notification. https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html

### 1.F Availability Zones, data residency, region choice for model access (added 2026-11, deepening)

60. Each Region has at least three Availability Zones (AZs). AZ code = Region code plus a letter (`us-east-2a`). AZ ID (for example `use2-az1`, `euw1-az1`) is the same physical location in every account. For accounts created before November 2025, in the oldest Regions, AZ codes are mapped independently per account; accounts created from November 2025 get the same mapping. https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html
61. List AZs with IDs: `aws ec2 describe-availability-zones --filters Name=zone-type,Values=availability-zone --region us-east-2 --query "AvailabilityZones[].{ZoneName:ZoneName,ZoneId:ZoneId}"`. The page says AZ geography "can help you meet your regulatory, compliance, and operational requirements". A constrained AZ may block new zonal resources, so accounts can see different AZ counts. https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html
62. Bedrock cross-Region inference uses inference profiles. Geographic profile (US, EU, APAC): data stays within the geography; "Allow all destination Regions in profile" for SCPs. Global profile: any supported commercial Region; SCP must allow `"aws:RequestedRegion": "unspecified"`; "Approximately 10% savings". No extra routing cost; price is by the Region you call from; routing can reach Regions you have not enabled; data stays on the AWS network and is encrypted in transit; Provisioned Throughput is not supported with inference profiles. The page advises Geographic for data residency rules and says to add bounded retries and multi-Region or multi-model fallback to meet an availability target. https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
63. Region opt-in rule (original fact 23) still applies to direct calls; the Bedrock page says cross-Region inference does not require manual Region enablement. Which models are in which Regions is on the "Supported Regions and models for inference profiles" page (not opened). https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html

### 1.G Cost Anomaly Detection, cost allocation tags, budget details, other clouds (added 2026-11, deepening)

64. Cost Anomaly Detection: machine-learning detection of anomalous spend; alerts by email or SNS topic; root causes split across AWS service, AWS account, Region or usage type; monitors can analyze all services or specific member accounts, cost allocation tags or cost categories. It runs about three times a day on Cost Explorer data (delay up to 24 hours); a new monitor can take 24 hours to start; a new service needs 10 days of history. It does not monitor AWS Marketplace products except third-party foundation models on Bedrock; use AWS Budgets for other Marketplace charges. https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html
65. Cost allocation tags: a tag is a key and a value. Two kinds: AWS-generated (`aws:` prefix, for example `createdBy`) and user-defined (`user` prefix). Both must be activated separately in the Billing and Cost Management console before they appear in Cost Explorer or the cost allocation report (CSV). "All tags can take up to 24 hours to appear." Only the management account (or a standalone account) can use the cost allocation tags manager. Do not put sensitive data in tags. Tag Editor creates and updates tags. https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
66. The cost allocation page lists subtopics "Backfill cost allocation tags" and "Using IAM principal for cost allocation" (the latter attributes cost to an IAM principal); their contents were not opened. https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
67. AWS Budgets tags control access to budget resources and do not support cost allocation ("you will not see tag information in cost and usage data"). Budget alerts: up to 10 email addresses and one SNS topic per alert; actual alerts are sent once per budget per period; forecast alerts can repeat; about 5 weeks of usage data are needed before forecast alerts fire. SNS: the budget needs permission to publish to the topic and you must accept the subscription. Billing data is "updated at least once per day". https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html
68. Budget actions need two managed policies (one so the user can pass a role to Budgets, one so Budgets can run the action); a stop-instance action on an Auto Scaling group is undone by Auto Scaling unless a second action removes permissions. To create budgets in the console users also need to view billing information, create CloudWatch alarms and create SNS notifications. https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html
69. Per-service attribution in AWS: Cost Anomaly Detection root causes by service, and cost allocation tags in Cost Explorer (facts 64, 65). Secrets Manager supports cost allocation tags per secret. https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html
70. Azure equivalent of an identity with no stored credential: managed identity (system-assigned lives and dies with the resource; user-assigned is a stand-alone resource that can be shared); permissions are granted with Azure RBAC role assignments; "Managed identities can be used at no extra cost"; for external workloads use Workload Identity Federation. https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview
71. Google Cloud equivalent: a service account (identified by an email address) attached to a resource, with IAM roles granted to it; Workload Identity Federation lets external workloads authenticate "without a key"; service account keys work in any environment but the fetched extract of the page ranks them as the least secure option and says to choose a more secure alternative whenever possible (exact page wording of the ranking not confirmed). Give each service account only the permissions it needs. https://docs.cloud.google.com/iam/docs/service-account-overview
72. Azure budgets: "Notifications are triggered when the budget thresholds are exceeded. Resources aren't affected, and your consumption isn't stopped." "Cost and usage data is typically available within 8-24 hours and budgets are evaluated against these costs every 24 hours"; emails normally within an hour of evaluation; up to five thresholds and five emails per budget; alert limits 0.01% to 1000%; can call an action group. Roles per subscription (page wording): Owner can create, modify, or delete budgets for a subscription; Contributor and Cost Management contributor can create, modify, or delete their own budgets and can modify the budget amount for budgets created by others; Reader and Cost Management reader can view budgets they have permission to. The page also says "To create and manage budgets, you must have contributor permission." A new subscription may need up to 48 hours before Cost Management features work (re-opened 2026-11-27). https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets
73. Google Cloud budgets: "Setting an alerts-only budget doesn't automatically cap Google Cloud or Google Maps Platform usage or spending." Default thresholds 50%, 90%, 100%; email and Pub/Sub notifications; creating one needs `billing.budgets.create` (roles Billing Account Costs Manager or Billing Account Administrator); first notification can take "several hours". https://docs.cloud.google.com/billing/docs/how-to/budgets
74. Discrepancy to teach honestly: the Budgets page used for fact 26 says budget data updates "up to three times a day"; the Budgets best-practices page says billing data is updated "at least once per day". Both are AWS pages; tell learners alerts lag by hours. https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html

## 2. Setup facts

- Account: an AWS account is required for the hands-on parts (sign up at https://aws.amazon.com/free, "Create free account"; choose Free or Paid plan). Source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html
- Cost: the free account plan is described as no charges until you upgrade, within six months or until credits run out. Whether AWS Budgets itself has a charge was not verified (see section 8).
- AWS CLI v2 on macOS (recommended script): `curl -fsSL https://awscli.amazonaws.com/v2/install.sh | bash` (installs to `$HOME/.local/share/aws-cli`, symlink in `$HOME/.local/bin`). Alternative pkg: `curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o "AWSCLIV2.pkg"` then `sudo installer -pkg AWSCLIV2.pkg -target /`. Verify: `aws --version` (docs sample output on macOS `aws-cli/2.27.41 Python/3.11.6 Darwin/23.3.0`). macOS 11 or later. Source: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- Update: from AWS CLI 2.36.0, `aws update` updates script or official-installer installs. Same source.
- Credentials: SDK and CLI read credentials via the provider chain; env vars named in the docs include `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Prefer temporary credentials (IAM Identity Center or assumed role). Source: https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html
- CLI global options (re-checked 2026-11-26): `--region` is described as "The region to use. Overrides config/env settings." `--profile` is described as "Use a specific profile from your credential file." (that page does not state `--profile` precedence). Source: https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html
- CLI precedence (from the env-var page): an option set by an environment variable overrides a profile value in the config file; a parameter on the command line overrides the corresponding environment variable or config profile. `AWS_PROFILE` "Specifies the name of the AWS CLI profile with the credentials and options to use" and "You can override this environment variable by using the `--profile` command line parameter." On macOS/zsh, set it with `export AWS_PROFILE=yourprofile` (the page shows `export` for Linux or macOS). Region variables: `AWS_REGION` and `AWS_DEFAULT_REGION`; the CLI needs a Region set explicitly or by default. Source: https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html
- Clean-up commands (opened 2026-11-26). `aws iam delete-role-policy --role-name Test-Role --policy-name ExamplePolicy` deletes an inline policy (both options required; no output). https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role-policy.html . `aws iam delete-role --role-name Test-Role` (no output): "when you delete a role programmatically, you must delete the items attached to the role manually, or the deletion fails"; remove inline policies (`delete-role-policy`), detach managed policies (`detach-role-policy`) and remove instance profiles first. https://docs.aws.amazon.com/cli/latest/reference/iam/delete-role.html . `aws budgets delete-budget --account-id 123456789012 --budget-name "Example Budget"` (both required; no output); "Deleting a budget also deletes the notifications and subscribers that are associated with that budget." https://docs.aws.amazon.com/cli/latest/reference/budgets/delete-budget.html
- (added 2026-11-27) OIDC provider commands (opened 2026-11-27). Create: `aws iam create-open-id-connect-provider --url <value>` (`--url` required; must begin with `https://`, no port; optional `--client-id-list` (audiences, max 100), `--thumbprint-list`, `--tags`). The page recommends passing a JSON file because `:` and `/` in the URL can be awkward in some shells: `aws iam create-open-id-connect-provider --generate-cli-skeleton > create-open-id-connect-provider.json`, fill in `Url`, `ClientIDList`, `ThumbprintList`, then `aws iam create-open-id-connect-provider --cli-input-json file://create-open-id-connect-provider.json`. Output: `{"OpenIDConnectProviderArn": "arn:aws:iam::123456789012:oidc-provider/server.example.com"}`. Registering the same URL twice in one account gives an error; the page says to limit `CreateOpenIDConnectProvider` to highly privileged users. https://docs.aws.amazon.com/cli/latest/reference/iam/create-open-id-connect-provider.html . Delete: `aws iam delete-open-id-connect-provider --open-id-connect-provider-arn arn:aws:iam::123456789012:oidc-provider/example.oidcprovider.com` (`--open-id-connect-provider-arn` required; no output). Find ARNs with `list-open-id-connect-providers`. "Deleting an IAM OIDC provider resource does not update any roles that reference the provider as a principal in their trust policies. Any attempt to assume a role that references a deleted provider fails." So delete the role too (delete-role) and the provider. https://docs.aws.amazon.com/cli/latest/reference/iam/delete-open-id-connect-provider.html . Provider tags can only be set at create time via `--tags` on that page; a command to remove tags was NOT opened, so drop "test tags" from clean-up.
- `create-budget` `--budget` structure (opened 2026-11-26): required fields are `BudgetName` (unique in the account; `:` and `\` not allowed), `TimeUnit` (`DAILY`, `MONTHLY`, `QUARTERLY`, `ANNUALLY`, `CUSTOM`) and `BudgetType` (`USAGE`, `COST`, `RI_UTILIZATION`, `RI_COVERAGE`, `SAVINGS_PLANS_UTILIZATION`, `SAVINGS_PLANS_COVERAGE`). `BudgetLimit` (`Amount` and `Unit`, both strings; e.g. `3` and `USD`) "is required for cost or usage budgets". `CostFilters`, `CostTypes` and `TimePeriod` are not marked required. The page says to use either `FilterExpression` and `Metrics`, or `CostFilters` and `CostTypes`, not both, and recommends the first pair. `--notifications-with-subscribers` is optional. Source: https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html . Note: a minimal untagged budget built from these required fields has still not been run by the content team.
- (added 2026-11, deepening) GitHub OIDC route needs: a GitHub repository with Actions, an IAM OIDC provider for `https://token.actions.githubusercontent.com` (audience `sts.amazonaws.com`), an IAM role with a `sub`-conditioned trust policy, and the workflow `permissions: id-token: write`. No stored AWS keys. Source: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- (added 2026-11, deepening) Action version: `aws-actions/configure-aws-credentials@v6` (README example pinned `@v6.3.1`); GitHub's own page pins by commit SHA. Source: https://github.com/aws-actions/configure-aws-credentials
- (added 2026-11, deepening) Who can run `lookup-events`: any identity allowed `cloudtrail:LookupEvents` (action name inferred from the API name, not read on a page). Event history needs no setup and is free to view. Source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
- (added 2026-11, deepening) To create budgets in the console a user needs permission to view billing, create CloudWatch alarms and create SNS notifications; for SNS alerts the budget needs publish permission on the topic and the subscription must be confirmed. Source: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-best-practices.html
- (added 2026-11, deepening) Cost allocation tags must be activated in the Billing and Cost Management console (management or standalone account only); allow up to 24 hours. Source: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
- (added 2026-11, deepening) Identity Center and Organizations need an Organizations management account; Secrets Manager and KMS customer managed keys cost money (see facts 48, 50). Using these for the exercise is optional; the free route is to read policies and run only the IAM role plus budget parts. Sources: facts 48 to 57.
- Model IDs: none needed for this topic (no model call). Bedrock is covered in 15.1.
- No-account route: the learner can write the policy and trust JSON files and review them offline; `simulate-principal-policy` and `create-budget` need an account.

## 3. Reference code

### A. Trust policy for a service role (EC2 example)
Source: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html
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
Changed: removed the page's tab characters in the `Version` line; otherwise Unchanged.

### B. Least-privilege permissions policy (list one bucket, read and write its objects)
Source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_s3_rw-bucket.html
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
Changed: replaced the italic placeholder `{{bucket-name}}` with plain `bucket-name`; removed tab characters in `Version`.

### C. Create a monthly cost budget with an 80 percent actual-spend email alert
Source: https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html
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
`budget.json` in the docs is a tag-filtered 100 USD monthly COST budget with `BudgetName`, `BudgetLimit` (`Amount`, `Unit`), `BudgetType`, `TimeUnit`, `CostTypes`, `TimePeriod` and `CostFilters`. Not reproduced in full here. Changed: command and notifications file Unchanged; the learner should drop the `CostFilters` tag filter and set their own name and amount (this is a suggested edit, untested).

### D. GitHub Actions workflow that assumes the AWS role through OIDC (added 2026-11, deepening)
Source: https://github.com/aws-actions/configure-aws-credentials (README OIDC snippet, as returned by the fetch tool, which may have condensed it)
```yaml
permissions:
  id-token: write
jobs:
  run_job_with_aws:
    runs-on: ubuntu-latest
    steps:
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v6.3.1
        with:
          role-to-assume: <Role ARN you created in step 2>
          aws-region: <AWS Region you want to use>
```
Changed: Unchanged from the fetched snippet. Note the GitHub page also sets `contents: read` and runs `actions/checkout@v6` first; add those if you check out code. Not run by the content team.

### E. Trust policy for the GitHub OIDC role (added 2026-11, deepening)
Source: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws (re-opened 2026-11-27: the page's sample has `"Federated": "arn:aws:iam::123456123456:oidc-provider/token.actions.githubusercontent.com"`, `"Action": "sts:AssumeRoleWithWebIdentity"`, `StringEquals` on `token.actions.githubusercontent.com:aud` = `sts.amazonaws.com`, and the `sub` key; the page's own sample uses `StringLike` with `repo:octo-org/octo-repo:*` for `sub`). The fetch tool summarised the JSON rather than returning it whole, so the full block below is the page's sample reassembled with a stricter `StringEquals` `sub`, not a verbatim copy.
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
Changed: account ID changed from the page's `123456123456` to `123456789012`; `sub` changed from the page's `StringLike` `repo:octo-org/octo-repo:*` to a `StringEquals` on one branch (`repo:octo-org/octo-repo:ref:refs/heads/main`, a format from fact 32); org, repo and branch are placeholders. The `Principal.Federated` ARN form is confirmed by the GitHub page. For repos on the immutable `sub` form, use the form in fact 33. Not run.

### F. Audit the service identity in CloudTrail (added 2026-11, deepening)
Source: https://docs.aws.amazon.com/cli/latest/reference/cloudtrail/lookup-events.html
```bash
aws cloudtrail lookup-events \
    --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin
```
Changed: Unchanged. To audit a role session, swap to `AttributeKey=Username,AttributeValue=<role-session-name>` (valid `AttributeKey` per the page; the swap itself is untested). Only one lookup attribute per call.

### G. Minimal budget.json for create-budget (added 2026-11, deepening)
Source of the field names: https://docs.aws.amazon.com/cli/latest/reference/budgets/create-budget.html (required `BudgetName`, `TimeUnit`, `BudgetType`; `BudgetLimit` required for cost budgets; `Amount` and `Unit` are strings). The page's own example is a tag-filtered 100 USD budget, so this untagged file is ASSEMBLED by the content team.
```json
{
    "BudgetName": "lab-monthly-cost",
    "BudgetLimit": { "Amount": "10", "Unit": "USD" },
    "BudgetType": "COST",
    "TimeUnit": "MONTHLY"
}
```
Changed: assembled from required fields; use with the `notifications-with-subscribers.json` in sample C and `--account-id` set to your 12-digit account ID. Not run against a live account.

## 4. Versions (checked 2026-11-25)

- AWS CLI v2: install page sample output shows `aws-cli/2.27.41` (sample only, not necessarily current). The same page mentions `aws update` starting at 2.36.0, so the current release is at least 2.36.0. Source: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
- IAM policy language `Version`: `2012-10-17` (as in every sample). Sources: pages above.
- Region count: 34 Regions per https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html
- No SDK package version was needed or verified (boto3 not opened).
- (added 2026-11-27) `aws-actions/configure-aws-credentials`: major tag `v6`, example pin `v6.3.1`. Source: https://github.com/aws-actions/configure-aws-credentials . GitHub docs pin `actions/checkout@v6`. Source: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- (added 2026-11-27) GitHub immutable `sub` claim: repos created after July 15, 2026 (page text; README says "on or after 15 July 2026"; boundary day differs between the two pages).
- (added 2026-11-27) CloudTrail notice: from December 21, 2026 two new S3 data event types (S3 Lifecycle, S3 authentication failure) may be delivered to trails that already log S3 data events, billed at data-event rates. Source: https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html
- (added 2026-11-27) Doc pages for Azure and Google Cloud show Microsoft Learn `updated_at` 2026-06-15 (managed identities) and 2026-11-18 (budgets tutorial); Google pages moved to `docs.cloud.google.com`.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Priority |
|---|---|---|---|---|---|
| Security best practices in IAM | https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html | Roles, temporary credentials, MFA, least privilege, Access Analyzer | 1.6 | 30 min | Essential |
| Root user best practices | https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html | Securing the account root, MFA, no access keys | none | 15 min | Essential |
| IAM roles | https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html | Role vs user, trust vs permissions policy, assuming | none | 20 min | Essential |
| Managing your costs with AWS Budgets (plus templates page) | https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html | Budget types, alerts, delay, actions | AWS account | 20 min | Essential |
| AWS Regions | https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html | Region codes, opt-in, CLI checks | none | 10 min | Essential |
| simulate-principal-policy (CLI reference) | https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html | Testing what a policy allows or denies | AWS CLI | 15 min | Optional |
| (added 2026-11, deepening) GitHub: Configuring OpenID Connect in AWS | https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws | CI to AWS with no stored keys, `sub` and `aud`, immutable sub | IAM roles, a GitHub repo | 25 min | Essential |
| (added 2026-11, deepening) configure-aws-credentials README | https://github.com/aws-actions/configure-aws-credentials | The action, inputs, trust policy warnings | GitHub Actions basics | 15 min | Essential |
| (added 2026-11, deepening) IAM Condition element and operators | https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html (then the operators and multiple-values pages) | Condition syntax, AND/OR logic, missing keys | 1.6, policy JSON | 30 min | Essential |
| (added 2026-11, deepening) The confused deputy problem | https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html | ExternalId, `aws:SourceArn`, `aws:SourceAccount` | IAM roles | 15 min | Essential |
| (added 2026-11, deepening) Secrets Manager intro, KMS concepts, CloudTrail guide | https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html , https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html , https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html | Where secrets live, key types, audit trail | none | 40 min total | Optional |
| (added 2026-11, deepening) Cost Anomaly Detection and cost allocation tags | https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html , https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html | Anomaly alerts, per-project cost attribution | AWS account | 25 min | Optional |

## 6. Maturity

Established. IAM roles, least privilege, regions and budget alerts are long-standing, stable cloud practice. (Added 2026-11: OIDC federation from CI is Established in practice and documented by both GitHub and AWS, but details move fast, for example the July 2026 immutable `sub` change. Bedrock cross-Region inference profiles are newer; treat as Emerging.) Details that change often: console screens, Free Tier plan terms, CLI minor versions. Re-check those before teaching.

## 7. Team advice, not from the docs

- Exercise idea: a role for a small agent service that can only read one S3 bucket prefix and call one other action, then use `simulate-principal-policy` to show `allowed` for the intended action and `implicitDeny` for another. Then add an explicit `Deny` and show `explicitDeny`.
- Content team's inference (fact 26): a budget alert is a warning, not a spending cap. The docs only say costs can pass the threshold before you are notified; the optional budget actions (fact 29) are the documented way to apply a policy automatically.
- Teach that the spending alert is a warning, not a cap, and set a low threshold (for example 5 to 10 USD) plus a forecasted alert so the learner sees it fire early.
- For the CI pipeline in 13.1 to 13.5, point learners at web-identity federation (OIDC) rather than stored keys. (Updated 2026-11-27: the IAM best-practices page still names no CI vendor, but the GitHub and configure-aws-credentials pages in facts 31 to 37 now cover the GitHub Actions route in detail.)
- Tell learners never to paste access keys into repositories, chat, or the lesson files; link back to the 1.6 secrets habits.
- Mention that Bedrock permissions in 15.1 will reuse this least-privilege pattern.
- Remind learners to delete test roles and budgets afterwards.
- (added 2026-11, deepening) Failure-mode drill for OIDC: change the `sub` in the trust policy to a wrong branch and show the workflow failing with "Not authorized to perform sts:AssumeRoleWithWebIdentity" (the message the README gives for the immutable-sub mismatch; the wrong-branch case giving the same message is the team's expectation, untested). Then fix it.
- (added 2026-11, deepening) Teach "trust policy answers who may become this role; permissions policy answers what the role may do"; the OIDC `sub` condition is the most important line in the first one.
- (added 2026-11, deepening) Confused deputy for an agent builder: if a third-party agent platform asks for your role ARN, insist on an `ExternalId` condition. This is team advice applied from fact 46.
- (added 2026-11, deepening) Suggest a separate AWS account for experiments and an Organizations budget there; the docs recommend multi-account in general but no source says "one account per learner".
- (added 2026-11, deepening) Suggest tagging the lab role, secret and budget with the same tag (for example project=agent-lab) and activating it, so the learner sees per-project cost after about 24 hours. Tag key choice is team advice.
- (added 2026-11, deepening) Agent-specific: never put an LLM provider API key in Parameter Store `String`; use Secrets Manager or `SecureString` and limit the role to that one path or secret ARN (the pages say Secrets Manager for API keys; the path-level IAM limit is shown for Parameter Store).
- Tell the learner to approve each action in their own account; nothing here should be run against a shared or work account.

## 8. Could not verify

- Whether AWS Budgets itself is free or charged, and the number of free budgets: not found on pages opened (the Budgets best-practices and pricing pages were not opened).
- Current latest AWS CLI version number (the install page shows sample outputs only).
- Untagged monthly cost `budget.json`: the required fields are now verified from the create-budget reference (section 2), but no complete untagged example was seen and the file has not been run against a live account.
- The delete-role-policy, delete-role and delete-budget commands: syntax and required options verified from their CLI reference pages (section 2); not run against a live account.
- Re-opened 2026-11-26 and confirmed: facts 16, 21, 22 (34 Regions, codes), 23 (March 20, 2019; CLI commands), 30 (plan terms, USD 100 credits), and the install-page bullets (macOS 11+, script and pkg commands, `aws update` from 2.36.0). Fact 17 corrected (split into 17 and 17b). Fact 21 gives no chain order; the per-SDK chain pages were not opened.
- Fact 24 (service availability varies by Region) was confirmed only as the page's advice to select a Region with the services you need; it also links to an AWS Services by Region page that was not opened.
- Exact console click path for creating an IAM role or policy, and IAM Identity Center setup steps: pages for these were not opened (only the service-role console steps were seen).
- Other clouds: only one identity page and one budget page each for Azure and Google Cloud were opened (facts 70 to 73). Their IAM role models, policy languages and CLI commands were not researched, and 13.7's Google Cloud setup is not covered here.
- (added 2026-11-27) GitHub's full trust-policy JSON was returned only as key lines by the fetch tool; sample E is reassembled from those lines (the `Federated` ARN form is now confirmed).
- (added 2026-11-27) A command to remove tags from an IAM OIDC provider: not opened; clean-up should not mention "test tags".
- (added 2026-11-27) The role-session-name appearing as the `Username` in CloudTrail for a CI session: team inference from the lookup-events sample output and the README default "GitHubActions"; not seen together on one page.
- (added 2026-11-27) Whether AWS Budgets itself is free: the best-practices page opened this run says nothing on price; still unconfirmed. Number of free budgets: not found.
- (added 2026-11-27) Cost allocation "Backfill" and "IAM principal for cost allocation" pages, KMS key policy defaults, KMS grants, Secrets Manager `get-secret-value` CLI page, CloudTrail event record field list page, IAM Identity Center setup steps and Organizations account-creation steps: not opened.
- (added 2026-11-27) The `cloudtrail:LookupEvents` IAM action name is inferred from the API name; no permissions page opened.
- (added 2026-11-27) Exact page wording for Google's statement that keys are the "least secure option" (the fetch tool summarised the page).
- (added 2026-11-27) Whether the 10% Bedrock global-profile saving, Region lists and model availability are current for the model the learner uses: only the cross-Region page was opened, not the supported-Regions page.
- (added 2026-11-27) The two AWS Budgets update-frequency statements differ (fact 74); not reconciled.
- Bedrock IAM action names such as `bedrock:InvokeModel`: not opened (belongs to 15.1).
- Whether the "Free account plan" excludes IAM or Budgets features: the eligible-services list (Free Tier FAQs) was not opened.
