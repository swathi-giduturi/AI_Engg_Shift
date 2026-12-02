# Resources 1.1 — Python working environment (venv, dependencies, scripts, first test)

Researched 2026-11-25. Outcome: set up a new Python project from an empty folder, install a dependency, write and run one passing automated test. Prerequisites: none. JD: R1. No TOPICS.md note names 1.1.

## 1. Key facts

1. A virtual environment is created with the `venv` module: `python -m venv /path/to/new/virtual/environment`. https://docs.python.org/3/library/venv.html
2. If the target directory already exists it is re-used; `--clear` deletes its contents first; `--upgrade` upgrades the environment after an in-place Python upgrade. https://docs.python.org/3/library/venv.html
3. Activate (POSIX bash/zsh): `source <venv>/bin/activate`. Windows cmd.exe: `<venv>\Scripts\activate.bat`. Windows PowerShell: `<venv>\Scripts\Activate.ps1`. Fish: `source <venv>/bin/activate.fish`. https://docs.python.org/3/library/venv.html
4. Activation is not required: you can run the environment's interpreter by its full path. https://docs.python.org/3/library/venv.html
5. On Windows PowerShell you may need: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`. https://docs.python.org/3/library/venv.html
6. `deactivate` leaves the environment. https://docs.python.org/3/library/venv.html
7. What the environment contains: `bin` (`Scripts` on Windows) with the Python executable copy/symlink; `lib/pythonX.Y/site-packages` (`Lib\site-packages` on Windows) where packages install; `pyvenv.cfg`. https://docs.python.org/3/library/venv.html
8. `pyvenv.cfg` keys: `home` (the Python installation the command was run from); `include-system-site-packages` (`true` only if `--system-site-packages` was given). https://docs.python.org/3/library/venv.html
9. pip is installed in new environments by default since Python 3.4; since 3.13 a `.gitignore` is created in the venv by default. https://docs.python.org/3/library/venv.html
10. The packaging guide suggests creating the environment in the project and calling it `.venv` (page wording: "Generally, you can just create this in your project and call it `.venv`"). Unix/macOS: `python3 -m venv .venv`; Windows: `py -m venv .venv`. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
11. Confirm the active interpreter: `which python` (Unix/macOS) or `where python` (Windows); the output should end with `.venv/bin/python` or `.venv\Scripts\python`. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
12. Install with `python3 -m pip install requests`; pin with `python3 -m pip install 'requests==2.18.4'`; upgrade with `python3 -m pip install --upgrade requests`. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
13. `python3 -m pip freeze` lists installed packages; a `requirements.txt` (one `name==version` per line) is installed with `python3 -m pip install -r requirements.txt`. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
14. Guide's reason for venvs: they let you "manage separate package installations for different projects"; each is isolated. Exclude the environment directory from version control (for example via `.gitignore`). Closing the shell deactivates it; reactivate in a new shell without re-creating. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
15. Install pytest inside a virtual environment: `pip install -U pytest` (uv users: `uv add --dev pytest`). https://docs.pytest.org/en/stable/getting-started.html
16. pytest collects files matching `test_*.py` or `*_test.py` from the current directory and subdirectories; run with `pytest` from the project directory. https://docs.pytest.org/en/stable/getting-started.html
17. A failing assert prints `E       assert 4 == 5` and a summary line `FAILED test_sample.py::test_answer - assert 4 == 5`. https://docs.pytest.org/en/stable/getting-started.html
18. `python -m pytest` is almost equivalent to `pytest`, except it also adds the current directory to `sys.path`. https://docs.pytest.org/en/stable/how-to/usage.html
19. Run one file: `pytest test_mod.py`; one test: `pytest tests/test_mod.py::test_func`; a class method: `pytest tests/test_mod.py::TestClass::test_method`. https://docs.pytest.org/en/stable/how-to/usage.html
20. pytest exit codes: 0 all collected and passed; 1 some failed; 2 interrupted by user; 3 internal error; 4 command-line usage error; 5 no tests collected; 6 max warnings exceeded (`--max-warnings`). Exposed as `pytest.ExitCode`. https://docs.pytest.org/en/stable/reference/exit-codes.html
21. pytest good practices: "strongly" suggests a `src` layout (`src/mypkg/`, tests in `tests/`); for new projects recommends `--import-mode=importlib`; with default `prepend`, test files need unique names. https://docs.pytest.org/en/stable/explanation/goodpractices.html
22. pytest config example (`pytest.toml`): `[pytest]` / `addopts = ["--import-mode=importlib"]`; for src layout without an editable install use `pythonpath = ["src"]`. https://docs.pytest.org/en/stable/explanation/goodpractices.html
23. Editable install plus dev dependency group: `pip install -e . --group dev`, with `[dependency-groups]` / `dev = ["pytest"]` in `pyproject.toml`. https://docs.pytest.org/en/stable/explanation/goodpractices.html
24. Alternative tool uv: `uv init` (creates `.gitignore`, `.python-version`, `pyproject.toml`, `README.md`, a `src/<name>/__init__.py` in the page's example), `uv add requests`, `uv run example.py`, `uv sync`. `.venv/` and `uv.lock` are created on first project command; `uv.lock` is committed and not edited by hand. https://docs.astral.sh/uv/guides/projects/
25. Running a script: "The most common use case is, of course, a simple invocation of a script: `python myscript.py`". With a file name argument the interpreter "reads and executes a script from that file". https://docs.python.org/3/using/cmdline.html
26. `-V` / `--version` "Print the Python version number and exit" (example output `Python 3.8.0b2+`). https://docs.python.org/3/using/cmdline.html
27. `-m <module-name>`: "Locate the module using the standard import mechanism and execute its contents as the `__main__` module." Give no `.py` extension. So `python -m pytest` runs the pytest module with that interpreter. https://docs.python.org/3/using/cmdline.html
28. Bash special parameter `?`: "Expands to the exit status of the most recently executed foreground pipeline." (So `echo $?` prints the last command's exit status.) Opened via the old Bash 2.05a manual mirror because the current gnu.org page returned HTTP 429; wording on the current page was not read. https://ftp.gnu.org/old-gnu/Manuals/bash-2.05a/html_node/bashref_25.html
29. At startup Python prepends a "potentially unsafe path" to `sys.path`, before the `PYTHONPATH` entries. For `python script.py` it prepends the script's directory (symbolic links resolved); for `python -m module` the current working directory; for `python -c code` and the REPL an empty string (current working directory). `-P` or the `PYTHONSAFEPATH` environment variable turns this off. Opened 2026-11-26; the last 8433 characters of the page were not read, but the `sys.path` section was. https://docs.python.org/3/library/sys.html

### 1b. Deepening key facts (added 2026-11, deepening)

All opened 2026-11-27. Numbering continues from fact 29. Where a fetch tool summary paraphrased a page, I say so; quotes are only those the tool returned in quotation marks.

#### A. pyproject.toml and PEP 621 (added 2026-11, deepening)

30. `pyproject.toml` has three top-level tables: `[build-system]` (only key `requires` is mandatory; "declares any Python level dependencies that must be installed in order to run the project's build system successfully"), `[project]` (core metadata, approved through PEP 621 in November 2020; metadata is static or dynamic; only `name` must be static), and `[tool]` (tool config, each tool in its own sub-table). A fourth table, `[dependency-groups]`, also exists. https://packaging.python.org/en/latest/specifications/pyproject-toml/
31. `dynamic` lists metadata fields left unspecified so a tool can fill them later; back-ends must raise an error if `name` is listed in `dynamic`. https://packaging.python.org/en/latest/specifications/pyproject-toml/ and https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
32. `[build-system]` keys: `requires` (packages needed to build, normally the backend) and `build-backend` (the backend that builds). Example: `requires = ["setuptools >= 77.0.3"]`, `build-backend = "setuptools.build_meta"`. https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
33. `[project]` keys with page examples: `name = "spam-eggs"` (required, cannot be dynamic); `version = "2020.0.0"` (required, often dynamic); `description`; `requires-python = ">= 3.8"` (minimum supported Python); `dependencies = [...]`; `[project.optional-dependencies]` (extras such as `gui = ["PyQt5"]`); `readme = "README.md"`; `license = "GPL-3.0-or-later"` (SPDX expression; older table forms deprecated). https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
34. `dependencies` entries can carry extras, version bounds and environment markers, for example `"gidgethub[httpx]>4.0.0"` and `"django>2.1; os_name != 'nt'"`. https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
35. `[project.scripts]` entry `spam-cli = "spam:main_cli"` makes a `spam-cli` command after installation; it runs the named callable with no arguments. `[project.gui-scripts]` is recommended for Windows GUI-style launches. https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
36. When pip installs a console-script entry point, it inserts the function call into a template script where the return value of `main` goes into `sys.exit()` (so `sys.exit(main())`). https://docs.python.org/3/library/__main__.html

#### B. Version specifiers and pinning (added 2026-11, deepening)

37. Operators: `~=` compatible release; `==` version matching; `!=` exclusion; `<=`, `>=` inclusive ordered comparison; `<`, `>` exclusive ordered comparison; `===` arbitrary equality. https://packaging.python.org/en/latest/specifications/version-specifiers/
38. `~= 2.2` is equivalent to `>= 2.2, == 2.*` (spec: "approximately equivalent to" `>= V.N, == V.*`). https://packaging.python.org/en/latest/specifications/version-specifiers/
39. A trailing `.*` requests prefix matching: for version `1.1.post1`, `== 1.1` does not match, `== 1.1.post1` matches, `== 1.1.*` matches; `!= 1.1` matches, `!= 1.1.post1` and `!= 1.1.*` do not. https://packaging.python.org/en/latest/specifications/version-specifiers/
40. Pinning means "using the `==` operator to require the package to be a specific version" (pip docs wording). https://pip.pypa.io/en/stable/topics/repeatable-installs/
41. `uv add httpx` writes a lower bound such as `httpx>=0.27.2` into `project.dependencies`; the docs' dev-group example uses a range `"pytest >=8.1.1,<9"`. https://docs.astral.sh/uv/concepts/projects/dependencies/
42. Direct vs transitive: a requirements file from `pip freeze` "would pin not only the top-level packages, but also all of their transitive dependencies." https://pip.pypa.io/en/stable/topics/repeatable-installs/

#### C. Lockfiles and reproducibility (added 2026-11, deepening)

43. `uv.lock` is "a _universal_ or _cross-platform_ lockfile"; it records exact resolved versions (unlike `pyproject.toml`, which holds broad requirements), is human-readable TOML but "should not be edited manually", and "should be checked into version control". `.venv` should not be. https://docs.astral.sh/uv/concepts/projects/layout/
44. uv creates and updates `uv.lock` automatically on `uv sync` and `uv run`; `uv lock` does it explicitly. `uv run` "will create the project environment if it does not exist yet". https://docs.astral.sh/uv/concepts/projects/layout/
45. uv flags: `uv lock --check` checks the lockfile is current without changing it (same as `--locked` on other commands); `--locked` raises an error "instead of updating the lockfile" if it is out of date; `--frozen` uses the lockfile without checking it is current; `uv run --no-sync` skips the environment check; `uv sync` is exact (removes packages not selected), `uv sync --inexact` keeps extras; `uv run` is inexact by default (`--exact` to change); `--no-install-project` skips the project but installs its dependencies. https://docs.astral.sh/uv/concepts/projects/sync/
46. Upgrading: `uv lock --upgrade` upgrades all packages within the constraints; `uv lock --upgrade-package <package>` upgrades one package and keeps the rest (the sync page shows only the placeholder forms `uv lock --upgrade-package <package>` and `uv lock --upgrade-package <package>==<version>`; `requests` does not appear on that page; the `requests` example, if used, is attributed to the guide page only, whose example was not re-opened in the 2026-12-01 fix pass). https://docs.astral.sh/uv/concepts/projects/sync/ and https://docs.astral.sh/uv/guides/projects/
47. `uv run` "guarantees that your command is run in an environment with all required dependencies at their locked versions" (page checks lockfile vs `pyproject.toml` and environment vs lockfile before each run). https://docs.astral.sh/uv/guides/projects/ (tool summary, partly paraphrased)
48. pip hash-checking mode: "uses local hashes, embedded in a requirements.txt file, to protect against remote tampering and network issues." Turn on with `--require-hashes`; a `--hash` on any one requirement also turns it on. Requirement line shape: `FooProject == 1.2 \` then `  --hash=sha256:<digest> \`. https://pip.pypa.io/en/stable/topics/secure-installs/
49. In hash mode, "Hashes are required for all dependencies"; an unlisted or unhashed dependency "will result in an error"; requirements must be pinned with `==`, a URL or a path. Install your project itself with `--no-deps` (`python -m pip install --no-deps .`) to avoid unchecked downloads. `pip hash` exists for alternative archives. https://pip.pypa.io/en/stable/topics/secure-installs/
50. pip-tools (v7.7.0 on its docs): write `requirements.in` (for example `django`), run `pip-compile` (or `python -m piptools compile`) to produce a pinned `requirements.txt` with `# via` comments, then `pip-sync` (or `python -m piptools sync`) to make the venv match. `pip-compile --generate-hashes requirements.in` emits hashes for hash-checking mode. Install it in each project's venv: `python -m pip install 'pip-tools [stable]'`. (updated 2026-12-01, review fix; page re-opened) On what `pip-sync` removes, the page says: "This will install/upgrade/uninstall everything necessary to match the `requirements.txt` contents." and "`pip-sync` will not upgrade or uninstall packaging tools like `setuptools`, `pip`, or `pip-tools` itself." So the page does say pip-sync leaves pip-tools itself installed. https://pip-tools.pypa.io/en/stable/
51. uv's pip-compatible lockfile route: `uv pip compile pyproject.toml -o requirements.txt`, `uv pip compile requirements.in -o requirements.txt`, `uv pip sync requirements.txt`. The page does not mention `--generate-hashes`. https://docs.astral.sh/uv/pip/compile/
52. pip docs note a pinned-requirements install trusts the package locations and certificate chain, and relies on indexes not changing packages without a version change; hashes guard against that and are "a good fit for automated server deployments". https://pip.pypa.io/en/stable/topics/repeatable-installs/

