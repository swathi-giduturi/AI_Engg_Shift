# 1.1 Python working environment: virtual environments, dependencies, running scripts, a first automated test

**Outcome:** you can set up a new Python project from an empty folder, install a dependency, and write and run one passing automated test.

**Maturity:** the main path in this lesson is **Established**: `venv`, `pip`, `requirements.txt` and `pytest` are long-standing standard tools, documented in the official Python, packaging and pytest docs. One alternative mentioned in section 7, the tool `uv`, is labelled **Emerging** relative to `pip`. That label is this lesson's own judgement. No adoption evidence was checked for it. (added 2026-11, deepening) The deepening sections add more labels: `pyproject.toml` `[project]`, version specifiers, the `__main__` pattern, pytest fixtures/parametrize/raises/tmp_path/markers, pip-tools, pip hash-checking and editable installs are **Established**. `[dependency-groups]` is **Established, newer** (a PyPA specification page exists). pytest's native TOML config (`[tool.pytest]`, pytest 9.0+) is the newest form. `uv` has a 0.x version number (0.13.10) and its docs mark `uv python install --default` as experimental, so it stays **Emerging** (judgement, not a source claim). `ruff`, `mypy` and `pre-commit` are widely used with official docs; calling them **Established** is this lesson's judgement, with no adoption evidence checked.

**Cost note:** this topic needs no account, no API key and no payment.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." This topic does not cover R1 on its own. It supports it. Every agent you build in this curriculum is a Python project. Each one needs its own installed packages and its own tests. This lesson gives you the working base for all of them.

**In real systems**

A real Python project depends on packages written by other people. Different projects need different packages, and often different versions of the same package. A virtual environment lets you "manage separate package installations for different projects", and each one is isolated from the others. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

A real project also needs a way to check that its code still works after each change. An automated test does that check for you, the same way every time.

Later topics build directly on this one: 1.2 (type hints and data models), 1.4 (async code), 3.1 (Claude Code basics), 10.4 (Docker basics) and 13.1 (Git and pull requests). Topic 13.2 builds a pipeline that runs the tests on every change. Module Lab 1 asks for a program that "has automated tests". Keep the project you make here.

---

## 2. Prerequisites

There are no earlier topics. This is the first topic in the curriculum.

You need only the entry assumption: basic Python, meaning variables, functions, classes, loops and imports.

You also need:

- Python 3 installed, version 3.11 or newer. The current pytest requires Python 3.10 or later, so 3.10 is the minimum pytest accepts. ([pytest on PyPI](https://pypi.org/project/pytest/)) But Python 3.10 is end-of-life, so use 3.11 or newer. The Python versions page lists 3.15 and 3.14 as "bugfix" status, and 3.13, 3.12 and 3.11 as "security" status. ([Python versions](https://devguide.python.org/versions/))
- To check which version you have, run `python3 --version`. It prints the version number and exits. ([Python command line docs](https://docs.python.org/3/using/cmdline.html))
- A terminal. The terminal window runs a **shell** (zsh or bash), the program that reads your commands. Closing the terminal ends that shell. The lab machine is macOS with the zsh shell, so this lesson shows the macOS/Linux command first and the Windows command beside it.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The interpreter and packages

The **interpreter** is the program called `python` (or `python3`) that reads your code and runs it.

A **package** is code written by someone else that you install and then use in your own program. `requests` and `pytest` are packages. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/), [pytest get started](https://docs.pytest.org/en/stable/getting-started.html))

A **dependency** is a package your project needs in order to work.

### 3.2 The virtual environment

A **virtual environment** (often shortened to **venv**) is a folder that holds a private set of installed packages for one project. Each virtual environment is isolated, so packages installed for one project do not affect another. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

You create one with Python's built-in `venv` module. The packaging guide suggests creating it inside the project folder and calling it `.venv`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

The folder contains three things that matter here. ([venv docs](https://docs.python.org/3/library/venv.html))

| Inside `.venv` | What it is |
|---|---|
| `bin` (`Scripts` on Windows) | Holds the Python executable for this environment, as a copy or a symlink (a pointer to another file). |
| `lib/pythonX.Y/site-packages` (`Lib\site-packages` on Windows) | Where installed packages go. |
| `pyvenv.cfg` | A small settings file. Its `home` key names the Python installation the create command was run from. Its `include-system-site-packages` key is `true` only if you passed `--system-site-packages`. |

### 3.3 Activating the environment

**Activating** an environment means telling your current terminal to use that environment. After you activate, `which python` should print a path ending in `.venv/bin/python`. That is how you confirm it worked. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

Three facts about activation:

- It lasts only for that terminal. Closing the shell deactivates the environment. In a new terminal you activate again. You do not create the environment again. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- The command `deactivate` leaves the environment. ([venv docs](https://docs.python.org/3/library/venv.html))
- Activation is a convenience, not a requirement. You can instead run the environment's interpreter by its full path. ([venv docs](https://docs.python.org/3/library/venv.html))

### 3.4 pip and installing a dependency

**pip** is the tool that installs packages. It is installed in every new virtual environment by default (since Python 3.4). ([venv docs](https://docs.python.org/3/library/venv.html))

You run it as `python3 -m pip install <name>`. The `-m <module-name>` option tells Python to "locate the module using the standard import mechanism and execute its contents as the `__main__` module". So `python3 -m pip` runs the pip module with that interpreter. ([Python command line docs](https://docs.python.org/3/using/cmdline.html))

To **pin** a dependency means to name one exact version, for example `'requests==2.18.4'`. The full pinned install command is `python3 -m pip install 'requests==2.18.4'`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

### 3.5 The requirements file

A **requirements file**, usually named `requirements.txt`, is a text file that lists the project's dependencies, one `name==version` per line. Anyone can install everything in it with one command: `python3 -m pip install -r requirements.txt`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

The command `python3 -m pip freeze` prints the packages installed right now. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

So there are two things, with opposite rules:

- The `.venv` folder holds the installed packages. Exclude it from version control (the system, such as Git, that records the history of your project's files; topic 13.1 teaches it). A file named `.gitignore` is one way to exclude it. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- The `requirements.txt` file is the list that lets anyone rebuild that folder. Keep it with the project. (Keeping it committed is this lesson's advice, not a docs statement.)

### 3.6 An automated test and pytest

An **automated test** is a small piece of code that runs your code and checks the result.

**pytest** is a package that finds your tests and runs them. Three ideas are enough to start. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))

- **Collection** (also called discovery). pytest looks in the current directory and its subdirectories for files named `test_*.py` or `*_test.py`. A file with any other name is not collected.
- **`assert`.** An `assert` line states something that must be true, such as `assert func(3) == 4`. When the statement is false, pytest reports the test as failed and prints the values, for example `E       assert 4 == 5`.
- **The summary line.** A failed test also produces a line such as `FAILED test_sample.py::test_answer - assert 4 == 5`. It names the file, the test and the reason.

### 3.7 The exit code

An **exit code** is a number that a command hands back when it finishes. pytest uses it to report the result. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

| Exit code | Meaning |
|---|---|
| 0 | All tests were collected and passed. |
| 1 | Some tests failed. |
| 2 | The run was interrupted by the user. |
| 3 | Internal error. |
| 4 | Command-line usage error. |
| 5 | No tests were collected. |
| 6 | Maximum warnings exceeded (`--max-warnings`). |

Notice code 5. "No tests found" is not a pass.

### 3.8 `pyproject.toml` and the `[project]` table (added 2026-11, deepening)

`requirements.txt` only lists packages. Modern projects describe themselves in one file, `pyproject.toml`. (Definitions added 2026-12, review fix: a **build backend** is the tool that turns your project folder into a package file. The file it produces, for others to install, is a **built distribution**. A **back-end** below means the same as build backend.) TOML is a plain-text settings format with `[table]` headings and `key = value` lines. The file has three top-level tables. ([pyproject.toml spec](https://packaging.python.org/en/latest/specifications/pyproject-toml/))

| Table | What it holds |
|---|---|
| `[build-system]` | Only `requires` is mandatory. It "declares any Python level dependencies that must be installed in order to run the project's build system successfully". |
| `[project]` | Core metadata, approved through PEP 621 in November 2020. Metadata is static or dynamic. Only `name` must be static. |
| `[tool]` | Settings for tools. Each tool gets its own sub-table. |

A fourth table, `[dependency-groups]`, also exists (section 3.11). ([pyproject.toml spec](https://packaging.python.org/en/latest/specifications/pyproject-toml/))

Keys you will meet, with the examples the packaging guide uses. ([writing pyproject.toml](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/))

- `[build-system]`: `requires` (packages needed to build, normally the backend) and `build-backend` (the backend that builds). Example: `requires = ["setuptools >= 77.0.3"]` and `build-backend = "setuptools.build_meta"`.
- `[project]`: `name = "spam-eggs"` (required, cannot be dynamic). `version = "2020.0.0"` (required, often dynamic). `description`. `requires-python = ">= 3.8"` (the minimum supported Python). `dependencies = [...]`. `readme = "README.md"`. `license = "GPL-3.0-or-later"` (a license written as a short identifier string; the guide calls it an SPDX expression, and this lesson does not go further into SPDX. Older table forms are deprecated).
- `[project.optional-dependencies]`: published extras such as `gui = ["PyQt5"]`.
- `dynamic`: a list of fields left unspecified so a tool can fill them in later. Back-ends must raise an error if `name` is listed in `dynamic`. ([pyproject.toml spec](https://packaging.python.org/en/latest/specifications/pyproject-toml/), [writing pyproject.toml](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/))

Each `dependencies` entry can carry extras, version bounds and **environment markers** (a condition after a semicolon). Examples from the guide: `"gidgethub[httpx]>4.0.0"` and `"django>2.1; os_name != 'nt'"`. ([writing pyproject.toml](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/))

An **entry point** (console script) is a command created at install time. The line `spam-cli = "spam:main_cli"` under `[project.scripts]` makes a `spam-cli` command after installation. It runs the named callable with no arguments. `[project.gui-scripts]` is recommended for Windows GUI-style launches. ([writing pyproject.toml](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/)) When pip installs such a command it inserts the call into a template script where the return value of `main` goes into `sys.exit()`. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))

### 3.9 Version specifiers and pinning (added 2026-11, deepening)

A **version specifier** is the part after the package name that says which versions are acceptable. The operators are: ([version specifiers spec](https://packaging.python.org/en/latest/specifications/version-specifiers/))

| Operator | Meaning |
|---|---|
| `~=` | Compatible release |
| `==` | Version matching |
| `!=` | Exclusion |
| `<=`, `>=` | Inclusive ordered comparison |
| `<`, `>` | Exclusive ordered comparison |
| `===` | Arbitrary equality |

- `~= 2.2` is equivalent to `>= 2.2, == 2.*`. The spec says "approximately equivalent to" `>= V.N, == V.*`.
- A trailing `.*` asks for prefix matching. For the version `1.1.post1`: `== 1.1` does not match, `== 1.1.post1` matches and `== 1.1.*` matches. `!= 1.1` matches, while `!= 1.1.post1` and `!= 1.1.*` do not. ([version specifiers spec](https://packaging.python.org/en/latest/specifications/version-specifiers/))

Pip's own words: pinning means "using the `==` operator to require the package to be a specific version". ([pip repeatable installs](https://pip.pypa.io/en/stable/topics/repeatable-installs/)) `uv add httpx` writes a lower bound such as `httpx>=0.27.2` into `project.dependencies`. The uv docs' dev-group example uses a range, `"pytest >=8.1.1,<9"`. ([uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/))

Application or library? The docs give the operators. The following split is the team's judgement, not a docs claim. An **application** (something you run) should commit a fully pinned lock. A **library** (something others install) should keep its bounds in `pyproject.toml` wide, using `>=` or `~=`.

### 3.10 Direct and transitive dependencies, lockfiles, hashes (added 2026-11, deepening)

A **direct** dependency is one you list yourself. A **transitive** dependency is one that your dependencies need. A requirements file from `pip freeze` "would pin not only the top-level packages, but also all of their transitive dependencies." ([pip repeatable installs](https://pip.pypa.io/en/stable/topics/repeatable-installs/))

A **lockfile** records the exact versions that were resolved. In uv it is `uv.lock`. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/))

- It is "a _universal_ or _cross-platform_ lockfile".
- It records exact resolved versions. `pyproject.toml` holds only broad requirements.
- It is human-readable TOML but "should not be edited manually".
- It "should be checked into version control". `.venv` should not be.

A **hash** (also called a **digest**) is a fixed-length fingerprint of a file's bytes. If one byte of the file changes, the fingerprint changes. (Definition added 2026-12, review fix.)

Three pip-side routes to the same goal:

1. **pip-tools** (docs v7.7.0). Write `requirements.in` (for example, the single line `django`). Run `pip-compile` (or `python -m piptools compile`) to produce a pinned `requirements.txt` with `# via` comments. Run `pip-sync` (or `python -m piptools sync`) to make the venv match. `pip-compile --generate-hashes requirements.in` also emits hashes. Install it inside each project's venv: `python -m pip install 'pip-tools [stable]'`. ([pip-tools](https://pip-tools.pypa.io/en/stable/))
2. **uv's pip-compatible route.** `uv pip compile pyproject.toml -o requirements.txt`, `uv pip compile requirements.in -o requirements.txt` and `uv pip sync requirements.txt`. The page does not mention `--generate-hashes`. ([uv pip compile](https://docs.astral.sh/uv/pip/compile/))
3. **Hash-checking mode in pip.** It "uses local hashes, embedded in a requirements.txt file, to protect against remote tampering and network issues." Turn it on with `--require-hashes`. A `--hash` on any one requirement also turns it on. A line looks like `FooProject == 1.2 \` followed by `  --hash=sha256:<digest> \`. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/))

Hash mode is strict. "Hashes are required for all dependencies". An unlisted or unhashed dependency "will result in an error". Requirements must be pinned with `==`, a URL or a path. Install your own project with `--no-deps` (`python -m pip install --no-deps .`) to avoid unchecked downloads. `pip hash` exists for alternative archives. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/))

Why bother? A plain pinned install trusts the package locations and the certificate chain. It relies on indexes not changing a package without a version change. Hashes guard against that and are "a good fit for automated server deployments". ([pip repeatable installs](https://pip.pypa.io/en/stable/topics/repeatable-installs/))

### 3.11 Dependency groups, dev versus runtime, extras (added 2026-11, deepening)

Your tests need `pytest`. Your users do not. A **dependency group** keeps tools like that apart from the packages the program needs to run.

- `[dependency-groups]` holds any number of user-named keys, each a list of requirements. Example: `test = ["pytest>7", "coverage"]`. A group can include another with `{include-group = "coverage"}`, a table with exactly one key. ([dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/)) The uv docs cite PEP 735 for this feature.
- "Build backends MUST NOT include Dependency Group data in built distributions as package metadata". So groups are for local development only. By contrast, `[project.optional-dependencies]` are published extras, installed as `package[extra]`. ([dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/), [uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/))
- In uv: `uv add --dev pytest` creates the `dev` group. `uv add --group lint ruff` adds to a group named `lint`. `--dev`, `--only-dev` and `--no-dev` equal `--group dev`, `--only-group dev` and `--no-group dev`. "The `dev` group is synced by default" (`tool.uv.default-groups` changes this). `uv add httpx --optional network` writes an extra. `uv remove httpx` removes a dependency. ([uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/))
- With pip: `pip install -e . --group dev`. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)) The pip reference describes `--group` as "Install a named dependency-group from a "pyproject.toml" or "pylock.toml" file." ([pip install](https://pip.pypa.io/en/stable/cli/pip_install/)) The page gives no minimum pip version, so that was not verified. If pip reports an unknown `--group` option, upgrade pip with `python3 -m pip install -U pip` (my expectation, not a page statement).

### 3.12 Python version management (added 2026-11, deepening)

Your project may need a different Python than the one on your machine. Two tools handle this.

**uv.** `.python-version` stores the project's default Python, and uv reads it to choose the interpreter for the venv. `uv python pin` creates it in the current directory (`--global` puts it in the user config directory). uv searches the working directory, each parent, then the user config directory. A plain version number is recommended for compatibility with other tools. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/))

- `uv python install 3.12` (also `3.12.3`, a constraint such as `'>=3.8,<3.10'`, several versions, or `pypy`). With no argument it installs the version in `.python-version` if there is one.
- `uv python list` (flags `--all-versions`, `--all-platforms`, `--only-installed`).
- `uv python find` prints the first matching executable. (`PATH` is the list of folders your shell searches, in order, when you type a command name.) `.venv` and `VIRTUAL_ENV` take precedence over `PATH` (`--system` ignores venvs).
- uv downloads Pythons automatically by default (`python-downloads = automatic`). `manual` restricts it to `uv python install`. `--no-python-downloads` applies to one command.
- Discovery order: managed installs in `UV_PYTHON_INSTALL_DIR`, then `python`, `python3` and `python3.x` on `PATH` (Windows also checks the registry and Microsoft Store). Project commands respect `requires-python` unless `.python-version` or `--python` says otherwise. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/))

**pyenv.** It switches between Python versions. `pyenv install 3.10.4` installs one (`pyenv install -l` lists versions). Most releases are built from source, so build dependencies are needed. `pyenv global` sets the user version. `pyenv local` writes `.python-version` in the directory. Shims (a **shim** is a small stand-in program) at the front of `PATH` pass commands to pyenv. The version is chosen in this order: `PYENV_VERSION`, the nearest `.python-version`, then the global version file. "Pyenv does not officially support Windows"; the page recommends `pyenv-win`. ([pyenv](https://github.com/pyenv/pyenv))

### 3.13 Scripts as modules, `__main__` and `sys.exit` (added 2026-11, deepening)

- A module's `__name__` is `'__main__'` only in the top-level environment. So `if __name__ == '__main__':` runs code only when the file is run, not when it is imported. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))
- `python -m package` runs the package's `__main__.py`. Keep `__main__.py` short. It is typically not wrapped in an `if __name__` check, and that check does not work for a `__main__.py` at the root of a `.zip`. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))
- The pattern: a `main() -> int` function and `if __name__ == '__main__': sys.exit(main())`. Tests can then import the module without running the script. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))
- `sys.exit([arg])` raises `SystemExit`. An integer is the exit status: 0 for success, nonzero for abnormal (most systems need 0 to 127). `None` equals 0. Any other object is printed to `stderr` (standard error, the second output stream, meant for error messages; normal output goes to standard output) and gives exit code 1, so `sys.exit("some error message")` exits with 1. Unix convention: 2 for command-line syntax errors, 1 for other errors. It only exits the process if called from the main thread and the exception is not intercepted. `finally` clauses run. ([sys.exit](https://docs.python.org/3/library/sys.html#sys.exit))
- So if `main()` returns a string under `sys.exit(main())`, the exit code is 1. ([`__main__` docs](https://docs.python.org/3/library/__main__.html), [sys.exit](https://docs.python.org/3/library/sys.html#sys.exit))
- `sys.path` at startup. Python prepends a "potentially unsafe path" before the `PYTHONPATH` entries. For `python script.py` it is the script's directory (symbolic links resolved). For `python -m module` it is the current working directory. For `python -c code` and the REPL it is an empty string, meaning the current working directory. `-P` or the `PYTHONSAFEPATH` environment variable turns this off. ([sys docs](https://docs.python.org/3/library/sys.html))
- The shell variable `$?` also exists in zsh: "The exit status returned by the last command." (`status` is "Same as `?`.") ([zsh parameters](https://zsh.sourceforge.io/Doc/Release/Parameters.html))

### 3.14 pytest beyond a bare `assert` (added 2026-11, deepening)

**Fixtures.** A **fixture** is a function marked `@pytest.fixture`. A test requests it "by declaring them as arguments". A fixture in `conftest.py` is available to every test module in that directory. ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html))

Fixture `scope` values: ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html))

| `scope` | When the fixture is destroyed |
|---|---|
| `function` (default) | End of the test |
| `class` | Last test in the class |
| `module` | Last test in the module |
| `package` | Last test in the package, including sub-packages |
| `session` | End of the test session |

A **yield fixture** is the recommended teardown. Code after `yield` runs after the test. Teardown runs in reverse order of setup. ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html))

**`parametrize`.** `@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])` runs the test once per tuple. The id looks like `test_eval[6*9-42]`. A failure shows `test_input = '6*9', expected = 42`, then `E       AssertionError: assert 54 == 42`, then `FAILED test_expectation.py::test_eval[6*9-42] - AssertionError: assert 54...` and `1 failed, 2 passed in 0.12s`. ([parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html))

**`pytest.raises`.** `with pytest.raises(ZeroDivisionError):` asserts that an exception happens. `match=r".* 123 .*"` is checked with `re.search()`. `with ... as excinfo` gives an `ExceptionInfo` wrapper with `.type`, `.value` and `.traceback`. The docs page does not show the "DID NOT RAISE" message or a `SystemExit` example. ([assert](https://docs.pytest.org/en/stable/how-to/assert.html))

**`tmp_path`.** A `pathlib.Path` to a unique temporary directory per test. The default base is `{temproot}/pytest-of-{user}/pytest-{num}/{testname}/`. pytest keeps the last 3 base directories (`tmp_path_retention_count`, `tmp_path_retention_policy`). `--basetemp` clears and reuses one directory. ([tmp_path](https://docs.pytest.org/en/stable/how-to/tmp_path.html); the fetch summary for this page was paraphrased, so re-check exact wording)

**Markers.** A **marker** is a label on a test. Register markers in config, for example `markers = ["slow: marks tests as slow (deselect with '-m \"not slow\"')", "serial"]` under `[pytest]` in `pytest.toml`. Unregistered marks warn. `--strict-markers` (or `strict_markers`) makes them errors. Built-in markers: `skip`, `skipif`, `xfail`, `parametrize`, `usefixtures`, `filterwarnings`. ([markers](https://docs.pytest.org/en/stable/how-to/mark.html))

**Flags.** Help text from the reference: ([pytest reference](https://docs.pytest.org/en/stable/reference/reference.html))

| Flag | Help text |
|---|---|
| `-k EXPRESSION` | "Only run tests which match the given keyword expression." |
| `-m MARKEXPR` | "Only run tests matching given mark expression." |
| `-x`, `--exitfirst` | "Exit instantly on first error or failed test." |
| `--maxfail=NUM` | "Exit after first num failures or errors." |
| `-q`, `--quiet` | "Decrease verbosity." |
| `-v`, `--verbose` | "Increase verbosity. Can be specified multiple times (e.g., -vv) for even more verbose output." |
| `--lf`, `--last-failed` | "Rerun only the tests that failed at the last run. If no tests failed (or no cached data exists), all tests are run." |
| `-s` | "Shortcut for --capture=no." |
| `-r CHARS` | Default `'fE'` |
| `--tb=STYLE` | `auto`, `long`, `short`, `line`, `native`, `no` |

`pytest -k 'MyClass and not method'` runs tests whose keywords match (case-insensitive; use `""` instead of `''` on Windows). `pytest -m slow` runs marked tests. ([usage](https://docs.pytest.org/en/stable/how-to/usage.html))

**Config file discovery.** First match wins and files are never merged. The order is `pytest.toml`, `.pytest.toml`, `pytest.ini`, `.pytest.ini`, `pyproject.toml`, `tox.ini`, `setup.cfg`. Inside `pyproject.toml`, pytest needs a `[tool.pytest]` table (native TOML types, pytest 9.0+) or `[tool.pytest.ini_options]` (string values, pytest 6.0+). Example keys: `minversion`, `addopts = ["-ra", "-q"]`, `testpaths = ["tests", "integration"]`. `rootdir` is not used to modify `sys.path`. One exception to the "needs a table" rule: "a `pyproject.toml` file will be considered the `configfile` if no other match was found," even "if it does not contain a `[tool.pytest]` table (since version `9.0`)". So on pytest 9.0+ a `pyproject.toml` with no pytest table can still become your config file and set the rootdir (lab Step 25 Run 3 is this case). `pytest.toml` was added in 9.0, so labs that use it need pytest 9.0 or newer. ([customize](https://docs.pytest.org/en/stable/reference/customize.html))

A passing run, from the docs' `pytest -q test_sysexit.py`: a line with `.` and `[100%]`, then `1 passed in 0.12s`. ([get started](https://docs.pytest.org/en/stable/getting-started.html))

### 3.15 Editable installs (added 2026-11, deepening)

An **editable install** "allow[s] you to install your project without copying any files". The development directory is added to Python's import path. Command: `python -m pip install -e path/to/SomeProject` (Windows: `py -m pip install -e ...`). You re-install only if project metadata changes, for example the version or generated scripts. ([pip local installs](https://pip.pypa.io/en/stable/topics/local-project-installs/))

Caveats from that page: behaviour can differ from a regular install depending on the build backend. Some backends (setuptools) leave `.egg-info` in the project directory. Regular installs are recommended for CI (an automated machine that runs your checks on every change; topic 13.2) and deployments because they "most closely mirror" a built distribution. In uv, `uv add --editable ./path/foo` uses a `.pth` link; `--no-editable` opts out in a workspace, where editable is the default. ([pip local installs](https://pip.pypa.io/en/stable/topics/local-project-installs/), [uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/); the uv detail came from a paraphrased summary)

### 3.16 Quality tools: ruff, mypy, pre-commit (added 2026-11, deepening)

- **ruff** (linter and formatter; a **linter** flags likely mistakes and style problems in code, a **formatter** rewrites the layout to one fixed style). Per its tutorial: `uv add --dev ruff`, `uv run ruff check`, `uv run ruff check --fix`, `uv run ruff format`. Settings go in `pyproject.toml` under `[tool.ruff]` (`line-length = 79`) and `[tool.ruff.lint]` (`extend-select = ["E501"]`). The tutorial shows only the uv install method. ([ruff tutorial](https://docs.astral.sh/ruff/tutorial/))
- **mypy** (a static type checker). Install: `python3 -m pip install mypy`. Run: `mypy program.py`. Example error: `Argument 1 to "greeting" has incompatible type "int"; expected "str"`. With `--strict`, "you will basically never get a type related error at runtime without a corresponding mypy error." ([mypy](https://mypy.readthedocs.io/en/stable/getting_started.html))
- **pre-commit** (runs checks before each Git commit). Install: `pip install pre-commit`. The config file is `.pre-commit-config.yaml` with `repos:`, `repo:`, `rev:`, `hooks:` and `- id:` (example hooks: `check-yaml`, `end-of-file-fixer`, `trailing-whitespace`). `pre-commit install` prints `pre-commit installed at .git/hooks/pre-commit`. `pre-commit run --all-files` runs every hook on every file. ([pre-commit](https://pre-commit.com/))
- pyright was not covered by any official page opened for this lesson. Only mypy is covered.

---

## 4. Architecture and execution flow

### Diagram: what is on disk

```text
my-project/                     <- the project folder (started empty)
├── .venv/                      <- the virtual environment (not in version control)
│   ├── bin/                    <- this environment's python  (Scripts\ on Windows)
│   ├── lib/pythonX.Y/site-packages/   <- pytest, requests, ... are installed here
│   └── pyvenv.cfg              <- home = the Python that created the environment
├── .gitignore                  <- contains the line  .venv/
├── requirements.txt            <- one name==version per line
├── app.py                      <- your code
└── test_app.py                 <- your test (name matches test_*.py)
```

Source for the `.venv` contents: [venv docs](https://docs.python.org/3/library/venv.html). The flat layout (`app.py` beside `test_app.py`) is this lesson's choice for a first project.

### Diagram: the order of work

```mermaid
flowchart TD
    A[Empty project folder] --> B["python3 -m venv .venv<br/>creates the environment"]
    B --> C["source .venv/bin/activate<br/>this terminal now uses it"]
    C --> D["which python<br/>ends with .venv/bin/python?"]
    D -- no --> C
    D -- yes --> E["python3 -m pip install ...<br/>packages land in site-packages"]
    E --> F["python3 -m pip freeze<br/>record versions in requirements.txt"]
    F --> G[Write app.py and test_app.py]
    G --> H["python -m pytest<br/>collect test_*.py, run, report"]
    H -- "exit code 0" --> I[All tests passed]
    H -- "exit code 1" --> J[Read the E lines, fix, run again]
    H -- "exit code 5" --> K[No tests collected: check the file name]
    J --> H
    K --> H
```

### Step by step

1. **You create the environment.** `python3 -m venv .venv` makes the `.venv` folder with `bin`, `lib/pythonX.Y/site-packages` and `pyvenv.cfg` inside. ([venv docs](https://docs.python.org/3/library/venv.html)) If `.venv` already exists, it is re-used, not replaced. The `--clear` option deletes its contents first. ([venv docs](https://docs.python.org/3/library/venv.html))
2. **You activate it.** `source .venv/bin/activate` on bash or zsh. ([venv docs](https://docs.python.org/3/library/venv.html))
3. **You confirm it.** `which python` must print a path ending in `.venv/bin/python`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)) If it does not, stop and repeat step 2. Anything you install now would go to the wrong place.
4. **You install dependencies.** `python3 -m pip install requests` installs a package. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)) Packages install into the environment's `site-packages` folder. ([venv docs](https://docs.python.org/3/library/venv.html))
5. **You record them.** `python3 -m pip freeze` lists what is installed. That list goes into `requirements.txt`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
6. **You write the code and the test.** The test file name must match `test_*.py` or `*_test.py`. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))
7. **You run pytest.** pytest collects matching files from the current directory and subdirectories, then runs the tests in them. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))
8. **pytest reports.** For a failed `assert` it prints an `E` line with the real values and a `FAILED` summary line. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))
9. **pytest exits with a code.** 0 means all collected tests passed. 1 means some failed. 5 means none were collected. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

### Internals added in the deepening (added 2026-11, deepening)

**Diagram: the lockfile route with uv** (flow from the uv docs: [uv layout](https://docs.astral.sh/uv/concepts/projects/layout/), [uv sync](https://docs.astral.sh/uv/concepts/projects/sync/), [uv guide](https://docs.astral.sh/uv/guides/projects/))

```mermaid
flowchart TD
    A["pyproject.toml<br/>broad requirements"] --> B["uv lock<br/>resolve"]
    B --> C["uv.lock<br/>exact versions, commit it"]
    C --> D["uv sync<br/>make .venv match"]
    D --> E[".venv<br/>do not commit"]
    A --> F["uv run pytest<br/>checks lock vs pyproject, env vs lock, then runs"]
    C --> F
    F --> E
```

**What `uv run` does.** It creates the project environment if it does not exist yet. uv creates and updates `uv.lock` on `uv sync` and `uv run`. `uv lock` does it explicitly. `uv run` "guarantees that your command is run in an environment with all required dependencies at their locked versions": before each run it checks the lockfile against `pyproject.toml` and the environment against the lockfile. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/), [uv guide](https://docs.astral.sh/uv/guides/projects/); the last sentence came from a partly paraphrased summary)

**Lock flags** ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/)):

| Flag or command | Effect |
|---|---|
| `uv lock --check` | Checks the lockfile is current without changing it (the same as `--locked` on other commands) |
| `--locked` | Raises an error "instead of updating the lockfile" if it is out of date |
| `--frozen` | Uses the lockfile without checking that it is current |
| `uv run --no-sync` | Skips the environment check |
| `uv sync` | Exact: removes packages that are not selected |
| `uv sync --inexact` | Keeps extra packages |
| `uv run` | Inexact by default (`--exact` changes this) |
| `--no-install-project` | Skips the project itself but installs its dependencies |
| `uv lock --upgrade` | Upgrades all packages within the constraints |
| `uv lock --upgrade-package <package>` | Upgrades one package and keeps the rest. The sync page shows the form `uv lock --upgrade-package <package>`; adding `==<version>` pins it |

**Config lookup.** pytest takes the first config file it finds from the list in section 3.14 and does not merge files. So a stray `pytest.ini` hides your `[tool.pytest]` table in `pyproject.toml`. ([customize](https://docs.pytest.org/en/stable/reference/customize.html); the "stray file hides the table" reading follows from "first match wins, never merged")

**What a fixture run looks like inside** ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html)): a test names a fixture as an argument. pytest runs the fixture function first (setup). The test runs. Code after `yield` runs (teardown), in reverse order of setup. The `scope` decides how long the fixture lives before teardown.

**What the exit code does at the end of a script** ([`__main__` docs](https://docs.python.org/3/library/__main__.html), [sys.exit](https://docs.python.org/3/library/sys.html#sys.exit)): `main()` returns an integer. `sys.exit(main())` raises `SystemExit` with that value. The process ends with that exit status. The shell shows it in `$?` ([zsh parameters](https://zsh.sourceforge.io/Doc/Release/Parameters.html)).

---

## 5. Small working example

Start with an empty folder and a terminal opened in that folder.

### Part 1 — create, activate, install (learning prototype)

```text
python3 -m venv .venv
source .venv/bin/activate
which python
python3 -m pip install requests
python3 -m pip install -U pytest
python3 -m pip freeze
```

Not run by the content team — you will run and verify it in the lab.

Commands taken from the [packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/) and [pytest get started](https://docs.pytest.org/en/stable/getting-started.html). What we changed: the pytest page writes `pip install -U pytest`; we write `python3 -m pip install -U pytest` to match the packaging guide's form.

**What each line does**

- `python3 -m venv .venv` creates the environment in a folder named `.venv` inside the project. Windows: `py -m venv .venv`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- `source .venv/bin/activate` activates it for this terminal. Windows cmd.exe: `.venv\Scripts\activate.bat`. Windows PowerShell: `.venv\Scripts\Activate.ps1`. Fish shell: `source .venv/bin/activate.fish`. ([venv docs](https://docs.python.org/3/library/venv.html))
- `which python` is the check. The output should end with `.venv/bin/python`. Windows: `where python`, ending with `.venv\Scripts\python`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- `python3 -m pip install requests` installs your first dependency. `requests` is the example package the packaging guide uses. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- `python3 -m pip install -U pytest` installs pytest. The pytest docs say to install it inside a virtual environment. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))
- `python3 -m pip freeze` lists the installed packages. You should see `requests` and `pytest` among them. Other names may also appear. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

### Part 2 — the requirements file and `.gitignore` (learning prototype)

A requirements file looks like this. This sample is copied unchanged from the packaging guide. It shows the format only. Your own file will hold the names and versions that `pip freeze` printed for you.

```text
requests==2.18.4
google-auth==1.1.0
```

Not run by the content team — you will run and verify it in the lab.

Source: [packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)

- Create `requirements.txt` in the project folder. Put the lines from your `pip freeze` output in it, one `name==version` per line.
- Later, on another machine or in a fresh environment, `python3 -m pip install -r requirements.txt` installs everything in the file. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))
- Create a file named `.gitignore` in the project folder with one line: `.venv/`. This follows the guide's instruction to exclude the environment directory from version control. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)) Since Python 3.13, `venv` also creates a `.gitignore` inside the environment folder by default. ([venv docs](https://docs.python.org/3/library/venv.html)) Adding your own project-level file is this lesson's advice, so the rule is visible in the project.

### Part 3 — the code and the test (learning prototype)

File `app.py`:

```python
def add_one(x):
    return x + 1
```

Not run by the content team — you will run and verify it in the lab.

File `test_app.py`:

```python
from app import add_one


def test_add_one():
    assert add_one(3) == 4
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the first test on the pytest "Get Started" page. What we changed: the docs put the function and the test in one file, `test_sample.py`; we split them into `app.py` and `test_app.py`. We renamed `func` to `add_one` and `test_answer` to `test_add_one`. The docs' test says `== 5` and fails on purpose; ours says `== 4` so that it passes. Source: [pytest get started](https://docs.pytest.org/en/stable/getting-started.html)

**What each important part does**

- `app.py` is your program's code. It holds one function.
- `test_app.py` matches the pattern `test_*.py`, so pytest collects it. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))
- `from app import add_one` brings your function into the test file. The test checks your real code, not a copy.
- `def test_add_one():` is the test. The name starts with `test_`, as the docs' own example (`test_answer`) does.
- `assert add_one(3) == 4` is the check. If the result is not 4, pytest reports a failure and prints the real values on an `E` line. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))

### Part 4 — run the test (learning prototype)

Run this from the project folder, with the environment active:

```text
python -m pytest
```

Not run by the content team — you will run and verify it in the lab.

Source: [pytest usage](https://docs.pytest.org/en/stable/how-to/usage.html)

- `python -m pytest` is almost the same as typing `pytest`. The one difference the docs state: it also adds the current directory to `sys.path`, the list of folders Python searches when it meets an `import`. ([pytest usage](https://docs.pytest.org/en/stable/how-to/usage.html))
- This lesson uses `python -m pytest` in every exercise. That is this lesson's advice, not a docs rule. The idea is that the run uses the interpreter you just checked with `which python`. Check it yourself in the lab.
- A run where every collected test passes ends with exit code 0. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))
- (added 2026-11, deepening) What a passing run prints. The docs' quiet run (`pytest -q test_sysexit.py`) shows a line with `.` and `[100%]`, then `1 passed in 0.12s`. The timing in your run will differ. The docs page did not show the output of a run without `-q`, so compare that yourself in the lab. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))

**Break it on purpose.** Change `4` to `5` in `test_app.py` and run again. You should see a line like `E       assert 4 == 5` and a summary line beginning with `FAILED test_app.py::test_add_one`. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html)) Read both. Then change it back and run again. Reading a failure is half of the skill.

**Running less than everything.** ([pytest usage](https://docs.pytest.org/en/stable/how-to/usage.html))

These are example paths from the docs. You have no `tests/` folder, so for your project use `python -m pytest test_app.py` or `python -m pytest test_app.py::test_add_one`. The same forms work after `python -m pytest`; this follows from the docs saying it is almost the same as `pytest`.

- One file: `pytest test_mod.py`
- One test: `pytest tests/test_mod.py::test_func`
- One method of a test class: `pytest tests/test_mod.py::TestClass::test_method`

### Part 5 — run a script and read the exit code (learning prototype)

So far you ran code only through pytest. You can also run a script file directly. The Python docs call this "the most common use case": `python myscript.py`. When you give a file name, the interpreter "reads and executes a script from that file". ([Python command line docs](https://docs.python.org/3/using/cmdline.html))

```text
python3 --version
python3 app.py
echo $?
```

Not run by the content team — you will run and verify it in the lab.

- `python3 --version` prints the Python version number and exits. ([Python command line docs](https://docs.python.org/3/using/cmdline.html))
- `python3 app.py` runs the file `app.py`. Our `app.py` only defines a function, so it prints nothing. That is expected.
- `echo $?` prints the exit status of the most recent command. In Bash, `?` "expands to the exit status of the most recently executed foreground pipeline". ([Bash manual, old 2.05a mirror](https://ftp.gnu.org/old-gnu/Manuals/bash-2.05a/html_node/bashref_25.html)) The current Bash page was not readable when this lesson was written, so only the old mirror was read. For zsh (the macOS default), the zsh manual says the parameter `?` is "The exit status returned by the last command." (`status` is "Same as `?`.") ([zsh parameters](https://zsh.sourceforge.io/Doc/Release/Parameters.html)) Check it yourself: run `echo $?` right after a pytest run and compare with the table in section 3.7. Part 6 below gives a script that sets its own exit code.

**What this prototype does not do**

- It never uses the `requests` package in code. It only installs it and records it. Topic 1.5 (calling HTTP APIs) is where calling an API is taught.
- It uses a flat layout. Section 6 shows what the pytest docs recommend for larger projects.
- It has one test. One test proves the setup works. It does not prove much about the code.

### Parts 6 to 12 (added 2026-11, deepening)

These parts extend the same project. Do Parts 1 to 5 first. None of this code was run by the content team.

### Part 6 — a script with a real exit code (added 2026-11, deepening) (learning prototype)

Adapted from the `main()` pattern in the [`__main__` docs](https://docs.python.org/3/library/__main__.html). We import `add_one` from your `app.py` and read one number from the command line. We changed the docs' echo example into this.

File `cli.py`:

```python
import sys

from app import add_one


def main() -> int | str:
    if len(sys.argv) != 2:
        return "usage: python cli.py NUMBER"
    print(add_one(int(sys.argv[1])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Not run by the content team — you will run and verify it in the lab.

Then, in the shell:

```text
python3 cli.py 3
echo $?
python3 cli.py
echo $?
```

Not run by the content team — you will run and verify it in the lab.

- The `if __name__ == "__main__":` guard means `import cli` in a test does not run the script. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))
- `sys.exit(main())` turns the return value into the exit status. A string is printed to `stderr` and gives exit code 1. ([sys.exit](https://docs.python.org/3/library/sys.html#sys.exit)) So the second run should print the usage text and then `1`. The first run should print `4` and then `0`. Verify that in the lab.
- (Added 2026-12, review fix.) Lab Step 17 replaces this `cli.py` with an integer-only version, `main(argv=None)`, that prints the usage text to stderr and returns 2. Expected exit codes: with this lesson's string-returning version, `python3 cli.py 3` gives 0 and `python3 cli.py` gives 1. With the lab's replacement, the no-argument run gives 2 (the Unix convention for command-line syntax errors, per [sys.exit](https://docs.python.org/3/library/sys.html#sys.exit)). Run this version first, record the 1, then follow the lab.
- The return type `int | str` is this lesson's choice to show both paths in one function. The docs' pattern returns only an int (`main() -> int`). Returning an int is the cleaner habit.
- Run it as a module instead: `python3 -m cli 3`. Python then puts the current working directory at the front of `sys.path`. ([sys docs](https://docs.python.org/3/library/sys.html)) With `python3 cli.py 3` it puts the script's directory there instead. Both are the same folder here.

### Part 7 — `parametrize`, `raises` and a fixture (added 2026-11, deepening) (learning prototype)

Adapted from the docs' [parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html), [assert](https://docs.pytest.org/en/stable/how-to/assert.html) and [fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html) pages. We replaced `eval` and the SMTP connection with your `add_one`, a list and a pathlib file. The `tmp_path` lines are this lesson's own use of the fixture the docs describe (a `pathlib.Path`).

Create a new file `test_more.py` (do not edit `test_app.py`; this matches lab Step 18):

```python
import pytest

from app import add_one


@pytest.mark.parametrize("given,expected", [(3, 4), (0, 1), (-1, 0)])
def test_add_one_many(given, expected):
    assert add_one(given) == expected


def test_add_one_rejects_text():
    with pytest.raises(TypeError, match="str"):
        add_one("3")


@pytest.fixture
def numbers():
    return [1, 2, 3]


def test_fixture_and_tmp_path(numbers, tmp_path):
    out = tmp_path / "out.txt"
    out.write_text(",".join(str(add_one(n)) for n in numbers))
    assert out.read_text() == "2,3,4"
```

Not run by the content team — you will run and verify it in the lab.

- `parametrize` runs `test_add_one_many` three times. The ids look like `test_add_one_many[3-4]`. ([parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html))
- `pytest.raises(TypeError, match="str")` passes only if the code raises `TypeError` and the message matches by `re.search()`. ([assert](https://docs.pytest.org/en/stable/how-to/assert.html)) Whether the message of `"3" + 1` contains `str` is for you to check in the lab. The docs do not say.
- `numbers` is a fixture. The test asks for it by naming it as an argument. Put it in `conftest.py` to share it across test files. ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html)) Practice (added 2026-12, review fix): cut the `numbers` fixture out of `test_more.py`, paste it into a new `conftest.py` (with `import pytest`), re-run, and confirm the test count is unchanged. Per the fixtures page, a fixture in `conftest.py` is available to every test module in that directory. Lab Step 18 has this as a sub-step.
- `tmp_path` gives each test its own empty folder. ([tmp_path](https://docs.pytest.org/en/stable/how-to/tmp_path.html))
- Break it on purpose: change `(-1, 0)` to `(-1, 5)`. Expect `E       AssertionError: assert 0 == 5` style output and a `FAILED test_more.py::test_add_one_many[-1-5]` line, like the docs' parametrize failure. ([parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html))

Now try the selection flags from section 3.14:

```text
python -m pytest -q
python -m pytest -x -q
python -m pytest -k "many" -v
python -m pytest --lf
```

Not run by the content team — you will run and verify it in the lab.

- `-q` makes the output shorter. `-x` stops at the first failure. `-k "many"` runs only tests whose names match. `--lf` reruns only what failed last time. ([pytest reference](https://docs.pytest.org/en/stable/reference/reference.html), [usage](https://docs.pytest.org/en/stable/how-to/usage.html))

### Part 8 — describe the project in `pyproject.toml` (added 2026-11, deepening) (learning prototype)

Assembled from the packaging guide, the dependency-groups spec and the uv init page. The name `spam-eggs` and the `spam:main_cli` line are the guide's own examples. Rename them for your project.

```toml
[build-system]
requires = ["setuptools >= 77.0.3"]
build-backend = "setuptools.build_meta"

[project]
name = "spam-eggs"
version = "2020.0.0"
requires-python = ">= 3.8"
dependencies = ["httpx"]

[project.scripts]
spam-cli = "spam:main_cli"

[dependency-groups]
test = ["pytest>7", "coverage"]
```

Not run by the content team — you will run and verify it in the lab.

Sources: [writing pyproject.toml](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/), [dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/), [uv init](https://docs.astral.sh/uv/concepts/projects/init/).

- `[build-system]` says how to build the project. `[project]` says what it is and what it needs. `[dependency-groups]` lists tools that only developers need. ([pyproject.toml spec](https://packaging.python.org/en/latest/specifications/pyproject-toml/))
- `spam-cli = "spam:main_cli"` would create a `spam-cli` command that calls `main_cli` in the `spam` module, once the project is installed. This sample does not ship a `spam` module, so installing it as printed will not give a working command. It shows the shape only.
- For a real project you would use `pip install -e . --group dev` (with `dev = ["pytest"]` in the group). ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)) Whether pip builds a flat two-file project like yours without a package layout is not covered by any page read. Treat Part 8 as a reading exercise first, or try it in the lab and report what happens.
- The uv init page's own generated build system is `requires = ["uv_build>=0.13.10,<0.14"]` and `build-backend = "uv_build"`. ([uv init](https://docs.astral.sh/uv/concepts/projects/init/))

### Part 9 — the same project with uv (added 2026-11, deepening) (learning prototype)

Do this in a second, new folder so you can compare. Install uv: `curl -LsSf https://astral.sh/uv/install.sh | sh`, or `brew install uv`, or `pipx install uv` (recommended over pip), or `pip install uv`. Update with `uv self update`. ([uv install](https://docs.astral.sh/uv/getting-started/installation/)) The page I read did not show a `uv --version` check, so verify the install in the lab.

```text
uv init example-app
cd example-app
uv add requests
uv add --dev pytest
uv run pytest
```

Not run by the content team — you will run and verify it in the lab.

- `uv init` has variants. Application is the default (`--app`). `--lib` is a library, always a packaged project. `--package` makes a packaged project. `--build-backend <name>` implies `--package` (accepts `hatchling`, `uv_build`, `flit-core`, `pdm-backend`, `setuptools`, `maturin`, `scikit-build-core`). `--no-package` makes `pyproject.toml`, `main.py`, a readme and `.python-version`, and the project is not installed. `--bare` makes only `pyproject.toml`. ([uv init](https://docs.astral.sh/uv/concepts/projects/init/))
- The init page shows `uv init example-app` producing `.python-version`, `README.md`, `pyproject.toml` and `src/example_app/__init__.py`. The library variant adds a `py.typed` marker. The app entry point in `pyproject.toml` is `example-app = "example_app:main"`. ([uv init](https://docs.astral.sh/uv/concepts/projects/init/))
- The init page shows a `src/` layout for the default app; `--no-package` gives `main.py`. The two docs pages agree, and the contrast is the flag. What your installed uv generates was not run here, so look at the files it made and compare with this list. (Updated 2026-12, review fix: the earlier claim that behaviour "changed between versions" had no source and was removed.)
- `.venv/` and `uv.lock` appear after the first `uv run`, `uv sync` or `uv lock`. ([uv guide](https://docs.astral.sh/uv/guides/projects/))
- `uv add --dev pytest` puts `pytest` in the `dev` group, not in `project.dependencies`. ([uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/))
- Compare the two projects. What does `uv.lock` hold that your `requirements.txt` from `pip freeze` also holds? What does it add? (Hint: section 3.10.)

### Part 10 — lock and verify with pip tools (added 2026-11, deepening) (learning prototype)

```text
python -m pip install 'pip-tools [stable]'
echo "requests" > requirements.in
pip-compile --generate-hashes requirements.in
pip-sync
python -m pip install --require-hashes -r requirements.txt
```

Not run by the content team — you will run and verify it in the lab.

- `pip-compile` reads `requirements.in` and writes a pinned `requirements.txt` with `# via` comments. `--generate-hashes` adds the hashes. `pip-sync` makes the venv match the file. ([pip-tools](https://pip-tools.pypa.io/en/stable/))
- `--require-hashes` turns on hash-checking mode. Every requirement must then be pinned with `==` and carry a hash, or pip stops with an error. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/))
- `pip-sync` makes the venv match the file. The pip-tools page says: "This will install/upgrade/uninstall everything necessary to match the `requirements.txt` contents." It also says: "`pip-sync` will not upgrade or uninstall packaging tools like `setuptools`, `pip`, or `pip-tools` itself." So `pip-tools` stays installed. ([pip-tools](https://pip-tools.pypa.io/en/stable/)) Run `pip freeze` afterwards to confirm.
- Break it on purpose: delete one `--hash` line from one package in `requirements.txt` and re-run the last command. The docs say an unhashed dependency "will result in an error". Read the error text in the lab. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/))

### Part 11 — lint, format, type-check (added 2026-11, deepening) (learning prototype)

In the uv project:

```text
uv add --dev ruff
uv run ruff check
uv run ruff check --fix
uv run ruff format
```

Not run by the content team — you will run and verify it in the lab.

([ruff tutorial](https://docs.astral.sh/ruff/tutorial/)) In the pip project: `python3 -m pip install mypy` then `mypy app.py`. ([mypy](https://mypy.readthedocs.io/en/stable/getting_started.html)) `add_one` has no type hints yet, so mypy has little to say. Topic 1.2 teaches hints. Come back and run `mypy --strict` after it.

Pre-commit needs a Git repository. Topic 13.1 teaches Git. After that: `pip install pre-commit`, create `.pre-commit-config.yaml`, run `pre-commit install`, then `pre-commit run --all-files`. ([pre-commit](https://pre-commit.com/)) Running `pre-commit install` in a folder with no `.git` is expected to fail. That is the team's expectation, not tested.

### Part 12 — pin a Python version (added 2026-11, deepening) (learning prototype)

```text
uv python list --only-installed
uv python pin 3.12
cat .python-version
uv python find
```

Not run by the content team — you will run and verify it in the lab.

- `uv python pin` writes `.python-version` in the current directory. `uv python find` prints the first matching executable. `.venv` and `VIRTUAL_ENV` take precedence over `PATH`. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/))
- Whether `3.12` is the right pin for you depends on your machine. The lesson asked for 3.11 or newer. Use any version that `uv python list` shows and that your project accepts.

---

## 6. Real-world use

A production project keeps the same parts. The differences are in discipline and layout.

**One environment per project.** Each project has its own `.venv`, so that their package installations stay separate. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**The environment is disposable, the list is not.** The `.venv` folder is excluded from version control. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)) A new team member, or a build machine, rebuilds it with `python3 -m pip install -r requirements.txt`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**Versions are pinned and upgraded on purpose.** A pinned line such as `requests==2.18.4` means everyone installs the same version. To move to a newer one you run `python3 -m pip install --upgrade requests` and update the file. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**Scripts and machines read the exit code.** A person reads the printed report. An automated job cannot, so it reads the exit code: 0 for all passed, 1 for failures, 5 for no tests collected. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html)) Topic 13.2 builds a pipeline that blocks a failing change. That this is how such a pipeline decides is this lesson's remark, not a statement from the docs cited here.

**Activation is often skipped in automation.** You can run the environment's interpreter by its full path, with no activation step. ([venv docs](https://docs.python.org/3/library/venv.html))

**Larger projects use a `src` layout.** The pytest docs "strongly" suggest it: your package lives in `src/mypkg/` and your tests live in a separate `tests/` folder. For new projects they also recommend the `importlib` import mode. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)) The docs show this config file, labelled "content of pytest.toml":

```text
[pytest]
addopts = ["--import-mode=importlib"]
```

Production-ready pattern, copied unchanged from the docs. Source: [pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)

Not run by the content team — you will run and verify it in the lab.

- `addopts` adds options to every pytest run, so nobody has to type them.
- For a `src` layout the same page gives the setting `pythonpath = ["src"]`, for when the project itself is not installed. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html))
- The same page shows another route: `pip install -e . --group dev`, with `dev = ["pytest"]` under `[dependency-groups]` in a file named `pyproject.toml`. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)) Section 3.8 and Part 8 now explain `pyproject.toml` and dependency groups, so you can read that route.

You do not need the `src` layout yet. Keep your first project flat. (Added 2026-12, review fix.) Lab Step 25 exercises the `src` layout and an editable install (section 3.15). It moves `app.py` into `src/`, then runs the tests three ways: with no config, with `pythonpath = ["src"]`, and with `pip install -e . --group dev`. Whether setuptools discovers `src/` on its own was not verified; the step asks you to report what happens. Whether pip builds the flat project was also not verified (see Part 8).

**What a production setup adds (added 2026-11, deepening).**

- **A lock that is committed.** For an application, commit `uv.lock` (or the `pip-compile` output). `.venv` is not committed. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/)) The application-versus-library split is team judgement.
- **Automated machines check the lock.** `--locked` raises an error "instead of updating the lockfile" if it is out of date. `uv lock --check` verifies without changing it. `--frozen` uses the lockfile without checking. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/)) Which of these a CI job should use is team judgement. A check that fails on drift is the safer starting point. Topic 13.2 builds the pipeline.
- **Hashes for server deployments.** Hash-checking mode is "a good fit for automated server deployments". ([pip repeatable installs](https://pip.pypa.io/en/stable/topics/repeatable-installs/))
- **Regular installs in CI, editable installs on your laptop.** The pip page recommends regular installs for CI and deployments because they "most closely mirror" a built distribution. ([pip local installs](https://pip.pypa.io/en/stable/topics/local-project-installs/))
- **Dev tools live in a group.** `pytest`, `ruff` and `mypy` go in the `dev` (or `test` or `lint`) group, so they are not part of the published metadata. ([dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/))
- **Tests import `main()`; the script returns a real exit code.** Using `python -m pytest` and `sys.exit(main())` together is team advice. A CI job or a shell script can then read `$?`. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))
- **A pytest config file with registered markers.** `markers = [...]` under `[pytest]` plus `--strict-markers` turns a typo in a marker name into an error instead of a warning. ([markers](https://docs.pytest.org/en/stable/how-to/mark.html))
- **Checks before commit.** `pre-commit` runs hooks such as `check-yaml`, `end-of-file-fixer` and `trailing-whitespace` before each commit. ([pre-commit](https://pre-commit.com/)) Whether `ruff` and `mypy` have ready-made hooks was not checked; the pages read show only the three hooks named.
- **Why this matters for agents.** Later topics call a model. A fully pinned, hashed install means the agent runs the same code in test and in production. That link is this lesson's reasoning, not a docs claim.

---

## 7. Limits, alternatives and trade-offs

**Limits of `venv` + `pip` + `requirements.txt`**

- **Activation is per terminal.** A new terminal starts outside the environment. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)) Forgetting this is the most common failure (see section 8).
- **Creating over an existing folder does not give a clean start.** An existing target directory is re-used. You need `--clear` to delete its contents first. ([venv docs](https://docs.python.org/3/library/venv.html))
- **A Python upgrade needs a step.** After Python itself is upgraded in place, the `--upgrade` option upgrades the environment. ([venv docs](https://docs.python.org/3/library/venv.html))
- **The requirements file is only as good as your habit.** Nothing in this path updates `requirements.txt` for you. If you install a package and forget to record it, the file is wrong. (This is an observation that follows from the commands above: installing and recording are two separate commands.)
- **The flat layout has a naming limit.** With pytest's default import mode, `prepend`, test files need unique names. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| `uv` | One tool for the whole flow. `uv init` creates the project files (`.gitignore`, `.python-version`, `pyproject.toml`, `README.md`). `uv add requests` adds a dependency. `uv run example.py` runs a script. `uv sync` installs what the project lists. `.venv/` and a lock file, `uv.lock`, are created on the first project command. `uv.lock` is committed and is not edited by hand. For pytest: `uv add --dev pytest`. ([uv projects guide](https://docs.astral.sh/uv/guides/projects/), [pytest get started](https://docs.pytest.org/en/stable/getting-started.html)) | A second set of commands and files to learn. It hides the steps this lesson wants you to see. | Emerging relative to `pip` (this lesson's judgement) |
| `src` layout with `--import-mode=importlib` | The layout the pytest docs strongly suggest, and the import mode they recommend for new projects. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)) | More folders and a config file. Too much for a two-file project. | Established |
| `--system-site-packages` | An environment created with this option has `include-system-site-packages` set to `true` in `pyvenv.cfg`. ([venv docs](https://docs.python.org/3/library/venv.html)) | It works against the isolation that is the reason for a virtual environment. | Established |

**More alternatives and trade-offs (added 2026-11, deepening)**

| Choice | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| `uv` as the main tool (Parts 9 and 12) | One tool for environments, dependencies, locks and Python versions. `uv run` checks lock and environment before each run. ([uv guide](https://docs.astral.sh/uv/guides/projects/)) | Version 0.13.10 on PyPI: a 0.x number. The docs mark `uv python install --default` as experimental. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/)) Judgement: pip + venv stays the base path. | Emerging (judgement) |
| `pip-tools` | `requirements.in` to pinned `requirements.txt`, with optional hashes, using the pip you already know. ([pip-tools](https://pip-tools.pypa.io/en/stable/)) | You install it in each project's venv. Two files to keep in step. | Established |
| `uv pip compile` | The same idea inside uv. ([uv pip compile](https://docs.astral.sh/uv/pip/compile/)) | The page does not mention `--generate-hashes`. | Emerging (judgement) |
| `pip freeze` into `requirements.txt` | Pins direct and transitive packages. ([pip repeatable installs](https://pip.pypa.io/en/stable/topics/repeatable-installs/)) | No hashes. Direct and transitive packages are mixed in one list. | Established |
| `pyenv` | Many Python versions per user or directory. ([pyenv](https://github.com/pyenv/pyenv)) | Builds from source, so it needs build dependencies. No official Windows support (use `pyenv-win`). | Established (judgement) |
| `uv python` | Downloads and pins Pythons with no build step. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/)) | Ties you to uv for this job. | Emerging (judgement) |
| Editable install (`-e`) | No re-install after each edit. ([pip local installs](https://pip.pypa.io/en/stable/topics/local-project-installs/)) | Behaviour can differ from a regular install; setuptools leaves `.egg-info`. | Established |
| `[dependency-groups]` | Local-only dev tools, never in published metadata. ([dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/)) | Newer than extras. A tool must support it (pip with `--group`, uv). | Established, newer |
| `[project.optional-dependencies]` | Extras users can request: `package[extra]`. ([uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/)) | Published, so do not put private dev tools there. | Established |
| pyright | Not covered: no official page was opened. Only mypy was verified. | Not stated. | Not assessed |

**When not to use hash mode or a strict lock (added 2026-11, deepening).** Hash mode needs every dependency pinned with `==` and hashed, or pip errors. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/)) For a quick throwaway script that is more work than it saves. For a library, wide bounds in `pyproject.toml` are the team's advice (section 3.9). `uv sync` is exact and removes packages that are not selected, so do not hand-install extra packages into a uv project and expect them to stay. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

**Limits of what this lesson verified (added 2026-11, deepening).** PEP 660 and how `pip install -e .` works inside were not read from any page. `pip lock` appears only as a link on pip's page, with no content read. Constraints files (`-c`) were not on any page read.

**When not to use this path**

- Do not learn `uv` and `pip` side by side in this topic's first pass. Learn the base path first, then repeat the project with uv (Part 9) as a second pass. Learning one set of commands first is this lesson's advice.
- Do not introduce the `src` layout for a first two-file project. Move to it when the project grows. (This is this lesson's advice; the docs' recommendation is for projects in general.)
- Do not skip the virtual environment and install into the Python that came with your machine. Then every project shares one set of packages, which is the problem the environment exists to solve. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

---

## 8. Common mistakes

The list of likely mistakes is this lesson's own. The way to spot and fix each one comes from the cited pages.

**1. Forgetting to activate**

- *How to spot it:* `which python` prints a path that does not end with `.venv/bin/python`.
- *How to fix it:* run `source .venv/bin/activate` and check again. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**2. Opening a new terminal and expecting the environment to still be active**

- *How to spot it:* commands that worked a minute ago now cannot find your packages, and `which python` shows the wrong path.
- *How to fix it:* activate again in the new terminal. Do not create the environment again. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**3. Installing into the system Python**

- *How to spot it:* you ran `pip install` before activating. After you activate, `python3 -m pip freeze` does not list the package.
- *How to fix it:* activate, confirm with `which python`, then install again. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**4. A test file with the wrong name**

- *How to spot it:* pytest finishes with exit code 5, "no tests collected". The file is called something like `app_tests.py` or `check_app.py`.
- *How to fix it:* rename it to match `test_*.py` or `*_test.py`. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html), [pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

**5. Reading "no tests ran" as "nothing failed"**

- *How to spot it:* you see no failures and move on, but no test actually ran.
- *How to fix it:* treat only exit code 0 as a pass. Code 5 means nothing was collected. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

**6. Running pytest from the wrong folder**

- *How to spot it:* no tests collected (exit code 5).
- *How to fix it:* run from the project directory. pytest collects from the current directory and its subdirectories. ([pytest get started](https://docs.pytest.org/en/stable/getting-started.html))

**7. The test cannot import your code**

- *How to spot it:* the run stops with an import error for `app` before any test runs.
- *How to fix it:* check that the file is named exactly `app.py` (the test says `from app import ...`) and that it sits in the same folder as `test_app.py`. Check that you run pytest from that project folder. Then run again. This lesson does not claim that `python -m pytest` cures an import error. Its only reason for using `python -m pytest` is team advice: the run then uses the interpreter you just checked with `which python`.

**8. Putting `.venv` into version control**

- *How to spot it:* the `.venv` folder shows up among the files your version control wants to record.
- *How to fix it:* exclude the environment directory, for example with a `.gitignore` containing `.venv/`. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**9. A stale `requirements.txt`**

- *How to spot it:* a fresh environment built with `python3 -m pip install -r requirements.txt` is missing a package your code needs.
- *How to fix it:* run `python3 -m pip freeze` and update the file every time you install or upgrade something. ([packaging guide](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/))

**10. Re-running the create command to "reset" a broken environment**

- *How to spot it:* you ran `python3 -m venv .venv` again and the old packages are still there.
- *How to fix it:* an existing directory is re-used. Use `--clear` to delete its contents first, then install from `requirements.txt`. ([venv docs](https://docs.python.org/3/library/venv.html))

**11. Windows PowerShell refuses to run the activate script**

- *How to spot it:* `.venv\Scripts\Activate.ps1` is blocked.
- *How to fix it:* you may need `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`. ([venv docs](https://docs.python.org/3/library/venv.html))

**12. Two test files with the same name in different folders**

- *How to spot it:* a growing project has, say, two files both called `test_utils.py`, and pytest's default import mode is in use.
- *How to fix it:* give test files unique names, or adopt `--import-mode=importlib` as the docs recommend for new projects. ([pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html))

**Mistakes added in the deepening (added 2026-11, deepening)**

**13. A script returns a message and "succeeds" or fails unexpectedly**

- *How to spot it:* `main()` returns a string and `echo $?` prints 1, or you expected 0.
- *How to fix it:* return an integer from `main()`. An integer is the exit status, 0 for success. Any other object is printed to `stderr` and gives 1. ([sys.exit](https://docs.python.org/3/library/sys.html#sys.exit))

**14. Running the script on import**

- *How to spot it:* `import cli` in a test prints output or exits the test run.
- *How to fix it:* put the call under `if __name__ == '__main__':`. ([`__main__` docs](https://docs.python.org/3/library/__main__.html))

**15. pytest config seems ignored**

- *How to spot it:* your `[tool.pytest]` settings in `pyproject.toml` do nothing, and a `pytest.ini` or `pytest.toml` exists.
- *How to fix it:* the first file found wins and files are never merged. Keep one config file. In `pyproject.toml` use `[tool.pytest]` (pytest 9.0+) or `[tool.pytest.ini_options]` (pytest 6.0+). ([customize](https://docs.pytest.org/en/stable/reference/customize.html))

**16. A typo in a marker name**

- *How to spot it:* a warning about an unregistered mark, and a `-m` selection that runs nothing useful.
- *How to fix it:* register the marker in config and add `--strict-markers` so unknown marks become errors. ([markers](https://docs.pytest.org/en/stable/how-to/mark.html))

**17. `-k ''` on Windows**

- *How to spot it:* the keyword expression is not applied as you expect.
- *How to fix it:* use double quotes, `-k "name"`. ([usage](https://docs.pytest.org/en/stable/how-to/usage.html)) The page only says to use `""` instead of `''` on Windows; what the failure looks like is not stated.

**18. Editing `uv.lock` by hand, or not committing it**

- *How to spot it:* a hand-edited lock, or no `uv.lock` in version control.
- *How to fix it:* never edit it by hand. Let `uv lock` or `uv sync` rewrite it, and commit it. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/))

**19. Lock out of date, and a CI-style run fails**

- *How to spot it:* a command with `--locked` raises an error instead of updating the lockfile.
- *How to fix it:* run `uv lock` (or `uv lock --upgrade-package <package>` for one package) and commit the new file. `uv lock --check` tests it without changing it. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

**20. Hash mode fails on an unhashed or unpinned dependency**

- *How to spot it:* pip raises an error in `--require-hashes` mode.
- *How to fix it:* pin every line with `==` and give it a hash. Regenerate with `pip-compile --generate-hashes`. Install your own project with `--no-deps`. ([pip secure installs](https://pip.pypa.io/en/stable/topics/secure-installs/), [pip-tools](https://pip-tools.pypa.io/en/stable/))

**21. Dev tools in the published dependencies**

- *How to spot it:* `pytest` appears in `dependencies` or in an extra that users install.
- *How to fix it:* move it to a dependency group (`uv add --dev pytest`). Groups are never included in built distributions. ([dependency groups spec](https://packaging.python.org/en/latest/specifications/dependency-groups/), [uv dependencies](https://docs.astral.sh/uv/concepts/projects/dependencies/))

**22. Using `uv sync` and losing a hand-installed package**

- *How to spot it:* a package you installed by hand with pip has vanished after `uv sync`.
- *How to fix it:* `uv sync` is exact and removes packages that are not selected. Add the package with `uv add`, or use `uv sync --inexact`. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

**23. Trying pyenv on Windows**

- *How to spot it:* pyenv does not work on a Windows machine.
- *How to fix it:* "Pyenv does not officially support Windows"; the page recommends `pyenv-win`. ([pyenv](https://github.com/pyenv/pyenv))

**24. A fixture that opens a network connection**

- *How to spot it:* tests are slow or fail with no network. The docs' sample opens an SMTP connection to `smtp.gmail.com`.
- *How to fix it:* return a local object instead, as Part 7 does. ([fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html))

**25. Running `pre-commit install` without Git**

- *How to spot it:* the command fails in a folder with no `.git`. This is the team's expectation, not tested.
- *How to fix it:* initialise a Git repository first (topic 13.1), then run it. A success prints `pre-commit installed at .git/hooks/pre-commit`. ([pre-commit](https://pre-commit.com/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. What is inside a `.venv` folder, and what problem does it solve? Then explain why `.venv` is kept out of version control while `requirements.txt` stays with the project, and how the second lets you rebuild the first.
2. You open a new terminal, run `python3 -m pip install requests`, and later your project cannot find the package. What most likely happened? Which one command would have told you before you installed, and what should its output end with?
3. You run pytest and see no failures. Why is that not yet proof that your tests passed? Name the exit codes for "all passed", "some failed" and "no tests collected", and say what file-name rule decides whether a test file is collected at all.

Added in the deepening (added 2026-11, deepening):

4. Explain the difference between `pyproject.toml`, `requirements.txt` and `uv.lock`. Which hold broad requirements and which hold exact versions? What is a transitive dependency, and what does `--require-hashes` protect you from?
5. Your script's `main()` returns the string `"bad input"`. What is the exit code and where does the text go? Why is `if __name__ == '__main__':` needed for tests to import the file safely? Name which sources give you each answer.
6. You want a dev-only tool and a published optional feature. Which table or command do you use for each, and why are dependency groups not in the built package? Then name three pytest features beyond `assert` (for example a fixture scope, `parametrize`, a marker) and say when you would reach for each.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Installing packages using pip and virtual environments — https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
- venv — Creation of virtual environments — https://docs.python.org/3/library/venv.html
- pytest: Get Started — https://docs.pytest.org/en/stable/getting-started.html
- pytest: How to invoke pytest (usage) — https://docs.pytest.org/en/stable/how-to/usage.html
- pytest: exit codes — https://docs.pytest.org/en/stable/reference/exit-codes.html
- pytest: Good Integration Practices — https://docs.pytest.org/en/stable/explanation/goodpractices.html
- uv: Working on projects — https://docs.astral.sh/uv/guides/projects/
- pytest on PyPI (version 9.2.0, Python 3.10 or later) — https://pypi.org/project/pytest/
- Status of Python versions — https://devguide.python.org/versions/
- Python command line and environment (running a script, `--version`, `-m`) — https://docs.python.org/3/using/cmdline.html
- Bash manual, special parameter `?` (old 2.05a mirror) — https://ftp.gnu.org/old-gnu/Manuals/bash-2.05a/html_node/bashref_25.html

Sources added 2026-11 (deepening):

- zsh parameters (`?`, `status`) — https://zsh.sourceforge.io/Doc/Release/Parameters.html
- Writing your pyproject.toml — https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
- pyproject.toml specification — https://packaging.python.org/en/latest/specifications/pyproject-toml/
- Version specifiers — https://packaging.python.org/en/latest/specifications/version-specifiers/
- Dependency groups specification — https://packaging.python.org/en/latest/specifications/dependency-groups/
- pip: Repeatable installs — https://pip.pypa.io/en/stable/topics/repeatable-installs/
- pip: Secure installs — https://pip.pypa.io/en/stable/topics/secure-installs/
- pip: Local project installs — https://pip.pypa.io/en/stable/topics/local-project-installs/
- pip-tools — https://pip-tools.pypa.io/en/stable/
- uv: project layout — https://docs.astral.sh/uv/concepts/projects/layout/
- uv: locking and syncing — https://docs.astral.sh/uv/concepts/projects/sync/
- uv: managing dependencies — https://docs.astral.sh/uv/concepts/projects/dependencies/
- uv: project init — https://docs.astral.sh/uv/concepts/projects/init/
- uv: Python versions — https://docs.astral.sh/uv/concepts/python-versions/
- uv: pip compile — https://docs.astral.sh/uv/pip/compile/
- uv: installation — https://docs.astral.sh/uv/getting-started/installation/
- pyenv — https://github.com/pyenv/pyenv
- Python docs: `__main__` — https://docs.python.org/3/library/__main__.html
- Python docs: `sys` (`sys.path`, `sys.exit`) — https://docs.python.org/3/library/sys.html
- pytest: fixtures — https://docs.pytest.org/en/stable/how-to/fixtures.html
- pytest: parametrize — https://docs.pytest.org/en/stable/how-to/parametrize.html
- pytest: assert and `pytest.raises` — https://docs.pytest.org/en/stable/how-to/assert.html
- pytest: `tmp_path` — https://docs.pytest.org/en/stable/how-to/tmp_path.html
- pytest: markers — https://docs.pytest.org/en/stable/how-to/mark.html
- pytest: reference (flags) — https://docs.pytest.org/en/stable/reference/reference.html
- pytest: configuration files — https://docs.pytest.org/en/stable/reference/customize.html
- ruff tutorial — https://docs.astral.sh/ruff/tutorial/
- mypy getting started — https://mypy.readthedocs.io/en/stable/getting_started.html
- pre-commit — https://pre-commit.com/

**Not verified by this lesson — check these yourself in the lab**

- No code or command in this lesson has been run. Run each one and compare with what the lesson says.
- **Using the installed dependency in code.** The example installs and records `requests` but never imports it.
- **`python` versus `python3` inside an active environment.** The commands follow each source page (`python3 -m pip ...`, `which python`, `python -m pytest`). No page read for this lesson says both names point to the same interpreter once the environment is active. Check both with `which`.
- **`echo $?` in zsh.** (Updated 2026-11, deepening) The zsh manual documents `?` as "The exit status returned by the last command." Still run it on your shell. The current Bash page was never read; only the old mirror.
- **Windows forms of the pip and pytest commands.** Windows lines are given only for creating, activating and `where python`. Behaviour of the `py` launcher beyond that was not verified.
- **Test function naming.** The docs state the rule for file names only. The example keeps the `test_` prefix on the function name because the docs' own example does.
- **What a passing run prints.** (Updated 2026-11, deepening) The docs show the quiet form: `.` with `[100%]` then `1 passed in 0.12s`. The output of a run without `-q` was not shown.
- **pip details.** The pip docs are version 26.3; the pip a learner gets was not checked. The exact output format of `pip freeze` was not read. The `requests` version and exact Python patch numbers were not checked. uv is 0.13.10 on PyPI.
- **pytest flags.** (Updated 2026-11, deepening) The reference page now gives help text for `-k`, `-x`, `--maxfail`, `-q`, `-v`, `-m`, `--lf`, `-s`, `-r` and `--tb`, so Part 7 uses them. Behaviour beyond that help text was not read.
- **Not covered by any page opened (deepening).** pyright. PEP 660 and how `pip install -e .` works inside. `pip lock`. Constraints files (`-c`). pytest `monkeypatch` and teardown-ordering details (topic 1.6). A `uv --version` check. What `uv init` generates on your installed version (the init page shows `src/` for the default app and `main.py` with `--no-package`; not run). The "DID NOT RAISE" message. Several pages were summarised by the fetch tool (tmp_path, uv dependencies, uv guide, pip local installs), so check exact wording before quoting. The `uv.lock` claim that it covers all Python markers is from the layout page and was not tested.
- **None of the added code was run.** Run Parts 6 to 12 and compare.
