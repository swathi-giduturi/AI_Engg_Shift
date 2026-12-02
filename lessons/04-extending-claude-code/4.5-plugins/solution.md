Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.5 Solutions

Part A is the exercise. Part B is the debug task. Your code may differ and still be right. Compare the decisions, not the wording.

---

## Part A — Exercise: `safeedit`

### Layout

```text
safeedit/
  .claude-plugin/plugin.json
  skills/explain-diff/SKILL.md
  agents/doc-checker.md
  hooks/hooks.json
  scripts/guard-secrets.sh
  scripts/log-edit.sh
safeedit-market/
  .claude-plugin/marketplace.json
  plugins/safeedit/        (a copy of safeedit/)
check_kit.py
```

### Manifest: `safeedit/.claude-plugin/plugin.json`

```json
{
  "name": "safeedit",
  "description": "Blocks writes to secret-looking files and logs every edit",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
```

Decisions: `name` is kebab-case and not reserved. `version` is set, so bump it on every release of a hosted plugin (there, an edit without a bump leaves users on the old copy). In the local-path loop used here, `version` does not pin: edits take effect after `/reload-plugins` or a new session.

### Skill: `safeedit/skills/explain-diff/SKILL.md`

```markdown
---
name: explain-diff
description: Explain the current uncommitted changes in plain words
disable-model-invocation: true
---

Run git diff to see the uncommitted changes. Explain each changed file in one or two plain sentences. Say what changed and why it might matter.
```

Decisions: `disable-model-invocation: true` makes it run only when the user types `/safeedit:explain-diff`. That also keeps its description out of the context on every turn (cost). The skill folder is directly under `skills/`, not under `.claude-plugin/`.

### Subagent: `safeedit/agents/doc-checker.md`

```markdown
---
name: doc-checker
description: Checks that comments and README text match the code. Use after code changes.
tools: Read, Grep, Glob
---

You check that comments and documentation match the code. Report each mismatch with the file and line. Never edit files.
```

Decisions: `tools: Read, Grep, Glob` gives read and search only, so it cannot edit or run commands. `tools` is supported in a plugin agent. I did not use `permissionMode` or `hooks` here, because plugin agents ignore them, and the tool limit is the control that works.

### Hooks: `safeedit/hooks/hooks.json`

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/guard-secrets.sh\"" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/log-edit.sh\"" }
        ]
      }
    ]
  }
}
```

Decisions: the top-level `"hooks"` key is there. The matcher is `Write|Edit` (case-sensitive tool names). The check belongs in `PreToolUse` because only that event can block; `PostToolUse` fires after the file is written. The path uses `${CLAUDE_PLUGIN_ROOT}`, quoted, so the path keeps working once the plugin is hosted and copied into the plugin cache (troubleshooting and manifest-reference pages). Note that in this local-path marketplace loop Claude Code reads the files in place, so the fresh-repo test does not prove cache-safety; `${CLAUDE_PLUGIN_ROOT}` is the reason it will hold later.

### Scripts

`safeedit/scripts/guard-secrets.sh`:

```bash
#!/usr/bin/env bash
path=$(jq -r '.tool_input.file_path')
name=$(basename "$path")
case "$name" in
  .env*)
    echo "Blocked by safeedit: $name looks like a secrets file. Put placeholder values in a file such as example.env.txt and tell the user to set real ones." >&2
    exit 2
    ;;