#### D. Dependency groups, dev vs runtime, extras (added 2026-11, deepening)

53. `[dependency-groups]` (PEP 735 per uv docs): an arbitrary number of user-named keys, each a list of requirements; example `test = ["pytest>7", "coverage"]`. A group can include another: `{include-group = "coverage"}` (a table with exactly one key). https://packaging.python.org/en/latest/specifications/dependency-groups/
54. "Build backends MUST NOT include Dependency Group data in built distributions as package metadata", so groups are local-development only. By contrast `[project.optional-dependencies]` are published extras installed as `package[extra]`. https://packaging.python.org/en/latest/specifications/dependency-groups/ and https://docs.astral.sh/uv/concepts/projects/dependencies/
55. uv: `uv add --dev pytest` creates the `dev` group; `uv add --group lint ruff` adds to `lint`; `--dev`/`--only-dev`/`--no-dev` equal `--group dev`/`--only-group dev`/`--no-group dev`; "the `dev` group is synced by default" (`tool.uv.default-groups` changes this); `uv add httpx --optional network` writes an extra; `uv remove httpx` removes. https://docs.astral.sh/uv/concepts/projects/dependencies/

#### E. uv as primary tool and project layout (added 2026-11, deepening)

56. `uv init` variants: application (default, `--app`), library (`--lib`, always a packaged project), `--package`, `--build-backend <name>` (implies `--package`; accepts `hatchling`, `uv_build`, `flit-core`, `pdm-backend`, `setuptools`, `maturin`, `scikit-build-core`), `--no-package` (makes `pyproject.toml`, `main.py`, readme, `.python-version`; project not installed), `--bare` (only `pyproject.toml`). https://docs.astral.sh/uv/concepts/projects/init/
57. The init page shows `uv init example-app` producing `.python-version`, `README.md`, `pyproject.toml` and `src/example_app/__init__.py`; the library adds a `py.typed` marker. Generated `[build-system]`: `requires = ["uv_build>=0.13.10,<0.14"]`, `build-backend = "uv_build"`; app entry point `example-app = "example_app:main"`. https://docs.astral.sh/uv/concepts/projects/init/ (and the guides page shows the same shape plus `.venv/` and `uv.lock` after first `uv run`/`uv sync`/`uv lock`: https://docs.astral.sh/uv/guides/projects/)
58. Install uv: `curl -LsSf https://astral.sh/uv/install.sh | sh`, or `brew install uv`, or `pipx install uv` (recommended over pip), or `pip install uv`; update with `uv self update`. https://docs.astral.sh/uv/getting-started/installation/

