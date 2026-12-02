# Cheat sheet 1.1 — Python working environment

**What it is:** a private folder of packages per project (`.venv`), a file that lists them (`requirements.txt`), and `pytest` to run an automated check, with the exit code telling you if it passed.

**Maturity:** `venv`, `pip`, `requirements.txt`, `pytest` are **Established**. `uv` is **Emerging** relative to `pip` (the lesson's own judgement, no adoption evidence checked).

---

## 1. Key terms

| Term | Meaning |
|---|---|
| Interpreter | The program `python` / `python3` that reads and runs your code |
| Package | Code written by someone else that you install and use (`requests`, `pytest`) |
| Dependency | A package your project needs to work |
| Virtual environment (venv) | A folder holding a private set of packages for one project; isolated from other projects |
| Activate | Tell the current terminal to use that environment; lasts for that terminal only |
| pip | The tool that installs packages; present in every new venv |
| Pin | Name one exact version, e.g. `requests==2.18.4` |
| `requirements.txt` | Text file, one `name==version` per line; rebuilds the environment |
| Collection | pytest finding test files (`test_*.py` or `*_test.py`) in the current directory and below |
| `assert` | A line that must be true; if false, pytest reports a failure with the real values |
| Exit code | Number a command returns when it finishes; pytest uses it to report the result |
| `sys.path` | List of folders Python searches on `import` |

## 2. How it works

```text
empty folder -> python3 -m venv .venv -> source .venv/bin/activate
  -> which python (ends .venv/bin/python? if no, activate again)
  -> python3 -m pip install ... -> python3 -m pip freeze -> requirements.txt
  -> write app.py + test_app.py -> python -m pytest
        exit 0: passed | exit 1: read E lines, fix | exit 5: no tests, check file name
```

1. `venv` makes `.venv` with `bin`, `lib/pythonX.Y/site-packages`, `pyvenv.cfg`.
2. Activate it (per terminal).
3. Confirm with `which python`. Do this before installing.
4. Install; packages land in the env's `site-packages`.
5. `pip freeze` output goes into `requirements.txt`.
6. Write code and a test file matching `test_*.py`.
7. `python -m pytest` collects, runs, prints `E` lines and `FAILED` summary for failures.
8. pytest exits with a code. Only 0 is a pass.

## 3. Syntax and commands

Not run by the content team — you verify these in the lab.

```bash
python3 -m venv .venv            # Windows: py -m venv .venv
source .venv/bin/activate        # cmd: .venv\Scripts\activate.bat
                                 # PowerShell: .venv\Scripts\Activate.ps1
which python                     # Windows: where python
python3 -m pip install -U pytest
python3 -m pip freeze
python3 -m pip install -r requirements.txt
```

```bash
python3 -m pip install 'requests==2.18.4'      # pin
python3 -m pip install --upgrade requests      # upgrade
python3 -m venv --clear .venv                  # wipe contents first
deactivate                                     # leave the env
```

```python
# test_app.py
from app import add_one

def test_add_one():
    assert add_one(3) == 4
```

```bash
python -m pytest                          # all
python -m pytest test_app.py              # one file
python -m pytest test_app.py::test_add_one  # one test
python3 --version ; python3 app.py ; echo $?
```

```text
# .gitignore            # pyvenv.cfg keys: home, include-system-site-packages
.venv/
```

Failure output looks like: `E       assert 4 == 5` and a summary line beginning `FAILED test_app.py::test_add_one`.

## 4. Decision rules

- Use `python -m pytest` when you want the run tied to the interpreter you checked with `which python` (lesson's team advice); not because the docs require it. The only stated doc difference: it adds the current directory to `sys.path`.
- Use `requirements.txt` + `pip install -r` to rebuild an env; do not commit `.venv`.
- Use `--clear` to reset an env; not a repeated `python3 -m venv .venv` (existing folder is re-used).
- Use the full interpreter path instead of activation in automation; activation is a convenience, not a requirement.
- Treat only exit code `== 0` as pass; 5 (no tests collected) is not a pass.
- Stay with `venv` + `pip` first; learn `uv` later, not side by side in this topic.
- Keep a flat layout (`app.py`, `test_app.py`) for a first project; move to `src` layout with `--import-mode=importlib` when it grows.
- Do not use `--system-site-packages` unless you accept weaker isolation.

## 5. Common mistakes

- Forgot to activate -> `source .venv/bin/activate`, recheck `which python`.
- New terminal, expected env still active -> activate again; do not recreate.
- Installed into system Python -> activate, confirm, install again.
- Test file named `app_tests.py` / `check_app.py` -> rename to `test_*.py` or `*_test.py` (exit 5).
- "No failures" read as pass -> only exit 0 is a pass; 5 means none ran.
- Ran pytest from the wrong folder -> run from the project directory.
- Import error for `app` -> file must be named `app.py`, beside `test_app.py`, run from that folder.
- `.venv` in version control -> add `.venv/` to `.gitignore`.
- Stale `requirements.txt` -> re-run `pip freeze` after every install or upgrade.
- Re-ran create to "reset" -> use `--clear`, then `pip install -r requirements.txt`.
- PowerShell blocks activate -> `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`.
- Same test file name in two folders (default `prepend` mode) -> unique names or `--import-mode=importlib`.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| Exit codes: 0 passed, 1 some failed, 2 interrupted, 3 internal error, 4 usage error, 5 no tests collected, 6 max warnings exceeded (`--max-warnings`) | pytest exit codes docs |
| pytest 9.2.0 needs Python >= 3.10; 3.10 is end-of-life, so use 3.11+ | PyPI, Python versions page (resources.md) |
| pip is installed in new venvs since Python 3.4; venv creates its own `.gitignore` since 3.13 | venv docs |

Not verified by the lesson: `python` vs `python3` inside an active env; what a run without `-q` prints; pyright; PEP 660; `pip lock`; `-c` constraints files. (zsh `$?` and the `-q` passing run are now sourced; see section 8b.)

## 7. Interview one-liners

- **Empty folder to passing test?** venv, activate, confirm with `which python`, install, `pip freeze` to `requirements.txt`, write `test_*.py`, `python -m pytest`, check exit 0.
- **Why a venv?** To keep separate package installations per project, isolated; different projects need different versions.
- **Works on my machine, fails for a teammate?** Suspect a stale `requirements.txt` first, then their interpreter (`which python`).
- **No failures, is it a pass?** No. Exit 0 only; 5 means nothing ran. Automation must check `== 0`.
- **Limits of venv + pip?** Per-terminal activation, manual `requirements.txt` upkeep, create re-uses folders; `uv` is an Emerging alternative with a lock file but hides the basics.

## 8. Self-check (explain it back)

- What is inside `.venv`, and why is it kept out of version control while `requirements.txt` stays?
- A package is installed but the project cannot find it after opening a new terminal. What likely happened, and which command checks it before installing?
- pytest shows no failures. Why is that not proof of a pass? Name exit codes 0, 1, 5 and the file-name rule for collection.

## 8b. Deepening additions (added 2026-11, deepening)

Not run by the content team — you verify these in the lab. Maturity: pyproject `[project]`, specifiers, `__main__`, pytest features, pip-tools, hashes, editable installs = Established. `[dependency-groups]` = Established, newer. uv (0.13.10) = Emerging (judgement). ruff, mypy, pre-commit = Established (judgement).

**pyproject.toml**: tables `[build-system]` (`requires` mandatory; `build-backend`), `[project]` (`name` required and never dynamic; `version`, `requires-python`, `dependencies`, `readme`, `license`; `dynamic`), `[tool]`, plus `[dependency-groups]`. Entry point: `[project.scripts] spam-cli = "spam:main_cli"`. Dependency entries can use extras, bounds and markers: `"django>2.1; os_name != 'nt'"`.

**Specifiers**: `~=` compatible, `==`, `!=`, `<=`, `>=`, `<`, `>`, `===`. `~= 2.2` means `>= 2.2, == 2.*`. `.*` is prefix match. Pin = `==`. Application: commit a full lock. Library: wide bounds (team judgement).

**Locks and hashes**

```bash
uv lock ; uv sync ; uv run pytest          # uv.lock: commit it, never hand-edit
uv lock --check                            # same as --locked: error if out of date
uv lock --upgrade-package requests         # upgrade one package
pip-compile --generate-hashes requirements.in ; pip-sync
python -m pip install --require-hashes -r requirements.txt
```

- `--frozen` uses the lock without checking it. `uv sync` is exact (removes extras); `--inexact` keeps them.
- Hash mode: every dependency pinned with `==` and hashed, else error. Install your own project with `--no-deps`.
- Transitive dependency = something your dependency needs; `pip freeze` pins those too.

**Groups and extras**: `uv add --dev pytest` (group `dev`, synced by default); `uv add --group lint ruff`; `uv add httpx --optional network` (published extra). Groups are never in built metadata. pip: `pip install -e . --group dev`.

**Python versions**: `uv python pin 3.12` writes `.python-version`; `uv python install`, `list`, `find`. pyenv: `pyenv install`, `global`, `local`; no official Windows support.

**Scripts**: `if __name__ == '__main__': sys.exit(main())`. `sys.exit(int)` = status; `None` = 0; any other object is printed to stderr, exit 1. `python script.py` puts the script dir first on `sys.path`; `python -m mod` puts the cwd. `echo $?` works in zsh ("exit status returned by the last command").

**pytest beyond assert**

Save as `test_patterns.py` and run `python -m pytest -q`. Learning prototype.

```python
import pytest

def add_one(n):
    if isinstance(n, str):
        raise TypeError("str not allowed")
    return n + 1

@pytest.mark.parametrize("given,expected", [(3, 4), (0, 1)])   # ids: test_f[3-4]
def test_f(given, expected):
    assert add_one(given) == expected

def test_raises():
    with pytest.raises(TypeError, match="str"):                # match uses re.search
        add_one("a")

@pytest.fixture                                                # scope: function(default) class module package session
def thing():
    yield 1                                                    # teardown after yield, reverse order

def test_thing(thing):
    assert thing == 1
```

Not run by the content team — you will run and verify it in the lab.

- `conftest.py` shares fixtures. `tmp_path` = unique `pathlib.Path` per test (last 3 base dirs kept).
- Flags: `-k EXPR`, `-m MARK`, `-x`, `--maxfail=N`, `-q`, `-v`, `--lf`, `-s`, `-r CHARS`, `--tb=short`. Markers: register them; `--strict-markers` turns unknown marks into errors.
- Config: first of `pytest.toml`, `.pytest.toml`, `pytest.ini`, `.pytest.ini`, `pyproject.toml`, `tox.ini`, `setup.cfg` wins, never merged. In pyproject: `[tool.pytest]` (9.0+) or `[tool.pytest.ini_options]` (6.0+).
- Passing quiet run: `.` `[100%]` then `1 passed in 0.12s`.

**Editable install**: `python -m pip install -e .`; re-install only if metadata changes; use regular installs in CI.

**Quality tools**: `uv run ruff check [--fix]`, `uv run ruff format`; `mypy app.py` (`--strict`); `pre-commit install`, `pre-commit run --all-files` (needs a Git repo; untested expectation).

**Extra mistakes**: `main()` returns a string -> exit 1. Stray `pytest.ini` hides pyproject config. Typo in marker -> warning only. Hand-edited `uv.lock`. Dev tools in `dependencies`. Hand-installed package vanishes after `uv sync`. Unhashed line in hash mode -> error.

**Extra interview one-liners**
- *requirements.txt vs uv.lock?* Pinned list from pip vs cross-platform exact lock; both can pin transitive packages; lock is committed, never edited.
- *Dev tool vs optional feature?* Dependency group (local only) vs extra (published).
- *Why `sys.exit(main())`?* Tests import `main()`; the shell gets a real exit code.

## 9. Links

- https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/ (Essential, 20 min)
- https://docs.pytest.org/en/stable/getting-started.html (Essential, 20 min)
- https://docs.pytest.org/en/stable/reference/exit-codes.html (Optional, 5 min)
- https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ (Essential, 20 min)
- https://docs.astral.sh/uv/concepts/projects/sync/ (Essential, 15 min)
- https://docs.astral.sh/uv/concepts/projects/dependencies/ (Essential, 15 min)
- https://docs.pytest.org/en/stable/how-to/fixtures.html (Essential, 45 min with parametrize and assert)
- https://docs.python.org/3/library/__main__.html (Essential, 15 min)
- https://pip.pypa.io/en/stable/topics/secure-installs/ (Optional, 20 min)
