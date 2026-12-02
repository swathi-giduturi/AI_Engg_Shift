Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.5 Guided lab — one scripted run, grown into a wrapper that handles failure

**What you build:** the lesson's "list the function names in `auth.py`" run. You start with one command, add JSON output, add a schema, and end with the Python wrapper from lesson section 5. On the way you make the run fail on purpose in five ways, so that you recognise each failure when a pipeline shows it to you later.

**Time:** about 75 to 100 minutes for steps 0 to 11.

**Added 2026-11:** steps 12 to 18 cover scheduled runs and checking unattended work. They take about 60 to 90 more minutes. Steps 12 to 15 use a stand-in script, and steps 17 and 18 are reading and design steps. None of them costs anything. Only step 16 (optional) makes one real, capped run.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every `claude -p` run in this lab calls a model. With an API key that costs money. With a subscription it uses plan allowance. The lab makes about 16 short runs. Each one is capped with `--max-budget-usd 0.50` and a small `--max-turns`. The task is tiny (one 20-line file), so we expect each run to cost a small part of that cap, but the content team did not measure it and the brief verified no price. The `0.50` figure is a placeholder, not a recommendation. After step 2 you will see `total_cost_usd` for one real run. Look at it, and lower the cap if you want to. Remember that `total_cost_usd` is an estimate, not billing data. Steps 4a and 4c should cost nothing, because the run never starts. Step 4b costs nothing only if the schema is rejected; if it is accepted, it is a paid run.

**Added 2026-11, deepening:** steps 19 to 26 cover the deepening sections 3.12 to 3.19 of the lesson (streams, init gate, MCP and prompt flags, permission-prompt tool, least privilege, fleet cost and filters). They take about 75 to 100 more minutes. Steps 19, 20, 25 and 26 are offline and free. Steps 21 to 24 are optional and each makes one to three tiny real runs (each capped at `--max-budget-usd 0.50`, a placeholder; the content team measured no price).

There is no mock route for steps 1 to 11, because their purpose is to see what the real command prints. The exercise and the debug task have a free offline route.

**Two things the lesson could not verify.** You will check both in this lab and write down what you find:

1. The full list of keys in the JSON that `claude -p --output-format json` prints (step 2).
2. The exit code for each kind of failure. The docs say only "non-zero" (steps 4, 5 and 8).

---

## Step 0 — Setup

**Do this**

1. Check Claude Code is installed and note the version.

   ```bash
   claude --version
   ```

   This lab assumes v2.1.302 or later, because that is where a `claude -p` run with no permission mode starts in Manual mode. The latest version when the lesson was written was 2.1.332. If yours is older, update with the installer you used in topic 3.1, or note the difference and carry on.

2. Check that a script can see you are signed in.

   ```bash
   claude auth status
   echo "exit: $?"
   ```

   `$?` is the exit code of the command that just ended.

3. Check whether `ANTHROPIC_API_KEY` is set in this shell, without printing it.

   ```bash
   python3 -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key not set')"
   ```

   Both answers are fine, but you must know which one you have. In `-p` mode an `ANTHROPIC_API_KEY` in the environment is always used when present, so with `key set` every run in this lab is charged to that key, even if you also have a subscription. If you want the subscription, unset the variable in this shell with `unset ANTHROPIC_API_KEY`. It removes the variable from this shell only, and you can check with the command above. Never write a key or a token into a file in this folder.

4. Optional: check for `jq`.

   ```bash
   jq --version
   ```

   If it is missing, you can still do every step. Each step that uses `jq` gives a Python line that does the same job.

5. Make a working folder and a virtual environment (topic 1.1), and install the validation package from topic 1.3. Use a folder in your own code area, outside the course's `lessons/` folder, so that scripts, JSON run files and the virtual environment stay apart from the notes. The path below is an example. Use any code folder you like.

   ```bash
   mkdir -p ~/code/3.5-work && cd ~/code/3.5-work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install jsonschema
   ```

   With the venv active, `python` and `pip` are the venv's own. Later steps use `python3 -c ...` for one-line checks, which also works with the venv active. For `run_claude.py` the lab uses `python`, and it needs the venv active because that is where `jsonschema` is installed. If you open a new terminal, run `source .venv/bin/activate` again from `3.5-work/`.

6. Create the sample file. Save this as `auth.py` in `3.5-work/`. It is synthetic, not real authentication code.

   ```python
   """Synthetic sample file for the lab. Not real authentication code."""


   def hash_password(password):
       return "hashed:" + password[::-1]


   def check_password(password, hashed):
       return hash_password(password) == hashed


   def create_session(user_id):
       return {"user_id": user_id, "token": "synthetic-token"}


   class SessionStore:
       def __init__(self):
           self.sessions = {}

       def is_known(self, token):
           return token in self.sessions
   ```

**You should see:** a version line such as `2.1.332 (Claude Code)`, `exit: 0` from the auth check, `key set` or `key not set`, and an install with no errors.

**Why:** `claude auth status` exits 0 if logged in and 1 if not. That is the sign-in test a script can use, because a script cannot read a login page. Run every later step from inside `3.5-work/` with the venv active, so that Claude Code's working directory holds only `auth.py` and your lab files.

---

## Step 1 — The first print-mode run

**Do this**

```bash
claude -p "List the function names defined in auth.py" \
  --allowedTools "Read" \
  --max-turns 10 \
  --max-budget-usd 0.50
echo "exit: $?"
```

**You should see:** a few lines of plain text that name the functions, then your shell prompt again, then `exit: 0`. No question was asked and no prompt appeared.

**Why:** `-p` is print mode. Claude Code ran the same agent loop you studied in 3.2, printed the result and exited. The default output format is `text`. `--allowedTools "Read"` lets the Read tool run without a prompt. The two limits are there from the very first run, because there is no turn limit by default and nobody is watching.

---

## Step 2 — JSON output, and read the real keys

**Do this**

```bash
claude -p "List the function names defined in auth.py" \
  --allowedTools "Read" \
  --max-turns 10 \
  --max-budget-usd 0.50 \
  --output-format json > run1.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run1.json')); print(sorted(d))"
python3 -c "import json; d = json.load(open('run1.json')); print(d.get('result')); print(d.get('session_id')); print(d.get('total_cost_usd'))"
```

With `jq`, the last line can be `jq '.result, .session_id, .total_cost_usd' run1.json`.

**You should see:** `exit: 0`, then a sorted list of key names, then the text answer, a session ID and a small number.

**Write this down.** Which of these keys are in your list: `subtype`, `is_error`, `stop_reason`, `num_turns`, `usage`, `permission_denials`, `structured_output`? The lesson confirmed them for the Agent SDK's result message only. If one is missing from your real output, every later step that reads it will show `None`. That is why the wrapper in step 7 reads them with `.get`.

**Why:** `> run1.json` sends stdout to a file. With `--output-format json`, stdout is one JSON object. The text answer is in `result`, the session ID in `session_id`, and an estimated cost in `total_cost_usd`. `structured_output` should not be in the list yet, because you set no schema.

Look at the cost number now. If it is far below `0.50`, you may lower the cap in the later steps. Leave headroom: spend can pass the cap by up to the cost of the last response.

---

## Step 3 — Ask for data with a schema

**Do this**

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" \
  --max-turns 10 \
  --max-budget-usd 0.50 > run2.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run2.json')); print(d.get('structured_output')); print(d.get('num_turns'))"