#### F. Python version management (added 2026-11, deepening)

59. `.python-version` stores the project's default Python; uv reads it to choose the interpreter for the venv. `uv python pin` creates it in the current directory (`--global` puts it in the user config directory). uv searches the working directory and each parent, then the user config directory; a plain version number is recommended for compatibility with other tools. https://docs.astral.sh/uv/concepts/python-versions/
60. `uv python install 3.12` (or `3.12.3`, a constraint like `'>=3.8,<3.10'`, several versions, or `pypy`); with no argument it installs the version in `.python-version` if present. `uv python list` (flags `--all-versions`, `--all-platforms`, `--only-installed`). `uv python find` prints the first matching executable; `.venv` and `VIRTUAL_ENV` take precedence over `PATH` (`--system` ignores venvs). https://docs.astral.sh/uv/concepts/python-versions/
61. uv downloads Pythons automatically by default (`python-downloads = automatic`; `manual` restricts to `uv python install`; `--no-python-downloads` for one command). Discovery order: managed installs in `UV_PYTHON_INSTALL_DIR`, then `python`/`python3`/`python3.x` on `PATH` (Windows also registry and Microsoft Store). Project commands respect `requires-python` unless `.python-version` or `--python` says otherwise. https://docs.astral.sh/uv/concepts/python-versions/
62. pyenv: switches between Python versions; `pyenv install 3.10.4` (`pyenv install -l` lists versions; most releases are built from source so build dependencies are needed); `pyenv global` sets the user version; `pyenv local` writes `.python-version` in the directory. Shims at the front of `PATH` pass commands to pyenv; version choice order is `PYENV_VERSION`, nearest `.python-version`, then the global version file. "Pyenv does not officially support Windows" (the page recommends `pyenv-win`). https://github.com/pyenv/pyenv

