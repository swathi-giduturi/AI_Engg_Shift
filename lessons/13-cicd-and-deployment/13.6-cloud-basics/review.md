# Review — 13.6 Cloud basics for agent engineers: accounts, identity and access, regions, spending alerts

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 5 run, 4 passed, 1 reported failures before fixes; not run: None. Five Python blocks were found under deepening headings and all five ran offline with the venv Python under a 60 second limit. No LIVE blocks, no paid or cloud calls, no Docker, no installs, no port binding. lesson.md, exercise.md and cheatsheet.md have no Python blocks under deepening headings. No failure blocks were named in code-check.md. The iamcheck.py dependency was copied from the Part 1 block of solution.md. The appended "## Deepening run (2026-11-27)" section in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/code-check.md has the counts and failures table.
- Links checked: LINKS CHECKED: (1) https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws matched. It has the provider URL and `sts.amazonaws.com` audience, `id-token: write` and `contents: read`, `actions/checkout@v6`, the sample with StringLike on sub and StringEquals on aud, the immutable sub for repos created after July 15, 2026 with the example value and the GHES exclusion, Dependabot `event_name` `dynamic`, and 'custom claims ... unavailable in AWS'. One nuance: 'must define at least one condition' is GitHub's wording, not AWS's (item 6). (2) https://github.com/aws-actions/configure-aws-credentials matched. It has the @v6.3.1 pin and the floating v6 tag, role-session-name defaulting to 'GitHubActions', role-duration-seconds of 3600 with a range of 900 to 43200, 'on or after 15 July 2026' with 'Not authorized to perform sts:AssumeRoleWithWebIdentity', the ForAllValues, pull_request_target, non-ephemeral runner and actions-oidc-debugger warnings, and 'any GitHub user or repository could potentially assume the role'. It contradicts the stale lesson line 780 (item 1). (3) https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-availability-zones.html matched. It has at least three AZs, AZ code vs AZ ID with the use2-az1 and euw1-az1 examples, the November 2025 mapping change, the exact describe-availability-zones command, the regulatory/compliance sentence and constrained AZs. It also has a us-west-1 two-AZ footnote that the lesson omits (item 5).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 5, Part 8, third bullet (line 780): Old text contradicts the new material. The bullet says the `role-session-name` input "is not shown in the opened README snippet" and is named only on the lookup-events page. resources.md fact 54b says the README was re-opened on 2026-11-27 and does list `role-session-name`, with the description "Defaults to "GitHubActions", but may be changed if required". I opened the README and it says exactly that. FIX: Replace the parenthesis with: "the README lists `role-session-name` as an optional input that defaults to `GitHubActions` (fact 54b)". Keep the note that CloudTrail showing this name as `Username` is the team's inference.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lab.md — Step E4, first paragraph (line 416); also lesson.md Clean up, last bullet (line 824): The lab says not to create an OIDC provider because "its parameters are not verified in resources.md". That reason is out of date. resources.md section 2 now verifies `create-open-id-connect-provider` (`--url`, `--client-id-list`, at most 100 audiences, the skeleton/JSON route) and the delete command, and lesson Clean up gives both. FIX: Change the reason to "to keep the lab offline and free, and because a provider is not needed until you wire up a real repo". Point to lesson Clean up for the create and delete commands if the learner chooses to try it in their own account.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 3.14 (Secrets Manager, Parameter Store, KMS); lab.md has no matching step: This audit bullet is covered as prose, and the missing CLI page is honestly marked as not opened. It has no small worked example: section 6 and mistake 19 both say to limit the role to `/myapp/prod/*` or one secret ARN, but no policy JSON shows how, and no lab or exercise step practises it. FIX: Add a short permissions-policy statement that limits reads to one Parameter Store path or one secret ARN. Label it as assembled from fact 49 and the ARN rules in 3.10. Add an offline step that predicts its `EvalDecision` for an in-path and an out-of-path parameter. If the action name (for example `ssm:GetParameter`) cannot be verified on an opened page, mark it as unverified.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/solution.md — Part 2, Fault 2, 'Cause' and 'Rule' bullets: States as fact that `s3:ListBucket` needs the bucket ARN and object actions need `/*`. resources.md 17b says no opened page states this rule, and the lesson and quiz both caveat it. Carried over from the earlier review, still open. FIX: Add one sentence: "This is the content team's reading of AWS's sample policy; the simulator run in the lab is the real check."
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/resources.md — Fact 60; lesson.md 3.17 first paragraph: The AZ page (opened this round) says each Region has at least three AZs. It also footnotes that "Newer accounts can access two Availability Zones in US West (N. California)". The lesson states 'at least three' with no exception. The lab's E6 uses us-east-2, so the lab is not affected. FIX: Add the us-west-1 footnote to fact 60. Add one clause to 3.17 saying that a new account may see fewer AZs in some Regions (us-west-1: two). Tie it to the constrained-AZ point that is already there.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 3.13, paragraph 'Why the condition is the most important line' (line 279): Two problems in this paragraph. (a) "AWS does not support custom OIDC claims" appears twice. (b) It runs AWS's recommendation together with "At least one condition must be defined". The GitHub page presents that rule as GitHub's own prerequisite ("you must define at least one condition"), not as AWS's. FIX: Remove the duplicate sentence. Rewrite as: "IAM recommends evaluating `sub`. GitHub's page adds that you must define at least one condition so untrusted repositories cannot get tokens."
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 5, Part 7, sentence before the YAML block (line 736): The provenance note says "I added `contents: read`", in the first person. Every other note in the lesson says "the content team". FIX: Change to "the content team added `contents: read` and a checkout step, as the GitHub page shows".

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/resources.md. I added key-fact subsections 1.A to 1.G (facts 31-74), setup facts, reference code D-G, versions, 6 resources, advice and could-not-verify items. Each new heading is marked "(added 2026-11, deepening)". I corrected the intro line and two older lines that the new facts contradicted. The two assembled samples (E trust policy, G budget.json) are labelled assembled, not copied, and not run.