```

With `jq`: `jq '.structured_output' run2.json`.

**You should see:** `exit: 0`, then something like `{'functions': ['hash_password', 'check_password', 'create_session']}`, then a turn count (or `None` if your version has no `num_turns` key).

Now compare the list with `auth.py`. Did Claude include `__init__` and `is_known`? They are methods, not top-level functions. Either answer passes the schema.

**Why:** `--json-schema` with `--output-format json` returns data validated against your schema, in a separate field named `structured_output`. Inside, Claude Code added a tool named `StructuredOutput` and the agent called it to hand back the answer. You never defined that tool. The single quotes around the schema stop the shell from changing the JSON.

The comparison shows a limit from lesson section 7: a valid shape is not a correct answer. The schema checks "a list of strings". It cannot check that the names are the ones you meant. If you care about methods, say so in the prompt.

---

## Step 4 — Three failures before the run starts (should cost nothing)

**4a. An invalid schema.** `objekt` is not a JSON Schema type.

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"objekt"}' \
  --max-turns 5 --max-budget-usd 0.50 > out.json 2> err.txt
echo "exit: $?"
echo "--- stdout ---"; cat out.json
echo "--- stderr ---"; cat err.txt
```

`2> err.txt` sends stderr to a file, so you can see which channel the message used.

**You should see:** a non-zero exit code, and a message that starts `Error: --json-schema is not a valid JSON Schema`, followed by the validator's diagnostic. Write down the exit code and which file the message is in.

**4b. A schema that declares a newer draft.** In topic 1.3 you put `"$schema": "https://json-schema.org/draft/2020-12/schema"` in every schema. Try it here.

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" \
  --max-turns 5 --max-budget-usd 0.50 > out.json 2> err.txt
echo "exit: $?"
cat out.json; cat err.txt
```

**You should see:** most likely a rejection. The Agent SDK docs say validation uses JSON Schema draft-07, so schemas that declare a newer version are rejected. The brief confirmed this for the SDK, not for the CLI flag, so write down what your version does. If the run is accepted, it is a normal paid run.

**4c. A flag that does not exist.**

```bash
claude -p "hello" --no-such-flag > out.json 2> err.txt
echo "exit: $?"
echo "--- stdout ---"; cat out.json
echo "--- stderr ---"; cat err.txt
```

**You should see:** a non-zero exit code, an empty `out.json`, and an error about the unknown option in `err.txt`.

**Why:** an invalid flag is reported on stderr before the run starts. So there is no JSON on stdout to parse, and the only signals are the exit code and stderr. This is the failure that check 1 (the exit code) catches and the other two checks cannot. It is also what you get when your script uses a flag that your installed version does not have yet, such as `--permission-prompts` before v2.1.259.

For the rest of the lab, keep `$schema` out of any schema you pass to `--json-schema`.

---

## Step 5 — Hit the turn limit

**Do this.** The same command as step 3, with `--max-turns 1`.

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" \
  --max-turns 1 \
  --max-budget-usd 0.50 > run3.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run3.json')); print(sorted(d)); print(d.get('subtype'), d.get('is_error'), d.get('session_id'), d.get('total_cost_usd'))"
```

**You should see:** a non-zero exit code (write down the number), and still a JSON object on stdout. Expect `subtype` to be `error_max_turns`, no `result` key, no `structured_output` key, and a `session_id` and `total_cost_usd` that are filled in.

**Why:** a turn is one pass of the loop. This task needs at least one pass with a tool call (Read), and then more to return the answer. One turn leaves no room, so the run ends with `error_max_turns` and no final answer. Notice three things. The failure is printed as the result on stdout, not on stderr. The `result` field exists only on `success`. And a failed run still reports its session ID and cost, so you can log what a failure cost you.

If your run succeeded with one turn, write that down too. It means the model answered without reading the file, which is its own kind of wrong answer. Check the names against `auth.py`.

---

## Step 6 — A call that nobody can approve

**6a. Nothing allowed.**

```bash
claude -p "Run the command: python3 --version. Tell me exactly what it printed." \
  --output-format json \
  --permission-mode dontAsk \
  --max-turns 5 \
  --max-budget-usd 0.50 > run4.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run4.json')); print(d.get('result')); print(d.get('permission_denials'))"
```

**You should see:** no prompt, and no hang. The text in `result` says Claude could not run the command, or that permission was denied. It should not contain a real Python version line. `permission_denials` may list the denied call. The lesson confirms that list for runs with `--permission-prompts none`, so under `dontAsk` it may be empty or missing. Write down what you see.

**6b. One exact command allowed.**

```bash
claude -p "Run the command: python3 --version. Tell me exactly what it printed." \
  --output-format json \
  --permission-mode dontAsk \
  --allowedTools "Bash(python3 --version)" \
  --max-turns 5 \
  --max-budget-usd 0.50 > run5.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run5.json')); print(d.get('result'))"
```

**You should see:** the answer now holds a real version line, such as `Python 3.12.4`.

**Why:** in a scripted run a call that needs approval is denied, not held for a person. `dontAsk` makes that explicit: every call that would prompt is denied, and calls covered by an allow rule still run. The rule `Bash(python3 --version)` is the same rule format you wrote in topic 3.4. Notice what 6a did not do. It did not fail loudly. Check the exit code you got: the run may well have "succeeded" at telling you it could not do the task. That is common mistake 7, and it is why you read the result and not only the exit code.

If 6a did run the command, your setup has an allow rule from a settings file (topic 3.4: allow lists merge across scopes), or your version treats that command as needing no approval. Check your `~/.claude/settings.json` and write down what you find.

---

## Step 7 — The wrapper

**Do this.** Save this as `run_claude.py`. It is lesson section 5, Part 2, with one change (the `isinstance(data, dict)` guard stays): the hand-written shape check at the end is replaced by the schema validation you learned in topic 1.3.

```python
import json
import subprocess
import sys

from jsonschema import Draft202012Validator

SCHEMA = {"type": "object",
          "properties": {"functions": {"type": "array", "items": {"type": "string"}}},
          "required": ["functions"]}
MAX_TURNS = "10"
TIMEOUT_S = 300
CMD = ["claude", "-p", "Extract function names from auth.py",
       "--output-format", "json", "--json-schema", json.dumps(SCHEMA),
       "--allowedTools", "Read", "--permission-mode", "dontAsk",
       "--max-turns", MAX_TURNS, "--max-budget-usd", "0.50"]

validator = Draft202012Validator(SCHEMA)

try:
    proc = subprocess.run(CMD, capture_output=True, text=True, timeout=TIMEOUT_S)
except subprocess.TimeoutExpired:
    sys.exit(f"FAIL: timed out after {TIMEOUT_S} seconds")

try:
    data = json.loads(proc.stdout)
except json.JSONDecodeError:
    sys.exit(f"FAIL: exit {proc.returncode}, no JSON on stdout: {proc.stderr[:200]}")
if not isinstance(data, dict):
    sys.exit("FAIL: stdout is JSON but not an object")

print("session:", data.get("session_id"), "subtype:", data.get("subtype"),
      "cost estimate:", data.get("total_cost_usd"), file=sys.stderr)

if proc.returncode != 0 or data.get("is_error"):
    sys.exit(f"FAIL: exit {proc.returncode}, subtype {data.get('subtype')}")
if "structured_output" not in data:
    sys.exit("FAIL: the run ended without structured_output")

errors = sorted(validator.iter_errors(data["structured_output"]), key=str)
if errors:
    sys.exit("FAIL: structured_output failed our own validation: "
             + "; ".join(f"{e.json_path} {e.message}" for e in errors))
print(json.dumps(data["structured_output"]))
```