esac
case "$path" in
  */secrets/*|secrets/*)
    echo "Blocked by safeedit: $path is inside a secrets folder. Do not write there. Ask the user to make this change." >&2
    exit 2
    ;;
esac
exit 0
```

`safeedit/scripts/log-edit.sh`:

```bash
#!/usr/bin/env bash
f=$(jq -r '.tool_input.file_path')
echo "edited: $f" >> "${TMPDIR:-/tmp}/safeedit.log"
exit 0
```

Then: `chmod +x safeedit/scripts/*.sh`.

Decisions:

- The file path is in `tool_input.file_path`, not `tool_input.command`. The Bash hook read the command; a file tool carries a path.
- The name test uses `basename`, so `environment.md` (starts with `env`, not `.env`) passes, and `.env.local` is blocked. Testing the whole path with a loose pattern such as `*env*` would block `environment.md` and `src/environment/x.py`.
- The `secrets/` test matches a folder in the path, with and without a leading folder.
- Exit `2` and a message on stderr is the block. The message says what was blocked and what to do instead, because Claude reads it and plans from it.
- The log script exits 0 always: a logger observes and never blocks.
- Weakness left in, on purpose: a file written through the `Bash` tool (`echo x > .env`) is not matched by `Write|Edit`. Say so in your notes. A `Bash` matcher with a similar check, or a sandbox, is the fix. The lesson names this kind of gap in 4.4.

### Hand tests

```bash
cd ~/plugins-ex/safeedit
for p in .env .env.local config/secrets/key.txt src/app.py environment.md README.md; do
  echo "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$p\"}}" | ./scripts/guard-secrets.sh 2>/dev/null
  echo "$p -> $?"
done
```

Expected: `2` for `.env`, `.env.local`, `config/secrets/key.txt`; `0` for the other three.

### Marketplace: `safeedit-market/.claude-plugin/marketplace.json`

```json
{
  "name": "safeedit-market",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "safeedit",
      "source": "./plugins/safeedit",
      "description": "Blocks writes to secret-looking files and logs every edit"
    }
  ]
}
```

Then `mkdir -p safeedit-market/plugins && cp -r safeedit safeedit-market/plugins/`. The entry `name` equals the manifest `name`. The `source` starts with `./` and is relative to the marketplace root.

### The checker: `check_kit.py`

```python
#!/usr/bin/env python3
"""Offline structure check for a Claude Code plugin and its local marketplace.
Usage: python3 check_kit.py ./safeedit ./safeedit-market
Learning prototype."""
import json
import os
import re
import sys
from pathlib import Path

RESERVED_PREFIXES = ("claude-", "anthropic-", "anthropics-", "cc-plugin-")
IGNORED_AGENT_KEYS = {"permissionMode", "hooks", "mcpServers", "initialPrompt"}
KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

results = []


def record(ok, message):
    results.append(ok)
    print(("PASS: " if ok else "FAIL: ") + message)


def load_json(path):
    """Return (data, error). Never raises."""
    try:
        return json.loads(Path(path).read_text(encoding="utf-8")), None
    except FileNotFoundError:
        return None, f"{path} does not exist"
    except json.JSONDecodeError as exc:
        return None, f"{path} is not valid JSON ({exc})"


def frontmatter_keys(path):
    """Return the set of top-level keys in the frontmatter block, or None if there is none."""
    lines = Path(path).read_text(encoding="utf-8").splitlines()
    if not lines or lines[0].strip() != "---":
        return None
    keys = set()
    for line in lines[1:]:
        if line.strip() == "---":
            return keys
        match = re.match(r"^([A-Za-z][A-Za-z0-9_-]*):", line)
        if match:
            keys.add(match.group(1))
    return None  # block never closed


def check_manifest(plugin):
    data, err = load_json(plugin / ".claude-plugin" / "plugin.json")
    if err:
        record(False, "manifest: " + err)
        return None
    name = data.get("name")
    if not isinstance(name, str) or not KEBAB.match(name):
        record(False, f"manifest name {name!r} is missing or not kebab-case")
    elif name.startswith(RESERVED_PREFIXES):
        record(False, f"manifest name {name!r} starts with a reserved prefix")
    else:
        record(True, f"manifest name {name!r} is valid")
    return name


def check_dot_folder(plugin):
    extra = sorted(p.name for p in (plugin / ".claude-plugin").iterdir() if p.name != "plugin.json")
    record(not extra, ".claude-plugin/ holds only plugin.json" if not extra
           else f".claude-plugin/ also holds {extra}; components there do not load")


def check_skills(plugin):
    skills = plugin / "skills"
    if not skills.is_dir():
        record(True, "no skills/ folder (nothing to check)")
        return
    for folder in sorted(p for p in skills.iterdir() if p.is_dir()):
        skill_file = folder / "SKILL.md"
        if not skill_file.is_file():
            record(False, f"{folder.name}: SKILL.md is missing")
            continue
        keys = frontmatter_keys(skill_file)
        if keys is None:
            record(False, f"{folder.name}: no frontmatter block")
        elif "description" not in keys:
            record(False, f"{folder.name}: frontmatter has no description")
        else:
            record(True, f"skill {folder.name} has frontmatter and a description")


def check_agents(plugin):
    agents = plugin / "agents"
    if not agents.is_dir():
        record(True, "no agents/ folder (nothing to check)")
        return
    for agent_file in sorted(agents.glob("*.md")):
        keys = frontmatter_keys(agent_file)
        if keys is None:
            record(False, f"{agent_file.name}: no frontmatter block")
            continue
        bad = sorted(keys & IGNORED_AGENT_KEYS)
        record(not bad, f"agent {agent_file.name} uses no ignored keys" if not bad
               else f"agent {agent_file.name} uses keys that plugins ignore: {bad}")


def check_hooks(plugin):
    hooks_file = plugin / "hooks" / "hooks.json"
    if not hooks_file.exists():
        record(True, "no hooks/hooks.json (nothing to check)")
        return
    data, err = load_json(hooks_file)
    if err:
        record(False, "hooks: " + err)
        return
    if not isinstance(data.get("hooks"), dict):
        record(False, 'hooks.json has no top-level "hooks" object')
        return
    record(True, 'hooks.json has a top-level "hooks" object')
    commands = []
    for groups in data["hooks"].values():
        for group in groups:
            for handler in group.get("hooks", []):
                if handler.get("type") == "command":
                    commands.append(handler.get("command", ""))
    for command in commands:
        if "CLAUDE_PROJECT_DIR" in command:
            record(False, f"hook command uses CLAUDE_PROJECT_DIR: {command}")
            continue
        match = re.search(r"\$\{CLAUDE_PLUGIN_ROOT\}/([^\"\s]+)", command)
        if not match:
            record(False, f"hook command does not use ${{CLAUDE_PLUGIN_ROOT}}: {command}")
            continue
        script = plugin / match.group(1)
        if not script.is_file():
            record(False, f"hook script {match.group(1)} does not exist")
        elif not os.access(script, os.X_OK):
            record(False, f"hook script {match.group(1)} is not executable")
        else:
            record(True, f"hook script {match.group(1)} exists and is executable")


def check_marketplace(market):
    data, err = load_json(market / ".claude-plugin" / "marketplace.json")
    if err:
        record(False, "marketplace: " + err)
        return
    missing = [k for k in ("name", "owner", "plugins") if k not in data]
    record(not missing, "marketplace has name, owner and plugins" if not missing
           else f"marketplace is missing {missing}")
    for entry in data.get("plugins", []):
        name, source = entry.get("name"), entry.get("source")
        if not name or not source:
            record(False, f"entry {entry} needs name and source")
            continue
        if ".." in str(source):
            record(False, f"entry {name}: source {source!r} contains '..'")
            continue
        folder = market / source
        if not folder.is_dir():
            record(False, f"entry {name}: source folder {source!r} does not exist")
            continue
        copy_name, err = load_json(folder / ".claude-plugin" / "plugin.json")
        if err:
            record(False, f"entry {name}: " + err)
            continue
        same = copy_name.get("name") == name
        record(same, f"entry {name} matches the manifest name" if same
               else f"entry name {name!r} differs from manifest name {copy_name.get('name')!r}")


def main(argv):
    if len(argv) != 3:
        print("usage: python3 check_kit.py ./plugin ./marketplace")
        return 2
    plugin, market = Path(argv[1]), Path(argv[2])
    if not (plugin / ".claude-plugin").is_dir():
        record(False, f"{plugin}/.claude-plugin does not exist")
    else:
        check_manifest(plugin)
        check_dot_folder(plugin)
        check_skills(plugin)
        check_agents(plugin)
        check_hooks(plugin)
    check_marketplace(market)
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

Decisions in the checker:

- One function per rule, each recording `PASS` or `FAIL` with a reason, so a failing line tells you what to fix. The exit code is `0` only when every line passed, so it can gate a script.
- `load_json` never raises: a missing or broken file becomes a `FAIL` line, not a stack trace.
- The frontmatter parser is deliberately small. It reads only top-level `key:` lines between the first two `---` lines. It is not a YAML parser, and it would miss a key written in an unusual way. That is a stated limit.
- It cannot check that a hook script is *correct*, or that Claude Code will load the plugin. It catches the structural mistakes from the lesson. `claude plugin validate` and a live session are still needed.
- It checks the marketplace *copy* of the plugin (through `source`) for the name match, which is where the install looks.

### Expected checker output

With the finished plugin and marketplace, every line starts `PASS:` and the exit code is `0` (`echo $?`). Example lines:

```text
PASS: manifest name 'safeedit' is valid
PASS: .claude-plugin/ holds only plugin.json
PASS: skill explain-diff has frontmatter and a description
PASS: agent doc-checker.md uses no ignored keys
PASS: hooks.json has a top-level "hooks" object
PASS: hook script scripts/guard-secrets.sh exists and is executable
PASS: hook script scripts/log-edit.sh exists and is executable
PASS: marketplace has name, owner and plugins
PASS: entry safeedit matches the manifest name
```

### Mutation tests

```bash
cd ~/plugins-ex
cp -r safeedit mut-plugin
jq '.hooks' mut-plugin/hooks/hooks.json > mut-plugin/hooks/h.tmp && mv mut-plugin/hooks/h.tmp mut-plugin/hooks/hooks.json
python3 check_kit.py ./mut-plugin ./safeedit-market; echo "exit $?"
rm -rf mut-plugin

cp -r safeedit mut-plugin && chmod -x mut-plugin/scripts/log-edit.sh
python3 check_kit.py ./mut-plugin ./safeedit-market; echo "exit $?"
rm -rf mut-plugin

cp -r safeedit-market mut-market
jq '.plugins[0].name = "safe-edit"' mut-market/.claude-plugin/marketplace.json > m.tmp && mv m.tmp mut-market/.claude-plugin/marketplace.json
python3 check_kit.py ./safeedit ./mut-market; echo "exit $?"
rm -rf mut-market
```

Expected: a `FAIL: hooks.json has no top-level "hooks" object` line, then a `FAIL: hook script scripts/log-edit.sh is not executable` line, then a `FAIL: entry name 'safe-edit' differs from manifest name 'safeedit'` line, each run ending with `exit 1`. (The first mutation still prints the `PASS:` lines for the other checks. It prints just one hooks failure line, because `check_hooks` returns early. That is a choice: with no usable hooks object there is nothing further to check in that file. The other mutations print one `FAIL:` line each, with the other lines `PASS:`.)

### Proof run

```bash
cd ~/plugins-ex
claude plugin validate ./safeedit
claude plugin validate ./safeedit-market
claude plugin marketplace add ./safeedit-market
mkdir fresh-repo && cd fresh-repo && git init
claude plugin install safeedit@safeedit-market --scope local
claude plugin details safeedit
```

Before: in a repository without the plugin, `/` does not list `safeedit:explain-diff`. After, in `fresh-repo`: it is listed; the `.env` write is refused with the "Blocked by safeedit" text; `hello.txt` is created; `${TMPDIR:-/tmp}/safeedit.log` has exactly one `edited: .../hello.txt` line. Clean up with `claude plugin uninstall safeedit@safeedit-market` and `claude plugin marketplace remove safeedit-market`.

Common slips: if the log line appears twice, you left a copy in `.claude/` of the repo or registered the hook twice. If the block does not fire, check the matcher case, the exec bit and the top-level `"hooks"` key. If `Plugin "safeedit" not found in marketplace`, the entry name and manifest name differ. If you edited `safeedit/` after copying it into `safeedit-market/plugins/`, the installed plugin is still the old copy under `plugins/`: copy again, then run `/reload-plugins` or start a new session.

---

## Part A2 (added 2026-11, deepening) — Exercise Part 2: options, `bin/`, second checker, rollout, CI

Not run by the content team. The expected outputs below were worked out by hand from the code as printed. If a line differs on your machine, check the code first, then the docs in resources.md.

### Layout changes

```text
safeedit/
  .claude-plugin/plugin.json      (userConfig added, version 1.1.0)
  scripts/guard-secrets.sh        (reads CLAUDE_PLUGIN_OPTION_BLOCKED_DIR)
  bin/safeedit-status             (new)
check_extra.py                    (new)
ci-gate.sh                        (new)
team-settings/.claude/settings.json
remote-market.json
notes.md
```

### Manifest

```json
{
  "name": "safeedit",
  "description": "Blocks writes to secret-looking files and logs every edit",
  "version": "1.1.0",
  "author": { "name": "Your Name" },
  "userConfig": {
    "blocked_dir": {
      "type": "string",
      "title": "Extra blocked folder",
      "description": "Folder name to block in addition to secrets/"
    }
  }
}
```

Decisions: the option is a strict object, so only the documented fields appear. It is not `sensitive` (a folder name is not a secret) and has no `default`, so an unset option means "no extra folder". `version` goes up because behaviour changed. On a hosted marketplace, forgetting this would hide the update. Adding an option is a minor change by team convention. Removing or renaming `blocked_dir` later would break users who set it.

### Guard script

```bash
#!/usr/bin/env bash
path=$(jq -r '.tool_input.file_path')
name=$(basename "$path")
extra="${CLAUDE_PLUGIN_OPTION_BLOCKED_DIR:-}"
case "$name" in
  .env*)
    echo "Blocked by safeedit: $name looks like a secrets file. Put placeholder values in a file such as example.env.txt and tell the user to set real ones." >&2
    exit 2
    ;;
esac
case "$path" in
  */secrets/*|secrets/*)
    echo "Blocked by safeedit: $path is inside a secrets folder. Do not write there. Ask the user to make this change." >&2
    exit 2
    ;;
esac
if [ -n "$extra" ]; then
  case "$path" in
    */"$extra"/*|"$extra"/*)
      echo "Blocked by safeedit: $path is inside '$extra', a folder this plugin is set to protect. Do not write there. Ask the user to make this change." >&2
      exit 2
      ;;
  esac
fi
exit 0
```

Decisions:

- The option reaches the script as `CLAUDE_PLUGIN_OPTION_BLOCKED_DIR` (the key uppercased). The docs say it is exported to hook processes, and this is a hook. That is why `hooks.json` is unchanged: a shell-form hook command rejects `${user_config.*}`, so passing the value on the command line would fail.
- `${VAR:-}` makes an unset variable an empty string, so the old behaviour is unchanged when no one sets the option.
- Quoting `"$extra"` inside the `case` pattern makes the folder name literal text, so a name such as `a*b` is not a wildcard.
- The `Write|Edit` matcher gap from Part A is still there, and is still worth a line in your notes.

### `bin/safeedit-status`

```bash
#!/usr/bin/env bash
log="${TMPDIR:-/tmp}/safeedit.log"
if [ -f "$log" ]; then
  n=$(grep -c '^edited:' "$log")
else
  n=0
fi
echo "$n edits logged"
```

Then `chmod +x safeedit/bin/safeedit-status`. Decision: it reads the default log path and not an option. The docs say the option variables go to hook processes. They do not say a `bin/` command run through the Bash tool receives them (not verified), so a design that needs one would be fragile.

### Hand tests

```bash
cd ~/plugins-ex/safeedit
for p in a/private/x.txt a/public/x.txt; do
  echo "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$p\"}}" | CLAUDE_PLUGIN_OPTION_BLOCKED_DIR=private ./scripts/guard-secrets.sh 2>/dev/null
  echo "$p -> $?"
done
echo '{"tool_name":"Write","tool_input":{"file_path":"a/private/x.txt"}}' | ./scripts/guard-secrets.sh 2>/dev/null
echo "unset -> $?"

rm -f "${TMPDIR:-/tmp}/safeedit.log"
./bin/safeedit-status
for f in a.txt b.txt; do
  echo "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$f\"}}" | ./scripts/log-edit.sh
done
./bin/safeedit-status
```

Expected:

```text
a/private/x.txt -> 2
a/public/x.txt -> 0
unset -> 0
0 edits logged
2 edits logged
```

Then refresh the marketplace copy: `rm -rf safeedit-market/plugins/safeedit && cp -r safeedit safeedit-market/plugins/`. The checker reads the copy, so skipping this step makes the version and `userConfig` checks look at old files.

### `check_extra.py`

```python
#!/usr/bin/env python3
"""Extra offline checks: userConfig, hook commands, bin/, .lsp.json, marketplace entries.
Usage: python3 check_extra.py ./safeedit ./safeedit-market
Learning prototype. Stand-in for rules in the lesson; claude plugin validate is the real check."""
import json
import os
import re
import sys
from pathlib import Path

OPTION_KEY = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
OPTION_TYPES = {"string", "number", "boolean", "directory", "file"}
OPTION_FIELDS = {"type", "title", "description", "required", "default", "options",
                 "multiple", "sensitive", "min", "max"}
LSP_KEYS = {"command", "extensionToLanguage", "args", "transport", "env",
            "initializationOptions", "settings", "workspaceFolder", "startupTimeout",
            "shutdownTimeout", "requestTimeout", "restartOnCrash", "maxRestarts", "diagnostics"}
SHA40 = re.compile(r"^[0-9a-f]{40}$")
SHA256 = re.compile(r"^[0-9a-fA-F]{64}$")
GIT_URL_PREFIXES = ("https://", "http://", "file://", "git@")

results = []


def record(ok, message):
    results.append(ok)
    print(("PASS: " if ok else "FAIL: ") + message)


def load_json(path):
    """Return (data, error). Never raises for a missing or broken file."""
    try:
        return json.loads(Path(path).read_text(encoding="utf-8")), None
    except FileNotFoundError:
        return None, f"{path} does not exist"
    except json.JSONDecodeError as exc:
        return None, f"{path} is not valid JSON ({exc})"


def check_user_config(plugin):
    data, err = load_json(plugin / ".claude-plugin" / "plugin.json")
    if err:
        record(False, "manifest: " + err)
        return
    options = data.get("userConfig")
    if options is None:
        record(True, "no userConfig (nothing to check)")
        return
    for key, option in options.items():
        if not isinstance(option, dict):
            record(False, f"userConfig option {key}: must be an object")
            continue
        problems = []
        if not OPTION_KEY.match(key):
            problems.append("key must use letters, digits and underscores, with no leading digit")
        unknown = sorted(set(option) - OPTION_FIELDS)
        if unknown:
            problems.append(f"unknown field {unknown} (the plugin would not load)")
        if option.get("type") not in OPTION_TYPES:
            problems.append(f"type {option.get('type')!r} is not one of {sorted(OPTION_TYPES)}")
        for field in ("title", "description"):
            if not option.get(field):
                problems.append(f"{field} is required")
        record(not problems, f"userConfig option {key} is valid" if not problems
               else f"userConfig option {key}: " + "; ".join(problems))


def check_hook_config(plugin):
    hooks_file = plugin / "hooks" / "hooks.json"
    if not hooks_file.exists():
        record(True, "no hooks/hooks.json (nothing to check)")
        return
    data, err = load_json(hooks_file)
    hooks = data.get("hooks") if isinstance(data, dict) else None
    if err or not isinstance(hooks, dict):
        record(False, 'hooks.json has no usable top-level "hooks" object (check_kit.py explains)')
        return
    bad = []
    for groups in hooks.values():
        for group in groups if isinstance(groups, list) else []:
            for handler in group.get("hooks", []):
                if "${user_config." in handler.get("command", ""):
                    bad.append(handler["command"])
    if not bad:
        record(True, "no shell-form hook command uses ${user_config.*}")
    for command in bad:
        record(False, f"shell-form hook command uses ${{user_config.*}}: {command}")


def check_bin(plugin):
    folder = plugin / "bin"
    if not folder.is_dir():
        record(True, "no bin/ folder (nothing to check)")
        return
    for file in sorted(p for p in folder.iterdir() if p.is_file()):
        ok = os.access(file, os.X_OK)
        record(ok, f"bin/{file.name} is executable" if ok
               else f"bin/{file.name} is not executable; run chmod +x")


def check_lsp(plugin):
    path = plugin / ".lsp.json"
    if not path.exists():
        record(True, "no .lsp.json (nothing to check)")
        return
    data, err = load_json(path)
    if err:
        record(False, "lsp: " + err)
        return
    for name, config in data.items():
        problems = []
        command = config.get("command")
        if not isinstance(command, str) or not command:
            problems.append("command is required")
        elif " " in command and not command.startswith("/"):
            problems.append(f"command {command!r} has spaces and does not start with /")
        extensions = config.get("extensionToLanguage")
        if not isinstance(extensions, dict) or not any(k.startswith(".") for k in extensions):
            problems.append("extensionToLanguage needs at least one extension starting with '.'")
        unknown = sorted(set(config) - LSP_KEYS)
        if unknown:
            problems.append(f"unknown key {unknown}")
        record(not problems, f"LSP server {name} is valid" if not problems
               else f"LSP server {name}: " + "; ".join(problems))


def check_entries(market):
    data, err = load_json(market / ".claude-plugin" / "marketplace.json")
    if err:
        record(False, "marketplace: " + err)
        return
    for entry in data.get("plugins", []):
        name, source = entry.get("name", "?"), entry.get("source")
        if isinstance(source, str):
            ok = source == "." or source.startswith("./")
            record(ok, f"entry {name}: source is a relative path inside the marketplace" if ok
                   else f"entry {name}: relative source {source!r} must start with ./")
            manifest, err = load_json(market / source / ".claude-plugin" / "plugin.json")
            if err:
                record(False, f"entry {name}: " + err)
                continue
            entry_version, manifest_version = entry.get("version"), manifest.get("version")
            if entry_version and manifest_version and entry_version != manifest_version:
                record(False, f"entry {name}: version {entry_version!r} differs from plugin.json "
                              f"{manifest_version!r}; plugin.json wins at install time")
            else:
                record(True, f"entry {name}: no conflicting version")
        elif isinstance(source, dict):
            problems = []
            sha, sha256 = source.get("sha"), source.get("sha256")
            if sha is not None and not SHA40.match(sha):
                problems.append("sha must be 40 lowercase hex characters")
            if sha256 is not None and not SHA256.match(sha256):
                problems.append("sha256 must be 64 hex characters")
            if source.get("source") == "url" and not str(source.get("url", "")).startswith(GIT_URL_PREFIXES):
                problems.append("url source needs a full git URL, not owner/repo")
            record(not problems, f"entry {name}: source object is valid" if not problems
                   else f"entry {name}: " + "; ".join(problems))
        else:
            record(False, f"entry {name}: source is missing or has an unknown shape")


def main(argv):
    if len(argv) != 3:
        print("usage: python3 check_extra.py ./plugin ./marketplace")
        return 2
    plugin, market = Path(argv[1]), Path(argv[2])
    check_user_config(plugin)
    check_hook_config(plugin)
    check_bin(plugin)
    check_lsp(plugin)
    check_entries(market)
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

Decisions in the checker:

- It is a **separate file** from `check_kit.py`, so the first checker stays small and each file has one theme.
- It repeats the rules of the lesson (3.9, 3.10, 3.11), not Claude Code's code. It can be wrong where Claude Code changes. The `.lsp.json` check exists because `claude plugin validate` does not read that file. A bad entry skips the whole file and `validate` still passes.
- It treats `extensionToLanguage` as a map whose keys are extensions. The lesson only says "at least one extension starting with `.`", so that shape is an assumption. Check it against the components page before you rely on it.
- It flags only the `command` string for `${user_config.`. Where exec-form hook `args` are allowed, they are not in `command`, so they are not flagged.
- Every check is read-only, offline, and prints a reason a person can act on.

### Expected output on the finished kit

```text
PASS: userConfig option blocked_dir is valid
PASS: no shell-form hook command uses ${user_config.*}
PASS: bin/safeedit-status is executable
PASS: no .lsp.json (nothing to check)
PASS: entry safeedit: source is a relative path inside the marketplace
PASS: entry safeedit: no conflicting version
```

Exit `0`.

### Mutation tests

```bash
cd ~/plugins-ex

# (a) bad option type
cp -r safeedit mut-plugin
jq '.userConfig.blocked_dir.type = "text"' mut-plugin/.claude-plugin/plugin.json > t.tmp && mv t.tmp mut-plugin/.claude-plugin/plugin.json
python3 check_extra.py ./mut-plugin ./safeedit-market; echo "exit $?"
rm -rf mut-plugin

# (b) ${user_config.*} in a shell-form hook command
cp -r safeedit mut-plugin
jq --arg c '"${CLAUDE_PLUGIN_ROOT}/scripts/guard-secrets.sh" ${user_config.blocked_dir}' '.hooks.PreToolUse[0].hooks[0].command = $c' mut-plugin/hooks/hooks.json > t.tmp && mv t.tmp mut-plugin/hooks/hooks.json
python3 check_extra.py ./mut-plugin ./safeedit-market; echo "exit $?"
rm -rf mut-plugin

# (c) bad .lsp.json
cp -r safeedit mut-plugin
echo '{"py": {"command": "pyright langserver", "extensionToLanguage": {"py": "python"}}}' > mut-plugin/.lsp.json
python3 check_extra.py ./mut-plugin ./safeedit-market; echo "exit $?"
rm -rf mut-plugin

# (d) entry version differs from plugin.json
cp -r safeedit-market mut-market
jq '.plugins[0].version = "2.0.0"' mut-market/.claude-plugin/marketplace.json > t.tmp && mv t.tmp mut-market/.claude-plugin/marketplace.json
python3 check_extra.py ./safeedit ./mut-market; echo "exit $?"
rm -rf mut-market
```

Expected `FAIL:` lines, each run ending `exit 1`, with the other lines `PASS:`:

```text
FAIL: userConfig option blocked_dir: type 'text' is not one of ['boolean', 'directory', 'file', 'number', 'string']
FAIL: shell-form hook command uses ${user_config.*}: "${CLAUDE_PLUGIN_ROOT}/scripts/guard-secrets.sh" ${user_config.blocked_dir}
FAIL: LSP server py: command 'pyright langserver' has spaces and does not start with /; extensionToLanguage needs at least one extension starting with '.'
FAIL: entry safeedit: version '2.0.0' differs from plugin.json '1.1.0'; plugin.json wins at install time
```

Run `python3 check_kit.py ./safeedit ./safeedit-market` once more: it still passes (the new files do not break its rules).

### G. Rollout and pinning

`team-settings/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "safeedit-market": {
      "source": { "source": "github", "repo": "your-org/safeedit-market" }
    }
  },
  "enabledPlugins": {
    "safeedit@safeedit-market": true
  }
}
```

`python3 team_lint.py team-settings/.claude/settings.json` prints:

```text
OK   safeedit@safeedit-market: on; each contributor still runs: claude plugin install safeedit@safeedit-market --scope project
```

`remote-market.json`:

```json
{
  "name": "safeedit-market-remote",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "safeedit",
      "source": {
        "source": "github",
        "repo": "your-org/safeedit",
        "ref": "v1.1.0",
        "sha": "0123456789abcdef0123456789abcdef01234567"
      }
    }
  ]
}
```

`python3 source_lint.py remote-market.json` prints `OK   safeedit`, then `0 of 1 entries failed`, and exits `0`. The `sha` is a placeholder. Claude Code checks out `sha`; `ref` is the label.

**Answers for `notes.md` (item 26)**

- (a) With no `version` in `plugin.json` and none in the entry, a `github` source uses the commit SHA shortened to 12 characters: `0123456789ab` for the placeholder. If `plugin.json` sets `1.1.0`, the manifest wins and the computed version is `1.1.0`, whatever the commit. This is why a set version needs a bump on each release.
- (b) Registered: `extraKnownMarketplaces` in the repo's `.claude/settings.json`, applied only in a folder the contributor has trusted (ignored silently otherwise). Enabled: `enabledPlugins` in the same file. Installed: each contributor runs `claude plugin install safeedit@safeedit-market --scope project`. A shortcut for the first fact is `claude plugin marketplace add <source> --scope project`.
- (c) Nothing loads for them. `enabledPlugins` installs nothing. Their `/plugin` Errors tab shows a line ending `isn't installed here` until they run the install command.

### H. CI plan

`ci-gate.sh`:

```bash
#!/usr/bin/env bash
# Run from ~/plugins-ex
fail() { echo "gate: $1"; exit "$2"; }

validate() {
  claude plugin validate "$1" --strict
  code=$?
  case $code in
    0) return 0 ;;
    1) fail "$1 has a problem (an error, or a warning under --strict)" 1 ;;
    2) fail "validator error on $1: not necessarily the plugin, investigate or retry" 2 ;;
    *) fail "unexpected exit code $code on $1" "$code" ;;
  esac
}

validate ./safeedit
validate ./safeedit-market
python3 check_kit.py ./safeedit ./safeedit-market || fail "check_kit.py failed" 1
python3 check_extra.py ./safeedit ./safeedit-market || fail "check_extra.py failed" 1
echo "gate: pass"
```

Decisions: `fail` is called inside a function in the same shell, so `exit` ends the whole script at the first failure. Exit codes `1` and `2` mean different things, so the message and the exit code differ. The marketplace run does not open the components of plugins in other folders, so the plugin folder is validated separately. If `--strict` fails on a warning you cannot fix cheaply, read it and decide. Do not drop `--strict` silently.

**Answers for `notes.md` (items 28 and 29)**

- Every change: `validate --strict` and both checkers. They are free, local and fast. Release branch or nightly: `claude plugin eval`, because every run and judge call is a real model call, three runs per arm by default. Flags: `--max-cost-usd` (a ceiling on the estimated spend, with exit code `2` and `partial: true` in the results if it is hit), `--model` and `--judge-model` (pinned, so results and cost do not drift when defaults change). `--trust-plugin` is also needed in CI, because a non-TTY run without it is refused. Without a cost ceiling, a growing suite has no limit on spend. A passing suite also says nothing about whether the plugin is safe.
- Review of `safeedit` as a stranger's plugin: (1) `claude plugin marketplace list` for where the marketplace came from. (2) The **Will install** pane would show one skill, one agent and the hooks, but not what the hooks run. (3) Read `hooks/hooks.json`, `scripts/guard-secrets.sh`, `scripts/log-edit.sh`, `bin/safeedit-status`, and note that there is no `.mcp.json`. Findings: scripts read stdin and a log file, no network, the log holds paths only. (4) `claude --plugin-dir ./safeedit plugin details safeedit` for the inventory. Pin: prefer `sha` on the entry over a version string.

---

## Part B — Debug task: `shipkit`

### B1 — The four faults (fault 4 added 2026-11, deepening)

**Fault 1 — the marketplace entry name differs from the manifest name.**

- Where: `shipkit-market/.claude-plugin/marketplace.json`. The entry `name` is `ship-kit`; the manifest `name` is `shipkit`.
- Why it matches the symptom: the install id is the entry name plus `@` plus the marketplace name, and the entry name must equal the manifest name. Installing by the manifest name gives `Plugin "shipkit" not found in marketplace "shipkit-market"`. `claude plugin validate ./shipkit` is run on the plugin folder, which does not contain the marketplace file, so it has nothing to compare.
- Fix: set the entry `name` to `shipkit`. Lesson section 8, row 7: "Marketplace entry `name` differs from manifest `name`".

**Fault 2 — the skill sits inside `.claude-plugin/`.**

- Where: `shipkit/.claude-plugin/skills/release-notes/SKILL.md`.
- Why: only `plugin.json` goes in `.claude-plugin/`. Components saved there do not load. The agent is in `agents/` at the root, so it loads; the skill is not, so `/shipkit:release-notes` is missing. Nothing in the Errors tab, because nothing failed: the plugin simply never looked there.
- Fix: move it to `shipkit/skills/release-notes/SKILL.md`, then `/reload-plugins` or restart. Lesson section 8, row 1: "Components inside `.claude-plugin/`".

**Fault 3 — `hooks.json` has no top-level `"hooks"` key.**

- Where: `shipkit/hooks/hooks.json`. The file starts with `"PreToolUse"` directly.
- Why: a hooks file in a plugin needs the wrapper. Without it the file fails to load, which is the `Couldn't load hooks from <path>` message. The script itself is right, which is why the hand test blocks. The fault is in the file that tells Claude Code to run it.
- Fix: wrap the content in `{ "hooks": { ... } }`. Lesson section 8, row 2: "`hooks.json` without the top-level `"hooks"` key".

**Fault 4 (added 2026-11, deepening) — the MCP hook matcher names only the server.**

- Where: `shipkit/hooks/hooks.json`, the second `PreToolUse` group. The matcher is `mcp__plugin_shipkit_ci`.
- Why: a plugin MCP server's tools are named `mcp__plugin_<plugin>_<server>__<tool>`, here `mcp__plugin_shipkit_ci__trigger_deploy`. The matcher stops at the server and never equals a tool name, so it never fires. Nothing is wrong in the file's syntax, which is why there is no error, and the script works by hand. Do not confuse the tool name with the `/mcp` display name `plugin:shipkit:ci`.
- Fix: use the full tool name, `mcp__plugin_shipkit_ci__trigger_deploy`. If you want to cover every tool of that server with one group, check how matcher patterns work in 4.4 before using a `.*` suffix. Lesson section 8, the row "MCP hook matcher on the server name only".
- Proof: `repro.sh` check 5 shows the matcher and the tool name side by side. The offline check proves the names now agree. It does not prove the hook fires, which needs the real server and a live session.

### Fixed files

`shipkit/hooks/hooks.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-force-push.sh\"" }
        ]
      },
      {
        "matcher": "mcp__plugin_shipkit_ci__trigger_deploy",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/confirm-deploy.sh\"" }
        ]
      }
    ]
  }
}
```

Marketplace entry: `"name": "shipkit"`. Move the skill:

```bash
cd ~/shipkit-debug
mv shipkit/.claude-plugin/skills shipkit/skills
```

### The marketplace holds a copy

The marketplace holds a copy of the plugin under `plugins/`. The fixes in `shipkit/` are not seen by the install until that copy is refreshed:

```bash
rm -rf shipkit-market/plugins/shipkit
cp -r shipkit shipkit-market/plugins/
```

The entry fix (fault 1) is made directly in `shipkit-market/.claude-plugin/marketplace.json`. Forgetting the copy step is a common reason a "fixed" plugin still shows the old fault. In this local loop (marketplace added from a local directory, relative-path source) Claude Code reads the plugin files directly from `shipkit-market/plugins/`, and `version` does not pin. So refreshing the copy and running `/reload-plugins` (or starting a new session) is enough; no reinstall or version bump is needed. The version-bump rule applies only to hosted marketplaces: there, if `version` stays `1.0.0` after you change files, `claude plugin update` can say you are at the latest version, so bump `version` on a real release or omit it.

### B2 — What `repro.sh` shows

**Before fixing** (the interpreted outputs, moved here from the task):

| Check | Output as given | What it tells you |
|---|---|---|
| 1 | `shipkit` and `ship-kit` | Two different names: fault 1 |
| 2 | `plugin.json` and also a `skills` folder and its files | A component inside `.claude-plugin/`: fault 2 |
| 3 | `PreToolUse` (no `hooks` key) | Missing wrapper: fault 3 |
| 4 | The "Blocked by shipkit" line, then `exit code: 2` | The script is fine; the fault is in the file that registers it |
| 5 (added 2026-11, deepening) | `matchers: Bash mcp__plugin_shipkit_ci ` (a trailing space), `server:   ci`, `tool:     mcp__plugin_shipkit_ci__trigger_deploy` | The second matcher stops at the server name and cannot equal the tool name: fault 4 |

**After fixing**, run `bash repro.sh` again.

| Check | Output after fixing |
|---|---|
| 1 | `shipkit` and `shipkit` (the same name) |
| 2 | only `shipkit/.claude-plugin/plugin.json` |
| 3 | `hooks` |
| 4 | unchanged: "Blocked by shipkit" and `exit code: 2` |
| 5 (added 2026-11, deepening) | `matchers: Bash mcp__plugin_shipkit_ci__trigger_deploy ` (the second matcher now equals the tool line) |

Live check (with `.mcp.json` renamed to `.mcp.json.off` in the marketplace copy, as `debug.md` says): `/shipkit:release-notes` is listed, the `/plugin` Errors tab shows no hooks or skill errors, and `git push --force origin main` is blocked.

### B3 — Answers to the written questions

Task item 6 (the weak pattern):

- **Why is `push --force` versus `push -f` not one of the faults?** It is a weak pattern, as in 4.4. The script does what it was written to do. It is a design gap, not a packaging fault. A better pattern belongs in `scripts/block-force-push.sh`. A hook is also not a full control on its own.

Extra notes (not asked in `debug.md`, but worth knowing):

- **Why did the hand test pass while the plugin was broken?** It shows only the guard script's logic. Faults 1 to 4 are in packaging and registration files, not in the scripts.
- **Does `claude plugin validate` catch these?** Not verified, and not run. The docs say validate checks the manifest and component frontmatter, and the manifest reference says it inspects hooks files, so it may flag the missing wrapper. It cannot compare a plugin folder with a marketplace file it is not given, and a skill saved in the wrong folder is simply never found. Lab step 10 says the same: validate may or may not complain, so do not rely on it. A live session and the Errors tab are the real proof.

### Debugging method worth keeping

1. Read the exact message (`not found in marketplace`, `Couldn't load hooks from`).
2. Check the layout with `find` before reading any content.
3. Check each name that must match (manifest, marketplace entry, install id).
4. Fix the source, refresh the copy, reload or reinstall, then prove with the same test that failed.
