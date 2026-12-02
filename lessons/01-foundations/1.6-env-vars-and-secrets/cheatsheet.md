# 1.6 Cheat sheet: Environment variables and secrets

**What it is:** keep an API key in the process environment, not in code. Load it, fail clearly if it is missing, and never let it reach code, logs or error text. Maturity: **Established** (OWASP caveat: env vars are not the strongest production choice; see Decision rules).

## Key terms

| Term | Meaning |
|---|---|
| Secret | A value that gives access (password, API key). Whoever holds it can act as you. |
| API key | Secret string identifying your account. Claude keys start `sk-ant-api`. Made on the Console API keys page. |
| Hardcoding | Writing the value into source code. Avoid. |
| Config | Values that change between run places (keys, addresses). Twelve-factor: keep it separate from code. |
| Environment variable | Named string value belonging to a process, not to the source. |
| `os.environ` | Mapping of the process environment. Keys and values are always strings. |
| `.env` file | Plain-text `NAME=value` file for one project. Read by python-dotenv. |
| Fail clearly | Check once at startup; raise one error naming the variable (never the value); stop before any network call. Empty counts as missing. (Content team's advice, not docs.) |
| Rotate | Replace a key with a new one and retire the old one. |
| Secrets manager | Service that stores secrets and hands them to allowed programs. |

## How it works

1. Put the key in the environment: `export` in the shell, or a line in `.env`.
2. Program starts. `os.environ` is captured when `os` is first imported (a snapshot).
3. `load_dotenv()` (if used) sets pairs from `.env`. It does not replace existing variables (`override=False`).
4. `os.getenv("ANTHROPIC_API_KEY")` returns the string, or `None` if unset.
5. Your check rejects `None`, empty and blank. Error names the variable. Program stops. No network call.
6. `Anthropic(api_key=key)` builds the client. `Anthropic()` alone reads `ANTHROPIC_API_KEY` itself.
7. SDK sends `Authorization: Bearer <key>` for you. Bad key gives `401 authentication_error`.
8. Log only the variable name, status code or request ID. Never the key.

Allowed places: shell environment, git-ignored `.env`, `os.environ` in process, SDK request header.
Not allowed: source code, git-tracked files, log lines, exception text, printed output, browser code.

## Syntax and commands

```bash
export ANTHROPIC_API_KEY="your-api-key-here"
pip install python-dotenv
export ANTHROPIC_LOG=debug   # turns on SDK logging (key redaction not confirmed)
grep -r "sk-ant-FAKE" .      # search source for the planted fake key
```

```python
os.getenv(key, default=None)        # str, or default if missing
os.environ["NAME"] = "value"        # reflected; do NOT call os.putenv() directly
from dotenv import load_dotenv
load_dotenv()                       # override=False by default
load_dotenv(override=True)          # file wins over shell
dotenv_values(".env")               # returns dict, does not touch environment
```

```python
KEY_NAME = "ANTHROPIC_API_KEY"


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


def load_api_key() -> str:
    key = os.getenv(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. "
            "Set it in your shell or in a .env file, then run again."
        )
    return key
```

```python
logging.basicConfig(filename="myapp.log", level=logging.INFO, force=True)
```

```python
assert KEY_NAME in log_text      # proves the line was written
assert FAKE_KEY not in log_text  # FAKE_KEY = "sk-ant-FAKE-1234"
```

`.env` syntax: Bash-like, optional `export`, spaces around `=` ignored, quotes allowed, `${DOMAIN}` expands, bare `$DOMAIN` does not. Put `.env` in `.gitignore`. Commit `.env.example` (names, placeholder values). Run tests: `python -m pytest`.

Code from the lesson is a learning prototype, **not run by the content team**; verify in the lab.

## Decision rules

- Use env vars for local work and learning, not as the final answer in production: move to a secrets manager. For containers OWASP says env vars are "not recommended unless the other methods are not possible" (mounted volume or sidecar are the other methods).
- Use `os.getenv` plus an explicit check, not a bare `os.environ["NAME"]`, so the error message is yours.
- Use `load_dotenv(override=True)` only on purpose; otherwise a shell value beats the file.
- Use `dotenv_values()` when you must not modify the environment; then pass the key to the SDK yourself.
- Use a fake key (`sk-ant-FAKE-1234`) to test for leaks, not the real key (typing it into a test is itself a leak).
- Use a redacting `logging.Filter` as a safety net on the handlers, not as the main defence. Main defence: never write the key into a line.
- This curriculum uses the key route for local work until module 13, because this topic is about handling a key. The docs recommend CLI sign-in (`ant auth login`) for local development; a set `ANTHROPIC_API_KEY` takes precedence over it. Use Workload Identity Federation ("preferred over long-lived keys") for cloud, CI/CD, Kubernetes.
- Never put the key in browser code, however it is stored.

## Added 2026-11 (deepening)

**Tests**
```python
monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-FAKE-1234")  # setenv(name, value, prepend=None)
monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)       # delenv(name, raising=True) raises if absent
```
Changes are undone after the test. Start "missing key" tests with `delenv` so your real key cannot interfere.

**Bare lookup:** `os.environ["X"]` on a missing name raises `KeyError` (follows from mapping + KeyError docs; run it once). `os.getenv` gives `None`. Neither rejects `""`.

**pydantic-settings** (`pip install pydantic-settings`)
- `class Settings(BaseSettings): model_config = SettingsConfigDict(env_file='.env', env_file_encoding='utf-8', extra='ignore')`
- Priority: init args > environment > dotenv file > secrets dir > defaults. Env beats `.env`.
- `env_prefix`, `case_sensitive` (names case-insensitive by default), `env_file=('.env','.env.prod')` later wins, `env_ignore_empty=True` empty falls back to default, `extra='forbid'` (default) errors on unknown dotenv entries, `secrets_dir` = one file per secret.
- Missing field gives `ValidationError` with `Field required [type=missing, input_value=...]`. Print only `e["loc"]` from `exc.errors()`, not `str(exc)`.
- `SecretStr`: masked `repr`/`str`, `get_secret_value()` to read, masked in JSON. Call it once, where the key goes to the client. Protects accidents only. Mask is `'**********'` (`b'**********'` for `SecretBytes`); an empty secret prints unmasked as `''` (Pydantic 2.11 page). Flat-field use: confirm in lab.

**Logging internals:** `LogRecord` keeps `msg` and `args`; `getMessage()` merges them. Filter on the **handler** (logger filters skip child loggers). A filter must use `getMessage()`, set `args = ()`, and handle `exc_info` (a tuple before formatting; `exc_text` is set at format time). Returning a new record is allowed from 3.12. Team-designed filter: known-value replace, then `sk-ant-[A-Za-z0-9_-]+`. Misses transformed secrets (base64, split).

**Other leak routes:** exception chaining (`raise ... from None` hides display, keeps `__context__`; `chain=True` default prints inner text); traceback `capture_locals`; Sentry pre-3.0 `include_local_variables=True` default, `before_send` can drop event, 3.0 `data_collection` scrubs by a key-name denylist (whether anything else is scrubbed was not verified); `CalledProcessError` message includes `cmd`; shell history (`HISTCONTROL=ignorespace`, `HISTFILE` unset); core dumps (`ulimit -c 0`, `RLIMIT_CORE`; secret link is inference).

**Child processes:** default inherits all env. `subprocess.run(..., env={...})` replaces it. Build from an allowlist (`PATH`, `HOME`). Claude Code: `CLAUDE_CODE_MCP_ALLOWLIST_ENV=1` gives stdio MCP servers a safe baseline env only. `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` strips credentials (by name or value shape) from Bash, hooks and stdio MCP servers: removes `ANTHROPIC_API_KEY`, `AWS_SECRET_ACCESS_KEY`, `NPM_TOKEN`, `DB_PASSWORD`; leaves `GITHUB_TOKEN`/`GH_TOKEN`, `HTTP(S)_PROXY` and secrets with innocent names. Before v2.1.251 it removed only the first two. Use as one layer beside narrow permission rules. (Added 2026-12.)

**Model context:** do not give the model secrets it does not need; sandbox tools; narrow permissions; block reads of `.env`; untrusted content only in `tool_result`.

**Scanners**
| Tool | Command | Notes |
|---|---|---|
| gitleaks | `gitleaks dir -v .`, `gitleaks git -v .` | exit 0 clean, 1 leaks/error; `--redact`, `--baseline-path`, `gitleaks:allow`; feature complete (successor Betterleaks) |
| detect-secrets | `detect-secrets scan > .secrets.baseline`, `audit` | "not a sure-fire solution"; misses multi-line secrets |
| TruffleHog | `trufflehog filesystem . --results=verified` | `--fail` exit 183 = results; states verified/unverified/unknown |
| GitHub push protection | repo setting | off by default at repo level; write-access users can bypass with a reason |

Run one at pre-commit, one in CI over full history (`--no-verify` skips hooks). Hit on a real key: rotate first.

**CI:** `gh secret set NAME`; `${{ secrets.NAME }}` in `env:`; not passed to forked-repo runs (except `GITHUB_TOKEN`); `::add-mask::`; no secrets on the command line. OIDC gives short-lived cloud tokens.

**Anthropic keys:** Personal, Service account (use for CI and production), Workspace (legacy). IP allowlist limits where a leaked key works. Planned rotation: create new, deploy, confirm, delete old. Leak: disable first. Workload Identity Federation: JWT exchanged at `POST /v1/oauth/token` for a short-lived token; needs service account, federation issuer, federation rule; a long-lived secret earlier in the chain can undermine it.

**Layering:** commit `.env.example` (names only) and check it against the settings class in CI. `.env` for local only; secrets manager or workload identity for stage and prod.

## Common mistakes

- Redaction on `record.msg` only -> use `getMessage()`, clear `args`, attach to handler, clean `exc_info`.
- "Missing key" test depends on your machine -> `monkeypatch.delenv(..., raising=False)`.
- `subprocess` with no `env=` in agent code -> allowlist env; never pass key as an argument.
- Printing a settings `ValidationError` -> print `loc` only.
- Treating a scanner pass as proof -> use two scanners, rotate on any real hit.
- Hardcoded key -> read it with `os.getenv`; rotate first if it was ever committed or shared.
- `.env` committed -> add `.env` to `.gitignore` before first commit; rotate if already committed.
- Key in f-string, error or log -> build messages from the variable name only (at most last 4 characters to tell keys apart).
- `print(os.environ)` to debug -> print only one non-secret variable, or just whether the secret is set.
- No check after `os.getenv` -> check once at startup and raise an error naming the variable.
- Check is only `is None` -> `ANTHROPIC_API_KEY=` gives `""`; also reject empty and blank.
- Edited `.env`, no change -> shell value wins; change the shell value or use `override=True`.
- Called `os.putenv()` directly -> it does not update `os.environ`; assign with `os.environ["NAME"] = "value"`.
- `$DOMAIN` in `.env` not expanded -> write `${DOMAIN}`.
- Sharing `ANTHROPIC_LOG=debug` output -> docs do not say if the key is redacted; test with a fake key first.
- Treating an expiring key as safe -> expiration "is not a substitute for secret hygiene".
- Deleting the leaked commit and stopping -> revoke the key first.

## Numbers and limits

- Key expiration presets: 3 hours, 1 day, 7 days, 30 days, custom, Never. Cannot be changed afterwards; expired keys cannot be reactivated and return `401 authentication_error` (Anthropic authentication page).
- Anthropic Python SDK needs Python 3.10 or later (SDK docs).
- `os.reload_environ()` added in Python 3.14; page warns it is not thread-safe (os docs, 3.15).
- Console: Disable is reversible, Delete is permanent (authentication page).

## Interview one-liners

1. **How does your code get its API key?** From an environment variable (`ANTHROPIC_API_KEY`), which the SDK also reads by default. Key is config, not code. Locally via `export` or a git-ignored `.env`; `.env` separates, it does not protect.
2. **Key missing at startup?** `os.getenv` returns `None` and does not stop. Check once at startup, raise one error naming the variable, treat empty as missing, stop before any network call.
3. **How do you prove a secret is not in logs?** Plant a recognisable fake key, run success and failure paths, assert the fake is absent from log, output and error text. Pair each with a "present" check (variable name in log) so an empty log cannot pass and prove nothing.
4. **Real key pushed an hour ago?** (1) Disable or delete the key. (2) Create a new key and put it in the environment. (3) Remove the secret from the exposed system. Deleting the commit alone leaves a working key in other hands.
5. **Are env vars secure for production agents?** Better than hardcoding, but OWASP says they are generally accessible to all processes and may land in logs or dumps. An env-var key is one documented local route (the docs recommend CLI sign-in for local work); use a secrets manager or Workload Identity Federation when deployed, with least-privilege keys.

## Quick checklist

- Key is read with `os.getenv`, not written in source.
- `.env` is in `.gitignore`; `.env.example` holds names and placeholders only.
- Startup check rejects `None`, empty and blank, and the error names the variable, not the value.
- Logs, errors and printed output never contain the key.
- Leak test uses a fake key (`sk-ant-FAKE-1234`) plus a "present" check.
- If a real key leaked: revoke it first, then replace it.

## Links

- pytest monkeypatch: https://docs.pytest.org/en/stable/how-to/monkeypatch.html
- pydantic-settings: https://pydantic.dev/docs/validation/latest/concepts/pydantic_settings/
- Python logging: https://docs.python.org/3/library/logging.html
- gitleaks: https://github.com/gitleaks/gitleaks
- Anthropic Authentication (Essential): https://platform.claude.com/docs/en/manage-claude/authentication
- Python `os` module (Essential): https://docs.python.org/3/library/os.html
- python-dotenv README (Essential): https://github.com/theskumar/python-dotenv
