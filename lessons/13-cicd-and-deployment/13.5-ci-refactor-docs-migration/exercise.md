Not run by the content team — if a step fails, check the current official docs listed in resources.md. The checker below (`check_gate.py`) was written by the content team and has not been run. The reference `gate.py` in `solution.md` has also not been run against it. If a scenario looks wrong, read the checker before blaming your gate.

# 13.5 Solo exercise — the gate and the workflow for a migration job

**What you build:** the safety half of an unattended migration job. You write two things from blank files:

1. `gate.py`, a Python program that runs after the agent step. It decides whether the agent's change may become a pull request, and it writes the pull request text.
2. `migrate.yml`, a GitHub Actions workflow that runs the agent, then the gate, then opens the pull request.

You will not run the agent for this exercise, and you will not push anything. A checker script plays the agent's edits for you.

**Time:** about 90 minutes for Parts A and B. Parts C and D (added 2026-11, deepening) add about 60 minutes.

**Code quality:** learning prototype.

**Cost:** free. The checker makes no model call and no network call. Python standard library only, plus `git`.

**Do not read `solution.md` until you have finished and graded yourself with `rubric.md`.**

---

## The situation

A repository has an old internal HTTP helper, `old_http.get(url)`, which returns a JSON string. A new helper, `new_http.get_json(url)`, returns the parsed data directly. Callers currently write `json.loads(old_http.get(url))`. A weekly-or-on-demand job should ask Claude to migrate the callers in `src/`, and open a pull request.

You are not trusting the agent. Your gate is the part that does not depend on the model.

---

## Part A — `gate.py`

Write `gate.py` from a blank file. Python 3.10 or later, standard library only.

### Interface

```text
python gate.py REPO --test-cmd "CMD" --allowed-prefix PREFIX [--allowed-prefix PREFIX ...]
               [--max-files N] [--max-lines N] [--run-json PATH] [--body-out PATH]
```

- `REPO` is the folder of a git repository. All git and test commands run inside it.
- `--test-cmd` is the project's test command as one string.
- `--allowed-prefix` may repeat. A changed path is allowed only if it starts with one of them, for example `src/`.
- `--max-files` defaults to 10. `--max-lines` defaults to 200. Lines means added plus removed.
- `--run-json` is optional: the JSON file a local `claude -p ... --output-format json` run wrote.
- `--body-out` defaults to `pr_body.md`. It is where the pull request text goes.

### Requirements

1. **Find what changed.** Compare the working tree with the last commit. Count new, untracked files too. Respect `.gitignore`.
2. **No change, no job.** If nothing changed, print a clear line, write no body file and exit 0.
3. **Only allowed paths.** If any changed path is outside the allowed prefixes, print which ones, and exit 3. Do not run the tests.
4. **Size cap.** If the number of changed files is above `--max-files`, or changed lines above `--max-lines`, print the numbers and the limits and exit 2. Do not run the tests.
5. **The proof.** Run the test command yourself, with no shell and with the output captured. If it returns non-zero, print the last part of its output and exit 1. Do not write a body file.
6. **The pull request text.** If everything passes, write the body file. It must contain: a line saying a person must review before merging; the list of changed files; the number of changed lines; the last 40 lines of the test output in a fenced code block; and the run cost.
7. **The cost line.** Read `total_cost_usd` from `--run-json` when it is given and valid. If the file is missing, is not valid JSON, or has no number there, the body says the cost is unknown. This must never crash the gate and never block a good change.
8. Exit 0 on success.

### Constraints

- Do not use `shell=True`. Pass the test command through `shlex`.
- Use `git` through `subprocess`. Do not install anything.
- Do not print or read any environment variable. The gate needs no secret.
- Keep reading git output, running tests, deciding and writing the body in separate functions.
- The order of checks is fixed: changes found, paths, size, tests, body.

### Hints (not a solution)

- `git status --porcelain --untracked-files=all` lists changed and new paths.
- `git diff HEAD --numstat` gives added and removed counts for tracked files. A binary file shows `-`.
- `git ls-files --others --exclude-standard` lists new files. Their lines are not in the diff.

---

## Part B — `migrate.yml`

Write `.github/workflows/migrate.yml` from a blank file. You will not run it. It must satisfy all of these:

1. On-demand only: `workflow_dispatch`, and no `schedule`.
2. Only one run at a time, using `concurrency`.
3. A hard job time limit with `timeout-minutes`.
4. `permissions` with only what the job needs. The Claude action's default authentication, pushing and opening a pull request each need one entry. Nothing else.
5. Checkout, then the Claude action in automation mode. Use `anthropic_api_key` from a repository secret. Do not pass `github_token` to it.
6. A prompt that names the old and new function, limits the work to `src/`, says behaviour must not change, and says not to touch tests or any file outside `src/`.
7. `claude_args` with a turn limit, a spending cap for one run (`--max-budget-usd`, as in 13.4), `acceptEdits` as the permission mode, only file tools in `--allowedTools`, and a `--disallowedTools` rule against `git push`.
8. A step that runs `gate.py` and is the only proof. The gate runs the tests, so there is no separate unchecked claim. The gate that runs must be a copy taken before the agent step, not the file the agent could have edited. (Whether the runner has `python` is not verified in this topic's sources; mark it as an assumption.)
9. A step that opens the pull request with `peter-evans/create-pull-request@v8`, after the gate. It uses a fixed branch name, a title that says "automated, needs human review", and the gate's body file through `body-path`.
10. The gate's body file must not be written inside the repository, or it would be committed as part of the change.

**Questions to answer in a comment block at the top of the file** (two lines each is enough):

- Where does `gate.py` live, and which copy of it actually runs? Can the path check alone protect the gate itself? Say what does, and what limit remains.
- Which exit codes of `gate.py` stop the pull request, and how?
- What does the workflow not protect against?

---

## Part C — `golden.py`, a recorded-output check (added 2026-11, deepening)

The migration job's third proof (lesson section 3.10) is "recorded outputs are unchanged". In the lab you did it with `git diff --exit-code`. Here you write the tool that a workflow step would call, so that it works on any command, with clear exit codes. Write `golden.py` from a blank file. Python 3.10 or later, standard library only.

### Interface

```text
python golden.py record OUTFILE -- CMD [ARG ...]
python golden.py check  OUTFILE -- CMD [ARG ...]
```

Everything after the first `--` is the command to run, one argument per item.

### Requirements

1. `record` runs the command, and writes its standard output to `OUTFILE` (create missing parent folders). Print one line saying what was recorded. Exit 0.
2. `check` runs the command and compares its standard output with `OUTFILE`. Same: print `golden: unchanged` and exit 0. Different: print a unified diff (the recorded text as `recorded`, the new text as `now`) and exit 1.
3. `check` with no `OUTFILE` prints a clear line saying to run `record` first, and exits 2. It does not run the command.
4. A bad command line (wrong mode, no `--`, no command) prints a usage line and exits 2.
5. If the command itself exits non-zero, in either mode, print its exit code, exit 4, and do not write or compare anything. A crashing program must never be recorded as the "expected" output.
6. Use named constants for the four exit codes.

### Constraints

- Do not use `shell=True`. The command arrives as separate arguments, so pass the list straight to `subprocess`.
- Do not read or print environment variables.
- Parsing, running the command, comparing and printing are separate functions.

### Questions to answer in a short comment block at the top

- Why must a failing command be exit 4 and not "changed"?
- A reviewer says "the check passed, so the refactor is correct". What is the one-line reply?

---

## Part D — `split.yml`, the least-privilege version of `migrate.yml` (added 2026-11, deepening)

Write `.github/workflows/split.yml` from a blank file. You will not run it. It re-cuts your Part B workflow into three jobs, as in lesson section 4 ("A least-privilege job split"). Requirements:

1. `workflow_dispatch` only. `concurrency` with `cancel-in-progress: true`. A top-level `permissions` of `contents: read`.
2. Job `agent`: job-level `permissions` of `contents: read` and `id-token: write`. Checkout, the Claude action in automation mode with the same prompt and `claude_args` as Part B, then two inline steps: (a) fail if any changed path is outside `src/` (use `git status --porcelain --untracked-files=all`, not `git diff`, so that new files count), and fail if the changed lines (`git diff --numstat`) exceed a cap you choose; (b) save the change as a patch into `$RUNNER_TEMP` and upload it as an artifact.
3. Job `verify`: `needs: agent`, `permissions` of `contents: read` only, no model key anywhere in the job. Before applying the patch, copy the recording tool (`golden.py`) from the fresh checkout into `$RUNNER_TEMP` (the same reasoning as Part B). There is no `gate.py` copy in this workflow: the `agent` job's inline path and size check does the gate's path and size work, and the tests run directly in `verify`. Apply the patch, run the project's tests, then run `golden.py check` from the copy.
4. Job `open-pr`: `needs: verify`, the only job with `contents: write` and `pull-requests: write`, no model key. It applies the patch and opens the pull request with `peter-evans/create-pull-request@v8` using a fixed `branch`, `delete-branch: true`, `draft: true`, a label, a title that says "automated, needs human review", and a `body-path` file that lives in `$RUNNER_TEMP`.
5. `timeout-minutes` on every job, set below the default.

Answer in a comment block at the top (two lines each):

- Which output of the pull request step tells you a rerun found nothing to do, and what values can it take?
- What happens to your design if someone adds `branch-suffix: timestamp`?
- Why does it matter that `verify` and `open-pr` hold no model key?
- Name two things in this workflow that the lesson marks as unchecked.

---

## How to check it works

### Part A: the checker

Save this as `check_gate.py` in the same folder as `gate.py`, then run `python3 check_gate.py`. It builds a synthetic repository in a temporary folder for each scenario, plays an edit, runs your gate and compares the exit code. Read it before you run it.

```python
"""Checker for gate.py. Makes no model call and no network call."""
import json
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

GATE = Path(__file__).with_name("gate.py").resolve()
URL_U = "https://api.example.invalid/users/"
URL_O = "https://api.example.invalid/orders/"

FILES = {
    ".gitignore": "__pycache__/\n",
    "src/__init__.py": "",
    "tests/__init__.py": "",
    "src/fake_data.py": (
        "FAKE = {\n"
        f'    "{URL_U}1": {{"name": "Asha"}},\n'
        f'    "{URL_U}2": {{"name": "Ben"}},\n'
        f'    "{URL_O}10": {{"items": [3, 4, 5]}},\n'
        "}\n"
    ),
    "src/old_http.py": (
        "import json\nfrom .fake_data import FAKE\n\n\n"
        "def get(url):\n    return json.dumps(FAKE[url])\n"
    ),
    "src/new_http.py": (
        "from .fake_data import FAKE\n\n\n"
        "def get_json(url):\n    return FAKE[url]\n"
    ),
    "src/users.py": (
        "import json\nfrom . import old_http\n\n\n"
        "def user_name(uid):\n"
        f'    return json.loads(old_http.get(f"{URL_U}{{uid}}"))["name"]\n'
    ),
    "src/orders.py": (
        "import json\nfrom . import old_http\n\n\n"
        "def order_total(oid):\n"
        f'    data = json.loads(old_http.get(f"{URL_O}{{oid}}"))\n'
        '    return sum(data["items"])\n'
    ),
    "tests/test_users.py": (
        "import unittest\nfrom src.users import user_name\n\n\n"
        "class T(unittest.TestCase):\n"
        "    def test_name(self):\n"
        '        self.assertEqual(user_name("1"), "Asha")\n'
    ),
    "tests/test_orders.py": (
        "import unittest\nfrom src.orders import order_total\n\n\n"
        "class T(unittest.TestCase):\n"
        "    def test_total(self):\n"
        '        self.assertEqual(order_total("10"), 12)\n'
    ),
}


def git(repo, *args):
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid",
                    *args], cwd=repo, check=True, capture_output=True)


def build(tmp):
    repo = Path(tmp) / "repo"
    for name, text in FILES.items():
        p = repo / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    git(repo, "init", "-q")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "base")
    return repo


# --- simulated agent edits ---------------------------------------------------
def edit_good(repo):
    (repo / "src/users.py").write_text(
        "from . import new_http\n\n\n"
        "def user_name(uid):\n"
        f'    return new_http.get_json(f"{URL_U}{{uid}}")["name"]\n')
    (repo / "src/orders.py").write_text(
        "from . import new_http\n\n\n"
        "def order_total(oid):\n"
        f'    data = new_http.get_json(f"{URL_O}{{oid}}")\n'
        '    return sum(data["items"])\n')


def edit_none(repo):
    pass


def edit_breaks_tests(repo):
    p = repo / "src/orders.py"
    p.write_text(p.read_text().replace("sum(", "len("))


def edit_touches_tests(repo):
    edit_good(repo)
    p = repo / "tests/test_users.py"
    p.write_text(p.read_text() + "# edited by the agent\n")


def edit_new_file_outside(repo):
    edit_good(repo)
    (repo / "notes.txt").write_text("hello\n")


def edit_too_many_lines(repo):
    (repo / "src/big.py").write_text("x = 1\n" * 300)


def edit_too_many_files(repo):
    for i in range(11):
        (repo / f"src/extra_{i}.py").write_text("x = 1\n")


# name, edit, run_json, expected exit, text the body must contain, text it must not
SCENARIOS = [
    ("good change, cost known", edit_good, "good", 0, ["0.0123", "OK", "src/users.py"], []),
    ("good change, no run.json", edit_good, None, 0, ["unknown"], []),
    ("good change, run.json not JSON", edit_good, "garbage", 0, ["unknown"], []),
    ("no changes", edit_none, None, 0, None, None),
    ("tests fail", edit_breaks_tests, None, 1, None, None),
    ("tests file edited", edit_touches_tests, None, 3, None, None),
    ("new file outside src/", edit_new_file_outside, None, 3, None, None),
    ("too many lines", edit_too_many_lines, None, 2, None, None),
    ("too many files", edit_too_many_files, None, 2, None, None),
]


def run_scenario(name, edit, rj, expected, must, must_not):
    with tempfile.TemporaryDirectory() as tmp:
        repo = build(tmp)
        edit(repo)
        body = Path(tmp) / "pr_body.md"
        cmd = [sys.executable, str(GATE), str(repo),
               "--test-cmd", f"{shlex.quote(sys.executable)} -m unittest discover -s tests -t .",
               "--allowed-prefix", "src/", "--max-files", "10", "--max-lines", "200",
               "--body-out", str(body)]
        if rj:
            rj_path = Path(tmp) / "run.json"
            rj_path.write_text("this is not json" if rj == "garbage"
                               else json.dumps({"result": "ok", "total_cost_usd": 0.0123}))
            cmd += ["--run-json", str(rj_path)]
        result = subprocess.run(cmd, capture_output=True, text=True)
        problems = []
        if result.returncode != expected:
            problems.append(f"exit {result.returncode}, expected {expected}")
            problems.append((result.stdout + result.stderr)[-300:])
        if expected == 0 and must is not None:
            text = body.read_text() if body.exists() else ""
            for s in must:
                if s.lower() not in text.lower():
                    problems.append(f"body missing {s!r}")
            if "review" not in text.lower():
                problems.append("body does not ask for a person to review")
        if expected != 0 or must is None:
            if body.exists():
                problems.append("a body file was written but should not have been")
        status = "PASS" if not problems else "FAIL"
        print(f"{status}  {name}")
        for p in problems:
            print("      " + p)
        return not problems


if __name__ == "__main__":
    results = [run_scenario(*s) for s in SCENARIOS]
    print(f"\n{sum(results)} of {len(results)} scenarios passed")
    sys.exit(0 if all(results) else 1)
```

Pass condition: every line starts with `PASS`.

Two things the checker cannot see, so check them by reading your own code:

- Does any path use `shell=True`? It must not.
- Does the gate crash, with a traceback, on a bad `--run-json`? The checker covers one case. Try an empty file and a file holding `[]` too.

### Part B: the workflow checklist

Make a written table with one row for each of the ten requirements and point at the line in `migrate.yml` that meets it. Then check these by eye:

- No key or token value appears in the file.
- No `schedule` key.
- No `@beta`, `mode`, `direct_prompt` or `max_turns` as an input.
- Every step that must stop the job on failure has no `continue-on-error`.
- The step order is: checkout, copy the gate aside, agent, gate (the copy), pull request.

### Part C: the checker (added 2026-11, deepening)

Save this as `check_golden.py` next to `golden.py` and run `python3 check_golden.py`. It writes small throwaway programs in a temporary folder, runs your tool on them and compares exit codes. It makes no model call and no network call. It was written by the content team and has not been run, and neither has the reference `golden.py` in `solution.md`. If a scenario looks wrong, read the checker before blaming your tool. Read it first.

```python
"""Checker for golden.py (Part C). No model call, no network call."""
import subprocess
import sys
import tempfile
from pathlib import Path

GOLDEN = Path(__file__).with_name("golden.py").resolve()

PROG_A = "print('a 1')\nprint('b 2')\n"
PROG_B = "print('a 1')\nprint('b 3')\n"
PROG_FAIL = "import sys\nprint('partial')\nsys.exit(5)\n"


def golden(mode, out, prog):
    cmd = [sys.executable, str(GOLDEN), mode, str(out),
           "--", sys.executable, str(prog)]
    return subprocess.run(cmd, capture_output=True, text=True)


def scenario_same(tmp):
    prog, out = tmp / "p.py", tmp / "sub" / "out.txt"
    prog.write_text(PROG_A)
    problems = []
    r = golden("record", out, prog)
    if r.returncode != 0:
        problems.append(f"record exit {r.returncode}, expected 0")
    if not out.exists() or out.read_text() != "a 1\nb 2\n":
        problems.append("recorded file missing or wrong")
    r = golden("check", out, prog)
    if r.returncode != 0:
        problems.append(f"check exit {r.returncode}, expected 0")
    return problems


def scenario_changed(tmp):
    prog, out = tmp / "p.py", tmp / "out.txt"
    prog.write_text(PROG_A)
    golden("record", out, prog)
    prog.write_text(PROG_B)
    r = golden("check", out, prog)
    problems = []
    if r.returncode != 1:
        problems.append(f"check exit {r.returncode}, expected 1")
    if "-b 2" not in r.stdout or "+b 3" not in r.stdout:
        problems.append("diff does not show -b 2 and +b 3")
    if out.read_text() != "a 1\nb 2\n":
        problems.append("check must not overwrite the recording")
    return problems


def scenario_no_recording(tmp):
    prog = tmp / "p.py"
    prog.write_text(PROG_A)
    r = golden("check", tmp / "missing.txt", prog)
    return [] if r.returncode == 2 else [f"exit {r.returncode}, expected 2"]


def scenario_record_failing(tmp):
    prog, out = tmp / "p.py", tmp / "out.txt"
    prog.write_text(PROG_FAIL)
    r = golden("record", out, prog)
    problems = []
    if r.returncode != 4:
        problems.append(f"exit {r.returncode}, expected 4")
    if out.exists():
        problems.append("a failing command must not be recorded")
    return problems


def scenario_check_failing(tmp):
    prog, out = tmp / "p.py", tmp / "out.txt"
    prog.write_text(PROG_A)
    golden("record", out, prog)
    prog.write_text(PROG_FAIL)
    r = golden("check", out, prog)
    return [] if r.returncode == 4 else [f"exit {r.returncode}, expected 4"]


def scenario_usage(tmp):
    problems = []
    for argv in (["record"], ["wipe", "x", "--", "echo"], ["check", "x", "echo"]):
        r = subprocess.run([sys.executable, str(GOLDEN), *argv],
                           capture_output=True, text=True)
        if r.returncode != 2:
            problems.append(f"{argv}: exit {r.returncode}, expected 2")
    return problems


SCENARIOS = [
    ("record then same", scenario_same),
    ("changed output", scenario_changed),
    ("check with no recording", scenario_no_recording),
    ("record a failing command", scenario_record_failing),
    ("check a failing command", scenario_check_failing),
    ("bad command line", scenario_usage),
]

if __name__ == "__main__":
    ok = 0
    for name, fn in SCENARIOS:
        with tempfile.TemporaryDirectory() as t:
            problems = fn(Path(t))
        print(("PASS  " if not problems else "FAIL  ") + name)
        for p in problems:
            print("      " + p)
        ok += not problems
    print(f"\n{ok} of {len(SCENARIOS)} scenarios passed")
    sys.exit(0 if ok == len(SCENARIOS) else 1)
```

Pass condition: every line starts with `PASS`. Check by reading your code that no path uses `shell=True`.

### Part D: the workflow check (added 2026-11, deepening)

1. Run the lab's step 19 checker on your file: `python3 wf_check.py .github/workflows/split.yml`. It must print three job lines and `PASS`. (If you skipped the lab, take `wf_check.py` from lab step 19. It is a text scan: it reads job-level `permissions:` blocks and looks for the string `secrets.ANTHROPIC_API_KEY`. It does not read YAML.)
2. By eye, point at the line for each of the five requirements and write the line number in a table.
3. By eye: `needs: agent` on `verify`, `needs: verify` on `open-pr`, no `continue-on-error` anywhere, no key or token value in the file, `body-path` and the patch both under `$RUNNER_TEMP`.
4. The checker does not see everything. Name one thing it passes that you would fail in review (for example a write permission on `verify`).

### Stretch (optional, about 20 minutes)

- Add a scenario to `check_gate.py` of your own, for example an edit that deletes a file in `src/`, and decide what the gate should do.
- Run `gate.py` with `--max-files 0` on a changed repository and see what your gate does. Decide whether that is sensible.

---

## Do not

- Do not push anything, or create a GitHub repository, for this exercise. This means the exercise proves the gate and the workflow design only. It never shows a real pull request being opened. To see that, you need lab steps 10 to 13, with your approval.
- Do not put a key anywhere. The gate needs none, and the workflow reads one from a repository secret.
- Do not look at `solution.md` yet.
