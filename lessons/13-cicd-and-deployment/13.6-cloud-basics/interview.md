# 13.6 Interview questions: cloud basics for agent engineers

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R4 (Claude Code in CI/CD pipelines) and P5 (Claude via Amazon Bedrock or Vertex AI). The lesson used AWS, so use AWS words. Where you can, answer from your own lab: "in my role I allowed ... and the simulator showed ..." is stronger than a general statement.

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes.

---

## Question 1: Walk me through how you would give an agent service access to one storage bucket in the cloud

**A strong answer contains**

- A role, not an IAM user with access keys. The role gives temporary credentials. On AWS compute, AWS delivers them and the SDK finds them through the credential provider chain, so no long-lived key is stored.
- The two policies: the trust policy says who may assume the role (for example the EC2 service principal), and the permissions policy says what it may do.
- A customer managed or inline policy written for the task: `s3:ListBucket` on the bucket ARN, and the exact object actions on the `/*` ARN.
- Starting with nothing: everything is implicitly denied until allowed.
- Test with `simulate-principal-policy`, then confirm on the live account, because the simulator can differ.
- Created by an administrator, not by the root user.

**A common weak answer**

"I'd make an IAM user, generate keys and put them in the environment variables." It works, and it creates a long-term secret to store, rotate and leak. It also skips the trust and permissions split and says nothing about testing.

---

## Question 2: What does least privilege mean in practice, and how do you get there?

**A strong answer contains**

- The definition: grant only the permissions required for the task, on specific resources, under specific conditions.
- A concrete example from your lab: `s3:*Object` also allowed delete, so you replaced it with `GetObject` and `PutObject`, or added an explicit deny.
- Wildcards are the usual leak. AWS managed policies are a start but may be broader than needed, so write customer managed policies.
- It is fine to start broad and narrow over time, using IAM Access Analyzer to generate a policy from actual activity and to validate it.
- Guardrails: a permissions boundary sets a maximum and grants nothing. The real tool is still the allow list.
- Test an action you did not intend to allow, not only the ones you did.

**A common weak answer**

"Give it read-only access." Read-only to what? It names no actions, no resources, and no way to check. Another weak answer is "attach the AWS managed S3 full access policy to be safe".

---

## Question 3: A request is denied even though you added an allow. How do you find out why?

**A strong answer contains**

- Read the decision word. `explicitDeny` means some statement says no, and a deny overrides an allow, so find it. `implicitDeny` means nothing says yes.
- For `implicitDeny`: check the action name, and check the resource ARN. The bucket ARN versus the `/*` object ARN is the classic error. Then check for a permissions boundary or an SCP, because a boundary and an identity policy give only the intersection and neither guardrail grants anything.
- Check that you are the identity you think you are: the credential chain stops at the first valid credentials, and code settings beat environment variables and shared files.
- Use `simulate-principal-policy` to reproduce without running the action. Then confirm on the live account.
- Check the Region too, in case the resource or service is not where you think.

**A common weak answer**

"I'd add `*` to make it work." This hides the cause and turns a narrow role into a broad one. A second weak answer treats all denials as the same and never mentions explicit versus implicit.

---

## Question 4: How would you protect against an agent that runs up a cloud bill?

**A strong answer contains**

- A budget alert with both types: forecasted, which warns before the cost accrues, and actual. Send it to email and an SNS topic so a system can react.
- Be clear that **an alert is not a cap**. Budget data updates up to three times a day, so you may pass the threshold before you hear about it.
- Budget actions can apply a custom IAM policy automatically at a threshold, for example one that denies provisioning more resources. It is the nearest thing to a brake in the docs, but it depends on the same refresh delay.
- Limits inside the program: a turn cap and retry caps (the 2.2 loop), because an alert cannot stop a loop that is running now.
- A low threshold for learning accounts, and deleting test resources afterwards.

**A common weak answer**

"I set a budget so it can't go over." This confuses an alert with a cap. It also says nothing about the delay or about limits in the code.

---