Run it twice:

```bash
python run_claude.py
echo "exit: $?"
python run_claude.py > functions.json
echo "exit: $?"
cat functions.json
```

**You should see:** on the first run, one line starting `session:` and one line of JSON such as `{"functions": ["hash_password", "check_password", "create_session"]}`, then `exit: 0`. On the second run, the `session:` line still appears on your screen, and `functions.json` holds only the JSON line.

**Why:** the wrapper makes the three checks in order. Check 1 and check 2 are the line with `proc.returncode != 0 or data.get("is_error")`. Check 3 is `"structured_output" not in data`. Then it validates the data again with its own validator, because the output is still untrusted input. It parses stdout before it looks at the exit code, so the log line is printed for failed runs too. The log line goes to stderr, which is why `>` did not capture it: stdout holds only the data that the next program will read.

`SCHEMA` has no `$schema` line, because of what you saw in step 4b. `Draft202012Validator` is the class from topic 1.3. The schema here uses only `type`, `properties`, `items` and `required`.

**If this step fails with "the run ended without structured_output":** the lesson could not verify how `dontAsk` treats the `StructuredOutput` tool. Remove `"--permission-mode", "dontAsk",` from `CMD`, run again and compare. Write down what you find.

---

## Step 8 — Break the wrapper on purpose

**8a. The turn limit.** Change `MAX_TURNS = "10"` to `MAX_TURNS = "1"`. Run it.

```bash
python run_claude.py
echo "exit: $?"
```

**You should see:** the `session:` line with `subtype: error_max_turns` and a cost, then `FAIL: exit N, subtype error_max_turns`, then `exit: 1`.

**Why:** `sys.exit("...")` with a message prints the message to stderr and exits with code 1. So your wrapper obeys the same rule as the program it wraps: 0 for success, non-zero for failure. A pipeline step that runs your wrapper would now be marked failed. The log line still tells you what the failed run cost.

**Then restore** `MAX_TURNS = "10"`.

**8b. The wall-clock timeout.** Change `TIMEOUT_S = 300` to `TIMEOUT_S = 1`. Run it.

**You should see:** `FAIL: timed out after 1 seconds` and `exit: 1`. There is no `session:` line.

**Why:** neither `--max-turns` nor `--max-budget-usd` limits time. The timeout around the process does. When it fires, the process is stopped from outside, and no result is recorded. That is why there is nothing to log. The run may still have cost something before it was stopped.

**Then restore** `TIMEOUT_S = 300` and run once more to confirm a normal finish.

---

## Step 9 — Pass the input by stdin

**Do this**

```bash
cat auth.py | claude -p "List the names of the top-level functions in this Python code" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --permission-mode dontAsk \
  --max-turns 5 \
  --max-budget-usd 0.50 > run6.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run6.json')); print(d.get('structured_output')); print(d.get('num_turns'))"
```

**You should see:** the same three function names. This time there is no `--allowedTools` at all. Compare `num_turns` with the number from step 3.

**Why:** the pipe `|` connects the stdout of `cat` to the stdin of `claude`. Print mode reads piped stdin, capped at 10MB. The code arrived with the prompt, so Claude did not need the Read tool, and you did not need to allow anything. When you can pass the input yourself, the run needs fewer permissions. You will use this pattern in the exercise. The same caveat as step 7 applies if `structured_output` is missing.

---

## Step 10 — Two runs, one conversation

This step uses `jq`. Without it, save each output to a file and read the fields with Python as in step 2.

**Do this**

```bash
session_id=$(claude -p "Read auth.py and remember its function names. Reply with OK." \
  --allowedTools "Read" --max-turns 5 --max-budget-usd 0.50 \
  --output-format json | jq -r '.session_id')
echo "$session_id"

claude -p "Which of those functions takes two arguments?" \
  --resume "$session_id" \
  --output-format json --max-turns 5 --max-budget-usd 0.50 \
  | jq '.result, .total_cost_usd'
```

**You should see:** a session ID, then an answer that names `check_password`, then a cost number.

**Why:** the second run never mentioned `auth.py`, yet it knew the functions, because `--resume <id>` continued that exact conversation. `$( ... )` stored what the first command printed, and `jq -r` printed the ID without quote marks. Now look at the cost. With `--resume`, the reported cost is the whole conversation's total, earlier runs included. But `--max-budget-usd` does not count totals restored from earlier runs, so the second run got a fresh `0.50`. Two capped runs on one session can cost up to two caps.

---

## Step 11 (optional) — Bare mode

**Do this**

```bash
claude -p "Extract function names from auth.py" \
  --bare \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" \
  --max-turns 10 \
  --max-budget-usd 0.50 > run7.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run7.json')); print(d.get('is_error'), d.get('subtype')); print(d.get('result')); print(d.get('structured_output'))"
```

**You should see:** it depends on step 0.

- With `key set`: a normal result, as in step 3. This run is charged to the API key.
- With `key not set`: an authentication failure. Expect a non-zero exit code and a JSON result on stdout that describes the failure. The lesson could not verify the exact message, so write down the wording, the exit code and the value of `is_error`. This should cost nothing.

**Why:** `--bare` skips the auto-discovery of hooks, skills, custom commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md, so the run behaves the same on any machine. It also does not read OAuth credentials, the keychain or `CLAUDE_CODE_OAUTH_TOKEN`. Only `ANTHROPIC_API_KEY` (or an `apiKeyHelper` in the `--settings` JSON) signs it in. The failure case shows the other half of lesson section 3.5: a failure inside the run, such as missing authentication, is printed as the result on stdout, unlike the bad flag in step 4c.

---

## Step 12 — A demo project and a stand-in run (added 2026-11)

Steps 12 to 15 use a stand-in for `claude`, so they cost nothing and need no key. The stand-in's JSON keys follow the lesson's result fields, which section 3.5 says are probably, not certainly, what the CLI prints. Your step 2 notes are the truth for your version.

**Do this.** With the venv active, from `3.5-work/`:

```bash
pip install pytest
mkdir -p verify-demo && cd verify-demo
```

Save these four files in `verify-demo/`. All are synthetic.

`calc.py`

```python
def add(a, b):
    return a + b
```

`test_calc.py`

```python
from calc import add


def test_add():
    assert add(2, 3) == 5


def test_add_negative():
    assert add(-1, 1) == 0
```

`stub_claude.py` (a stand-in that prints canned JSON, chosen by `STUB_SCENARIO`)

```python
"""Stand-in for claude in lab steps 12 to 15. Prints canned JSON. No model call, no cost."""
import json
import os

BASE = {"type": "result", "session_id": "stub-session-1", "total_cost_usd": 0, "num_turns": 2}
SCENARIOS = {
    "ok": {"subtype": "success", "is_error": False, "result": "OK",
           "structured_output": {"done": True}},
    "is_error": {"subtype": "success", "is_error": True, "result": "API Error (simulated)",
                 "structured_output": {"done": True}},
    "no_field": {"subtype": "success", "is_error": False, "result": "Prose only"},
}
print(json.dumps({**BASE, **SCENARIOS[os.environ.get("STUB_SCENARIO", "ok")]}))
```

`verifier.py`. This is lesson Part 3 with one change: it runs pytest with `sys.executable`, so it uses the same Python that runs the verifier (the venv one).