#### G. pytest beyond assert (added 2026-11, deepening)

63. A fixture is a function marked `@pytest.fixture`; tests request it "by declaring them as arguments". A fixture in `conftest.py` is available to every test module in that directory. https://docs.pytest.org/en/stable/how-to/fixtures.html
64. Fixture `scope` values: `function` (default, destroyed at the end of the test), `class` (last test in the class), `module` (last test in the module), `package` (last test in the package including sub-packages), `session` (end of the test session). https://docs.pytest.org/en/stable/how-to/fixtures.html
65. Yield fixtures are the recommended teardown: code after `yield` runs after the test; teardown runs in reverse order of setup. https://docs.pytest.org/en/stable/how-to/fixtures.html
66. `@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])` runs the test once per tuple; the id looks like `test_eval[6*9-42]`; failure shows `test_input = '6*9', expected = 42`, `E       AssertionError: assert 54 == 42`, and summary `FAILED test_expectation.py::test_eval[6*9-42] - AssertionError: assert 54...` then `1 failed, 2 passed in 0.12s`. https://docs.pytest.org/en/stable/how-to/parametrize.html
67. `with pytest.raises(ZeroDivisionError):` asserts an exception; `match=r".* 123 .*"` is checked with `re.search()`; the `ExceptionInfo` wrapper (`with ... as excinfo`) has `.type`, `.value`, `.traceback`. The page does not show the "DID NOT RAISE" message or a `SystemExit` example. https://docs.pytest.org/en/stable/how-to/assert.html
68. `tmp_path` is a `pathlib.Path` unique temp directory per test. Default base `{temproot}/pytest-of-{user}/pytest-{num}/{testname}/`; pytest keeps the last 3 base directories (`tmp_path_retention_count`, `tmp_path_retention_policy`); `--basetemp` clears and reuses one directory. https://docs.pytest.org/en/stable/how-to/tmp_path.html (tool summary; example code not copied)
69. Markers: register in config, e.g. `markers = ["slow: marks tests as slow (deselect with '-m \"not slow\"')", "serial"]` under `[pytest]` in `pytest.toml`; unregistered marks warn, `--strict-markers` (or `strict_markers`) makes them errors. Built-ins: `skip`, `skipif`, `xfail`, `parametrize`, `usefixtures`, `filterwarnings`. https://docs.pytest.org/en/stable/how-to/mark.html
70. Selection: `pytest -k 'MyClass and not method'` runs tests whose keywords match (case-insensitive; use `""` not `''` on Windows); `pytest -m slow` runs marked tests. https://docs.pytest.org/en/stable/how-to/usage.html
71. Flag help text from the reference: `-k EXPRESSION` "Only run tests which match the given keyword expression."; `-x, --exitfirst` "Exit instantly on first error or failed test."; `--maxfail=NUM` "Exit after first num failures or errors."; `-q, --quiet` "Decrease verbosity."; `-v, --verbose` "Increase verbosity. Can be specified multiple times (e.g., -vv) for even more verbose output."; `-m MARKEXPR` "Only run tests matching given mark expression."; `--lf, --last-failed` "Rerun only the tests that failed at the last run. If no tests failed (or no cached data exists), all tests are run."; `-s` "Shortcut for --capture=no."; `-r CHARS` (default `'fE'`); `--tb=STYLE` (auto, long, short, line, native, no). https://docs.pytest.org/en/stable/reference/reference.html
72. Passing run output (the docs' `pytest -q test_sysexit.py`): a line `.` with `[100%]`, then `1 passed in 0.12s`. https://docs.pytest.org/en/stable/getting-started.html
73. Config file discovery (first match wins, never merged): `pytest.toml`, `.pytest.toml`, `pytest.ini`, `.pytest.ini`, `pyproject.toml`, `tox.ini`, `setup.cfg`. In `pyproject.toml` pytest needs a `[tool.pytest]` table (native TOML types, pytest 9.0+) or `[tool.pytest.ini_options]` (string values, pytest 6.0+). Example keys: `minversion`, `addopts = ["-ra", "-q"]`, `testpaths = ["tests", "integration"]`. `rootdir` is not used to modify `sys.path`. (updated 2026-12-01, review fix) `pytest.toml` was added in version 9.0 ("Added in version 9.0."), so lab parts using `pytest.toml` need pytest 9.0+; "`pytest.toml` files take precedence over other files, even when empty."; `pytest.ini` files take precedence over other files "(except `pytest.toml` and `.pytest.toml`), even when empty." (updated 2026-12-01, review fix; page re-opened) Exception to the "needs a `[tool.pytest]` table" rule: "Finally, a `pyproject.toml` file will be considered the `configfile` if no other match was found," and "in this case even if it does not contain a `[tool.pytest]` table (since version `9.0`)". So a `pyproject.toml` with no tool table can still be the config file and set the rootdir on pytest 9.0+. https://docs.pytest.org/en/stable/reference/customize.html

#### H. Editable installs (added 2026-11, deepening)

74. Editable install: "allow you to install your project without copying any files"; the development directory is added to Python's import path. Command `python -m pip install -e path/to/SomeProject` (Windows `py -m pip install -e ...`). Re-install is needed only if project metadata changes (for example version or generated scripts). https://pip.pypa.io/en/stable/topics/local-project-installs/
75. Caveats from that page: behaviour can differ from regular installs depending on the build backend; some backends (setuptools) leave `.egg-info` in the project directory; regular installs are recommended for CI and deployments because they "most closely mirror" a built distribution. The page does not mention PEP 660. https://pip.pypa.io/en/stable/topics/local-project-installs/
76. uv: `uv add --editable ./path/foo` uses a `.pth` link; `--no-editable` opts out in a workspace, where editable is the default. https://docs.astral.sh/uv/concepts/projects/dependencies/ (tool summary)

#### I. ruff, mypy, pre-commit (added 2026-11, deepening)

77. ruff (per its tutorial): `uv add --dev ruff`; `uv run ruff check`; `uv run ruff check --fix`; `uv run ruff format`; config in `pyproject.toml` under `[tool.ruff]` (`line-length = 79`) and `[tool.ruff.lint]` (`extend-select = ["E501"]`). The page shows only the uv install method. https://docs.astral.sh/ruff/tutorial/
78. mypy (docs header "mypy 2.4.1 documentation"): install `python3 -m pip install mypy`; run `mypy program.py`; example error `Argument 1 to "greeting" has incompatible type "int"; expected "str"`; with `--strict` "you will basically never get a type related error at runtime without a corresponding mypy error." https://mypy.readthedocs.io/en/stable/getting_started.html
79. pre-commit: `pip install pre-commit`; config file `.pre-commit-config.yaml` with `repos:` / `repo:` / `rev:` / `hooks:` / `- id:` (example hooks `check-yaml`, `end-of-file-fixer`, `trailing-whitespace`); `pre-commit install` prints `pre-commit installed at .git/hooks/pre-commit`; `pre-commit run --all-files` runs on everything; docs show `pre-commit 4.7.0`. https://pre-commit.com/

#### J. Scripts as modules, `__main__`, exit codes (added 2026-11, deepening)

80. Run as a module: `python -m package` executes the package's `__main__.py`; a module's `__name__` is `'__main__'` only in the top-level environment, so `if __name__ == '__main__':` runs code only when not imported. Pattern: a `main() -> int` function and `if __name__ == '__main__': sys.exit(main())`, so tests can import the module without running the script. https://docs.python.org/3/library/__main__.html
81. `__main__.py` files are kept short and typically not wrapped in an `if __name__` check; the check does not work for a `__main__.py` at the root of a `.zip`. https://docs.python.org/3/library/__main__.html
82. `sys.exit([arg])` raises `SystemExit`; an integer is the exit status (0 success, nonzero abnormal; most systems need 0-127); `None` equals 0; any other object is printed to `stderr` and gives exit code 1, so `sys.exit("some error message")` exits with 1. Unix convention: 2 for command-line syntax errors, 1 for other errors. It only exits the process if called from the main thread and the exception is not intercepted; `finally` clauses run. Returning a string from `main()` under `sys.exit(main())` therefore gives exit code 1. https://docs.python.org/3/library/sys.html#sys.exit and https://docs.python.org/3/library/__main__.html
83. zsh: parameter `?` is "The exit status returned by the last command." (`status` is "Same as `?`.") https://zsh.sourceforge.io/Doc/Release/Parameters.html

#### K. Built-in exceptions and all() (added 2026-12, review fix)

84. Built-in exceptions page: the OS exceptions section says "The following exceptions are subclasses of `OSError`, they get raised depending on the system error code." The hierarchy tree lists `FileNotFoundError` under `OSError` (entry text: "Raised when a file or directory is requested but doesn't exist. Corresponds to `errno` `ENOENT`."). The entry itself does not say "subclass of OSError"; the sentence and tree do. The tree also lists `UnicodeDecodeError` under `UnicodeError` under `ValueError`. So `except OSError` also catches `FileNotFoundError`, and `UnicodeDecodeError` is a `ValueError`; a more specific `except` must come before a general one (the ordering rule is my conclusion, not a page quote). https://docs.python.org/3/library/exceptions.html
85. `all(iterable)`: "Return `True` if all elements of the iterable are true (or if the iterable is empty)." Equivalent code: `for element in iterable: if not element: return False` then `return True`. So `all([])` is `True`. (Fetch summary of a long page; first 100000 of 110492 characters read, entry found.) https://docs.python.org/3/library/functions.html#all

#### L. Review-fix facts (added 2026-12-01, review fix)

86. pip install reference, `--group`: "Install a named dependency-group from a “pyproject.toml” or “pylock.toml” file." "Named “pylock.<name>.toml” files are also supported." "Defaults to using “pyproject.toml” in the current directory." Environment variable `PIP_GROUP`. The page gives no "added in" pip version for `--group`; the minimum pip version was NOT verified (an older bundled pip may reject the option, which is my expectation, not a page statement; see section 7). https://pip.pypa.io/en/stable/cli/pip_install/
87. uv Python versions page, under "Installing Python executables": "To install `python` and `python3` executables, include the experimental `--default` option:" followed by `uv python install 3.12 --default`. The page has no formal note block; the word "experimental" is in this sentence. https://docs.astral.sh/uv/concepts/python-versions/
88. pip secure-installs page: "It is possible to use multiple hashes for each package." It shows two `--hash` lines for one requirement. It does NOT say that any one matching hash is accepted, so behaviour when only one of several hash lines is deleted is not sourced. https://pip.pypa.io/en/stable/topics/secure-installs/

## 2. Setup facts

- Need Python 3 installed. The devguide table lists 3.15 and 3.14 as "bugfix", 3.13, 3.12 and 3.11 as "security", and 3.10 as "end-of-life" (end of life 2026-10-01). https://devguide.python.org/versions/
- Current pytest requires Python >=3.10 (PyPI). Because 3.10 is end-of-life per the devguide, use 3.11 or newer. https://pypi.org/project/pytest/ and https://devguide.python.org/versions/
- Commands: `python3 -m venv .venv`, `source .venv/bin/activate`, `python3 -m pip install -U pytest`, `pytest`. https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/ and https://docs.pytest.org/en/stable/getting-started.html
- Package names: `pytest` (test tool), `requests` (example dependency in packaging guide). No account, API key, environment variable or cost needed.
- Lab machine is macOS (zsh), so lesson should lead with the macOS/Linux commands and give Windows lines beside them.

### Setup facts added 2026-11 (deepening)
- uv: `curl -LsSf https://astral.sh/uv/install.sh | sh`, `brew install uv`, `pipx install uv`, or `pip install uv`; No version-check command was shown on the installation page; verify in the lab. (`uv self update` is the documented update command.) https://docs.astral.sh/uv/getting-started/installation/
- ruff: `uv add --dev ruff` (the only install method on the tutorial page). https://docs.astral.sh/ruff/tutorial/
- mypy: `python3 -m pip install mypy`. https://mypy.readthedocs.io/en/stable/getting_started.html
- pre-commit: `pip install pre-commit`. https://pre-commit.com/
- pip-tools: `python -m pip install 'pip-tools [stable]'` inside the venv. https://pip-tools.pypa.io/en/stable/
- pyenv: build dependencies needed for source builds; no native Windows support. https://github.com/pyenv/pyenv
- All of these are free, need no account, API key or environment variable (nothing on the pages says otherwise; PyPI/GitHub network access is needed).

## 3. Reference code

### A. First test
Source: https://docs.pytest.org/en/stable/getting-started.html
```python
# content of test_sample.py
def func(x):
    return x + 1


def test_answer():
    assert func(3) == 5
```
Unchanged. (It fails on purpose in the docs, giving `assert 4 == 5`; the lesson must change `5` to `4` or similar to get a passing test.)

### B. Requirements file
Source: https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/
```
requests==2.18.4
google-auth==1.1.0
```
Unchanged.

### C. pytest config
Source: https://docs.pytest.org/en/stable/explanation/goodpractices.html
```
[pytest]
addopts = ["--import-mode=importlib"]
```
Unchanged (the page labels it "content of pytest.toml").

### D. pytest parametrize (added 2026-11, deepening)
Source: https://docs.pytest.org/en/stable/how-to/parametrize.html
```python
# content of test_expectation.py
import pytest


@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])
def test_eval(test_input, expected):
    assert eval(test_input) == expected
```
Unchanged. (Fails on purpose for `6*9`; learner fixes `42` to `54`.)

### E. pytest.raises with match (added 2026-11, deepening)
Source: https://docs.pytest.org/en/stable/how-to/assert.html
```python
import pytest


def myfunc():
    raise ValueError("Exception 123 raised")


def test_match():
    with pytest.raises(ValueError, match=r".* 123 .*"):
        myfunc()
```
Unchanged.

### F. Fixture in conftest.py (added 2026-11, deepening)
Source: https://docs.pytest.org/en/stable/how-to/fixtures.html
```python
# content of conftest.py
import smtplib

import pytest


@pytest.fixture(scope="module")
def smtp_connection():
    return smtplib.SMTP("smtp.gmail.com", 587, timeout=5)
```
Unchanged. (It opens a network connection; the lesson should swap in a local fixture such as returning a list, which would be a change by the lesson writer, not the docs.)

### G. main() pattern (added 2026-11, deepening)
Source: https://docs.python.org/3/library/__main__.html
```python
# echo.py

import shlex
import sys

def echo(phrase: str) -> None:
   """A dummy wrapper around print."""
   # for demonstration purposes, you can imagine that there is some
   # valuable and reusable logic inside this function
   print(phrase)

def main() -> int:
    """Echo the input arguments to standard output"""
    phrase = shlex.join(sys.argv)
    echo(phrase)
    return 0

if __name__ == '__main__':
    sys.exit(main())  # next section explains the use of sys.exit
```
Unchanged.

### H. pyproject.toml pieces (added 2026-11, deepening)
Sources: https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ , https://packaging.python.org/en/latest/specifications/dependency-groups/ , https://docs.astral.sh/uv/concepts/projects/init/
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
Changed: this is an assembled sample, not one page's block. The `[build-system]` block, `name`, `version`, `requires-python`, `spam-cli` line come from the packaging guide; `dependencies = ["httpx"]` is a single entry from the guide's longer list; `[dependency-groups]` `test` line is from the dependency-groups spec. The uv init page's own generated text is `[build-system]` `requires = ["uv_build>=0.13.10,<0.14"]`, `build-backend = "uv_build"`. Not run.

## 4. Versions (checked 2026-11-25)

- pytest 9.2.0, released 2026-10-27, Python >=3.10. https://pypi.org/project/pytest/ (the getting-started page also shows 9.2.0: https://docs.pytest.org/en/stable/getting-started.html)
- Python (re-opened 2026-11-26): 3.15 bugfix (first release 2026-10-09); 3.14 bugfix (2025-10-07); 3.13, 3.12, 3.11 security; 3.10 end-of-life (2026-10-01). https://devguide.python.org/versions/
- pytest 9.2.0 and the `E       assert 4 == 5` failure output re-confirmed on the getting-started page 2026-11-26. The getting-started page does not state a Python requirement; that comes from PyPI.
- pip, uv and requests versions: not read from a page in this run (see section 8).

### Versions added 2026-11-27 (deepening)
- pip documentation v26.3 (header of https://pip.pypa.io/en/stable/topics/repeatable-installs/). This supersedes the earlier "pip version not read" note for the docs version only; the installed pip a learner gets was not checked.
- uv 0.13.10, released 2026-11-24, Python >=3.8 (https://pypi.org/project/uv/; the same 0.13.10 appears in install URLs at https://docs.astral.sh/uv/getting-started/installation/ and in the init page's `uv_build>=0.13.10,<0.14`).
- ruff 0.17.6, released 2026-11-19 (https://pypi.org/project/ruff/).
- mypy docs header "mypy 2.4.1 documentation" (https://mypy.readthedocs.io/en/stable/getting_started.html).
- pip-tools documentation v7.7.0 (https://pip-tools.pypa.io/en/stable/).
- pre-commit 4.7.0 (shown as `pre-commit --version` output on https://pre-commit.com/).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Installing packages using pip and virtual environments | https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/ | create/activate venv, pip install, pin, requirements.txt, freeze | none | 20 min | Essential |
| pytest: Get Started | https://docs.pytest.org/en/stable/getting-started.html | install, first test, failure output, discovery | a venv | 20 min | Essential |
| venv — Creation of virtual environments (Python docs) | https://docs.python.org/3/library/venv.html | activation per shell, folder contents, pyvenv.cfg | none | 15 min | Optional |
| pytest: Good Integration Practices | https://docs.pytest.org/en/stable/explanation/goodpractices.html | src layout, import modes, config | first test | 20 min | Optional |
| uv: Working on projects | https://docs.astral.sh/uv/guides/projects/ | uv init/add/run/sync, lockfile | basic venv idea | 20 min | Optional |
| pytest exit codes | https://docs.pytest.org/en/stable/reference/exit-codes.html | meaning of codes 0 to 6 | first test | 5 min | Optional |

### Resources added 2026-11 (deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Writing your pyproject.toml | https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ | build-system, project table, dependencies, extras, scripts | a venv | 20 min | Essential |
| uv: Locking and syncing | https://docs.astral.sh/uv/concepts/projects/sync/ | uv.lock, --locked, --frozen, upgrades | uv guide | 15 min | Essential |
| uv: Managing dependencies | https://docs.astral.sh/uv/concepts/projects/dependencies/ | add/remove, dev groups, extras, editable | pyproject basics | 15 min | Essential |
| pip: Repeatable installs and Secure installs | https://pip.pypa.io/en/stable/topics/repeatable-installs/ and https://pip.pypa.io/en/stable/topics/secure-installs/ | pinning, freeze, --require-hashes | pip basics | 20 min | Optional |
| pytest: How to use fixtures / parametrize / assert | https://docs.pytest.org/en/stable/how-to/fixtures.html | fixtures, conftest.py, scopes, parametrize, raises | first test | 45 min | Essential |
| Python docs: `__main__` | https://docs.python.org/3/library/__main__.html | `__name__` guard, `main()`, `sys.exit(main())`, `-m` packages | none | 15 min | Essential |
| uv: Python versions | https://docs.astral.sh/uv/concepts/python-versions/ | `.python-version`, `uv python install/pin` | uv guide | 15 min | Optional |
| Ruff tutorial; mypy getting started; pre-commit | https://docs.astral.sh/ruff/tutorial/ ; https://mypy.readthedocs.io/en/stable/getting_started.html ; https://pre-commit.com/ | lint, format, types, git hooks | a project | 40 min | Optional |

## 6. Maturity

Established for venv, pip, requirements.txt and pytest (long-standing standard tools in official docs). uv is documented by its maintainers (Astral) and widely used, but I did not verify adoption evidence this run; label it Emerging relative to pip, as my own judgement (also see section 7).

### Maturity additions (added 2026-11, deepening)
- Established: `pyproject.toml` `[project]` (PEP 621, approved November 2020 per the spec page), version specifiers, `__main__` pattern, pytest fixtures/parametrize/raises/tmp_path/markers, pip-tools, pip hash-checking, editable installs.
- Established, newer: `[dependency-groups]` (a PyPA specification page exists; uv cites PEP 735). pytest native TOML config (`[tool.pytest]`, pytest 9.0+) is the newest form.
- uv: documented and maintained by Astral with a 0.x version number (0.13.10) and its docs call `--default` on `uv python install` "experimental" (fact 87). My judgement (not from a source): Emerging, because 0.x versions can change; pip + venv remains the base path.
- ruff, mypy, pre-commit: widely used tools with official docs; "Established" is my judgement and I did not check adoption evidence.

## 7. Team advice, not from the docs

### Added 2026-11 (deepening)
- Version choice: for an application, commit a fully pinned lock (`uv.lock` or `pip-compile` output); for a library, keep `pyproject.toml` bounds wide (`>=` or `~=`). The docs give the operators; the application-vs-library split is my judgement.
- Use `python -m pytest` and the `sys.exit(main())` pattern together: tests import `main()`, scripts get a real exit code.
- Teach one tool path per exercise. Suggested: pip + venv first (existing), then a second exercise doing the same project with `uv init`, `uv add`, `uv add --dev pytest`, `uv run pytest`, then compare the files created.
- Exercise ideas: (1) add `[project]` and `[dependency-groups]` to pyproject, run `pip install -e . --group dev`, (2) break a pin and run `pip install --require-hashes` to see the error, (3) parametrize a test with a deliberately failing row, (4) write a script that does `sys.exit("message")` and check `echo $?` prints 1, (5) run `pytest -x -q -k name`, (6) run `ruff check`, `ruff format`, `mypy`.
- Do not run `pre-commit install` in a folder without `.git`; initialise git first (my expectation, not tested).
- The uv init docs page shows a `src/` layout for the default application; `--no-package` gives `main.py` (the pages agree; the contrast is the flag, not a disagreement). The lesson should show learners what their installed uv actually generates. (Earlier claim that behaviour "has changed between versions" removed: no source, unverified judgement.)
- (added 2026-12-01, review fix) Run `python3 -m pip install -U pip` before `pip install -e . --group dev`; `--group` is a newer pip option and an older bundled pip may report an unknown option. Expectation only; the minimum pip version was not verified (fact 86).
- None of the added code was run in this session.

- Teach pip + venv + pytest as the base path (one set of commands, matches docs), and mention uv as an optional alternative so it does not double the lesson.
- Use `python -m pytest` rather than bare `pytest` in exercises; it avoids "wrong interpreter" and import-path confusion. (The docs only say it adds the current directory to `sys.path`.)
- Common learner failures to build debug tasks from: forgetting to activate (check with `which python`), installing into the system Python, test file not named `test_*.py` (exit code 5, no tests collected), and running in a new terminal without re-activating.
- Keep the first project flat (`app.py` + `test_app.py`) and keep `requirements.txt` committed; introduce src layout only as a pointer.
- Have the learner break the test on purpose, read the `E` lines, then fix it.
- Later topics call a model, so suggest a project `.gitignore` containing `.venv/` now.

## 8. Could not verify

### Update 2026-11-27 (deepening)
- RESOLVED: zsh `?` is documented (fact 83); passing-run output shown in fact 72. These replace the older "not verified" lines below about zsh `$?`.
- pyright: no official page opened; not covered. Only mypy was verified.
- PEP 660 and pip's `pip install -e .` mechanism: the pip local-installs page does not mention PEP 660; not read from another page.
- `pip lock` appears only as a navigation link on pip's repeatable-installs page; no content read.
- Constraints files (`-c`): not mentioned on the pages read.
- Fetch tool summaries paraphrased the tmp_path, uv dependencies, uv guide projects and pip local-install pages; exact wording should be re-checked before quoting.
- Several pages were truncated by the fetch tool (pypi.org/project/uv, pypi.org/project/ruff, sys docs end); only the headline version data was needed and was in the first part.
- Whether `uv init` produces a `src/` layout or flat `main.py` in the user's installed uv: two docs pages show `src/`, `--no-package` shows `main.py`; not run.
- pytest teardown ordering detail and `monkeypatch` were not read (belongs to topic 1.6).
- The uv.lock claim that the lockfile covers all Python markers is from the layout page; not tested.

- Current pip version and whether `pip install -U pytest` or `pip freeze` output formats changed (no pip page read).
- Latest uv version.
- Exact pytest `-q` and `-x` flag descriptions (the usage page does not define them).
- Windows `py` launcher behaviour beyond what the packaging guide shows.
- Official Python download page for exact latest 3.14.x or 3.15.x patch number.
- The command name `python3` (versus `python`) and `requests.__file__` are not covered by any opened page; cmdline docs cover only `--version` and script/`-m` use.
- Current gnu.org Bash manual page for `$?` (HTTP 429); only the Bash 2.05a mirror was read. (SUPERSEDED by fact 83 for zsh: the zsh manual says `?` is "The exit status returned by the last command.", https://zsh.sourceforge.io/Doc/Release/Parameters.html. The old "no zsh page was opened" no longer applies.)
- Whether the packaging guide itself explains `-m`; only the Python cmdline docs were used for that.