## Question 5: What are the security concerns with cloud credentials for a CI/CD pipeline or an agent, and what would you do instead of stored keys?

**A strong answer contains**

- Access keys are secrets with no expiry. Stored in a repository, a chat or a pipeline setting, they can leak, and anyone who has them has everything the identity can do. This links to the 1.6 habits: environment variables, never in code or logs, rotate.
- Preferred: temporary credentials. On AWS compute, a role does this. Outside AWS, including managed CI/CD, you must deliver them: IAM Roles Anywhere, `AssumeRoleWithSAML`, or `AssumeRoleWithWebIdentity` with a token from an identity provider (OIDC federation is the pointer for pipelines).
- If keys are unavoidable, rotate or remove them using the "IAM access last used information".
- Never use root. Root has no access keys and has MFA on.
- Agents and role creation: someone who can create a role and attach any policy can escalate their own permissions, so only administrators should create arbitrary roles, and `PassRole` must be checked. An agent should not hold that power.
- Be honest about what you have not verified: you did the lab with the simulator, not a full CI federation setup.

**A common weak answer**

"Store the keys as a secret in the pipeline." Better than the repository, but still a long-term secret. The answer shows no knowledge of temporary credentials and no view on what the identity can do if it leaks.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior or lead role. Expect follow-up questions. Say plainly what you have and have not verified: the lesson's trust-policy JSON is assembled from the docs, and nothing here was run against a real account by the content team.

---

## Question 6: Design how a CI pipeline gets cloud access with no stored keys, and say where it can go wrong

**A strong answer contains**

- OIDC federation: GitHub signs a short-lived JWT per run, AWS STS checks it with `AssumeRoleWithWebIdentity`, and temporary credentials come back. No AWS key sits in the repository or in pipeline secrets.
- The three parts: an IAM OIDC provider (URL `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`), a role whose trust policy has a `Condition`, and a workflow with `permissions: id-token: write` (plus `contents: read` for checkout). `id-token: write` only lets the job request a token. It grants no resource access.
- The `sub` condition is the most important line. Without one, any GitHub repository could assume the role. Use `StringEquals` on an exact branch or environment for a deploy role. `StringLike` with `repo:ORG/REPO:*` covers every branch, pull-request merge branch and environment, so it is wider.
- Failure modes: no `sub` condition, `StringEquals` with a `*` (never matches), `ForAllValues:` in an `Allow` (true when a claim is absent or misspelled), `pull_request_target` and non-ephemeral runners (the README says to be careful), and the immutable `sub` change in July 2026 that breaks name-only conditions ("Not authorized to perform sts:AssumeRoleWithWebIdentity").
- Separate roles by job (CI test role versus deploy role), each with a narrow permissions policy. Session credentials last `role-duration-seconds` (default 3600, 900 to 43200). Audit through CloudTrail by role session name.
- Honest limits: AWS does not support custom OIDC claims, and you should check the real `sub` of your repo.

**A common weak answer**

"Store the access key as a GitHub secret and rotate it." It is a long-term secret in the pipeline. Another weak answer knows OIDC but trusts the provider with only an `aud` check, so every repository can assume the role.

---

## Question 7: A workflow fails with "Not authorized to perform sts:AssumeRoleWithWebIdentity". Walk me through the diagnosis

**A strong answer contains**