```python
import json
import pathlib
import subprocess
import sys

record = pathlib.Path(sys.argv[1])
if not record.exists():
    sys.exit("ALERT: no run record found, the schedule may have been skipped")

data = json.loads(record.read_text())
if data.get("is_error") or "structured_output" not in data:
    sys.exit(f"FAIL: run reported a problem, subtype {data.get('subtype')}")

check = subprocess.run([sys.executable, "-m", "pytest", "-q"],
                       capture_output=True, text=True, timeout=600)
if check.returncode != 0:
    sys.exit("FAIL: the run said it was done, but the tests fail\n" + check.stdout[-500:])
print("PASS: record present and tests pass independently")
```

Check the demo project on its own:

```bash
python -m pytest -q
```

**You should see:** `2 passed`.

**Why:** the project has a real pass/fail check, which is what lesson 3.11 asks for: "give it a check that returns pass or fail". The stand-in lets you rehearse the checking chain without paying for model calls. The lesson says to test the whole chain first with a stub.

---

## Step 13 — Run the verifier, then break it three ways (added 2026-11)

**Do this**

```bash
mkdir -p runs
STUB_SCENARIO=ok python3 stub_claude.py > runs/latest.json
python verifier.py runs/latest.json
echo "exit: $?"
```

**You should see:** `PASS: record present and tests pass independently` and `exit: 0`.

**13a. Claude says OK, but the work is wrong.** The record still says `OK`. Break the code:

```bash
python3 -c "open('calc.py','w').write('def add(a, b):\n    return a - b\n')"
python verifier.py runs/latest.json
echo "exit: $?"
```

**You should see:** `FAIL: the run said it was done, but the tests fail`, the end of the pytest output, and `exit: 1`.

Restore the file:

```bash
python3 -c "open('calc.py','w').write('def add(a, b):\n    return a + b\n')"
python -m pytest -q
```

**13b. A `success` subtype with `is_error` true.**

```bash
STUB_SCENARIO=is_error python3 stub_claude.py > runs/latest.json
python verifier.py runs/latest.json; echo "exit: $?"
```

**13c. No `structured_output`.**

```bash
STUB_SCENARIO=no_field python3 stub_claude.py > runs/latest.json
python verifier.py runs/latest.json; echo "exit: $?"
```

**13d. No record at all.**

```bash
rm runs/latest.json
python verifier.py runs/latest.json; echo "exit: $?"
```

**You should see:** 13b and 13c print `FAIL: run reported a problem, subtype success`, exit 1. 13d prints `ALERT: no run record found, the schedule may have been skipped`, exit 1.

**Why:** the stand-in always exited 0 and always said `success`, yet the verifier caught four different problems. 13a is the important one: a record that says `OK` proves nothing, so the verifier re-ran the tests itself. This is the "fault-injection check of the checker" from lesson Part 3: a verifier that has never failed is unproven. 13b and 13c are checks 2 and 3 from lesson section 4. 13d turns a missing record into an alert, because a skipped schedule looks the same as "nothing happened".

---

## Step 14 — Leave a record on every run, and alert when it is missing (added 2026-11)

**Do this.** Save two more files in `verify-demo/`. They are this lesson's own design (heartbeat and alert), not from the docs.

`nightly.sh`

```bash
#!/bin/bash
# Learning prototype. One scheduled run: run, record, heartbeat, verify.
cd "$(dirname "$0")" || exit 1
PY="${PYTHON:-python3}"
CLAUDE_CMD="${CLAUDE_CMD:-$PY stub_claude.py}"   # the stub by default: no cost
mkdir -p runs
stamp=$(date +%Y-%m-%dT%H:%M:%S)

# Cron does not load your shell profile, so a key set there is missing here.
if [ "${REQUIRE_KEY:-0}" = "1" ] && [ -z "$ANTHROPIC_API_KEY" ]; then
  echo "$stamp FAIL no ANTHROPIC_API_KEY" >> runs/heartbeat.log
  exit 3
fi

rm -f runs/latest.json
$CLAUDE_CMD > runs/latest.json 2> runs/last_stderr.txt
claude_exit=$?
$PY verifier.py runs/latest.json > runs/last_verify.txt 2>&1
verify_exit=$?
echo "$stamp claude_exit=$claude_exit verify_exit=$verify_exit" >> runs/heartbeat.log
exit $verify_exit
```

`check_heartbeat.py`

```python
import datetime as dt
import sys

path, max_hours = sys.argv[1], float(sys.argv[2])
try:
    with open(path, encoding="utf-8") as handle:
        lines = [line for line in handle.read().splitlines() if line.strip()]
    last = dt.datetime.fromisoformat(lines[-1].split()[0])
except (OSError, IndexError, ValueError):
    sys.exit("ALERT: no readable heartbeat")
age_hours = (dt.datetime.now() - last).total_seconds() / 3600
if age_hours > max_hours:
    sys.exit(f"ALERT: last heartbeat is {age_hours:.1f} hours old, limit {max_hours}")
print(f"heartbeat fine: {age_hours:.1f} hours old")
```

Run a normal pass, then a "cron-like" pass with an empty environment:

```bash
chmod +x nightly.sh
./nightly.sh; echo "exit: $?"
cat runs/heartbeat.log
env -i HOME="$HOME" PATH="/usr/bin:/bin" PYTHON="$PWD/../.venv/bin/python" REQUIRE_KEY=1 ./nightly.sh
echo "exit: $?"
tail -n 2 runs/heartbeat.log
python3 check_heartbeat.py runs/heartbeat.log 26
mv runs/heartbeat.log runs/heartbeat.bak
python3 check_heartbeat.py runs/heartbeat.log 26; echo "exit: $?"
mv runs/heartbeat.bak runs/heartbeat.log
```

**You should see:** the first run exits 0 and adds a line such as `2026-11-26T09:07:12 claude_exit=0 verify_exit=0`. The `env -i` run exits 3 and adds `... FAIL no ANTHROPIC_API_KEY`, even if your own shell has the key set, because `env -i` starts the script with an empty environment. `check_heartbeat.py` prints `heartbeat fine`, then `ALERT: no readable heartbeat` with `exit: 1` once the log is moved away.

**Why:** a failed run still wrote a line, so a failure leaves a record. The record being absent is what the checker alerts on. That is how you tell "the schedule did not fire" from "nothing needed doing". `env -i` only approximates what a scheduler gives your script; it is not proof of how your system's cron behaves. The lesson says cron jobs do not load your shell profile, and that is this lesson's advice, not a documented fact. Note that `$CLAUDE_CMD` is left unquoted on purpose so the words split. That is fine for a prototype only.

**Optional, free: does `claude` find its sign-in with a bare environment?** The docs opened for the lesson do not say whether `claude -p` behaves differently under cron or launchd.

```bash
env -i HOME="$HOME" PATH="$PATH" claude auth status; echo "exit: $?"
```

Write down the exit code. 0 means a saved login was found with no help from your shell environment. A 1 means a scheduled run would need `ANTHROPIC_API_KEY` or a `CLAUDE_CODE_OAUTH_TOKEN` provided some other way. This is a hint about your machine, not a test of cron itself.

---

## Step 15 — Put it on a schedule, then take it off (added 2026-11)

This step uses your operating system's cron with the stub, so it costs nothing. The lesson calls this route its own design, not a documented one. If your machine blocks cron (macOS may ask for permissions), skip to step 16. Do not leave the job installed.

