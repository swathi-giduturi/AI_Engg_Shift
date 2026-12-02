Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.6 Worked reference answers

## Part 1. Exercise: `iamcheck.py` (learning prototype)

### Reference code

```python
"""iamcheck.py - offline mini-checker for IAM-style policies. Learning prototype only."""
import json
import operator
import re
import sys

UNSUPPORTED = {"NotPrincipal", "NotAction", "NotResource", "Condition"}
OPS = {
    "GREATER_THAN": operator.gt,
    "LESS_THAN": operator.lt,
    "EQUAL_TO": operator.eq,
}


# ---------- A. loading ----------
def load_policy(path):
    with open(path, encoding="utf-8") as f:
        policy = json.load(f)
    if not isinstance(policy, dict) or "Statement" not in policy:
        raise ValueError("policy has no Statement")
    return policy


def statements(policy):
    st = policy["Statement"]
    if isinstance(st, dict):
        return [st]
    if isinstance(st, list):
        return st
    raise ValueError("Statement must be an object or a list")


def as_list(value):
    if value is None:
        return []
    return [value] if isinstance(value, str) else list(value)


# ---------- B. deciding ----------
def glob_match(pattern, value):
    regex = "".join(
        ".*" if ch == "*" else "." if ch == "?" else re.escape(ch) for ch in pattern
    )
    return re.fullmatch(regex, value) is not None


def _matches_any(patterns, value):
    return any(glob_match(p, value) for p in patterns)


def _check_statement(st):
    bad = UNSUPPORTED & set(st)
    if bad:
        raise ValueError(f"unsupported element: {sorted(bad)}")
    if st.get("Effect") not in ("Allow", "Deny"):
        raise ValueError("Effect must be Allow or Deny")


def decide(policy, action, resource):
    allowed = False
    for st in statements(policy):
        _check_statement(st)
        if not _matches_any(as_list(st.get("Action")), action):
            continue
        if not _matches_any(as_list(st.get("Resource")), resource):
            continue
        if st["Effect"] == "Deny":
            return "explicitDeny"      # a deny wins, whatever the order
        allowed = True
    return "allowed" if allowed else "implicitDeny"


# ---------- C. auditing ----------
def _bucket_part(arn):
    return arn.split(":::", 1)[-1]


def audit(policy, kind):
    if kind not in ("trust", "permissions"):
        raise ValueError("kind must be 'trust' or 'permissions'")
    findings = []

    def add(code, label):
        if (code, label) not in findings:
            findings.append((code, label))

    for i, st in enumerate(statements(policy)):
        _check_statement(st)
        label = st.get("Sid", f"#{i}")
        actions = as_list(st.get("Action"))
        resources = as_list(st.get("Resource"))

        if kind == "trust":
            if "Principal" not in st:
                add("NO_PRINCIPAL", label)
            if any(a != "sts:AssumeRole" for a in actions):
                add("TRUST_HAS_NON_ASSUME_ACTION", label)
            continue

        if "Principal" in st:
            add("PRINCIPAL_IN_PERMISSIONS", label)
        if st["Effect"] != "Allow":
            continue
        for a in actions:
            if a == "*" or a.endswith(":*"):
                add("FULL_WILDCARD_ACTION", label)
            elif ("*" in a or "?" in a) and glob_match(a, "s3:DeleteObject"):
                add("WILDCARD_GRANTS_DELETE", label)
            if a == "s3:ListBucket" and any("/" in _bucket_part(r) for r in resources):
                add("LIST_ON_OBJECT_ARN", label)
            if (a.startswith("s3:") and a.endswith("Object")
                    and any(r != "*" and "/" not in _bucket_part(r) for r in resources)):
                add("OBJECT_ACTION_ON_BUCKET_ARN", label)
        if "*" in resources:
            add("WILDCARD_RESOURCE", label)
    return findings


# ---------- D. budget alerts ----------
def threshold_amount(limit, notification):
    kind = notification.get("ThresholdType")
    value = notification.get("Threshold")
    if kind == "PERCENTAGE":
        return limit * value / 100
    if kind == "ABSOLUTE_VALUE":
        return float(value)
    raise ValueError(f"unknown ThresholdType: {kind}")


def would_alert(limit, notification, actual_spend, forecast_spend):
    kind = notification.get("NotificationType")
    if kind == "ACTUAL":
        spend = actual_spend
    elif kind == "FORECASTED":
        spend = forecast_spend
    else:
        raise ValueError(f"unknown NotificationType: {kind}")
    op = OPS.get(notification.get("ComparisonOperator"))
    if op is None:
        raise ValueError("unknown ComparisonOperator")
    return op(spend, threshold_amount(limit, notification))


def check_notifications(notifications):
    warnings = []
    kinds = {item["Notification"].get("NotificationType") for item in notifications}
    if "ACTUAL" not in kinds:
        warnings.append("NO_ACTUAL")
    if "FORECASTED" not in kinds:
        warnings.append("NO_FORECASTED")
    for item in notifications:
        subs = item.get("Subscribers") or []
        if not subs:
            warnings.append("NO_SUBSCRIBER")
        for s in subs:
            if s.get("SubscriptionType") not in ("EMAIL", "SNS"):
                raise ValueError("SubscriptionType must be EMAIL or SNS")
    return warnings


# ---------- E. command line ----------
def main(argv):
    usage = ("usage: iamcheck.py decide <policy> <action> <resource> | "
             "audit <trust|permissions> <policy>")
    try:
        if len(argv) == 5 and argv[1] == "decide":
            print(decide(load_policy(argv[2]), argv[3], argv[4]))
            return 0
        if len(argv) == 4 and argv[1] == "audit":
            findings = audit(load_policy(argv[3]), argv[2])
            if not findings:
                print("no findings")
                return 0
            for code, label in findings:
                print(f"{code} {label}")
            return 1
        raise ValueError(usage)
    except (OSError, ValueError) as err:   # JSONDecodeError is a ValueError
        print(f"error: {err}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

### A few tests (extend them to the whole table)

```python
import unittest
from iamcheck import decide, audit, threshold_amount, would_alert, check_notifications