Audit bullets:
- OIDC federation (GitHub, sub conditions, configure-aws-credentials): VERIFIED
- Condition element and key condition keys: VERIFIED
- Confused-deputy problem: VERIFIED
- Secrets store (Secrets Manager, SSM) and KMS basics: PARTLY VERIFIED (KMS grants, key policy defaults and the get-secret-value page not opened)
- CloudTrail auditing: VERIFIED
- Multi-account structure and IAM Identity Center: PARTLY VERIFIED (setup steps not opened)
- Availability Zones, data residency, region choice for model access: PARTLY VERIFIED (supported-Regions page not opened)
- Cost Anomaly Detection, cost allocation tags, per-service attribution: PARTLY VERIFIED (backfill and IAM-principal pages not opened)
- Role ARN format: VERIFIED
- Delete/cleanup commands: VERIFIED (added in the earlier pass; not run)
- Complete budget.json: PARTLY VERIFIED (field names verified, file assembled and not run)
- Azure and Google equivalents: PARTLY VERIFIED (one identity page and one budget page each; no IAM role models or CLI)
- Shallow: Section 6 OIDC sentence: VERIFIED
- Shallow: budget.json not shown: PARTLY VERIFIED (same as above)
- Shallow: clean-up "look them up": VERIFIED

Still unconfirmed: whether AWS Budgets itself is free. The two AWS pages disagree on budget update frequency (up to 3 times a day vs at least once a day); both are noted in the file.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/. Closed every audit bullet from resources.md. New lesson material: sections 3.10-3.19 and Diagram 3 (OIDC), Parts 6b-9 in section 5, new limits, mistakes 15-23, prompts 4-6 and sources. Replaced the stale "not covered" statements. Code-check.md and CODE_CHECK.md list no 13.6 failures, so there were no code fixes.

Could not verify:
- Whether Budgets itself is free.
- GitHub's exact trust JSON. The OIDC and ExternalId policies are assembled and marked so.
- The OIDC-provider delete command.
- `cloudtrail:LookupEvents` (name inferred).
- Bedrock Region and model lists.

I could not use Grep. I located the audit section by reading file ranges. The cheatsheet's new section is numbered 10 and sits above section 9 (Links).
- Practice Builder: 13.6 practice files extended. Nothing was run, and the lesson was not edited. The audit file was too long to search without Grep, so I took the 13.6 work list from the audit's own 13.6 section. The lesson and resources already contained the new teaching, so I wrote only practice.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/

Changed (all additions marked "added 2026-11, deepening"):
- lab.md: extension steps E1 to E6 with expected output. E1, E2 and E4 run offline. E3, E5 and E6 are read-only and need an account. I also fixed the stale "role ARN not verified" sentence.
- exercise.md: Part 2, `condcheck.py`.
- debug.md: Part B with 3 new planted faults, symptoms only.
- solution.md: reference code, tests and answers for exercise Part 2 and debug Part B.
- rubric.md: Part 2 rubric with the four headings.
- quiz.md: questions 11 to 16, with answers.
- interview.md: questions 6 to 9 at senior level.

code-check.md showed no failures, so there were no code fixes.

Not verifiable from resources.md:
- `Null` with `"true"` is flagged as an inference.
- The CloudTrail output field names are not listed.
- The OIDC provider create parameters are not covered.