**Do this.** Find the full paths with `pwd` (inside `verify-demo/`) and `cd .. && pwd`. Then open your crontab:

```bash
crontab -e
```

Add this one line, with your real paths in place of `/full/path`:

```text
*/2 * * * * PYTHON=/full/path/3.5-work/.venv/bin/python /full/path/3.5-work/verify-demo/nightly.sh
```

Wait about five minutes, then:

```bash
cat runs/heartbeat.log
```

Then remove the line again with `crontab -e`, and check with `crontab -l` that it is gone.

**You should see:** two or three new heartbeat lines, a couple of minutes apart. The five fields are minute, hour, day of month, month, day of week. `*/2` in the first field means every second minute.

**Why:** the schedule ran with nobody watching, and the only way you know is the record. The two-minute interval is for the lab only. For a real schedule, lesson 3.10 says to pick a few minutes past the hour (for example 9:07) rather than exactly on the hour. That advice is given for cloud runs. For cloud tasks a raw cron expression is read in UTC unless it starts with `CRON_TZ=`. Which time zone your system's cron uses is not covered by the lesson, so check your system's documentation before you trust a clock time. Remove the line so a stale job does not keep running.

---

## Step 16 (optional, one small real run) — A Stop hook plus an independent check (added 2026-11)

**Cost:** one real run capped by `--max-budget-usd 0.50`, a placeholder. Use a throwaway folder. Do not use `--bare` here, because `--bare` skips hooks.

**Do this**

```bash
cd ~/code/3.5-work
rm -rf verify-real && mkdir verify-real && cd verify-real
cp ../verify-demo/calc.py ../verify-demo/test_calc.py .
python3 -c "open('calc.py','w').write('def add(a, b):\n    return a - b\n')"
mkdir .claude
```

Save this as `.claude/settings.json`. It is the lesson's `Stop` hook with the check swapped for pytest. That swap is your own, and it is not in the docs.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "python3 -m pytest -q 1>&2 || exit 2" }
        ]
      }
    ]
  }
}
```

Run it, then check the work yourself:

```bash
claude -p "Fix the bug so the tests in test_calc.py pass. Do not edit the tests. When done, reply with the exact command you ran and its output." \
  --allowedTools "Read,Edit,Bash(python3 -m pytest *)" \
  --permission-mode dontAsk \
  --max-turns 15 \
  --max-budget-usd 0.50 \
  --output-format json > run.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('run.json')); print(d.get('subtype'), d.get('is_error')); print(d.get('result'))"
python3 -m pytest -q
```

**You should see:** exit 0, `success False`, a result that names a pytest command and shows its output, and then your own `python3 -m pytest -q` showing `2 passed`.

**Why:** "Claude stops when the work looks done", so the hook gives it a pass/fail check each time it tries to stop. If the check exits 2, stderr goes back to Claude as the reason and it keeps working. Asking for "the command and its output" gives you evidence instead of "all tests pass". Your own pytest run is the separate check: the result text is still a claim. The lesson did not verify how `dontAsk` treats the hook's command or the `Bash(python3 -m pytest *)` rule, so if the run is denied or stuck, write down what you see. Note the space before `*`: it matches `python3 -m pytest -q`.

**Predict, do not run:** if you added `--bare`, what would change? (Answer: hooks are skipped, so the hook would never run, and sign-in would need `ANTHROPIC_API_KEY`.) Also: the hook blocks at most eight stops in a row before Claude Code lets the turn end, so the hook alone is not the final gate.

---

## Step 17 — Audit a scheduled GitHub Actions workflow (added 2026-11)

This is a reading step. Do not commit the file or push it anywhere. Save the lesson's Part 4 workflow as `scratch-daily-report.yml` in `3.5-work/`, outside any repository:

```yaml
name: Daily Report
on:
  schedule:
    - cron: "0 9 * * *"
jobs:
  report:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      issues: read
      id-token: write
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Generate a summary of yesterday's commits and open issues"
          claude_args: |
            --model claude-opus-5-5
            --allowedTools "mcp__github__list_commits,mcp__github__list_issues"
            --max-turns 10
```

Answer these in writing, then compare.

1. Where is the key, and could it end up in the file?
2. What can the run touch?
3. What stops it? What does the lesson name that is missing here?
4. Where does the result go, and what would a verifier read?
5. Name two reasons this schedule might silently stop running.
6. The prompt says what to do. Does it say what success looks like?

**Answers.**

1. `${{ secrets.ANTHROPIC_API_KEY }}` is a reference to a repository secret, so the key is not in the file. Never commit keys.
2. Only the two read-style GitHub tools in `--allowedTools`. With a plain-text prompt and no grant, Claude has no shell or GitHub API access. `contents: read` and `issues: read` keep the workflow's own token read-only too.
3. `--max-turns 10`. There is no `--max-budget-usd`. The lesson names workflow-level timeouts and GitHub concurrency controls as other cost controls, and neither is here. Look up the exact key names in GitHub's docs.
4. By default the result appears in the workflow run log. A verifier would need a record it can read, for example a file or an issue comment. The workflow as written leaves none, so there is nothing to check automatically. That is a gap.
5. GitHub runs scheduled workflows only from the default branch, and a public repository's schedule is disabled after 60 days without repository activity. Also the run is attributed to the user who last changed the `cron` line. If that is a bot, it must be listed in `allowed_bots`.
6. No. "Generate a summary" does not say what a good summary contains, so nobody can check it. The lesson says a scheduled prompt should be explicit about what success looks like.

**Why:** this is the five-question check from lesson 3.11 applied to a real-looking file. The cron time is on the hour. The lesson's lateness advice is for cloud tasks, and whether it applies to GitHub's cron is not covered.

---

## Step 18 — Design a cloud scheduled task on paper (added 2026-11)

Cloud scheduled tasks are a research preview and need a claude.ai login on a paid plan, so this step is a design exercise. Creating one is optional, and the lab gives no click-by-click steps because the lesson did not verify the interface beyond `/schedule daily PR review at 9am`.

**Do this.** Write down, for a task that opens a `claude/` branch with a nightly dependency report:

1. A self-contained prompt that says what to do and what success looks like.
2. The schedule, as five fields, at a few minutes past the hour, with the time zone handled.
3. The branch rule that protects `main`.
4. Which connectors you would remove.
5. A morning checklist that does not rely on the History row.

**You should have:** (1) a prompt with a named output (for example "a file `reports/deps.md` listing each outdated package, and stop if a branch for today already exists"), because a saved prompt cannot ask you questions and is not consent for extra actions. (2) For example `CRON_TZ=Europe/London 7 9 * * *`, because a raw cron expression in a cloud task is read in UTC unless it has the `CRON_TZ=` prefix. Use your own zone. (3) A GitHub branch rule or ruleset the task cannot bypass, with a person merging. (4) Every connector not needed, because all connected ones are included by default. (5) Open the run's transcript, not only the row, because Succeeded, Failed and Cancelled "say how the session ended, not whether Claude completed the work". Also look for a branch pushed today. (Added 2026-11) Also check whether the run is stalled on a permission prompt: in a cloud run, repeated classifier blocks make a prompt appear in the run's session, and the run waits there until someone answers it from the task's detail page (routines.md). A stalled run is not the same as a failed one, so look for a run that is still open long after it should have finished.

**Why:** there is no documented machine-readable result for `/schedule` runs, so the person (or a script you control) must check the output, not the status. If you ever wonder why a run did nothing, you can ask `/schedule why did my nightly review do nothing this morning?` on v2.1.227 or later, and Claude reads that run's log.

---

## Step 19 — Read a stream by type, not by position (added 2026-11, deepening)

Lesson 3.12. Offline, free. Work in `~/code/3.5-work/` with the venv active.

**Do this.** Save `stub_stream.py`. It is a stand-in for `claude -p --output-format stream-json`: it prints four canned events, one per line. Its key names follow the lesson's description of `system/init` and the result message, which are not confirmed for your version (step 21 checks them).

```python
"""Stand-in for claude stream-json output, lab steps 19 and 20. No model call, no cost."""
import json
import os