- Four checks, in order of cheapness: the workflow has `permissions: id-token: write`; the real `sub` of the token matches the trust policy condition exactly (wrong branch, an environment job instead of a branch job, or a repo on the immutable form such as `repo:octo-org@123456/octo-repo@456789:...`); the token `aud` matches the audience set on the IAM provider; the provider URL is right (starts with `https://`, case-sensitive, no port).
- Know why a stale condition fails: `StringEquals` is exact and case-sensitive, and a missing key makes a condition false.
- Reproduce on purpose: change the `sub` to a wrong branch, see the failure, and fix it. Be honest that the wrong-branch case giving the same message is expected but untested.
- Do not "fix" it by deleting the `sub` condition or widening to `repo:ORG/*`. Say what that would expose.
- Use CloudTrail to see the failed or successful assume event, and remember its limits (90 days of management events, one Region).
- If a debugging action helps, run `actions-oidc-debugger` only in a private repo (the README's warning).

**A common weak answer**

"Give the role admin rights, then it will work." The failure is in the trust policy, not in the permissions policy. This is mistake 3 (trust versus permissions) and it also widens the role.

---

## Question 8: A third-party agent platform asks for your role ARN so it can run tasks in your account. What do you require?

**A strong answer contains**

- Name the confused deputy problem: an entity with no permission can coerce a more privileged one to act. Here another customer of the platform could submit your role ARN.
- Require a unique `ExternalId` from the vendor and enforce it in the trust policy: `"Condition": {"StringEquals": {"sts:ExternalId": "..."}}`. A request without it is refused, because a missing key makes `StringEquals` false.
- Give the vendor role a narrow permissions policy, the same least-privilege habit as for your own service, and tag or name the session so you can find it in CloudTrail.
- The cross-service version is a different fix: when an AWS service principal such as CloudTrail is granted access in a resource policy, add `aws:SourceArn`, `aws:SourceAccount`, `aws:SourceOrgID` or `aws:SourceOrgPaths`.
- Mention that `aws:SourceIp` is not reliable when a service calls on your behalf.
- Honest note: the lesson's trust statement for `Principal.AWS` is assembled from the Condition shape and AWS's `ExternalId` example, so check it against the current docs.

**A common weak answer**

"We trust the vendor's account, so it is fine." That is the gap itself. Another weak answer proposes an IP allow-list, which the docs say is unreliable for service calls.

---

## Question 9: Design the identity, secrets, audit and cost controls for a production agent service. What is on your list, what does each item not do, and where would you start for a one-person project?

**A strong answer contains**

- Separate accounts for experiments and production under AWS Organizations (consolidated bill, SCPs as guardrails that grant nothing). People sign in through IAM Identity Center with permission sets (temporary credentials). Note that an Organizations budget trap exists: a member account that leaves tracks costs only after leaving, with no notification.
- Runtime role per service with one narrow permissions policy, no IAM user keys. CI deploys through OIDC with a pinned `sub`.
- Secrets: the LLM provider key in Secrets Manager (rotation, built for API keys, costs per use) or Parameter Store `SecureString`, never plain `String`. The role may read only that one secret or path. KMS keys: AWS managed (no monthly fee) versus customer managed (monthly fee, you control the policy). The agent role must not be able to create roles or pass a more powerful one (`PassRole`).
- Audit: CloudTrail Event history for 90 days at no charge, a trail to S3 or CloudTrail Lake for longer, search by role session name.
- Cost: a low budget with actual and forecasted alerts (an alert is not a cap), Cost Anomaly Detection for unusual spend, a shared cost allocation tag that is activated (up to 24 hours), and limits inside the program (turn and retry caps).
- Region: choose for service availability. For Claude on Bedrock with data residency rules, a Geographic inference profile keeps data in the geography. A Global profile can route to Regions you have not enabled and needs an SCP that allows `"aws:RequestedRegion": "unspecified"`. Use bounded retries and fallback for availability.
- Judgement: a one-person lab needs only the role, the secret path and the budget. Do not claim the whole list is required. Name what each tool lags or misses (anomaly detection up to 24 hours, forecast alerts need about 5 weeks of data, `lookup-events` is narrow).

**A common weak answer**

A list of service names with no limits and no order: "use Secrets Manager, KMS, CloudTrail, Organizations" with nothing on who can read what, what lags, or what to do first. Another weak answer says the budget "keeps costs under control".

---

## Self-check after answering

- **Strong:** at least four of the listed points without notes, with one example from your own lab or exercise. (For questions 6 to 9, at least five points, plus one named limit or lag.)
- **Partial:** two or three points, or no example.
- **Weak:** close to the common weak answer.

Redo any partial or weak question tomorrow without notes.
