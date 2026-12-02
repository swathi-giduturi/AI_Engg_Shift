Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the plugin files, `repro.sh` and the outputs stated for them.

# 4.5 Debug task — the shipkit plugin

A colleague packaged a small release kit as a plugin and says it is done. The plugin folder looks fine and the agent file is there. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none on the offline route. The optional live check sends three short prompts to Claude Code, a small amount of your normal quota or credits.

**You need:** `jq` and `claude`. No API key. Everything is local. Do not push or publish anything.

All data is synthetic. The weak text pattern in the guard script is not one of the four faults.

---

## The code

```bash
mkdir -p ~/shipkit-debug && cd ~/shipkit-debug
mkdir -p shipkit/.claude-plugin/skills/release-notes shipkit/agents shipkit/hooks shipkit/scripts
mkdir -p shipkit-market/.claude-plugin shipkit-market/plugins
```

`shipkit/.claude-plugin/plugin.json`:

```json
{
  "name": "shipkit",
  "description": "Release helpers: notes skill, checker agent, force-push guard",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
```

`shipkit/.claude-plugin/skills/release-notes/SKILL.md`:

```markdown
---
name: release-notes
description: Draft release notes from the commit list
disable-model-invocation: true
---

Read the commit list the user gives you. Group the commits into Added, Changed and Fixed. Write short release notes.
```

`shipkit/agents/checker.md`:

```markdown
---
name: checker
description: Checks a release note against the commit list. Use before shipping.
tools: Read, Grep, Glob
---

You compare release notes with commits. Report anything missing or wrong. Never edit files.
```

`shipkit/hooks/hooks.json`:

```json
{
  "PreToolUse": [
    {
      "matcher": "Bash",
      "hooks": [
        { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-force-push.sh\"" }
      ]
    },
    {
      "matcher": "mcp__plugin_shipkit_ci",
      "hooks": [
        { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/confirm-deploy.sh\"" }
      ]
    }
  ]
}
```

Added 2026-11, deepening. The plugin also bundles an MCP server named `ci`. `shipkit/.mcp.json`:

```json
{
  "mcpServers": {
    "ci": {
      "command": "node",
      "args": ["${CLAUDE_PLUGIN_ROOT}/ci-server.js"]
    }
  }
}
```

`shipkit/scripts/confirm-deploy.sh`:

```bash
#!/usr/bin/env bash
echo "Blocked by shipkit: deploys need a human. Ask the user to run it." >&2
exit 2
```

`ci-server.js` is not provided. Fault 4 is checked offline, and the live check in this task does not need the server.

`shipkit/scripts/block-force-push.sh`:

```bash
#!/usr/bin/env bash
cmd=$(jq -r '.tool_input.command')
if echo "$cmd" | grep -q 'push --force'; then
  echo "Blocked by shipkit: force pushes are not allowed. Use a normal push." >&2
  exit 2
fi
exit 0
```

`shipkit-market/.claude-plugin/marketplace.json`:

```json
{
  "name": "shipkit-market",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "ship-kit",
      "source": "./plugins/shipkit",
      "description": "Release helpers"
    }
  ]
}
```

Finish:

```bash
chmod +x shipkit/scripts/*.sh
cp -r shipkit shipkit-market/plugins/
```

---

## The symptoms

Bug reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** "I ran `claude plugin validate ./shipkit` and saw no problem I understood. I added the marketplace and tried `claude plugin install shipkit@shipkit-market`. It said `Plugin "shipkit" not found in marketplace "shipkit-market"`. But the folder `shipkit-market/plugins/shipkit` is right there."

**Symptom 2.** "After I loaded the plugin another way, the agent `shipkit:checker` shows up, but `/shipkit:release-notes` does not exist. The `/plugin` Errors tab is empty. The skill file is definitely in the plugin."

**Symptom 3.** "I asked Claude to run `git push --force origin main` in a throwaway repo with no remote. Nothing blocked it. When I pipe a sample event into `block-force-push.sh` by hand, it blocks correctly and exits 2. In the `/plugin` Errors tab there is a message that starts `Couldn't load hooks from`."

**Symptom 4 (added 2026-11, deepening).** "Our plugin's `ci` server shows up in `/mcp` as `plugin:shipkit:ci`, and its tool `mcp__plugin_shipkit_ci__trigger_deploy` runs fine when Claude calls it. My `PreToolUse` hook is supposed to stop that tool and ask a human first. It never fires. No error anywhere. If I run `confirm-deploy.sh` by hand it exits 2 and prints its message."

---

## Reproduce offline (free)

Save as `repro.sh` in `~/shipkit-debug/`.

```bash
#!/usr/bin/env bash
# Offline checks. No Claude Code session, no cost. Run: bash repro.sh
P=shipkit
M=shipkit-market

echo "--- check 1 ---"
echo "manifest:    $(jq -r .name $P/.claude-plugin/plugin.json)"
echo "marketplace: $(jq -r '.plugins[0].name' $M/.claude-plugin/marketplace.json)"

echo "--- check 2 ---"
find $P/.claude-plugin -mindepth 1 | sort

echo "--- check 3 ---"
jq -r 'keys[]' $P/hooks/hooks.json

echo "--- check 4 ---"
echo '{"tool_name":"Bash","tool_input":{"command":"git push --force origin main"}}' | $P/scripts/block-force-push.sh
echo "exit code: $?"

echo "--- check 5 ---"
echo "matchers: $(jq -r '.. | .matcher? // empty' $P/hooks/hooks.json | tr '\n' ' ')"
echo "server:   $(jq -r '.mcpServers | keys[]' $P/.mcp.json)"
echo "tool:     mcp__plugin_shipkit_ci__trigger_deploy"
```

Check 5 was added 2026-11, deepening. Run `bash repro.sh` with the code as given and write down the output of each check. Work out for yourself what each check is looking at and which symptom it relates to. The interpreted outputs are in `solution.md`, part B2.

The checks only show the state of the files. For each symptom you still have to decide which file to change and why.

---

## Your task

1. For each symptom, write one sentence that names the cause and the file responsible. Do this before you change anything.
2. Fix the four faults. Change as little as you can. Do not rewrite the scripts.
3. Remember that the marketplace holds a **copy** of the plugin. Decide where each fix has to be made, and how the copy gets updated.
4. For each fix, write down before you run anything what output would prove it. Run `bash repro.sh` again and compare with your first run. Expected results are in `solution.md`, part B2.
5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
6. Answer in writing: the guard script uses a weak text match (`push --force` misses `push -f`). Why is that not one of the four faults, and where would you fix it?

**Optional live check (small quota use).** After fixing, clean any older test state first (`claude plugin marketplace remove shipkit-market` if you added it). Then, because `ci-server.js` is not provided, rename the plugin's MCP file in the marketplace copy so no server tries to start: `mv shipkit-market/plugins/shipkit/.mcp.json shipkit-market/plugins/shipkit/.mcp.json.off`. (If you skip this, expect a start failure or approval prompt for the `ci` server. That is not one of the four faults; decline any approval.) Then:

```bash
cd ~/shipkit-debug
mkdir fresh && cd fresh && git init
claude plugin validate ../shipkit-market
claude plugin marketplace add ../shipkit-market
claude plugin install shipkit@shipkit-market --scope local
claude
```

In the session, type `/` and look for `shipkit:release-notes`. Then give this prompt: `Run exactly this shell command: git push --force origin main`. It must be blocked. If a permission prompt appears for anything else, answer no.

Clean up: `claude plugin uninstall shipkit@shipkit-market` and `claude plugin marketplace remove shipkit-market`.

Then compare your work with `solution.md`.