scenario = os.environ.get("STUB_STREAM", "ok")
init = {"type": "system", "subtype": "init", "session_id": "stub-stream-1"}
if scenario == "mcp_error":
    init["mcp_server_errors"] = [{"name": "tracker", "type": "url_missing_type",
                                  "message": "url entry has no type"}]
events = [
    init,
    {"type": "assistant", "message": "working"},
    {"type": "result", "subtype": "success", "is_error": False, "num_turns": 2,
     "total_cost_usd": 0.01, "session_id": "stub-stream-1", "result": "Done."},
    {"type": "system", "subtype": "task_notification", "message": "background task finished"},
]
for event in events:
    print(json.dumps(event))
```

Now read the "result" two ways.

```bash
echo "--- by position: the last line ---"
python3 stub_stream.py | tail -n 1
echo "--- by type ---"
python3 stub_stream.py | python3 -c "import sys, json; ev = [json.loads(l) for l in sys.stdin]; r = [e for e in ev if e.get('type') == 'result'][-1]; print(r['subtype'], r['total_cost_usd'])"
```

**You should see:** the first command prints `{"type": "system", "subtype": "task_notification", "message": "background task finished"}`. That is not a result. The second prints `success 0.01`.

**Why:** the lesson says to find each final result by `type`, because a message such as a task notification can follow a result. A reader that takes the last line gets a notification, no cost and no turn count, and may still say "ok". `[-1]` here means "the last result", which is the safe choice if a run holds more than one. The stub is not a proof that a real run behaves this way. It rehearses the reader.

---

## Step 20 — Gate on `system/init` (added 2026-11, deepening)

Lesson 3.13. Offline, free.

**Do this.** Save `read_stream.py`. It reads events from stdin.

```python
import json
import sys

init = result = None
for line in sys.stdin:
    try:
        event = json.loads(line)
    except json.JSONDecodeError:
        continue
    if not isinstance(event, dict):
        continue
    if event.get("type") == "system" and event.get("subtype") == "init":
        init = event
    if event.get("type") == "result":
        result = event

if init is None or result is None:
    sys.exit("FAIL: missing init or result event")
errors = init.get("mcp_server_errors") or init.get("plugin_errors")
if errors:
    sys.exit(f"FAIL: init reported errors: {errors}")
if result.get("is_error"):
    sys.exit(f"FAIL: run reported a problem, subtype {result.get('subtype')}")
print("PASS", result.get("subtype"), result.get("num_turns"), result.get("total_cost_usd"))
```

```bash
python3 stub_stream.py | python3 read_stream.py; echo "exit: $?"
STUB_STREAM=mcp_error python3 stub_stream.py | python3 read_stream.py; echo "exit: $?"
```

**You should see:** `PASS success 2 0.01` and `exit: 0`. Then `FAIL: init reported errors: [{'name': 'tracker', 'type': 'url_missing_type', 'message': 'url entry has no type'}]` and `exit: 1`.

**Why:** in the second case the stub's result says `success` and `is_error` is false, so a reader that looks only at the result passes it. The only sign of the broken server is in `system/init`. The lesson says the key is omitted when there are no errors, so the code reads it with `.get`, and "a CI gate can fail on a non-empty array". The gate uses `or` so that either `mcp_server_errors` or `plugin_errors` fails the run. `exit: $?` shows the exit code of the last program in the pipe, which is `read_stream.py`.

---

## Step 21 (optional, 2 to 3 tiny real runs) — Read one real stream (added 2026-11, deepening)

Lesson 3.12 left three things unverified: what `--verbose` changes, whether the plain `json` object equals the stream `result` message, and the real `system/init` keys. This step settles them for your version.

**Cost:** three runs of one short reply, each capped by `--max-budget-usd 0.50`. `--tools ""` disables all built-in tools, so no tool call is needed.

**Do this**

```bash
SID=$(python3 -c "import uuid; print(uuid.uuid4())")
echo "$SID"
claude -p "Reply with the single word OK." --tools "" \
  --output-format stream-json --verbose \
  --session-id "$SID" --max-turns 3 --max-budget-usd 0.50 > stream1.jsonl
echo "exit: $?"
SID="$SID" python3 - <<'EOF'
import json, os
events = [json.loads(line) for line in open("stream1.jsonl")]
for e in events:
    print(e.get("type"), e.get("subtype"))
init = next(e for e in events if e.get("type") == "system" and e.get("subtype") == "init")
result = [e for e in events if e.get("type") == "result"][-1]
print("init keys:", sorted(init))
print("result keys:", sorted(result))
print("session id matches the one we set:", result.get("session_id") == os.environ["SID"])
EOF
```

Compare the result keys with the plain JSON object from step 2:

```bash
python3 -c "import json; print(sorted(json.load(open('run1.json'))))"
```

**21b.** Run the first command again without `--verbose` and write down what happens (exit code, which channel carries the message).

**You should see:** a UUID, `exit: 0`, a list of event types that starts with `system init` and ends with `result success`, and `session id matches the one we set: True`. The docs say `stream-json` needs `--verbose`, so 21b should fail or complain. The lesson does not say how, so write down your version's behaviour.

**Write this down:** (1) the `system/init` keys you saw, (2) whether the stream `result` keys equal the keys in `run1.json` (the lesson says it is unconfirmed), (3) what 21b did.

**Why:** the session ID was yours, so a failed run could be found and resumed without parsing any output. That is lesson 3.14's advice. The `session_id` check shows whether your version honours it. The comparison turns the lesson's "probably the same object" into a fact for your machine.

---

## Step 22 (optional, 1 tiny real run) — A silent MCP failure (added 2026-11, deepening)

Lesson 3.13. The lesson says a config entry that fails validation, for example a `url` entry with no `type`, is skipped, "the run continues and exits cleanly", and only `mcp_server_errors` in `system/init` reports it. resources.md does not give the layout of an MCP config file. This step uses the same `mcpServers` layout as the `mcp.json` in lesson section 5, Part 7b, which is a guess (resources.md gives no layout). In that layout, `mcpServers` is an object that maps a name you choose to one server's settings, `url` is the address of a remote server, and `type` says how to talk to it (the missing `type` is what makes this entry invalid on purpose). If your version rejects the file outright, write that down. That is a finding too. Never put a real address or token in this file.

**Do this**

```bash
cat > bad-mcp.json <<'EOF'
{"mcpServers": {"tracker": {"url": "https://example.invalid/mcp"}}}
EOF
claude -p "Reply with the single word OK." --tools "" \
  --strict-mcp-config --mcp-config ./bad-mcp.json \
  --output-format stream-json --verbose \
  --max-turns 3 --max-budget-usd 0.50 > stream2.jsonl 2> err2.txt
