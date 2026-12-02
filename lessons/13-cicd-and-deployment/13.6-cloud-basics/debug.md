# 13.6 Debug task: a role that looks right and is not

**Time:** about 30 minutes. **Cost:** none if you work offline. With an AWS account you may also check with the simulator (see the lab). Use your own personal account only.

## Situation

A teammate wrote `make_files.py` to generate the policy files for a role. The role is for an agent service that **runs on EC2**. The requirements:

- The service may list one bucket, `agent-notes-demo-12345` (a made-up name).
- It may read and write notes (objects) in that bucket.
- It must never delete anything.
- It must not touch any other bucket.

The script runs without errors and the JSON is valid. Review found three problems, described below as symptoms. Find the cause of each, fix it, and prove each fix.

## The code

```python
import json

BUCKET = "agent-notes-demo-12345"
BUCKET_ARN = f"arn:aws:s3:::{BUCKET}"

trust = {
    "Version": "2012-10-17",
    "Statement": {
        "Effect": "Allow",
        "Principal": {"Service": "lambda.amazonaws.com"},
        "Action": "sts:AssumeRole",
    },
}

permissions = {
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "ListObjectsInBucket",
            "Effect": "Allow",
            "Action": ["s3:ListBucket"],
            "Resource": [f"{BUCKET_ARN}/*"],
        },
        {
            "Sid": "AllObjectActions",
            "Effect": "Allow",
            "Action": "s3:*Object",
            "Resource": [f"{BUCKET_ARN}/*"],
        },
    ],
}

with open("trust-policy.json", "w", encoding="utf-8") as f:
    json.dump(trust, f, indent=2)
with open("permissions-policy.json", "w", encoding="utf-8") as f:
    json.dump(permissions, f, indent=2)

print("aws iam create-role --role-name agent-notes-role "
      "--assume-role-policy-document file://trust-policy.json")
print("aws iam put-role-policy --role-name agent-notes-role "
      "--policy-name agent-notes-s3 --policy-document file://permissions-policy.json")
```

## Symptoms

1. **The role exists and its permissions look right, but the service on EC2 cannot become the role.** No temporary credentials arrive for the service.
2. **Reading and writing a note works in the simulator, but listing the bucket is denied.** The result is `implicitDeny` even though a list statement is present.
3. **A security reviewer simulates `s3:DeleteObject` on `arn:aws:s3:::agent-notes-demo-12345/notes.txt` and gets `allowed`.** The requirements say the service must never delete.

## Your job

1. For each symptom, write one or two sentences: which line is the cause, and which rule from the lesson explains it.
2. Fix `make_files.py`. Make the smallest change for each symptom. For symptom 3, find two different correct fixes and say which you prefer.
3. Prove each fix. Choose one:
   - With an account: run the generated files through `create-role`, `put-role-policy` and `simulate-principal-policy`, then delete the test role. Expected results after your fix: list on the bucket ARN `allowed`, get and put on `notes.txt` `allowed`, delete not `allowed`, list on another bucket `implicitDeny`.
   - Without an account: use your own `iamcheck.py` from the exercise on the generated files, and confirm the same results by hand for symptom 1 (a trust policy can only be proven by reading it against the requirement).
4. Write one sentence on how you would have caught each fault before a reviewer did.

Do not open `solution.md` until you have tried.

---

## Part B: trust policies for CI and a vendor (added 2026-11, deepening)

**Time:** about 30 minutes. **Cost:** none. Offline. You need your own `condcheck.py` from `exercise.md` Part 2 (`can_assume` and `audit_trust_conditions`). If you have not built it, do that first.

### Situation

The same teammate wrote `make_trust_files.py` for three more roles. All ARNs and names are made up. The requirements:

- **`ci` role:** only workflows of the repo `octo-org/octo-repo`, on the `main` branch, may assume it (through GitHub OIDC).
- **`deploy` role:** the same requirement, `main` branch of `octo-org/octo-repo` only.
- **`vendor` role:** a third-party vendor, account `111122223333`, may assume it. The vendor has told you the ExternalId it will send is `12345`.

The script runs and writes valid JSON.

### The code

```python
import json

HOST = "token.actions.githubusercontent.com"
PROVIDER = f"arn:aws:iam::123456789012:oidc-provider/{HOST}"
AUD = f"{HOST}:aud"
SUB = f"{HOST}:sub"

ci_trust = {
    "Version": "2012-10-17",
    "Statement": [{
        "Effect": "Allow",
        "Principal": {"Federated": PROVIDER},
        "Action": "sts:AssumeRoleWithWebIdentity",
        "Condition": {"StringEquals": {AUD: "sts.amazonaws.com"}},
    }],
}

deploy_trust = {
    "Version": "2012-10-17",
    "Statement": [{
        "Effect": "Allow",
        "Principal": {"Federated": PROVIDER},
        "Action": "sts:AssumeRoleWithWebIdentity",
        "Condition": {"StringEquals": {
            AUD: "sts.amazonaws.com",
            SUB: "repo:octo-org/octo-repo:*",
        }},
    }],
}

vendor_trust = {
    "Version": "2012-10-17",
    "Statement": [{
        "Effect": "Allow",
        "Principal": {"AWS": "arn:aws:iam::111122223333:root"},
        "Action": "sts:AssumeRole",
    }],
}

for name, doc in (("ci", ci_trust), ("deploy", deploy_trust), ("vendor", vendor_trust)):
    with open(f"{name}-trust.json", "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=2)
    print("wrote", f"{name}-trust.json")
```

### Symptoms

Test with `can_assume`. The provider principal is `("Federated", PROVIDER)`. The main-branch token has `sub` equal to `repo:octo-org/octo-repo:ref:refs/heads/main`, and every token has `aud` equal to `sts.amazonaws.com`.

4. **A token whose `sub` is `repo:evil-org/other-repo:ref:refs/heads/main` gets `allowed` on the `ci` role.** The requirement says only `octo-org/octo-repo`.
5. **The real main-branch token gets `implicitDeny` on the `deploy` role.** In a real pipeline the credentials step of the workflow would fail, even though the trust policy looks as if it names the right repo.
6. **A reviewer asks what stops another customer of the vendor from giving the vendor your role ARN.** The trust file has no answer: with an empty context, `can_assume` for `("AWS", "arn:aws:iam::111122223333:root")` returns `allowed`.

### Your job

1. For each symptom, write one or two sentences: which line is the cause, and which rule from the lesson explains it.
2. Fix `make_trust_files.py` with the smallest change for each symptom. For symptom 5 there is a tempting fix and a correct one. Say which is which and why.
3. Prove each fix with `can_assume`, and run `audit_trust_conditions` on the files before and after. Say which audit code would have caught each fault.
4. Write one sentence on how you would have caught each fault before a reviewer did.

Do not open the Part B answers in `solution.md` until you have tried.