## History

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: LINKS CHECKED: (1) https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html matched (updates up to 3 times a day, 8-12 hours apart; delay note; SNS/email; actual vs forecasted; 80 percent IAM-policy action). (2) https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-service.html matched (create-role, attach-role-policy, put-role-policy; the EC2 trust policy; the privilege-escalation warning; PassRole). It also requires an instance profile for EC2, which resources.md omits. (3) https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html matched (34 Regions, region codes, the March 20, 2019 opt-in rule, get-region-opt-status and list-regions commands). Extra: https://docs.aws.amazon.com/cli/latest/reference/iam/simulate-principal-policy.html matched (does not perform API operations; EvalDecision values; single-result warning; --region/--profile global options).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/solution.md — Part 2, Fault 2 (Rule line); also debug.md symptom 2 and exercise.md audit codes LIST_ON_OBJECT_ARN / OBJECT_ACTION_ON_BUCKET_ARN: The solution states as fact that s3:ListBucket needs the bucket ARN and object actions need the /* ARN. resources.md 17b admits no page states this rule, and the lesson and quiz caveat it as the content team's reading. The solution gives no caveat. FIX: Add a one-line caveat in the Fault 2 'Rule' bullet, matching the lesson. Add to resources.md 17b that id_roles_create_for-service.html (opened this round) shows s3:ListBucket on arn:aws:s3:::example_bucket (a bucket ARN with no /*). That is supporting evidence, not a stated rule. Tell the learner the simulator run in the lab is the real check.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/resources.md — Section 2 and fact 18/19 (create-role page content): The create-for-service page says that for EC2 the role must be stored in an instance profile (create-instance-profile, add-role-to-instance-profile) and attached when the instance launches. resources.md omits this. The lesson and debug.md use an EC2 trust policy, and the lesson's glossary defines 'Instance profile' as the content team's gloss with no source. A learner may think the role alone is enough for an EC2 service. FIX: Add a fact to resources.md citing id_roles_create_for-service.html for the instance-profile requirement. Add one sentence in lesson 3.3 or step 1 of 'Step by step: the request' saying EC2 receives the role through an instance profile. Note that the lab does not launch EC2.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lab.md — Step 7, --query 'EvaluationResults[*].[EvalActionName,EvalDecision]': EvalActionName is used but is not in resources.md. I confirmed it on the simulate-principal-policy page, but the resource file lists only EvalDecision and ResourceSpecificResults. FIX: Add EvalActionName to fact 20 in resources.md, citing the simulate-principal-policy page.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 4 Diagram 1 and step 4 (first use of 'credential provider chain'): The term 'credential provider chain' appears in the Diagram 1 edge label before the step-by-step text defines it. Section 1 also uses 'CI/CD', 'Bedrock' and 'Vertex AI' without a gloss. FIX: Add a short parenthetical gloss at the diagram label, or add 'credential provider chain' to the section 3 glossary table. Add one-line glosses for CI/CD, Bedrock and Vertex AI in section 1.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md — Section 5 Part 1, bullet 'There is no Resource ... so the role is the resource': The bullet is cited to the roles page. That page supports only 'the trust policy is a resource-based policy attached to the role'. 'The role is the resource' is an inference. FIX: Label the sentence as the content team's reasoning, like the other inferences in the lesson, or reword it to 'the trust policy is attached to the role, so it needs no Resource'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/resources.md — Section 2, 'CLI global options' bullet: The --region and --profile descriptions are attributed to the simulate-principal-policy page. I checked, and it does give those descriptions ('The region to use. Overrides config/env settings.' and 'Use a specific profile from your credential file.'). The attribution is correct but unusual: these are global options, not facts about that command. FIX: Add a note that they are global options that appear on every CLI reference page, so the citation is not read as specific to simulate-principal-policy.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/resources.md (all 8 sections, 30 key facts, AWS-based). Could not verify: whether AWS Budgets is free or how many free budgets exist; the current latest AWS CLI version (docs show only sample output 2.27.41, and `aws update` from 2.36.0); a full untagged budget.json (the docs example is tag-filtered); the IAM role/policy console click path and IAM Identity Center setup; Free Tier plan service exclusions; Bedrock IAM action names (belongs to 15.1); Azure/GCP equivalents.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/lesson.md
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/: lab.md, exercise.md (offline Python IAM-style policy checker and budget checker), debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- The lab's untagged budget.json, `get-role`, and the delete commands (role, inline policy, budget) are not in resources.md. They are flagged as untested or to be confirmed with `aws ... help`.
- Budgets pricing and Free-plan limits are unverified. The lab says so.
- The lesson's own note says the `<role-arn>` format was not verified, so the lab has the learner copy the Arn from `create-role` output.
- I could not read the "Notes for the content team" section against 13.6 beyond the general cloud-account note. That note is applied (offline route given).
- Nothing was run.