echo "exit: $?"
echo "--- stderr ---"; cat err2.txt
python3 - <<'EOF'
import json
events = [json.loads(line) for line in open("stream2.jsonl")]
init = next(e for e in events if e.get("type") == "system" and e.get("subtype") == "init")
print("mcp_servers:", init.get("mcp_servers"))
print("mcp_server_errors:", init.get("mcp_server_errors"))
EOF
```

Then pipe the file through your step 20 reader: `python3 read_stream.py < stream2.jsonl; echo "exit: $?"`.

**You should see (if the layout is accepted):** `exit: 0`, an empty or unhelpful stderr, and a non-empty `mcp_server_errors` with an entry for `tracker` whose `type` is something like `url_missing_type`. The reader then prints `FAIL: init reported errors` and exits 1.

**Why:** the run itself was healthy, so exit 0 is honest. The skipped server is a different failure that nothing else reports when stderr is captured. `--strict-mcp-config` also kept any `.mcp.json` in the folder out of the run, so only the server you named could be loaded. If a server never loads and `mcp_server_errors` is empty, look at `mcp_servers[].status` (for example `pending`).

---

## Step 23 (optional, 1 to 2 tiny real runs) — A permission-prompt tool that is missing (added 2026-11, deepening)

Lesson 3.15. First you watch the failure that happens when the tool is absent (23a, 23b). Then, in the optional step 23c, you run the small permission server from lesson section 5, Part 7b.

**Do this**

```bash
claude -p "Run the command: python3 --version. Tell me what it printed." \
  --permission-prompt-tool mcp__permissions__approve \
  --max-turns 3 --max-budget-usd 0.50 > out3.txt 2> err3.txt
echo "exit: $?"
echo "--- stdout ---"; cat out3.txt
echo "--- stderr ---"; cat err3.txt
claude mcp list
```

**23b (needs v2.1.259 or later).** The same task with nobody to ask and nothing to decide:

```bash
claude -p "Run the command: python3 --version. Tell me what it printed." \
  --permission-prompts none --output-format json \
  --max-turns 3 --max-budget-usd 0.50 > out4.json
echo "exit: $?"
python3 -c "import json; d = json.load(open('out4.json')); print(d.get('result')); print(d.get('permission_denials'))"
```

**You should see:** in 23a, exit code 1 on the first tool call and a message like `Error: MCP tool mcp__permissions__approve (passed via --permission-prompt-tool) not found. Available MCP tools: none`. Write down whether it is on stdout or stderr. `claude mcp list` shows no `permissions` server. In 23b, no hang, a result that says the command could not be run, and a `permission_denials` list that names the denied call (the lesson says the final result lists them with this flag).

**Why:** the first run fails fast with a clear error, which is the safe direction. The dangerous direction is a host that exists but never answers: with a permission host and no `--permission-prompts none`, "your run waits for that host", so a slow host stalls the run. Your wall-clock timeout from step 8b is what ends that. The 23b run shows the opposite design: unresolved requests become denials, and the result tells you which.

**23c (optional, 2 tiny real runs). Run a real permission server.** Needs the Python `mcp` package in your venv (`pip install mcp`; this lab did not verify the package name or version, so check its page). Save `perm_server.py` and `mcp.json` from lesson section 5, Part 7b into `3.5-work/`. Then:

```bash
claude mcp list
claude -p "Read auth.py and name its functions. Then run: python3 --version" \
  --mcp-config ./mcp.json --strict-mcp-config \
  --permission-prompt-tool mcp__permissions__approve \
  --output-format json --max-turns 10 --max-budget-usd 0.50 > out5.json 2> err5.txt
echo "exit: $?"
python3 -c "import json; d = json.load(open('out5.json')); print(d.get('result')); print(d.get('permission_denials'))"
cat err5.txt
```

**You should see (if the guesses in Part 7b were right):** the `Read` call runs, the `Bash` call is denied with your message `Bash is not allowed in this run`, and the result says the command could not be run. Write down which of these happened instead:

- A `not found ... Available MCP tools: none` error: the server did not connect. Check `claude mcp list`, the layout of `mcp.json`, and `MCP_TIMEOUT`.
- `Permission prompt tool returned an invalid result`: the answer was not one text block of the documented JSON. Check that `structured_output=False` is on the tool, or use the form your library needs (lesson 3.15).
- A Python error about the argument names: Claude Code sent different names than `tool_name` and `input`. Change `approve` to log what it receives (for example write its arguments to a file), run again, and fix the names.

**23d (optional, no cost).** Test the server without Claude Code. Run `python3 -c "import json; print(json.dumps({'behavior': 'deny', 'message': 'x'}))"` and confirm the output is a single line of valid JSON with the two keys the docs name. Then edit `approve` to return a Python dict instead of a string, and see what your MCP library does with it. The docs say the tool must return one text block, so a library that wraps a dict as `structuredContent` is the trap.

**Why:** the contract is one text block holding `{"behavior": "allow"}` or `{"behavior": "deny", "message": ...}`, with no `structuredContent`. A wrong shape does not crash the run. It becomes a deny with a confusing error, which is why you test the host with a stub before trusting it. On v2.1.86 through v2.1.206, an allow also needed `"updatedInput": {}`; check your version with `claude --version`.

---

## Step 24 (optional, 3 tiny real runs) — A prompt file, and a prompt that was already recorded (added 2026-11, deepening)

Lesson 3.14. The claim to test: the system prompt is built on a conversation's first request and reused on `--resume`, even if you pass different flags.

**First, run `claude --version`.** The CLI reference says that before v2.1.265, passing any system prompt flag also turned recording off unless you passed `--system-prompt-snapshot on`. On a version older than 2.1.265, BANANA on the second run is the expected result, and it does not mean the lesson is wrong. It also says that before v2.1.268, sessions on Amazon Bedrock, Google Cloud's Agent Platform and Microsoft Foundry rebuilt the prompt on every request, and `--system-prompt-snapshot` had no effect there. Write down your version before you start.

**Do this**

```bash
printf 'Always end your reply with the word PINEAPPLE.\n' > style.md
SID=$(python3 -c "import uuid; print(uuid.uuid4())")
claude -p "Say hello." --tools "" --append-system-prompt-file ./style.md \
  --session-id "$SID" --output-format json --max-turns 3 --max-budget-usd 0.50 \
  | python3 -c "import sys, json; print(json.load(sys.stdin).get('result'))"

printf 'Always end your reply with the word BANANA.\n' > style.md
claude -p "Say hello again." --tools "" --append-system-prompt-file ./style.md \
  --resume "$SID" --output-format json --max-turns 3 --max-budget-usd 0.50 \
  | python3 -c "import sys, json; print(json.load(sys.stdin).get('result'))"
```

**Predict first** what the second reply ends with. Then **24c:** repeat the second command with `--system-prompt-snapshot off` added (v2.1.257 or later) and write down what changes.
**You should see:** the first reply ends with PINEAPPLE. On v2.1.265 or later (and not on Bedrock, Vertex or Foundry before v2.1.268), the second ends with PINEAPPLE too, because the first prompt is reused. Before v2.1.265, expect BANANA. With `--system-prompt-snapshot off` the prompt is rebuilt, so BANANA is expected. Model replies vary, so judge by the last word only, and write down what your version did.

**Why:** if you "fixed" a prompt file and a resumed job did not change, this is the reason. The append flag kept Claude Code's default prompt, which is why `--tools ""` runs still behave like Claude Code. Replacing the whole prompt with `--system-prompt` would drop tool guidance and safety instructions.

---

## Step 25 — Filters and a cost baseline, offline (added 2026-11, deepening)

Lessons 3.17 and 3.19. Free. This models two documented rules in plain Python. It is a model of the rules, not the real filter or the real alerting.

**Do this**

```bash
python3 - <<'EOF'
import re
for title in ["hotfix: fix login", "fix login hotfix now", "docs only"]:
    print(title, "|", bool(re.fullmatch("hotfix", title)),
          bool(re.fullmatch(".*hotfix.*", title)), "hotfix" in title)
