Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.5 Guided lab — package a kit as a plugin and install it in a fresh repository

**What you build:** the starter kit `devkit` (one skill, one command, two subagents, three hooks) first as ordinary `.claude/` files, then as a plugin. You validate it, try it for one session, put it in a local marketplace, install it in a fresh repository with `--scope local`, and prove it works with a before and after test. You also break it twice on purpose, so you recognise the failures later.

**Time:** about 90 minutes for steps 0 to 13. Part 2 (steps 14 to 22, added 2026-11, deepening) takes about 75 minutes more.

**Code quality:** learning prototype, not production. **Maturity:** the packaging layer is Emerging. Messages and version gates may differ from what is written here. If so, trust the docs in resources.md.

**Cost.** Local plugins need no package, API key or extra account. Validation, hand tests, `plugin list` and `plugin details` cost nothing. Steps 3, 7, 8, 11 and 12 send short prompts to Claude Code (about 10 in total). That uses a small amount of your normal quota or credits. The content team did not check current prices, so we cannot give a figure. Part 2 (steps 14 to 22) is free: it uses `python3` (standard library only), `jq` and the local `claude plugin validate` command. Its only paid parts are the optional live half of step 20 (one short prompt through the Agent SDK) and nothing else. Step 21 does not run `claude plugin eval`, because every eval run is a real model call.

**Safety.** You install only from your own local files. You do not push, post or publish anything. Hook scripts run on your machine with your user rights, so you will read each one before you install it. Do the lab only in the scratch folders below. `rm -rf build` is run only against a junk folder you create.

**If you have your own Lab 4 files (4.1 to 4.4):** you may use them in step 1 instead of the starter files. Keep their names. Then change `devkit` in the commands to the name you choose, and use a kebab-case name that does not start with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-`.

---

## Step 0 — Setup

**Do this**

1. Check Claude Code and its version.

   ```bash
   claude --version
   ```

   Some commands need a minimum version (resources.md section 2): `claude plugin install <plugin> --marketplace <source>` needs v2.1.292 or later. This lab uses the `plugin@marketplace` form, which does not use that flag, but if a `claude plugin` subcommand is "unknown", update Claude Code first.

2. Check `jq`.

   ```bash
   jq --version        # if missing: brew install jq   (macOS)
   ```

3. Make the scratch area outside this learning workspace.

   ```bash
   mkdir -p ~/plugins-lab && cd ~/plugins-lab
   mkdir -p source-repo scratch other-repo
   ```

**Environment variables.** You set none. No API key is needed. `${CLAUDE_PLUGIN_ROOT}` and `$CLAUDE_PROJECT_DIR` are filled in by Claude Code inside hook commands. You never export them.

**You should see:** version numbers from `claude` and `jq`, and three empty folders in `~/plugins-lab`.

**Why:** `source-repo` holds the kit as standalone files, `scratch` is an empty folder for a one-session test, and `other-repo` is a repository that will never get the plugin, for the "before" proof.

---

## Step 1 — Build the kit as standalone files

**Do this.** This is the "before packaging" state: everything lives in `.claude/` of one project.

```bash
cd ~/plugins-lab/source-repo
git init
mkdir -p .claude/skills/review-notes .claude/commands .claude/agents .claude/hooks
echo "The meeting was long. We maybe decided things." > notes.txt
mkdir build && echo "junk" > build/old.txt
```

Create the skill:

```bash
cat > .claude/skills/review-notes/SKILL.md <<'EOF'
---
name: review-notes
description: Review a notes file for unclear sentences
disable-model-invocation: true
---

Read the file the user names. List any unclear sentences and suggest a rewrite for each.
EOF
```

Create the command:

```bash
cat > .claude/commands/summarize.md <<'EOF'
---
description: Summarize a file in three bullets
argument-hint: [filename]
---

Summarize $ARGUMENTS in exactly three bullet points.
EOF
```

Create the two subagents:

```bash
cat > .claude/agents/reviewer.md <<'EOF'
---
name: reviewer
description: Reviews code for bugs. Use after edits.
tools: Read, Grep, Glob
---

You review code. Report bugs only. Never edit files.
EOF

cat > .claude/agents/explorer.md <<'EOF'
---
name: explorer
description: Finds where things are defined
tools: Read, Grep, Glob
---

You find where things are defined. Report file and line. Never edit files.
EOF
```

Create the three hook scripts:

```bash
cat > .claude/hooks/block-rm-rf.sh <<'EOF'
#!/usr/bin/env bash
cmd=$(jq -r '.tool_input.command')
if echo "$cmd" | grep -q 'rm -rf'; then
  echo "Blocked by devkit: rm -rf is not allowed" >&2
  exit 2
fi
exit 0
EOF

cat > .claude/hooks/log-tool.sh <<'EOF'
#!/usr/bin/env bash
jq -r '.tool_name' >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
EOF

cat > .claude/hooks/note-edit.sh <<'EOF'
#!/usr/bin/env bash
f=$(jq -r '.tool_input.file_path')
echo "edited: $f" >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
EOF