B = "bucket-name"
GOOD = {"Version": "2012-10-17", "Statement": [
    {"Sid": "ListObjectsInBucket", "Effect": "Allow", "Action": ["s3:ListBucket"],
     "Resource": [f"arn:aws:s3:::{B}"]},
    {"Sid": "AllObjectActions", "Effect": "Allow", "Action": "s3:*Object",
     "Resource": [f"arn:aws:s3:::{B}/*"]},
]}
DENY = {"Sid": "NeverDeleteObjects", "Effect": "Deny", "Action": "s3:DeleteObject",
        "Resource": [f"arn:aws:s3:::{B}/*"]}


class T(unittest.TestCase):
    def test_decide(self):
        obj = f"arn:aws:s3:::{B}/notes.txt"
        self.assertEqual(decide(GOOD, "s3:GetObject", obj), "allowed")
        self.assertEqual(decide(GOOD, "s3:ListBucket", f"arn:aws:s3:::{B}/*"), "implicitDeny")
        self.assertEqual(decide(GOOD, "s3:ListBucket", "arn:aws:s3:::other-bucket"), "implicitDeny")
        self.assertEqual(decide(GOOD, "s3:DeleteObject", obj), "allowed")

    def test_deny_wins_in_any_order(self):
        obj = f"arn:aws:s3:::{B}/notes.txt"
        first = {"Statement": [DENY] + GOOD["Statement"]}
        last = {"Statement": GOOD["Statement"] + [DENY]}
        for p in (first, last):
            self.assertEqual(decide(p, "s3:DeleteObject", obj), "explicitDeny")
            self.assertEqual(decide(p, "s3:GetObject", obj), "allowed")

    def test_unsupported_raises(self):
        with self.assertRaises(ValueError):
            decide({"Statement": [{"Effect": "Allow", "NotAction": "s3:*", "Resource": "*"}]}, "s3:Get", "x")

    def test_audit(self):
        self.assertEqual(audit(GOOD, "permissions"), [("WILDCARD_GRANTS_DELETE", "AllObjectActions")])
        trust = {"Statement": {"Effect": "Allow", "Principal": {"Service": "ec2.amazonaws.com"},
                               "Action": "sts:AssumeRole"}}
        self.assertEqual(audit(trust, "trust"), [])

    def test_budget(self):
        n = {"Threshold": 80, "ThresholdType": "PERCENTAGE", "NotificationType": "ACTUAL",
             "ComparisonOperator": "GREATER_THAN"}
        self.assertEqual(threshold_amount(200, n), 160)
        self.assertFalse(would_alert(10, n, 8, 0))
        self.assertTrue(would_alert(10, n, 8.01, 0))
        self.assertEqual(check_notifications([{"Notification": n, "Subscribers": [
            {"Address": "x", "SubscriptionType": "EMAIL"}]}]), ["NO_FORECASTED"])