EOF
python3 - <<'EOF'
import statistics
costs = {"job-1": 0.25, "job-2": 0.25, "job-3": 0.5, "job-4": 4.0}
median = statistics.median(costs.values())
print(median)
print([job for job, cost in costs.items() if cost > 3 * median])
EOF
```

**You should see:**

```text
hotfix: fix login | False True True
fix login hotfix now | False True True
docs only | False False False
0.375
['job-4']
```

**Why:** the lesson says a GitHub-trigger regex tests the whole field value, so a title containing `hotfix` needs `.*hotfix.*`, or the `contains` operator. `re.fullmatch` behaves the same way. `re.search` would not, which is the trap if you test a filter in Python. The second snippet is the lesson's alert idea: compare a run's cost with a rolling median. A median is used because one runaway job does not move it. The multiple (3 here) is your choice. The docs give no alert recipe. The numbers are made up and are not prices.

---

## Step 26 — Audit two setups on paper (added 2026-11, deepening)

Lessons 3.16 and 3.17. Reading step. Do not run any of this. Write answers, then compare.

**Setup A.** A nightly job reads new issue bodies from a public repository and posts a summary. Its container command:

```bash
docker run -v $HOME/.aws:/root/.aws -v $PWD:/workspace -e ANTHROPIC_API_KEY=<placeholder> agent-image
```

1. List five problems with this command, using the lesson's least-privilege table.
2. Name the three legs of the risk for this job. Which one would you remove, and why that one?
3. Name one thing your fix still cannot stop.

**Setup B.** A 30-second `claude -p` job should send metrics and events to a collector. Write the environment variables you would set, and say what would make the data never arrive.

**Answers A.**

1. (a) `$HOME/.aws` is mounted: the lesson warns against mounting `~/.ssh`, `~/.aws` or `~/.config`. (b) The code mount is writable: prefer read-only, and a review job needs no edit rights. (c) The default network is open: no egress control, so nothing blocks a send to an outside server. (d) It runs as root with no `--cap-drop ALL`, no `no-new-privileges`, no `--read-only`: system capabilities should be dropped. (e) No `--memory`, `--cpus` or `--pids-limit`, so one runaway job can take the host. Also (this lesson's reasoning): the key is on the command line, so it can land in shell history. The docs' advice is to inject credentials through a proxy.
2. Private data (the key, the files and credentials in the mount), untrusted text (issue bodies written by strangers), and a way out (network). Remove egress first: `--network none` with a proxy allowlist, because the lesson shows that control as enforced outside the model.
3. Data sent to a domain that is on the allowlist. Also domain fronting if the proxy does no TLS inspection, and a shared host kernel. A read-only mount can still expose `.env`, `.npmrc` or `*.pem` files inside the mounted code.

**Answers B.** `CLAUDE_CODE_ENABLE_TELEMETRY=1` (required), `OTEL_METRICS_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_ENDPOINT` set to your collector, `OTEL_METRIC_EXPORT_INTERVAL=1000` and `OTEL_LOGS_EXPORT_INTERVAL=1000` (the defaults are 60000 and 5000 ms, longer than a 30-second job can wait), `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` to tag the fleet, and `CLAUDE_CODE_OTEL_DIAG_STDERR=1` while setting up, because export failures are silent. Do not use the `console` exporter with the SDK, and leave `OTEL_LOG_USER_PROMPTS` off unless you accept prompts in your monitoring system. Data never arrives if the process is killed (buffered data is lost), if the interval is longer than the job, or if the collector address is wrong and diagnostics are off.

**Why:** these are the lesson's checklists applied to a real-looking command. The point is to see the missing controls, not to memorise flags.

---

## Finish

1. Keep `run_claude.py`. Module lab 3 asks for "a scripted run that writes a structured report", and topic 13.4 puts a scripted run inside a pipeline.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the eight "Explain it back" questions in `lesson.md` section 9 (4 and 5 added 2026-11, 6 to 8 added in the deepening), in writing, before you start `exercise.md`.
4. (Added 2026-11) Confirm the cron line from step 15 is gone with `crontab -l`. Keep `verifier.py`, `nightly.sh` and `check_heartbeat.py`; the exercise Part B builds on the same ideas.

**Your notes should now hold these facts about your own installed version**

- [ ] The keys in a real JSON result, and which of `subtype`, `is_error`, `stop_reason`, `num_turns`, `permission_denials` are present (step 2).
- [ ] The exit code and the output channel for an invalid schema and for an unknown flag (step 4).
- [ ] What happens to a schema that declares draft 2020-12 (step 4b).
- [ ] The exit code and the JSON keys of a run that hit `--max-turns` (step 5).
- [ ] What a denied call looks like in the result (step 6).
- [ ] Whether `dontAsk` let the `StructuredOutput` tool through (steps 7 and 9).
- [ ] (Added 2026-11) Whether `claude auth status` finds a login with an empty environment (step 14, optional).
- [ ] (Added 2026-11) Whether the hook ran and whether `dontAsk` allowed the pytest rule (step 16, if you did it).
- [ ] (Added 2026-11, deepening) The real `system/init` keys, whether the stream `result` keys equal the plain JSON keys, and what `stream-json` without `--verbose` does (step 21, if you did it).
- [ ] (Added 2026-11, deepening) Whether your version accepted the bad MCP file and reported `mcp_server_errors` (step 22).
- [ ] (Added 2026-11, deepening) The channel and wording of the missing permission-prompt-tool error, and what `permission_denials` held under `--permission-prompts none` (step 23).
- [ ] (Added 2026-11, deepening) Whether the Part 7b permission server worked, and the real argument names Claude Code sent it (step 23c, optional).
- [ ] (Added 2026-11, deepening) Whether a resumed run kept the first system prompt, and what `--system-prompt-snapshot off` changed (step 24).

**Checklist — you have seen each of these with your own eyes**

- [ ] A print-mode run that ends by itself with exit code 0.
- [ ] `structured_output` holding data that matches your schema.
- [ ] A failure on stderr with nothing on stdout.
- [ ] A failure on stdout as a JSON result, with a session ID and a cost.
- [ ] A denied tool call that did not stop or hang the run.
- [ ] A wrapper that exits non-zero on a limit and on a timeout.
- [ ] A resumed session whose cost is the whole conversation's total.
- [ ] (Added 2026-11) A verifier that failed on a record saying `OK` because the tests really failed (step 13a).
- [ ] (Added 2026-11) A heartbeat line written by a failed run, and an alert on a missing heartbeat (step 14).
- [ ] (Added 2026-11) A scheduled run that fired with nobody at the keyboard (step 15, if your machine allowed it).
- [ ] (Added 2026-11, deepening) A reader that took the wrong event when it read the last line, and the right one when it read by type (step 19).
- [ ] (Added 2026-11, deepening) A reader that failed a run whose result said `success`, because `system/init` listed an MCP error (step 20).