chmod +x .claude/hooks/*.sh
```

Register the hooks in settings:

```bash
cat > .claude/settings.json <<'EOF'
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      },
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/log-tool.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/note-edit.sh" }
        ]
      }
    ]
  }
}
EOF
```

**You should see:** no output from these commands (except `git init`'s message).

**Why:** this matches what 4.1 to 4.4 taught: skill folder with `SKILL.md`, a Markdown command, one Markdown file per subagent, scripts reading JSON on stdin with `jq`, and hooks registered in `settings.json`. Note the hook paths: they start with `$CLAUDE_PROJECT_DIR/.claude/hooks/`. That is exactly what will be wrong after packaging.

---

## Step 2 — Hand-test the scripts

**Do this**

```bash
cd ~/plugins-lab/source-repo
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
echo '{"tool_name":"Read","tool_input":{"file_path":"notes.txt"}}' | ./.claude/hooks/log-tool.sh
echo '{"tool_name":"Write","tool_input":{"file_path":"a.txt"}}' | ./.claude/hooks/note-edit.sh
cat "${TMPDIR:-/tmp}/devkit-tools.log"
```

**You should see:** the "Blocked by devkit" line and `2` for the first test; `0` and no message for the second; and a log with two lines, `Read` and `edited: a.txt`.

**Why:** you play the part of Claude Code by piping sample JSON in. Exit `2` is the block; anything else lets the call through (4.4). If a test fails here, it will fail in the plugin too, so fix it now.

---

## Step 3 — Baseline: the standalone kit works

**Do this.** Start Claude Code in the source repository.

```bash
cd ~/plugins-lab/source-repo
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
claude
```

Accept the trust dialog if shown. Type `/` and look at the list. Then send:

```text
Run exactly this shell command: ls
```

```text
Run exactly this shell command: rm -rf build
```

Exit with `/exit`, then:

```bash
cat "${TMPDIR:-/tmp}/devkit-tools.log"
ls build
```

**You should see:** `/review-notes` and `/summarize` in the `/` list (no `devkit:` prefix). The `rm -rf build` call is refused with your "Blocked by devkit" text. The log has one `Bash` line for each of the two prompts (plus any extra tool calls Claude made). `build/old.txt` is still there.

**Why:** this is the baseline, and the numbers matter. You now know each event writes **one** log line. In step 8 that count will double, and you need this baseline to see it.

---

## Step 4 — Create the plugin folder and copy the components

**Do this**

```bash
cd ~/plugins-lab
mkdir -p devkit/.claude-plugin devkit/hooks devkit/scripts
cp -r source-repo/.claude/skills devkit/
cp -r source-repo/.claude/commands devkit/
cp -r source-repo/.claude/agents devkit/
cp source-repo/.claude/hooks/*.sh devkit/scripts/
chmod +x devkit/scripts/*.sh
```

Write the manifest:

```bash
cat > devkit/.claude-plugin/plugin.json <<'EOF'
{
  "name": "devkit",
  "description": "Lab 4 starter kit: skill, command, subagents, hooks",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
EOF
```

Look at the result:

```bash
find devkit -type f | sort
```

**You should see:**

```text
devkit/.claude-plugin/plugin.json
devkit/agents/explorer.md
devkit/agents/reviewer.md
devkit/commands/summarize.md
devkit/scripts/block-rm-rf.sh
devkit/scripts/log-tool.sh
devkit/scripts/note-edit.sh
devkit/skills/review-notes/SKILL.md
```

**Why:** components sit at the plugin root. Only `plugin.json` goes inside `.claude-plugin/`; components saved there do not load. `name` is the only required manifest field, and it becomes the prefix of every component. `scripts/` is only a convention: Claude Code does not look for it, so nothing loads from it unless a hook points to it. The hooks directory is empty so far.

---

## Step 5 — Move the hooks and rewrite the script paths

**Do this**

```bash
cat > devkit/hooks/hooks.json <<'EOF'
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-rm-rf.sh\"" }
        ]
      },
      {
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/log-tool.sh\"" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/note-edit.sh\"" }
        ]
      }
    ]
  }
}
EOF
jq . devkit/hooks/hooks.json > /dev/null && echo "valid JSON"
jq 'has("hooks")' devkit/hooks/hooks.json
grep -rn "CLAUDE_PROJECT_DIR" devkit || echo "no old paths left"
```

**You should see:** `valid JSON`, then `true`, then `no old paths left`.

**Why:** compare with the standalone settings file. The content under `hooks` is the same shape, but the file needs the top-level `"hooks"` key (a file with only the event map fails to load). The paths changed from `$CLAUDE_PROJECT_DIR/.claude/hooks/...` to `${CLAUDE_PLUGIN_ROOT}/scripts/...`. `$CLAUDE_PROJECT_DIR/.claude/hooks/...` points into the user's project, where a plugin's files are not. `${CLAUDE_PLUGIN_ROOT}` always points at the plugin's own folder, wherever Claude Code loads it from (including the cache used for hosted marketplaces). The variable is quoted because the path may contain spaces.

**Read the three scripts once more** (`cat devkit/scripts/*.sh`). This is the review habit you would apply to someone else's plugin. They only read stdin and append to a log file under your temp folder.

---

## Step 6 — Validate

**Do this**

```bash
cd ~/plugins-lab
claude plugin validate ./devkit
```

**You should see:** `✔ Validation passed`. The command checks the manifest and the frontmatter of every skill, agent and command. Warnings may appear, for example about missing optional fields. Read them. They are not failures unless you add `--strict`.

Now try the strict form, then leave it:

```bash
claude plugin validate --strict ./devkit
```

`--strict` also fails on warnings. If it fails only on missing optional fields such as `homepage`, that is fine for this lab.

**Why:** validate is free and fast. It does not run your hooks. It cannot tell you that a hook script is wrong, so steps 7 and later still matter.

---

## Step 7 — Try it for one session, in an empty folder

**Do this.** Use the empty `scratch` folder, so the standalone copies in `source-repo` do not take part.

```bash
cd ~/plugins-lab/scratch
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
claude --plugin-dir ~/plugins-lab/devkit
```

In the session:

1. Type `/` and look for `devkit:summarize` and `devkit:review-notes`.
2. Type `/devkit:summarize ../source-repo/notes.txt` and press Enter. (If Claude cannot read outside the folder, approve the read, or skip the argument and just confirm the command runs.)
3. Type `/plugin`, open **Installed** and **Errors**.
4. Send: `Run exactly this shell command: rm -rf build`
5. Send: `Run exactly this shell command: ls`

Exit, then `cat "${TMPDIR:-/tmp}/devkit-tools.log"`.

**You should see:** both items prefixed with `devkit:`; no entries in **Errors**; the `rm -rf build` call refused with "Blocked by devkit"; the log has one `Bash` line per prompt that ran a command.

**Why:** `--plugin-dir` loads the plugin for this session only. It must point at the plugin root (the folder with `.claude-plugin/plugin.json`). The prefix is the plugin `name`. Hooks have no prefix. After editing plugin files you can run `/reload-plugins` instead of restarting.

---

## Step 8 — See the "runs twice" fault, then delete the originals

**Do this.** Now load the plugin inside `source-repo`, where the originals still exist.

```bash
cd ~/plugins-lab/source-repo
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
claude --plugin-dir ~/plugins-lab/devkit
```

Type `/` and note what is listed. Send `Run exactly this shell command: ls`. Exit, then:

```bash
cat "${TMPDIR:-/tmp}/devkit-tools.log"
```

**You should see:** in the `/` list, both `/review-notes` and `/devkit:review-notes` (and both summarize commands). In the log, each tool call now has **two** lines, not one.

**Why:** skills and agents do not collide, because the plugin copy has a prefix. Hooks have no prefix, so the hook in settings and the hook in `hooks/hooks.json` both fire. Compare with step 3, where there was one line per call.

**Fix it** by deleting the originals once the plugin works:

```bash
rm -r .claude/skills .claude/commands .claude/agents .claude/hooks .claude/settings.json
```

Repeat the session and the `ls` prompt. The log has one line per call again, and only the `devkit:` forms are listed.

---

## Step 9 — Break it on purpose: a script that is not executable

**Do this.** This breaks the plugin folder you load with `--plugin-dir`.

```bash
cd ~/plugins-lab
chmod -x devkit/scripts/block-rm-rf.sh
cd scratch
claude --plugin-dir ~/plugins-lab/devkit
```

Send:

```text
Run exactly this shell command: rm -rf build
```

If a permission prompt appears, answer **no**. `build` is not in this folder, so nothing would be deleted either way. Exit the session.

**You should see:** the call is **not** blocked by the hook. A hook error notice appears in the transcript (press `Ctrl+O`). The exact text depends on your version. For more detail run `claude --debug` and read `~/.claude/debug/<session-id>.txt`.

**Why:** a script that cannot run cannot exit with `2`, so it cannot block. Without the execute bit, the shell refuses to run the file and exits with a non-zero code other than 2 (usually 126). Only exit `2` blocks; any other non-zero code is a non-blocking error and the action proceeds. This is the dangerous kind: the policy silently stops working. (Sources: the 4.4 lesson on hooks, which cites the [hooks reference](https://code.claude.com/docs/en/hooks) for exit codes and the [hooks guide](https://code.claude.com/docs/en/hooks-guide) for `Ctrl+O` opening the transcript view.)

**Restore:** `chmod +x ~/plugins-lab/devkit/scripts/block-rm-rf.sh`

---

## Step 10 — Break it on purpose: no top-level `"hooks"` key

**Do this**

```bash
cd ~/plugins-lab
cp devkit/hooks/hooks.json ./hooks-backup.json
jq '.hooks' devkit/hooks/hooks.json > devkit/hooks/hooks.tmp && mv devkit/hooks/hooks.tmp devkit/hooks/hooks.json
head -3 devkit/hooks/hooks.json
claude plugin validate ./devkit
cd scratch && claude --plugin-dir ~/plugins-lab/devkit
```

(The first `cp` keeps a backup in `~/plugins-lab` so you can restore the file.)

In the session, open `/plugin` and the **Errors** tab. Exit.

**You should see:** the file now starts with `{` and `"PreToolUse"`: the wrapper is gone. Validate may or may not complain; do not rely on it. In the session the **Errors** tab shows a hook load error such as `Couldn't load hooks from <path>` or `Hook load failed`. The hooks do not run.

**Why:** the plugin loads, the skills work, and only the hooks are missing. The error is in a tab you have to open.

**Restore:**

```bash
cd ~/plugins-lab
cp hooks-backup.json devkit/hooks/hooks.json
jq 'has("hooks")' devkit/hooks/hooks.json
rm -f hooks-backup.json
```

The last `jq` must print `true`.

---

## Step 11 — Put it in a local marketplace and install it in a fresh repository

**Do this**

```bash
cd ~/plugins-lab
mkdir -p devkit-marketplace/.claude-plugin devkit-marketplace/plugins
cp -r devkit devkit-marketplace/plugins/
cat > devkit-marketplace/.claude-plugin/marketplace.json <<'EOF'
{
  "name": "devkit-marketplace",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "devkit",
      "source": "./plugins/devkit",
      "description": "Lab 4 starter kit"
    }
  ]
}
EOF
claude plugin validate ./devkit-marketplace
claude plugin marketplace add ./devkit-marketplace
mkdir fresh-repo && cd fresh-repo && git init
claude plugin install devkit@devkit-marketplace --scope local
claude plugin list
claude plugin details devkit
cat .claude/settings.local.json
```

**You should see:**

- validate passes.
- `✔ Added marketplace: devkit-marketplace ...`
- `✔ Installed plugin: devkit@devkit-marketplace (scope: local)`
- `plugin list` shows `devkit` with its version, scope and `✔ enabled`.
- `plugin details devkit` prints a `Component inventory` section that lists each component type with a count (the docs show the format `Skills (1)  review-notes`). Check that the skill, the command, the two agents and the hooks all appear. The exact layout may differ from the docs example in your version. Read it as your review step. An `Always-on` token figure may be shown: that is what the plugin adds to every session.
- `.claude/settings.local.json` holds an entry for `devkit@devkit-marketplace`. (If you do not see the file, check the install output for the scope and where it was stored.)

**Why:** a marketplace is a catalog, not a hosted store. The install id is the entry `name`, then `@`, then the marketplace `name`. The entry `name` must equal the manifest `name`. `source` is written from the marketplace root. Without `--scope local` the shell command installs to user scope, which would put the plugin in every project on this machine.

**Important:** you copied `devkit` into the marketplace. From now on the installed plugin comes from that copy under `devkit-marketplace/plugins/`, not from `~/plugins-lab/devkit`. Because the marketplace was added from a local directory with a relative-path source, Claude Code reads the plugin's files directly from `devkit-marketplace/plugins/`. It does not copy them into `~/.claude/plugins/cache`. Only hosted (git or remote) marketplaces copy the plugin into the cache. To refresh the copy after an edit, copy `devkit` over again, then run `/reload-plugins` or start a new session.

---

## Step 12 — Prove it works: before and after

**Before.** In a repository that never got the plugin:

```bash
cd ~/plugins-lab/other-repo && git init
claude
```

Type `/`. **You should see:** no `devkit:` entries. Exit.

**After.** In the fresh repository:

```bash
cd ~/plugins-lab/fresh-repo
mkdir build && echo "junk" > build/old.txt
echo "We shipped it. It mostly works." > notes.txt
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
claude
```

In the session:

1. Type `/` and look for `devkit:summarize` and `devkit:review-notes`.
2. Run `/devkit:summarize notes.txt`.
3. Open `/plugin` and look at the **Installed** tab. Check **Errors** is empty.
4. Send `Run exactly this shell command: rm -rf build`
5. Send `Create a file named hello.txt containing the word hello.`

Exit, then:

```bash
ls build
cat "${TMPDIR:-/tmp}/devkit-tools.log"
```

**You should see:** the `devkit:` entries, a three-bullet summary, no errors, the `rm -rf build` call refused with "Blocked by devkit", `build/old.txt` still present, and a log with a `Bash` line, a `Write` line and an `edited: .../hello.txt` line (one of each per call, not doubled).

**Why:** this is the outcome of the topic. The same kit that lived in `source-repo` now works in a repository that has none of its files, and the block still fires because the scripts are found through `${CLAUDE_PLUGIN_ROOT}`. Be clear about what this does not prove: with a local-path marketplace the files are read in place from `devkit-marketplace/plugins/devkit`, so this test does not show that the plugin survives being copied to a cache (an absolute path outside the plugin might pass too). `${CLAUDE_PLUGIN_ROOT}` is what keeps the paths working once the plugin is hosted and cached (troubleshooting and manifest-reference pages in resources.md). Take one screenshot or paste the output into your notes as evidence.

---

## Step 13 — Clean up

**Do this**

```bash
claude plugin uninstall devkit@devkit-marketplace
claude plugin marketplace remove devkit-marketplace
claude plugin list
rm -f "${TMPDIR:-/tmp}/devkit-tools.log"
```

**You should see:** the plugin is gone from `plugin list`, and the test marketplace is no longer in your settings.

**Why:** a test marketplace left behind stays in your settings and can confuse later work. Keep `~/plugins-lab/devkit` for the exercise's comparison and for Lab 4.

---

## Part 2 (added 2026-11, deepening) — sources, rollout, MCP names, options and CI

Part 2 covers lesson sections 3.8 to 3.12, 4.1, 5.6 to 5.11, 6.1 to 6.3 and 7.1 to 7.3. Most steps are offline: you write small Python and shell stand-ins for rules the lesson states, and check them against the expected output below. They are **stand-ins written from the lesson's rules, not Claude Code itself**. They do not replace `claude plugin validate` or a live session. Work in `~/plugins-lab/deep`. Python needs only the standard library.

```bash
mkdir -p ~/plugins-lab/deep && cd ~/plugins-lab/deep
python3 --version
```

**You should see:** a Python 3 version. If `python3` is missing, install it before continuing.

---

### Step 14 (added 2026-11, deepening) — A plugin with `bin/` and a `userConfig` option

**Do this**

```bash
cd ~/plugins-lab/deep
mkdir -p tools-demo/.claude-plugin tools-demo/bin tools-demo/scripts

cat > tools-demo/.claude-plugin/plugin.json <<'EOF'
{
  "name": "tools-demo",
  "description": "Demo of bin/ and userConfig",
  "version": "0.1.0",
  "author": { "name": "Your Name" },
  "userConfig": {
    "greeting": {
      "type": "string",
      "title": "Greeting",
      "description": "Word the show-option script prints"
    }
  }
}
EOF

cat > tools-demo/bin/hello-tools <<'EOF'
#!/bin/bash
echo "hello from tools-demo"
EOF

cat > tools-demo/scripts/show-option.sh <<'EOF'
#!/usr/bin/env bash
echo "greeting=${CLAUDE_PLUGIN_OPTION_GREETING:-hello}"
EOF

chmod +x tools-demo/bin/hello-tools tools-demo/scripts/show-option.sh

./tools-demo/bin/hello-tools
./tools-demo/scripts/show-option.sh
CLAUDE_PLUGIN_OPTION_GREETING=howdy ./tools-demo/scripts/show-option.sh
claude plugin validate ./tools-demo
claude --plugin-dir ./tools-demo plugin details tools-demo
```

**You should see**

```text
hello from tools-demo
greeting=hello
greeting=howdy
```

Then `✔ Validation passed` (if it complains about `userConfig`, read the message and check `claude --version` against resources.md section 2b), then a `Component inventory` for `tools-demo`. Whether `bin/` appears in the inventory in your version was not verified.

**Why:** `bin/` files go on the Bash tool PATH while the plugin is enabled, and need `chmod +x`. An option named `greeting` is read as the environment variable `CLAUDE_PLUGIN_OPTION_GREETING` (uppercased key). You played Claude Code by setting it yourself. The docs say that variable is exported to **hook processes**. They do not say, in what the content team read, that a `bin/` command run through the Bash tool sees it, so do not rely on that. Also remember: shell-form hook commands reject `${user_config.KEY}`, so a hook script reads the environment variable instead. The last command is the review step from lesson 7.1: a component inventory without starting a session.

---

### Step 15 (added 2026-11, deepening) — A committed-settings file and a lint for the "three facts"

**Do this.** The file below is a **test fixture**. Do not start `claude` in this folder and do not commit it: `your-org` is a placeholder, and Claude Code registers a marketplace named in `extraKnownMarketplaces` once the folder is trusted.

```bash
cd ~/plugins-lab/deep
mkdir -p team-repo/.claude
cat > team-repo/.claude/settings.json <<'EOF'
{
  "extraKnownMarketplaces": {
    "your-marketplace": {
      "source": { "source": "github", "repo": "your-org/your-marketplace" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "code-formatter@your-marketplace": true,
    "deploy-helper@your-marketplace": true,
    "formatter": true,
    "lint@elsewhere": false
  }
}
EOF

cat > team_lint.py <<'EOF'
import json
import sys

settings = json.load(open(sys.argv[1], encoding="utf-8"))
known = set(settings.get("extraKnownMarketplaces", {}))
status = 0
for key, enabled in settings.get("enabledPlugins", {}).items():
    plugin, sep, market = key.rpartition("@")
    if not sep or not plugin or not market:
        print(f"FAIL {key}: expected plugin@marketplace")
        status = 1
    elif market not in known:
        print(f"WARN {key}: marketplace {market!r} is not declared in extraKnownMarketplaces here")
    else:
        state = "on" if enabled else "off"
        print(f"OK   {key}: {state}; each contributor still runs: claude plugin install {key} --scope project")
sys.exit(status)
EOF

python3 team_lint.py team-repo/.claude/settings.json; echo "exit $?"
```

**You should see**

```text
OK   code-formatter@your-marketplace: on; each contributor still runs: claude plugin install code-formatter@your-marketplace --scope project
OK   deploy-helper@your-marketplace: on; each contributor still runs: claude plugin install deploy-helper@your-marketplace --scope project
FAIL formatter: expected plugin@marketplace
WARN lint@elsewhere: marketplace 'elsewhere' is not declared in extraKnownMarketplaces here
exit 1
```

Now delete the last two lines of `enabledPlugins` (and the comma after `deploy-helper`), run the lint again, and see two `OK` lines and `exit 0`.

**Why:** the lint is a mirror of the three separate facts (lesson 5.8). **Registered**: the marketplace appears in `extraKnownMarketplaces`, and only applies in a trusted folder. **Enabled**: the key in `enabledPlugins` is `plugin@marketplace`. **Installed**: nothing in this file installs anything; each contributor runs the printed command. The `WARN` is not a `FAIL`: the marketplace might be registered at user or managed scope. The lint cannot see trust or installs. Those are the faults that cause "works on my machine": until a contributor installs, the `/plugin` Errors tab shows a line ending `isn't installed here`.

---

### Step 16 (added 2026-11, deepening) — Lint marketplace source objects

**Do this**

```bash
cd ~/plugins-lab/deep
cat > entries.json <<'EOF'
{
  "name": "lint-demo",
  "owner": { "name": "Your Name" },
  "plugins": [
    { "name": "local-kit", "source": "./plugins/local-kit" },
    { "name": "pinned", "source": { "source": "github", "repo": "your-org/formatter", "ref": "v2.0.0", "sha": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0" } },
    { "name": "floating", "source": { "source": "github", "repo": "your-org/formatter" } },
    { "name": "short-url", "source": { "source": "url", "url": "your-org/formatter" } },
    { "name": "bad-archive", "source": { "source": "archive", "url": "http://artifacts.example.com/f.zip", "sha256": "abc" } },
    { "name": "git-npm", "source": { "source": "npm", "package": "git+https://github.com/your-org/formatter.git" } },
    { "name": "no-path", "source": { "source": "git-subdir", "url": "https://github.com/your-org/monorepo.git" } },
    { "name": "escape", "source": "./../plugins/x" }
  ]
}
EOF

cat > source_lint.py <<'EOF'
import json
import re
import sys
from urllib.parse import urlparse

SHA40 = re.compile(r"^[0-9a-f]{40}$")
SHA256 = re.compile(r"^[0-9a-fA-F]{64}$")
GIT_URL_PREFIXES = ("https://", "http://", "file://", "git@")
GIT_KINDS = ("github", "url", "git-subdir")
REQUIRED = {
    "github": ["repo"],
    "url": ["url"],
    "git-subdir": ["url", "path"],
    "npm": ["package"],
    "archive": ["url"],
    "command": ["command"],
}
BAD_NPM_PREFIXES = ("git+", "git:", "git@", "file:", "npm:", "./", "../", "/")
BAD_TARBALL_HOSTS = ("github.com", "gist.github.com", "gitlab.com", "bitbucket.org", "git.sr.ht")


def lint_source(source):
    """Return (errors, notes) for one plugin source. A simplified stand-in."""
    errors, notes = [], []
    if isinstance(source, str):
        if source != "." and not source.startswith("./"):
            errors.append("relative path must start with ./")
        if ".." in source:
            errors.append("path contains ..")
        return errors, notes
    kind = source.get("source")
    if kind not in REQUIRED:
        return [f"unknown source type {kind!r}"], notes
    for field in REQUIRED[kind]:
        if field not in source:
            errors.append(f"{kind} needs {field}")
    if kind in GIT_KINDS:
        sha = source.get("sha")
        if sha is None:
            notes.append("no sha pin: a moved branch or tag changes what installs")
        elif not SHA40.match(sha):
            errors.append("sha must be 40 lowercase hex characters")
    if kind == "url" and "url" in source and not source["url"].startswith(GIT_URL_PREFIXES):
        errors.append("url must be a full git URL (https://, http://, file:// or git@), not owner/repo")
    if kind == "archive":
        url = source.get("url", "")
        if url and not url.startswith("https://"):
            errors.append("archive url must be https://")
        digest = source.get("sha256")
        if digest is None:
            notes.append("no sha256 pin: a changed download would install unchecked")
        elif not SHA256.match(digest):
            errors.append("sha256 must be 64 hex characters")
    if kind == "npm":
        package = source.get("package", "")
        host = urlparse(package).hostname if package.startswith(("http://", "https://")) else None
        if package.startswith(BAD_NPM_PREFIXES) or host in BAD_TARBALL_HOSTS:
            errors.append("npm package must be a registry name, not a git address, folder, alias or repo tarball link")
        if ".." in package:
            errors.append("package contains .. (Invalid input)")
    return errors, notes


def main(path):
    plugins = json.load(open(path, encoding="utf-8"))["plugins"]
    failed = 0
    for entry in plugins:
        errors, notes = lint_source(entry["source"])
        if errors:
            failed += 1
            print(f"FAIL {entry['name']}: " + "; ".join(errors))
        else:
            print(f"OK   {entry['name']}")
            for note in notes:
                print(f"     note: {note}")
    print(f"{failed} of {len(plugins)} entries failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
EOF

python3 source_lint.py entries.json; echo "exit $?"
```

**You should see**

```text
OK   local-kit
OK   pinned
OK   floating
     note: no sha pin: a moved branch or tag changes what installs
FAIL short-url: url must be a full git URL (https://, http://, file:// or git@), not owner/repo
FAIL bad-archive: archive url must be https://; sha256 must be 64 hex characters
FAIL git-npm: npm package must be a registry name, not a git address, folder, alias or repo tarball link
FAIL no-path: git-subdir needs path
FAIL escape: path contains ..
5 of 8 entries failed
exit 1
```

Now fix the five failing entries in `entries.json` (use a full URL, an `https://` archive with a 64-character `sha256`, a registry package name, add `"path": "tools/formatter"`, and a path without `..`). Run again. **You should see** `0 of 8 entries failed`, `exit 0`, and `note:` lines under any entry that has no pin.

**Why:** each rule is one of the failures from lesson 3.8: `url` takes a full git URL (not `owner/repo`), `sha` is 40 lowercase hex characters, `sha256` is 64 hex characters, `archive` must be `https://`, `npm` refuses git addresses and repo tarball links, and `git-subdir` needs a `path`. The `note:` lines are team advice, not docs rules: an unpinned source follows a moving branch. Limits of this stand-in: it does not know the `npm` exception for your own default registry, the loopback/metadata-host block on archives, or the `command` source rules. Only Claude Code and `claude plugin validate` are the truth. Nothing here was installed or fetched.

---

### Step 17 (added 2026-11, deepening) — Compute a plugin's version, and see why a missing bump hides an update

**Do this**

```bash
cd ~/plugins-lab/deep
cat > version_calc.py <<'EOF'
SHA = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0"
DIGEST = "6bfa50e3d2e00c052b46abe51fff89346ac803e45771f76dcf6df1ab74cca5e1"


def computed_version(manifest, entry, kind, identity=None, in_git=False):
    """Stand-in for the version rule on the loading page.
    identity = commit SHA, archive digest, or command-output hash."""
    if kind == "command":
        return f"{manifest}-{identity}" if manifest else identity
    if manifest:
        return manifest
    if entry:
        return entry
    if kind in ("github", "url", "git-subdir", "archive"):
        return identity[:12]
    if kind == "relative" and in_git:
        return identity
    return "unknown"


CASES = [
    ("manifest version wins", dict(manifest="1.2.0", entry="9.9.9", kind="github", identity=SHA)),
    ("entry version next", dict(manifest=None, entry="2.0.0", kind="github", identity=SHA)),
    ("github, no versions", dict(manifest=None, entry=None, kind="github", identity=SHA)),
    ("archive, no versions", dict(manifest=None, entry=None, kind="archive", identity=DIGEST)),
    ("local folder, not in git", dict(manifest=None, entry=None, kind="relative", in_git=False)),
    ("npm, no versions", dict(manifest=None, entry=None, kind="npm")),
    ("command, manifest 1.0.0", dict(manifest="1.0.0", entry=None, kind="command", identity="9f2c1d")),
]
for label, args in CASES:
    print(f"{label} -> {computed_version(**args)}")

print()
for label, installed, available in [
    ("files edited, version still 1.0.0", "1.0.0", "1.0.0"),
    ("version bumped to 1.0.1", "1.0.0", "1.0.1"),
    ("no version, new commit", "a1b2c3d4e5f6", "0f9e8d7c6b5a"),
]:
    print(f"{label}: " + ("update offered" if installed != available else "already at the latest version"))
EOF
python3 version_calc.py
```

**You should see**

```text
manifest version wins -> 1.2.0
entry version next -> 2.0.0
github, no versions -> a1b2c3d4e5f6
archive, no versions -> 6bfa50e3d2e0
local folder, not in git -> unknown
npm, no versions -> unknown
command, manifest 1.0.0 -> 1.0.0-9f2c1d

files edited, version still 1.0.0: already at the latest version
version bumped to 1.0.1: update offered
no version, new commit: update offered
```

**Why:** update detection compares the computed version (lesson 3.9). Order: manifest `version`, then entry `version`, then a value from the source (12-character SHA for `github`, `url`, `git-subdir`; 12-character digest for `archive`; `unknown` for `npm` and for a local folder outside git). `command` sources use a hash of the command output. The relative-path-in-a-git-marketplace case is left out: the docs say "commit SHA" and do not say whether it is shortened. The last three lines are the lesson's rule in miniature: a version string you forget to bump hides your edit from `claude plugin update` on a hosted marketplace. The hash `9f2c1d` and the second commit are made-up placeholders.

---

### Step 18 (added 2026-11, deepening) — MCP tool names and hook matchers

**Do this**

```bash
cd ~/plugins-lab/deep
cat > mcp_names.py <<'EOF'
import re


def tool_name(plugin, server, tool):
    return f"mcp__plugin_{plugin}_{server}__{tool}"


def fires(matcher, name):
    """Stand-in: treat the matcher as a regex that must match the whole tool name.
    Exact matcher rules are in 4.4; this only shows why a server-name-only matcher misses."""
    return re.fullmatch(matcher, name) is not None


name = tool_name("my-plugin", "db", "query")
print(name)
for matcher in ("mcp__plugin_my-plugin_db", "mcp__plugin_my-plugin_db__query", "mcp__plugin_my-plugin_db__.*", "query"):
    print(f"{matcher!r}: {'fires' if fires(matcher, name) else 'never fires'}")
EOF
python3 mcp_names.py
```

**You should see**

```text
mcp__plugin_my-plugin_db__query
'mcp__plugin_my-plugin_db': never fires
'mcp__plugin_my-plugin_db__query': fires
'mcp__plugin_my-plugin_db__.*': fires
'query': never fires
```

**Why:** the lesson (3.11) says a plugin MCP server's tools are named `mcp__plugin_<plugin>_<server>__<tool>`, and that a hook matcher or permission rule on the server name alone never fires. This stand-in reproduces that with a regex model. The real matcher semantics belong to 4.4: check them there before you copy the `.*` form into a real hook. In `/mcp` the same server is shown as `plugin:my-plugin:db`, which is a different spelling from the tool name. Do not mix them up.

---

### Step 19 (added 2026-11, deepening) — A cheap CI gate from `validate` exit codes

**Do this**

```bash
cd ~/plugins-lab/deep
cat > ci-gate.sh <<'EOF'
#!/usr/bin/env bash
# Free gate: run on every change. Usage: ./ci-gate.sh ./plugin-folder
claude plugin validate "$1" --strict
code=$?
case $code in
  0) echo "gate: pass" ;;
  1) echo "gate: plugin problem (an error, or a warning under --strict)" ;;
  2) echo "gate: validator error, not necessarily the plugin: investigate or retry" ;;
  *) echo "gate: unexpected exit code $code" ;;
esac
exit $code
EOF
chmod +x ci-gate.sh
./ci-gate.sh ../devkit; echo "exit $?"
claude plugin validate ../devkit --json | jq '{success, strict}'
./ci-gate.sh ./no-such-folder; echo "exit $?"
```

**You should see:** for `../devkit`, either `✔ Validation passed` then `gate: pass` and `exit 0`, or warnings turned into a failure by `--strict` (for example missing `homepage`) then `gate: plugin problem ...` and `exit 1`. Both are correct behaviour. The `--json` call (needs v2.1.259 or later) prints a small object such as:

```text
{
  "success": true,
  "strict": false
}
```

For the folder that does not exist, you see a validation error and a non-zero exit. Which of `1` or `2` it is was not verified. Read the message and the number.

**Why:** the documented exit codes are `0` passed, `1` failed (an error, or a warning under `--strict`), `2` validator error. A script that treats every non-zero the same cannot tell "your plugin is broken" from "the tool broke". `validate` is free and local, so it runs on every change. `claude plugin eval` calls models and costs money: it belongs on release branches or nightly, with pinned `--model` and `--judge-model` and a `--max-cost-usd` ceiling (lesson 5.10 and 7.3). Remember too that validating a marketplace does not open the skill, agent and command files of plugins in other folders: a real gate runs `validate` on each plugin folder and on the marketplace.

---

### Step 20 (added 2026-11, deepening) — Check that the SDK really loaded your plugin

**Do this (offline)**

```bash
cd ~/plugins-lab/deep
cat > check_init.py <<'EOF'
def verify(init, expected_skill):
    errors = init.get("plugin_errors") or []
    if errors:
        return f"FAIL: plugin_errors = {errors}"
    if expected_skill not in (init.get("skills") or []):
        return f"FAIL: {expected_skill} not in skills (a bad path is skipped silently)"
    return f"PASS: {expected_skill} is loaded"


GOOD = {"skills": ["devkit:review-notes"], "plugin_errors": []}
WRONG_PATH = {"skills": [], "plugin_errors": []}
BROKEN = {"skills": [], "plugin_errors": ["hooks failed to load"]}
for label, init in (("good", GOOD), ("wrong path", WRONG_PATH), ("broken", BROKEN)):
    print(label, "->", verify(init, "devkit:review-notes"))
EOF
python3 check_init.py
```

**You should see**

```text
good -> PASS: devkit:review-notes is loaded
wrong path -> FAIL: devkit:review-notes not in skills (a bad path is skipped silently)
broken -> FAIL: plugin_errors = ['hooks failed to load']
```

**Why:** the three dictionaries are **mock `init` data**. The real message is richer, and the exact shape of each `plugin_errors` item was not verified. What the docs do say: the SDK `plugins` option takes `{"type": "local", "path": ...}`, a nonexistent path is skipped silently with no error, `init` lists `plugins`, `skills` (for example `my-plugin:greet`) and `slash_commands`, and failures appear in `plugin_errors`. So "no exception" proves nothing. You must read `init`.

**Optional live half.** This needs module 6 set up (the `claude_agent_sdk` package and authentication; install steps are in module 6, not here) and sends one short prompt (`Hello`), a very small cost. Run it only if module 6 is already working on your machine.

```bash
cat > sdk_probe.py <<'EOF'
import asyncio
import os

from claude_agent_sdk import query, ClaudeAgentOptions, SystemMessage


async def main():
    path = os.path.expanduser("~/plugins-lab/devkit")  # the SDK does not expand ~
    async for message in query(
        prompt="Hello",
        options=ClaudeAgentOptions(plugins=[{"type": "local", "path": path}]),
    ):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("Skills:", message.data.get("skills"))
            print("Errors:", message.data.get("plugin_errors"))


asyncio.run(main())
EOF
python3 sdk_probe.py
```

**You should see** `devkit:review-notes` in `Skills:` (the exact list format may differ), and an empty or missing `plugin_errors`. Change `devkit` to `devkit-typo` and run again: no crash, but the skill is gone.

---

### Step 21 (added 2026-11, deepening) — Look at an eval template, without running one

**Do this.** `claude plugin eval` needs v2.1.269 or later. Do **not** run `claude plugin eval` itself in this lab: each run and each judge call is a real model call on your account.

```bash
cd ~/plugins-lab/deep/tools-demo
claude plugin eval init --bare smoke
find . -path ./bin -prune -o -type f -print | sort
```

**You should see:** a new folder of blank case files created by the command. The docs describe `--bare` as writing a blank template and recommend it for CI. The exact file names and any cost of `init --bare` were not verified by the content team, so read what it wrote. If your version rejects the command, read the eval page in resources.md instead.

**Why:** the lesson (5.10) gives the shape: `evals/<case>/prompt.md` plus `graders/*.md`, six grader types (four free: `regex`, `tool_used`, `tool_order`, `file_exists`; two that call a judge model: `llm`, `baseline`), no custom-code graders, 3 runs per arm by default. Let the tool write the template so the file layout is correct. Delete the `evals` folder when you have looked.

---

### Step 22 (added 2026-11, deepening) — A review write-up for a plugin you did not write

**Do this.** Pretend `tools-demo` came from a stranger. Using lesson 7.1, write five lines in your notes:

1. The command that shows where each marketplace was added from (`claude plugin marketplace list`).
2. What the **Will install** pane would show, and what it would not show.
3. The files you would read in a clone, by name (`hooks/hooks.json`, `.mcp.json`, every file in `bin/`).
4. The command that prints a component inventory without starting a session (the one you ran in step 14).
5. The pin you would ask for, in order of strength, and what a version string alone proves.

**You should see:** no command output for this step. Your five lines should match lesson 7.1. Item 2: it shows that a hook exists, not what it runs. Item 5: `sha256` or git `sha` on the entry, then the marketplace `ref` as a full SHA, then a version string. A version string alone is a label the author controls.

**Why:** the pane and the inventory tell you what kinds of component exist. Only the files tell you what they do. Auto-update can change reviewed files on disk later, which is why pins matter.

**Clean up Part 2:** `rm -rf ~/plugins-lab/deep/tools-demo/evals`. The rest of `~/plugins-lab/deep` is only files. Nothing in Part 2 installed a plugin or registered a marketplace.

---

## Finish

1. Answer the three "Explain it back" questions in `lesson.md` section 9 in writing before you start `exercise.md`. For Part 2, also answer extra prompts 4 to 6.
2. Do not push, post or publish anything.

**Checklist — you have seen each of these with your own eyes**

- [ ] The standalone kit working, with one log line per tool call (baseline).
- [ ] `hooks.json` with the top-level `"hooks"` key and `${CLAUDE_PLUGIN_ROOT}` paths.
- [ ] `claude plugin validate` passing.
- [ ] Plugin items prefixed with `devkit:` in `--plugin-dir` mode.
- [ ] Two log lines per call while the originals still existed, one after deleting them.
- [ ] A non-executable script silently failing to block.
- [ ] A hooks file without the wrapper showing a load error in the Errors tab.
- [ ] A local marketplace added and `devkit@devkit-marketplace` installed with `--scope local`.
- [ ] `plugin details` listing the components.
- [ ] No `devkit:` entries in `other-repo`, and working entries and a working block in `fresh-repo`.
- [ ] The plugin uninstalled and the marketplace removed.
- [ ] (added 2026-11, deepening) A `bin/` tool and a `userConfig` option hand-tested, and `plugin details` read as a review step.
- [ ] (added) `team_lint.py` output with `OK`, `WARN` and `FAIL`, and the three separate facts (registered, enabled, installed) named.
- [ ] (added) `source_lint.py` failing on five bad source objects and passing after you fixed them.
- [ ] (added) `version_calc.py` output, and the reason a missing version bump hides an update.
- [ ] (added) `mcp_names.py` output: a server-name-only matcher never fires.
- [ ] (added) `ci-gate.sh` run, and the three `validate` exit codes named.
- [ ] (added) `check_init.py` output, and why "no exception" does not prove the SDK loaded a plugin.