if __name__ == "__main__":
    unittest.main()
```

### Reasoning for each decision

- **One pass, deny returns early.** The lesson's rule is "an explicit deny overrides an explicit allow". Returning at the first matching `Deny` means order cannot matter, and the loop remembers an allow only as a flag. The three outcomes use the same words as the real simulator (`allowed`, `explicitDeny`, `implicitDeny`).
- **Own matcher, not `fnmatch`.** `fnmatch` gives special meaning to `[` and `]`, which IAM-style patterns do not use here. Translating `*` and `?` and escaping everything else with `re.escape` is safe for any input, and `re.fullmatch` makes sure the whole value must match. This is also why `s3:*Object` matches `s3:DeleteObject` but not `s3:ObjectTagging`.
- **`Statement` as dict or list.** The lesson's own trust policy uses a single object. A checker that only accepted lists would fail on the lesson's first sample.
- **Raise on unsupported elements.** `NotAction`, `NotResource` and `Condition` change the meaning of a statement. Ignoring them would give a confident wrong answer. A wrong `allowed` from a security tool is worse than an error.
- **Audit codes map to lesson mistakes.** `PRINCIPAL_IN_PERMISSIONS` and `TRUST_HAS_NON_ASSUME_ACTION` are mistake 3 (trust versus permissions). `WILDCARD_GRANTS_DELETE`, `FULL_WILDCARD_ACTION` and `WILDCARD_RESOURCE` are mistake 4. `LIST_ON_OBJECT_ARN` and `OBJECT_ACTION_ON_BUCKET_ARN` are mistake 5.
- **`FULL_WILDCARD_ACTION` is checked before the delete rule** so a plain `s3:*` is not reported twice.
- **Budget code is pure and takes the limit.** A percentage threshold only means money once you know the limit (200 and 80 gives 160). `NO_FORECASTED` encodes the team advice. `would_alert` only models the comparison. It does not model the delay: real budget data is updated up to three times a day, so an alert can come hours after the spend. State that limit in your own notes.
- **Exit codes.** 0 for clean, 1 for findings, 2 for bad input. A script that can run in a pipeline needs to tell "found problems" apart from "could not run".
- **Known limits of this prototype.** No `Condition`, no `NotAction`, no permissions boundaries, no resource-based policies, no case rules. It cannot replace the simulator or confirmation on the live account.

---

## Part 2. Debug task answers

### Fault 1: wrong principal in the trust policy (mistake 3)

- **Cause:** `"Principal": {"Service": "lambda.amazonaws.com"}`. The service runs on EC2, but the trust policy names Lambda as the only principal that may assume the role.
- **Rule:** the trust policy answers "who may assume this role?" and only a principal named in it may. The permissions can be perfect and the role still cannot be assumed by EC2.
- **Fix:** change to `"Service": "ec2.amazonaws.com"`, which is the lesson's reference trust policy.
- **How to catch it earlier:** read each file against its own question. For the trust file ask "does it name the service that will actually run the code?"

### Fault 2: bucket ARN versus object ARN (mistake 5)

- **Cause:** the `ListObjectsInBucket` statement has `"Resource": [f"{BUCKET_ARN}/*"]`. `s3:ListBucket` needs the bucket ARN with no `/*`.
- **Rule:** listing needs `s3:ListBucket` on the bucket ARN. Object actions need the ARN ending in `/*`. With the wrong ARN, no statement matches, so the result is `implicitDeny` (not `explicitDeny`, because nothing says no).
- **Fix:** `"Resource": [BUCKET_ARN]`.
- **How to catch it earlier:** simulate `s3:ListBucket` on the bucket ARN, or run your `iamcheck.py audit`, which reports `LIST_ON_OBJECT_ARN`.

### Fault 3: a wildcard that grants delete (mistake 4)

- **Cause:** `"Action": "s3:*Object"` matches every S3 action ending in "Object", including `DeleteObject`. The requirements said never delete.
- **Rule:** wildcards grant more than they look like. Nothing in the policy says no to delete, and one statement says yes.
- **Fix A (preferred): exact actions.** Use `"Action": ["s3:GetObject", "s3:PutObject"]`. Delete is then `implicitDeny` because nothing allows it. This is least privilege as the docs define it: grant only what the task needs. It also means a future action ending in "Object" is not granted by accident (our reasoning, not from the docs).
- **Fix B: keep the wildcard and add an explicit deny.** Add a `Deny` statement for `s3:DeleteObject` on `f"{BUCKET_ARN}/*"`. Delete is then `explicitDeny`, because a deny overrides an allow. It works, but the policy says yes and then no, which is harder to read, and it only blocks the one action you thought of.
- **How to catch it earlier:** simulate an action you did not mean to allow. Audit for any `*`.

### Fixed `make_files.py` (key parts)

```python
trust["Statement"]["Principal"] = {"Service": "ec2.amazonaws.com"}

permissions = {
    "Version": "2012-10-17",
    "Statement": [
        {"Sid": "ListObjectsInBucket", "Effect": "Allow",
         "Action": ["s3:ListBucket"], "Resource": [BUCKET_ARN]},
        {"Sid": "ReadWriteNotes", "Effect": "Allow",
         "Action": ["s3:GetObject", "s3:PutObject"], "Resource": [f"{BUCKET_ARN}/*"]},
    ],
}
```

### Expected results after the fix

| Request | Decision |
|---|---|
| `s3:ListBucket` on `arn:aws:s3:::agent-notes-demo-12345` | `allowed` |
| `s3:GetObject`, `s3:PutObject` on `.../notes.txt` | `allowed` |
| `s3:DeleteObject` on `.../notes.txt` | `implicitDeny` |
| `s3:ListBucket` on another bucket | `implicitDeny` |

If you chose fix B for fault 3, the delete row is `explicitDeny`. Either is correct for the requirement "never delete". Remember that the simulator can differ from the live environment, so confirm on a live account before relying on it. Delete any test role and budget you created.

---

## Part 3. Exercise Part 2: `condcheck.py` (learning prototype) (added 2026-11, deepening)

Not run by the content team. It imports `as_list`, `glob_match` and `statements` from the reference `iamcheck.py` in Part 1.

### Reference code

```python
"""condcheck.py - offline Condition evaluator and trust-policy audit. Learning prototype only."""
from iamcheck import as_list, glob_match, statements

OIDC_HOST = "token.actions.githubusercontent.com"
NEGATED = {"StringNotEquals", "StringNotLike"}
BASE_OPS = {"StringEquals", "StringNotEquals", "StringEqualsIgnoreCase",
            "StringLike", "StringNotLike", "Null"}


def _compare(base, actual, wanted):
    if base in ("StringEquals", "StringNotEquals"):
        return actual == wanted                      # case-sensitive
    if base == "StringEqualsIgnoreCase":
        return actual.lower() == wanted.lower()
    return glob_match(wanted, actual)                # StringLike, StringNotLike


def eval_condition(condition, context):
    ctx = {k.lower(): v for k, v in context.items()}  # key names: case-insensitive
    for op, pairs in condition.items():
        if_exists = op.endswith("IfExists")
        base = op[: -len("IfExists")] if if_exists else op
        if base not in BASE_OPS or (base == "Null" and if_exists):
            raise ValueError(f"unsupported condition operator: {op}")
        for key, wanted in pairs.items():
            values = as_list(wanted)
            present = key.lower() in ctx
            if base == "Null":
                # The opened pages show only "false" (key must exist).
                # "true" (key must be absent) is its mirror: an inference.
                if values not in (["true"], ["false"]):
                    raise ValueError(f"Null needs 'true' or 'false', got {values}")
                ok = present if values == ["false"] else not present
            elif not present:
                ok = if_exists or base in NEGATED     # missing-key rules
            else:
                hit = any(_compare(base, ctx[key.lower()], v) for v in values)
                ok = (not hit) if base in NEGATED else hit   # OR, or NOR if negated
            if not ok:
                return False                              # AND across keys and operators
    return True


def can_assume(policy, action, principal, context):
    kind, value = principal
    allowed = False
    for st in statements(policy):
        bad = {"NotPrincipal", "NotAction", "NotResource"} & set(st)
        if bad:
            raise ValueError(f"unsupported element: {sorted(bad)}")
        if st.get("Effect") not in ("Allow", "Deny"):
            raise ValueError("Effect must be Allow or Deny")
        if not any(glob_match(a, action) for a in as_list(st.get("Action"))):
            continue
        who = st.get("Principal")
        if who == "*":
            who_ok = True
        elif isinstance(who, dict):
            who_ok = value in as_list(who.get(kind))
        else:
            who_ok = False
        if not who_ok:
            continue
        if not eval_condition(st.get("Condition", {}), context):
            continue
        if st["Effect"] == "Deny":
            return "explicitDeny"
        allowed = True
    return "allowed" if allowed else "implicitDeny"


def _condition_keys(cond):
    out = {}
    for op, pairs in cond.items():
        for key, wanted in pairs.items():
            out.setdefault(key.lower(), []).append((op, as_list(wanted)))
    return out


def audit_trust_conditions(policy):
    findings = []

    def add(code, label):
        if (code, label) not in findings:
            findings.append((code, label))

    for i, st in enumerate(statements(policy)):
        if st.get("Effect") != "Allow":
            continue
        label = st.get("Sid", f"#{i}")
        principal = st.get("Principal")
        who = principal if isinstance(principal, dict) else {}
        cond = st.get("Condition", {})
        keys = _condition_keys(cond)
        if any(op.startswith("ForAllValues:") for op in cond):
            add("FORALLVALUES_IN_ALLOW", label)
        if any(OIDC_HOST in f for f in as_list(who.get("Federated"))):
            sub, aud = f"{OIDC_HOST}:sub", f"{OIDC_HOST}:aud"
            if not cond:
                add("OIDC_NO_CONDITION", label)
            else:
                if sub not in keys:
                    add("OIDC_NO_SUB", label)
                if aud not in keys:
                    add("OIDC_NO_AUD", label)
            for op, vals in keys.get(sub, []):
                if any("*" in v or "?" in v for v in vals):
                    if op == "StringEquals":
                        add("OIDC_STRINGEQUALS_WILDCARD", label)
                    elif "Like" in op:
                        add("OIDC_SUB_BROAD", label)
        if "AWS" in who and "sts:externalid" not in keys:
            add("EXTERNALID_MISSING", label)
    return findings


def parse_arn(arn):
    parts = arn.split(":", 5)
    if len(parts) != 6 or parts[0] != "arn":
        raise ValueError(f"not a full ARN: {arn}")
    return dict(zip(("arn", "partition", "service", "region", "account", "resource"), parts))


def arn_kind(arn):
    p = parse_arn(arn)
    svc, res = p["service"], p["resource"]
    if svc == "iam" and res.startswith("role/"):
        return "role"
    if svc == "iam" and res == "root":
        return "account-root"
    if svc == "iam" and res.startswith("oidc-provider/"):
        return "oidc-provider"
    if svc == "sts" and res.startswith("assumed-role/"):
        return "role-session"
    return "other"


def expand_short_arn(arn):
    parts = arn.split(":")
    if len(parts) < 6:
        parts += ["*"] * (6 - len(parts))
    return ":".join(parts)


def id_kind(identifier):
    kinds = {"AKIA": "long-term access key", "ASIA": "temporary access key",
             "AROA": "role", "AIDA": "user"}
    return kinds.get(identifier[:4], "unknown")
```

### Tests (`test_condcheck.py`)

```python
import unittest
from condcheck import (eval_condition, can_assume, audit_trust_conditions,
                       parse_arn, arn_kind, expand_short_arn, id_kind)

HOST = "token.actions.githubusercontent.com"
AUD, SUB = f"{HOST}:aud", f"{HOST}:sub"
MAIN = "repo:octo-org/octo-repo:ref:refs/heads/main"
EVIL = "repo:evil-org/other-repo:ref:refs/heads/main"
PROVIDER = f"arn:aws:iam::123456789012:oidc-provider/{HOST}"
VENDOR = "arn:aws:iam::111122223333:root"
WEB = ("Federated", PROVIDER)


def oidc(condition):
    return {"Version": "2012-10-17", "Statement": [{
        "Effect": "Allow", "Principal": {"Federated": PROVIDER},
        "Action": "sts:AssumeRoleWithWebIdentity", "Condition": condition}]}


def vendor(condition=None):
    st = {"Effect": "Allow", "Principal": {"AWS": VENDOR}, "Action": "sts:AssumeRole"}
    if condition:
        st["Condition"] = condition
    return {"Version": "2012-10-17", "Statement": [st]}


CI = oidc({"StringEquals": {AUD: "sts.amazonaws.com", SUB: MAIN}})
ACT = "sts:AssumeRoleWithWebIdentity"
OK_CTX = {AUD: "sts.amazonaws.com", SUB: MAIN}
EVIL_CTX = {AUD: "sts.amazonaws.com", SUB: EVIL}


class T(unittest.TestCase):
    def test_ci(self):
        self.assertEqual(can_assume(CI, ACT, WEB, OK_CTX), "allowed")
        self.assertEqual(can_assume(CI, ACT, WEB, EVIL_CTX), "implicitDeny")
        self.assertEqual(can_assume(CI, ACT, WEB, {AUD: "sts.amazonaws.com"}), "implicitDeny")
        self.assertEqual(audit_trust_conditions(CI), [])

    def test_aud_only(self):
        p = oidc({"StringEquals": {AUD: "sts.amazonaws.com"}})
        self.assertEqual(can_assume(p, ACT, WEB, EVIL_CTX), "allowed")
        self.assertEqual(audit_trust_conditions(p), [("OIDC_NO_SUB", "#0")])

    def test_wildcards(self):
        star = "repo:octo-org/octo-repo:*"
        eq = oidc({"StringEquals": {AUD: "sts.amazonaws.com", SUB: star}})
        like = oidc({"StringEquals": {AUD: "sts.amazonaws.com"}, "StringLike": {SUB: star}})
        self.assertEqual(can_assume(eq, ACT, WEB, OK_CTX), "implicitDeny")
        self.assertEqual(audit_trust_conditions(eq), [("OIDC_STRINGEQUALS_WILDCARD", "#0")])
        self.assertEqual(can_assume(like, ACT, WEB, OK_CTX), "allowed")
        self.assertEqual(audit_trust_conditions(like), [("OIDC_SUB_BROAD", "#0")])

    def test_vendor(self):
        who = ("AWS", VENDOR)
        bare = vendor()
        self.assertEqual(audit_trust_conditions(bare), [("EXTERNALID_MISSING", "#0")])
        self.assertEqual(can_assume(bare, "sts:AssumeRole", who, {}), "allowed")
        fixed = vendor({"StringEquals": {"sts:ExternalId": "12345"}})
        self.assertEqual(audit_trust_conditions(fixed), [])
        self.assertEqual(can_assume(fixed, "sts:AssumeRole", who, {}), "implicitDeny")
        self.assertEqual(can_assume(fixed, "sts:AssumeRole", who,
                                    {"sts:ExternalId": "12345"}), "allowed")

    def test_missing_keys_and_values(self):
        k = "aws:PrincipalTag/team"
        self.assertFalse(eval_condition({"StringEquals": {k: "agents"}}, {}))
        self.assertTrue(eval_condition({"StringNotLike": {k: "x*"}}, {}))
        self.assertTrue(eval_condition({"StringEqualsIfExists": {k: "agents"}}, {}))
        self.assertFalse(eval_condition({"Null": {"aws:TokenIssueTime": "false"}}, {}))
        self.assertTrue(eval_condition({"Null": {"aws:TokenIssueTime": "false"}},
                                       {"AWS:TokenIssueTime": "2026-11-27T10:00:00Z"}))
        env = ["dev", "test"]
        self.assertTrue(eval_condition({"StringEquals": {"t": env}}, {"t": "test"}))
        self.assertFalse(eval_condition({"StringNotEquals": {"t": env}}, {"t": "test"}))
        self.assertTrue(eval_condition({"StringNotEquals": {"t": env}}, {"t": "prod"}))
        self.assertTrue(eval_condition({"StringEqualsIgnoreCase": {"t": "TEST"}}, {"t": "test"}))
        self.assertFalse(eval_condition({"StringEquals": {"t": "TEST"}}, {"t": "test"}))

    def test_errors(self):
        with self.assertRaises(ValueError):
            eval_condition({"ForAllValues:StringEquals": {"k": "v"}}, {})
        with self.assertRaises(ValueError):
            eval_condition({"Null": {"k": "maybe"}}, {})

    def test_arn(self):
        p = parse_arn("arn:aws:iam::123456789012:role/S3Access")
        self.assertEqual((p["service"], p["region"], p["resource"]), ("iam", "", "role/S3Access"))
        self.assertEqual(arn_kind("arn:aws:sts::123456789012:assumed-role/Accounting-Role/Mary"),
                         "role-session")
        self.assertEqual(arn_kind(PROVIDER), "oidc-provider")
        self.assertEqual(arn_kind(VENDOR), "account-root")
        self.assertEqual(expand_short_arn("arn:aws:sqs"), "arn:aws:sqs:*:*:*")
        self.assertEqual(id_kind("AKIAEXAMPLE"), "long-term access key")
        self.assertEqual(id_kind("ASIAEXAMPLE"), "temporary access key")
        with self.assertRaises(ValueError):
            parse_arn("arn:aws:sqs")


if __name__ == "__main__":
    unittest.main()
```

**Expected output** of `python3 test_condcheck.py` (the time will differ):

```text
.......
----------------------------------------------------------------------
Ran 7 tests in 0.00Xs

OK
```

### Reasoning for each decision

- **Import from Part 1.** The `*` and `?` matcher already exists and is already safe (escaped, whole-value). Writing a second one would be two places for the same bug.
- **Fail closed on unknown operators.** `ForAllValues:`, `IpAddress` and the rest change the meaning of a condition. Ignoring one would turn "refuse" into "allow". The audit reports `FORALLVALUES_IN_ALLOW` separately, because the lesson and the README both warn that it is true when a claim is absent or misspelled.
- **The missing-key rules sit in one place** (`elif not present`). Most Condition bugs live there, so one line makes them easy to read and test: false, except negated or `IfExists`.
- **Negated operators use "none may match".** The code computes `hit` as "any value matches" and flips it for negated operators. That gives NOR for several values, the rule in 3.11.
- **`Null` with `"true"` is an inference.** The pages in `resources.md` show only `"false"`. The comment says so. A checker should mark what it assumes.
- **`can_assume` mirrors `decide`.** Same three result words and deny-first, so you reuse the same mental model. The new parts are only the principal match and the condition.
- **The audit separates two wildcard cases.** `StringEquals` with `*` is a bug that locks everyone out (symptom 5 below). `StringLike` with `*` works but is wide: any branch, pull-request merge branch or environment in that repo. They have opposite risks, so they get different codes.
- **`OIDC_NO_SUB` is not reported when there is no condition at all.** `OIDC_NO_CONDITION` already says it, and one fault should give one finding.
- **`EXTERNALID_MISSING` is a prompt to review.** It also fires for your own account, where an ExternalId is not needed. The exercise says so. A noisy rule is acceptable if it is labelled, and it fails safe.
- **Known limits.** One value per context key, six operators, no `ForAnyValue`, no policy variables, no `Principal` forms beyond `*` and a dict, no real STS checks (token signature, provider registration, `azp`). It does not replace a test in a real account.

---

## Part 4. Debug task Part B answers (added 2026-11, deepening)

### Fault 4: the `ci` trust policy has no `sub` condition (mistake 15)

- **Cause:** the `Condition` holds only the `aud` line. Every token that GitHub signs for AWS has the audience `sts.amazonaws.com`, whoever owns the repo.
- **Rule:** at least one `sub` condition is needed so untrusted repositories cannot get tokens. Without it "any GitHub user or repository could potentially assume the role".
- **Fix:** add `SUB: "repo:octo-org/octo-repo:ref:refs/heads/main"` to the `StringEquals` block.
- **Caught by:** `OIDC_NO_SUB`. **Earlier:** make "does the trust policy name a `sub`?" a review question for every OIDC role.

### Fault 5: `StringEquals` with a `*` in the `sub` (mistakes 16 and 17)

- **Cause:** `StringEquals` compares the whole value literally. The string `repo:octo-org/octo-repo:*` never equals a real `sub`, so nothing matches, and the result is `implicitDeny`. In CI the credentials step fails with a "Not authorized to perform sts:AssumeRoleWithWebIdentity" style message (the message is the README's wording for a mismatch; that this exact case gives it is the team's expectation, untested).
- **Tempting fix:** change the operator to `StringLike`. It works, but the requirement was the `main` branch only. `repo:octo-org/octo-repo:*` allows every branch, pull-request merge branch and environment in the repo, so a pull request's workflow could assume a deploy role.
- **Correct fix:** keep `StringEquals` and write the exact value `repo:octo-org/octo-repo:ref:refs/heads/main`. If your repo uses the immutable `sub` form from July 2026, check the real token and use that form instead.
- **Caught by:** `OIDC_STRINGEQUALS_WILDCARD` before, and `OIDC_SUB_BROAD` if you took the tempting fix. **Earlier:** run the workflow once on a branch, and compare the real `sub` with the policy.

### Fault 6: the vendor role has no ExternalId (mistake 18)

- **Cause:** the trust policy trusts the vendor's account with no condition. That is the confused-deputy gap: another customer of the vendor can ask the vendor to act on your role ARN, and the vendor, a more privileged entity, will.
- **Rule:** for a third party, the trust policy requires `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` with the value the vendor gave you. (A missing key makes `StringEquals` false, so a request with no ExternalId is refused.)
- **Fix:** add `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` to the statement. `12345` is AWS's example and the value in this task. In real life use the unique value the vendor provides.
- **Caught by:** `EXTERNALID_MISSING`. **Earlier:** a rule for the team: no trust policy for a vendor account without an `ExternalId` condition.

### Fixed `make_trust_files.py` (key parts)

This is a fragment, not a whole file. Paste these lines into your `make_trust_files.py` after the three dictionaries (`ci_trust`, `deploy_trust`, `vendor_trust`) are defined and before the final `for name, doc in (...)` loop that writes the files. Run alone, they fail with `NameError` because the dictionaries do not exist yet. (Equivalent: edit the values inside the dictionaries directly.)

```python
ci_trust["Statement"][0]["Condition"]["StringEquals"][SUB] = (
    "repo:octo-org/octo-repo:ref:refs/heads/main")
deploy_trust["Statement"][0]["Condition"]["StringEquals"][SUB] = (
    "repo:octo-org/octo-repo:ref:refs/heads/main")
vendor_trust["Statement"][0]["Condition"] = {"StringEquals": {"sts:ExternalId": "12345"}}
```

### Expected results after the fix

| Request | Decision |
|---|---|
| `ci` role, main-branch token | `allowed` |
| `ci` role, `repo:evil-org/other-repo:ref:refs/heads/main` token | `implicitDeny` |
| `deploy` role, main-branch token | `allowed` |
| `deploy` role, a pull-request merge branch token | `implicitDeny` |
| `vendor` role, empty context | `implicitDeny` |
| `vendor` role, context `{"sts:ExternalId": "12345"}` | `allowed` |
| `audit_trust_conditions` on all three files | `[]` |

Your offline checker does not check the token signature, the provider registration, or what happens in a real account. Confirm important results on a live account, and delete any test roles you made.
